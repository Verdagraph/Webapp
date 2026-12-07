import { OriginEnumOptions } from '../../../plants/origin.js';

/** How well the cultivar tolerates being transplanted. */
export const TransplantToleranceEnumOptions = ['POOR', 'FAIR', 'GOOD'] as const;
export type TransplantTolerance = (typeof TransplantToleranceEnumOptions)[number];
