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

			/**
			 * The ids of the coordinates describing an open or closed shape of line
			 * segments, in segment order. The points themselves come from the
			 * `linesCoordinates` relation; this array exists only to order them,
			 * since a relation has no order and nothing else on a coordinate
			 * records its place in the path. Maintained alongside the relation.
			 */
			linesCoordinateIds: s.array(s.uuid()).default([]),

			/** If true the lines form a closed shape. */
			linesClosed: s.boolean().default(true)
		},
		{
			garden: s.rel('gardens', 'gardenId'),
			geometryHistory: s.rel('geometryHistories', 'geometryHistoryId'),
			linesCoordinates: s.reverse('coordinates', 'geometry')
		}
	),

	geometryHistories: s.table(
		{
			/** Garden the entity is located within - required for access control. */
			gardenId: s.uuid(),

			/**
			 * The ids of the geometries describing a history of geometric change.
			 * The geometries themselves come from the `geometries` relation, which
			 * is ordered by their `date`; this array is the membership list the
			 * writers maintain alongside it.
			 */
			geometryIds: s.array(s.uuid()).default([])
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
			 * The ids of the locations describing a history of locational change.
			 * The locations themselves come from the `locations` relation, which is
			 * ordered by their `date`; this array is the membership list the
			 * writers maintain alongside it.
			 */
			locationIds: s.array(s.uuid()).default([]),

			/** Denormalized set of workspace IDs that are represented by the locations. */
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
