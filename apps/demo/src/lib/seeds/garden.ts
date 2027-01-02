import { seedUuid } from '@vdg-webapp/models';

import { type SeedRows } from './types';

/** Derived from a readable key: Jazz declares id columns `uuid` and rejects anything else. */
export const gardenId = seedUuid('garden');

/**
 * The one garden every demo runs in. The visitor is its admin, which is what
 * lets them write to it: the garden's role columns are what the policies read.
 * @param profileId The device account's id.
 */
export default function gardenSeed(profileId: string): SeedRows {
	return {
		gardens: [
			{
				id: gardenId,
				slug: 'garden',
				name: 'Garden',
				visibility: 'PUBLIC',
				isActive: true,
				creatorId: profileId,
				adminIds: [profileId],
				editorIds: [],
				viewerIds: []
			}
		]
	};
}
