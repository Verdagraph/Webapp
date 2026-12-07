import type { AppSchema } from '../schema.js';
import { gardenScopedEditableRules } from '../shared/gardenScopedPolicies.js';

/** Observations are routine record-keeping, so editors may write them. */
export function buildObservationsRules(tools: AppSchema) {
	return gardenScopedEditableRules(tools);
}
