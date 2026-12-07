import { AppError } from '../../errors.js';
import { slugify } from '../../utils/index.js';
import {
	type GeometryCreateCommand,
	type GeometryHistoryUpdateCommand,
	type GeometryUpdateCommand,
	type LocationCreateCommand,
	type LocationHistoryUpdateCommand,
	type LocationUpdateCommand,
	type PlantingAreaCreateCommand,
	type PlantingAreaUpdateCommand,
	type WorkspaceCreateCommand,
	type WorkspaceUpdateCommand
} from '../../workspaces/commands.js';
import { historySelectDay } from '../../workspaces/utils.js';
import { type AppBinding, type ControllerContext } from '../controller.js';
import {
	type Geometry,
	type GeometryHistory,
	type Location,
	type LocationHistory,
	type Workspace
} from '../jazz.generated.js';

/**
 * The scope a transaction callback receives. Distinct from the db itself: its
 * `insert` returns the row directly where the db's returns a write handle, and
 * its writes settle with the transaction rather than individually.
 */
type TransactionScope = Parameters<
	Parameters<ControllerContext['db']['transaction']>[0]
>[0];

/**
 * Inserts a geometry, along with the coordinates a LINES geometry needs.
 * @param gardenId The garden the geometry belongs to.
 * @param data The geometry create command.
 * @param app The table bindings.
 * @param writer The db or transaction to write through.
 * @returns The geometry after insertion.
 */
export async function geometryCreate(
	gardenId: string,
	data: GeometryCreateCommand,
	app: AppBinding,
	writer: TransactionScope
): Promise<Geometry> {
	const linesCoordinateIds: string[] = [];
	if (data.linesCoordinates && data.type === 'LINES') {
		for (const point of data.linesCoordinates) {
			const coordinate = await writer.insert(app.coordinates, {
				gardenId,
				x: point.x,
				y: point.y
			});
			linesCoordinateIds.push(coordinate.id);
		}
	}

	return await writer.insert(app.geometries, {
		gardenId,
		name: data.name,
		type: data.type,
		date: data.date,
		scaleFactor: data.scaleFactor,
		rotation: data.rotation,
		rectangleLength: data.rectangleLength,
		rectangleWidth: data.rectangleWidth,
		polygonNumSides: data.polygonNumSides,
		polygonRadius: data.polygonRadius,
		ellipseLength: data.ellipseLength,
		ellipseWidth: data.ellipseWidth,
		linesCoordinateIds,
		linesClosed: data.linesClosed
	});
}

/**
 * Inserts a location history seeded with one location.
 * @param data The location create command.
 * @param app The table bindings.
 * @param writer The db or transaction to write through.
 * @returns The location history after insertion.
 */
export async function locationHistoryCreate(
	data: LocationCreateCommand,
	app: AppBinding,
	writer: TransactionScope
): Promise<LocationHistory> {
	const location = await writer.insert(app.locations, {
		gardenId: data.gardenId,
		workspaceId: data.workspaceId,
		x: data.coordinate.x,
		y: data.coordinate.y,
		date: data.date
	});
	return await writer.insert(app.locationHistories, {
		gardenId: data.gardenId,
		locationIds: [location.id],
		workspaceIds: [data.workspaceId]
	});
}

export class WorkspaceController {
	constructor(private ctx: ControllerContext) {}

