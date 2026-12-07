import { type Plant } from './types.js';

/**
 * Whether a plant is still staged in an uncommitted draft bucket, and so
 * excluded from official garden state. Centralizes the definition of
 * "official" so Action generation, yield totals and any future Generator
 * input all read it the same way.
 *
 * Requires the plant's `draftBucket` to have been populated by whichever
 * context loaded it, since a relation is not resolved on read.
 */
export function isDraftPlant(plant: Plant): boolean {
	return plant.draftBucketId != null && plant.draftBucket?.committed !== true;
}
