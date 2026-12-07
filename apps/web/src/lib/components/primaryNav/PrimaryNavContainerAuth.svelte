<script lang="ts">
	import { QuerySubscription } from 'jazz-tools/svelte';
	import type { Snippet } from 'svelte';

	import type { Garden } from '@vdg-webapp/models';
	import { getAppContext } from '@vdg-webapp/ui';

	import {
		adminGardensQuery,
		editorGardensQuery,
		favoriteMembershipsQuery,
		viewerGardensQuery
	} from '$data/gardens/queries';

	import PrimaryNav from './PrimaryNav.svelte';
	import {
		getAuthProfileTab,
		getGardenSpecifcTabs,
		getGardensAuthTab,
		getResourcesTab,
		getTraitsTab
	} from './tabs.svelte';

	type Props = {
		children: Snippet;
	};
	let { children }: Props = $props();

	const ctx = getAppContext();

	/* Queries */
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

	/** Retrieve the tabs. */
	let gardensTab = $derived.by(() => {
		/** Include all associated gardens ordered from favorites to viewerships. */
		const mostRelevantGardens: Garden[] = [];
		if (favoriteMemberships.current) {
			mostRelevantGardens.push(
				...(favoriteMemberships.current
					.map((membership) => membership.garden)
					.filter((garden) => garden != null) ?? [])
			);
		}
		if (adminGardens.current) {
			mostRelevantGardens.push(...adminGardens.current);
		}
		if (editorGardens.current) {
			mostRelevantGardens.push(...editorGardens.current);
		}
		if (viewerGardens.current) {
			mostRelevantGardens.push(...viewerGardens.current);
		}
		return getGardensAuthTab(mostRelevantGardens);
	});

	/** The garden context already subscribes to the active garden. */
	let gardenTabs = $derived.by(() => {
		const activeGarden = ctx.garden.garden;
		return activeGarden ? getGardenSpecifcTabs(activeGarden) : [];
	});

	let profileTab = $derived.by(() => {
		return getAuthProfileTab();
	});

	const traitsTab = getTraitsTab();
	const resourcesTab = getResourcesTab();
</script>

<PrimaryNav
	{gardensTab}
	{gardenTabs}
	{profileTab}
	{traitsTab}
	{resourcesTab}
	{children}
/>
