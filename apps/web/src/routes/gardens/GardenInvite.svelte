<script lang="ts">
	import Icon from '@iconify/svelte';
	import { QuerySubscriptionOne } from 'jazz-tools/svelte';

	import type { GardenMembershipWithGarden } from '@vdg-webapp/models';
	import { Button, Separator, getAppContext, iconIds } from '@vdg-webapp/ui';

	import { userProfilesQuery } from '$data/users/queries';
	import createCommandHandler from '$state/commandHandler.svelte';

	type Props = {
		invite: GardenMembershipWithGarden;
	};
	let { invite }: Props = $props();

	/** Commands come from the application context, which holds the session's. */
	const controller = getAppContext().controller;

	/** The inviter is optional: their profile may since have been removed. */
	const inviterProfile = new QuerySubscriptionOne(() =>
		invite.inviterId ? userProfilesQuery([invite.inviterId]) : undefined
	);

	/** Mutations. */
	const gardenMembershipAcceptHandler = createCommandHandler(
		controller.gardens.membershipAccept
	);
	const gardenMembershipDeleteHandler = createCommandHandler(
		controller.gardens.membershipDelete
	);
</script>

<li class="flex flex-row">
	<div class="mr-8 flex flex-col">
		<div class="mb-4 flex max-w-64 flex-col overflow-hidden text-wrap">
			<span class="mb-1 break-words font-semibold">
				{invite.garden?.name ?? 'Error - garden not found.'}
			</span>
			<span
				class="bg-primary-3 text-primary-11 w-fit break-all rounded-md p-1 text-sm italic"
			>
				{invite.gardenId}
			</span>
		</div>
		<div class="my-0.5">
			<span class="text-neutral-11 text-sm">Invited by: </span>
			<span class="bg-neutral-4 text-neutral-11 rounded-lg p-1 text-sm italic">
				{#if inviterProfile.isLoading}
					?
				{:else if inviterProfile.error}
					<i>unknown</i>
				{:else if inviterProfile.current}
					{inviterProfile.current.username}
				{/if}
			</span>
		</div>
		<div class="my-0.5">
			<span class="text-neutral-11 text-sm">Role:</span>
			<span class="text-neutral-11 text-sm italic">{invite.role}</span>
		</div>
	</div>
	<div class="flex flex-col justify-evenly">
		<Button.Root
			variant="default"
			onclick={() => {
				gardenMembershipAcceptHandler.execute({ gardenId: invite.gardenId });
			}}
		>
			<Icon icon={iconIds.gardenInviteAcceptIcon} width="1.5rem" />
		</Button.Root>
		<Button.Root
			variant="destructive"
			onclick={() => {
				gardenMembershipDeleteHandler.execute({ gardenId: invite.gardenId });
			}}><Icon width="1.5rem" icon={iconIds.gardenInviteRejectIcon} /></Button.Root
		>
	</div>
</li>
<li class="mb-4 mt-2 last:hidden">
	<Separator.Root class="bg-neutral-5 w-full" />
</li>
