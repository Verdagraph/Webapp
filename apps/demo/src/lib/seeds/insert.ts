import type { TableProxy } from 'jazz-tools';

import { type Db, app } from '@vdg-webapp/models';

import { type SeedRows, type SeedTable } from './types';

/**
 * Tables in an order that never inserts a row before the row it references.
 * Derived from the generated `one:` relations; a self-reference (a cultivar's
 * parent cultivar) orders rows within a table rather than the tables
 * themselves, and the seed already lists those parents first.
 *
 * `observations` is last despite depending only on `gardens`: it points at
 * plants and lifespans through `entityIds`, a plain array rather than a
 * declared relation, so that dependency is real but invisible here.
 */
const insertOrder: SeedTable[] = [
	'profiles',
	'accounts',
	'gardens',
	'cultivarCollections',
	'draftBuckets',
	'gardenMemberships',
	'geometryHistories',
	'locationHistories',
	'plantGroups',
	'workspaces',
	'cultivars',
	'environments',
	'geometries',
	'lifespans',
	'locations',
	'coordinates',
	'plantingAreas',
	'plants',
	'observations'
];

/**
 * The bindings under one row type, which is all an insert driven by a table
 * name needs. The per-table types are what `SeedRows` checks a seed against
 * where it is written; here the table name is a union and TypeScript can no
 * longer pair it with the matching row type.
 */
const tables = app as unknown as Record<
	SeedTable,
	TableProxy<unknown, Record<string, unknown>>
>;

/**
 * Writes a seed into the database as one transaction.
 *
 * One transaction so a demo never renders against a half-built garden: its
 * queries fire on mount, and would otherwise see plants whose lifespans have
 * not arrived yet.
 * @param db The database to write to.
 * @param rows The rows to insert, keyed by table.
 */
export async function insertSeed(db: Db, rows: SeedRows): Promise<void> {
	await db.transaction((transaction) => {
		for (const table of insertOrder) {
			for (const row of rows[table] ?? []) {
				const { id, ...values } = row;
				transaction.insert(tables[table], values, id ? { id } : undefined);
			}
		}
	});
}
