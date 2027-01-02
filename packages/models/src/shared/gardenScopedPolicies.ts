import type { AppSchema } from '../schema.js';

/**
 * The condition object `exists.gardens(...)` accepts. `exists` also takes
 * nested policies, booleans and callbacks, so the plain object form is picked
 * out of that union by a column only a gardens condition has.
 */
type GardenConditions = Extract<
	Parameters<AppSchema['exists']['gardens']>[0],
	{ visibility?: unknown }
>;

/**
 * Most domain tables hang off a garden by a `gardenId` column and share the
 * garden's access rules: readable when the garden is not HIDDEN or the caller
 * is any member, writable by admins and editors. These builders hold that one
 * shape so each domain's permissions file only states where it differs, which
 * for planting areas and workspaces means restricting writes to admins.
 *
 * The row parameter is the minimum structural shape rather than a specific
 * table's row type, so one builder serves every garden-scoped table. A rule
 * callback hands over column handles rather than values, so the one column
 * these builders need is typed as whatever `gardens.id` can be compared with.
 * Every table using these rules declares `gardenId` as a required `s.uuid()`;
 * an optional one would not compare against the non-nullable `gardens.id`,
 * which is why cultivars state their own rules.
 */
export type GardenScopedRow = { gardenId: NonNullable<GardenConditions['id']> };

export function gardenScopedPolicies(tools: AppSchema) {
	const { exists, session, anyOf, contains, ne } = tools;

	const gardenWhere = (row: GardenScopedRow, extra: GardenConditions) =>
		exists.gardens({ id: row.gardenId, ...extra });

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
