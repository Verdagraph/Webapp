import { defineConfig } from 'vitest/config';

/**
 * Unit tests only: pure domain logic that needs no database. Anything that has
 * to exercise permissions or a controller belongs in the verification harness
 * (`pnpm jazz:verify`), which runs against a real backend.
 */
export default defineConfig({
	test: {
		include: ['src/**/*.test.ts'],
		environment: 'node'
	}
});
