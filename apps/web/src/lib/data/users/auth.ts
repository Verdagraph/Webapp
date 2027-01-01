import type { Db } from '@vdg-webapp/models';
import {
	AppError,
	type User,
	type UserLoginCommand,
	UserLoginCommandSchema,
	app
} from '@vdg-webapp/models';

import { userLoginOp, userRefreshOp } from '$codegen';
import { jazzDb, jazzSession } from '$data/jazz';
import accessTokenStore from '$state/accessToken.svelte';
import auth from '$state/auth.svelte';

/**
 * Sends an authentication request to the backend.
 */
export const userLogin = {
	schema: UserLoginCommandSchema,
	mutation: async function (data: UserLoginCommand) {
		/** Don't allow re-logging in. */
		if (accessTokenStore.isAuthenticated) {
			throw new AppError('A token is already held - already logged in.', {
				nonFormErrors: ['Already logged in.']
			});
		}

		/** Fetch the token. The refresh cookie is set by the same response. */
		const token = await userLoginOp(data);
		accessTokenStore.set(token);

		/**
		 * Ask Jazz to look again at who is signed in: the cookie it authenticates
		 * with has only just been set, so the session is still signed out.
		 */
		await (await jazzSession)?.refresh();

		return token;
	}
};

/**
 * Sends an authentication refresh request to the backend
 */
export const userRefresh = {
	mutation: async function () {
		const token = await userRefreshOp();
		accessTokenStore.set(token);
		return token;
	}
};

/**
 * Drops the held token and tells Jazz to look again, which signs its session
 * out once the backend stops naming the user.
 */
export const userLogout = {
	mutation: async function () {
		/** Don't allow re-logging out. */
		if (!auth.isAuthenticated) {
			return;
		}

		accessTokenStore.clear();
		await (await jazzSession)?.refresh();
	}
};

/**
 * Fetches the client's Account and Profile objects.
 * If anonymous, null is returned.
 * @returns The client if it was found, else null.
 */
export const getClient = async (db: Db): Promise<User | null> => {
	const session = await jazzSession;
	const userId = session?.getSnapshot().user?.accountId;
	if (!userId) {
		return null;
	}

	/**
	 * A profile's row id is the Jazz account id, which is what the session
	 * reports. The credentials row is found from the profile, not the other way
	 * round: no client may read `accounts`, so this returns null for everything
	 * but the caller's own row, which is the intent.
	 */
	const [profile, account] = await Promise.all([
		db.one(app.profiles.where({ id: userId })),
		db.one(app.accounts.where({ profileId: userId }))
	]);
	if (!profile || !account) {
		return null;
	}

	return { account, profile };
};

/**
 * Fetches the client's Account and Profile objects.
 * If the client fails to authenticate, an access refresh is attempted.
 * If this fails, an AppError is raised.
 * @returns The client.
 */
export const getClientOrError = async (): Promise<User> => {
	/** Return the client if authenticated. */
	const client = await getClient(await jazzDb());
	if (client) {
		return client;
	}

	throw new AppError('Authentication failed.', {
		nonFormErrors: ['Authentication failed. A login is required.']
	});
};
