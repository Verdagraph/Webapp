import { createJazz, files, sqlite } from 'jazz-tools/backend';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { app as tables } from '@vdg-webapp/models';
import permissions from '@vdg-webapp/models/permissions' with { type: 'json' };

import env from './env.js';
import {
	REFRESH_COOKIE_NAME,
	decodeAccessToken,
	decodeRefreshToken
} from './users/auth/tokens.js';

/**
 * Where `jazz.app.json` lives, so `createJazz` can check the generated bindings
 * against it at boot rather than warning that it cannot. It sits beside the
 * permissions file in the models package, which is the one path we can resolve
 * without reaching across the workspace by hand.
 */
process.env.JAZZ_APP_DIR ??= dirname(
	fileURLToPath(import.meta.resolve('@vdg-webapp/models/permissions'))
);

/**
 * The Jazz backend, mounted under `/jazz`. Browsers sync through it and their
 * reads and writes are judged by the published permissions; this process
 * reaches the same data with backend authority through `backendDb()`.
 */
export const jazz = createJazz({
	app: tables,
	permissions,
	store: sqlite({ path: env.JAZZ_STORE_PATH, blobs: files() }),

	/**
	 * Who sent the request, from the app's own session. Only reads and verifies
	 * it: a token that needs refreshing is refreshed by the existing refresh
	 * route, not here.
	 *
	 * Two credentials, because two kinds of caller arrive. A browser opening a
	 * sync session sends whatever it sends automatically, which is the
	 * HTTP-only refresh cookie: the client config has no place to put a bearer
	 * token, so a cookie is the only thing it can authenticate with. Everything
	 * else - a native client, a script, a test - sends a bearer access token.
	 *
	 * The expiry is the credential's own, so a sign-out reaches an open sync
	 * session within its lifetime. `jazz.revokeUser` ends it sooner.
	 */
	authenticate: async (request: Request) => {
		const header = request.headers.get('authorization');
		const bearer = header?.startsWith('Bearer ') ? header.slice(7) : null;
		if (bearer) {
			const token = await decodeAccessToken(bearer);
			return token?.exp == null
				? null
				: { userId: token.accountId, expiresAt: token.exp };
		}

		const cookie = request.headers
			.get('cookie')
			?.split(';')
			.map((entry) => entry.trim())
			.find((entry) => entry.startsWith(`${REFRESH_COOKIE_NAME}=`))
			?.slice(REFRESH_COOKIE_NAME.length + 1);
		if (!cookie) {
			return null;
		}

		const token = await decodeRefreshToken(decodeURIComponent(cookie));
		return token?.exp == null
			? null
			: { userId: token.accountId, expiresAt: token.exp };
	}
});

/**
 * One backend client for the process, opened on first use. Its `db` carries
 * backend authority, so no policy applies to it: everything reached through it
 * has already been authorized by the caller.
 *
 * Held as a promise rather than awaited at import, so a store that is slow or
 * briefly unavailable fails the request that needs it instead of the boot.
 */
let clientPromise: ReturnType<typeof jazz.createClient> | null = null;

export async function backendDb() {
	clientPromise ??= jazz.createClient();
	return (await clientPromise).db;
}
