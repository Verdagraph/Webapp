<script lang="ts">
	import type { Snippet } from 'svelte';

	import { getAppContext } from '@vdg-webapp/ui';

	import PrimaryNav from './PrimaryNav.svelte';
	import {
		getAnonProfileTab,
		getGardenSpecifcTabs,
		getGardensAnonTab,
		getResourcesTab,
		getTraitsTab
	} from './tabs.svelte';

	type Props = {
		children: Snippet;
	};
	let { children }: Props = $props();

	const ctx = getAppContext();

	/** Retrieve the tabs. */
	let gardensTab = getGardensAnonTab();

	/** The garden context already subscribes to the active garden. */
	let gardenTabs = $derived.by(() => {
		const activeGarden = ctx.garden.garden;
		return activeGarden ? getGardenSpecifcTabs(activeGarden) : [];
	});

	let profileTab = $derived.by(() => {
		return getAnonProfileTab();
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
