import type { CultivarCollectionInsert } from '../jazz.generated.js';

/**
 * The cultivar collection a garden starts with: empty, and inheriting the
 * default collection so the garden has its cultivars. Gardens add their own
 * cultivars and overrides here.
 * @param gardenId The garden that owns the collection.
 * @param parent The collection to inherit, with its own ancestors.
 * @returns The collection row to insert.
 */
export function gardenCultivarCollectionRow(
	gardenId: string,
	parent: { id: string; ancestorIds: readonly string[] }
): CultivarCollectionInsert {
	return {
		name: 'Garden cultivars',
		slug: 'cultivars',
		visibility: 'HIDDEN',
		description:
			'Cultivars specific to this garden. It inherits the default cultivars.',
		tags: [],
		gardenId,
		priority: 0,
		parentId: parent.id,
		ancestorIds: [parent.id, ...parent.ancestorIds]
	};
}
