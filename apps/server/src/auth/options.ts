import type { BetterAuthOptions } from 'better-auth';

import env from '../env.js';

/**
 * The Better Auth options which decide what its tables look like. Shared by the
 * running server and by `auth-generate.ts`, so the generated schema cannot
 * drift from what the server writes. A plugin that adds tables belongs here.
 */
export const authOptions = {
	secret: env.BETTER_AUTH_SECRET,
	/**
	 * The address browsers use. Links and cookies are built from it, and it is
	 * the only origin trusted to send state-changing requests.
	 */
	baseURL: env.CLIENT_BASE_URL,
	basePath: '/api/auth',
	trustedOrigins: [env.CLIENT_BASE_URL],
	emailAndPassword: {
		enabled: true,
		minPasswordLength: 6,
		maxPasswordLength: 255,
		requireEmailVerification: env.EMAIL_VERIFICATION_REQUIRED,
		resetPasswordTokenExpiresIn: env.PASSWORD_RESET_TOKEN_EXPIRY_S,
		revokeSessionsOnPasswordReset: true
	},
	emailVerification: {
		expiresIn: env.EMAIL_CONFIRMATION_TOKEN_EXPIRY_S
	},
	session: {
		expiresIn: env.SESSION_EXPIRY_S
	}
} satisfies BetterAuthOptions;
