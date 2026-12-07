import {
	type AppBinding,
	type ControllerContext,
	type RowPatch,
	type TransactionScope
} from '../controller.js';
import { AppError } from '../errors.js';
import {
	type Geometry,
	type GeometryHistory,
	type Location,
	type LocationHistory,
	type Workspace
} from '../jazz.generated.js';
import { slugify } from '../utils/index.js';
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
} from '../workspaces/commands.js';
import { historySelectDay, orderByIds } from '../workspaces/utils.js';

/**
 * Inserts a geometry, along with the coordinates a LINES geometry needs.
 * @param gardenId The garden the geometry belongs to.
 * @param data The geometry create command.
 * @param app The table bindings.
 * @param transaction The transaction to write in.
 * @returns The geometry after insertion.
 */
export async function geometryCreate(
	gardenId: string,
	data: GeometryCreateCommand,
	app: AppBinding,
	transaction: TransactionScope,
	geometryHistoryId?: string
): Promise<Geometry> {
	/**
	 * The geometry is inserted before its points, because each point carries the
	 * geometry's id: that is what makes `linesCoordinates` resolvable by
	 * `include`. The order array can only be written once the ids exist, so it
	 * follows as an update.
	 */
	const geometry = await transaction.insert(app.geometries, {
		gardenId,
		geometryHistoryId,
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
		linesClosed: data.linesClosed
	});

	if (!data.linesCoordinates || data.type !== 'LINES') {
		return geometry;
	}

	const linesCoordinateIds: string[] = [];
	for (const point of data.linesCoordinates) {
		const coordinate = await transaction.insert(app.coordinates, {
			gardenId,
			geometryId: geometry.id,
			x: point.x,
			y: point.y
		});
		linesCoordinateIds.push(coordinate.id);
	}
	transaction.update(app.geometries, geometry.id, { linesCoordinateIds });

	return { ...geometry, linesCoordinateIds };
}

/**
 * Inserts a geometry history, along with the geometries it holds.
 * @param gardenId The garden the history belongs to.
 * @param geometries The geometries to seed it with, in the order given.
 * @param app The table bindings.
 * @param transaction The transaction to write in.
 * @returns The geometry history after insertion.
 */
export async function geometryHistoryCreate(
	gardenId: string,
	geometries: GeometryCreateCommand[],
	app: AppBinding,
	transaction: TransactionScope
): Promise<GeometryHistory> {
	/** Inserted first, so each geometry can carry the history's id. */
	const history = await transaction.insert(app.geometryHistories, { gardenId });

	const geometryIds: string[] = [];
	for (const geometryData of geometries) {
		const geometry = await geometryCreate(
			gardenId,
			geometryData,
			app,
			transaction,
			history.id
		);
		geometryIds.push(geometry.id);
	}
	transaction.update(app.geometryHistories, history.id, { geometryIds });

	return { ...history, geometryIds };
}

/**
 * Inserts a location history, along with the locations it holds. The garden is
 * the caller's authorized one rather than each command's, which is only what a
 * client asked for.
 * @param gardenId The garden the history belongs to.
 * @param locations The locations to seed it with, in the order given.
 * @param app The table bindings.
 * @param transaction The transaction to write in.
 * @returns The location history after insertion.
 */
export async function locationHistoryCreate(
	gardenId: string,
	locations: LocationCreateCommand[],
	app: AppBinding,
	transaction: TransactionScope
): Promise<LocationHistory> {
	/** Inserted first, so each location can carry the history's id. */
	const history = await transaction.insert(app.locationHistories, { gardenId });

	const locationIds: string[] = [];
	/** The workspaces the history passes through, each listed once. */
	const workspaceIds: string[] = [];
	for (const locationData of locations) {
		const location = await transaction.insert(app.locations, {
			gardenId,
			locationHistoryId: history.id,
			workspaceId: locationData.workspaceId,
			x: locationData.coordinate.x,
			y: locationData.coordinate.y,
			date: locationData.date
		});
		locationIds.push(location.id);
		if (!workspaceIds.includes(locationData.workspaceId)) {
			workspaceIds.push(locationData.workspaceId);
		}
	}
	transaction.update(app.locationHistories, history.id, { locationIds, workspaceIds });

	return { ...history, locationIds, workspaceIds };
}

