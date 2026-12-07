import type { AppSchema } from '../schema.js';
import {
	gardenScopedAdminRules,
	gardenScopedEditableRules,
	gardenScopedPolicies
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

/**
 * A location history may be extended by an editor moving a plant, but
 * rewriting or removing one is a configuration change.
 */
export function buildLocationHistoriesRules(tools: AppSchema) {
	const { readable, adminOrEditor, adminOnly } = gardenScopedPolicies(tools);
	return {
		read: readable,
		insert: adminOrEditor,
		update: adminOnly,
		delete: adminOnly
	};
}

/** Planting areas define the garden's layout, so they are admin-only. */
export function buildPlantingAreasRules(tools: AppSchema) {
	return gardenScopedAdminRules(tools);
}

export function buildWorkspacesRules(tools: AppSchema) {
	return gardenScopedAdminRules(tools);
}
