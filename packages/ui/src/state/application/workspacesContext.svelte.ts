import { QuerySubscription } from 'jazz-tools/svelte';

import {
	type ControllerContext,
	type PlantingArea,
	type Workspace
} from '@vdg-webapp/models';

import type { GardenContext } from './gardenContext.svelte';
import {
	createGeometryAssembly,
	createLocationHistoryAssembly
} from './historyAssembly.svelte';

/**
 * Holds context for the workspaces in a garden.
 */
export function createWorkspacesContext(
	controller: ControllerContext,
	garden: GardenContext
) {
	const workspacesQuery = new QuerySubscription(() =>
		garden.id ? controller.app.workspaces.where({ gardenId: garden.id }) : undefined
	);
	const workspaces: Workspace[] = $derived(workspacesQuery.current ?? []);

	/**
	 * The location history is included because the assembly needs its
	 * `locationIds`. The geometry is not: the assembly fetches geometries by id
	 * anyway, to pick up the coordinates an included row would not carry.
	 */
	const plantingAreasQuery = new QuerySubscription(() =>
		garden.id
			? controller.app.plantingAreas
					.where({ gardenId: garden.id })
					.include({ locationHistory: true })
			: undefined
	);
	const storedPlantingAreas = $derived(plantingAreasQuery.current ?? []);

	const geometries = createGeometryAssembly(controller, () =>
		storedPlantingAreas.map((plantingArea) => plantingArea.geometryId)
	);
	const locationHistories = createLocationHistoryAssembly(controller, () =>
		storedPlantingAreas
			.map((plantingArea) => plantingArea.locationHistory)
			.filter((history): history is NonNullable<typeof history> => history != null)
	);

	const plantingAreas: PlantingArea[] = $derived(
		storedPlantingAreas.map((plantingArea) => ({
			...plantingArea,
			geometry: geometries.get(plantingArea.geometryId),
			locationHistory: locationHistories.get(plantingArea.locationHistoryId)
		}))
	);

	return {
		get workspaces() {
			return workspaces;
		},
		get plantingAreas() {
			return plantingAreas;
		}
	};
}
export type WorkspacesContext = ReturnType<typeof createWorkspacesContext>;
