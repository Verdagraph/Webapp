import { QuerySubscription } from 'jazz-tools/svelte';

import {
	type ControllerContext,
	type Cultivar,
	type CultivarCollection,
	asCultivar,
	createCultivarIndex
} from '@vdg-webapp/models';

import type { GardenContext } from './gardenContext.svelte';

/**
 * Holds context for a garden's cultivar collections.
 */
export function createCultivarContext(
	controller: ControllerContext,
	garden: GardenContext
) {
	/** Queries all collections in the garden. */
	const gardenCollectionsQuery = new QuerySubscription(() =>
		garden.id
			? controller.app.cultivarCollections.where({ gardenId: garden.id })
			: undefined
	);
	const gardenCollections: CultivarCollection[] = $derived(
		gardenCollectionsQuery.current ?? []
	);
	/** Every ancestor of a collection in the garden, each listed once. */
	const ancestorCollectionIds = $derived.by(() => {
		const uniqueAncestorIds = new Set<string>();
		for (const collection of gardenCollections) {
			for (const ancestorId of collection.ancestorIds) {
				uniqueAncestorIds.add(ancestorId);
			}
		}
		return [...uniqueAncestorIds];
	});
	/**
	 * The collections the garden's own collections inherit from, such as the
	 * default collection. They are read only to the garden.
	 */
	const inheritedCollectionsQuery = new QuerySubscription(() =>
		ancestorCollectionIds.length
			? controller.app.cultivarCollections.where({
					id: { in: ancestorCollectionIds }
				})
			: undefined
	);
	const inheritedCollections: CultivarCollection[] = $derived(
		inheritedCollectionsQuery.current ?? []
	);
	const allCollectionIds = $derived([
		...gardenCollections.map((collection) => collection.id),
		...ancestorCollectionIds
	]);
	/**
	 * Chained off the collections query, since the collection ids only settle
	 * once it resolves. The getter is what makes that work: Jazz re-runs the
	 * query whenever the ids it read change, so a collection added later is
	 * picked up rather than leaving the subscription stale.
	 */
	const allCultivarsQuery = new QuerySubscription(() =>
		allCollectionIds.length
			? controller.app.cultivars.where({ collectionId: { in: allCollectionIds } })
			: undefined
	);
	const allCultivars: Cultivar[] = $derived(
		(allCultivarsQuery.current ?? []).map(asCultivar)
	);
	const cultivarNames = $derived(
		new Set(allCultivars.map((cultivar) => cultivar.name))
	);

	/**
	 * Resolves cultivar names from the rows already loaded, so looking one up never queries.
	 * A name finds the cultivar of that name, or one with it as another name, in the garden's own
	 * collections before the collections they inherit from, with its parents' values merged in.
	 */
	const index = $derived(
		createCultivarIndex({
			collections: [...gardenCollections, ...inheritedCollections],
			roots: gardenCollections,
			cultivars: allCultivars
		})
	);
	const cultivars = $derived(new Set(index.all()));

	/** Looks up a resolved Cultivar by name, loosely: see normalizeCultivarName. */
	function getCultivar(name: string): Cultivar | null {
		return index.find(name);
	}

	return {
		/** Collections owned by the garden. Ancestors owned elsewhere are not included. */
		get collections() {
			return gardenCollections;
		},
		/** Collections inherited from, which the garden can read but not change. */
		get inheritedCollections() {
			return inheritedCollections;
		},
		/** Every cultivar stored in the garden's collections and their ancestors, unresolved. */
		get storedCultivars() {
			return allCultivars;
		},
		get cultivarNames() {
			return cultivarNames;
		},
		get cultivars() {
			return cultivars;
		},
		getCultivar
	};
}
export type CultivarContext = ReturnType<typeof createCultivarContext>;
