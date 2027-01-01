import { getCommands } from '$data/controller';
import { workspacesQuery } from '$data/workspaces/queries';

/**
 * Determine the default workspace to open the planner on.
 */
export async function load({ parent }) {
	const { gardenId } = await parent();
	const workspace = await (await getCommands()).db.one(workspacesQuery(gardenId));

	return { defaultWorkspaceId: workspace?.id ?? null };
}
