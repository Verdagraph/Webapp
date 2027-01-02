import { app } from '@vdg-webapp/models';

/**
 * Builders rather than constants: a query carries no variables, so the caller
 * passes the values it filters on.
 */

export const gardenQuery = (id: string) => app.gardens.where({ id });

/**
 * By slug, which is what a garden URL carries. The row id is a uuid, so every
 * route that scopes by garden resolves the slug through this first.
 */
export const gardenSlugQuery = (slug: string) => app.gardens.where({ slug });

export const adminGardensQuery = (profileId: string) =>
	app.gardens.where({ adminIds: { contains: profileId } });

export const editorGardensQuery = (profileId: string) =>
	app.gardens.where({ editorIds: { contains: profileId } });

export const viewerGardensQuery = (profileId: string) =>
	app.gardens.where({ viewerIds: { contains: profileId } });

export const favoriteMembershipsQuery = (profileId: string) =>
	app.gardenMemberships
		.where({ favorite: true, userId: profileId })
		.include({ garden: true });

export const acceptancePendingMembershipsQuery = (profileId: string) =>
	app.gardenMemberships
		.where({ status: { ne: 'ACCEPTED' }, userId: profileId })
		.include({ garden: true });
