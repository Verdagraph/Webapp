import type { Environment as GeneratedEnvironment } from '../jazz.generated.js';
import type { EnvironmentAttributes } from './attributes/index.js';

/**
 * Defines the parent entity that the environment describes characteristics for.
 * - GARDEN: the environment applies to a garden.
 * - WORKSPACE: the environment applies to a workspace.
 * - PLANTING_AREA: the environment applies to a planting area.
 * - INDEPENDENT: the environment applies to an independent geometry.
 *
 * Backs an enum column, so the order is stored: a new variant appends to the
 * end, and adding one needs a migration.
 */
export const EnvironmentParentTypeEnumOptions = [
	'GARDEN',
	'WORKSPACE',
	'PLANTING_AREA',
	'INDEPENDENT'
] as const;

export type EnvironmentParent = (typeof EnvironmentParentTypeEnumOptions)[number];

/** The typed view of the generated row, narrowing its JSON attributes column. */
export type Environment = Omit<GeneratedEnvironment, 'attributes'> & {
	attributes: EnvironmentAttributes;
};

/**
 * Narrows a stored row's JSON attributes column to the typed shape, as
 * `asCultivar` does for cultivars.
 */
export const asEnvironment = (row: GeneratedEnvironment): Environment =>
	row as Environment;
