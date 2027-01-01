import { describe, expect, it } from 'vitest';

import { slugify } from './slugify.js';

/** Slugs appear in URLs and are unique per garden, so the shape matters. */
describe('slugify', () => {
	it('lowercases and joins words with hyphens', () => {
		expect(slugify('North Strip')).toBe('north-strip');
	});

	it('is stable when applied twice', () => {
		const once = slugify('Polytunnel  2 (south)');
		expect(slugify(once)).toBe(once);
	});

	it('produces no leading or trailing separator', () => {
		const slug = slugify('  Bed 4!  ');
		expect(slug).not.toMatch(/^-|-$/);
	});
});
