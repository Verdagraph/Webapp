import { app } from '@vdg-webapp/models';

/**
 * Builders rather than constants: a query carries no variables, so the caller
 * passes the values it filters on.
 *
 * `gardenId` is the garden's row id, not the slug the URL carries. The route
 * loaders resolve one to the other.
 */

export const workspacesQuery = (gardenId: string) => app.workspaces.where({ gardenId });

export const workspaceSlugQuery = (gardenId: string, slug: string) =>
	app.workspaces.where({ gardenId, slug });
