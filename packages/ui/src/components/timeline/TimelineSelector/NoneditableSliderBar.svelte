<script lang="ts">
	import { cn } from '$utils';

	import { type TimelineSelection } from '../timelineSelection.svelte';
	import { type MonthNumber, getMonthString } from '../utils';
	import {
		baseTickClass,
		baseTickDayLabelClass,
		baseTickLineClass,
		tickLabelThreshold,
		tickLineWidth
	} from './common';

	type Props = {
		selection: TimelineSelection;
		width: number;
	};
	let { selection, width }: Props = $props();

	/**
	 * Ideally, we would position the tick day label between the two
	 * ticks using flex. But, the tick divs aren't the width between ticks
	 * but just a point width.
	 * So, translate the tick labels so they are in between ticks.
	 * Calculate the width of a tick, divide in half, add the tick width,
	 * and add approximately half the day label's width.
	 */
	let tickWidth = $derived(
		width / (selection.sliderValue[2] - selection.sliderValue[0])
	);
	let tickLabelTranslate = $derived(tickWidth / 2 + tickLineWidth - 7);

	/**
	 * What each visible tick is and where it goes. This is recalculated for every visible day on
	 * each pan step, so it uses plain Date arithmetic rather than allocating a date library object
	 * per day.
	 */
	let ticks = $derived.by(() => {
		const { year, month, day } = selection.sliderValueToDateValue(0);
		const first = selection.sliderValue[0];
		const count = selection.sliderValue[2] - first + 1;
		const result: {
			index: number;
			left: number;
			kind: 'year' | 'month' | 'week' | 'day';
			year: number;
			month: number;
			dayOfMonth: number;
		}[] = [];
		for (let offset = 0; offset < count; offset++) {
			const index = first + offset;
			if (index < 0 || index >= selection.maxSliderValue) {
				continue;
			}
			const date = new Date(year, month - 1, day + index);
			const dayOfMonth = date.getDate();
			const tickMonth = date.getMonth() + 1;
			const kind =
				dayOfMonth === 1 && tickMonth === 1
					? 'year'
					: dayOfMonth === 1
						? 'month'
						: date.getDay() === 0
							? 'week'
							: 'day';
			result.push({
				index,
				left: (offset / count) * 100,
				kind,
				year: date.getFullYear(),
				month: tickMonth,
				dayOfMonth
			});
		}
		return result;
	});
</script>

<div class="relative flex h-8 w-full touch-none select-none">
	{#each ticks as tick (tick.index)}
		<div
			class={baseTickClass}
			style="position: absolute; left: {tick.left}%; translate: -50%"
		>
			{#if tick.kind === 'year'}
				<span class="text-neutral-11 absolute -translate-y-[14px] text-sm">
					{tick.year}
				</span>
			{:else if tick.kind === 'month'}
				<span class="text-neutral-11 absolute -translate-y-[14px] text-xs">
					{getMonthString(tick.month as MonthNumber)}
				</span>
			{/if}
			{#if tickWidth >= tickLabelThreshold}
				<span
					class={cn(
						baseTickDayLabelClass,
						tick.kind === 'week' ? 'text-neutral-11' : ''
					)}
					style="transform: translateX({tickLabelTranslate}px)"
				>
					{tick.dayOfMonth.toString().padStart(2, '0')}
				</span>
			{/if}
			<span
				class={cn(
					baseTickLineClass,
					tick.kind === 'year' || tick.kind === 'month' ? 'h-[14px]' : ''
				)}
			></span>
		</div>
	{/each}
</div>
