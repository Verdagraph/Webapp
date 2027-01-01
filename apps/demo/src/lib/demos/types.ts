import type { Component } from 'svelte';

import { type SeedRows } from '$lib/seeds';

export type Demo = {
	id: string;
	title: string;
	description?: string;
	component: Component;
	/** Built per visitor, under the id of their own device account. */
	seed: (profileId: string) => SeedRows;
};
