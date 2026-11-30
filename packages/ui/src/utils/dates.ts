import { fromDate, getLocalTimeZone } from '@internationalized/date';
import type { DateValue } from '@internationalized/date';

import type { DateRange } from '@vdg-webapp/models';

/**
 * Converts a range of native dates, as the models use, to the date values the calendar and
 * timeline components work with, in the local time zone.
 * @param range The range to convert.
 * @returns The start and end of the range as date values.
 */
export function dateRangeToDateValues(range: DateRange): {
	startDate: DateValue;
	endDate: DateValue;
} {
	return {
		startDate: fromDate(range.start, getLocalTimeZone()),
		endDate: fromDate(range.end, getLocalTimeZone())
	};
}
