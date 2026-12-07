import { AppError } from '../../errors.js';
import {
	type DraftBucketCreateCommand,
	type LifespanUpdateCommand,
	type PlantUpdateCommand,
	type PlantsCreateCommand
} from '../../plants/commands.js';
import { historyGetRange } from '../../workspaces/utils.js';
import { type ControllerContext } from '../controller.js';
import { type DraftBucket } from '../jazz.generated.js';
import { geometryCreate } from '../workspaces/controller.js';

export class PlantController {
	constructor(private ctx: ControllerContext) {}

	async #createSingle(data: PlantsCreateCommand): Promise<void> {
		const { garden } = await this.ctx.requireRoleForGardenId(
			data.gardenId,
			'PlantsCreate'
		);

		await this.ctx.db.transaction(async (transaction) => {
			for (const plantData of data.plants) {
				/** Persist the expected geometry history. */
				const geometryIds: string[] = [];
				for (const geometryData of plantData.geometryHistory.geometries) {
					const geometry = await geometryCreate(
						garden.id,
						geometryData,
						this.ctx.app,
						transaction
					);
					geometryIds.push(geometry.id);
				}
				const geometryHistory = await transaction.insert(
					this.ctx.app.geometryHistories,
					{ gardenId: garden.id, geometryIds }
				);

				/** Persist the expected location history. */
				const locationIds: string[] = [];
				const workspaceIds: string[] = [];
				for (const locationData of plantData.locationHistory.locations) {
					const location = await transaction.insert(this.ctx.app.locations, {
						gardenId: garden.id,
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
				const locationHistory = await transaction.insert(
					this.ctx.app.locationHistories,
					{ gardenId: garden.id, locationIds, workspaceIds }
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
			for (const plant of draftPlants) {
				transaction.delete(this.ctx.app.plants, plant.id);
			}
			transaction.delete(this.ctx.app.draftBuckets, id);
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

		await this.ctx.db
			.update(this.ctx.app.plants, id, {
				...(data.cultivarName !== undefined ? { cultivarName: data.cultivarName } : {}),
				...(data.quantity !== undefined ? { quantity: data.quantity } : {})
			})
			.wait({ tier: 'global' });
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

		await this.ctx.db
			.update(this.ctx.app.lifespans, id, {
				...(data.origin !== undefined ? { origin: data.origin } : {})
			})
			.wait({ tier: 'global' });
	};
}
