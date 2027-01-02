import { seedUuid } from '../utils/seedUuid.js';

/**
 * The cultivar collection every garden inherits from. It is owned by no user and no garden:
 * the permission rules only let a user write collections they own or administer, so only
 * a trusted seed using the service token can create or change it, while its PUBLIC visibility
 * lets everyone read it.
 */

/** Its slug, which is how a garden looks the collection up when inheriting from it. */
export const DEFAULT_CULTIVAR_COLLECTION_SLUG = 'west-coast-seeds';

/** Its row id, derived from the slug so a re-seed updates the same collection. */
export const DEFAULT_CULTIVAR_COLLECTION_ID = seedUuid(
	DEFAULT_CULTIVAR_COLLECTION_SLUG
);
