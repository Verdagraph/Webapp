import { QuerySubscriptionOne, getJazzContext } from 'jazz-tools/svelte';

import { type ControllerContext, type Profile } from '@vdg-webapp/models';

export type ClientContextParams = {
	/**
	 * Uses this profile instead of the session's own. The demo app runs on a
	 * device account with no sign-in, so it names its seeded profile directly.
	 */
	profileIdOverride?: string;
};

/**
 * Holds context for the signed-in user.
 *
 * A profile's row id is the caller's Jazz account id, which is the value a
 * session reports as its user, so the profile is fetched by that id with no
 * join. The credentials row is deliberately not read here: no client may read
 * it, and nothing in the UI needs it.
 */
export function createClientContext(
	controller: ControllerContext,
	params?: ClientContextParams
) {
	const jazz = getJazzContext();
	const profileQuery = new QuerySubscriptionOne(() => {
		const profileId = params?.profileIdOverride ?? jazz.session?.user;
		return profileId ? controller.app.profiles.where({ id: profileId }) : undefined;
	});

	return {
		get profile(): Profile | null {
			return profileQuery.current ?? null;
		}
	};
}
export type ClientContext = ReturnType<typeof createClientContext>;
