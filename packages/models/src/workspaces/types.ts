import type {
	Coordinate as GeneratedCoordinate,
	Geometry as GeneratedGeometry,
	GeometryHistory as GeneratedGeometryHistory,
	Location as GeneratedLocation,
	LocationHistory as GeneratedLocationHistory,
	PlantingArea as GeneratedPlantingArea,
	Workspace as GeneratedWorkspace
} from '../jazz.generated.js';

/**
 * Specifies a type of geometry.
 * Each geometry type is associated with a different record type
 * describing its features.
 * RECTANGLE: a closed shape specified by width and height.
 * POLYGON: a closed shape specified by a number of sides and their length.
 * ELLIPSE: a closed shape specified by a major and minor radius.
 * LINES: a closed or open shape specified by a set of joined line segments.`
 *
 * Backs an enum column, so the order is stored: a new variant appends to the
 * end, and adding one needs a migration.
 */
export const GeometryTypeEnumOptions = [
	'RECTANGLE',
	'POLYGON',
	'ELLIPSE',
	'LINES'
] as const;

export type GeometryType = (typeof GeometryTypeEnumOptions)[number];

/**
 * The typed views consumers use. Jazz does not populate a relation on read,
 * so the related fields here are filled in by whichever context loads them.
 */
export type Coordinate = GeneratedCoordinate;
export type Position = Pick<Coordinate, 'x' | 'y'>;
export type Geometry = GeneratedGeometry & { linesCoordinates: Coordinate[] };
export type GeometryHistory = GeneratedGeometryHistory & {
	geometries: Geometry[];
};
export type Location = GeneratedLocation;
export type LocationHistory = GeneratedLocationHistory & {
	locations: Location[];
};
export type PlantingArea = GeneratedPlantingArea & {
	geometry: Geometry | null | undefined;
	locationHistory: LocationHistory | null | undefined;
};
export type Workspace = GeneratedWorkspace;
