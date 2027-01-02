import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

export default defineConfig({
	plugins: [sveltekit()],
	optimizeDeps: {
		/**
		 * wasm-bindgen's glue reaches its binary through
		 * `new URL('jazz_wasm_plain_bg.wasm', import.meta.url)`. Pre-bundling
		 * rewrites that URL to `.vite/deps`, where the dep optimizer does not
		 * copy the binary, so the dev server answers the request with the
		 * SPA fallback and WebAssembly rejects the `text/html` response.
		 * Excluded, the glue is served from its own package and resolves the
		 * sibling binary. Production builds never needed this.
		 */
		exclude: ['jazz-tools', 'jazz-wasm']
	}
});
