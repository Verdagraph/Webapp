import { AppError } from '@vdg-webapp/models';

import { goto } from '$app/navigation';
import { getCommands } from '$data/controller';
import { gardenSlugQuery } from '$data/gardens/queries';

/**
 * Confirm the garden exists before rendering, and resolve its slug to its row
 * id: the URL carries the slug, while every garden-scoped column holds the id.
 */
export async function load({ params }) {
	const garden = await (await getCommands()).db.one(gardenSlugQuery(params.gardenId));

	if (!garden) {
		/** TODO: Make toasts work here. */
		//toast.error('Garden does not exist.');
		goto(`/gardens`);
		throw new AppError(`Garden ${params.gardenId} does not exist`);
	}

	return { gardenId: garden.id, gardenSlug: garden.slug };
}
