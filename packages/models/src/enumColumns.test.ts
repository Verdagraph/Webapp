import { describe, expect, it } from 'vitest';

import { CultivarCreateCommandSchema } from './cultivars/commands.js';
import { plantsCreateCommandSinglePlantSchema } from './plants/commands.js';

/**
 * `observations.type` and `cultivars.category` are plain string columns, so a
 * new observation type or cultivar category needs no schema migration. The
 * database therefore accepts any string and the command schemas are the only
 * thing rejecting a value the domain does not know - which is what these pin.
 */
describe('the write guards on the loosened enum columns', () => {
	it('rejects an observation type the domain does not define', () => {
		const parsed = plantsCreateCommandSinglePlantSchema.safeParse({
			cultivarName: 'Lettuce',
			cultivarOverride: {},
			quantity: 1,
			expectedObservations: [{ type: 'plant-not-a-real-type', date: new Date() }]
		});
		expect(parsed.success).toBe(false);
	});

	it('accepts an observation type the domain does define', () => {
		const parsed = plantsCreateCommandSinglePlantSchema.safeParse({
			cultivarName: 'Lettuce',
			cultivarOverride: {},
			quantity: 1,
			expectedObservations: [{ type: 'plant-harvest', date: new Date() }]
		});
		expect(parsed.success).toBe(true);
	});

	it('rejects a cultivar category the domain does not define', () => {
		const parsed = CultivarCreateCommandSchema.safeParse({
			collectionId: 'collection',
			name: 'Rye',
			abbreviation: 'Ry',
			category: 'GRAIN'
		});
		expect(parsed.success).toBe(false);
	});

	it('accepts a cultivar category the domain does define', () => {
		const parsed = CultivarCreateCommandSchema.safeParse({
			collectionId: 'collection',
			name: 'Lettuce',
			abbreviation: 'Le',
			category: 'VEGETABLE'
		});
		expect(parsed.success).toBe(true);
	});
});
