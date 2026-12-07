import type { CultivarAttributes } from '../cultivars/attributes/index.js';
import type {
	DraftBucket as GeneratedDraftBucket,
	Lifespan as GeneratedLifespan,
	Plant as GeneratedPlant,
	PlantGroup as GeneratedPlantGroup
} from '../jazz.generated.js';
import type { GeometryHistory, LocationHistory } from '../workspaces/types.js';
import type { PlantObservation } from './observations.js';
import { OriginEnumOptions } from './origin.js';

export { OriginEnumOptions } from './origin.js';
export type { Origin } from './origin.js';

/**
 * The typed views consumers use: the JSON overrides column narrowed, and the
 * related rows a context fills in, since Jazz does not populate a relation on
 * read.
 */
export type Lifespan = GeneratedLifespan & {
	locationHistory: LocationHistory | null;
	geometryHistory: GeometryHistory | null;
	observations: PlantObservation[] | null;
};
export type Plant = Omit<GeneratedPlant, 'cultivarAttributes'> & {
	cultivarAttributes: CultivarAttributes;
	expectedLifespan: Lifespan | null;
	recordedLifespan: Lifespan | null;
	draftBucket: DraftBucket | null;
};
export type PlantGroup = GeneratedPlantGroup;
export type DraftBucket = GeneratedDraftBucket;
