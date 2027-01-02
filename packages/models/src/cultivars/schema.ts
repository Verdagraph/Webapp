import { schema as s } from 'jazz-tools';

import { CultivarCollectionVisibilityEnumOptions } from './types.js';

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
			 *
			 * TODO: drop this column and hop to the collection's garden once a
			 * `contains` inside an `exists` chain with `.hop()` evaluates. It
			 * compiles to the right policy and then reads as false, so the symptom
			 * is an empty result rather than an error. Still the case in
			 * 2.0.0-beta.12; recheck with an isolated two-hop policy before
			 * removing the column.
			 */
			gardenId: s.uuid().optional(),

			/** The primary name. Shown in lists, and matched loosely against plant cultivar names. */
			name: s.string(),

			/** Other names the cultivar answers to. Unique among the collection's names. */
			names: s.array(s.string()).default([]),

			/**
			 * Kind of plant. Inherited from the parent cultivar when unset.
			 *
			 * A plain string rather than an enum, for the same reason as
			 * `observations.type`: an enum variant's position is its sort order, so
			 * a new category could only be appended and would need a migration.
			 * `Cultivar` narrows it back to `CultivarCategory`, and the command
			 * schema is what rejects an unknown value on the way in.
			 */
			category: s.string().optional(),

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
			 * from `CultivarAttributes`, inferred from the command schema that
			 * validates attributes on the way in. A JSON column carries a
			 * default rather than being optional, as an optional one rejects an
			 * explicit write.
			 */
			attributes: s.json().default({}),

			/**
			 * Explicit rather than Jazz's `$createdAt`, because name resolution
			 * breaks ties by recency in a pure function over rows it is handed
			 * (see mergeCultivarChain), so the value has to be on the row itself.
			 */
			createdAt: s.timestamp()
		},
		{
			collection: s.rel('cultivarCollections', 'collectionId'),
			garden: s.rel('gardens', 'gardenId'),
			parent: s.rel('cultivars', 'parentId')
		}
	)
};
