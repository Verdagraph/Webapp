import type { Observation as GeneratedObservation } from '../jazz.generated.js';
import { ObservationIds } from './ids.js';

/** The payload shape depends on the observation type, so it is narrowed per use. */
export type GenericObservation = Omit<GeneratedObservation, 'data'> & {
	data: Record<string, unknown>;
};
export type Observation<TData> = Omit<GeneratedObservation, 'data'> & {
	data: TData;
};
