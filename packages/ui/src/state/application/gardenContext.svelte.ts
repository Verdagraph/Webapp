import { QuerySubscriptionOne } from 'jazz-tools/svelte';

import {
	type ActionType,
	type ControllerContext,
	type Garden,
	type GardenRole,
	requiredRole as getRequiredRole
} from '@vdg-webapp/models';

import { type ClientContext } from './client.svelte';

/**
 * Holds context for a garden,
 * allowing UI elements to be rendered based on a user's
 * level of permissions.
 */
export function createGardenContext(
	controller: ControllerContext,
	client: ClientContext
) {
	let id = $state('');
	/**
	 * One subscription for the life of the context: the getter reads `id`, so
	 * Jazz re-runs the query when it changes rather than being rebuilt.
	 */
	const gardenQuery = new QuerySubscriptionOne(() =>
		id ? controller.app.gardens.where({ id }) : undefined
	);
	const garden: Garden | null = $derived(gardenQuery.current ?? null);
	const role: GardenRole | null = $derived.by(() => {
		const profileId = client.profile?.id;
		if (!profileId || !garden) {
			return null;
		}

		if (garden.adminIds.includes(profileId)) {
			return 'ADMIN';
		} else if (garden.editorIds.includes(profileId)) {
			return 'EDITOR';
		} else if (garden.viewerIds.includes(profileId)) {
			return 'VIEWER';
		}

		return null;
	});

	/**
	 * Returns whether the user can take an action on the active garden.
	 * @param action The action to check.
	 * @returns If true, the user is authorized.
	 */
	function authorize(action: ActionType): boolean {
		/** False for an unset garden or a user with no role. */
		if (!id || role === null) {
			return false;
		}

		const requiredRole = getRequiredRole(action);
		if (requiredRole === 'ADMIN' && role === 'ADMIN') {
			return true;
		} else if (requiredRole === 'EDITOR' && (role === 'ADMIN' || role === 'EDITOR')) {
			return true;
		} else if (
			requiredRole === 'VIEWER' &&
			(role === 'ADMIN' || role === 'EDITOR' || role === 'VIEWER')
		) {
			return true;
		} else {
			return false;
		}
	}

	return {
		get id() {
			return id;
		},
		get garden() {
			return garden;
		},
		get role() {
			return role;
		},
		set id(newVal) {
			id = newVal;
		},
		authorize
	};
}
export type GardenContext = ReturnType<typeof createGardenContext>;
