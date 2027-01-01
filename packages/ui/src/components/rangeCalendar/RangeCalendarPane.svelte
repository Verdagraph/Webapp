<script lang="ts">
	import Icon from '@iconify/svelte';
	import { type DateValue } from '@internationalized/date';

	import iconIds from '$assets/icons';
	import { calculateDeltaDays } from '$components/timeline/utils';
	import { Popover } from '$core';
	import { ScrollArea } from '$core/scroll-area/index.js';
	import * as Tooltip from '$core/tooltip';
	import { cn } from '$utils';

	import { type AnyCalendarContext, type CalendarPaneContext } from './context.svelte';
	import type { CalendarItem } from './types';

	type Props = {
		context: AnyCalendarContext;
		pane: CalendarPaneContext;
	};
	let { context, pane }: Props = $props();

	/** 0-1 percentage that the section label takes of the section height. */
	const LABEL_SECTION_HEIGHT_PORTION = 0.4;

	/**
	 * Calculates the leftpoint of a section, in %.
	 * @param sectionIndex The index of the section from
	 */
	function calculateSectionLeft(sectionIndex: number): number {
		return (sectionIndex / (context.container.numSections + 1)) * 100;
	}

	function calculateItemleft(startDate: DateValue) {
		return (
			(calculateDeltaDays(startDate, context.timeline.beginSelection) /
				(context.container.numSections + 1)) *
			100
		);
	}

	function calculateItemWidth(endDate: DateValue, startDate: DateValue) {
		return (
			(Math.max(calculateDeltaDays(endDate, startDate) + 1, 0) /
				(context.container.numSections + 1)) *
			100
		);
	}

	function calculateInfoPointLeft(
		itemStartDate: DateValue,
		itemEndDate: DateValue,
		infoPointDate: DateValue
	) {
		return (
			(calculateDeltaDays(infoPointDate, itemStartDate) /
				(calculateDeltaDays(itemEndDate, itemStartDate) + 1)) *
			100
		);
	}

	/**
	 * While dragging, the content is moved with a transform and the timeline only follows when the
	 * drag pauses or ends. So that content is there to be moved into view, items and lines are drawn
	 * for this fraction of the visible range beyond each side of it.
	 */
	const OVERSCAN_RATIO = 0.4;
	const overscanDays = $derived(
		Math.ceil(context.container.numSections * OVERSCAN_RATIO)
	);

	/**
	 * Whether an item overlaps the drawn range. A row is always rendered at its full height so
	 * rows never move as the timeline is panned, but the contents of one outside the drawn range
	 * are not, which keeps the DOM small.
	 */
	function isItemVisible(startDate: DateValue, endDate: DateValue): boolean {
		return (
			calculateDeltaDays(endDate, context.timeline.beginSelection) >= -overscanDays &&
			calculateDeltaDays(startDate, context.timeline.endSelection) <= overscanDays
		);
	}

	/**
	 * The range an item is drawn at: the occurrence overlapping the visible range, otherwise the
	 * nearest one, so the row stays in place whatever is visible.
	 */
	function shownRange(item: CalendarItem): {
		startDate: DateValue;
		endDate: DateValue;
	} {
		if (!item.occurrences?.length) {
			return item;
		}
		const overlapping = item.occurrences.find((occurrence) =>
			isItemVisible(occurrence.startDate, occurrence.endDate)
		);
		if (overlapping) {
			return overlapping;
		}
		const distance = (occurrence: { startDate: DateValue }) =>
			Math.abs(
				calculateDeltaDays(occurrence.startDate, context.timeline.beginSelection)
			);
		return item.occurrences.reduce((nearest, occurrence) =>
			distance(occurrence) < distance(nearest) ? occurrence : nearest
		);
	}

	/**
	 * Which days get a background line. Zoomed far out, every day would be a node that is
	 * too narrow to see, so only month and week starts are drawn.
	 */
	const MAX_DAILY_LINES = 120;
	const backgroundLines = $derived.by(() => {
		const lines: { section: number; left: number; kind: 'month' | 'week' | 'day' }[] =
			[];
		const { year, month, day } = context.timeline.beginSelection;
		const everyDay = context.container.numSections <= MAX_DAILY_LINES;
		const sectionCount = context.container.numSections + 1;
		for (
			let section = -overscanDays;
			section <= context.container.numSections + overscanDays;
			section++
		) {
			/** Native dates are used here, as a date library call per day is slow over long ranges. */
			const date = new Date(year, month - 1, day + section);
			const kind =
				date.getDate() === 1 ? 'month' : date.getDay() === 0 ? 'week' : 'day';
			if (everyDay || kind !== 'day') {
				lines.push({ section, left: (section / sectionCount) * 100, kind });
			}
		}
		return lines;
	});

	let sectionWidthPx = $derived(
		context.container.width /
			(context.timeline.sliderValue[2] - context.timeline.sliderValue[0] + 1)
	);

	const focusSection = $derived(
		calculateDeltaDays(context.timeline.focus, context.timeline.beginSelection)
	);

	/**
	 * Dragging the pane's empty background pans the whole timeline selection
	 * (shared across every pane and the slider above, since they all read
	 * off the same context.timeline) - the calendar's equivalent of dragging
	 * the Layout canvas's background to pan it (Canvas.svelte). A pointerdown
	 * that lands on an item bar is left alone (no stopPropagation available
	 * to us there, since items are Melt Tree elements) so its own click-to-
	 * expand/tooltip/popup behavior still works.
	 */
	let isPanning = false;
	let lastPointerX = 0;

	/**
	 * Which info point's popover is open, at most one at a time - keyed by
	 * `${item.item.id}-${infoPointIndex}` since CalendarItemInfoPoint has no
	 * id of its own. Popover.Root defaults to managing its own open state
	 * independently per instance, which is what let every info point stay
	 * open regardless of others; controlling it off this single value is
	 * what makes opening one close whatever else was open.
	 */
	let openInfoPointKey: string | null = $state(null);

	function handlePointerDown(event: PointerEvent) {
		if ((event.target as HTMLElement).closest('li')) {
			return;
		}
		(event.currentTarget as Element).setPointerCapture(event.pointerId);
		isPanning = true;
		lastPointerX = event.clientX;
		document.body.style.cursor = 'grabbing';
	}

	/** How long a drag must pause before the timeline catches up to the content. */
	const PAN_IDLE_COMMIT_MS = 120;
	let panIdleTimeoutId: ReturnType<typeof setTimeout> | null = null;

	/**
	 * Turns the distance the content has been dragged into whole days of the timeline selection
	 * (matching its day granularity) and takes those days off the offset in the same update, so
	 * nothing visibly moves. The sub-day remainder stays as the offset.
	 */
	function commitPan() {
		if (panIdleTimeoutId !== null) {
			clearTimeout(panIdleTimeoutId);
			panIdleTimeoutId = null;
		}
		const days = Math.round(context.container.panOffset / sectionWidthPx);
		if (days === 0) {
			return;
		}
		context.timeline.translate({ days: -days });
		context.container.panOffset -= days * sectionWidthPx;
	}

	function handlePointerMove(event: PointerEvent) {
		if (!isPanning) {
			return;
		}
		/**
		 * Dragging only moves the content with a transform, which costs one style change per pane
		 * however many rows there are. The timeline (and so the slider, canvas and tree) follows when
		 * the drag pauses, or when the content has moved most of the way to the edge of what is drawn.
		 */
		context.container.panOffset += event.clientX - lastPointerX;
		lastPointerX = event.clientX;
		if (Math.abs(context.container.panOffset) >= overscanDays * sectionWidthPx * 0.8) {
			commitPan();
		}
		if (panIdleTimeoutId !== null) {
			clearTimeout(panIdleTimeoutId);
		}
		panIdleTimeoutId = setTimeout(commitPan, PAN_IDLE_COMMIT_MS);
	}

	function handlePointerUp(event: PointerEvent) {
		if (!isPanning) {
			return;
		}
		(event.currentTarget as Element).releasePointerCapture(event.pointerId);
		isPanning = false;
		commitPan();
		context.container.panOffset = 0;
		document.body.style.cursor = 'default';
	}
