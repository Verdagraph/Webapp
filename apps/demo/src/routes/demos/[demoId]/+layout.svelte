<script lang="ts">
	import { JazzProvider, type JazzSessionErrorViewProps } from 'jazz-tools/svelte';

	import { jazzSession } from '$lib/data/jazz';

	let { children } = $props();
</script>

<div class="flex h-screen w-screen flex-col overflow-clip">
	{#if jazzSession}
		<JazzProvider session={jazzSession}>
			{#snippet loading()}
				<div class="flex h-full w-full items-center justify-center">Loading</div>
			{/snippet}

			{#snippet error({ error: sessionError, retry }: JazzSessionErrorViewProps)}
				<div class="flex h-full w-full flex-col items-center justify-center gap-3">
					<p>{sessionError.message}</p>
					<button class="underline" onclick={retry}>Try again</button>
				</div>
			{/snippet}

			{@render children()}
		</JazzProvider>
	{/if}
</div>
