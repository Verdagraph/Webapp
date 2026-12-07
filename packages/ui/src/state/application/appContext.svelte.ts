import { getContext, setContext } from 'svelte';

import {
	type Commands,
	type ControllerContextParams,
	createCommands
} from '@vdg-webapp/models';

import {
	type ClientContext,
	type ClientContextParams,
	createClientContext
} from './client.svelte';
import { type CultivarContext, createCultivarContext } from './cultivarContext.svelte';
import {
	type EnvironmentContext,
	createEnvironmentContext
} from './environmentContext.svelte';
import { type GardenContext, createGardenContext } from './gardenContext.svelte';
import {
	type PlantingWindowsContext,
	createPlantingWindowsContext
} from './plantingWindows.svelte';
import { type PlantsContext, createPlantsContext } from './plantsContext.svelte';
import { type TimelineContext, createTimelineContext } from './timelineContext.svelte';
import { type SettingsContext, createSettingsContext } from './userSettings.svelte';
import {
	type WorkspacesContext,
	createWorkspacesContext
} from './workspacesContext.svelte';

const appContextKey = 'appContext';

/**
 * Holds all relevant sub-context objects.
 *
 * Written out rather than inferred from `createAppContext`: the sub-contexts'
 * inferred types reach into types the package does not re-export, and
 * declaration emit silently substitutes whichever imported type is in scope
 * for them, so consumers see the wrong types rather than an error.
 */
export type AppContext = {
	controller: Commands;
	client: ClientContext;
	settings: SettingsContext;
	timeline: TimelineContext;
	garden: GardenContext;
	cultivars: CultivarContext;
	environments: EnvironmentContext;
	workspaces: WorkspacesContext;
	plants: PlantsContext;
	plantingWindows: PlantingWindowsContext;
};

/**
 * Controller class: singleton interface to the data layer.
 * Passed to controller functions to provide configurable behaviour.
 * @param controllerParams Parameters for the controller context.
 * @returns ControllerContext.
 */
export function createAppContext(
	controllerParams: ControllerContextParams,
	clientParams?: ClientContextParams
): AppContext {
	const controller = setContext('controller', createCommands(controllerParams));
	const client = setContext('client', createClientContext(controller, clientParams));
	const settings = setContext('settings', createSettingsContext());
	const timeline = setContext('timeline', createTimelineContext());
	const garden = setContext('garden', createGardenContext(controller, client));
	const cultivars = setContext('cultivars', createCultivarContext(controller, garden));
	const environments = setContext(
		'environments',
		createEnvironmentContext(controller, garden)
	);
	const workspaces = setContext(
		'workspaces',
		createWorkspacesContext(controller, garden)
	);
	const plants = setContext(
		'plants',
		createPlantsContext(controller, timeline, garden, cultivars)
	);
	const plantingWindows = setContext(
		'plantingWindows',
		createPlantingWindowsContext(
			controller,
			timeline,
			garden,
			cultivars,
			environments,
			plants
		)
	);

	return {
		controller,
		client,
		settings,
		timeline,
		garden,
		cultivars,
		environments,
		workspaces,
		plants,
		plantingWindows
	};
}
export function setAppContext(
	controllerParams: ControllerContextParams,
	clientParams?: ClientContextParams
) {
	return setContext(appContextKey, createAppContext(controllerParams, clientParams));
}

export function getAppContext() {
	return getContext<AppContext>(appContextKey);
}
