import { describe, expect, it } from 'vitest';

import { attributesFromStored, attributesToStored } from './convert.js';

/**
 * These exist because of a real defect: an earlier version converted lists into
 * Sets, which serialize to `{}` in a JSON column, so every list-valued attribute
 * was silently discarded on write. Nothing failed and nothing logged. The
 * round-trip assertions below are what would have caught it.
 */
describe('attribute conversion', () => {
	it('keeps list values as lists through a store and read', () => {
		const submitted = {
			origin: { allowed: ['DIRECT_SEED', 'SEED_TO_TRANSPLANT'] },
			classification: { tags: ['heirloom', 'open-pollinated'] }
		};

		const stored = attributesToStored(submitted);
		const readBack = attributesFromStored(JSON.parse(JSON.stringify(stored)));

		expect(readBack).toEqual(submitted);
	});

	it('survives a JSON round trip unchanged, which is what the column does', () => {
		const submitted = {
			sowing: { sunExposure: ['FULL_SUN'], plantingDepth: { min: 0.01, max: 0.02 } },
			harvest: { part: 'FRUIT', storageDays: { min: 3, max: 10 } }
		};

		const stored = attributesToStored(submitted);

		expect(JSON.parse(JSON.stringify(stored))).toEqual(stored);
	});

	it('never produces a value that JSON would flatten to an empty object', () => {
		const stored = attributesToStored({
			classification: { tags: ['a', 'b'] },
			origin: { allowed: ['DIRECT_SEED'] }
		});

		/** A Set or a Map here would serialize to {}, which is the defect. */
		const serialized = JSON.stringify(stored);
		expect(serialized).toContain('"tags":["a","b"]');
		expect(serialized).toContain('"allowed":["DIRECT_SEED"]');
	});

	it('drops unset values at every depth', () => {
		const stored = attributesToStored({
			classification: { lifecycle: 'ANNUAL', difficulty: undefined, family: null },
			sowing: { plantingDepth: { min: 0.01, max: undefined } }
		});

		expect(stored).toEqual({
			classification: { lifecycle: 'ANNUAL' },
			sowing: { plantingDepth: { min: 0.01 } }
		});
	});

	it('treats absent attributes as an empty set rather than throwing', () => {
		expect(attributesToStored(undefined)).toEqual({});
		expect(attributesFromStored(null)).toEqual({});
	});

	it('keeps an empty list, which means something different from an absent one', () => {
		const stored = attributesToStored({ classification: { tags: [] } });
		expect(stored).toEqual({ classification: { tags: [] } });
	});
});
