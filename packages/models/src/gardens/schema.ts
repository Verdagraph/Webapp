import { schema as s } from 'jazz-tools';

import {
	GardenMembershipRoleEnumOptions,
	GardenMembershipStatusEnumOptions,
	GardenVisibilityEnumOptions
} from './types.js';

export const gardenSchema = {
	gardens: s.table(
		{
			/**
			 * URL-friendly, human-readable identifier chosen by the user, which is
			 * what the app routes on. It needs its own column because row ids are
			 * UUIDs, and uniqueness is enforced by the controller, since there is
			 * no unique constraint.
			 */
			slug: s.string(),

			/** Non-unique name of the garden. */
			name: s.string(),

			/** Controls which non-users may view the garden. */
			visibility: s.enum(...GardenVisibilityEnumOptions),

			/** Optional description. */
			description: s.string().optional(),

			/** Set to false for inactive gardens. */
			isActive: s.boolean().default(true),

			/**
			 * User who created the garden.
			 * Note that the creator has access through an admin membership.
			 * If undefined, the original creator has left the garden.
			 */
			creatorId: s.uuid().optional(),

			/** Set of users which have admin access. */
			adminIds: s.array(s.uuid()),

			/** Set of users which have editing access. */
			editorIds: s.array(s.uuid()).default([]),

			/** Set of users which have viewing access. */
			viewerIds: s.array(s.uuid()).default([])
		},
		{
			creator: s.rel('profiles', 'creatorId'),
			memberships: s.reverse('gardenMemberships', 'garden')
		}
	),

	gardenMemberships: s.table(
		{
			/** Garden the membership is in. */
			gardenId: s.uuid(),

			/** User who is the subject of the membership. */
			userId: s.uuid(),

			/** Role of the membership. */
			role: s.enum(...GardenMembershipRoleEnumOptions),

			/** User who created the membership. */
			inviterId: s.uuid().optional(),

			/** The acceptance status and acceptance date of the membership. */
			status: s.enum(...GardenMembershipStatusEnumOptions),
			acceptedAt: s.timestamp().optional(),

			/** Allows marking gardens as favorites in the menu. */
			favorite: s.boolean().default(false)
		},
		{
			garden: s.rel('gardens', 'gardenId'),
			user: s.rel('profiles', 'userId'),
			inviter: s.rel('profiles', 'inviterId')
		}
	)
};
