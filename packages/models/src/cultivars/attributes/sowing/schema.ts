/** Allowed values of the sun exposure field. */
export const SunExposureEnumOptions = ['FULL_SUN', 'PARTIAL_SHADE', 'SHADE'] as const;
export type SunExposure = (typeof SunExposureEnumOptions)[number];
