import type { Cultivar, CultivarCategory } from '@vdg-webapp/models';
import type { Color } from '@vdg-webapp/tailwind-config/colors';

import { getColor } from './colors';

/** Colors a cultivar is drawn with. */
export type CultivarColors = {
	fill: string;
	border: string;
	text: string;
};

/** Hue for a cultivar with no color set, by what kind of plant it is. */
const categoryHues: Record<CultivarCategory, Color> = {
	VEGETABLE: 'grass',
	HERB: 'teal',
	FLOWER: 'pink',
	FRUIT: 'orange',
	COVER_CROP: 'olive',
	OTHER: 'gray'
};

function parseHex(hex: string): [number, number, number] | null {
	const match = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
	if (!match) {
		return null;
	}
	const digits =
		match[1].length === 3
			? [...match[1]].map((digit) => digit + digit).join('')
			: match[1];
	return [0, 2, 4].map((offset) => parseInt(digits.slice(offset, offset + 2), 16)) as [
		number,
		number,
		number
	];
}

function toHex(channels: number[]): string {
	return (
		'#' +
		channels
			.map((channel) => Math.round(channel).toString(16).padStart(2, '0'))
			.join('')
	);
}

/** Mixes a color toward black (negative amount) or white (positive amount). */
function shade(channels: number[], amount: number): number[] {
	const target = amount < 0 ? 0 : 255;
	return channels.map((channel) => channel + (target - channel) * Math.abs(amount));
}

/**
 * The colors to draw a cultivar with in the current theme. The fill set on the cultivar is its
 * base hue: it is softened toward white on a light theme and deepened toward black on a dark one,
 * so large areas stay calm in both. A missing outline and text color are derived from the base
 * the same way, with the outline kept distinct from the fill and the text kept legible on it.
 * An outline or text color set on the cultivar is used as is in both themes. A cultivar with no
 * fill gets a hue for its category.
 * @param cultivar The cultivar, with inherited attributes resolved.
 * @param mode The current theme.
 */
export function getCultivarColors(
	cultivar: Pick<Cultivar, 'category' | 'attributes'> | null | undefined,
	mode: 'light' | 'dark' | undefined
): CultivarColors {
	const displayColor = cultivar?.attributes.displayColor;
	const baseChannels = displayColor?.fill ? parseHex(displayColor.fill) : null;

	if (baseChannels) {
		const isDark = mode === 'dark';
		return {
			fill: toHex(shade(baseChannels, isDark ? -0.5 : 0.45)),
			border: displayColor?.outline || toHex(shade(baseChannels, isDark ? 0.2 : -0.2)),
			text: displayColor?.text || toHex(shade(baseChannels, isDark ? 0.8 : -0.7))
		};
	}

	/** The stored category is a plain string, so a value outside the enum falls back to gray. */
	const hue = categoryHues[cultivar?.category as CultivarCategory] ?? 'gray';
	return {
		fill: getColor(hue, isDarkMode(mode) ? 4 : 6, mode),
		border: getColor(hue, 11, mode),
		text: getColor(hue, 12, mode)
	};
}

function isDarkMode(mode: 'light' | 'dark' | undefined): boolean {
	return mode === 'dark';
}
