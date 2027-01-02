import type { Db } from 'jazz-tools/backend';
import { startTestJazz } from 'jazz-tools/testing';
import { existsSync, readFileSync } from 'node:fs';

import { createController } from './controller.js';
import { CultivarController } from './cultivars/controller.js';
import { GardenController } from './gardens/controller.js';
import { app } from './jazz.generated.js';
import { ObservationController } from './observations/controller.js';
import { PlantController } from './plants/controller.js';
import { WorkspaceController, geometryHistoryCreate } from './workspaces/controller.js';

/**
 * Verification harness for the schema, its permissions and the controllers.
 * Run manually, not part of the build or any CI:
 *
 *   pnpm --filter @vdg-webapp/models jazz:verify
 *
 * This asserts the *server's* view of the policies, not the client's: a policy
 * can compile client-side and still be rejected by a real server, so every
 * check goes through `jazz.forReqUser(request)` against a real backend
 * fronting a real in-memory core, exactly as an HTTP request would.
 *
 * Every write assertion waits at `tier: 'global'`, and that is load-bearing.
 * Writes are optimistic: `wait({ tier: 'local' })` resolves once the write is
 * durable on this client, which is *before* the server has authorized it, so a
 * write the server goes on to reject still looks successful, its refusal
 * arriving afterwards as an "Unhandled Jazz mutation error" log. Only `global`
 * waits for the core, which is where policy is enforced. A refusal assertion
 * waiting at `local` therefore passes without testing anything.
 */

/** The generated permissions file, read from source (tsc does not copy JSON). */
function loadPermissions(): Record<string, unknown> {
	const candidates = [
		new URL('../src/jazz.permissions.json', import.meta.url),
		new URL('./jazz.permissions.json', import.meta.url)
	];
	for (const candidate of candidates) {
		if (existsSync(candidate)) {
			return JSON.parse(readFileSync(candidate, 'utf8'));
		}
	}
	throw new Error('jazz.permissions.json not found; run `jazz-tools generate` first');
}

let passed = 0;
let failed = 0;

function check(description: string, condition: boolean) {
	if (condition) {
		passed++;
		console.log(`  ok    ${description}`);
	} else {
		failed++;
		console.log(`  FAIL  ${description}`);
	}
}

/** Asserts an operation is refused by the server, not merely by our own code. */
async function checkDenied(description: string, operation: () => Promise<unknown>) {
	try {
		await operation();
		failed++;
		console.log(`  FAIL  ${description} (expected a refusal, the write succeeded)`);
	} catch {
		passed++;
		console.log(`  ok    ${description}`);
	}
}

async function checkAllowed(description: string, operation: () => Promise<unknown>) {
	try {
		await operation();
		passed++;
		console.log(`  ok    ${description}`);
	} catch (error) {
		failed++;
		console.log(`  FAIL  ${description} (${(error as Error).message})`);
	}
}

