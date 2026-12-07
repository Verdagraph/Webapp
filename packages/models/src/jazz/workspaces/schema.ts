import { schema as s } from 'jazz-tools';

/**
 * Specifies a type of geometry.
 * Each geometry type is associated with a different record type
 * describing its features.
 * RECTANGLE: a closed shape specified by width and height.
 * POLYGON: a closed shape specified by a number of sides and their length.
 * ELLIPSE: a closed shape specified by a major and minor radius.
 * LINES: a closed or open shape specified by a set of joined line segments.`
 */
export const GeometryTypeEnumOptions = [
	'RECTANGLE',
	'POLYGON',
	'ELLIPSE',
	'LINES'
] as const;

export const workspaceSchema = {
	coordinates: s.table(
		{
			/** Garden the entity is located within - required for access control. */
			gardenId: s.uuid(),

			/** The horizontal X component of the coordinate in meters. */
			x: s.float(),

			/** The vertical Y component of the coordinate in meters. */
			y: s.float(),

			/** The depth/altitude component of the coordinate in meters. */
			z: s.float().default(0)
		},
		{
			garden: s.rel('gardens', 'gardenId')
		}
	),

	geometries: s.table(
		{
			/** Garden the entity is located within - required for access control. */
			gardenId: s.uuid(),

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
			 * The coordinates describing an open or closed shape of line segments,
			 * in segment order. The array's own order carries the shape, so no
			 * separate ordering column is needed.
			 */
			linesCoordinateIds: s.array(s.uuid()).default([]),

			/** If true the lines form a closed shape. */
			linesClosed: s.boolean().default(true)
		},
		{
			garden: s.rel('gardens', 'gardenId')
		}
	),

	geometryHistories: s.table(
		{
			/** Garden the entity is located within - required for access control. */
			gardenId: s.uuid(),

			/** A set of geometries which describe a history of geometric change. */
			geometryIds: s.array(s.uuid()).default([])
		},
		{
			garden: s.rel('gardens', 'gardenId')
		}
	),

	locations: s.table(
		{
			/** Garden the entity is located within - required for access control. */
			gardenId: s.uuid(),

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
			workspace: s.rel('workspaces', 'workspaceId')
		}
	),

	locationHistories: s.table(
		{
			/** Garden the entity is located within - required for access control. */
			gardenId: s.uuid(),

			/** A set of locations which describe a history of locational change. */
			locationIds: s.array(s.uuid()).default([]),

			/** Denormalized set of workspace IDs that are represented by the locations. */
			workspaceIds: s.array(s.uuid()).default([])
		},
		{
			garden: s.rel('gardens', 'gardenId')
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

export type GeometryType = (typeof GeometryTypeEnumOptions)[number];
