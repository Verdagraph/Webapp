import type { schema as s } from 'jazz-tools';

import type { AppSchema } from '../schema.js';

/** The `gardenMemberships` row handle a policy rule receives. */
type MembershipRow = s.Row<AppSchema, 'gardenMemberships'>;

/**
 * One builder per table, composed by the root `permissions` export. The
 * builders take the schema's permission tools as a parameter rather than
 * importing them, so this file never imports `../schema.js` at runtime (it
 * would be a cycle, since the root schema composes these builders).
 *
 * A missing operation is denied, so an omitted rule is deliberate. Gardens
 * have no `delete` rule because the Triplit schema had none either: gardens
 * are deactivated through `isActive`, not deleted by a client.
 */

/** Garden policies. */
export function buildGardensRules(tools: AppSchema) {
	const { session, anyOf, contains, ne } = tools;

	return {
		/** Readable if the garden is not hidden, or the caller is any member. */
		read: anyOf(
			{ visibility: ne('HIDDEN') },
			{ adminIds: contains(session.user) },
			{ editorIds: contains(session.user) },
			{ viewerIds: contains(session.user) }
		),
		/** A garden may only be created naming its creator as the caller. */
		insert: { creatorId: session.user },
		/** Configuration changes are admin-only. */
		update: { adminIds: contains(session.user) }
	};
}

/** Garden membership policies. */
export function buildGardenMembershipsRules(tools: AppSchema) {
	const { exists, session, anyOf, contains, ne } = tools;

	/**
	 * Most domain tables hang off a garden by `gardenId` and inherit its
	 * visibility rules. Phase 1 should check whether `allowedTo.read(...)`
	 * relation inheritance expresses this more directly before copying this
	 * shape across every remaining domain.
	 */
	const gardenReadable = (row: MembershipRow) =>
		anyOf(
			exists.gardens({ id: row.gardenId, visibility: ne('HIDDEN') }),
			exists.gardens({ id: row.gardenId, adminIds: contains(session.user) }),
			exists.gardens({ id: row.gardenId, editorIds: contains(session.user) }),
			exists.gardens({ id: row.gardenId, viewerIds: contains(session.user) })
		);

	const gardenAdmin = (row: MembershipRow) =>
		exists.gardens({ id: row.gardenId, adminIds: contains(session.user) });

	return {
		read: gardenReadable,
		/** Only a garden's admins may invite. */
		insert: gardenAdmin,
		/**
		 * An admin may change any membership; the subject may change their own
		 * (accepting an invite, toggling `favorite`).
		 */
		update: (row: MembershipRow) => anyOf(gardenAdmin(row), { userId: session.user }),
		/** An admin may revoke; the subject may leave. */
		delete: (row: MembershipRow) => anyOf(gardenAdmin(row), { userId: session.user })
	};
}
