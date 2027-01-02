import { v5 as uuidV5 } from 'uuid';

/**
 * Namespace for every id derived by `seedUuid`. Generated once and fixed
 * forever: changing it re-points every seeded row at a new id, so a re-seed
 * would duplicate the catalogue rather than update it.
 */
const SEED_UUID_NAMESPACE = '2df711f7-e696-4ce5-a84a-7a5f6602eb6a';

/**
 * The stable uuid for a seeded row, derived from a readable key.
 *
 * Seed and system rows need ids that are fixed across re-seeds, because the
 * rows they identify have no natural key to match on instead: cultivars carry
 * a name but no slug. Triplit accepted the readable keys themselves as ids;
 * Jazz declares these columns `uuid` and rejects anything else on both insert
 * and query, so the readable key becomes the derivation input rather than the
 * id.
 *
 * UUIDv5, so the mapping is a pure function of the key: the same key yields
 * the same id in the browser and on the server, with no generated data to keep
 * in step.
 * @param key The readable key identifying the row, unique within the seed set.
 * @returns A version 5 uuid.
 */
export function seedUuid(key: string): string {
	return uuidV5(key, SEED_UUID_NAMESPACE);
}
