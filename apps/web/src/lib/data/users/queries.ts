import { app } from '@vdg-webapp/models';

/**
 * Retrieves the requested user profiles.
 */
export const userProfilesQuery = (profileIds: string[]) =>
	app.profiles.where({ id: { in: profileIds } });

/**
 * Retrieves the requested user profiles by username.
 */
export const userProfilesUsernameQuery = (usernames: string[]) =>
	app.profiles.where({ username: { in: usernames } });
