/**
 * How a plant was created. Kept in its own file so cultivar attributes can use it
 * without importing the plant schema, which itself imports cultivar attributes.
 *
 * Backs an enum column, so the order is stored: a new variant appends to the
 * end, and adding one needs a migration.
 */
export const OriginEnumOptions = [
	'DIRECT_SEED',
	'SEED_TO_TRANSPLANT',
	'SEEDLING_TO_TRANSPLANT'
] as const;
export type Origin = (typeof OriginEnumOptions)[number];

/** How each origin is named in the interface. */
export const OriginEnumLabels: Record<Origin, string> = {
	DIRECT_SEED: 'Direct Seed',
	SEEDLING_TO_TRANSPLANT: 'Seedling to Transplant',
	SEED_TO_TRANSPLANT: 'Seed to Transplant'
};
