import type { InsertOf } from 'jazz-tools';

import { app } from '@vdg-webapp/models';

export type SeedTable = Exclude<keyof typeof app, '~types'>;

/**
 * Rows to insert, keyed by table.
 *
 * A row may carry its own `id`, because the seed is a web of references built
 * ahead of time - a plant names its lifespans, a coordinate names its geometry
 * - so those ids cannot be the ones an insert would assign. `insertSeed` hands
 * an id to Jazz as the row's id rather than as a column. Rows nothing refers to
 * leave it out and are assigned one.
 */
export type SeedRows = {
	[Table in SeedTable]?: Array<{ id?: string } & InsertOf<(typeof app)[Table]>>;
};
