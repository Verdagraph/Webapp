/**
 * The access token, held in memory for the life of the page.
 *
 * It used to live on the Triplit client, which is gone. Deliberately not in
 * local storage: a token there survives the tab and is readable by any script
 * on the origin. The refresh cookie is what survives a reload, and the refresh
 * route exchanges it for a new access token.
 *
 * Better Auth replaces all of this with a cookie session.
 */
let accessToken: string | null = $state(null);

export const accessTokenStore = {
	get value(): string | null {
		return accessToken;
	},
	get isAuthenticated(): boolean {
		return accessToken !== null;
	},
	set(token: string | null) {
		accessToken = token;
	},
	clear() {
		accessToken = null;
	}
};
export default accessTokenStore;
