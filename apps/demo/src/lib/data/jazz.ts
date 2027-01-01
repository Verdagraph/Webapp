import { createJazzClient } from 'jazz-tools/svelte';

import { browser } from '$app/environment';

/**
 * The demo's Jazz session: this device only.
 *
 * `serverUrl: null` means there is no backend to reach and no sign-in, which
 * is what the demo wants - it is a static build on Cloudflare with nothing
 * behind it. `initial: 'device'` gives the visitor an account whose key lives
 * in their own browser, so the seeded garden is theirs to write to and every
 * visitor gets their own copy. Device-only needs the local-first client, and
 * `'now'` rather than a background upgrade because the very first thing the
 * page does is write a whole garden.
 */
export const jazzSession = browser
	? createJazzClient({
			serverUrl: null,
			initial: 'device',
			client: () => import('jazz-tools/local-first'),
			localFirst: 'now'
		})
	: null;
