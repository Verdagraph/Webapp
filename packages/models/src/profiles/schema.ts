import { schema as s } from 'jazz-tools';

export const profileSchema = {
	profiles: s.table({
		/** Unique, searchable handle, used when inviting someone to a garden. */
		username: s.string()
	})
};
