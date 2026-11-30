import { Schema as S } from '@triplit/client';

/** Schema. */
export const DisplayProfile = S.Record({
	fill: S.Optional(S.String()),
	outline: S.Optional(S.String()),
	text: S.Optional(S.String())
});
