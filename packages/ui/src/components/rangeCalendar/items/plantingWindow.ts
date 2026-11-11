import { fromDate, getLocalTimeZone } from '@internationalized/date';

import {
	type CultivarPlantingWindow,
	type DateRange,
	type PlantingWindow,
	SowingMethodLabels,
	getBoundingDateRange
} from '@vdg-webapp/models';

import { themeMode } from '$state/themeMode.svelte';
import { getColor, getCultivarColors } from '$utils';

import type { CalendarItem } from '../types';

/** Names a window by how the plant is started and which season it is for. */
export function plantingWindowLabel(window: PlantingWindow): string {
	const season = window.frost === 'lastFrost' ? 'spring' : 'fall';
	return `${SowingMethodLabels[window.method]} (${season})`;
}

function toDateValues(range: DateRange) {
	return {
		startDate: fromDate(range.start, getLocalTimeZone()),
		endDate: fromDate(range.end, getLocalTimeZone())
	};
}

/**
 * Builds the calendar items for a cultivar's planting windows within one environment.
 * The cultivar row spans all of its windows, with one child bar per window.
 */
function cultivarPlantingWindowCalendarItem(
	plantingWindow: CultivarPlantingWindow
): CalendarItem | null {
	const totalRange = getBoundingDateRange(
		plantingWindow.windows.map((window) => window.range)
	);
	if (!totalRange) {
		return null;
	}

	const { cultivar, environment } = plantingWindow;
	const {
		fill: fillColor,
		border: borderColor,
		text: itemColor
	} = getCultivarColors(cultivar, themeMode.current);
	const rowId = `${environment.id}|${cultivar.id}`;

	/** One row per kind of window, with each year's occurrence as an occurrence of that row. */
	const windowsByKind = Map.groupBy(
		plantingWindow.windows,
		(window) => `${window.method}|${window.frost}`
	);
	const windowItems: CalendarItem[] = [...windowsByKind.entries()].map(
		([kind, kindWindows]) => {
			const occurrences = kindWindows.map((window) => toDateValues(window.range));
			return {
				id: `${rowId}|${kind}`,
				label: plantingWindowLabel(kindWindows[0]),
				labelOnly: false,
				description: `${Math.round(kindWindows[0].suitability * 100)}% suitable`,
				...occurrences[0],
				occurrences,
				fillColor,
				borderColor,
				itemColor,
				bottomMargin: 4,
				/** Joins the parent row above it: square top corners and no doubled border. */
				itemStyleCollapsed: 'rounded-t-none border-t-0',
				itemStyleExpanded: 'rounded-t-none border-t-0'
			};
		}
	);

	return {
		id: rowId,
		label: cultivar.name || cultivar.abbreviation,
		labelOnly: true,
		description: '',
		...toDateValues(totalRange),
		fillColor,
		borderColor,
		itemColor,
		bottomMargin: 4,
		bottomMarginChild: 0,
		itemStyleExpanded: 'rounded-b-none',
		children: windowItems
	};
}

/**
 * Builds the planting window rows: Environment > Cultivar > Window.
 * @param plantingWindows Planting windows for every environment and cultivar combination.
 */
export function plantingWindowCalendarItems(
	plantingWindows: CultivarPlantingWindow[]
): CalendarItem[] {
	const windowsByEnvironment = Map.groupBy(
		plantingWindows,
		(plantingWindow) => plantingWindow.environment.id
	);

	return [...windowsByEnvironment.values()]
		.map((environmentWindows) => {
			const cultivarItems = environmentWindows
				.map(cultivarPlantingWindowCalendarItem)
				.filter((item) => item !== null);
			const totalRange = getBoundingDateRange(
				environmentWindows.flatMap((plantingWindow) =>
					plantingWindow.windows.map((window) => window.range)
				)
			);
			if (!totalRange) {
				return null;
			}
			const environment = environmentWindows[0].environment;
			return {
				id: environment.id,
				label: environment.name,
				labelOnly: true,
				description: '',
				...toDateValues(totalRange),
				fillColor: getColor('grass', 6, themeMode.current),
				borderColor: getColor('grass', 11, themeMode.current),
				itemColor: getColor('grass', 8, themeMode.current),
				bottomMargin: 4,
				bottomMarginChild: 0,
				itemStyleExpanded: 'rounded-b-none',
				children: cultivarItems
			} satisfies CalendarItem;
		})
		.filter((item) => item !== null);
}
