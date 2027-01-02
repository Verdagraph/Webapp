import { schema as s } from 'jazz-tools';

import { permissions as authPermissions, tables as authTables } from './auth/schema.js';
import { buildAccountsRules } from './credentials/permissions.js';
import { credentialSchema } from './credentials/schema.js';
import {
	buildCultivarCollectionsRules,
	buildCultivarsRules
} from './cultivars/permissions.js';
import { cultivarSchema } from './cultivars/schema.js';
import { buildEnvironmentsRules } from './environments/permissions.js';
import { environmentSchema } from './environments/schema.js';
import {
	buildGardenMembershipsRules,
	buildGardensRules
} from './gardens/permissions.js';
import { gardenSchema } from './gardens/schema.js';
import { buildObservationsRules } from './observations/permissions.js';
import { observationSchema } from './observations/schema.js';
import {
	buildDraftBucketsRules,
	buildLifespansRules,
	buildPlantGroupsRules,
	buildPlantsRules
} from './plants/permissions.js';
import { plantSchema } from './plants/schema.js';
import { buildProfilesRules } from './profiles/permissions.js';
import { profileSchema } from './profiles/schema.js';
import {
	buildCoordinatesRules,
	buildGeometriesRules,
	buildGeometryHistoriesRules,
	buildLocationHistoriesRules,
	buildLocationsRules,
	buildPlantingAreasRules,
	buildWorkspacesRules
} from './workspaces/permissions.js';
import { workspaceSchema } from './workspaces/schema.js';

/**
 * The application's Jazz schema, assembled from one module per domain.
 *
 * `createdAt` columns are deliberately absent: Jazz supplies `$createdAt`,
 * `$createdBy`, `$updatedAt` and `$updatedBy`, and a column duplicating one of
 * those is redundant.
 */
export const schema = s.defineSchema({
	...authTables,
	...profileSchema,
	...credentialSchema,
	...gardenSchema,
	...workspaceSchema,
	...environmentSchema,
	...observationSchema,
	...cultivarSchema,
	...plantSchema
});

export type AppSchema = typeof schema;

/**
 * Every table must appear here: an operation with no rule is denied, and a
 * table with no rules at all is closed to clients entirely.
 */
export const permissions = schema.definePermissions({
	...authPermissions,

	profiles: buildProfilesRules(schema),
	accounts: buildAccountsRules(schema),

	gardens: buildGardensRules(schema),
	gardenMemberships: buildGardenMembershipsRules(schema),

	coordinates: buildCoordinatesRules(schema),
	geometries: buildGeometriesRules(schema),
	geometryHistories: buildGeometryHistoriesRules(schema),
	locations: buildLocationsRules(schema),
	locationHistories: buildLocationHistoriesRules(schema),
	plantingAreas: buildPlantingAreasRules(schema),
	workspaces: buildWorkspacesRules(schema),

	environments: buildEnvironmentsRules(schema),

	observations: buildObservationsRules(schema),

	cultivarCollections: buildCultivarCollectionsRules(schema),
	cultivars: buildCultivarsRules(schema),

	lifespans: buildLifespansRules(schema),
	plants: buildPlantsRules(schema),
	plantGroups: buildPlantGroupsRules(schema),
	draftBuckets: buildDraftBucketsRules(schema)
});
