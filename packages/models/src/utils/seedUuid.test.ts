import { describe, expect, it } from 'vitest';

import { defaultCultivarRows } from '../cultivars/defaults/index.js';
import { seedUuid } from './seedUuid.js';

/**
 * Every seeded row's id comes from here, and Jazz rejects a non-uuid on both
 * insert and query, so both properties below are load-bearing: an unstable
 * mapping duplicates the catalogue on re-seed, and a collision silently
 * overwrites one row with another.
 */
describe('seedUuid', () => {
	it('produces a version 5 uuid', () => {
		expect(seedUuid('garden')).toMatch(
			/^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
		);
	});

	it('maps a key to the same id every time', () => {
		expect(seedUuid('garden')).toBe(seedUuid('garden'));
	});

	it('maps different keys to different ids', () => {
		expect(seedUuid('garden')).not.toBe(seedUuid('workspace'));
	});

	/** The catalogue is the largest seed set and the one with generated keys. */
	it('assigns the default cultivar catalogue distinct ids', () => {
		const { collection, cultivars } = defaultCultivarRows();
		const ids = new Set(cultivars.map((cultivar) => cultivar.id));
		expect(ids.size).toBe(cultivars.length);
		expect(ids.has(collection.id)).toBe(false);
	});
});
