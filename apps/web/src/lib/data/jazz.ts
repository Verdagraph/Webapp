import { startJazzClient } from 'jazz-tools/svelte';

import { browser } from '$app/environment';

/**
 * The browser's Jazz session, opened once for the page.
 *
 * `startJazzClient` rather than `createJazzClient` because `<JazzProvider>`
 * takes a session, not a promise of one: this returns the session at once and
 * reports its progress through `getSnapshot()`, which is what the provider
 * renders its loading state from.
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
	? startJazzClient({
			serverUrl: '/jazz',
			client: () => import('jazz-tools/local-first'),
			localFirst: 'now'
		})
	: null;

/** The statuses a session passes through before it settles either way. */
const pendingStatuses = ['starting', 'transitioning'];

/**
 * The database, for code that runs outside the component tree: route loaders,
 * and the id generator they call. Throws on the server, where there is no
 * session and nothing should be reading one.
 *
 * Waits only for the session to stop being in progress, then reads `db` and
 * lets it raise its own error if the session settled somewhere with no usable
 * client. Duplicating that judgement here would just risk disagreeing with it.
 */
export async function jazzDb() {
	if (!jazzSession) {
		throw new Error('The Jazz session is only available in the browser.');
	}
	const session = jazzSession;

	if (pendingStatuses.includes(session.getSnapshot().status)) {
		await new Promise<void>((resolve) => {
			const unsubscribe = session.subscribe(() => {
				if (pendingStatuses.includes(session.getSnapshot().status)) {
					return;
				}
				unsubscribe();
				resolve();
			});
		});
	}

	return session.db;
}