	/**
	 * Resolves a geometry history's geometries in date order. The ids are held
	 * in an array column rather than a relation, so they are fetched by id
	 * rather than included.
	 */
	#geometriesOf = async (history: GeometryHistory): Promise<Geometry[]> => {
		if (history.geometryIds.length === 0) return [];
		return await this.ctx.db.all(
			this.ctx.app.geometries
				.where({ id: { in: [...history.geometryIds] } })
				.orderBy('date')
		);
	};

	/** The same for a location history's locations. */
	#locationsOf = async (history: LocationHistory): Promise<Location[]> => {
		if (history.locationIds.length === 0) return [];
		return await this.ctx.db.all(
			this.ctx.app.locations
				.where({ id: { in: [...history.locationIds] } })
				.orderBy('date')
		);
	};

	/**
	 * Applies a partial geometry update, where every value including those of
	 * the nested attribute objects is optional.
	 * @param id The ID of the geometry to update.
	 * @param data The attributes to update.
	 */
	geometryUpdate = async (id: string, data: GeometryUpdateCommand): Promise<void> => {
		const geometry = await this.ctx.db.one(this.ctx.app.geometries.where({ id }));
		if (!geometry) {
			throw new AppError('Geometry does not exist.', {
				nonFormErrors: ['Failed to update object geometry.']
			});
		}

		if (data.delete) {
			await this.ctx.db.delete(this.ctx.app.geometries, id).wait({ tier: 'global' });
			return;
		}

		await this.ctx.db.transaction(async (transaction) => {
			/**
			 * A LINES geometry's points are separate rows, and the new list may be
			 * shorter or longer than the old. Existing rows are updated in place,
			 * surplus ones deleted and missing ones added, so coordinate rows are
			 * reused rather than churned on every edit.
			 */
			let coordinateIds = [...geometry.linesCoordinateIds];
			if (data.linesCoordinates) {
				const newCount = data.linesCoordinates.length;

				const reusedCount = Math.min(coordinateIds.length, newCount);
				for (let index = 0; index < reusedCount; index++) {
					transaction.update(this.ctx.app.coordinates, coordinateIds[index], {
						x: data.linesCoordinates[index].x,
						y: data.linesCoordinates[index].y
					});
				}

				if (coordinateIds.length > newCount) {
					for (const surplusId of coordinateIds.slice(newCount)) {
						transaction.delete(this.ctx.app.coordinates, surplusId);
					}
					coordinateIds = coordinateIds.slice(0, newCount);
				}

				for (const point of data.linesCoordinates.slice(coordinateIds.length)) {
					const coordinate = await transaction.insert(this.ctx.app.coordinates, {
						gardenId: geometry.gardenId,
						x: point.x,
						y: point.y
					});
					coordinateIds.push(coordinate.id);
				}
			}

			transaction.update(this.ctx.app.geometries, geometry.id, {
				...(data.name !== undefined ? { name: data.name } : {}),
				...(data.type !== undefined ? { type: data.type } : {}),
				...(data.date !== undefined ? { date: data.date } : {}),
				...(data.scaleFactor !== undefined ? { scaleFactor: data.scaleFactor } : {}),
				...(data.rotation !== undefined ? { rotation: data.rotation } : {}),
				...(data.rectangleLength !== undefined
					? { rectangleLength: data.rectangleLength }
					: {}),
				...(data.rectangleWidth !== undefined
					? { rectangleWidth: data.rectangleWidth }
					: {}),
				...(data.polygonNumSides !== undefined
					? { polygonNumSides: data.polygonNumSides }
					: {}),
				...(data.polygonRadius !== undefined
					? { polygonRadius: data.polygonRadius }
					: {}),
				...(data.ellipseLength !== undefined
					? { ellipseLength: data.ellipseLength }
					: {}),
				...(data.ellipseWidth !== undefined ? { ellipseWidth: data.ellipseWidth } : {}),
				...(data.linesCoordinates !== undefined
					? { linesCoordinateIds: coordinateIds }
					: {}),
				...(data.linesClosed !== undefined ? { linesClosed: data.linesClosed } : {})
			});
		});
	};

	/** Appends a copy of the latest geometry at a later date. */
	geometryHistoryExtend = async (id: string, date: Date): Promise<void> => {
		const geometryHistory = await this.ctx.db.one(
			this.ctx.app.geometryHistories.where({ id })
		);
		if (!geometryHistory) {
			throw new AppError('Geometry history does not exist.', {
				nonFormErrors: ['Failed to update object geometry.']
			});
		}

		const geometries = await this.#geometriesOf(geometryHistory);
		const latestGeometry = geometries[geometries.length - 1];
		if (!latestGeometry) {
			throw new AppError('Geometry history is empty.', {
				nonFormErrors: ['Failed to update object geometry.']
			});
		}

		const linesCoordinates = await this.ctx.db.all(
			this.ctx.app.coordinates.where({
				id: { in: [...latestGeometry.linesCoordinateIds] }
			})
		);
		const nextGeometry: GeometryCreateCommand = {
			...latestGeometry,
			linesCoordinates,
			date
		};

		await this.ctx.db.transaction(async (transaction) => {
			const geometry = await geometryCreate(
				geometryHistory.gardenId,
				nextGeometry,
				this.ctx.app,
				transaction
			);
			transaction.update(this.ctx.app.geometryHistories, geometryHistory.id, {
				geometryIds: [...geometryHistory.geometryIds, geometry.id]
			});
		});
	};

	/**
	 * Updates a geometry history with a new geometry. A geometry already present
	 * on the same day as the given date is updated; otherwise one is created.
	 * @param data The history update command.
	 */
	geometryHistoryUpdate = async (data: GeometryHistoryUpdateCommand): Promise<void> => {
		const geometryHistory = await this.ctx.db.one(
			this.ctx.app.geometryHistories.where({ id: data.id })
		);
		if (!geometryHistory) {
			throw new AppError('Geometry history does not exist.', {
				nonFormErrors: ['Failed to update object geometry.']
			});
		}

		const existingGeometry = historySelectDay(
			await this.#geometriesOf(geometryHistory),
			data.date
		);
		if (existingGeometry) {
			await this.geometryUpdate(existingGeometry.id, data.geometry);
			return;
		}

		await this.ctx.db.transaction(async (transaction) => {
			const geometry = await geometryCreate(
				geometryHistory.gardenId,
				data.geometry,
				this.ctx.app,
				transaction
			);
			transaction.update(this.ctx.app.geometryHistories, geometryHistory.id, {
				geometryIds: [...geometryHistory.geometryIds, geometry.id]
			});
		});
	};

	/**
	 * Updates or deletes a single location.
	 * @param id The ID of the location.
	 * @param data The location update command.
	 */
	locationUpdate = async (id: string, data: LocationUpdateCommand): Promise<void> => {
		const location = await this.ctx.db.one(this.ctx.app.locations.where({ id }));
		if (!location) {
			throw new AppError('Location does not exist.', {
				nonFormErrors: ['Failed to update object location.']
			});
		}

		if (data.delete) {
			await this.ctx.db.delete(this.ctx.app.locations, id).wait({ tier: 'global' });
			return;
		}

		await this.ctx.db
			.update(this.ctx.app.locations, id, {
				...(data.coordinate !== undefined
					? { x: data.coordinate.x, y: data.coordinate.y }
					: {}),
				...(data.date !== undefined ? { date: data.date } : {}),
				...(data.workspaceId !== undefined ? { workspaceId: data.workspaceId } : {})
			})
			.wait({ tier: 'global' });
	};

	/**
	 * Updates a location history with a new position. A location already present
	 * on the same day as the given date is moved; otherwise one is created.
	 * @param data The history update command.
	 */
	locationHistoryUpdate = async (data: LocationHistoryUpdateCommand): Promise<void> => {
		const locationHistory = await this.ctx.db.one(
			this.ctx.app.locationHistories.where({ id: data.id })
		);
		if (!locationHistory) {
			throw new AppError('Location history does not exist.', {
				nonFormErrors: ['Failed to update object location.']
			});
		}

		const existingLocation = historySelectDay(
			await this.#locationsOf(locationHistory),
			data.date
		);
		if (existingLocation) {
			await this.ctx.db
				.update(this.ctx.app.locations, existingLocation.id, {
					x: data.coordinate.x,
					y: data.coordinate.y
				})
				.wait({ tier: 'global' });
			return;
		}

		await this.ctx.db.transaction(async (transaction) => {
			const location = await transaction.insert(this.ctx.app.locations, {
				gardenId: locationHistory.gardenId,
				workspaceId: data.workspaceId,
				x: data.coordinate.x,
				y: data.coordinate.y,
				date: data.date
			});
			transaction.update(this.ctx.app.locationHistories, locationHistory.id, {
				locationIds: [...locationHistory.locationIds, location.id],
				workspaceIds: locationHistory.workspaceIds.includes(data.workspaceId)
					? [...locationHistory.workspaceIds]
					: [...locationHistory.workspaceIds, data.workspaceId]
			});
		});
	};

	/** Appends a location at a later date, holding the nearest known position. */
	locationHistoryExtend = async (id: string, data: { date: Date }): Promise<void> => {
		const locationHistory = await this.ctx.db.one(
			this.ctx.app.locationHistories.where({ id })
		);
		if (!locationHistory) {
			throw new AppError('Location history does not exist.', {
				nonFormErrors: ['Failed to update object location.']
			});
		}

		const locations = await this.#locationsOf(locationHistory);
		const nearestLocation =
			historySelectDay(locations, data.date) ?? locations[locations.length - 1];
		if (!nearestLocation) {
			throw new AppError('Location history is empty.', {
				nonFormErrors: ['Failed to update object location.']
			});
		}

		await this.ctx.db.transaction(async (transaction) => {
			const location = await transaction.insert(this.ctx.app.locations, {
				gardenId: locationHistory.gardenId,
				workspaceId: nearestLocation.workspaceId,
				x: nearestLocation.x,
				y: nearestLocation.y,
				date: data.date
			});
			transaction.update(this.ctx.app.locationHistories, id, {
				locationIds: [...locationHistory.locationIds, location.id]
			});
		});
	};

	/** Creates a new workspace in a garden. */
	create = async (data: WorkspaceCreateCommand): Promise<Workspace> => {
		const { garden } = await this.ctx.requireRoleForGardenId(
			data.gardenId,
			'WorkspaceCreate'
		);

		const slug = slugify(data.name);
		const existingWorkspace = await this.ctx.db.one(
			this.ctx.app.workspaces.where({ gardenId: garden.id, slug })
		);
		if (existingWorkspace) {
			throw new AppError('Workspace slug already exists.', {
				fieldErrors: { name: ['This workspace name already exists in this garden.'] }
			});
		}

		const workspace = this.ctx.db.insert(this.ctx.app.workspaces, {
			gardenId: garden.id,
			name: data.name,
			slug,
			description: data.description
		});
		await workspace.wait({ tier: 'global' });
		return workspace.value;
	};

	/** Updates a workspace in a garden. */
	update = async (
		gardenId: string,
		id: string,
		data: WorkspaceUpdateCommand
	): Promise<void> => {
		const { garden } = await this.ctx.requireRoleForGardenId(
			gardenId,
			'WorkspaceUpdate'
		);

		let newSlug: string | undefined;
		if (data.name) {
			newSlug = slugify(data.name);
			/**
			 * Scoped by garden, not by the workspace's own id: the slug only has to
			 * be unique among its siblings.
			 */
			const existingWorkspace = await this.ctx.db.one(
				this.ctx.app.workspaces.where({ gardenId: garden.id, slug: newSlug })
			);
			if (existingWorkspace && existingWorkspace.id !== id) {
				throw new AppError('Workspace slug already exists.', {
					fieldErrors: { name: ['This workspace name already exists in this garden.'] }
				});
			}
		}

		await this.ctx.db
			.update(this.ctx.app.workspaces, id, {
				...(data.name && newSlug ? { name: data.name, slug: newSlug } : {}),
				...(data.description !== undefined ? { description: data.description } : {})
			})
			.wait({ tier: 'global' });
	};

	/** Creates a new planting area in a workspace. */
	plantingAreaCreate = async (data: PlantingAreaCreateCommand): Promise<void> => {
		const { garden } = await this.ctx.requireRoleForGardenId(
			data.gardenId,
			'PlantingAreaCreate'
		);

		const workspace = await this.ctx.db.one(
			this.ctx.app.workspaces.where({ id: data.workspaceId })
		);
		if (workspace == null) {
			throw new AppError(`Failed to retrieve workspace ${data.workspaceId}`, {
				nonFormErrors: ['Failed to retrieve workspace.']
			});
		}

		await this.ctx.db.transaction(async (transaction) => {
			const geometry = await geometryCreate(
				garden.id,
				data.geometry,
				this.ctx.app,
				transaction
			);
			const locationHistory = await locationHistoryCreate(
				data.location,
				this.ctx.app,
				transaction
			);

			await transaction.insert(this.ctx.app.plantingAreas, {
				gardenId: garden.id,
				name: data.name,
				description: data.description || '',
				geometryId: geometry.id,
				locationHistoryId: locationHistory.id,
				depth: data.depth
			});
		});
	};

	plantingAreaUpdate = async (
		id: string,
		data: PlantingAreaUpdateCommand
	): Promise<void> => {
		const plantingArea = await this.ctx.db.one(
			this.ctx.app.plantingAreas.where({ id })
		);
		if (plantingArea == null) {
			throw new AppError(`Failed to retrieve planting area ${id}`, {
				nonFormErrors: ['Failed to retrieve planting area.']
			});
		}

		await this.ctx.db
			.update(this.ctx.app.plantingAreas, id, {
				...(data.name !== undefined ? { name: data.name } : {}),
				...(data.description !== undefined ? { description: data.description } : {}),
				...(data.depth !== undefined ? { depth: data.depth } : {})
			})
			.wait({ tier: 'global' });
	};
}
