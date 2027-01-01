import { type Account, type Profile } from '@vdg-webapp/models';

import { type SeedRows } from './types';

/**
 * The visitor's own profile.
 *
 * Its id has to be the device account's id: policies read the session's
 * account id as the caller, so a profile under any other id would own nothing
 * the visitor could write to.
 * @param profileId The device account's id.
 */
export function demoProfile(profileId: string): Profile {
	return { id: profileId, username: 'Demo User' };
}

/**
 * The account the controller sees as signed in.
 *
 * Built here rather than inserted: nothing may read the credentials table, and
 * the only field any controller takes from an account is the profile it points
 * at. The password fields are inert - the demo has no sign-in to run them
 * against.
 * @param profileId The device account's id.
 */
export function demoAccount(profileId: string): Account {
	return {
		id: `${profileId}-account`,
		profileId,
		passwordHash: '',
		verifiedEmail: null,
		unverifiedEmailAddress: null,
		unverifiedEmailToken: null,
		passwordResetToken: null,
		isActive: true
	};
}

export default function userSeed(profileId: string): SeedRows {
	return {
		profiles: [demoProfile(profileId)]
	};
}
