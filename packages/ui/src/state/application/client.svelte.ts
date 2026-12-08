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
 * A profile's row id is deliberately the caller's Jazz account id, which is the
 * value a session reports as its user. So `profileId` is known as soon as the
 * session opens, without reading anything: prefer it over `profile.id`, which
 * additionally waits for the row to arrive. The credentials row is never read
 * here - no client may read it, and nothing in the UI needs it.
 */
export function createClientContext(
	controller: ControllerContext,
	params?: ClientContextParams
) {
	const jazz = getJazzContext();
	/** Null until the provider has opened a session. */
	const profileId: string | null = $derived(
		params?.profileIdOverride ?? jazz.session?.user ?? null
	);
	/** The row itself, for the fields beyond the id. */
	const profileQuery = new QuerySubscriptionOne(() =>
		profileId ? controller.app.profiles.where({ id: profileId }) : undefined
	);

	return {
		get profileId() {
			return profileId;
		},
		get profile(): Profile | null {
			return profileQuery.current ?? null;
		}
	};
}
export type ClientContext = ReturnType<typeof createClientContext>;
