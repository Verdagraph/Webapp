import { type Garden, type GardenMembership, app } from '@vdg-webapp/models';

/**
 * Query builders rather than query constants: Jazz has no query-variable
 * substitution, so each takes the values Triplit used to fill in from
 * `$query` and `$session`.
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

/**
 * A membership with its garden resolved, which is what the two membership
 * queries above return. Written out rather than inferred from the builder: the
 * inferred result type reaches into jazz-tools internals that cannot be named.
 */
export type MembershipWithGarden = GardenMembership & { garden: Garden | null };
