<script lang="ts">
	import { JazzProvider, type JazzSessionErrorViewProps } from 'jazz-tools/svelte';
	import { ModeWatcher } from 'mode-watcher';
	import 'tailwindcss/tailwind.css';

	import { Toaster, Tooltip } from '@vdg-webapp/ui';

	import AppContextProvider from '$components/AppContextProvider.svelte';
	import PrimaryNav from '$components/primaryNav';
	import { jazzSession } from '$data/jazz';

	import '../app.pcss';

	let { children } = $props();
</script>

<!-- Theme switcher. -->
<ModeWatcher />

<!-- Refused writes are reported here; see design/app-shell/sync-status.md. -->
<Toaster richColors />

{#if jazzSession}
	<JazzProvider session={jazzSession}>
		{#snippet loading()}
			<div class="flex h-screen w-screen items-center justify-center">Loading</div>
		{/snippet}

		{#snippet error({ error: sessionError, retry }: JazzSessionErrorViewProps)}
			<div class="flex h-screen w-screen flex-col items-center justify-center gap-3">
				<p>{sessionError.message}</p>
				<button class="underline" onclick={retry}>Try again</button>
			</div>
		{/snippet}

		<AppContextProvider>
			<div class="h-screen w-screen overflow-hidden">
				<Tooltip.Provider delayDuration={500}>
					<PrimaryNav>
						{@render children()}
					</PrimaryNav>
				</Tooltip.Provider>
			</div>
		</AppContextProvider>
	</JazzProvider>
{/if}
