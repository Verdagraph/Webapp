import { seedUuid } from '@vdg-webapp/models';

import { gardenId } from './garden';
import { type SeedRows } from './types';

export const workspaceId = seedUuid('workspace');

export default function workspacesSeed(): SeedRows {
	return {
		workspaces: [
			{
				id: workspaceId,
				gardenId,
				name: 'Workspace',
				slug: 'workspace',
				description: ''
			}
		]
	};
}
