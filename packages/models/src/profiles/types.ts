import type { Profile as GeneratedProfile } from '../jazz.generated.js';

/**
 * Public profile data, world-readable, written only by the backend.
 *
 * A profile's row id is deliberately the caller's Jazz account id, the same
 * value policies see as `session.user`. Garden membership columns
 * (`adminIds`, `editorIds`, `viewerIds`) hold these ids, so a membership
 * check is `adminIds contains session.user` with no join. Any other keying
 * would make every garden policy a two-hop lookup.
 *
 * Credentials live nowhere near here, in a table no client may read.
 */

export type Profile = GeneratedProfile;
/** Kept under its former name for consumers that import it. */
export type UserProfile = GeneratedProfile;
