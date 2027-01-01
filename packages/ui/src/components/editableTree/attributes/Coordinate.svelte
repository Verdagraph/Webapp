<script lang="ts">
	import { type Position } from '@vdg-webapp/models';

	import { CoordinateInput, CoordinateSpan } from '$components/units';
	import { getAppContext } from '$state';

	import { type EditableAttributeProps } from './types';

	let { value, editing, onChange }: EditableAttributeProps<Position> = $props();

	const ctx = getAppContext();
</script>

{#if editing}
	<CoordinateInput
		x={value.x}
		y={value.y}
		initialUnitSystem={ctx.settings.units['distance']}
		onValueChange={(value) => {
			onChange(value);
		}}
	/>
{:else}
	<CoordinateSpan
		x={value.x}
		y={value.y}
		initialUnitSystem={ctx.settings.units['distance']}
	/>
{/if}
