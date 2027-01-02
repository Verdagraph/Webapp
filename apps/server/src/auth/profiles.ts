import { randomBytes } from 'node:crypto';

import { app } from '@vdg-webapp/models';

import { backendDb, jazz } from '../jazz.js';

/** The fields of a Better Auth user which a profile is built from. */
type ProfileSource = {
	id: string;
	/** Holds the username chosen at sign-up. */
	name: string;
};

/**
 * Checks whether a username is in use, by a profile or by a user whose profile
 * has not been created yet.
 * @param username The username to check.
 * @returns True if the username is taken.
 */
export async function isUsernameTaken(username: string): Promise<boolean> {
	const db = await backendDb();
	const [profile, user] = await Promise.all([
		db.one(app.profiles.where({ username })),
		db.one(app.better_auth_user.where({ name: username }))
	]);
	return profile != null || user != null;
}

/**
 * Creates the user's profile unless it exists.
 *
 * The row id is the Jazz account id, not the Better Auth user id: Jazz assigns
 * its own id to each user, and policies compare against that one.
 *
 * Better Auth's adapter has no transactions, so a user can be stored and the
 * profile not. This is safe to repeat, and runs again at every sign-in to
 * repair that. Two sign-ups racing for one username can both pass the check at
 * sign-up; the later profile then takes a suffix rather than leaving its owner
 * unable to sign in.
 * @param user The Better Auth user.
 */
export async function ensureProfile(user: ProfileSource): Promise<void> {
	const db = await backendDb();
	const profileId = await jazz.createAccountFor(user.id);
	if (await db.one(app.profiles.where({ id: profileId }))) {
		return;
	}

	const isTaken = (await db.one(app.profiles.where({ username: user.name }))) != null;
	const username = isTaken
		? `${user.name}-${randomBytes(3).toString('hex')}`
		: user.name;

	await db
		.insert(app.profiles, { username }, { id: profileId })
		.wait({ tier: 'global' });
}
