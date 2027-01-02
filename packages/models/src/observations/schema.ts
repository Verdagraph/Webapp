import { schema as s } from 'jazz-tools';

export const observationSchema = {
	observations: s.table(
		{
			/** Garden the entity is located within - required for access control. */
			gardenId: s.uuid(),

			/**
			 * Type of observation - plant/harvest, environment/air_temperature, etc..
			 *
			 * A plain string rather than an enum. The set grows as the domain gains
			 * observation groups, and an enum variant's position is its sort order,
			 * so new types could only ever be appended and each would need its own
			 * migration. The narrow type lives on `GenericObservation` and the
			 * command schemas, which is also where `data` is narrowed - typing the
			 * tag in the database while its payload stays untyped JSON enforced
			 * only half a contract.
			 */
			type: s.string(),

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
