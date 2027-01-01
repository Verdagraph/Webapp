<script lang="ts">
	import UnitAwareInput from '$components/units/UnitAwareInput.svelte';
	import { getAppContext } from '$state';

	import DefaultStaticValue from './DefaultStaticValue.svelte';
	import { type EditableAttributeProps } from './types';

	let { value, editing, onChange }: EditableAttributeProps<number> = $props();

	const ctx = getAppContext();
</script>

{#if editing}
	<UnitAwareInput
		oninput={(newData) => {
			onChange(newData);
		}}
		{value}
		quantityType="distance"
		initialUnitSystem={ctx.settings.units['distance']}
	/>
{:else}
	<DefaultStaticValue {value} />
{/if}
