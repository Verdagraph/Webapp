import type { AppSchema } from '../schema.js';

/**
 * Collections are owned either by a user or by a garden, and a garden-owned
 * one overrides user ownership. So these rules are not the shared
 * garden-scoped shape: ownership is checked before falling back to garden
 * membership, and `gardenId` may be absent entirely.
 */
export function buildCultivarCollectionsRules(tools: AppSchema) {
	const { exists, session, anyOf, contains, ne } = tools;

	const inGarden = (row: { gardenId: unknown }, extra: object) =>
		exists.gardens({ id: row.gardenId as never, ...extra } as never);

	const owner = (row: { gardenId: unknown }) =>
		anyOf(
			{ userId: session.user },
			inGarden(row, { adminIds: contains(session.user) })
		);

	return {
		/** Public, the caller's own, or belonging to a garden they are in. */
		read: (row: { gardenId: unknown }) =>
			anyOf(
				{ visibility: ne('HIDDEN') },
				{ userId: session.user },
				inGarden(row, { adminIds: contains(session.user) }),
				inGarden(row, { editorIds: contains(session.user) }),
				inGarden(row, { viewerIds: contains(session.user) })
			),
		/** The owner, or an admin of the owning garden. */
		insert: owner,
		update: owner,
		delete: owner
	};
}

/**
 * Cultivars inherit their collection's access. Collection-level facts are read
 * through the collection, but garden membership is tested against the
 * cultivar's own denormalized `gardenId`, because a policy cannot test array
 * membership across a relation hop.
 */
export function buildCultivarsRules(tools: AppSchema) {
	const { exists, session, anyOf, contains, ne } = tools;

	type CultivarRow = { collectionId: unknown; gardenId: unknown };

	const collectionWhere = (row: CultivarRow, extra: object) =>
		exists.cultivarCollections({ id: row.collectionId as never, ...extra } as never);

	const inGarden = (row: CultivarRow, extra: object) =>
		exists.gardens({ id: row.gardenId as never, ...extra } as never);

	const ownedByCaller = (row: CultivarRow) =>
		collectionWhere(row, { userId: session.user });

	const writable = (row: CultivarRow) =>
		anyOf(ownedByCaller(row), inGarden(row, { adminIds: contains(session.user) }));

	return {
		read: (row: CultivarRow) =>
			anyOf(
				collectionWhere(row, { visibility: ne('HIDDEN') }),
				ownedByCaller(row),
				inGarden(row, { adminIds: contains(session.user) }),
				inGarden(row, { editorIds: contains(session.user) }),
				inGarden(row, { viewerIds: contains(session.user) })
			),
		insert: writable,
		update: writable,
		delete: writable
	};
}