export class WorkspaceController {
	constructor(private ctx: ControllerContext) {}

	/**
	 * Resolves a geometry history's geometries in date order, by the relation
	 * rather than the id array: a geometry the array has lost still belongs to
	 * the history, and reading it back is how that would be noticed.
	 */
	#geometriesOf = async (history: GeometryHistory): Promise<Geometry[]> => {
		return await this.ctx.db.all(
			this.ctx.app.geometries.where({ geometryHistoryId: history.id }).orderBy('date')
		);
	};

	/** The same for a location history's locations. */
	#locationsOf = async (history: LocationHistory): Promise<Location[]> => {
		return await this.ctx.db.all(
			this.ctx.app.locations.where({ locationHistoryId: history.id }).orderBy('date')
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
						geometryId: geometry.id,
						x: point.x,
						y: point.y
					});
					coordinateIds.push(coordinate.id);
				}
			}

			const patch: RowPatch<AppBinding['geometries']> = {};
			if (data.name !== undefined) patch.name = data.name;
			if (data.type !== undefined) patch.type = data.type;
			if (data.date !== undefined) patch.date = data.date;
			if (data.scaleFactor !== undefined) patch.scaleFactor = data.scaleFactor;
			if (data.rotation !== undefined) patch.rotation = data.rotation;
			if (data.rectangleLength !== undefined)
				patch.rectangleLength = data.rectangleLength;
			if (data.rectangleWidth !== undefined) patch.rectangleWidth = data.rectangleWidth;
			if (data.polygonNumSides !== undefined)
				patch.polygonNumSides = data.polygonNumSides;
			if (data.polygonRadius !== undefined) patch.polygonRadius = data.polygonRadius;
			if (data.ellipseLength !== undefined) patch.ellipseLength = data.ellipseLength;
			if (data.ellipseWidth !== undefined) patch.ellipseWidth = data.ellipseWidth;
			if (data.linesCoordinates !== undefined) patch.linesCoordinateIds = coordinateIds;
			if (data.linesClosed !== undefined) patch.linesClosed = data.linesClosed;

			transaction.update(this.ctx.app.geometries, geometry.id, patch);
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

		/** Ordered by the geometry's array, which is what records the path. */
		const latestCoordinates = await this.ctx.db.all(
			this.ctx.app.coordinates.where({ geometryId: latestGeometry.id })
		);
		const linesCoordinates = orderByIds(
			latestCoordinates,
			latestGeometry.linesCoordinateIds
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
				transaction,
				geometryHistory.id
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
				transaction,
				geometryHistory.id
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

		const patch: RowPatch<AppBinding['locations']> = {};
		if (data.coordinate !== undefined) {
			patch.x = data.coordinate.x;
			patch.y = data.coordinate.y;
		}
		if (data.date !== undefined) patch.date = data.date;
		if (data.workspaceId !== undefined) patch.workspaceId = data.workspaceId;

		await this.ctx.db
			.update(this.ctx.app.locations, id, patch)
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
				locationHistoryId: locationHistory.id,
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
				locationHistoryId: locationHistory.id,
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

		const patch: RowPatch<AppBinding['workspaces']> = {};
		if (data.name && newSlug) {
			patch.name = data.name;
			patch.slug = newSlug;
		}
		if (data.description !== undefined) patch.description = data.description;

		await this.ctx.db
			.update(this.ctx.app.workspaces, id, patch)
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
				garden.id,
				[data.location],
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

		const patch: RowPatch<AppBinding['plantingAreas']> = {};
		if (data.name !== undefined) patch.name = data.name;
		if (data.description !== undefined) patch.description = data.description;
		if (data.depth !== undefined) patch.depth = data.depth;

		await this.ctx.db
			.update(this.ctx.app.plantingAreas, id, patch)
			.wait({ tier: 'global' });
	};
}
