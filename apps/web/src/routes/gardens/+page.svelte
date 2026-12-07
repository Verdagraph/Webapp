<script lang="ts">
	import Icon from '@iconify/svelte';
	import { QuerySubscription } from 'jazz-tools/svelte';

	import type { Garden } from '@vdg-webapp/models';
	import { Button, Popover, Separator, getAppContext, iconIds } from '@vdg-webapp/ui';

	import { goto } from '$app/navigation';
	import {
		acceptancePendingMembershipsQuery,
		adminGardensQuery,
		editorGardensQuery,
		favoriteMembershipsQuery,
		viewerGardensQuery
	} from '$data/gardens/queries';
	import auth from '$state/auth.svelte';

	import GardenInviteScrollable from './GardenInviteScrollable.svelte';
	import GardenThumbnailScrollable from './GardenThumbnailScrollable.svelte';

	/**
	 * If a non-authenticated user accesses this page,
	 * redirect to public discovery page.
	 */
	if (!auth.isAuthenticated) {
		goto('gardens/discover');
	}

	const ctx = getAppContext();
	/**
	 * Queries. Each getter reads the signed-in profile's id, so they stay
	 * unqueried until it resolves and re-run if it changes.
	 */
	const profileId = $derived(ctx.client.profile?.id);
	const favoriteMemberships = new QuerySubscription(() =>
		profileId ? favoriteMembershipsQuery(profileId) : undefined
	);
	const adminGardens = new QuerySubscription(() =>
		profileId ? adminGardensQuery(profileId) : undefined
	);
	const editorGardens = new QuerySubscription(() =>
		profileId ? editorGardensQuery(profileId) : undefined
	);
	const viewerGardens = new QuerySubscription(() =>
		profileId ? viewerGardensQuery(profileId) : undefined
	);
	const pendingAcceptanceMemberships = new QuerySubscription(() =>
		profileId ? acceptancePendingMembershipsQuery(profileId) : undefined
	);
</script>

<svelte:head>
	<title>Gardens - Verdagraph</title>
</svelte:head>

<!-- Top bar -->
<div
	class="border-neutral-5 bg-neutral-1 sticky top-0 z-50 flex h-10 w-full flex-row items-center justify-between overflow-hidden border-b"
>
	<span class="ml-8">Gardens</span>
	<ul class="flex h-full flex-row items-center">
		<!-- Discovery page link. -->
		<li class="h-full">
			<Button.Root variant="ghost" href="gardens/discover" class="rounded-none">
				<Icon icon={iconIds.gardensDiscoverIcon} width="1.5rem" class="mx-2" />
				<span class="mx-2 hidden sm:block">Discovery</span>
			</Button.Root>
		</li>
		<li class="h-full">
			<Popover.Root>
				<Popover.Trigger>
					<Button.Root variant="ghost" class="rounded-none">
						<Icon icon={iconIds.gardensInviteIcon} width="1.5rem" class="mx-2" />
						<span class="mx-2 hidden sm:block">Invites</span>
						<div class="border-neutral-9 h-6 w-6 rounded-2xl border">
							{#if pendingAcceptanceMemberships.isLoading}
								?
							{:else if pendingAcceptanceMemberships.error}
								?
							{:else if pendingAcceptanceMemberships.current}
								{pendingAcceptanceMemberships.current.length}
							{/if}
						</div>
					</Button.Root>
				</Popover.Trigger>
				<Popover.Content>
					{#if pendingAcceptanceMemberships.isLoading}
						<Icon
							icon={iconIds.defaultSpinnerIcon}
							width="1.5rem"
							class="animate-spin"
						/>
					{:else if pendingAcceptanceMemberships.current}
						<GardenInviteScrollable invites={pendingAcceptanceMemberships.current} />
					{/if}
				</Popover.Content>
			</Popover.Root>
		</li>
		<li class="h-full">
			<Button.Root variant="default" href="gardens/create" class="rounded-none">
				<Icon icon={iconIds.gardensCreateIcon} width="1.5rem" class="mx-2" />
				<span class="mx-2 hidden sm:block">Create</span>
			</Button.Root>
		</li>
	</ul>
</div>

{#snippet gardenCategory(label: string, gardens: Garden[])}
	{#if gardens.length > 0}
		<div>
			<!-- Label -->
			<span class="text-xl">
				{label}
			</span>
			<GardenThumbnailScrollable {gardens} />
			<Separator.Root class="bg-neutral-7 mb-4 mt-12 w-full" />
		</div>
	{/if}
{/snippet}

<!-- Content -->
<div class="bg-neutral-1 h-full w-full p-8">
	<!-- Favorite gardens. -->
	{#if favoriteMemberships.isLoading}
		<!-- TODO: Skeleton loading. -->
		Loading...
	{:else if favoriteMemberships.error}
		Error!
	{:else if favoriteMemberships.current}
		{@render gardenCategory(
			'Favorites',
			favoriteMemberships.current
				.map((membership) => membership.garden)
				.filter((garden) => garden != null)
		)}
	{/if}

	<!-- Admin gardens. -->
	{#if adminGardens.isLoading}
		<!-- TODO: Skeleton loading. -->
		Loading...
	{:else if adminGardens.error}
		Error!
	{:else if adminGardens.current}
		{@render gardenCategory('Admins', adminGardens.current)}
	{/if}

	<!-- Editor gardens. -->
	{#if editorGardens.isLoading}
		<!-- TODO: Skeleton loading. -->
		Loading...
	{:else if editorGardens.error}
		Error!
	{:else if editorGardens.current}
		{@render gardenCategory('Editors', editorGardens.current)}
	{/if}

	<!-- Viewer gardens. -->
	{#if viewerGardens.isLoading}
		<!-- TODO: Skeleton loading. -->
		Loading...
	{:else if viewerGardens.error}
		Error!
	{:else if viewerGardens.current}
		{@render gardenCategory('Viewers', viewerGardens.current)}
	{/if}
</div>
