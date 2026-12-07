import type { AppSchema } from '../schema.js';
import { gardenScopedEditableRules } from '../shared/gardenScopedPolicies.js';

/** Adding and adjusting plants is routine editor work. */
export function buildPlantsRules(tools: AppSchema) {
	return gardenScopedEditableRules(tools);
}

/** A lifespan is a plant's geometry and location over time. */
export function buildLifespansRules(tools: AppSchema) {
	return gardenScopedEditableRules(tools);
}

/** Draft buckets stage proposed plantings before they are committed. */
export function buildDraftBucketsRules(tools: AppSchema) {
	return gardenScopedEditableRules(tools);
}

/** Plant groups bundle plants that are managed together. */
export function buildPlantGroupsRules(tools: AppSchema) {
	return gardenScopedEditableRules(tools);
}
