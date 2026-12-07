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
import {
	createGeometryHistoryAssembly,
	createLocationHistoryAssembly
} from './historyAssembly.svelte';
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
	 * Queries all plants in the garden, with the rows reachable by relation. The
	 * lifespans' histories come back as rows, but their members are array
	 * columns, so the assemblies below resolve those.
	 */
	const plantsQuery = new QuerySubscription(() =>
		garden.id
			? controller.app.plants.where({ gardenId: garden.id }).include({
					expectedLifespan: { geometryHistory: true, locationHistory: true },
					recordedLifespan: { geometryHistory: true, locationHistory: true },
					draftBucket: true
				})
			: undefined
	);
	const storedPlants = $derived(plantsQuery.current ?? []);

	/** Both lifespans of every plant, which the assemblies are driven from. */
	const storedLifespans = $derived(
		storedPlants.flatMap((plant) =>
			[plant.expectedLifespan, plant.recordedLifespan].filter(
				(lifespan): lifespan is NonNullable<typeof lifespan> => lifespan != null
			)
		)
	);

	const geometryHistories = createGeometryHistoryAssembly(controller, () =>
		storedLifespans
			.map((lifespan) => lifespan.geometryHistory)
			.filter((history): history is NonNullable<typeof history> => history != null)
	);
	const locationHistories = createLocationHistoryAssembly(controller, () =>
		storedLifespans
			.map((lifespan) => lifespan.locationHistory)
			.filter((history): history is NonNullable<typeof history> => history != null)
	);

	/**
	 * A lifespan's observations name it in `entityIds`, an array column, so they
	 * cannot be included. One query covers the garden's plant observations and
	 * they are grouped by the lifespan they name.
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

	/** Fills a stored lifespan's related rows in, or null when it has none. */
	function assembleLifespan(
		lifespan: (typeof storedLifespans)[number] | null | undefined
	): Lifespan | null {
		if (!lifespan) {
			return null;
		}
		return {
			...lifespan,
			geometryHistory: geometryHistories.get(lifespan.geometryHistoryId),
			locationHistory: locationHistories.get(lifespan.locationHistoryId),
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
