import { schema as s } from 'jazz-tools';

export const schema = s.defineSchema({
	teams: s.table({ adminIds: s.array(s.uuid()).default([]), label: s.string() }, {}),
	folders: s.table(
		{ teamId: s.uuid(), name: s.string() },
		{ team: s.rel('teams', 'teamId') }
	),
	notes: s.table(
		{ folderId: s.uuid(), body: s.string() },
		{ folder: s.rel('folders', 'folderId') }
	)
});
export type AppSchema = typeof schema;

export const permissions = schema.definePermissions({
	teams: { read: true, insert: true, update: true, delete: true },
	/** Control: the same check with no hop, which must work. */
	folders: {
		read: (folder) =>
			schema.exists.teams({
				id: folder.teamId as never,
				adminIds: schema.contains(schema.session.user)
			} as never),
		insert: true,
		update: true,
		delete: true
	},
	notes: {
		/** The question: does `contains` evaluate across a `.hop()`? */
		read: (note) =>
			schema.exists
				.folders({ id: note.folderId as never })
				.hop('team', { adminIds: schema.contains(schema.session.user) } as never),
		insert: true,
		update: true,
		delete: true
	}
});
