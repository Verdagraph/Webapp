import { buildSeedGardenPlants } from '@vdg-webapp/models';

import { gardenId } from './garden';
import { type SeedRows } from './types';
import { workspaceId } from './workspace';

/**
 * The cultivar/plant/draft-bucket slice is shared with packages/models'
 * seed data (see packages/models/src/seedData.ts) - both need the same
 * representative data, differing only in the garden/user/workspace
 * scaffolding around it (this demo has just the one garden/user/workspace
 * set up elsewhere in $lib/seeds).
 * @param profileId The device account's id, which owns the draft bucket.
 */
export default function plantsSeed(profileId: string): SeedRows {
	return buildSeedGardenPlants({
		gardenId,
		workspaceId,
		draftBucketCreatorId: profileId
	});
}
