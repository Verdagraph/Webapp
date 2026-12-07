import { QuerySubscription } from 'jazz-tools/svelte';

import {
	type ControllerContext,
	type PlantingArea,
	type Workspace,
	orderByIds
} from '@vdg-webapp/models';

import type { GardenContext } from './gardenContext.svelte';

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
	 * The geometry's points and the history's locations both come back with the
	 * row. A relation has no order, so the locations are ordered by date in the
	 * query and the points by the geometry's own id array, which is what records
	 * the path.
	 */
	const plantingAreasQuery = new QuerySubscription(() =>
		garden.id
			? controller.app.plantingAreas.where({ gardenId: garden.id }).include({
					geometry: { linesCoordinates: true },
					locationHistory: {
						locations: controller.app.locations.orderBy('date')
					}
				})
			: undefined
	);

	const plantingAreas: PlantingArea[] = $derived(
		(plantingAreasQuery.current ?? []).map((plantingArea) => ({
			...plantingArea,
			geometry: plantingArea.geometry
				? {
						...plantingArea.geometry,
						linesCoordinates: orderByIds(
							plantingArea.geometry.linesCoordinates,
							plantingArea.geometry.linesCoordinateIds
						)
					}
				: null,
			locationHistory: plantingArea.locationHistory ?? null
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
