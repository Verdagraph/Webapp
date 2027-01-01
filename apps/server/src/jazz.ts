import { createJazz, files, sqlite } from 'jazz-tools/backend';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { app as tables } from '@vdg-webapp/models';
import permissions from '@vdg-webapp/models/permissions' with { type: 'json' };

import env from './env.js';
import { decodeAccessToken } from './users/auth/tokens.js';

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
	 * Who sent the request, from the app's own access token. Only reads and
	 * verifies it: a token that needs refreshing is refreshed by the existing
	 * refresh route, not here.
	 *
	 * The expiry is the token's own, so a sign-out reaches an open sync session
	 * within one access token's lifetime. `jazz.revokeUser` ends it sooner.
	 */
	authenticate: async (request: Request) => {
		const header = request.headers.get('authorization');
		const encoded = header?.startsWith('Bearer ') ? header.slice(7) : null;
		if (!encoded) {
			return null;
		}

		const token = await decodeAccessToken(encoded);
		if (token == null || token.exp == null) {
			return null;
		}

		return { userId: token.accountId, expiresAt: token.exp };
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
