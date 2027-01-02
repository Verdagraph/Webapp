import { describe, expect, it } from 'vitest';

import { mergeAttributes } from './attributes.js';

/**
 * The merge behind cultivar inheritance. A child's value replaces its parent's,
 * unset values inherit, and nesting continues only through plain objects.
 */
describe('mergeAttributes', () => {
	it('lets a child value replace its parent', () => {
		expect(mergeAttributes({ a: 1, b: 2 }, { b: 3 })).toEqual({ a: 1, b: 3 });
	});

	it('inherits values the child leaves unset', () => {
		expect(mergeAttributes({ a: 1, b: 2 }, { a: undefined, b: null })).toEqual({
			a: 1,
			b: 2
		});
	});

	it('merges nested objects rather than replacing them wholesale', () => {
		const merged = mergeAttributes(
			{ sowing: { depth: 1, spacing: 2 } },
			{ sowing: { spacing: 5 } }
		);
		expect(merged).toEqual({ sowing: { depth: 1, spacing: 5 } });
	});

	it('replaces a list rather than concatenating it', () => {
		expect(mergeAttributes({ tags: ['a', 'b'] }, { tags: ['c'] })).toEqual({
			tags: ['c']
		});
	});

	it('treats a date as a value, not something to merge into', () => {
		const parent = { at: new Date('2026-01-01') };
		const child = { at: new Date('2026-06-01') };
		expect(mergeAttributes(parent, child).at).toEqual(new Date('2026-06-01'));
	});

	it('returns the parent when the child is absent entirely', () => {
		expect(mergeAttributes({ a: 1 }, undefined as unknown as { a: number })).toEqual({
			a: 1
		});
	});

	it('does not mutate either input', () => {
		const parent = { nested: { value: 1 } };
		const child = { nested: { value: 2 } };
		mergeAttributes(parent, child);
		expect(parent.nested.value).toBe(1);
		expect(child.nested.value).toBe(2);
	});
});
