import { betterAuth } from 'better-auth';
import { APIError } from 'better-auth/api';
import { jazzAdapter } from 'jazz-tools/better-auth-adapter';

import { app, userFields } from '@vdg-webapp/models';

import EmailSender from '../common/emails/sender.js';
import env from '../env.js';
import { backendDb, jazz } from '../jazz.js';
import { authOptions } from './options.js';
import { ensureProfile, isUsernameTaken } from './profiles.js';

const emailSender = new EmailSender();

/**
 * Sign-up, sign-in, sessions, email verification and password reset. Its users
 * and sessions are stored in Jazz, in tables no client may read.
 */
export const auth = betterAuth({
	...authOptions,
	database: jazzAdapter({ db: () => backendDb(), schema: app }),
	/** The name is the username, and changing it here would not reach the profile. */
	disabledPaths: ['/update-user'],
	emailAndPassword: {
		...authOptions.emailAndPassword,
		sendResetPassword: async ({ user, token }) => {
			await emailSender.sendPasswordResetEmail(
				user.email,
				`${env.CLIENT_BASE_URL}/login/reset-password/${token}`
			);
		},
		/** Open sync connections outlive the sessions a reset deletes. */
		onPasswordReset: async ({ user }) => {
			await jazz.revokeUser(user.id);
		}
	},
	emailVerification: {
		...authOptions.emailVerification,
		sendVerificationEmail: async ({ user, token }) => {
			await emailSender.sendEmailConfirmationEmail(
				user.email,
				user.name,
				env.CLIENT_BASE_URL,
				`${env.CLIENT_BASE_URL}/register/verify/${token}`
			);
		}
	},
	databaseHooks: {
		user: {
			create: {
				before: async (user) => {
					const username = userFields.usernameSchema.safeParse(user.name);
					if (!username.success) {
						throw new APIError('BAD_REQUEST', {
							code: 'INVALID_USERNAME',
							message: username.error.issues[0].message
						});
					}
					if (await isUsernameTaken(username.data)) {
						throw new APIError('BAD_REQUEST', {
							code: 'USERNAME_TAKEN',
							message: 'This username is taken.'
						});
					}
					return { data: { ...user, name: username.data } };
				},
				/** The user is already stored, so a failure here is left to sign-in. */
				after: async (user) => {
					try {
						await ensureProfile(user);
					} catch (error) {
						console.error('Creating a profile failed until next sign-in.', error);
					}
				}
			}
		},
		session: {
			create: {
				before: async (session) => {
					const db = await backendDb();
					const user = await db.one(app.better_auth_user.where({ id: session.userId }));
					if (user) {
						await ensureProfile(user);
					}
				}
			},
			delete: {
				/**
				 * A sync connection stays open until the session it began with would
				 * have expired, so signing out has to end it. The user's other devices
				 * are disconnected too, and reconnect with their own sessions.
				 */
				after: async (session) => {
					await jazz.revokeUser(session.userId);
				}
			}
		}
	}
});
