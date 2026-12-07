/** What a packet's "days to maturity" is counted from. */
export const MaturityBasisEnumOptions = [
	'SOWING',
	'GERMINATION',
	'TRANSPLANT'
] as const;
export type MaturityBasis = (typeof MaturityBasisEnumOptions)[number];
