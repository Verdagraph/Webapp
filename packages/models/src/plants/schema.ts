import { schema as s } from 'jazz-tools';

import type { CultivarAttributes } from '../cultivars/attributes/index.js';
import type { PlantObservation } from './observations.js';
import { OriginEnumOptions } from './origin.js';

export const plantSchema = {
	lifespans: s.table(
		{
			/** Garden the entity is located within - required for access control. */
			gardenId: s.uuid(),

			/** The origin of the lifespan. */
			origin: s.enum(...OriginEnumOptions),

			/** The geometries of the lifespan. */
			geometryHistoryId: s.uuid().optional(),

			/** The locations of the lifespan. */
			locationHistoryId: s.uuid().optional()
		},
		{
			garden: s.rel('gardens', 'gardenId'),
			geometryHistory: s.rel('geometryHistories', 'geometryHistoryId'),
			locationHistory: s.rel('locationHistories', 'locationHistoryId')
		}
	),

	plants: s.table(
		{
			/** Garden the entity is located within - required for access control. */
			gardenId: s.uuid(),

			/**
			 * The name correlating with one of the common names specified by a cultivar.
			 * Will match the plant with a cultivar in one of the garden's cultivar collections.
			 */
			cultivarName: s.string(),

			/**
			 * Cultivar attributes overriding those inherited from the collections,
			 * keyed by attribute name. A JSON column because Jazz has no
			 * nested-record type; the typed view comes from the zod-inferred
			 * `CultivarAttributes`. A JSON column carries a default rather than
			 * being optional, as an optional one rejects an explicit write.
			 */
			cultivarAttributes: s.json().default({}),

			/** Lifespan attributes populated from the expected attributes based on the cultivar. */
			expectedLifespanId: s.uuid(),

			/** Lifespan attributes populated by observations of users. */
			recordedLifespanId: s.uuid(),

			/**
			 * Range of dates which encapsulates all dates applicable to this plant.
			 * This data is denormalized and must be updated alongside the update of
			 * plant Lifespans.
			 * This is necessary in order to not rely on complex query logic of what
			 * time range a plant exists in.
			 */
			beginDate: s.timestamp(),
			endDate: s.timestamp(),

			/** The number of distinct plants which are managed together in this plant instance. */
			quantity: s.int().default(1),

			/**
			 * The DraftBucket this plant is staged in, if any. While set to a bucket whose
			 * `committed` is false, this plant is excluded from official reads of the
			 * garden's plants (see DraftBucket).
			 */
			draftBucketId: s.uuid().optional()
		},
		{
			garden: s.rel('gardens', 'gardenId'),
			expectedLifespan: s.rel('lifespans', 'expectedLifespanId'),
			recordedLifespan: s.rel('lifespans', 'recordedLifespanId'),
			draftBucket: s.rel('draftBuckets', 'draftBucketId')
		}
	),

	plantGroups: s.table(
		{
			/** Garden the entity is located within - required for access control. */
			gardenId: s.uuid(),

			/** Name. */
			name: s.string(),

			/** A set of plants contained with the group. */
			plantIds: s.array(s.uuid()).default([]),

			/** Optional description. */
			description: s.string().default('')
		},
		{
			garden: s.rel('gardens', 'gardenId')
		}
	),

	draftBuckets: s.table(
		{
			/** Garden the entity is located within - required for access control. */
			gardenId: s.uuid(),

			/** Name. */
			name: s.string(),

			/** The user who started this plan. Null if that profile has since been removed. */
			creatorId: s.uuid().optional(),

			/**
			 * Whether this plan has been accepted. Starts false; once true, this bucket's
			 * plants stop being excluded from official reads of the garden's plants.
			 */
			committed: s.boolean().default(false)
		},
		{
			garden: s.rel('gardens', 'gardenId'),
			creator: s.rel('profiles', 'creatorId'),
			plants: s.reverse('plants', 'draftBucket')
		}
	)
};
