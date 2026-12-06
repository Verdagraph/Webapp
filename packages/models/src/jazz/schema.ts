import { schema as s } from 'jazz-tools';

import {
	buildGardenMembershipsRules,
	buildGardensRules
} from './gardens/permissions.js';
import { gardenSchema } from './gardens/schema.js';
import { buildProfilesRules } from './profiles/permissions.js';
import { profileSchema } from './profiles/schema.js';

/**
 * Phase 0 of the Jazz beta migration: the gardens domain only, with a thin
 * `profiles` table for membership lookups. Nothing in the app reads this yet;
 * `jazz-verify.ts` at the package root exercises it against an in-process
 * store. Phase 1 promotes this subtree over the Triplit schemas in
 * `src/<domain>/schema.ts` and deletes this directory.
 *
 * `createdAt` columns are deliberately absent: Jazz supplies `$createdAt`,
 * `$createdBy`, `$updatedAt` and `$updatedBy`, and `jazz-tools generate`
 * refuses columns that duplicate them.
 */
export const schema = s.defineSchema({
	...profileSchema,
	...gardenSchema
});

export type AppSchema = typeof schema;

export const permissions = schema.definePermissions({
	profiles: buildProfilesRules(schema),
	gardens: buildGardensRules(schema),
	gardenMemberships: buildGardenMembershipsRules(schema)
});
