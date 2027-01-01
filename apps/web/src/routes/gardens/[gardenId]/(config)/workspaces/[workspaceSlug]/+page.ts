import { AppError } from '@vdg-webapp/models';

import { goto } from '$app/navigation';
import { getCommands } from '$data/controller';
import { workspaceSlugQuery } from '$data/workspaces/queries';

/**
 * Retrieve the workspace.
 */
export async function load({ params, parent }) {
	const { gardenId } = await parent();
	const workspace = await (
		await getCommands()
	).db.one(workspaceSlugQuery(gardenId, params.workspaceSlug));

	if (!workspace) {
		/** TODO: Make toasts work here. */
		//toast.error('Workspace does not exist.');
		goto(`/gardens/${params.gardenId}/workspaces`);
		throw new AppError(`Workspace ${params.workspaceSlug} does not exist`);
	}

	return { workspace: workspace };
}
