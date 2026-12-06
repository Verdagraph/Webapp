import { schema as s } from 'jazz-tools';

/**
 * Public profile data, world-readable, written only by the backend.
 *
 * A profile's row id is deliberately the caller's Jazz account id, the same
 * value policies see as `session.user`. Garden membership columns
 * (`adminIds`, `editorIds`, `viewerIds`) hold these ids, so a membership
 * check is `adminIds contains session.user` with no join. Any other keying
 * would make every garden policy a two-hop lookup.
 *
 * Credentials live nowhere near here: once Better Auth owns them they are in
 * its own `better_auth_*` tables, which no client may read.
 */
export const profileSchema = {
	profiles: s.table({
		/** Unique, searchable handle, used when inviting someone to a garden. */
		username: s.string()
	})
};
