import cultivarsSeed from './cultivars';
import environmentSeed from './environments';
import gardenSeed from './garden';
import plantingAreasSeed from './plantingAreas';
import plantsSeed from './plants';
import { type SeedRows, type SeedTable } from './types';
import userSeed from './user';
import workspacesSeed from './workspace';

/**
 * Each part of the garden, in the order it reads most clearly. The insert order
 * is decided by `insertSeed`, not here.
 */
const seeds: Array<(profileId: string) => SeedRows> = [
	userSeed,
	gardenSeed,
	environmentSeed,
	cultivarsSeed,
	workspacesSeed,
	plantingAreasSeed,
	plantsSeed
];

/**
 * The whole garden, as rows to insert.
 * @param profileId The device account's id, which owns the seeded garden.
 */
export function seed(profileId: string): SeedRows {
	return seeds.reduce<SeedRows>(
		(merged, seed) => mergeSeeds(merged, seed(profileId)),
		{}
	);
}

/**
 * @returns the two seeds merged, each table holding the rows of both.
 */
export function mergeSeeds(seedA: SeedRows, seedB: SeedRows): SeedRows {
	const merged: SeedRows = { ...seedA };
	for (const table of Object.keys(seedB) as SeedTable[]) {
		const rows = seedB[table];
		if (!rows) continue;
		/**
		 * Assigned through a widened view: the key is a union here, so
		 * TypeScript will not accept one table's rows into the mapped type
		 * even though both sides came from the same key.
		 */
		(merged as Record<SeedTable, unknown>)[table] = [...(merged[table] ?? []), ...rows];
	}
	return merged;
}
