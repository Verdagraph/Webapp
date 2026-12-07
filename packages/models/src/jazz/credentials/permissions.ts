import type { AppSchema } from '../schema.js';

/**
 * The most sensitive table in the app: password hashes, email verification
 * tokens and password reset tokens.
 *
 * A caller may read their own row and nothing else, matching what the Triplit
 * schema allowed. There are no write rules at all, so every write is denied to
 * every client: accounts are written only by the backend through `jazz.db`,
 * which carries backend authority and does not consult these policies.
 */
export function buildAccountsRules(tools: AppSchema) {
	const { session } = tools;

	return {
		read: { profileId: session.user }
	};
}
