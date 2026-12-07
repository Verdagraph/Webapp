import { QuerySubscription } from 'jazz-tools/svelte';

import {
	type ControllerContext,
	type Coordinate,
	type Geometry,
	type GeometryHistory,
	type Location,
	type LocationHistory
} from '@vdg-webapp/models';

/**
 * Geometry and location histories hold their members in array columns
 * (`geometryIds`, `linesCoordinateIds`, `locationIds`) rather than relations,
 * so Jazz cannot `include()` them: each level has to be fetched by id as its
 * own query. These builders own that fan-out and hand back the typed views in
 * `@vdg-webapp/models`, which declare the members every consumer expects.
 *
 * Each level reads the level above it inside a query getter, so Jazz re-runs it
 * when those ids change. One subscription per level covers every row the caller
 * passes, rather than one per history.
 */

/** A history row as stored, before its members are resolved onto it. */
type StoredGeometryHistory = Omit<GeometryHistory, 'geometries'>;
type StoredLocationHistory = Omit<LocationHistory, 'locations'>;

/**
 * Resolves geometries by id, each with its line coordinates.
 * @param controller The controller the table bindings come from.
 * @param getGeometryIds Returns the geometries to resolve. Read reactively.
 * @returns A lookup from geometry id to the assembled geometry.
 */
export function createGeometryAssembly(
	controller: ControllerContext,
	getGeometryIds: () => readonly string[]
) {
	const geometriesQuery = new QuerySubscription(() => {
		const geometryIds = [...new Set(getGeometryIds())];
		return geometryIds.length
			? controller.app.geometries.where({ id: { in: geometryIds } }).orderBy('date')
			: undefined;
	});
	const coordinatesQuery = new QuerySubscription(() => {
		const coordinateIds = [
			...new Set(
				(geometriesQuery.current ?? []).flatMap((geometry) => [
					...geometry.linesCoordinateIds
				])
			)
		];
		return coordinateIds.length
			? controller.app.coordinates.where({ id: { in: coordinateIds } })
			: undefined;
	});

	const geometriesById = $derived.by(() => {
		const coordinatesById = new Map<string, Coordinate>(
			(coordinatesQuery.current ?? []).map((coordinate) => [coordinate.id, coordinate])
		);
		return new Map<string, Geometry>(
			(geometriesQuery.current ?? []).map((geometry) => [
				geometry.id,
				{
					...geometry,
					/**
					 * Kept in the order the geometry names them: the points of a LINES
					 * shape are a path, not a set.
					 */
					linesCoordinates: geometry.linesCoordinateIds
						.map((coordinateId) => coordinatesById.get(coordinateId))
						.filter((coordinate): coordinate is Coordinate => coordinate !== undefined)
				}
			])
		);
	});

	return {
		get byId() {
			return geometriesById;
		},
		/** The assembled geometry for an id, or null while its rows are still loading. */
		get(geometryId: string | null | undefined): Geometry | null {
			return geometryId ? (geometriesById.get(geometryId) ?? null) : null;
		}
	};
}

/**
 * Resolves geometry histories, each with its geometries in date order.
 * @param controller The controller the table bindings come from.
 * @param getHistories Returns the histories to resolve. Read reactively.
 * @returns A lookup from history id to the assembled history.
 */
export function createGeometryHistoryAssembly(
	controller: ControllerContext,
	getHistories: () => readonly StoredGeometryHistory[]
) {
	const geometries = createGeometryAssembly(controller, () =>
		getHistories().flatMap((history) => [...history.geometryIds])
	);

	const historiesById = $derived.by(
		() =>
			new Map<string, GeometryHistory>(
				getHistories().map((history) => [
					history.id,
					{
						...history,
						geometries: history.geometryIds
							.map((geometryId) => geometries.byId.get(geometryId))
							.filter((geometry): geometry is Geometry => geometry !== undefined)
					}
				])
			)
	);

	return {
		/** The assembled history for an id, or null while its rows are still loading. */
		get(historyId: string | null | undefined): GeometryHistory | null {
			return historyId ? (historiesById.get(historyId) ?? null) : null;
		}
	};
}

/**
 * Resolves location histories, each with its locations in date order.
 * @param controller The controller the table bindings come from.
 * @param getHistories Returns the histories to resolve. Read reactively.
 * @returns A lookup from history id to the assembled history.
 */
export function createLocationHistoryAssembly(
	controller: ControllerContext,
	getHistories: () => readonly StoredLocationHistory[]
) {
	const locationsQuery = new QuerySubscription(() => {
		const locationIds = [
			...new Set(getHistories().flatMap((history) => [...history.locationIds]))
		];
		return locationIds.length
			? controller.app.locations.where({ id: { in: locationIds } }).orderBy('date')
			: undefined;
	});

	const historiesById = $derived.by(() => {
		const locationsById = new Map<string, Location>(
			(locationsQuery.current ?? []).map((location) => [location.id, location])
		);
		return new Map<string, LocationHistory>(
			getHistories().map((history) => [
				history.id,
				{
					...history,
					locations: history.locationIds
						.map((locationId) => locationsById.get(locationId))
						.filter((location): location is Location => location !== undefined)
				}
			])
		);
	});

	return {
		/** The assembled history for an id, or null while its rows are still loading. */
		get(historyId: string | null | undefined): LocationHistory | null {
			return historyId ? (historiesById.get(historyId) ?? null) : null;
		}
	};
}
