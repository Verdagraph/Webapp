import { describe, expect, it } from 'vitest';

import { FrostDatesUpdateCommandSchema } from './commands.js';

/**
 * These are stored in a JSON column whose typed view is a cast rather than a
 * parse, so a shape JSON cannot carry round-trips into something other than
 * its declared type without anything failing. That is what a `Date` here did:
 * it read back an ISO string and only surfaced as `getMonth is not a function`
 * at the far end of the planner.
 */
describe('frost dates', () => {
	it('survives a JSON round trip unchanged', () => {
		const stored = {
			lastFrostDate: { month: 4, day: 15 },
			firstFrostDate: { month: 11, day: 1 }
		};
		const revived = JSON.parse(JSON.stringify(stored));
		expect(revived).toEqual(stored);
		expect(FrostDatesUpdateCommandSchema.parse(revived)).toEqual(stored);
	});

	it('rejects a Date, which a JSON column cannot carry', () => {
		expect(
			FrostDatesUpdateCommandSchema.safeParse({ lastFrostDate: new Date(2026, 3, 15) })
				.success
		).toBe(false);
	});

	it('allows February 29 but rejects a day its month does not have', () => {
		expect(
			FrostDatesUpdateCommandSchema.safeParse({ lastFrostDate: { month: 2, day: 29 } })
				.success
		).toBe(true);
		expect(
			FrostDatesUpdateCommandSchema.safeParse({ lastFrostDate: { month: 2, day: 30 } })
				.success
		).toBe(false);
	});
});
