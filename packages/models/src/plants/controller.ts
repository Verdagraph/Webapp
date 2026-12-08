import {
	type AppBinding,
	type ControllerContext,
	type RowPatch,
	type TransactionScope
} from '../controller.js';
import { AppError } from '../errors.js';
import { type DraftBucket, type Plant } from '../jazz.generated.js';
import {
	type DraftBucketCreateCommand,
	type LifespanUpdateCommand,
	type PlantUpdateCommand,
	type PlantsCreateCommand
} from '../plants/commands.js';
import {
	geometryHistoryCreate,
	locationHistoryCreate
} from '../workspaces/controller.js';
import { historyGetRange } from '../workspaces/utils.js';

export class PlantController {
	constructor(private ctx: ControllerContext) {}

	async #createSingle(data: PlantsCreateCommand): Promise<void> {
		const { garden } = await this.ctx.requireRoleForGardenId(
			data.gardenId,
			'PlantsCreate'
		);

		await this.ctx.db.transaction(async (transaction) => {
			for (const plantData of data.plants) {
				/** Persist the expected geometry and location histories. */
				const geometryHistory = await geometryHistoryCreate(
					garden.id,
					plantData.geometryHistory.geometries,
					this.ctx.app,
					transaction
				);
				const locationHistory = await locationHistoryCreate(
					garden.id,
					plantData.locationHistory.locations,
					this.ctx.app,
					transaction
				);

				/** Bound the plant's dates by every expected geometry, location, and observation supplied. */
				const dateRange = historyGetRange([
					...plantData.geometryHistory.geometries,
					...plantData.locationHistory.locations,
					...plantData.expectedObservations
				]);
				const beginDate = dateRange?.min.date ?? new Date();
				const endDate = dateRange?.max.date ?? new Date();

				/** Persist the expected lifespan and an empty recorded lifespan. */
				const expectedLifespan = await transaction.insert(this.ctx.app.lifespans, {
					gardenId: garden.id,
					origin: plantData.origin,
					geometryHistoryId: geometryHistory.id,
					locationHistoryId: locationHistory.id
				});
				const recordedLifespan = await transaction.insert(this.ctx.app.lifespans, {
					gardenId: garden.id,
					origin: plantData.origin
				});

				/** Persist the expected lifespan's milestone observations. */
				for (const observationData of plantData.expectedObservations) {
					await transaction.insert(this.ctx.app.observations, {
						gardenId: garden.id,
						type: observationData.type,
						entityIds: [expectedLifespan.id],
						date: observationData.date
					});
				}

				/** Persist the plant, staged into its draft bucket. */
				await transaction.insert(this.ctx.app.plants, {
					gardenId: garden.id,
					cultivarName: plantData.cultivarName,
					cultivarAttributes: plantData.cultivarOverride,
					expectedLifespanId: expectedLifespan.id,
					recordedLifespanId: recordedLifespan.id,
					beginDate,
					endDate,
					quantity: plantData.quantity,
					...(data.draftBucketId !== undefined
						? { draftBucketId: data.draftBucketId }
						: {})
				});
			}
		});
	}

	create = async (data: PlantsCreateCommand): Promise<void> => {
		switch (data.mode) {
			case 'SINGLE':
				return this.#createSingle(data);
			case 'GROUP':
				break;
			case 'PATTERN':
				break;
			case 'COMBINED':
				break;
			default:
				break;
		}
	};

	/** Creates a draft bucket to stage plants into. */
	draftBucketCreate = async (data: DraftBucketCreateCommand): Promise<DraftBucket> => {
		const { client, garden } = await this.ctx.requireRoleForGardenId(
			data.gardenId,
			'DraftBucketCreate'
		);

		const draftBucket = this.ctx.db.insert(this.ctx.app.draftBuckets, {
			gardenId: garden.id,
			name: data.name,
			creatorId: client.profile.id,
			committed: false
		});
		await draftBucket.wait({ tier: 'global' });
		return draftBucket.value;
	};

	/**
	 * Accepts a draft bucket's plan. Its plants are unchanged and keep referencing
	 * the bucket - this only flips `committed`.
	 */
	draftBucketCommit = async (id: string): Promise<void> => {
		const draftBucket = await this.ctx.db.one(this.ctx.app.draftBuckets.where({ id }));
		if (!draftBucket) {
			throw new AppError('Draft bucket does not exist.', {
				nonFormErrors: ['Failed to commit draft bucket.']
			});
		}

		await this.ctx.requireRoleForGardenId(draftBucket.gardenId, 'DraftBucketCommit');

		await this.ctx.db
			.update(this.ctx.app.draftBuckets, id, { committed: true })
			.wait({ tier: 'global' });
	};

	/** Discards a draft bucket's plan, deleting it along with every plant staged in it. */
	draftBucketDiscard = async (id: string): Promise<void> => {
		const draftBucket = await this.ctx.db.one(this.ctx.app.draftBuckets.where({ id }));
		if (!draftBucket) {
			throw new AppError('Draft bucket does not exist.', {
				nonFormErrors: ['Failed to discard draft bucket.']
			});
		}

		await this.ctx.requireRoleForGardenId(draftBucket.gardenId, 'DraftBucketDiscard');

		await this.ctx.db.transaction(async (transaction) => {
			const draftPlants = await transaction.all(
				this.ctx.app.plants.where({ draftBucketId: id })
			);
			await this.#deletePlantsWithin(transaction, draftPlants);
			transaction.delete(this.ctx.app.draftBuckets, id);
		});
	};

	/**
	 * Deletes plants along with everything only they owned: both lifespans, the
	 * geometry and location histories those name, the geometries, coordinates
	 * and locations within them, and the observations recorded against them.
	 *
	 * Nothing cascades on its own, so each level is read through its relation
	 * and deleted here. An observation can name several entities, so one that
	 * also names something being kept loses the deleted ids instead of being
	 * deleted.
	 * @param transaction The transaction to delete within.
	 * @param plants The plants to delete.
	 */
	async #deletePlantsWithin(
		transaction: TransactionScope,
		plants: Plant[]
	): Promise<void> {
		const lifespanIds = plants.flatMap((plant) => [
			plant.expectedLifespanId,
			plant.recordedLifespanId
		]);
		const lifespans = lifespanIds.length
			? await transaction.all(this.ctx.app.lifespans.where({ id: { in: lifespanIds } }))
			: [];

		const geometryHistoryIds = lifespans
			.map((lifespan) => lifespan.geometryHistoryId)
			.filter((historyId): historyId is string => historyId != null);
		const geometryHistories = geometryHistoryIds.length
			? await transaction.all(
					this.ctx.app.geometryHistories.where({ id: { in: geometryHistoryIds } })
				)
			: [];

		/**
		 * Found by the relation, not the history's id array: a child the array
		 * has lost is still a child, and leaving it behind would orphan it.
		 */
		const geometries = geometryHistoryIds.length
			? await transaction.all(
					this.ctx.app.geometries.where({
						geometryHistoryId: { in: geometryHistoryIds }
					})
				)
			: [];

		const geometryIds = geometries.map((geometry) => geometry.id);
		const coordinates = geometryIds.length
			? await transaction.all(
					this.ctx.app.coordinates.where({ geometryId: { in: geometryIds } })
				)
			: [];

		const locationHistoryIds = lifespans
			.map((lifespan) => lifespan.locationHistoryId)
			.filter((historyId): historyId is string => historyId != null);
		const locationHistories = locationHistoryIds.length
			? await transaction.all(
					this.ctx.app.locationHistories.where({ id: { in: locationHistoryIds } })
				)
			: [];

		const locations = locationHistoryIds.length
			? await transaction.all(
					this.ctx.app.locations.where({
						locationHistoryId: { in: locationHistoryIds }
					})
				)
			: [];

		/** Observations name their lifespan in `entityIds`, so they are found per id. */
		const deletedLifespanIds = new Set(lifespans.map((lifespan) => lifespan.id));
		for (const lifespanId of deletedLifespanIds) {
			const observations = await transaction.all(
				this.ctx.app.observations.where({ entityIds: { contains: lifespanId } })
			);
			for (const observation of observations) {
				const remainingEntityIds = observation.entityIds.filter(
					(entityId) => !deletedLifespanIds.has(entityId)
				);
				if (remainingEntityIds.length === 0) {
					transaction.delete(this.ctx.app.observations, observation.id);
				} else {
					transaction.update(this.ctx.app.observations, observation.id, {
						entityIds: remainingEntityIds
					});
				}
			}
		}

		/** A group outlives its plants, so it only loses the deleted ids. */
		const deletedPlantIds = new Set(plants.map((plant) => plant.id));
		for (const plantId of deletedPlantIds) {
			const groups = await transaction.all(
				this.ctx.app.plantGroups.where({ plantIds: { contains: plantId } })
			);
			for (const group of groups) {
				transaction.update(this.ctx.app.plantGroups, group.id, {
					plantIds: group.plantIds.filter((memberId) => !deletedPlantIds.has(memberId))
				});
			}
		}

		for (const plant of plants) {
			transaction.delete(this.ctx.app.plants, plant.id);
		}
		for (const lifespan of lifespans) {
			transaction.delete(this.ctx.app.lifespans, lifespan.id);
		}
		for (const history of geometryHistories) {
			transaction.delete(this.ctx.app.geometryHistories, history.id);
		}
		for (const geometry of geometries) {
			transaction.delete(this.ctx.app.geometries, geometry.id);
		}
		for (const coordinate of coordinates) {
			transaction.delete(this.ctx.app.coordinates, coordinate.id);
		}
		for (const history of locationHistories) {
			transaction.delete(this.ctx.app.locationHistories, history.id);
		}
		for (const location of locations) {
			transaction.delete(this.ctx.app.locations, location.id);
		}
	}

	/** Deletes a plant and everything only it owned. */
	delete = async (id: string): Promise<void> => {
		const plant = await this.ctx.db.one(this.ctx.app.plants.where({ id }));
		if (!plant) {
			throw new AppError('Plant does not exist.', {
				nonFormErrors: ['Failed to delete plant.']
			});
		}

		await this.ctx.requireRoleForGardenId(plant.gardenId, 'PlantDelete');

		await this.ctx.db.transaction(async (transaction) => {
			await this.#deletePlantsWithin(transaction, [plant]);
		});
	};

	/** Updates a plant. */
	update = async (id: string, data: PlantUpdateCommand): Promise<void> => {
		const plant = await this.ctx.db.one(this.ctx.app.plants.where({ id }));
		if (!plant) {
			throw new AppError('Plant does not exist.', {
				nonFormErrors: ['Failed to update plant.']
			});
		}

		await this.ctx.requireRoleForGardenId(plant.gardenId, 'PlantUpdate');

		const patch: RowPatch<AppBinding['plants']> = {};
		if (data.cultivarName !== undefined) patch.cultivarName = data.cultivarName;
		if (data.quantity !== undefined) patch.quantity = data.quantity;

		await this.ctx.db.update(this.ctx.app.plants, id, patch).wait({ tier: 'global' });
	};

	/** Updates a lifespan. */
	lifespanUpdate = async (id: string, data: LifespanUpdateCommand): Promise<void> => {
		const lifespan = await this.ctx.db.one(this.ctx.app.lifespans.where({ id }));
		if (!lifespan) {
			throw new AppError('Lifespan does not exist.', {
				nonFormErrors: ['Failed to update lifespan.']
			});
		}

		await this.ctx.requireRoleForGardenId(lifespan.gardenId, 'PlantUpdate');

		const patch: RowPatch<AppBinding['lifespans']> = {};
		if (data.origin !== undefined) patch.origin = data.origin;

		await this.ctx.db
			.update(this.ctx.app.lifespans, id, patch)
			.wait({ tier: 'global' });
	};
}
