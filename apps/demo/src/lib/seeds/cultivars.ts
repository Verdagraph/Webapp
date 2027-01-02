import { gardenCultivarCollectionRow, seedUuid } from '@vdg-webapp/models';
import { defaultCultivarRows } from '@vdg-webapp/models/defaults';

import { gardenId } from './garden';
import { type SeedRows } from './types';

/**
 * The default cultivar collection, owned by nobody, and the garden's own
 * collection which inherits it. This is how a real garden gets its cultivars.
 */
export default function cultivarsSeed(): SeedRows {
	const defaults = defaultCultivarRows();
	return {
		cultivarCollections: [
			defaults.collection,
			{
				id: seedUuid('garden-cultivars'),
				...gardenCultivarCollectionRow(gardenId, {
					id: defaults.collection.id,
					/**
					 * Always set by `cultivarCollectionRows`, but optional on the
					 * insert type it is declared with.
					 */
					ancestorIds: defaults.collection.ancestorIds ?? []
				})
			}
		],
		cultivars: defaults.cultivars
	};
}
