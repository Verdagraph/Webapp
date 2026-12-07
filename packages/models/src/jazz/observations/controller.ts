import { AppError } from '../../errors.js';
import { type ObservationUpdateCommand } from '../../observations/commands.js';
import { type ControllerContext } from '../controller.js';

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
		await this.ctx.db
			.update(this.ctx.app.observations, data.id, {
				...(data.entityIds !== undefined ? { entityIds: [...data.entityIds] } : {}),
				...(data.date !== undefined ? { date: data.date } : {}),
				...(data.data !== undefined ? { data: data.data } : {})
			})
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
