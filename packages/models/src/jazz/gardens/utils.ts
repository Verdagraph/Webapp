import type { Garden, GardenMembershipRole } from '../jazz.generated.js';

/**
 * Membership columns are ordered arrays rather than sets, so these mirror the
 * set-based helpers the Triplit schema needed.
 */

/**
 * Returns the profile IDs of every member of a garden.
 * @param garden The garden to extract IDs from.
 * @returns All profile IDs of garden members.
 */
export const getMemberIds = (garden: Garden): Set<string> =>
	new Set([...garden.adminIds, ...garden.editorIds, ...garden.viewerIds]);

/**
 * Checks whether a profile is an existing member of a garden.
 * @param garden The garden to check membership of.
 * @param profileId The ID of the profile to check.
 * @returns True if the profile is a member of the garden.
 */
export const isProfileMember = (garden: Garden, profileId: string): boolean =>
	garden.adminIds.includes(profileId) ||
	garden.editorIds.includes(profileId) ||
	garden.viewerIds.includes(profileId);

/**
 * Checks whether a user holds a role in a garden. Roles are upwards inclusive,
 * so an admin is authorized for editor activities.
 * @param garden The garden to check membership of.
 * @param profileId The ID of the profile to check.
 * @param role The role to check membership against.
 * @returns True if the user is authorized.
 */
export const isUserAuthorized = (
	garden: Garden,
	profileId: string,
	role: GardenMembershipRole
): boolean => {
	switch (role) {
		case 'ADMIN':
			return garden.adminIds.includes(profileId);
		case 'EDITOR':
			return (
				garden.adminIds.includes(profileId) || garden.editorIds.includes(profileId)
			);
		case 'VIEWER':
			return isProfileMember(garden, profileId);
		default:
			return false;
	}
};
