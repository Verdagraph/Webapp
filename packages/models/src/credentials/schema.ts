import { schema as s } from 'jazz-tools';

/**
 * Hand-written credentials, kept only while the Fastify server still runs its
 * own JWT auth. Better Auth owns every column here once it lands: its adapter
 * generates its own Jazz tables (`user`, `session`, `account`, `verification`)
 * with all client access denied, and this module is deleted rather than
 * mapped onto them. Nothing new should be added here.
 */
export const credentialSchema = {
	accounts: s.table(
		{
			/** The ID of the associated profile. */
			profileId: s.uuid(),

			/** Hashed password. */
			passwordHash: s.string(),

			/** Primary email address. Only verified emails use this attribute. */
			verifiedEmail: s.string().optional(),

			/**
			 * Secondary email, held separately so verifying a new address does not
			 * replace the primary one until it succeeds. On verification both of
			 * these are cleared and the address becomes `verifiedEmail`.
			 *
			 * Flattened into two columns rather than one record, since Jazz has no
			 * nested-record column type. Clearing either one requires writing an
			 * explicit null: writing `undefined` means "no change" and silently
			 * leaves the old value in place.
			 */
			unverifiedEmailAddress: s.string().optional(),
			unverifiedEmailToken: s.string().optional(),

			/** JWT confirmation key used to confirm a password reset. */
			passwordResetToken: s.string().optional(),

			/** Set to false for inactive users. */
			isActive: s.boolean().default(true)
		},
		{
			profile: s.rel('profiles', 'profileId')
		}
	)
};
