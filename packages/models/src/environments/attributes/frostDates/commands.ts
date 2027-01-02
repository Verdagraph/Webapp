import { z } from 'zod';

/**
 * A day of the year without a year, which is what a frost date is: the
 * environment's expected frost recurs annually, and a planting window places
 * it into whichever year it is being generated for.
 *
 * Deliberately not a `Date`. A `Date` is an instant, so it carries a year that
 * means nothing here and a timezone that actively harms: local midnight
 * written in one zone and read in another lands on the previous day, and
 * gardens are collaborative. Plain numbers also survive the JSON column these
 * are stored in, which a `Date` does not - it reads back as a string.
 */
const monthDaySchema = z
	.object({
		/** 1-12, not the 0-based month a `Date` uses. */
		month: z.number().int().min(1).max(12),
		day: z.number().int().min(1).max(31)
	})
	/** February 29 is allowed, so the day is checked against a leap year. */
	.refine(
		({ month, day }) =>
			new Date(Date.UTC(2024, month - 1, day)).getUTCMonth() === month - 1,
		{ message: 'The day does not exist in that month.' }
	);

export type MonthDay = z.infer<typeof monthDaySchema>;

/** Field specifications. */
const lastFrostDateSchema = monthDaySchema.describe(
	'The day of the year within the environment when the last frost of the year is expected to occur.'
);
const firstFrostDateSchema = monthDaySchema.describe(
	'The day of the year within the environment when the first frost of the year is expected to occur.'
);
export const fields = { lastFrostDateSchema, firstFrostDateSchema };

/** Update command. */
export const FrostDatesUpdateCommandSchema = z
	.object({
		lastFrostDate: lastFrostDateSchema.optional(),
		firstFrostDate: firstFrostDateSchema.optional()
	})
	.describe(
		'Defines when the first and last frost are expected to occur within a year.'
	);
export type FrostDatesUpdateCommand = z.infer<typeof FrostDatesUpdateCommandSchema>;
