import accessTokenStore from './accessToken.svelte';

/**
 * The user is authenticated if an access token is held. Kept as its own module
 * so callers read intent rather than the token itself.
 */
export const auth = {
	get isAuthenticated(): boolean {
		return accessTokenStore.isAuthenticated;
	},
	/** Retained so existing call sites keep working; the store is reactive. */
	updateAuth() {}
};
export default auth;
