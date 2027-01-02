import { schema as s } from 'jazz-tools';

import { GeometryTypeEnumOptions } from './types.js';

export const workspaceSchema = {
	coordinates: s.table(
		{
			/** Garden the entity is located within - required for access control. */
			gardenId: s.uuid(),

			/**
			 * The geometry whose line this point belongs to. Membership lives here
			 * so the geometry can `include` its points; the geometry's
			 * `linesCoordinateIds` carries their order, which a relation cannot.
			 */
			geometryId: s.uuid().optional(),

			/**
			 * This point's place in its geometry's path, from zero. The order is the
			 * shape - the same points in another order are another shape - and
			 * nothing else about a point records it, so it is stated here rather
			 * than derived from insertion order.
			 */
			pathIndex: s.int(),

			/** The horizontal X component of the coordinate in meters. */
			x: s.float(),

			/** The vertical Y component of the coordinate in meters. */
			y: s.float(),

			/** The depth/altitude component of the coordinate in meters. */
			z: s.float().default(0)
		},
		{
			garden: s.rel('gardens', 'gardenId'),
			geometry: s.rel('geometries', 'geometryId')
		}
	),

	geometries: s.table(
		{
			/** Garden the entity is located within - required for access control. */
			gardenId: s.uuid(),

			/**
			 * The history this geometry belongs to, absent for one held on its own
			 * such as a planting area's. Membership lives here so a history can
			 * `include` its geometries.
			 */
			geometryHistoryId: s.uuid().optional(),

			/**
			 * Optional label for this geometry - e.g. the lifecycle milestone it
			 * represents ("Seed", "First Harvest") when generated automatically.
			 * Not every geometry has one (manually-added entries can be left
			 * unnamed).
			 */
			name: s.string().optional(),

			/**
			 * Describes the type of the geometry.
			 * Each geometry object may be of any type. The type determines
			 * which of the attributes objects is used in the application.
			 * For example, if the type is 'ELLIPSE', only the ellipseAttribute
			 * object is used and other attributes are ignored.
			 */
			type: s.enum(...GeometryTypeEnumOptions),

			/** The date at which this geometry applies. */
			date: s.timestamp(),

			/** Scalar size multiplier. */
			scaleFactor: s.float().default(1),

			/** Rotation of the geometry about its center or location, in degrees. */
			rotation: s.float().default(0),

			/** Horizontal length of the rectangle in meters. */
			rectangleLength: s.float().default(1),

			/** Vertical width of the rectangle in meters. */
			rectangleWidth: s.float().default(1),

			/** Number of sides to the polygon. */
			polygonNumSides: s.int().default(3),

			/** Polygon radius. */
			polygonRadius: s.float().default(1),

			/** The length of the horizontal diameter in meters. */
			ellipseLength: s.float().default(1),

			/** The width of the vertical diameter in meters. */
			ellipseWidth: s.float().default(1),

			/** If true the lines form a closed shape. */
			linesClosed: s.boolean().default(true)
		},
		{
			garden: s.rel('gardens', 'gardenId'),
			geometryHistory: s.rel('geometryHistories', 'geometryHistoryId'),
			linesCoordinates: s.reverse('coordinates', 'geometry')
		}
	),

	/**
	 * A history is its geometries and nothing more: they reach it through the
	 * `geometries` relation and order themselves by `date`.
	 */
	geometryHistories: s.table(
		{
			/** Garden the entity is located within - required for access control. */
			gardenId: s.uuid()
		},
		{
			garden: s.rel('gardens', 'gardenId'),
			geometries: s.reverse('geometries', 'geometryHistory')
		}
	),

	locations: s.table(
		{
			/** Garden the entity is located within - required for access control. */
			gardenId: s.uuid(),

			/**
			 * The history this location belongs to. Membership lives here so a
			 * history can `include` its locations.
			 */
			locationHistoryId: s.uuid().optional(),

			/** The workspace the cordinate is located in. */
			workspaceId: s.uuid(),

			/** The horizontal X component of the location in meters. */
			x: s.float(),

			/** The vertical Y component of the location in meters. */
			y: s.float(),

			/** The depth/altitude component of the location in meters. */
			z: s.float().default(0),

			/** The date at which the location applies. */
			date: s.timestamp()
		},
		{
			garden: s.rel('gardens', 'gardenId'),
			workspace: s.rel('workspaces', 'workspaceId'),
			locationHistory: s.rel('locationHistories', 'locationHistoryId')
		}
	),

	locationHistories: s.table(
		{
			/** Garden the entity is located within - required for access control. */
			gardenId: s.uuid(),

			/**
			 * Denormalized set of workspace IDs that are represented by the
			 * locations, so a workspace's planting areas can be found without
			 * reading every location. The locations themselves reach the history
			 * through the `locations` relation and order themselves by `date`.
			 */
			workspaceIds: s.array(s.uuid()).default([])
		},
		{
			garden: s.rel('gardens', 'gardenId'),
			locations: s.reverse('locations', 'locationHistory')
		}
	),

	plantingAreas: s.table(
		{
			/** Garden the entity is located within - required for access control. */
			gardenId: s.uuid(),

			/** Name. */
			name: s.string(),

			/** The geometry of the planting area. */
			geometryId: s.uuid(),

			/** The location history of the planting area. */
			locationHistoryId: s.uuid(),

			/** The depth of the planting area in meters. Used to calculate volume. */
			depth: s.float().default(0),

			/** Optional description. */
			description: s.string().default('')
		},
		{
			garden: s.rel('gardens', 'gardenId'),
			geometry: s.rel('geometries', 'geometryId'),
			locationHistory: s.rel('locationHistories', 'locationHistoryId')
		}
	),

	workspaces: s.table(
		{
			/** Garden the entity is located within. */
			gardenId: s.uuid(),

			/** Name of the workspace. */
			name: s.string(),

			/** URL-friendly shorthand of the name. */
			slug: s.string(),

			/** Optional description. */
			description: s.string().default('')
		},
		{
			garden: s.rel('gardens', 'gardenId'),
			locations: s.reverse('locations', 'workspace')
		}
	)
};
