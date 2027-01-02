# Upstream report: `contains` does not evaluate across `.hop()`

Ready to file at <https://github.com/garden-co/jazz/issues>. That repository has no
`CONTRIBUTING.md`, no issue templates and discussions disabled, so a plain issue is the
channel. A reproduction is included below and exists in full at
`tools/upstream/hop-probe/`.

Our workaround is the denormalized `cultivars.gardenId` column, which the schema marks
with a TODO pointing here. Delete both once this is fixed.

---

**Title:** `contains` inside an `exists(...).hop(...)` compiles but always evaluates false

**Version:** `jazz-tools@2.0.0-beta.12` (also reproduced on `2.0.0-beta.6`)

### What happens

A permission that tests array membership across a relation hop compiles to the policy
you would expect, and then denies every row. A user who is in the array reads nothing.

There is no error and no warning. The only symptom is an empty result, which is hard to
tell apart from the data genuinely not being there.

### Reproduction

Three tables, where a note's readability depends on the team that owns its folder:

```ts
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

export const permissions = schema.definePermissions({
	teams: { read: true, insert: true, update: true, delete: true },

	// Control, no hop: works correctly.
	folders: {
		read: (folder) =>
			schema.exists.teams({
				id: folder.teamId,
				adminIds: schema.contains(schema.session.user)
			}),
		insert: true,
		update: true,
		delete: true
	},

	// The bug: the same test, one hop away.
	notes: {
		read: (note) =>
			schema.exists
				.folders({ id: note.folderId })
				.hop('team', { adminIds: schema.contains(schema.session.user) }),
		insert: true,
		update: true,
		delete: true
	}
});
```

Insert one team whose `adminIds` holds the admin, one folder in it, one note in that
folder, then read as the admin and as an outsider.

### Result

```
CONTROL, no hop -- admin sees folders: 1   (want 1)
CONTROL, no hop -- outsider sees folders: 0   (want 0)
admin (in adminIds across the hop) sees notes: 0   (want 1)
outsider sees notes: 0   (want 0)
```

The control passes, so the policy, the data and the session are all correct. Only the
hopped `contains` is wrong.

### What compiles

`jazz.permissions.json` looks right, which is why this is easy to miss:

```
"exists folders(id = this.folderId).team(adminIds contains session.user)"
```

So the DSL and the compiler agree; the evaluation is where it is lost.

### What does work across a hop

For narrowing down: scalar comparisons across the same hop evaluate correctly, and so
does traversal itself. It appears specific to `contains` on an array column on the far
side of a hop.

### Suggested fix

Whatever walks a hop's conditions looks as though it evaluates scalar comparisons
against the hopped row but resolves an array-membership operand against the original
row's scope, where the column does not exist, yielding false rather than an error.
Two things would each have helped independently of the fix:

1. Evaluate `contains` in the hopped row's scope, as scalar comparisons already are.
2. Failing that, reject the policy at compile time rather than accepting one that can
   never be true. A refusal at `jazz-tools generate` would have saved the day this cost
   us; silently compiling to an always-false policy is the part that hurt.
