import type { JsonValue } from 'jazz-tools';

import { type Environment, seedUuid } from '@vdg-webapp/models';

import { gardenId } from './garden';
import { type SeedRows } from './types';
import { workspaceId } from './workspace';

/**
 * Attributes are stored in a JSON column but carry real `Date`s, which is the
 * shape every reader expects (see `planner/plantingWindows.ts`). Typed on the
 * way in and widened at the write, as the cultivar controller does.
 */
const attributes = (attributes: Environment['attributes']): JsonValue =>
	attributes as JsonValue;

export default function environmentSeed(): SeedRows {
	return {
		environments: [
			{
				id: seedUuid('garden-environment'),
				name: 'Garden',
				description: '',
				parentType: 'GARDEN',
				gardenId,
				inherit: true,
				attributes: attributes({
					frostDates: {
						lastFrostDate: new Date(2026, 3, 15),
						firstFrostDate: new Date(2026, 10, 1)
					},
					annualTemperature: {
						minimum: -10,
						maximum: 10
					}
				})
			},
			{
				id: seedUuid('workspace-environment'),
				name: 'Workspace (Greenhouse)',
				description: 'A sheltered workspace with earlier last and later first frost.',
				parentType: 'WORKSPACE',
				gardenId,
				workspaceIds: [workspaceId],
				inherit: false,
				attributes: attributes({
					frostDates: {
						lastFrostDate: new Date(2026, 2, 1),
						firstFrostDate: new Date(2026, 11, 15)
					}
				})
			}
		]
	};
}
