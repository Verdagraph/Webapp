import {
	type AppBinding,
	type ControllerContext,
	type RowPatch,
	type TransactionScope
} from '../controller.js';
import { AppError } from '../errors.js';
import { type ObservationUpdateCommand } from '../observations/commands.js';

/**
 * Detaches deleted entities from the observations recorded against them.
 *
 * An observation names its subjects in `entityIds`, an array column rather
 * than a relation, so it is found per id. One that names only entities being
 * deleted goes with them; one that also names something being kept loses the
 * deleted ids instead, since the record still applies to what remains.
 * @param entityIds The entities being deleted.
 * @param app The table bindings.
 * @param transaction The transaction to write within.
 */
export async function observationsDetachEntities(
	entityIds: string[],
	app: AppBinding,
	transaction: TransactionScope
): Promise<void> {
	const deletedEntityIds = new Set(entityIds);
	for (const entityId of deletedEntityIds) {
		const observations = await transaction.all(
			app.observations.where({ entityIds: { contains: entityId } })
		);
		for (const observation of observations) {
			const remainingEntityIds = observation.entityIds.filter(
				(namedId) => !deletedEntityIds.has(namedId)
			);
			if (remainingEntityIds.length === 0) {
				transaction.delete(app.observations, observation.id);
			} else {
				transaction.update(app.observations, observation.id, {
					entityIds: remainingEntityIds
				});
			}
		}
	}
}

export class ObservationController {
	constructor(private ctx: ControllerContext) {}

	/**
	 * Updates an observation's entities, date or payload.
	 * @param data The fields to change.
	 */
	update = async (data: ObservationUpdateCommand): Promise<void> => {
		const observation = await this.ctx.db.one(
			this.ctx.app.observations.where({ id: data.id })
		);
		if (!observation) {
			throw new AppError('Observation does not exist.', {
				nonFormErrors: ['Failed to update observation.']
			});
		}

		await this.ctx.requireRoleForGardenId(observation.gardenId, 'ObservationUpdate');

		/**
		 * Only the keys present are written: an absent key means no change. The
		 * command carries `entityIds` as a set, which the column stores ordered.
		 */
		const patch: RowPatch<AppBinding['observations']> = {};
		if (data.entityIds !== undefined) patch.entityIds = [...data.entityIds];
		if (data.date !== undefined) patch.date = data.date;
		if (data.data !== undefined) patch.data = data.data;

		await this.ctx.db
			.update(this.ctx.app.observations, data.id, patch)
			.wait({ tier: 'global' });
	};

	/**
	 * Deletes an observation.
	 * @param id The observation to delete.
	 */
	delete = async (id: string): Promise<void> => {
		const observation = await this.ctx.db.one(this.ctx.app.observations.where({ id }));
		if (!observation) {
			throw new AppError('Observation does not exist.', {
				nonFormErrors: ['Failed to delete observation.']
			});
		}

		await this.ctx.requireRoleForGardenId(observation.gardenId, 'ObservationUpdate');

		await this.ctx.db.delete(this.ctx.app.observations, id).wait({ tier: 'global' });
	};
}
