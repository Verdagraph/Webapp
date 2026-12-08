import type { AppSchema } from '../schema.js';
import { gardenScopedEditableRules } from '../shared/gardenScopedPolicies.js';

/** Environments describe growing conditions and are maintained by editors. */
export function buildEnvironmentsRules(tools: AppSchema) {
	return gardenScopedEditableRules(tools);
}
