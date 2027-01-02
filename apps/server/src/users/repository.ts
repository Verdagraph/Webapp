import { InternalFailureException } from 'common/errors.js';
import type { Db } from 'jazz-tools/backend';
import { randomUUID } from 'node:crypto';

import { type Account, type Profile, type User, app } from '@vdg-webapp/models';

import { jazz } from '../jazz.js';

/**
 * Database interface for the user objects.
 *
 * Reads and writes go through a database carrying backend authority, so no
 * policy applies: these rows are the credentials, which no client may touch.
 * Authorization is the caller's job.
 */
export class UserRepository {
	db: Db;
	constructor({ jazzDb }: { jazzDb: Db }) {
		this.db = jazzDb;
	}

	/** Reads. */

	/**
	 * Retrieves a user account by ID.
	 * @param id The ID of the account.
	 * @returns The retrieved account, or null if none exists.
	 */
	getAccountById = async (id: string): Promise<Account | null> => {
		return await this.db.one(app.accounts.where({ id }));
	};

	/**
	 * Retrieves a user profile by ID.
	 * @param id The ID of the profile.
	 * @returns The retrieved profile, or null if none exists.
	 */
	getProfileByid = async (id: string): Promise<Profile | null> => {
		return await this.db.one(app.profiles.where({ id }));
	};

	/**
	 * Retrieves a user account if one exists with the verified email address.
	 * @param email The email address.
	 * @returns The retrieved account, or null if none exists.
	 */
	getAccountByVerifiedEmail = async (email: string): Promise<Account | null> => {
		return await this.db.one(app.accounts.where({ verifiedEmail: email }));
	};

	/**
	 * Retrieves a user account if one exists with unverified email address.
	 * @param email The email address.
	 * @returns The retrieved account, or null if none exists.
	 */
	getAccountByUnverifiedEmail = async (email: string): Promise<Account | null> => {
		return await this.db.one(app.accounts.where({ unverifiedEmailAddress: email }));
	};

	/**
	 * Checks the database if an email address already exists.
	 *
	 * Two queries rather than one: a condition object is a conjunction, so
	 * there is no way to ask for either column in a single read.
	 * @param email The email address.
	 * @returns True if the email already exists, verified or not.
	 */
	emailExists = async (email: string): Promise<boolean> => {
		const verified = await this.getAccountByVerifiedEmail(email);
		if (verified != null) {
			return true;
		}
		return (await this.getAccountByUnverifiedEmail(email)) != null;
	};

	/**
	 * Checks the database if a username already exists.
	 * @param username The username to check.
	 * @returns True if the username already exists.
	 */
	usernameExists = async (username: string): Promise<boolean> => {
		return (await this.db.one(app.profiles.where({ username }))) != null;
	};

	/** Writes. */

	/**
	 * Inserts a new profile and account into the database.
	 *
	 * A profile's row id is deliberately the caller's Jazz account id, which is
	 * what policies see as `session.user`, so the Jazz account has to exist
	 * before the profile does. The account row's id is therefore generated here
	 * and handed to Jazz, rather than assigned by the insert: Jazz maps the
	 * app's own user id to the account id, and the app's user id is this row.
	 * @param username The username.
	 * @param passwordHash The hashed password.
	 * @param email The email address.
	 * @param verificationRequired If true, the email will be set
	 * to unverified. If false, the email begins verified.
	 * @returns The created user account.
	 */
	create = async (
		username: string,
		passwordHash: string,
		email: string,
		verificationRequired: boolean
	): Promise<User> => {
		const accountId = randomUUID();
		const profileId = await jazz.createAccountFor(accountId);

		const profile = this.db.insert(app.profiles, { username }, { id: profileId }).value;
		const account = this.db.insert(
			app.accounts,
			{
				profileId,
				passwordHash,
				...(verificationRequired
					? { unverifiedEmailAddress: email }
					: { verifiedEmail: email })
			},
			{ id: accountId }
		).value;

		await this.db.waitForSync?.();
		return { account, profile };
	};

	/**
	 * Updates the user's username in the database.
	 * @param profileId The ID of the user's profile object.
	 * @param username The new username.
	 */
	updateUsername = async (profileId: string, username: string) => {
		await this.db
			.update(app.profiles, profileId, { username })
			.wait({ tier: 'global' });
	};

	/**
	 * Updates the user's password in the database.
	 * @param accountId The ID of the user's account object.
	 * @param passwordHash The new hashed password.
	 */
	updatePassword = async (accountId: string, passwordHash: string) => {
		await this.db
			.update(app.accounts, accountId, { passwordHash })
			.wait({ tier: 'global' });
	};

	/**
	 * Updates the user's email in the database.
	 * @param accountId The ID of the user's account object.
	 * @param email The new email address.
	 * @param verificationRequired If true, the email will be set
	 * to unverified. If false, the email begins verified.
	 */
	updateEmail = async (
		accountId: string,
		email: string,
		verificationRequired: boolean
	) => {
		await this.db
			.update(
				app.accounts,
				accountId,
				verificationRequired
					? { unverifiedEmailAddress: email, unverifiedEmailToken: null }
					: { verifiedEmail: email }
			)
			.wait({ tier: 'global' });
	};

	/**
	 * Adds an email confirmation token to a user's account.
	 * Assumes an unverified email exists on the user.
	 * @param accountId The ID of the user's account object.
	 * @param token The JWT confirmation token to add.
	 */
	addEmailVerificationToken = async (accountId: string, token: string) => {
		await this.db
			.update(app.accounts, accountId, { unverifiedEmailToken: token })
			.wait({ tier: 'global' });
	};

	/**
	 * Moves the user's unverified email to the verified email attribute.
	 *
	 * Clearing the two unverified columns needs an explicit null: writing
	 * undefined means no change, and would leave the old address in place.
	 * @param accountId The ID of the user's account object.
	 */
	verifyEmail = async (accountId: string) => {
		const account = await this.getAccountById(accountId);
		const newVerifiedEmail = account?.unverifiedEmailAddress;
		if (!newVerifiedEmail) {
			throw new InternalFailureException(
				'No unverified email on user when one was expected.'
			);
		}

		await this.db
			.update(app.accounts, accountId, {
				verifiedEmail: newVerifiedEmail,
				unverifiedEmailAddress: null,
				unverifiedEmailToken: null
			})
			.wait({ tier: 'global' });
	};

	/**
	 * Adds a password reset token to a user's account.
	 * @param accountId The ID of the user's account object.
	 * @param token The JWT confirmation token to add.
	 */
	addPasswordResetToken = async (accountId: string, token: string) => {
		await this.db
			.update(app.accounts, accountId, { passwordResetToken: token })
			.wait({ tier: 'global' });
	};
}
