import { mode } from 'mode-watcher';

/** The theme as plain state, written by a single effect below. */
let currentMode = $state(mode.current);

/**
 * mode-watcher's `mode.current` is a derived which applies the theme to the document each time it
 * is evaluated, and every reaction which reads it re-evaluates it when checked. With many readers
 * (calendar rows, canvas entities) that ran hundreds of times per pan or zoom step, each forcing a
 * style recalculation of the whole page. Read the theme through this instead: one effect reads
 * mode-watcher and everything else reads the plain state.
 */
$effect.root(() => {
	$effect(() => {
		currentMode = mode.current;
	});
});

export const themeMode: typeof mode = {
	get current() {
		return currentMode;
	}
} as typeof mode;
