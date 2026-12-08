import { QuerySubscription } from 'jazz-tools/svelte';

import {
	type ControllerContext,
	type Environment,
	asEnvironment
} from '@vdg-webapp/models';

import type { GardenContext } from './gardenContext.svelte';

/**
 * Holds context for a garden's environments.
 */
export function createEnvironmentContext(
	controller: ControllerContext,
	garden: GardenContext
) {
	/** Queries all environments in the garden. */
	const environmentsQuery = new QuerySubscription(() =>
		garden.id ? controller.app.environments.where({ gardenId: garden.id }) : undefined
	);
	const environments: Environment[] = $derived(
		(environmentsQuery.current ?? []).map(asEnvironment)
	);

	return {
		get environments() {
			return environments;
		}
	};
}
export type EnvironmentContext = ReturnType<typeof createEnvironmentContext>;
