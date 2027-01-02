<script lang="ts">
	import { getDb } from 'jazz-tools/svelte';
	import { type Snippet } from 'svelte';

	import { app } from '@vdg-webapp/models';
	import { setAppContext } from '@vdg-webapp/ui';

	import { getClient } from '$data/users/auth';

	type Props = { children: Snippet };
	let { children }: Props = $props();

	/**
	 * Sits inside the Jazz provider rather than beside it: the contexts read the
	 * session and the database from Jazz's own context, which only exists below
	 * the provider.
	 */
	setAppContext({ db: getDb(), app, getClient });
</script>

{@render children()}
