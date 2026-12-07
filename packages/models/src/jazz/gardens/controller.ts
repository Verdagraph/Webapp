import { DEFAULT_CULTIVAR_COLLECTION_ID } from '../../cultivars/system.js';
import { AppError } from '../../errors.js';
import {
	type GardenCreateCommand,
	type GardenMembershipAcceptCommand,
	type GardenMembershipCreateCommand,
	type GardenMembershipDeleteCommand,
	type GardenMembershipRevokeCommand,
	type GardenMembershipRoleChangeCommand
} from '../../gardens/commands.js';
import { type ControllerContext } from '../controller.js';
import { gardenCultivarCollectionRow } from '../cultivars/rows.js';
import { type Garden, type GardenMembership } from '../jazz.generated.js';
import { isProfileMember } from './utils.js';

export class GardenController {
	constructor(private ctx: ControllerContext) {}

	/**
	 * Resolves usernames to profile ids, dropping anyone already a member.
	 * @param usernames The usernames to resolve.
	 * @param garden The garden to exclude existing members of. When absent,
	 * everyone resolved counts as a new member.
	 * @returns Profile ids that are not already members.
	 */
	async #newMemberIdsFromUsernames(
		usernames: string[] | undefined,
		garden?: Garden
	): Promise<string[]> {
		if (!usernames || usernames.length === 0) return [];

		const profiles = await this.ctx.db.all(
			this.ctx.app.profiles.where({ username: { in: usernames } })
		);
		return profiles
			.filter((profile) => garden === undefined || !isProfileMember(garden, profile.id))
			.map((profile) => profile.id);
	}

	/** Finds a garden membership by garden and subject. */
	async #membershipFor(
		gardenId: string,
		profileId: string
	): Promise<GardenMembership | null> {
		return await this.ctx.db.one(
			this.ctx.app.gardenMemberships.where({ gardenId, userId: profileId })
		);
	}

	/** Creates a new garden, with its default workspace, environment and cultivars. */
	create = async (data: GardenCreateCommand): Promise<Garden> => {
		const client = await this.ctx.getClientOrError();

		/**
		 * The user-chosen key is a slug column rather than the row id, since row
		 * ids are UUIDs, so uniqueness is enforced here.
		 */
		const existingGarden = await this.ctx.db.one(
			this.ctx.app.gardens.where({ slug: data.id })
		);
		if (existingGarden) {
			throw new AppError('Garden ID already exists.', {
				fieldErrors: { id: ['Key already exists.'] }
			});
		}

		const invitedAdminIds = await this.#newMemberIdsFromUsernames(data.adminInvites);
		const editorIds = await this.#newMemberIdsFromUsernames(data.editorInvites);
		const viewerIds = await this.#newMemberIdsFromUsernames(data.viewerInvites);

		/** The creator holds admin access through their own membership. */
		const adminIds = invitedAdminIds.includes(client.profile.id)
			? invitedAdminIds
			: [client.profile.id, ...invitedAdminIds];

		const defaultCollection = await this.ctx.db.one(
			this.ctx.app.cultivarCollections.where({
				slug: DEFAULT_CULTIVAR_COLLECTION_ID
			})
		);

		const result = await this.ctx.db.transaction(async (transaction) => {
			const garden = await transaction.insert(this.ctx.app.gardens, {
				slug: data.id,
				name: data.name,
				visibility: data.visibility,
				...(data.description !== undefined ? { description: data.description } : {}),
				creatorId: client.profile.id,
				adminIds,
				editorIds,
				viewerIds
			});

			await transaction.insert(this.ctx.app.gardenMemberships, {
				gardenId: garden.id,
				userId: client.profile.id,
				role: 'ADMIN',
				status: 'ACCEPTED',
				acceptedAt: new Date()
			});

			const invitedRoles = [
				['ADMIN', invitedAdminIds],
				['EDITOR', editorIds],
				['VIEWER', viewerIds]
			] as const;
			for (const [role, userIds] of invitedRoles) {
				for (const userId of userIds) {
					if (userId === client.profile.id) continue;
					await transaction.insert(this.ctx.app.gardenMemberships, {
						gardenId: garden.id,
						userId,
						role,
						inviterId: client.profile.id,
						status: 'CREATED'
					});
				}
			}

			await transaction.insert(this.ctx.app.workspaces, {
				gardenId: garden.id,
				name: 'Default',
				slug: 'default'
			});

			await transaction.insert(this.ctx.app.environments, {
				gardenId: garden.id,
				name: 'Default',
				parentType: 'GARDEN'
			});

			/**
			 * The garden's own cultivar collection, inheriting the default one so
			 * the garden starts with its cultivars. Absent only before the default
			 * collection has been seeded.
			 */
			if (defaultCollection) {
				await transaction.insert(
					this.ctx.app.cultivarCollections,
					gardenCultivarCollectionRow(garden.id, defaultCollection)
				);
			}

			return garden;
		});

		return result.value;
	};

	/** Invites users to an existing garden. */
	membershipCreate = async (data: GardenMembershipCreateCommand): Promise<void> => {
		const { client, garden } = await this.ctx.requireRoleForGardenId(
			data.gardenId,
			'MembershipCreate'
		);

		const adminIds = await this.#newMemberIdsFromUsernames(data.adminInvites, garden);
		const editorIds = await this.#newMemberIdsFromUsernames(data.editorInvites, garden);
		const viewerIds = await this.#newMemberIdsFromUsernames(data.viewerInvites, garden);

		await this.ctx.db.transaction(async (transaction) => {
			transaction.update(this.ctx.app.gardens, garden.id, {
				adminIds: [...garden.adminIds, ...adminIds],
				editorIds: [...garden.editorIds, ...editorIds],
				viewerIds: [...garden.viewerIds, ...viewerIds]
			});

			const invitedRoles = [
				['ADMIN', adminIds],
				['EDITOR', editorIds],
				['VIEWER', viewerIds]
			] as const;
			for (const [role, userIds] of invitedRoles) {
				for (const userId of userIds) {
					await transaction.insert(this.ctx.app.gardenMemberships, {
						gardenId: garden.id,
						userId,
						role,
						inviterId: client.profile.id,
						status: 'CREATED'
					});
				}
			}
		});
	};

	/** Accepts an invite to a garden. */
	membershipAccept = async (data: GardenMembershipAcceptCommand): Promise<void> => {
		const client = await this.ctx.getClientOrError();

		const membership = await this.#membershipFor(data.gardenId, client.profile.id);
		if (!membership) {
			throw new AppError('Membership does not exist in the collection.', {
				nonFormErrors: ['The invite to this garden does not exist.']
			});
		}
		if (membership.status === 'ACCEPTED') {
			throw new AppError('Membership was already accepted.', {
				nonFormErrors: ['The invite to this garden is already accepted.']
			});
		}

		await this.ctx.db
			.update(this.ctx.app.gardenMemberships, membership.id, {
				status: 'ACCEPTED',
				acceptedAt: new Date()
			})
			.wait({ tier: 'global' });
	};

	/**
	 * Leaves a garden by deleting one's own membership.
	 *
	 * The caller's id is left in the garden's role arrays, which is what grants
	 * access, so leaving does not yet withdraw it. A non-admin cannot edit the
	 * garden to remove themselves, so closing this needs the backend to do it.
	 */
	membershipDelete = async (data: GardenMembershipDeleteCommand): Promise<void> => {
		const client = await this.ctx.getClientOrError();

		const membership = await this.#membershipFor(data.gardenId, client.profile.id);
		if (!membership) {
			throw new AppError('Membership does not exist in the collection.', {
				nonFormErrors: ['The membership in this garden does not exist.']
			});
		}

		await this.ctx.db
			.delete(this.ctx.app.gardenMemberships, membership.id)
			.wait({ tier: 'global' });
	};

	/** Revokes another user's membership. */
	membershipRevoke = async (data: GardenMembershipRevokeCommand): Promise<void> => {
		const { client, garden } = await this.ctx.requireRoleForGardenId(
			data.gardenId,
			'MembershipRevoke'
		);

		if (client.profile.id === data.profileId) {
			throw new AppError(
				"Attempted to revoke one's own membership with the wrong command.",
				{ nonFormErrors: ['Cannot revoke own membership - leave instead.'] }
			);
		}

		const membership = await this.#membershipFor(data.gardenId, data.profileId);
		if (!membership) {
			throw new AppError('Membership does not exist in the collection.', {
				nonFormErrors: ['The membership in this garden does not exist.']
			});
		}

		/**
		 * The role arrays are what grant access, so the id is removed alongside
		 * the membership. The revoker is an admin and so may edit the garden.
		 */
		await this.ctx.db.transaction(async (transaction) => {
			transaction.update(this.ctx.app.gardens, garden.id, {
				adminIds: garden.adminIds.filter((id) => id !== data.profileId),
				editorIds: garden.editorIds.filter((id) => id !== data.profileId),
				viewerIds: garden.viewerIds.filter((id) => id !== data.profileId)
			});
			transaction.delete(this.ctx.app.gardenMemberships, membership.id);
		});
	};

	/** Changes another user's role in a garden. */
	membershipRoleChange = async (
		data: GardenMembershipRoleChangeCommand
	): Promise<void> => {
		const { client, garden } = await this.ctx.requireRoleForGardenId(
			data.gardenId,
			'MembershipRoleChange'
		);

		if (client.profile.id === data.profileId) {
			throw new AppError("Attempted to change the role of one's own membership.", {
				nonFormErrors: ['You cannot change the role of your own membership.']
			});
		}
		if (data.profileId === garden.creatorId) {
			throw new AppError("Creator's role cannot be changed.", {
				nonFormErrors: ["You cannot change the role of the garden's creator."]
			});
		}

		const membership = await this.#membershipFor(data.gardenId, data.profileId);
		if (!membership) {
			throw new AppError('Membership does not exist in the collection.', {
				nonFormErrors: ['The membership in this garden does not exist.']
			});
		}
		if (data.newRole === membership.role) {
			throw new AppError('Role to be changed is not different.', {
				fieldErrors: { newRole: ['The user already has this role.'] }
			});
		}
		if (!isProfileMember(garden, data.profileId)) {
			throw new AppError(
				'User not in garden when modifying a role despite previous check.',
				{ nonFormErrors: ['Something went wrong.'] }
			);
		}

		const withoutUser = {
			adminIds: garden.adminIds.filter((id) => id !== data.profileId),
			editorIds: garden.editorIds.filter((id) => id !== data.profileId),
			viewerIds: garden.viewerIds.filter((id) => id !== data.profileId)
		};
		const roleColumn = {
			ADMIN: 'adminIds',
			EDITOR: 'editorIds',
			VIEWER: 'viewerIds'
		} as const;

		await this.ctx.db.transaction(async (transaction) => {
			transaction.update(this.ctx.app.gardens, garden.id, {
				...withoutUser,
				[roleColumn[data.newRole]]: [
					...withoutUser[roleColumn[data.newRole]],
					data.profileId
				]
			});
			transaction.update(this.ctx.app.gardenMemberships, membership.id, {
				role: data.newRole
			});
		});
	};
}
