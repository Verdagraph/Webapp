import type { AppSchema } from '../schema.js';

/**
 * Profile policies. Readable by anyone, including signed-out visitors, which
 * is what garden invites need in order to search for a user by username.
 *
 * No write rules at all: profiles are written only by the backend, through
 * `jazz.db`, which carries backend authority and does not consult these
 * policies.
 */
export function buildProfilesRules(_tools: AppSchema) {
	return {
		read: true
	};
}
