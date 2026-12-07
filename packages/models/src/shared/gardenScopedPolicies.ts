import type { AppSchema } from '../schema.js';

/**
 * Most domain tables hang off a garden by a `gardenId` column and share the
 * garden's access rules: readable when the garden is not HIDDEN or the caller
 * is any member, writable by admins and editors. These builders hold that one
 * shape so each domain's permissions file only states where it differs, which
 * for planting areas and workspaces means restricting writes to admins.
 *
 * The row parameter is the minimum structural shape rather than a specific
 * table's row type, so one builder serves every garden-scoped table.
 */
export type GardenScopedRow = { gardenId: unknown };

export function gardenScopedPolicies(tools: AppSchema) {
	const { exists, session, anyOf, contains, ne } = tools;

	const gardenWhere = (row: GardenScopedRow, extra: object) =>
		exists.gardens({ id: row.gardenId as never, ...extra } as never);

	/** The garden is public, or the caller holds any role in it. */
	const readable = (row: GardenScopedRow) =>
		anyOf(
			gardenWhere(row, { visibility: ne('HIDDEN') }),
			gardenWhere(row, { adminIds: contains(session.user) }),
			gardenWhere(row, { editorIds: contains(session.user) }),
			gardenWhere(row, { viewerIds: contains(session.user) })
		);

	/** Routine model changes: adding plants, recording observations. */
	const adminOrEditor = (row: GardenScopedRow) =>
		anyOf(
			gardenWhere(row, { adminIds: contains(session.user) }),
			gardenWhere(row, { editorIds: contains(session.user) })
		);

	/** Configuration changes: workspaces, planting areas, cultivar collections. */
	const adminOnly = (row: GardenScopedRow) =>
		gardenWhere(row, { adminIds: contains(session.user) });

	return { readable, adminOrEditor, adminOnly };
}

/**
 * The rule set shared by every garden-scoped table whose writes are open to
 * editors, which is most of them.
 */
export function gardenScopedEditableRules(tools: AppSchema) {
	const { readable, adminOrEditor } = gardenScopedPolicies(tools);
	return {
		read: readable,
		insert: adminOrEditor,
		update: adminOrEditor,
		delete: adminOrEditor
	};
}

/** The same, for tables whose writes are configuration and so admin-only. */
export function gardenScopedAdminRules(tools: AppSchema) {
	const { readable, adminOnly } = gardenScopedPolicies(tools);
	return {
		read: readable,
		insert: adminOnly,
		update: adminOnly,
		delete: adminOnly
	};
}
