import { schema as s } from 'jazz-tools';

import { EnvironmentParentTypeEnumOptions } from './types.js';

export const environmentSchema = {
	environments: s.table(
		{
			/** Non-unique name of the environment. */
			name: s.string(),

			/** Optional description. */
			description: s.string().default(''),

			/** Type of the parent entity of the environment. */
			parentType: s.enum(...EnvironmentParentTypeEnumOptions).default('GARDEN'),

			/** Garden the environment exists in. Defined regardless of parentType. */
			gardenId: s.uuid(),

			/** The workspaces the environment applies to. Defined only if parentType = 'WORKSPACE'. */
			workspaceIds: s.array(s.uuid()).default([]),

			/** The planting areas the environment applies to. Defined only if parentType = 'PLANTING_AREA'. */
			plantingAreaIds: s.array(s.uuid()).default([]),

			/** The geometry the environment applies to. Defined only if parentType = 'INDEPENDENT'. */
			geometryHistoryId: s.uuid().optional(),

			/** The locations the environment geometry exists at. Defined only if parentType = 'INDEPENDENT'. */
			locationHistoryId: s.uuid().optional(),

			/**
			 * If true, the environment will inherit the attributes of the environments
			 * defined at higher levels, eg., that of a planting area in a workspace.
			 */
			inherit: s.boolean().default(true),

			/**
			 * Frost dates and annual temperature, keyed by attribute name. A JSON
			 * column because Jazz has no nested-record type; the typed view comes
			 * from `EnvironmentAttributes`, inferred from the command schema that
			 * validates attributes on the way in. A JSON column must
			 * carry a default rather than be optional, since an optional one
			 * rejects an explicit write.
			 *
			 * Only JSON-native shapes belong in here. The typed view is a cast,
			 * not a parse, so anything JSON cannot represent reads back as
			 * something other than its declared type: a `Date` stored here comes
			 * back an ISO string, which is why a frost date is a month and day
			 * rather than a `Date`.
			 */
			attributes: s.json().default({})
		},
		{
			garden: s.rel('gardens', 'gardenId'),
			geometryHistory: s.rel('geometryHistories', 'geometryHistoryId'),
			locationHistory: s.rel('locationHistories', 'locationHistoryId')
		}
	)
};
