import { schema as s } from 'jazz-tools';

/**
 * Controls the visibility of the collection.
 * HIDDEN: the collection is visible only to those who are members of the garden,
 * or only to the user if the collection is associated with a user.
 * UNLISTED: the collection is visibile to anyone but is not listed
 *     on any public page - a link is required.
 * PUBLIC: the collection is visible to anyone and may be searchable.
 */
export const CultivarCollectionVisibilityEnumOptions = [
	'HIDDEN',
	'UNLISTED',
	'PUBLIC'
] as const;

/**
 * What kind of plant the cultivar is, for browsing and filtering. Set on a crop
 * and inherited by its varieties. Uses such as cover cropping are tags.
 */
export const CultivarCategoryEnumOptions = [
	'VEGETABLE',
	'FRUIT',
	'HERB',
	'FLOWER',
	'COVER_CROP',
	'OTHER'
] as const;

export const cultivarSchema = {
	cultivarCollections: s.table(
		{
			/** Non-unique name of the collection. */
			name: s.string(),

			/** Unique URL slug. */
			slug: s.string(),

			/** Visibility of the collection. */
			visibility: s.enum(...CultivarCollectionVisibilityEnumOptions),

			/** If defined, the collection is owned by a user. */
			userId: s.uuid().optional(),

			/** If defined, the colletcion is owned by a garden. Overrides user ownership. */
			gardenId: s.uuid().optional(),

			/** Optional priority flag used to decide between collections in a garden. */
			priority: s.float().default(0),

			/** Optional description. */
			description: s.string().default(''),

			/** Optional metadata tags. */
			tags: s.array(s.string()).default([]),

			/** Optional parent collection to derive attributes from. */
			parentId: s.uuid().optional(),

			/**
			 * Ancestor IDs (parent, their parent, up to a fixed depth). Denormalized
			 * and maintained on update so a collection's inheritance chain can be
			 * fetched in one query rather than walked.
			 */
			ancestorIds: s.array(s.uuid()).default([])
		},
		{
			garden: s.rel('gardens', 'gardenId'),
			user: s.rel('profiles', 'userId'),
			parent: s.rel('cultivarCollections', 'parentId'),
			cultivars: s.reverse('cultivars', 'collection')
		}
	),

	cultivars: s.table(
		{
			/** Collection the cultivar is in. */
			collectionId: s.uuid(),

			/**
			 * The garden owning this cultivar's collection, or absent for a
			 * user-owned collection. Denormalized from the collection and must be
			 * maintained alongside it: a policy cannot test array membership
			 * (`adminIds contains session.user`) across a relation hop, so garden
			 * membership has to be checkable from the cultivar row directly.
			 */
			gardenId: s.uuid().optional(),

			/** The primary name. Shown in lists, and matched loosely against plant cultivar names. */
			name: s.string(),

			/** Other names the cultivar answers to. Unique among the collection's names. */
			names: s.array(s.string()).default([]),

			/** Kind of plant. Inherited from the parent cultivar when unset. */
			category: s.enum(...CultivarCategoryEnumOptions).optional(),

			/** Free-form labels such as open-pollinated or cut-flower. Added to the parent's. */
			tags: s.array(s.string()).default([]),

			/** Shorthand. */
			abbreviation: s.string(),

			/** Optional scientific name. */
			scientificName: s.string().optional(),

			/** Optional description. */
			description: s.string().default(''),

			/** Optional parent cultivar to derive attributes from. */
			parentId: s.uuid().optional(),

			/**
			 * The attributes defining this cultivar, keyed by attribute name. A JSON
			 * column because Jazz has no nested-record type; the typed view comes
			 * from the zod-inferred `CultivarAttributes`. A JSON column carries a
			 * default rather than being optional, as an optional one rejects an
			 * explicit write.
			 */
			attributes: s.json().default({})
		},
		{
			collection: s.rel('cultivarCollections', 'collectionId'),
			garden: s.rel('gardens', 'gardenId'),
			parent: s.rel('cultivars', 'parentId')
		}
	)
};

export type CultivarCategory = (typeof CultivarCategoryEnumOptions)[number];
export type CultivarCollectionVisibility =
	(typeof CultivarCollectionVisibilityEnumOptions)[number];
