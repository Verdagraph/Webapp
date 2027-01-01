import { createJazzClient } from 'jazz-tools/svelte';

import { browser } from '$app/environment';

/**
 * The browser's Jazz session, opened once for the page.
 *
 * Held as a promise rather than awaited at import so that route loaders and the
 * provider can both reach the same session: the provider takes it directly, and
 * a loader awaits it for a database.
 *
 * Local-first opens straight away rather than upgrading in the background,
 * because the application is meant to work offline from the first render. The
 * cost is that the first paint waits for the local-first client to load; the
 * alternative would leave the earliest writes unable to settle offline.
 *
 * The session authenticates with whatever the browser already sends, which is
 * the HTTP-only refresh cookie: a browser client config has nowhere to put a
 * bearer token. The server's `authenticate` reads that cookie.
 */
export const jazzSession = browser
	? createJazzClient({
			serverUrl: '/jazz',
			client: () => import('jazz-tools/local-first'),
			localFirst: 'now'
		})
	: null;

/**
 * The database, for code that runs outside the component tree: route loaders,
 * and the id generator they call. Throws on the server, where there is no
 * session and nothing should be reading one.
 */
export async function jazzDb() {
	if (!jazzSession) {
		throw new Error('The Jazz session is only available in the browser.');
	}
	return (await jazzSession).db;
}
