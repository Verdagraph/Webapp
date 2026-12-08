import { app } from '@vdg-webapp/models';

/**
 * Query builders rather than query constants: Jazz has no query-variable
 * substitution, so each takes the values Triplit used to fill in from `$query`.
 *
 * `gardenId` is the garden's row id, not the slug the URL carries. The route
 * loaders resolve one to the other.
 */

export const workspacesQuery = (gardenId: string) => app.workspaces.where({ gardenId });

export const workspaceSlugQuery = (gardenId: string, slug: string) =>
	app.workspaces.where({ gardenId, slug });
