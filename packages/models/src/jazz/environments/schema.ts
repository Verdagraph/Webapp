import { schema as s } from 'jazz-tools';

/**
 * Defines the parent entity that the environment describes characteristics for.
 * - GARDEN: the environment applies to a garden.
 * - WORKSPACE: the environment applies to a workspace.
 * - PLANTING_AREA: the environment applies to a planting area.
 * - INDEPENDENT: the environment applies to an independent geometry.
 */
export const EnvironmentParentTypeEnumOptions = [
	'GARDEN',
	'WORKSPACE',
	'PLANTING_AREA',
	'INDEPENDENT'
] as const;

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
			 * from the zod-inferred `EnvironmentAttributes`. A JSON column must
			 * carry a default rather than be optional, since an optional one
			 * rejects an explicit write.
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

export type EnvironmentParent = (typeof EnvironmentParentTypeEnumOptions)[number];
