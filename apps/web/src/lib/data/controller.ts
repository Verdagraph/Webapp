import { type Commands, app, createCommands } from '@vdg-webapp/models';

import { jazzDb } from '$data/jazz';
import { getClient } from '$data/users/auth';

/**
 * The commands, for code outside the component tree: route loaders and the
 * helpers they call. Components take theirs from the application context,
 * which is built once from the same session.
 *
 * Async because the database belongs to the browser session, which opens
 * asynchronously. There is no module-level client to read synchronously the
 * way there was with Triplit.
 */
let commands: Promise<Commands> | null = null;

export async function getCommands(): Promise<Commands> {
	commands ??= jazzDb().then((db) => createCommands({ db, app, getClient }));
	return await commands;
}
