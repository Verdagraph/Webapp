import { seedUuid } from '@vdg-webapp/models';

import { gardenId } from './garden';
import { type SeedRows } from './types';
import { workspaceId } from './workspace';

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
				attributes: {
					frostDates: {
						lastFrostDate: { month: 4, day: 15 },
						firstFrostDate: { month: 11, day: 1 }
					},
					annualTemperature: {
						minimum: -10,
						maximum: 10
					}
				}
			},
			{
				id: seedUuid('workspace-environment'),
				name: 'Workspace (Greenhouse)',
				description: 'A sheltered workspace with earlier last and later first frost.',
				parentType: 'WORKSPACE',
				gardenId,
				workspaceIds: [workspaceId],
				inherit: false,
				attributes: {
					frostDates: {
						lastFrostDate: { month: 3, day: 1 },
						firstFrostDate: { month: 12, day: 15 }
					}
				}
			}
		]
	};
}
