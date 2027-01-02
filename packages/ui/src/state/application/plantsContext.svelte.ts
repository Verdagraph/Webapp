import { QuerySubscription } from 'jazz-tools/svelte';

import {
	type ControllerContext,
	type Cultivar,
	type Lifespan,
	type Plant,
	type PlantObservation,
	PlantObservationIds,
	asCultivarAttributes
} from '@vdg-webapp/models';

import type { CultivarContext } from './cultivarContext.svelte';
import type { GardenContext } from './gardenContext.svelte';
import type { TimelineContext } from './timelineContext.svelte';

/**
 * Holds context for a garden's plants.
 */
export function createPlantsContext(
	controller: ControllerContext,
	timeline: TimelineContext,
	garden: GardenContext,
	cultivars: CultivarContext
) {
	/**
	 * Queries all plants in the garden with everything reachable by relation:
	 * both lifespans, their histories, and the geometries, points and locations
	 * within those.
	 */
	const plantsQuery = new QuerySubscription(() => {
		if (!garden.id) {
			return undefined;
		}
		/**
		 * Every level is ordered by the column that defines its order, so nothing
		 * has to be sorted again once it arrives.
		 */
		const lifespanInclude = {
			geometryHistory: {
				geometries: controller.app.geometries.orderBy('date').include({
					linesCoordinates: controller.app.coordinates.orderBy('pathIndex')
				})
			},
			locationHistory: { locations: controller.app.locations.orderBy('date') }
		} as const;
		return controller.app.plants.where({ gardenId: garden.id }).include({
			expectedLifespan: lifespanInclude,
			recordedLifespan: lifespanInclude,
			draftBucket: true
		});
	});
	const storedPlants = $derived(plantsQuery.current ?? []);

	/**
	 * A lifespan's observations name it in `entityIds`, an array column, so they
	 * are not a relation and cannot be included. One query covers the garden's
	 * plant observations and they are grouped by the lifespan they name.
	 */
	const observationsQuery = new QuerySubscription(() =>
		garden.id
			? controller.app.observations
					.where({ gardenId: garden.id, type: { in: [...PlantObservationIds] } })
					.orderBy('date')
			: undefined
	);
	const observationsByEntityId = $derived.by(() => {
		const grouped = new Map<string, PlantObservation[]>();
		for (const observation of observationsQuery.current ?? []) {
			for (const entityId of observation.entityIds) {
				const existing = grouped.get(entityId);
				if (existing) {
					existing.push(observation as PlantObservation);
				} else {
					grouped.set(entityId, [observation as PlantObservation]);
				}
			}
		}
		return grouped;
	});

	type StoredLifespan = NonNullable<(typeof storedPlants)[number]['expectedLifespan']>;

	/**
	 * Fills a stored lifespan's related rows in, or null when it has none. Its
	 * histories arrive ordered; only the observations have to be matched up,
	 * since they name their lifespan in an array column rather than a relation.
	 */
	function assembleLifespan(
		lifespan: StoredLifespan | null | undefined
	): Lifespan | null {
		if (!lifespan) {
			return null;
		}
		return {
			...lifespan,
			geometryHistory: lifespan.geometryHistory ?? null,
			locationHistory: lifespan.locationHistory ?? null,
			observations: observationsByEntityId.get(lifespan.id) ?? []
		};
	}

	const plants: Plant[] = $derived(
		storedPlants.map((plant) => ({
			...plant,
			cultivarAttributes: asCultivarAttributes(plant.cultivarAttributes),
			expectedLifespan: assembleLifespan(plant.expectedLifespan),
			recordedLifespan: assembleLifespan(plant.recordedLifespan),
			draftBucket: plant.draftBucket ?? null
		}))
	);
	/** The set of cultivar names used by all plants in the garden. */
	const plantsCultivarNames = $derived(storedPlants.map((plant) => plant.cultivarName));
	/**
	 * Retrieves a cultivar from a cultivar name.
	 * @param cultivarName The name to retrieve.
	 * @returns The matched cultivar with all attributes.
	 */
	function getCultivar(cultivarName: string): Cultivar | null {
		return cultivars.getCultivar(cultivarName);
	}

	return {
		get plants() {
			return plants;
		},
		get plantsCultivarNames() {
			return plantsCultivarNames;
		},
		getCultivar
	};
}
export type PlantsContext = ReturnType<typeof createPlantsContext>;
