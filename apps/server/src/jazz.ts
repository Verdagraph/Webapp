import { createJazz, files, sqlite } from 'jazz-tools/backend';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { app as tables } from '@vdg-webapp/models';
import permissions from '@vdg-webapp/models/permissions' with { type: 'json' };

import { auth } from './auth/auth.js';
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
	 * Who sent the request. Only reads and verifies the credential, never renews
	 * it. The expiry is the credential's own, and `jazz.revokeUser` ends an open
	 * sync connection sooner.
	 *
	 * The Better Auth session cookie is tried first. The web app still signs in
	 * through the user routes, whose bearer token and refresh cookie follow.
	 */
	authenticate: async (request: Request) => {
		const session = await auth.api.getSession({ headers: request.headers });
		if (session) {
			return {
				userId: session.user.id,
				expiresAt: Math.floor(session.session.expiresAt.getTime() / 1000)
			};
		}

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
