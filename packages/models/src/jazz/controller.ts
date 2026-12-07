import type { Db } from 'jazz-tools/backend';

import { AppError } from '../errors.js';
import { type ActionType, requiredRole } from '../permissions.js';
import { CultivarController } from './cultivars/controller.js';
import { GardenController } from './gardens/controller.js';
import { isUserAuthorized } from './gardens/utils.js';
import { type Account, type Garden, type Profile, app } from './jazz.generated.js';
import { ObservationController } from './observations/controller.js';
import { PlantController } from './plants/controller.js';
import { WorkspaceController } from './workspaces/controller.js';

/** Re-exported so consumers can take the database type from this package alone. */
export type { Db };

/** The application's table bindings, as the generated module exports them. */
export type AppBinding = typeof app;

/** A signed-in caller: their public profile and their credentials row. */
export type User = { account: Account; profile: Profile };

export const CONTROLLER_CONTEXT_ID = 'Controller';

export type ControllerContextParams = {
	db: Db;
	app: AppBinding;
	/** Returns the currently authenticated user, or null if unauthenticated. */
	getClient: (db: Db) => Promise<User | null>;
};

/**
 * Written out rather than inferred from `createController`: the inferred type
 * names the generated module's internal `Types`, which it does not export, so
 * declaration emit cannot reference it.
 */
export interface ControllerContext extends ControllerContextParams {
	getClientOrError(): Promise<User>;
	requireRole(
		gardenSlug: string,
		action: ActionType
	): Promise<{ client: User; garden: Garden }>;
	requireRoleForGardenId(
		gardenId: string,
		action: ActionType
	): Promise<{ client: User; garden: Garden }>;
}

/**
 * Singleton interface to the data layer, passed to every controller to provide
 * configurable behaviour.
 * @param params.db The database to read and write through.
 * @param params.app The table bindings queries are built from.
 * @param params.getClient A function returning the authenticated user.
 * @returns ControllerContext.
 */
export function createController(params: ControllerContextParams): ControllerContext {
	/**
	 * Fetches the client's account and profile.
	 * @returns The authenticated user.
	 */
	async function getClientOrError(): Promise<User> {
		const client = await params.getClient(params.db);
		if (client) return client;

		throw new AppError('Authentication failed.', {
			nonFormErrors: ['Authentication failed. A login is required.']
		});
	}

	/**
	 * Retrieves a garden and throws unless the client holds at least the role
	 * the action requires.
	 * @param garden The garden to authorize against.
	 * @param action The action to authorize.
	 * @returns The client and garden.
	 */
	async function authorize(
		garden: Garden | null,
		action: ActionType
	): Promise<{ client: User; garden: Garden }> {
		const client = await getClientOrError();

		if (garden == null) {
			throw new AppError('Garden key does not exist.', {
				nonFormErrors: ['Garden key does not exist.']
			});
		}

		const role = requiredRole(action);
		if (!isUserAuthorized(garden, client.profile.id, role)) {
			throw new AppError(`Requires ${role} access.`, {
				nonFormErrors: [`This action requires the ${role} role.`]
			});
		}

		return { client, garden };
	}

	/**
	 * Authorizes an action against the garden a route addresses by slug.
	 * @param gardenSlug The garden's user-facing slug, not its row id.
	 * @param action The action to authorize.
	 * @returns The client and garden.
	 */
	async function requireRole(gardenSlug: string, action: ActionType) {
		return authorize(
			await params.db.one(params.app.gardens.where({ slug: gardenSlug })),
			action
		);
	}

	/**
	 * Authorizes an action against a garden already known by row id, which is
	 * the case when it came from a fetched row's `gardenId` rather than a route.
	 * @param gardenId The garden's row id.
	 * @param action The action to authorize.
	 * @returns The client and garden.
	 */
	async function requireRoleForGardenId(gardenId: string, action: ActionType) {
		return authorize(
			await params.db.one(params.app.gardens.where({ id: gardenId })),
			action
		);
	}

	return {
		db: params.db,
		app: params.app,
		getClient: params.getClient,
		getClientOrError,
		requireRole,
		requireRoleForGardenId
	};
}

/**
 * The single write-side surface: one controller instance per domain, all
 * bound to the same context, so callers never import a controller class or a
 * backend-specific context directly. This is the only place a future backend
 * swap has to change.
 */
export interface Commands extends ControllerContext {
	gardens: GardenController;
	cultivars: CultivarController;
	workspaces: WorkspaceController;
	plants: PlantController;
	observations: ObservationController;
}

/**
 * Builds the app-scoped Commands surface.
 * @param params Parameters for the controller context.
 * @returns Commands.
 */
export function createCommands(params: ControllerContextParams): Commands {
	const ctx = createController(params);
	return {
		...ctx,
		gardens: new GardenController(ctx),
		cultivars: new CultivarController(ctx),
		workspaces: new WorkspaceController(ctx),
		plants: new PlantController(ctx),
		observations: new ObservationController(ctx)
	};
}
