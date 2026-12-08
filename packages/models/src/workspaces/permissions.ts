import type { AppSchema } from '../schema.js';
import {
	gardenScopedAdminRules,
	gardenScopedEditableRules
} from '../shared/gardenScopedPolicies.js';

/** Coordinates are raw geometry data, edited alongside the shapes they describe. */
export function buildCoordinatesRules(tools: AppSchema) {
	return gardenScopedEditableRules(tools);
}

export function buildGeometriesRules(tools: AppSchema) {
	return gardenScopedEditableRules(tools);
}

export function buildGeometryHistoriesRules(tools: AppSchema) {
	return gardenScopedEditableRules(tools);
}

export function buildLocationsRules(tools: AppSchema) {
	return gardenScopedEditableRules(tools);
}

export function buildLocationHistoriesRules(tools: AppSchema) {
	return gardenScopedEditableRules(tools);
}

/** Planting areas define the garden's layout, so they are admin-only. */
export function buildPlantingAreasRules(tools: AppSchema) {
	return gardenScopedAdminRules(tools);
}

export function buildWorkspacesRules(tools: AppSchema) {
	return gardenScopedAdminRules(tools);
}
