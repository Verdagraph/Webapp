import { betterAuth } from 'better-auth';
import { jazzAdapter } from 'jazz-tools/better-auth-adapter';

import { authOptions } from './src/auth/options.js';

/**
 * Input to the `auth:generate` script only. It names no generated Jazz file,
 * because those are built from the schema this writes.
 */
export const auth = betterAuth({
	...authOptions,
	database: jazzAdapter({
		db: () => {
			throw new Error('Generating the auth schema does not open a database.');
		},
		schema: {}
	})
});
