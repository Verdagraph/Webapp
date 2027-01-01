<script lang="ts">
	import { getDb, getJazzContext } from 'jazz-tools/svelte';

	import { app } from '@vdg-webapp/models';
	import { setAppContext } from '@vdg-webapp/ui';

	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { type Demo, demos } from '$demos';
	import { demoAccount, demoProfile, gardenId, insertSeed, seed } from '$lib/seeds';

	/** Find the demo that is active. */
	const demo = demos.find((demo) => demo.id === page.params.demoId);
	if (!demo) {
		console.error('This demo does not exist.');
		goto('/demos');
	}

	const db = getDb();
	const jazz = getJazzContext();

	/**
	 * The visitor's own device account. The provider above has opened the
	 * session by the time this renders, so it is always present here.
	 */
	const profileId = jazz.session?.user ?? '';

	/**
	 * Stands in for a sign-in. The demo has no backend to authenticate against,
	 * so the controller is handed the device account's profile directly.
	 */
	async function getClient() {
		return { account: demoAccount(profileId), profile: demoProfile(profileId) };
	}

	const ctx = setAppContext({ db, app, getClient });
	ctx.garden.id = gardenId;

	/**
	 * Write the seed before the demo component renders, so the queries it fires
	 * on mount see a whole garden rather than one still filling in.
	 *
	 * Per visitor, in their own browser: a device account's store is local to
	 * it, so every visitor seeds their own copy and nothing is shared. A reload
	 * reaches the same store, so seeding is skipped once the garden is there.
	 */
	let seeded = $state(false);
	$effect(() => {
		if (!profileId) return;
		let cancelled = false;
		(async () => {
			const existing = await db.one(app.gardens.where({ id: gardenId }));
			if (!existing) {
				await insertSeed(db, seed(profileId));
			}
			if (!cancelled) seeded = true;
		})();
		return () => {
			cancelled = true;
		};
	});
</script>

<svelte:head>
	<title>Demo - Verdagraph</title>
</svelte:head>

{#if demo && seeded}
	<demo.component />
{/if}