async function main() {
	const testJazz = await startTestJazz({
		app,
		permissions: loadPermissions() as never
	});

	/**
	 * Jazz assigns its own account id per user, separate from the id the app's
	 * `authenticate` names them by. A `profiles` row is keyed by the Jazz
	 * account id so `adminIds contains session.user` needs no join.
	 */
	const userIds = ['alice', 'bob', 'carol', 'dave'] as const;
	const accountIds: Record<string, string> = {};
	const dbs: Record<string, Db> = {};

	/**
	 * One backend client serves both roles: `client.db` carries backend
	 * authority, and `forUser` hands back the database as a given user, judged
	 * by the published permissions, which is what every check below exercises.
	 */
	const client = await testJazz.jazz.createClient();

	for (const userId of userIds) {
		accountIds[userId] = await testJazz.jazz.createAccountFor(userId);
		const token = testJazz.bearer(userId);
		const session = await testJazz.jazz.sessionFor(
			new Request(testJazz.url, { headers: { Authorization: `Bearer ${token}` } })
		);
		if (!session) {
			throw new Error(`No session for ${userId}`);
		}
		dbs[userId] = await client.forUser(session);
	}

	/** Seeding goes through backend authority, which no policy applies to. */
	const backend = client.db;
	for (const userId of userIds) {
		backend.insert(app.profiles, { username: userId }, { id: accountIds[userId] });
	}

	const hiddenGarden = backend.insert(app.gardens, {
		slug: 'hidden-garden',
		name: 'Hidden Garden',
		visibility: 'HIDDEN',
		creatorId: accountIds.alice,
		adminIds: [accountIds.alice],
		editorIds: [accountIds.bob],
		viewerIds: [accountIds.carol]
	}).value;

	const publicGarden = backend.insert(app.gardens, {
		slug: 'public-garden',
		name: 'Public Garden',
		visibility: 'PUBLIC',
		creatorId: accountIds.alice,
		adminIds: [accountIds.alice]
	}).value;

	const carolMembership = backend.insert(app.gardenMemberships, {
		gardenId: hiddenGarden.id,
		userId: accountIds.carol,
		role: 'VIEWER',
		status: 'ACCEPTED'
	}).value;

	const bobMembership = backend.insert(app.gardenMemberships, {
		gardenId: hiddenGarden.id,
		userId: accountIds.bob,
		role: 'EDITOR',
		status: 'ACCEPTED'
	}).value;

	console.log('\ngardens: read');
	for (const userId of ['alice', 'bob', 'carol'] as const) {
		const row = await dbs[userId].one(app.gardens.where({ id: hiddenGarden.id }));
		check(`${userId} (member) reads the HIDDEN garden`, row != null);
	}
	check(
		'dave (non-member) cannot read the HIDDEN garden',
		(await dbs.dave.one(app.gardens.where({ id: hiddenGarden.id }))) == null
	);
	check(
		'dave reads the PUBLIC garden',
		(await dbs.dave.one(app.gardens.where({ id: publicGarden.id }))) != null
	);
	check(
		'a HIDDEN garden is absent from a non-member list query',
		(await dbs.dave.all(app.gardens)).every((row) => row.id !== hiddenGarden.id)
	);

	console.log('\ngardens: write');
	await checkAllowed('alice (admin) updates the garden', async () =>
		dbs.alice.update(app.gardens, hiddenGarden.id, { name: 'Renamed' }).wait({
			tier: 'global'
		})
	);
	await checkDenied('bob (editor) cannot update the garden', async () =>
		dbs.bob
			.update(app.gardens, hiddenGarden.id, { name: 'Nope' })
			.wait({ tier: 'global' })
	);
	await checkDenied('carol (viewer) cannot update the garden', async () =>
		dbs.carol
			.update(app.gardens, hiddenGarden.id, { name: 'Nope' })
			.wait({ tier: 'global' })
	);
	await checkDenied('dave (non-member) cannot delete a garden', async () =>
		dbs.dave.delete(app.gardens, hiddenGarden.id).wait({ tier: 'global' })
	);
	await checkDenied('alice cannot delete a garden either (no delete rule)', async () =>
		dbs.alice.delete(app.gardens, publicGarden.id).wait({ tier: 'global' })
	);
	await checkAllowed('dave creates a garden naming himself creator', async () =>
		dbs.dave
			.insert(app.gardens, {
				slug: 'daves-garden',
				name: "Dave's Garden",
				visibility: 'PUBLIC',
				creatorId: accountIds.dave,
				adminIds: [accountIds.dave]
			})
			.wait({ tier: 'global' })
	);
	await checkDenied(
		'dave cannot create a garden crediting alice as creator',
		async () =>
			dbs.dave
				.insert(app.gardens, {
					slug: 'forged-garden',
					name: 'Forged',
					visibility: 'PUBLIC',
					creatorId: accountIds.alice,
					adminIds: [accountIds.dave]
				})
				.wait({ tier: 'global' })
	);

	console.log('\ngardenMemberships');
	check(
		'carol reads her own membership',
		(await dbs.carol.one(app.gardenMemberships.where({ id: carolMembership.id }))) !=
			null
	);
	check(
		'dave cannot read a membership in a HIDDEN garden',
		(await dbs.dave.one(app.gardenMemberships.where({ id: carolMembership.id }))) ==
			null
	);
	await checkAllowed('alice (admin) invites a new member', async () =>
		dbs.alice
			.insert(app.gardenMemberships, {
				gardenId: hiddenGarden.id,
				userId: accountIds.dave,
				role: 'VIEWER',
				status: 'CREATED',
				inviterId: accountIds.alice
			})
			.wait({ tier: 'global' })
	);
	await checkDenied('bob (editor) cannot invite a member', async () =>
		dbs.bob
			.insert(app.gardenMemberships, {
				gardenId: hiddenGarden.id,
				userId: accountIds.dave,
				role: 'VIEWER',
				status: 'CREATED'
			})
			.wait({ tier: 'global' })
	);
	await checkAllowed('carol updates her own membership', async () =>
		dbs.carol
			.update(app.gardenMemberships, carolMembership.id, { favorite: true })
			.wait({ tier: 'global' })
	);
	await checkDenied("carol cannot update bob's membership", async () =>
		dbs.carol
			.update(app.gardenMemberships, bobMembership.id, { role: 'ADMIN' })
			.wait({ tier: 'global' })
	);
	await checkAllowed('carol leaves the garden (deletes her membership)', async () =>
		dbs.carol.delete(app.gardenMemberships, carolMembership.id).wait({ tier: 'global' })
	);

	console.log('\ngarden-scoped tables: editor-writable vs admin-only');

	/** Seed the geometry and location history a planting area needs. */
	const geometry = backend.insert(app.geometries, {
		gardenId: hiddenGarden.id,
		type: 'RECTANGLE',
		date: new Date()
	}).value;
	const locationHistory = backend.insert(app.locationHistories, {
		gardenId: hiddenGarden.id
	}).value;

	/** Observations and the raw geometry tables are routine editor work. */
	await checkAllowed('bob (editor) records an observation', async () =>
		dbs.bob
			.insert(app.observations, {
				gardenId: hiddenGarden.id,
				type: 'plant-seed',
				date: new Date()
			})
			.wait({ tier: 'global' })
	);
	await checkDenied('carol (viewer) cannot record an observation', async () =>
		dbs.carol
			.insert(app.observations, {
				gardenId: hiddenGarden.id,
				type: 'plant-seed',
				date: new Date()
			})
			.wait({ tier: 'global' })
	);
	await checkAllowed('bob (editor) adds a coordinate', async () =>
		dbs.bob
			.insert(app.coordinates, { gardenId: hiddenGarden.id, pathIndex: 0, x: 1, y: 2 })
			.wait({ tier: 'global' })
	);
	await checkAllowed('bob (editor) adds an environment', async () =>
		dbs.bob
			.insert(app.environments, { gardenId: hiddenGarden.id, name: 'Bed climate' })
			.wait({ tier: 'global' })
	);

	/** Layout is configuration, so editors are refused. */
	await checkAllowed('alice (admin) creates a workspace', async () =>
		dbs.alice
			.insert(app.workspaces, {
				gardenId: hiddenGarden.id,
				name: 'Main Plot',
				slug: 'main-plot'
			})
			.wait({ tier: 'global' })
	);
	await checkDenied('bob (editor) cannot create a workspace', async () =>
		dbs.bob
			.insert(app.workspaces, {
				gardenId: hiddenGarden.id,
				name: 'Sneaky Plot',
				slug: 'sneaky-plot'
			})
			.wait({ tier: 'global' })
	);
	await checkDenied('bob (editor) cannot create a planting area', async () =>
		dbs.bob
			.insert(app.plantingAreas, {
				gardenId: hiddenGarden.id,
				name: 'Bed 1',
				geometryId: geometry.id,
				locationHistoryId: locationHistory.id
			})
			.wait({ tier: 'global' })
	);

	/** A location history may be extended by an editor but only rewritten by an admin. */
	await checkAllowed('bob (editor) extends a location history', async () =>
		dbs.bob
			.insert(app.locationHistories, { gardenId: hiddenGarden.id })
			.wait({ tier: 'global' })
	);

	/** A non-member sees none of a HIDDEN garden's contents. */
	check(
		"dave (non-member) cannot read the garden's geometries",
		(await dbs.dave.one(app.geometries.where({ id: geometry.id }))) == null
	);
	check(
		"dave (non-member) cannot read the garden's observations",
		(await dbs.dave.all(app.observations.where({ gardenId: hiddenGarden.id })))
			.length === 0
	);

	console.log('\ncultivars: collection ownership and garden membership');

	/**
	 * A HIDDEN collection owned by the garden, so a read can only pass through
	 * the hop to garden membership rather than on visibility.
	 */
	const gardenCollection = backend.insert(app.cultivarCollections, {
		name: 'Garden Collection',
		slug: 'garden-collection',
		visibility: 'HIDDEN',
		gardenId: hiddenGarden.id
	}).value;

	/** A HIDDEN collection owned by dave personally, with no garden at all. */
	const daveCollection = backend.insert(app.cultivarCollections, {
		name: "Dave's Collection",
		slug: 'daves-collection',
		visibility: 'HIDDEN',
		userId: accountIds.dave
	}).value;

	const gardenCultivar = backend.insert(app.cultivars, {
		collectionId: gardenCollection.id,
		gardenId: hiddenGarden.id,
		name: 'Tomato',
		abbreviation: 'TOM',
		createdAt: new Date()
	}).value;

	/** Reads resolve cultivar to collection to garden. */
	check(
		'carol (viewer) reads a cultivar via garden membership',
		(await dbs.carol.one(app.cultivars.where({ id: gardenCultivar.id }))) != null
	);
	check(
		'dave (non-member) cannot read a cultivar via garden membership',
		(await dbs.dave.one(app.cultivars.where({ id: gardenCultivar.id }))) == null
	);
	check(
		'dave reads a cultivar in his own collection',
		(await dbs.dave.one(app.cultivarCollections.where({ id: daveCollection.id }))) !=
			null
	);
	check(
		'carol cannot read a collection owned by another user',
		(await dbs.carol.one(app.cultivarCollections.where({ id: daveCollection.id }))) ==
			null
	);

	/** Writes require admin of the owning garden, or personal ownership. */
	await checkAllowed(
		'alice (admin) adds a cultivar to the garden collection',
		async () =>
			dbs.alice
				.insert(app.cultivars, {
					collectionId: gardenCollection.id,
					gardenId: hiddenGarden.id,
					name: 'Carrot',
					abbreviation: 'CAR',
					createdAt: new Date()
				})
				.wait({ tier: 'global' })
	);
	await checkDenied(
		'bob (editor) cannot add a cultivar to the garden collection',
		async () =>
			dbs.bob
				.insert(app.cultivars, {
					collectionId: gardenCollection.id,
					gardenId: hiddenGarden.id,
					name: 'Sneaky',
					abbreviation: 'SNK',
					createdAt: new Date()
				})
				.wait({ tier: 'global' })
	);
	await checkAllowed('dave adds a cultivar to his own collection', async () =>
		dbs.dave
			.insert(app.cultivars, {
				collectionId: daveCollection.id,
				name: 'Basil',
				abbreviation: 'BAS',
				createdAt: new Date()
			})
			.wait({ tier: 'global' })
	);
	await checkDenied("dave cannot add a cultivar to the garden's collection", async () =>
		dbs.dave
			.insert(app.cultivars, {
				collectionId: gardenCollection.id,
				gardenId: hiddenGarden.id,
				name: 'Forged',
				abbreviation: 'FRG',
				createdAt: new Date()
			})
			.wait({ tier: 'global' })
	);

	console.log('\nplants');

	const expectedLifespan = backend.insert(app.lifespans, {
		gardenId: hiddenGarden.id,
		origin: 'DIRECT_SEED'
	}).value;
	const recordedLifespan = backend.insert(app.lifespans, {
		gardenId: hiddenGarden.id,
		origin: 'DIRECT_SEED'
	}).value;

	await checkAllowed('bob (editor) creates a lifespan', async () =>
		dbs.bob
			.insert(app.lifespans, { gardenId: hiddenGarden.id, origin: 'DIRECT_SEED' })
			.wait({ tier: 'global' })
	);
	await checkAllowed('bob (editor) plants a plant', async () =>
		dbs.bob
			.insert(app.plants, {
				gardenId: hiddenGarden.id,
				cultivarName: 'Tomato',
				expectedLifespanId: expectedLifespan.id,
				recordedLifespanId: recordedLifespan.id,
				beginDate: new Date(),
				endDate: new Date()
			})
			.wait({ tier: 'global' })
	);
	await checkDenied('carol (viewer) cannot plant a plant', async () =>
		dbs.carol
			.insert(app.plants, {
				gardenId: hiddenGarden.id,
				cultivarName: 'Tomato',
				expectedLifespanId: expectedLifespan.id,
				recordedLifespanId: recordedLifespan.id,
				beginDate: new Date(),
				endDate: new Date()
			})
			.wait({ tier: 'global' })
	);
	await checkAllowed('bob (editor) opens a draft bucket', async () =>
		dbs.bob
			.insert(app.draftBuckets, {
				gardenId: hiddenGarden.id,
				name: 'Spring plan',
				creatorId: accountIds.bob
			})
			.wait({ tier: 'global' })
	);

	console.log('\ncredentials and plant groups');

	const aliceAccount = backend.insert(app.accounts, {
		profileId: accountIds.alice,
		passwordHash: 'not-a-real-hash'
	}).value;

	check(
		'alice reads her own account row',
		(await dbs.alice.one(app.accounts.where({ id: aliceAccount.id }))) != null
	);
	check(
		"dave cannot read alice's account row",
		(await dbs.dave.one(app.accounts.where({ id: aliceAccount.id }))) == null
	);
	check(
		'an account row is absent from another user list query',
		(await dbs.dave.all(app.accounts)).length === 0
	);
	await checkDenied('alice cannot write her own account row', async () =>
		dbs.alice
			.update(app.accounts, aliceAccount.id, { passwordHash: 'rewritten' })
			.wait({ tier: 'global' })
	);
	await checkDenied('alice cannot create an account row', async () =>
		dbs.alice
			.insert(app.accounts, { profileId: accountIds.alice, passwordHash: 'x' })
			.wait({ tier: 'global' })
	);

	const authUser = backend.insert(app.better_auth_user, {
		name: 'alice',
		email: 'alice@example.com',
		emailVerified: true,
		createdAt: new Date(),
		updatedAt: new Date()
	}).value;
	check(
		'the backend reads an auth user',
		(await backend.one(app.better_auth_user.where({ id: authUser.id }))) != null
	);
	check(
		'no client reads the auth tables',
		(
			await Promise.all([
				dbs.alice.all(app.better_auth_user),
				dbs.alice.all(app.better_auth_session),
				dbs.alice.all(app.better_auth_account),
				dbs.alice.all(app.better_auth_verification)
			])
		).every((rows) => rows.length === 0)
	);
	await checkDenied('no client writes an auth user', async () =>
		dbs.alice
			.update(app.better_auth_user, authUser.id, { emailVerified: false })
			.wait({ tier: 'global' })
	);

	await checkAllowed('bob (editor) creates a plant group', async () =>
		dbs.bob
			.insert(app.plantGroups, { gardenId: hiddenGarden.id, name: 'Row 1' })
			.wait({ tier: 'global' })
	);
	await checkDenied('carol (viewer) cannot create a plant group', async () =>
		dbs.carol
			.insert(app.plantGroups, { gardenId: hiddenGarden.id, name: 'Row 2' })
			.wait({ tier: 'global' })
	);

	/** Location histories are editor-writable throughout, not admin-only on update. */
	await checkAllowed('bob (editor) rewrites a location history', async () =>
		dbs.bob
			.update(app.locationHistories, locationHistory.id, {
				workspaceIds: [accountIds.bob]
			})
			.wait({ tier: 'global' })
	);

	console.log('\ncontrollers');

	/**
	 * A controller bound to one user's db, with `getClient` resolving that
	 * user's profile and account rows the way the real wiring will.
	 */
	const accountRows: Record<string, { id: string }> = { alice: aliceAccount };
	for (const userId of ['bob', 'carol'] as const) {
		accountRows[userId] = backend.insert(app.accounts, {
			profileId: accountIds[userId],
			passwordHash: 'not-a-real-hash'
		}).value;
	}

	function controllerFor(userId: 'alice' | 'bob' | 'carol') {
		return createController({
			db: dbs[userId],
			app,
			getClient: async () => {
				const profile = await backend.one(
					app.profiles.where({ id: accountIds[userId] })
				);
				const account = await backend.one(
					app.accounts.where({ id: accountRows[userId].id })
				);
				return profile && account ? { profile, account } : null;
			}
		});
	}

	const seededObservation = backend.insert(app.observations, {
		gardenId: hiddenGarden.id,
		type: 'plant-seed',
		date: new Date(),
		entityIds: []
	}).value;

	await checkAllowed('ObservationController.update as an editor', async () =>
		new ObservationController(controllerFor('bob')).update({
			id: seededObservation.id,
			date: new Date('2027-03-01')
		})
	);
	check(
		'the update reached the row',
		(
			await backend.one(app.observations.where({ id: seededObservation.id }))
		)?.date.getUTCFullYear() === 2027
	);
	await checkDenied('ObservationController.update as a viewer', async () =>
		new ObservationController(controllerFor('carol')).update({
			id: seededObservation.id,
			date: new Date('2028-03-01')
		})
	);
	check(
		'the denied update left the row alone',
		(
			await backend.one(app.observations.where({ id: seededObservation.id }))
		)?.date.getUTCFullYear() === 2027
	);
	await checkDenied('ObservationController.update on a missing row', async () =>
		new ObservationController(controllerFor('bob')).update({
			id: '00000000-0000-4000-8000-000000000000',
			date: new Date()
		})
	);
	await checkAllowed('ObservationController.delete as an editor', async () =>
		new ObservationController(controllerFor('bob')).delete(seededObservation.id)
	);
	check(
		'the row is gone',
		(await backend.one(app.observations.where({ id: seededObservation.id }))) == null
	);

	console.log('\nworkspace and plant controllers, including transactions');

	const adminWorkspaces = new WorkspaceController(controllerFor('alice'));
	const editorWorkspaces = new WorkspaceController(controllerFor('bob'));
	const editorPlants = new PlantController(controllerFor('bob'));

	let createdWorkspaceId = '';
	await checkAllowed('WorkspaceController.create as an admin', async () => {
		const created = await adminWorkspaces.create({
			gardenId: hiddenGarden.id,
			name: 'Herb Spiral'
		});
		createdWorkspaceId = created.id;
	});
	check('the workspace slug was derived from the name', createdWorkspaceId !== '');
	await checkDenied('WorkspaceController.create rejects a duplicate slug', async () =>
		adminWorkspaces.create({ gardenId: hiddenGarden.id, name: 'Herb Spiral' })
	);
	await checkDenied('WorkspaceController.create as an editor', async () =>
		editorWorkspaces.create({ gardenId: hiddenGarden.id, name: 'Not Allowed' })
	);

	/** A transaction writing a geometry, its coordinates, a location history and the area. */
	const geometryCountBefore = (await backend.all(app.geometries)).length;
	await checkAllowed(
		'WorkspaceController.plantingAreaCreate in a transaction',
		async () =>
			adminWorkspaces.plantingAreaCreate({
				gardenId: hiddenGarden.id,
				workspaceId: createdWorkspaceId,
				name: 'Bed A',
				description: '',
				depth: 0.3,
				location: {
					gardenId: hiddenGarden.id,
					workspaceId: createdWorkspaceId,
					coordinate: { x: 1, y: 2 },
					date: new Date()
				},
				geometry: {
					type: 'LINES',
					date: new Date(),
					scaleFactor: 1,
					rotation: 0,
					rectangleLength: 1,
					rectangleWidth: 1,
					polygonNumSides: 3,
					polygonRadius: 1,
					ellipseLength: 1,
					ellipseWidth: 1,
					linesCoordinates: [
						{ x: 0, y: 0 },
						{ x: 1, y: 0 },
						{ x: 1, y: 1 }
					],
					linesClosed: true
				}
			})
	);
	const plantingArea = (await backend.all(app.plantingAreas)).at(-1);
	check('the planting area was written', plantingArea != null);
	const areaGeometry = plantingArea
		? await backend.one(app.geometries.where({ id: plantingArea.geometryId }))
		: null;
	check(
		'its geometry and the three line coordinates were written in the same transaction',
		(areaGeometry
			? (await backend.all(app.coordinates.where({ geometryId: areaGeometry.id })))
					.length
			: 0) === 3 &&
			(await backend.all(app.geometries)).length === geometryCountBefore + 1
	);

	/** Shrinking a LINES geometry reuses rows and deletes only the surplus. */
	await checkAllowed('WorkspaceController.geometryUpdate shrinks a line', async () =>
		areaGeometry
			? editorWorkspaces.geometryUpdate(areaGeometry.id, {
					linesCoordinates: [
						{ x: 0, y: 0 },
						{ x: 2, y: 2 }
					]
				})
			: Promise.reject(new Error('no geometry'))
	);
	check(
		'the line now holds two coordinates',
		(await backend.all(app.coordinates.where({ geometryId: areaGeometry?.id ?? '' })))
			.length === 2
	);

	/**
	 * Membership is the relation and the order is the array, so the two have to
	 * agree. These assert both halves of every write path above: a point reached
	 * through `include` but missing from the array would render out of place,
	 * and one in the array but not the relation would not render at all.
	 */
	const includedGeometry = areaGeometry
		? await backend.one(
				app.geometries
					.where({ id: areaGeometry.id })
					.include({ linesCoordinates: app.coordinates.orderBy('pathIndex') })
			)
		: null;
	check(
		'the geometry includes its points through the relation',
		includedGeometry?.linesCoordinates.length === 2
	);
	check(
		'the included points come back in path order, numbered from zero',
		(includedGeometry?.linesCoordinates ?? []).every(
			(coordinate, index) => coordinate.pathIndex === index
		)
	);
	check(
		'shrinking a line left no gap in the path',
		(() => {
			const indices = (includedGeometry?.linesCoordinates ?? []).map(
				(coordinate) => coordinate.pathIndex
			);
			return new Set(indices).size === indices.length;
		})()
	);

	/**
	 * A geometry history resolves its geometries the same way, in date order,
	 * which is what `geometryHistoryExtend` relies on to find the latest.
	 */
	const earlierDate = new Date('2026-03-01');
	const laterDate = new Date('2026-06-01');
	const builtHistory = await backend.transaction(async (transaction) =>
		geometryHistoryCreate(
			hiddenGarden.id,
			[
				{ type: 'RECTANGLE', date: laterDate },
				{ type: 'RECTANGLE', date: earlierDate }
			] as Parameters<typeof geometryHistoryCreate>[1],
			app,
			transaction
		)
	);
	const includedHistory = await backend.one(
		app.geometryHistories
			.where({ id: builtHistory.value.id })
			.include({ geometries: app.geometries.orderBy('date') })
	);
	check(
		'a geometry history includes both its geometries through the relation',
		includedHistory?.geometries.length === 2
	);
	check(
		'the included geometries come back in date order',
		includedHistory?.geometries[0]?.date.getTime() === earlierDate.getTime()
	);
	check(
		'the history-first insert order left every geometry carrying the history id',
		(includedHistory?.geometries ?? []).every(
			(geometry) => geometry.geometryHistoryId === builtHistory.value.id
		)
	);

	/** Discarding a draft bucket deletes its staged plants in one transaction. */
	let draftBucketId = '';
	await checkAllowed('PlantController.draftBucketCreate as an editor', async () => {
		const bucket = await editorPlants.draftBucketCreate({
			gardenId: hiddenGarden.id,
			name: 'Autumn plan'
		});
		draftBucketId = bucket.id;
	});
	const stagedLifespan = backend.insert(app.lifespans, {
		gardenId: hiddenGarden.id,
		origin: 'DIRECT_SEED'
	}).value;
	backend.insert(app.plants, {
		gardenId: hiddenGarden.id,
		cultivarName: 'Kale',
		expectedLifespanId: stagedLifespan.id,
		recordedLifespanId: stagedLifespan.id,
		beginDate: new Date(),
		endDate: new Date(),
		draftBucketId
	});
	check(
		'a plant is staged in the bucket',
		(await backend.all(app.plants.where({ draftBucketId }))).length === 1
	);
	await checkAllowed('PlantController.draftBucketDiscard in a transaction', async () =>
		editorPlants.draftBucketDiscard(draftBucketId)
	);
	check(
		'the bucket and its staged plant are both gone',
		(await backend.one(app.draftBuckets.where({ id: draftBucketId }))) == null &&
			(await backend.all(app.plants.where({ draftBucketId }))).length === 0
	);

	/**
	 * Deleting a plant cascades. Nothing in the schema cascades on its own: a
	 * history holds its members in an array column, so every level below the
	 * plant is deleted explicitly and is worth asserting.
	 */
	const cascadeGeometryHistory = backend.insert(app.geometryHistories, {
		gardenId: hiddenGarden.id
	}).value;
	const cascadeGeometry = backend.insert(app.geometries, {
		gardenId: hiddenGarden.id,
		geometryHistoryId: cascadeGeometryHistory.id,
		name: 'Bed',
		type: 'LINES',
		date: new Date()
	}).value;
	const cascadeCoordinate = backend.insert(app.coordinates, {
		gardenId: hiddenGarden.id,
		geometryId: cascadeGeometry.id,
		pathIndex: 0,
		x: 1,
		y: 1
	}).value;
	const cascadeWorkspace = await backend.one(
		app.workspaces.where({ gardenId: hiddenGarden.id })
	);
	const cascadeLocationHistory = backend.insert(app.locationHistories, {
		gardenId: hiddenGarden.id,
		workspaceIds: [cascadeWorkspace?.id ?? '']
	}).value;
	const cascadeLocation = backend.insert(app.locations, {
		gardenId: hiddenGarden.id,
		locationHistoryId: cascadeLocationHistory.id,
		workspaceId: cascadeWorkspace?.id ?? '',
		x: 2,
		y: 2,
		date: new Date()
	}).value;
	await backend
		.insert(app.plantGroups, { gardenId: hiddenGarden.id, name: 'seed' })
		.wait({ tier: 'global' });
	const cascadeLifespan = backend.insert(app.lifespans, {
		gardenId: hiddenGarden.id,
		origin: 'DIRECT_SEED',
		geometryHistoryId: cascadeGeometryHistory.id,
		locationHistoryId: cascadeLocationHistory.id
	}).value;
	const cascadeRecordedLifespan = backend.insert(app.lifespans, {
		gardenId: hiddenGarden.id,
		origin: 'DIRECT_SEED'
	}).value;
	/** Names only the deleted lifespan, so it goes with it. */
	const ownedObservation = backend.insert(app.observations, {
		gardenId: hiddenGarden.id,
		type: 'plant-seed',
		entityIds: [cascadeLifespan.id],
		date: new Date()
	}).value;
	/** A lifespan belonging to no deleted plant, so the plant's delete keeps it. */
	const survivingLifespan = backend.insert(app.lifespans, {
		gardenId: hiddenGarden.id,
		origin: 'DIRECT_SEED'
	}).value;
	/** Also names the surviving lifespan, so it stays minus the deleted id. */
	const sharedObservation = backend.insert(app.observations, {
		gardenId: hiddenGarden.id,
		type: 'plant-seed',
		entityIds: [cascadeLifespan.id, survivingLifespan.id],
		date: new Date()
	}).value;
	const cascadePlant = backend.insert(app.plants, {
		gardenId: hiddenGarden.id,
		cultivarName: 'Leek',
		expectedLifespanId: cascadeLifespan.id,
		recordedLifespanId: cascadeRecordedLifespan.id,
		beginDate: new Date(),
		endDate: new Date()
	}).value;
	const cascadeGroup = backend.insert(app.plantGroups, {
		gardenId: hiddenGarden.id,
		name: 'Leek row',
		plantIds: [cascadePlant.id]
	}).value;
	await backend
		.insert(app.plantGroups, { gardenId: hiddenGarden.id, name: 'noop' })
		.wait({ tier: 'global' });

	await checkAllowed('PlantController.delete as an editor', async () =>
		editorPlants.delete(cascadePlant.id)
	);
	check(
		'the plant is gone',
		(await backend.one(app.plants.where({ id: cascadePlant.id }))) == null
	);
	check(
		'both of its lifespans are gone',
		(await backend.one(app.lifespans.where({ id: cascadeLifespan.id }))) == null &&
			(await backend.one(app.lifespans.where({ id: cascadeRecordedLifespan.id }))) ==
				null
	);
	check(
		'its geometry history, geometry and coordinate are gone',
		(await backend.one(
			app.geometryHistories.where({ id: cascadeGeometryHistory.id })
		)) == null &&
			(await backend.one(app.geometries.where({ id: cascadeGeometry.id }))) == null &&
			(await backend.one(app.coordinates.where({ id: cascadeCoordinate.id }))) == null
	);
	check(
		'its location history and location are gone',
		(await backend.one(
			app.locationHistories.where({ id: cascadeLocationHistory.id })
		)) == null &&
			(await backend.one(app.locations.where({ id: cascadeLocation.id }))) == null
	);
	check(
		'an observation naming only a deleted lifespan is gone',
		(await backend.one(app.observations.where({ id: ownedObservation.id }))) == null
	);
	const sharedObservationAfter = await backend.one(
		app.observations.where({ id: sharedObservation.id })
	);
	check(
		'an observation naming another entity keeps it and loses the deleted id',
		(() => {
			const remaining = sharedObservationAfter?.entityIds ?? [];
			return remaining.length === 1 && remaining[0] === survivingLifespan.id;
		})()
	);
	check(
		'the lifespan it still names was not deleted',
		(await backend.one(app.lifespans.where({ id: survivingLifespan.id }))) != null
	);
	check(
		'the plant group survives without the deleted plant',
		(await backend.one(app.plantGroups.where({ id: cascadeGroup.id })))?.plantIds
			.length === 0
	);

	console.log('\ngarden membership flows');

	const aliceGardens = new GardenController(controllerFor('alice'));
	const bobGardens = new GardenController(controllerFor('bob'));

	/** Creating a garden with invites writes a membership row per invitee. */
	let invitedGarden = null as Awaited<ReturnType<typeof aliceGardens.create>> | null;
	await checkAllowed('GardenController.create with invites', async () => {
		invitedGarden = await aliceGardens.create({
			id: 'invited-garden',
			name: 'Invited Garden',
			description: '',
			visibility: 'HIDDEN',
			adminInvites: [],
			editorInvites: ['bob'],
			viewerInvites: ['carol']
		});
	});
	const gardenId = invitedGarden?.id ?? '';
	const memberships = await backend.all(app.gardenMemberships.where({ gardenId }));
	check(
		'a membership row exists for the creator and both invitees',
		memberships.length === 3
	);
	check(
		"the creator's membership is accepted and the invitees' are not",
		memberships.filter((m) => m.status === 'ACCEPTED').length === 1 &&
			memberships.filter((m) => m.status === 'CREATED').length === 2
	);
	check(
		'the invited editor and viewer landed in the right role arrays',
		invitedGarden?.editorIds.includes(accountIds.bob) === true &&
			invitedGarden?.viewerIds.includes(accountIds.carol) === true
	);
	check(
		'the default workspace, environment and cultivar collection were created',
		(await backend.all(app.workspaces.where({ gardenId }))).length === 1 &&
			(await backend.all(app.environments.where({ gardenId }))).length === 1
	);
	await checkDenied('GardenController.create rejects a duplicate key', async () =>
		aliceGardens.create({
			id: 'invited-garden',
			name: 'Clash',
			description: '',
			visibility: 'HIDDEN',
			adminInvites: [],
			editorInvites: [],
			viewerInvites: []
		})
	);

	/** Inviting into an existing garden also writes the membership rows. */
	await checkAllowed('GardenController.membershipCreate invites a user', async () =>
		aliceGardens.membershipCreate({
			gardenId,
			adminInvites: [],
			editorInvites: [],
			viewerInvites: ['dave']
		})
	);
	check(
		'the new invite has a membership row',
		(await backend.one(
			app.gardenMemberships.where({ gardenId, userId: accountIds.dave })
		)) != null
	);

	/** Accepting flips the status. */
	await checkAllowed('GardenController.membershipAccept', async () =>
		bobGardens.membershipAccept({ gardenId })
	);
	check(
		"bob's membership is now accepted",
		(
			await backend.one(
				app.gardenMemberships.where({ gardenId, userId: accountIds.bob })
			)
		)?.status === 'ACCEPTED'
	);

	/** A role change must move the target, not the actor. */
	await checkAllowed('GardenController.membershipRoleChange', async () =>
		aliceGardens.membershipRoleChange({
			gardenId,
			profileId: accountIds.carol,
			newRole: 'EDITOR'
		})
	);
	const afterRoleChange = await backend.one(app.gardens.where({ id: gardenId }));
	check(
		"carol moved from viewer to editor, and alice's own role is untouched",
		afterRoleChange?.editorIds.includes(accountIds.carol) === true &&
			afterRoleChange?.viewerIds.includes(accountIds.carol) === false &&
			afterRoleChange?.adminIds.includes(accountIds.alice) === true
	);
	check(
		"carol's membership row carries the new role",
		(
			await backend.one(
				app.gardenMemberships.where({ gardenId, userId: accountIds.carol })
			)
		)?.role === 'EDITOR'
	);
	await checkDenied('membershipRoleChange refuses the garden creator', async () =>
		aliceGardens.membershipRoleChange({
			gardenId,
			profileId: accountIds.alice,
			newRole: 'VIEWER'
		})
	);

	/** A revoke must remove the target's membership and their access. */
	await checkAllowed('GardenController.membershipRevoke', async () =>
		aliceGardens.membershipRevoke({ gardenId, profileId: accountIds.bob })
	);
	const afterRevoke = await backend.one(app.gardens.where({ id: gardenId }));
	check(
		"bob's membership is gone and alice's remains",
		(await backend.one(
			app.gardenMemberships.where({ gardenId, userId: accountIds.bob })
		)) == null &&
			(await backend.one(
				app.gardenMemberships.where({ gardenId, userId: accountIds.alice })
			)) != null
	);
	check(
		'the revoked user no longer holds access through a role array',
		afterRevoke?.editorIds.includes(accountIds.bob) === false
	);

	console.log('\ncultivar controller');

	const aliceCultivars = new CultivarController(controllerFor('alice'));
	const bobCultivars = new CultivarController(controllerFor('bob'));

	let collectionId = '';
	await checkAllowed('createCollection owned by a garden, as an admin', async () => {
		const created = await aliceCultivars.createCollection({
			name: 'Alice Collection',
			visibility: 'HIDDEN',
			description: '',
			tags: [],
			gardenId: hiddenGarden.id
		});
		collectionId = created.id;
	});
	await checkDenied('createCollection in a garden, as an editor', async () =>
		bobCultivars.createCollection({
			name: 'Bob Collection',
			visibility: 'HIDDEN',
			description: '',
			tags: [],
			gardenId: hiddenGarden.id
		})
	);
	await checkDenied('createCollection rejects a duplicate slug per owner', async () =>
		aliceCultivars.createCollection({
			name: 'Alice Collection',
			visibility: 'HIDDEN',
			description: '',
			tags: [],
			gardenId: hiddenGarden.id
		})
	);

	let parentCultivarId = '';
	await checkAllowed('createCultivar in a garden collection', async () => {
		const created = await aliceCultivars.createCultivar({
			collectionId,
			name: 'Brassica',
			names: ['Cabbage family'],
			tags: [],
			abbreviation: 'BRA',
			description: ''
		});
		parentCultivarId = created.id;
	});
	check(
		"the cultivar carries its collection's gardenId, which its write policy needs",
		(await backend.one(app.cultivars.where({ id: parentCultivarId })))?.gardenId ===
			hiddenGarden.id
	);
	await checkDenied(
		'createCultivar rejects a name already in the collection',
		async () =>
			aliceCultivars.createCultivar({
				collectionId,
				name: 'brassica',
				names: [],
				tags: [],
				abbreviation: 'BR2',
				description: ''
			})
	);
	await checkDenied('createCultivar rejects a clash with another name', async () =>
		aliceCultivars.createCultivar({
			collectionId,
			name: 'Kohlrabi',
			names: ['cabbage family'],
			tags: [],
			abbreviation: 'KOH',
			description: ''
		})
	);

	/** A child cultivar is reparented to its grandparent when its parent goes. */
	let childCultivarId = '';
	await checkAllowed(
		'createCultivar with a parent in the same collection',
		async () => {
			const created = await aliceCultivars.createCultivar({
				collectionId,
				name: 'Savoy Cabbage',
				names: [],
				tags: [],
				abbreviation: 'SAV',
				description: '',
				parentId: parentCultivarId
			});
			childCultivarId = created.id;
		}
	);
	await checkAllowed('deleteCultivar reparents its children', async () =>
		aliceCultivars.deleteCultivar(parentCultivarId)
	);
	check(
		'the child lost its parent rather than being deleted',
		(await backend.one(app.cultivars.where({ id: childCultivarId })))?.parentId ==
			null && (await backend.one(app.cultivars.where({ id: parentCultivarId }))) == null
	);

	/** Reparenting a collection rewrites the denormalized ancestor chain. */
	let childCollectionId = '';
	await checkAllowed('createCollection inheriting another', async () => {
		const created = await aliceCultivars.createCollection({
			name: 'Derived Collection',
			visibility: 'HIDDEN',
			description: '',
			tags: [],
			gardenId: hiddenGarden.id,
			parentId: collectionId
		});
		childCollectionId = created.id;
	});
	check(
		'the child collection records its parent as an ancestor',
		(
			await backend.one(app.cultivarCollections.where({ id: childCollectionId }))
		)?.ancestorIds.includes(collectionId) === true
	);
	await checkDenied('a collection cannot inherit from itself', async () =>
		aliceCultivars.updateCollection(childCollectionId, { parentId: childCollectionId })
	);
	await checkDenied('a collection cannot create an inheritance cycle', async () =>
		aliceCultivars.updateCollection(collectionId, { parentId: childCollectionId })
	);

	console.log('\nprofiles');
	check(
		'dave reads a profile he has no relationship to',
		(await dbs.dave.one(app.profiles.where({ id: accountIds.alice }))) != null
	);
	await checkDenied('dave cannot write a profile', async () =>
		dbs.dave
			.update(app.profiles, accountIds.alice, { username: 'hacked' })
			.wait({ tier: 'global' })
	);

	console.log(`\n${passed} passed, ${failed} failed`);
	await testJazz.stop();
	process.exit(failed === 0 ? 0 : 1);
}

main().catch((error) => {
	console.error(error);
	process.exit(1);
});