</script>

<!-- Snippet for rendering a calendar item. Allows arbitrary nesting. -->
{#snippet calendarItems(items: (typeof pane.tree)['children'], depth: number = 0)}
	{#each items as item (item.id)}
		{@const shown = shownRange(item.item)}
		{@const itemVisible = isItemVisible(shown.startDate, shown.endDate)}
		{@const itemLeft = calculateItemleft(shown.startDate)}
		{@const itemWidth = calculateItemWidth(shown.endDate, shown.startDate)}
		{@const roundedStart = shown.startDate < context.timeline.beginSelection}

		<!-- Item element. -->
		<li {...item.attrs}>
			<!-- Item row. -->
			<div
				style:left="{itemLeft}%"
				style:height="{item.item.labelOnly
					? context.container.sectionHeight * LABEL_SECTION_HEIGHT_PORTION
					: context.container.sectionHeight}px"
				style:width="{itemWidth}%"
				style:background-color={item.item.fillColor}
				style:border-color={item.item.borderColor}
				class={cn(
					'relative flex flex-col rounded-sm border-2',
					item.expanded
						? item.item.itemStyleExpanded || ''
						: item.item.itemStyleCollapsed || '',
					item.expanded
						? `mb-${item.item.bottomMarginChild !== undefined ? item.item.bottomMarginChild : item.item.bottomMargin}`
						: `mb-${item.item.bottomMargin}`,
					roundedStart ? 'rounded-l-none' : ''
				)}
			>
				{#if itemVisible}
					<!-- Top row - label-->
					<div
						class="flex w-full items-center {item.item.labelOnly
							? 'h-[100%]'
							: `h-[${LABEL_SECTION_HEIGHT_PORTION * 100}%]`}"
					>
						<span class="text-neutral-12 sticky left-0 flex items-center text-xs">
							<!-- Label. -->
							<span class="text-neutral-12 ml-2 rounded-md px-2 py-0.5">
								{item.item.label}
							</span>

							<!-- Tree item expansion indicatator-->
							{#if item.children?.length}
								<Icon
									icon={iconIds.chevronRight}
									width="1.25rem"
									class={cn('text-neutral-9 mx-1', item.expanded ? 'rotate-90' : '')}
								/>
							{:else if item.item.description}
								<span class="bg-neutral-10 mx-2 h-[3px] w-[3px] rounded-lg"></span>
							{/if}

							<!-- Description. -->
							<span class="text-neutral-11 mr-2 truncate">
								{item.item.description || ''}
							</span>
						</span>
					</div>

					{#if item.item.labelOnly == false}
						<!-- Seperator. -->
						<div
							style:background-color={item.item.borderColor}
							class="h-[1px] w-full opacity-60"
						></div>

						<!-- Info popups. -->
						<div class="relative flex h-full w-full">
							{#each item.item.infoPoints || [] as infoPoint, infoPointIndex}
								{@const infoPointLeft = calculateInfoPointLeft(
									item.item.startDate,
									item.item.endDate,
									infoPoint.date
								)}
								{@const infoPointKey = `${item.item.id}-${infoPointIndex}`}

								<div
									style:left="{infoPointLeft}%"
									style:width="{sectionWidthPx}px"
									class="absolute flex h-full items-center"
								>
									{#snippet infoPointIcon(icon?: string)}
										{#if icon}
											<Icon
												color={item.item.borderColor}
												width="1.4rem"
												{icon}
												class="mx-auto"
											/>
										{:else}
											<div
												style:background-color={item.item.itemColor}
												style:border-color={item.item.borderColor}
												class="mx-auto h-5 w-5 rounded-lg border"
											></div>
										{/if}
									{/snippet}

									<Tooltip.Root>
										<Tooltip.Trigger class="w-full">
											{#if infoPoint.popup}
												<Popover.Root
													open={openInfoPointKey === infoPointKey}
													controlledOpen={true}
													onOpenChange={(open) => {
														openInfoPointKey = open ? infoPointKey : null;
													}}
												>
													<Popover.Trigger class="w-full">
														{@render infoPointIcon(infoPoint.icon)}
													</Popover.Trigger>
													<Popover.Content>
														<infoPoint.popup {...infoPoint.popupProps} />
													</Popover.Content>
												</Popover.Root>
											{:else}
												{@render infoPointIcon(infoPoint.icon)}
											{/if}
										</Tooltip.Trigger>
										<Tooltip.Content>{infoPoint.label}</Tooltip.Content>
									</Tooltip.Root>
								</div>
							{/each}
						</div>
					{/if}
				{/if}
			</div>

			{#if item.children?.length}
				<ul
					{...pane.tree.group}
					class={item.expanded ? 'opacity-100' : 'pointer-events-none h-0 opacity-0'}
				>
					{@render calendarItems(item.children, depth + 1)}
				</ul>
			{/if}
		</li>
	{/each}
{/snippet}

<ScrollArea class="h-full w-full">
	<div
		bind:clientHeight={pane.height}
		class="relative h-full w-full cursor-grab select-none overflow-hidden"
		style:touch-action="none"
		onpointerdown={handlePointerDown}
		onpointermove={handlePointerMove}
		onpointerup={handlePointerUp}
	>
		<div
			class="relative h-full w-full will-change-transform"
			style:transform="translate3d({context.container.panOffset}px, 0, 0)"
		>
			<!-- Focus day highlight. -->
			<div
				style:left="{calculateSectionLeft(focusSection)}%"
				style:width="{calculateSectionLeft(focusSection + 1) -
					calculateSectionLeft(focusSection)}%"
				class="bg-neutral-9 absolute h-full opacity-10"
			></div>

			{#each backgroundLines as line (line.section)}
				<div
					style:left="{line.left}%"
					style="translate: -50%"
					class="{line.section === focusSection || line.section === focusSection + 1
						? 'bg-neutral-9 opacity-30'
						: line.kind === 'month'
							? 'bg-neutral-7'
							: line.kind === 'week'
								? 'bg-neutral-5'
								: 'bg-neutral-3'} absolute h-full w-[2px]"
				></div>
			{/each}

			<ul {...pane.tree.root} class="pt-2">
				{@render calendarItems(pane.tree.children)}
			</ul>
		</div>
	</div>
	<!-- p -->
</ScrollArea>
