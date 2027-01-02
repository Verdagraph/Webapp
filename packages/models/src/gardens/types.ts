import type {
	Garden as GeneratedGarden,
	GardenMembership as GeneratedGardenMembership
} from '../jazz.generated.js';

/**
 * Controls the visibility of the garden.
 * HIDDEN: the garden is visible only to those who are members.
 * UNLISTED: the garden is visibile to anyone but is not listed
 *     on any public page - a link is required.
 * PUBLIC: the garden is visible to anyone and may be searchable.
 *
 * Backs an enum column, so the order is stored: a new variant appends to the
 * end, and adding one needs a migration.
 */
export const GardenVisibilityEnumOptions = ['HIDDEN', 'UNLISTED', 'PUBLIC'] as const;

/**
 * Controls the level of access of a garden membership.
 * ADMIN: all actions are supported.
 * EDITOR: routine changes in model state are supported, such as adding plant models,
 *     while configuration changes such as garden attributes are not.
 * VIEWER: Read-only access.
 *
 * Backs an enum column, so the order is stored: a new variant appends to the
 * end, and adding one needs a migration.
 */
export const GardenMembershipRoleEnumOptions = ['ADMIN', 'EDITOR', 'VIEWER'] as const;

/**
 * Indicates the acceptance status of a garden membership.
 * CREATED: the invite has been created but no notification has been sent.
 * PENDING: a notification has been sent and is pending acceptance.
 * ACCEPTED: the membership has been accepted.
 *
 * Backs an enum column, so the order is stored: a new variant appends to the
 * end, and adding one needs a migration.
 */
export const GardenMembershipStatusEnumOptions = [
	'CREATED',
	'PENDING',
	'ACCEPTED'
] as const;

export type GardenVisibility = (typeof GardenVisibilityEnumOptions)[number];
export type GardenRole = (typeof GardenMembershipRoleEnumOptions)[number];
export type GardenMembershipStatus = (typeof GardenMembershipStatusEnumOptions)[number];

export type Garden = GeneratedGarden;
export type GardenMembership = GeneratedGardenMembership;

/**
 * A membership with its garden populated, as a query that includes the
 * relation returns it. Written out rather than inferred from a query builder,
 * whose result type reaches into jazz-tools internals that cannot be named.
 */
export type GardenMembershipWithGarden = GardenMembership & {
	garden: Garden | null;
};
