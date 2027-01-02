import type { Observation as GeneratedObservation } from '../jazz.generated.js';
import type { ObservationId } from './ids.js';

/**
 * An observation whose payload has not been narrowed.
 *
 * `data` is deliberately `any`, not `unknown` or a record: the calendar keys a
 * component per observation type, each declaring its own payload, and component
 * props are contravariant. Anything narrower makes `GenericObservation` and a
 * specific `Observation<TData>` mutually unassignable, so neither the registry
 * nor the components it holds would typecheck. Readers narrow by `type`.
 */
export type GenericObservation = Omit<GeneratedObservation, 'data' | 'type'> & {
	type: ObservationId;
	/* eslint-disable-next-line @typescript-eslint/no-explicit-any */
	data?: any;
};

/** An observation of a known type, with its payload shape. */
export type Observation<TData> = Omit<GeneratedObservation, 'data' | 'type'> & {
	type: ObservationId;
	data: TData;
};
