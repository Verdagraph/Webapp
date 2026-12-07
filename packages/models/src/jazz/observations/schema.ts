import { schema as s } from 'jazz-tools';

import { ObservationIds } from '../../observations/ids.js';

export const observationSchema = {
	observations: s.table(
		{
			/** Garden the entity is located within - required for access control. */
			gardenId: s.uuid(),

			/** Type of observation - plant/harvest, environment/air_temperature, etc.. */
			type: s.enum(...ObservationIds),

			/** IDs of the primary entities which the observation applies to. */
			entityIds: s.array(s.uuid()).default([]),

			/** Date of the observation. */
			date: s.timestamp(),

			/**
			 * Unstructured data whose shape depends on the observation type. Jazz
			 * has no nested-record column, so this is a JSON column and the typed
			 * view comes from the `Observation<TData>` wrapper the domain already
			 * exposes. A JSON column must carry a default rather than be optional:
			 * an optional one rejects an explicit write.
			 */
			data: s.json().default({})
		},
		{
			garden: s.rel('gardens', 'gardenId')
		}
	)
};
