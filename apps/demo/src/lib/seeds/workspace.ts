import { gardenId } from './garden';
import { type SeedRows } from './types';

export const workspaceId = 'workspaceId';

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
