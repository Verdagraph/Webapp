import type { JsonValue } from 'jazz-tools';

import { attributesToStored } from '../cultivars/attributes/index.js';
import {
	type CultivarCollectionExport,
	orderCultivarsParentsFirst
} from '../cultivars/exportImport.js';
import { normalizeCultivarName } from '../cultivars/names.js';
import type { CultivarCollectionInsert, CultivarInsert } from '../jazz.generated.js';

export type CultivarCollectionRowsOptions = {
	collectionId: string;
	slug: string;
	/** Owner. Leave both unset for a system-owned collection. */
	gardenId?: string | null;
	userId?: string | null;
	/** Collection the new one inherits from, with that collection's own ancestors. */
	parentId?: string | null;
	parentAncestorIds?: Iterable<string>;
	/** Makes the id of a cultivar from its primary name, so ids can be stable between runs. */
	cultivarId: (name: string) => string;
};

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

/**
 * Turns a collection export into the rows to insert. Cultivars come out
 * parents first, with parent references resolved by name. Nothing is read or
 * written here.
 *
 * Each cultivar carries its collection's `gardenId`, which the cultivar write
 * policy checks directly rather than through the collection.
 * @param data The export.
 * @param options Ids and ownership for the new rows.
 * @returns The collection row and its cultivar rows, each with its id.
 */
export function cultivarCollectionRows(
	data: CultivarCollectionExport,
	options: CultivarCollectionRowsOptions
): {
	collection: CultivarCollectionInsert & { id: string };
	cultivars: (CultivarInsert & { id: string })[];
} {
	const ordered = orderCultivarsParentsFirst(data.cultivars);
	const ancestorIds = options.parentId
		? [options.parentId, ...(options.parentAncestorIds ?? [])]
		: [];

	const collection: CultivarCollectionInsert & { id: string } = {
		id: options.collectionId,
		name: data.collection.name,
		slug: options.slug,
		visibility: data.collection.visibility ?? 'HIDDEN',
		description: data.collection.description ?? '',
		tags: data.collection.tags ?? [],
		userId: options.userId ?? null,
		gardenId: options.gardenId ?? null,
		priority: 0,
		parentId: options.parentId ?? null,
		ancestorIds
	};

	const idsByName = new Map<string, string>();
	const cultivars = ordered.map((cultivar) => {
		const id = options.cultivarId(cultivar.name);
		idsByName.set(normalizeCultivarName(cultivar.name), id);
		return {
			id,
			collectionId: options.collectionId,
			gardenId: options.gardenId ?? null,
			name: cultivar.name,
			names: cultivar.names ?? [],
			category: cultivar.category ?? null,
			tags: cultivar.tags ?? [],
			abbreviation: cultivar.abbreviation,
			scientificName: cultivar.scientificName ?? null,
			description: cultivar.description ?? '',
			parentId: cultivar.parentName
				? (idsByName.get(normalizeCultivarName(cultivar.parentName)) ?? null)
				: null,
			attributes: attributesToStored(cultivar.attributes) as JsonValue,
			createdAt: new Date()
		};
	});
	return { collection, cultivars };
}
