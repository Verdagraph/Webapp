# Jazz v2 migration: resuming on `jazz-tools@2.0.0-beta.6`

> **Temporary document.** This exists to carry the plan across sessions while this
> workstream is active. Delete it when the migration concludes. It supersedes
> `JAZZ_MIGRATION_PAUSE_TICKET.md` on `jazz-spike-gardens`, whose two premises (that the
> migration stays paused, and that the `Commands` abstraction still needs porting back
> onto Triplit) are both now out of date.
>
> Written 2026-12-06 against `jazz-tools@2.0.0-beta.6` and `better-auth@1.7.29`.

## Context

`jazz-spike-gardens` (last commit 2026-09-27, `jazz-tools@2.0.0-alpha.55`) carried a
complete Triplit to Jazz port and was paused rather than merged because of
`SPIKE_NOTES.md`'s **headline finding #10**: continuous main-thread blocking from
`jazz_wasm.js`, edits that appeared to do nothing, zero outgoing WebSocket frames on
write, and a production build that would not load at all. The cause was never isolated.

Two things changed since.

**Jazz shipped a beta.** `2.0.0-beta.6` was published 2026-11-29. The maintainers state
the TypeScript client and backend APIs, the schema and permissions DSL, the storage
format and the wire protocol are stable; that breaking changes come with an upgrade
guide and, where feasible, a deprecation period; and that beta.1 through beta.5 changed
nothing for TypeScript apps. That is the API stability the spike did not have, where
`alpha.55 -> alpha.56` removed `s.ref()` outright.

**`main` moved.** PR #96 ("Moves data command layer to models") already built the
write-side abstraction the pause ticket asked for, in a better shape than the spike's:
one controller class per domain (`commands.gardens.create(...)`), composed by
`createCommands()` in `packages/models/src/controller.ts` and bound once in
`packages/ui/src/state/application/appContext.svelte.ts`. **The swap point the pause
ticket wanted already exists.** PR #98 then substantially rewrote the cultivars
attribute system (new `classification`, `companions`, `display`, `ecology`, `flowering`,
`germination`, `harvest`, `interplanting`; `color` and `frostDatePlantingWindows`
removed; new `attributes/convert.ts`, `attributes/fields.ts`, `cultivars/queries.ts`,
`rows.ts`, `system.ts`).

So this is not "unpause the spike". It is "port `main` forward onto a beta SDK, using
the spike as a worked reference".

## Schema changes while there is no data to migrate

`jazz-tools generate` keeps a snapshot of the deployed schema under
`src/migrations/snapshots/` and refuses to run once the schema has moved past it, asking
for `jazz-tools migrations create`. That is the right behaviour for an app with data, and
the wrong one here: nothing is deployed, so a migration from a schema that never existed
anywhere is noise, and each one is embedded into `jazz.app.json` and `jazz.generated.ts`
(the two migrations written during this workstream carried ~2,600 lines of prior schema
versions between them).

Until there is data to preserve, a schema change is:

```bash
rm packages/models/src/migrations/snapshots/*.json packages/models/src/jazz.generated.ts
pnpm --filter @vdg-webapp/models jazz:generate
```

The generated module has to go too: `generate` reads the previous version from it and
otherwise still asks for a migration.

`generate` then writes a single fresh baseline matching the new schema. No migration
module is created, and none is kept in the repo.

**This stops the moment anything is deployed.** Once a real database exists, its schema is
the baseline, and every change from then on needs a real migration - including an explicit
default for any required column added, which `migrations create` leaves as a TODO rather
than guessing. `tsconfig.json` already excludes `src/migrations/*.ts` from the declaration
build, since a migration module's inferred type cannot be named (the same TS2742 the
schema modules hit), so the first real migration will not break the build.

## Decisions

- **Fresh branch off `main`**, with `jazz-spike-gardens` kept intact as a read-only
  reference. Not a merge: ~48 files changed on both sides, and the Jazz-specific half of
  the spike needs rewriting for beta.6 regardless.
- **Local-first, not thin.** Also forced by the demo decision: `serverUrl: null`
  requires the local-first client.
- **Mount Jazz in the app's own backend**, eventually alongside a Hono port so the whole
  thing can run on Cloudflare.
- **`apps/demo` runs device-only** (`serverUrl: null`), keeping its static Cloudflare
  deploy and dissolving the spike's unresolved multi-visitor identity problem.
- **Replace the hand-rolled auth server with Better Auth**, using Jazz's first-party
  `jazzAdapter`.
- **No legacy password hashes exist**, so there is no argon2 verification path to
  preserve. Use Better Auth's scrypt default and drop `argon2` outright.
- **Keep a thin domain `profiles` table** keyed by the Better Auth user id, rather than
  adopting `better-auth/plugins/username`. This preserves the existing public/private
  split, where `profiles` is world-readable and credentials are not.
- **Do not** use `better-auth/plugins/organization` for garden membership. It models
  orgs, members, roles and invitations, which looks close to `gardenMemberships`, but
  garden membership is domain data with its own semantics (the `favorite` flag, its
  interplay with garden `visibility`) and is already modelled and permission-enforced in
  `packages/models`. Entangling the domain model with the auth library buys little.

## What beta.6 changes, verified empirically

A throwaway Vite app was built against `jazz-tools@2.0.0-beta.6` using the Verdagraph
permission shape (a `gardens` table with an `adminIds` uuid-array, a `workspaces` table
related by `gardenId`, garden-scoped read/write policies) and driven in real Chromium.

| Finding #10 symptom (alpha.55)                      | beta.6, measured                                                    |
| --------------------------------------------------- | ------------------------------------------------------------------- |
| 6-15+ s to become interactive                       | **114 ms** to `status: "ready"`                                     |
| Continuous `[Violation]` stalls from `jazz_wasm.js` | **0 stalls >50 ms over 3 s idle**, worst 0 ms                       |
| Edits appear to do nothing                          | 100 updates in **64 ms**, worst stall 1-3 ms, final value persisted |
| Writes produce zero network traffic                 | writes confirm durable via `.wait({ tier: "local" })` and read back |
| `pnpm build && pnpm preview` failed to load         | **production build loads and passes**, zero Vite config             |
| SharedWorker patch required                         | **patch obsolete**, fixed upstream                                  |

The WASM payload also shrank from 32.6 MB to 18.0 MB raw (5.76 MB gzipped), and loads as
its own chunk.

One real problem remains, on the **Vite dev server**: it answers the WASM request with
`index.html` (`WebAssembly.instantiate(): expected magic word ... found 3c 21 64 6f`,
which is `<!do`). beta.6's own error text names the fix, and it works:

```ts
// vite.config.ts
optimizeDeps: {
	exclude: ['jazz-tools', 'jazz-wasm'];
}
```

With those two lines the dev server passes the identical suite (boot 228 ms, 0 idle
stalls, 100 updates in 68 ms). That is the whole Vite story now: no `jazzPlugin`, no
`pnpm patch`. `jazz-tools/dev/vite` no longer exists.

**Why local-first is viable now is not only that it got faster.** beta.6 added
`BrowserWorkerScriptLoadError`, which surfaces a broker-worker script failure within
milliseconds and fetches the URL to explain what the server actually returned. The
spike's hardest problem was that this failure was invisible ("No SharedWorker was
visible in DevTools' worker inspector... unclear whether the worker never started").
That class of bug is now self-diagnosing, as the dev-server WASM failure above
demonstrates: it named its own fix.

Writes are optimistic: `db.insert(...)` returns a `WriteResult` whose `.value` is the row
**synchronously**, with `.wait({ tier })` for durable confirmation. That is what keeps
canvas dragging instant, and it is the reason thin mode was not chosen.

### Finding: `wait({ tier: 'local' })` resolves before the server authorizes

Found while building Phase 0's harness, and worth treating as a first-class gotcha of the
same kind `SPIKE_NOTES.md` catalogues. `DurabilityTier` is `'local' | 'global'`.
`wait({ tier: 'local' })` resolves once the write is durable **on the writing client**,
which is before the core has evaluated policy. A write the server will refuse therefore
looks successful, and the refusal surfaces later, out of band, as an
`Unhandled Jazz mutation error` log.

Phase 0's harness initially waited at `local` and reported **8 false passes**: every
denial case appeared to succeed while the server was in fact rejecting all of them.
Switching to `tier: 'global'` turned all 8 into correct refusals and silenced the
unhandled-error logs, since the rejection was then observed.

Two consequences:

- Any test or verification that asserts a write was _refused_ must wait at `'global'`.
- Application code has the same exposure. UI that awaits a write at `'local'` before
  showing success will show success for writes that are about to be refused. Decide per
  call site in Phase 2 which tier a given write should await, rather than defaulting.

### Finding: a `'global'` wait with no `timeoutMs` hangs while offline

The other half of the same tradeoff, and it points the opposite way. `WriteWaitOptions`
documents `timeoutMs` as: _"Without it, a wait lasts until the write is persisted or
rejected, through any network outage and reconnect."_

So the 18 `wait({ tier: 'global' })` calls the Phase 2 controllers now carry will each
block indefinitely when the client is offline. The write itself is fine - it is durable
locally and syncs on reconnect - but the controller's promise never settles, so a form
that awaits it never returns. For an app whose main goal is local-first, that is the
wrong default on every write path.

`timeoutMs` is not a fix on its own: a timeout raises `WriteWaitTimeoutError` while the
write stays queued and may still land, so it cannot be distinguished from a refusal and
must not be retried.

The shape this wants is the local-first one: await `'local'` so the write settles offline
at local speed, and observe refusals out of band through the mutation-error handler
rather than at the call site - which means the handler has to exist and has to be able to
roll the optimistic row back and tell the user. That is a real design decision about how
refusals reach the UI, not a mechanical change, so **PR 1 keeps `'global'` everywhere**
(correct, just blocking) and this is left as an open question rather than decided here.
It only becomes user-visible once Phase 4 wires a real client.

### API drift to absorb (alpha.55 to beta.6)

There is **no automated codemod for this jump**. `jazz-tools upgrade` was removed in
beta; the documented path for alpha.65-or-older is `npx jazz-tools@2.0.0-alpha.70
upgrade` first, then the beta.0 guide. This jump crosses both the `s.ref()` removal
(alpha.56) and the removal of the standalone server process (alpha.60), so treat the
codemod as a dry-run experiment, not the plan.

| Area                | alpha.55 (spike)                                               | beta.6                                                                                                     |
| ------------------- | -------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Relations           | `s.ref('gardens')` column (**39 occurrences**, 8 schema files) | `s.uuid()` column + `s.rel('gardens','gardenId')` / `s.reverse(...)` in `s.table`'s 2nd arg                |
| App                 | `s.defineApp(schema)`                                          | `s.defineSchema(...)` + `bindApp` from generated code                                                      |
| Codegen             | none                                                           | `jazz-tools generate` writes `jazz.app.json`, `jazz.permissions.json`, `jazz.generated.ts`; all committed  |
| Permissions         | `s.definePermissions(app, ({policy, session}) => ...)`         | `definePermissions({ t: { read, insert, update/updateIf+updateTo, delete } })` off `defineSchema`'s result |
| Cross-table checks  | `policy.gardens.exists.where({...})`                           | `exists.gardens({...})`, multi-hop via `.hop(rel, {...})`                                                  |
| Policy helper types | `PolicyContext`, `RowRefValue` (both **removed**)              | `s.Row<typeof schema,'t'>`, `s.OldRow`, `s.Conditions`                                                     |
| Session identity    | `session.user.account`                                         | `session.user`; `session.claims` typed via `s.claims`                                                      |
| Client auth         | `jwtAuth()` from `jazz-tools/svelte` (**removed**)             | backend's `authenticate(request)` returns `{ userId, expiresAt }`                                          |
| Dev server          | `npx jazz-tools server <appId> --in-memory` (**gone**)         | `createJazz` in your backend with `memory()` / `sqlite()`                                                  |
| Row types           | `TableRow<typeof gardenSchema,'gardens'>`                      | generated `Garden` / `GardenInsert` types                                                                  |

Two of these are outright wins. `.hop()` is a first-class fix for **finding #6**
(qualified 2-hop `exists.where(...)` compiled client-side but failed server-side). And
`allowedTo.read/insert/update/delete(target)` lets a garden-scoped table inherit the
garden's own policy, which may replace most of `shared/gardenScopedPolicies.ts` rather
than translate it.

The permission translation is mechanical. A hand-written beta.6 version of the
garden-scoped policy compiled on the first run to exactly the intended semantics:

```
"workspaces": { "read": { "anyOf": [
  "exists gardens(id = this.gardenId, visibility != 'HIDDEN')",
  "exists gardens(id = this.gardenId, adminIds contains session.user)" ] } }
```

## PR structure: two, split by concern

Revised from three. The data layer and the auth provider are now one PR, because the
bridge between them is expensive: keeping them separate means writing
`apps/server`'s user repository and its ~657 lines of user commands onto `jazz.db`,
then deleting them for Better Auth; porting the whole `apps/web` token-auth surface,
then replacing it with `better-auth/svelte`; and carrying a Jazz `accounts` table that
Better Auth makes redundant. All of that is work done twice.

The runtime PR stays separate. Hono is a framework swap on top of whatever auth exists
and does not care which, so that bridge costs nothing, and it is the part Jazz flags
`@experimental` and therefore the one most worth being able to abandon independently.

| PR  | Branch                 | Concern                                                               | Phases |
| --- | ---------------------- | --------------------------------------------------------------------- | ------ |
| 1   | `jazz-beta/data-layer` | data layer and auth: Triplit to Jazz, hand-rolled auth to Better Auth | 0 to 5 |
| 2   | `jazz-beta/cloudflare` | runtime: Fastify on Node to Hono on Workers                           | 6, 7   |

**Sequencing inside PR 1**: Phases 2 and 3 (controllers, read side) are independent of
auth, so they come first. Phase 4 then goes straight to Better Auth rather than wiring
the existing JWT and redoing it. `src/jazz/credentials/` stays in place until that
point as the fallback: if the Better Auth adapter turns out not to work, the JWT bridge
is still available on top of it, and the module is only ~60 lines.

This document rides in PR 1 and is deleted by PR 2.

**PR 1 is a clean cutover, not a gradual one.** An earlier draft of this plan split the
data layer by domain so that each step compiled, which required
`ControllerContextParams` to carry both `triplit` and `db` with both clients live. That
scaffolding existed _only_ to keep intermediate PRs green, and is not needed when the
data layer lands as one PR: Triplit comes out and Jazz goes in, once.

The tradeoff is that PR 1 is large. The spike's equivalent diff was 189 files and ~6,000
insertions, and this one will exceed it, since it carries the auth swap too. Two things
keep it reviewable:

- **Stage it as commits in the phase order below**, so the PR reads as a sequence
  (verify harness, schema and permissions, controllers, reads, wiring) rather than one
  undifferentiated change. This keeps most of the benefit of staging without the branch
  overhead.
- **`pnpm check-types` and `pnpm lint` are only expected green at the end of PR 1**, not
  at each commit. Nothing gates merges in this repo anyway, so per-commit green-ness was
  always a review convenience rather than a real check.

## Phases

### Phase 0: verify harness

Before touching app code, stand up the beta.6 equivalent of the spike's
`spike-verify.ts`: one domain (gardens), schema + permissions + one controller, checked
against an in-process `memory()` store via `jazz-tools/testing`'s policy test app, plus
a browser smoke test. This is the discipline `SPIKE_NOTES.md` credits with catching 9 of
its 10 findings, and it is cheap now that the whole stack runs in-process.

### Phase 1: schema and permissions in `packages/models`

Per domain (`gardens`, `workspaces`, `cultivars`, `environments`, `observations`,
`plants`, `users`):

1. `schema.ts`: Triplit `S.Collections` to `s.table`, with every `s.ref(...)` becoming an
   `s.uuid()` column plus a `s.rel(...)` entry, and a `s.reverse(...)` where a context
   reads the other direction. The spike's schema files show which columns exist and why,
   but **take the column set from `main`**, since cultivars changed substantially in #98.
2. `permissions.ts`: one function per table, as the spike established. Try `allowedTo.*`
   inheritance for garden-scoped tables before translating `gardenScopedPolicies.ts`
   condition by condition.
3. Root `schema.ts` / `permissions.ts`: `s.defineSchema` + `definePermissions`, then
   `jazz-tools generate`, committing `jazz.app.json`, `jazz.permissions.json` and
   `jazz.generated.ts`. Wire `generate --check` into `pnpm check-types` so drift fails
   fast.

Re-read `SPIKE_NOTES.md` findings #1 (row ids must be UUIDs, so `Garden.slug` stays a
column with controller-enforced uniqueness), #2, #3, #8 and #9 before writing policies.
Several describe alpha bugs that may be fixed; verify rather than assume either way.

### Phase 2: controllers behind the existing `Commands` seam

`main`'s `ControllerContextParams` is `{ triplit, getClient }`; it becomes
`{ db, app, getClient }`. Triplit is replaced here, not kept alongside.
`createController`'s `getClientOrError` and `requireRole` translate directly (the
spike's `controller.ts` shows both, including the `requireRoleForGardenId` variant
needed when keying off a row's `gardenId`).

Then each controller class's bodies: `ctx.triplit.fetch(query)` to `ctx.db.all(...)`,
`fetchOne`/`fetchById` to `ctx.db.one(...)`, inserts and updates to
`ctx.db.insert/update`, multi-write commands to `db.transaction(async (tx) => ...)`.

**`packages/ui`'s ~24 write call sites should not change at all.** They already go
through `ctx.controller.<domain>.<method>()`. If a call site needs editing, the seam has
been broken, and that is the signal to stop and reconsider.

### Phase 3: the read side

The half the pause ticket flagged as never abstracted, and the largest mechanical chunk:
**24 `useQuery` call sites**, concentrated in
`packages/ui/src/state/application/*.svelte.ts` (`gardenContext`, `cultivarContext`,
`workspacesContext`, `plantsContext`, `environmentContext`, `client.svelte.ts`) with a
handful in `apps/web` routes. Each becomes `QuerySubscription` / `QuerySubscriptionOne`
from `jazz-tools/svelte`. The spike did exactly this port, and its versions of these
files are the closest thing to a worked example, modulo the alpha query API.

Decide while here whether to close the read-side gap with a `Queries` interface
mirroring `Commands`. `main` has already started down this road with
`cultivars/queries.ts` and `plants/queries.ts`. Recommendation: **do not build it now.**
It is a second large abstraction in the same pass as a backend swap, and the Jazz-side
query shapes are the thing least likely to be right on the first attempt. Revisit once
the contexts are green.

`GardenInvite.svelte` queries pending memberships directly, and the spike left it on
Triplit behind a standalone controller. Fold it in properly this time.

**Done.** `packages/models` and `packages/ui` are Triplit-free; `apps/web` keeps only
the three client-wiring files Phase 4 owns (`data/triplit.ts`, `data/controller.ts`,
`routes/+layout.svelte`) plus the auth files Phase 5 replaces. `svelte-check` on
`packages/ui` fell from 410 `src/` errors to 80, all 80 in files untouched since `main`
(67 of them in `verdagraph/old.ts` and `TimelineSelector/SliderBar.svelte`). `apps/web`
sits at 6, all in those Phase 4 files. The `Queries` interface was not built, per the
recommendation above.

Four things came out of it that the plan did not anticipate.

#### Finding: the garden slug and the garden row id are now different values

Under Triplit a garden's row id _was_ its URL slug (`.Id(params.gardenId)`), so one
value served both. In Jazz a row id is a uuid and the slug is an ordinary column, which
means `/gardens/[gardenId]` carries the slug while every `gardenId` column in the schema
holds the uuid. Anything that took the route param and used it to scope a query was
silently wrong: it would have matched nothing rather than erroring.

The fix is one resolution point. `routes/gardens/[gardenId]/+layout.ts` looks the garden
up by slug and returns its row id, the layout sets that as `ctx.garden.id`, and every
downstream context keeps scoping by `garden.id` unchanged. Child loaders take the id
from `await parent()` rather than re-reading the param. `gardenSlugQuery` is the only
query that filters on the slug.

#### Finding: Triplit relations could be defined by a query; Jazz's cannot

Jazz resolves relations in both directions - `s.rel` for to-one, `s.reverse` for to-many,
both includable. What it has no equivalent for is Triplit's ability to define a relation
from an arbitrary query over a column:

```ts
geometries: S.RelationMany('geometries', {
	where: [['id', 'in', '$geometryIds']],
	order: [['date', 'ASC']]
});
```

Histories held their members as an array of ids and let that declaration turn the array
into an ordered relation. Jazz relations are strictly foreign-key-column based, so the
array had nothing to resolve it, and the first port stitched each level together by hand
in a `historyAssembly.svelte.ts`.

**Resolved by moving to native to-many relations, with the order as a column.** Each
child carries its parent (`coordinates.geometryId`, `geometries.geometryHistoryId`,
`locations.locationHistoryId`) with a matching `s.reverse`, so `include` resolves the
whole tree in one query - three levels deep for a plant - and `include` takes a query
builder per relation, so each level is ordered by the column that defines its order.
`historyAssembly.svelte.ts` is deleted, and so are all three id arrays.

Ordering is a column rather than an array for one reason: **order is not derivable, so it
has to be stored, and the child is the only place where storing it does not duplicate the
relation.** Geometries and locations already had one - a history is ordered by the `date`
each entry applies - so they needed nothing new. A coordinate had none: its place in a
path is a fact about the path, and the same points in another order are another shape, so
`coordinates.pathIndex` states it.

The alternative considered and rejected was ordering by `$createdAt`, which is what
Triplit did and costs no column. It works with today's write path, which only ever
rewrites the whole list positionally, but it makes the shape a side effect of row-creation
history: a mid-path vertex insert would have to delete and recreate every later point, and
an order once wrong cannot be corrected. `pathIndex` was chosen on the expectation that
mid-path vertex editing arrives - if it never does, `$createdAt` would have been enough.

Why not keep the arrays alongside the relations: Jazz has no ordered-list CRDT. Columns
default to LWW and `.merge()` offers only `counter`, `g-set` (unions arrays, never
removes, loses order) and the text strategies. So an array is one LWW value - a concurrent
edit by two people keeps one and discards the other - while the coordinates' own x/y are
already per-row LWW. The array would have protected the ordering of a shape whose
positions have no such protection, at the cost of a second source of truth to keep in
step. Per-row indices can collide under a concurrent reorder, which needs a deterministic
tie-break, but that is the exposure x/y already carries.

Writes insert the parent first so each child can carry its id and its position, with no
follow-up update: `geometryCreate` and `geometryHistoryCreate` are each one pass now.
`locationHistories.workspaceIds` survives as the one denormalization, because it exists to
find a workspace's planting areas without reading every location, not to order anything.

#### Finding: the Triplit `in`-subscription workaround can be dropped

`cultivarContext` filtered with an `or` of equalities rather than an `in` list, because a
Triplit `in` subscription went stale when it replaced an earlier subscription on the same
table with a different list - which happened every time a collection was added. Its
`TODO: reinvestigate with the Jazz migration` is answered: `QuerySubscription` takes a
query _getter_ and tracks the reactive reads inside it, so a plain
`where({ collectionId: { in: ids } })` re-runs when the ids change. The workaround and
its chained-query caveat are gone.

#### Finding: `createAppContext`'s inferred return type was silently wrong when packaged

The same failure as `createController` in Phase 2, but quieter. `createAppContext`
returned an inferred object of ten sub-contexts, and `svelte-package`'s declaration emit
could not name their types, so rather than erroring it **substituted whichever imported
type was in scope**: consumers saw `client.profile` as `ControllerContextParams` and
`garden.authorize(action)` as taking one. The file already had an `AppContext` type
commented out, which suggests this was hit before and worked around by giving up on it.

`AppContext` is now written out explicitly and `createAppContext` is annotated with it.
Worth treating as a rule for this repo: a context factory whose result crosses a package
boundary gets an explicit return type, never an inferred one.

### Phase 4: client wiring, backend mount, and the demo

Carried in from Phase 3, besides what this section already lists:

- `createClientContext` no longer reads the `accounts` table. A profile's row id is the
  Jazz account id, which is what a session reports as its user, so `client.profileId`
  comes straight off the session and every caller uses it - nothing in the UI reads any
  other profile field yet. The row is still subscribed for when something does. Its
  `accountIdOverride` param became `profileIdOverride`, and the demo's call site was
  passing the account id where a profile id is now wanted (`defaultUserAccount` vs
  `defaultUser`, which would have left the client unauthorized everywhere); that one line
  is corrected, but the rest of `apps/demo` is still Phase 4's.
- Run `svelte-kit sync` before `svelte-check` in `apps/web`. Without it the check
  reports ~80 phantom errors for `$app/*` and `./$types`, which looks like migration
  fallout and is not.

- **`apps/server`**: mount `createJazz({ app, permissions, store, authenticate })` at
  `/jazz`, where `authenticate(request)` wraps the existing access-token verification to
  return `{ userId, expiresAt }`. Start on `sqlite({ path })`. This is much less work
  than the spike's **finding #7** claims-gated service-JWT scheme: the backend's
  `jazz.db` has backend authority, so `apps/server/src/users/repository.ts` moves off
  Triplit's `HttpClient` onto `jazz.db` directly, and the finding's complexity mostly
  evaporates.
- **`apps/web`**: `startJazzClient({ serverUrl: '/jazz', client: () => import('jazz-tools/local-first'), localFirst: 'now' })`,
  replacing `apps/web/src/lib/data/jazz.ts`'s `jwtAuth()` config. Add the two-line
  `optimizeDeps.exclude` to `vite.config.ts`. Delete `patches/jazz-tools@...` and the
  `pnpm.patchedDependencies` entry.
- **`apps/demo`**: `startJazzClient({ serverUrl: null, initial: 'device', client: ..., localFirst: 'now' })`.
  `adapter-static` and the hand-maintained Cloudflare deploy stay exactly as they are.
  Seeding (the spike's `jazzSeed.ts`) runs per visitor, in their own browser.
- Finally remove `@triplit/*` from every `package.json`, delete
  `packages/models/triplit/`, and retire `apps/web/src/lib/data/triplit.ts`.

**Phase 4 state.** The server mount and the web client are done; the demo is not.

- `apps/server` mounts Jazz at `/jazz` and the user repository reads and writes through
  backend authority. Verified by booting it: `/jazz/inspect` serves.
- `apps/web` is off Triplit entirely and typechecks clean. The session is opened once
  in `lib/data/jazz.ts`, the provider takes it, and route loaders await the same one for
  a database through `getCommands()`.
- **`apps/web` and `apps/docs` build, on Vite 6.** They did not on Vite 5, and the cause
  was this migration rather than anything pre-existing: `jazz-tools/svelte` reaches
  `runtime/native-runtime/browser-shared-worker-connection.js` on every build, because
  `web/create-jazz-client.js` imports the store-deletion helper statically where
  `session/create-jazz-session.js` imports the same helper lazily. That file builds a
  broker `SharedWorker` with `{ type: "module", name }`, and Vite 5 rejects any worker
  options object it cannot evaluate, `name` being a variable. Vite 6 added an AST
  fallback that reads a literal `type`, which is enough. `apps/docs` hit it too without
  ever importing Jazz, reaching it through `packages/ui`.

  The bump is `vite` 5 -> 6 and `@sveltejs/vite-plugin-svelte` 4 -> 5 (its `vite` peer is
  `^6.0.0` only) across `web`, `docs`, `demo` and `ui`.

- **`fork` and `settled` are still warnings on every web build.** `@sveltejs/kit@2.49.3`
  imports them from Svelte and `svelte@5.34.0` does not export them, so they are
  `undefined` wherever Kit's async navigation reaches them. The build succeeds, so this
  is not a blocker, but it is not purely cosmetic either. Svelte is held at 5.34.0 by a
  deliberate override against the menubar freezing bug (`1906d5cf`); lifting it is the
  fix and needs that bug rechecked first.

  Tried on 5.64.0: the whole monorepo builds, every typecheck and the unit tests pass,
  and the `fork`/`settled` warnings go to zero. 12 deprecation warnings appear in
  `apps/web` (`class:`, `use:`, `{@const}`, `on:click` on components), none of them
  errors. The freeze itself was not reproduced either way - it needs a browser, and
  there is no headless one here. The pin moved from 5.46.1, so the regression window is
  5.35 to 5.46; upstream has no menubar report, but Svelte 5.42-5.43 reactivity bugs
  affecting bits-ui overlays were fixed after 5.46. Note `bits-ui` sits at
  `1.0.0-next.74` while upstream is 2.24.5, so the freeze may be bits-ui's rather than
  Svelte's.

- The overrides moved from `package.json`'s `pnpm` field to `pnpm-workspace.yaml`. pnpm
  10 stopped reading the former, so both the Svelte pin and the `canvas` replacement
  were being held only by lockfile inertia and would have been dropped by the next
  resolution. The move leaves the lockfile byte-identical.
- **The browser authenticates to Jazz with the refresh cookie, not the access token.** A
  browser client config has nowhere to put a bearer token (`AccountDbConfig` omits
  `jwtToken`), so the only credential it can send is a cookie. `authenticate` therefore
  accepts either: a bearer access token for native clients and scripts, the HTTP-only
  refresh cookie for browsers. Better Auth replaces both with its own cookie session,
  which is the shape Jazz expects anyway.
- **`apps/demo` runs device-only.** `serverUrl: null` with `initial: 'device'`, so there
  is no backend to reach and no sign-in: every visitor gets an account whose key lives in
  their own browser, seeds their own copy of the garden, and owns it. `adapter-static`
  and the hand-maintained Cloudflare deploy are unchanged.

  The seeded profile's row id is the device account's id rather than a fixed string.
  Policies read the session's account id as the caller, so a profile under any other id
  would own nothing the visitor could write to; that also retires `profileIdOverride`,
  since the session now reports the right user on its own. The seed is written in one
  transaction, in an order derived from the generated `one:` relations, and is skipped
  when the garden is already in the store, so a reload keeps whatever the visitor did.

- `@triplit/*` is gone from every `package.json`. `packages/models/triplit/` and
  `apps/web/src/lib/data/triplit.ts` were already removed.

#### Finding: `<JazzProvider session>` takes `startJazzClient`, not `createJazzClient`

`createJazzClient` returns `Promise<JazzSession>`; the provider's `session` prop takes a
`JazzSession`. Both apps were handing it the promise, which typechecks under
svelte-check 3.8.6 (it does not check component props this closely) and would have
failed the moment either app was opened. `startJazzClient` returns the session at once
and reports progress through `getSnapshot()`, which is what the provider's `loading`
snippet renders from.

The cost is that `session.db` throws while the status is `starting` or `transitioning`,
so anything reading a Db outside the component tree has to wait for the session to
settle first - `apps/web`'s `jazzDb()` subscribes until the status leaves those two and
then lets `db` raise its own error if there is no usable client.

#### Finding: the dev server's WASM 404 needed the planned `optimizeDeps.exclude`

The two lines this document has recorded since the beta.6 spike (above) were never
actually added to either app. Without them Vite pre-bundles wasm-bindgen's glue into
`node_modules/.vite/deps/`, which rewrites its `new URL('jazz_wasm_plain_bg.wasm',
import.meta.url)` to the deps directory without copying the binary there; the dev server
answers with `adapter-static`'s `404.html` and WebAssembly refuses the `text/html`
response. Both `apps/demo` and `apps/web` carry the exclude now. Production builds were
never affected, which is why a green `pnpm build` hid it.

#### Finding: Jazz validates `uuid` id columns, so readable seed ids had to go

Triplit accepted any string as a row id, and the seeds used readable ones - `'garden'`,
`'rectangle1'`, `'lettuce-growing'`, `'west-coast-seeds'`. Jazz declares these columns
`uuid` and rejects anything else on **both insert and query** (`invalid uuid garden`,
raised from the native codec while encoding a query predicate), so the demo died on its
first read before it wrote anything.

The readable keys are now derivation inputs rather than ids: `seedUuid(key)` in
`packages/models/src/utils/seedUuid.ts` maps one to a UUIDv5 under a fixed namespace,
which adds the `uuid` dependency to `packages/models`. Stable ids are a requirement, not
a nicety - `defaultCultivarRows` re-seeds the same 1313 rows by id, and cultivars have no
slug to match on instead. A `seedUuid` unit test covers determinism and asserts the
catalogue's ids are distinct.

`DEFAULT_CULTIVAR_COLLECTION_ID` served as both id and slug and had to split:
`DEFAULT_CULTIVAR_COLLECTION_SLUG` stays `'west-coast-seeds'`, which is what
`GardenController.create` looks the collection up by, and the id derives from it. This is
the same id/slug split already recorded as a finding for gardens, reaching the cultivar
collection.

#### Finding: a `Date` in a `json()` column reads back a string, and the typed view lies

The verdagraph demo threw `frostDate.getMonth is not a function` from
`planner/plantingWindows.ts` on open. A `Date` written into `environments.attributes`
comes back as `"2026-04-15T00:00:00.000Z"`, and `asEnvironment` is a cast
(`row as Environment`), not a parse, so the value is typed `Date` and is a string. The
typecheck, the build and the domain harness were all green throughout.

Fixed by storing a frost date as `{ month, day }` rather than a `Date`, which is the
shape the data always was: a frost recurs annually, so `frostDateOffset` already
discarded the year and documented that it used only the month and day. The `Date` was
also carrying a timezone it had no business carrying - local midnight written in one zone
and read in another lands on the previous day, and a garden's members are not in one
zone. A day-of-year ordinal was considered and rejected: day 105 is April 15 in 2026 and
April 14 in 2028, so it reintroduces the year dependence it was meant to remove.

The general rule, now recorded on the schema: **only JSON-native shapes belong in a
`json()` column**, because the typed view is a cast rather than a parse, so anything JSON
cannot represent reads back as something other than its declared type and nothing
complains. Keeping the stored shape JSON-native is what lets `asEnvironment` stay a cast
and stay consistent with `asCultivar`, rather than one of them parsing and the other not
(parsing would also mean running Zod over all 1313 cultivars on every read).

The other three `json()` columns - `cultivars.attributes`, `plants.cultivarAttributes`
and `observations.data` - carry no dates today. `z.date()` inside a JSON-backed schema
occurred in exactly this one place.

- Done: the seed set inserts and reads back - 1313 cultivars, 6 plants and 100
  plant-slice rows against a real backend, with the garden query that originally threw
  now returning its row. Frost dates round-trip unchanged and the planner places
  lettuce's windows on Apr 1 - May 6 and Sep 2 - Oct 18, exactly its offsets from the
  stored Apr 15 and Nov 1.
- Confirmed in a browser: the demo loads, seeds, and create and modify both persist
  across a refresh. `wait({ tier: 'global' })` does resolve in device-only mode, so the
  durability-tier question below is an `apps/web` concern only.
- Not done: the rest of a browser test. Device-account sign-in and the seed writing
  through the **policies** (the probes above used backend authority, which no policy
  applies to) are still verified only by construction. Two interaction questions are
  open: planting-area resize handles not appearing in the workspace editor, and plant
  drag in the verdagraph demo. Both are gated on `editable && selected`, so neither is
  confirmed as a defect yet.

### Phase 5: hand-rolled auth to Better Auth

**Jazz documents this as a first-party integration** at
`jazz.tools/docs/setup/auth/better-auth`: Better Auth keeps its users, sessions and
accounts _in Jazz_, so there is no second database. The documented wiring is a closure
cycle between the two:

```ts
export const jazz = createJazz({
	app,
	permissions,
	store: sqlite({ path: './data/jazz', blobs: files() }),
	authenticate: async (request) => {
		const session = await auth.api.getSession({ headers: request.headers });
		if (!session) return null;
		return {
			userId: session.user.id,
			expiresAt: Math.floor(session.session.expiresAt.getTime() / 1000)
		};
	}
});

export const auth = betterAuth({
	...authOptions,
	database: jazzAdapter({ db: async () => jazz.db, schema: app })
});
```

**This resolves finding #7, which is why Better Auth was rejected last time.** That
finding's blocker was that `jazzAdapter`'s `db` parameter "still just calls plain `Db`
methods with no bypass mechanism", and that the real bypass
(`JazzContext.asBackend()`) was an unexported internal blocked by the package exports
map. In beta.6, `jazz.db` is public API on `createJazz`'s result: "the backend's own
database, with backend permissions". Consequences:

- `packages/models/src/credentials/` (the spike's ported `accounts`/`accountProfiles`)
  is **deleted, not ported**. Better Auth's generated `better_auth_user`,
  `better_auth_session`, `better_auth_account`, `better_auth_verification` and
  `better_auth_jwks` tables replace it.
- The claims-gated service-JWT scheme goes entirely: no `encodeServiceToken`, no
  `session.where({'claims.role': 'service'})`, no second internal JWT. Jazz's generated
  permissions **deny all client access** to the `better_auth_*` tables, and the docs say
  "Never add allow rules for these tables."
- `apps/server/src/users/auth/tokens.ts` and all 8 `POST /users/*` handlers retire:
  Better Auth provides signup, signin, session, user update, email verification and
  password reset natively. That also disposes of the two pre-existing bugs
  `ARKTYPE_HONO_MIGRATION.md` catalogued (`decodeEmailConfirmationToken` verifying
  against `REFRESH_TOKEN_SECRET`, and `cwd`-relative handlebars template loading).
- A thin domain `profiles` table stays, keyed by the Better Auth user id, holding the
  unique searchable `username` that garden invites use.
- Email _sending_ remains the app's job, via `emailVerification.sendVerificationEmail`
  and `emailAndPassword.sendResetPassword` callbacks.
- Password hashing uses Better Auth's scrypt default. `argon2` is dropped; no legacy
  hashes exist, so no custom `verify` is needed.

The chicken-and-egg schema problem the old branch hit is now documented: use a second
generation-only config importing neither `jazz.generated.ts` nor a session, run
`@better-auth/cli generate --config ./auth-generate.ts --output
./schema-better-auth/schema.ts --yes`, then `jazz-tools generate`. Keep shared options
in an `authOptions` module so generation and runtime cannot drift. The CLI rewrites that
module wholesale, so it is not hand-edited.

**The client side is the part to budget for.** This changes the browser's auth model
from bearer access tokens to cookie sessions, so it is not just a server swap:
`apps/web`'s `accessToken.svelte.ts` and `auth.svelte.ts`, the Orval-generated client
for `/users/*`, and `apps/web/server.json` all go, replaced by `better-auth/svelte`'s
client. Needs an explicit CORS origin (not `*`) with `credentials: true`, plus
`trustedOrigins` including the dev URL, or Better Auth answers `403 INVALID_ORIGIN`. If
a token flow is wanted for some consumer later, `better-auth/plugins/bearer` and
`.../jwt` exist.

Versions: `better-auth` is at **1.7.29** (2026-11-28); the Jazz adapter declares
`~1.7.22`, which that satisfies. A `1.8.0-beta` line is already publishing, so expect
the adapter to lag. Do not enable `experimental.joins` (unsupported by the adapter).
Adding any Better Auth plugin that introduces tables means regenerating both schemas and
reseting the schema snapshot (see below).

**Phase 5 state.** In progress, as three pull requests: the server side beside the old
auth (5a), the web app's move to it (5b), and the removal of the old auth (5c).

5a adds the Better Auth tables, the `/api/auth` handler and profile creation. The old user
routes still work, and Jazz accepts either session. Checked over HTTP against the running
server with Mailpit: sign-up, verification, sign-in, password reset, sign-out, and the
old sign-up, verification and sign-in.

#### Finding: a user's Jazz account id is not their Better Auth user id

Jazz assigns its own account id to each user `authenticate` names, and policies compare
against that one. In a real sign-up the two differed, and a garden listing the user id in
`adminIds` was unreadable to its owner. So a profile's row id is what
`jazz.createAccountFor(user.id)` returns, as it already was, and not the user id as
"Decisions" says. `better_auth_user` rows still get their UUIDs from Jazz.

#### Finding: a sign-up can stop halfway

The adapter has no transactions, so the user, its credential and the profile are separate
writes. Each gap has a repair:

- **No profile.** The username is also the Better Auth user's `name`. Every new session
  checks for the profile and creates it if it is missing, so the next sign-in repairs it.
- **No credential.** The email is taken and no password works. Resetting the
  password creates the credential.

Two sign-ups racing for one username can both pass the check. The later profile takes a
suffix, so its owner can still sign in.

#### Finding: the schema CLI moved

`@better-auth/cli` is deprecated and stops at 1.4. The `auth` package, from the same
publisher, replaces it and is versioned with `better-auth`. `pnpm auth:generate` in
`apps/server` runs it.

#### Finding: emails could not be sent

`import * as handlebars` has no `compile` under Node's module loader, so the old sign-up
failed as soon as it built the email sender. Fixed in 5a with a default import.

### Phase 6: Fastify to Hono

Follow `ARKTYPE_HONO_MIGRATION.md`'s Phase A, but **after** Phase 5, because Better Auth
deletes the 8 `/users/*` routes that would otherwise be ported and then thrown away.
What remains is the app-level plumbing (cors, error handling, DI, openapi) plus a single
catch-all mount: `app.all('/api/auth/*', (c) => auth.handler(c.req.raw))`. Register it
before any other catch-all, and match Better Auth's `basePath` (`/api/auth` by default).

On prior attempts: the local `arktype-hono` branch is **an empty branch pointer**, 0
commits ahead of `0fb01ac7`, with no committed work. `origin/migrate-arktype-hono` has
real Hono code (auth middleware, cors, errors, DI, openapi) but under the old
pre-monorepo `server/` layout and 65 commits behind `main`. Mine it for patterns; do not
merge it. Note that `ARKTYPE_HONO_MIGRATION.md` targets `@hono/node-server`, so it does
not cover Phase 7's workerd constraints. Its arktype phases (B and C) are unrelated and
stay separate.

### Phase 7: Node to Cloudflare Workers

`jazzWorker` from `jazz-tools/cloudflare` with `durableObjects({ binding: env.JAZZ })`,
exporting `JazzCore` and `JazzBackend`. Hono's `app.fetch` drops straight into the slot
`jazzWorker` expects:

```ts
const worker = jazzWorker((env: Env) => {
	const jazz = createJazz({
		app,
		permissions,
		authenticate,
		store: durableObjects({ binding: env.JAZZ })
	});
	return { jazz, fetch: honoApp.fetch };
});
export const { JazzCore, JazzBackend } = worker;
export default worker;
```

Specifics gathered so far:

- **Use `durableObjects()`, not `sqlite()`.** `sqlite()` explicitly refuses to start on
  serverless hosts with no lasting disk. Jazz's Better Auth page shows `sqlite()`, but
  that is its Node example, not the Workers one.
- Needs two SQLite-backed Durable Object classes (`JAZZ` to `JazzCore`, `JAZZ_BACKEND`
  to `JazzBackend`) and optionally an R2 bucket bound as `JAZZ_BLOBS`.
- Better Auth needs `nodejs_compat` (it uses `node:crypto` and `AsyncLocalStorage`); on
  by default from compatibility date `2026-08-04`, otherwise add the flag.
- Set `advanced.ipAddress.ipAddressHeaders: ['cf-connecting-ip']`: Workers do not send
  `X-Forwarded-For`, which is Better Auth's default.
- Use `waitUntil` as `advanced.backgroundTasks.handler`, and do not await email sends
  (the docs warn about timing attacks).
- `nodemailer` goes regardless of this phase; use an HTTP email API.
- There is no `@better-auth/cloudflare` package (confirmed 404 on npm); Cloudflare
  support is configuration, not a plugin.
- Jazz flags both the Cloudflare Worker backend and `durableObjects()` `@experimental`.
  Confirm SQLite-backed Durable Objects are available on the account's plan before
  committing to this phase.

### Upgrade to `2.0.0-beta.12`

The backend API moved; nothing else did. `jazz.db` and `jazz.forReqUser(request)` are
gone, replaced by one backend client:

```ts
const client = await jazz.createClient();
const backend = client.db; // backend authority
const session = await jazz.sessionFor(request); // who sent it, or null
const asUser = await client.forUser(session); // the db as them, judged by permissions
```

`client.withAttribution(session)` keeps backend authority but stamps writes with an
identity. **This changes Phase 5**: the Better Auth adapter's `db: async () => jazz.db`
becomes `db: async () => (await jazz.createClient()).db`, held once rather than per call.

That was the whole cost of six releases: the harness setup, and nothing else. The schema
and permissions DSL, codegen output, query API and Svelte bindings were all unchanged -
`jazz:generate` reported the app files already up to date, and `packages/ui` and
`apps/web` kept their exact error counts.

### Finding: `contains` does not evaluate inside an `exists` chain that hops

The beta-era successor to finding #6. Array membership (`contains`) is silently
unsatisfiable in any `exists` chain containing a `.hop()`, in either position. Scalar
comparisons across a hop work, and the traversal itself works, so the rule compiles,
deploys and reads as correct in `jazz.permissions.json`.

Measured on an isolated three-table repro (items -> collections -> gardens) with the data
verified correct first, against a real backend over an in-memory core:

| Rule across a `.hop()`                                                           | Result                    |
| -------------------------------------------------------------------------------- | ------------------------- |
| `.hop('garden', {})`, no conditions                                              | allowed (traversal works) |
| `.hop('garden', { label: 'mine' })`, scalar literal                              | allowed                   |
| `.hop('garden', { soleAdminId: session.user })`, scalar session                  | allowed                   |
| `.hop('garden', { adminIds: contains(session.user) })`                           | **denied**                |
| `.hop('garden', { adminIds: contains(typed.uuid(...)) })`                        | **denied**                |
| `exists.gardens({ adminIds: contains(session.user) }).hop('collections', {...})` | **denied**                |

So it is not about session values, and reversing the chain so `contains` sits on the
outer `exists` does not help either. `contains` works correctly whenever no hop is
involved, which is what every other garden-scoped table relies on.

**Workaround, applied to cultivars**: a denormalized `gardenId` on `cultivars`, so
garden membership is checked one level deep (`exists gardens(id = this.gardenId,
adminIds contains session.user)`) rather than hopping through the collection. The
column must be maintained when a cultivar's collection changes garden. This matches
how the schema already denormalizes `ancestorIds`, `locationHistories.workspaceIds` and
the plant date range for query simplicity. Cultivars were the only table needing a hop,
so nothing else is affected.

Worth reporting upstream, and worth re-testing on each beta bump: if it is fixed, the
denormalized column and its maintenance can be dropped and the rule written as the
two-hop it naturally is.

**Also learned**: write policies validate references more strictly than read policies.
Matching a column against another table's ids in a write rule requires that column to be
declared as a relation (`s.rel`), and `jazz-tools generate` refuses it otherwise with a
message naming the column. Read rules accept the same comparison without the
declaration.

### Translate from the filters, never from the comments

The Triplit schema's permission comments do not reliably describe its permission
filters, so the filters are the only trustworthy source when porting a rule.

`locationHistories` is commented "Restrict location history updates to admins" and
"Restrict location histories deletes to admins", while both filters actually grant
`admin OR editor`, the same as its insert. An initial port followed the comments and
made the table admin-only on update and delete, which would have silently broken an
editor moving a plant. Enumerating every table's actual filters also turned up
`plantGroups`, which had been missed entirely.

The authoritative write roles, read from the filters: everything is `admin + editor`
except `workspaces` and `plantingAreas`, which are `admin` only.

The same caution applies to the controllers in Phase 2, which carry the same style of
descriptive comment.

### The `accounts` table is temporary

`packages/models/src/credentials/` exists only so PR 1 can drop Triplit while still
running the current JWT auth, which needs the password hashes and email/reset tokens. It
has a read rule limiting a caller to their own row and **no write rules at all**, so
clients cannot write it under any identity; the backend writes it through `jazz.db`.

The whole module is deleted when Better Auth lands, because Better Auth owns every
column in it. The adapter's `createSchema` generates a `schema-better-auth/schema.ts`
holding Better Auth's own tables (`user`, `session`, `account`, `verification`) as Jazz
tables, plus permissions denying every client read and write on each; both get spread
into `s.defineSchema({ ...betterAuth.tables, ... })` and
`definePermissions({ ...betterAuth.permissions, ... })`, and `jazz-tools generate` then
writes the app files as usual. Only the backend's adapter touches them. The mapping:

| `accounts` column                                | Better Auth's                                   |
| ------------------------------------------------ | ----------------------------------------------- |
| `passwordHash`                                   | `account.password`                              |
| `verifiedEmail`                                  | `user.email`, `user.emailVerified`              |
| `unverifiedEmailAddress`, `unverifiedEmailToken` | `verification` (the change-email flow)          |
| `passwordResetToken`                             | `verification` (the reset flow)                 |
| `isActive`                                       | `user.banned`, or a domain column on `profiles` |

`profiles` survives: it is the thin domain record (the username and anything else the
app shows), keyed by the Jazz account id so garden membership stays a
`contains session.user` check with no join. Better Auth's `user` is the identity record
beside it.

## End-state requirements

Two things must be true before PR 1 is done, beyond the phases above.

**No references to Triplit anywhere.** Not just the client calls and schemas, but
everything around them: `@triplit/*` dependencies in every `package.json`, the `dev` and
`seed` scripts in `packages/models`, `packages/models/triplit/`, `TRIPLIT_URL` and
`TRIPLIT_SERVER_TOKEN` in `apps/server/src/env.ts`, `apps/web/src/lib/data/triplit.ts`,
and the prose in `AGENTS.md`, `design/<area>/*.md` and `apps/docs`. 105 files currently
mention it; the end state is zero.

**No session-specific context left in the source.** The scaffolding and commentary that
exist only because this migration happened in stages should be gone:

- `packages/models/src/jazz/` is a temporary subtree. Phase 1 promotes it over
  `src/<domain>/schema.ts` and the directory disappears.
- `packages/models/src/verify.ts` and its `jazz:verify` script do not persist in the
  repo. They exist to prove each phase against a real backend while the port is in
  flight, and are deleted along with this document when the workstream concludes. Treat
  it as scaffolding, not as the start of a test suite.
- Comments that narrate the migration rather than the code. Anything referencing
  "Phase 0", "Phase 1", `SPIKE_NOTES.md`, finding numbers, or what an earlier draft of a
  file did belongs in this document or a commit message, not in the source. Per
  `AGENTS.md`: avoid comments that read like a changelog polluted by session context.
  The surviving comment should state the constraint itself (for example that row ids must
  be UUIDs, so the slug needs its own column) without citing where it was discovered.
- `JAZZ_BETA_MIGRATION.md` itself, deleted by PR 3.

## Verification

No test runner exists in this repo, so verification is `pnpm check-types`, `pnpm lint`,
and running the apps.

1. **Per domain, in-process**: schema and permissions deploy against a `memory()` store,
   and each ported controller runs end-to-end, including the authorization negatives
   (a viewer's update denied, a non-member unable to read a `HIDDEN` garden). This is the
   spike's `spike-verify.ts` discipline, and it is what made the alpha findings
   reproducible.
2. **`jazz-tools generate --check`** clean, wired into `check-types`.
3. **`apps/demo` in a real browser**: seeds and renders with zero console errors.
   Specifically re-run it twice against existing data, which is what caught the
   multi-visitor admin collision last time.
4. **`apps/web` in a real browser**: real login, garden route renders, a write
   round-trips. Then the finding #10 regression check: 3 s idle with no main-thread stall
   over 50 ms, and a canvas drag staying responsive.
5. **Both `pnpm dev` and `pnpm build && pnpm preview`** for `apps/web` and `apps/demo`.
   The production path specifically: it was broken on alpha.55, and is the only way to
   rule out dev-mode overhead.
6. Update `design/<area>/models.md` and their `status` frontmatter per `AGENTS.md`.

## Parked, not forgotten

**Host a repository mirror, and possibly move off GitHub.** Codeberg is the candidate.
Worth separating into two decisions: a mirror is cheap, reversible and can be set up
whenever; moving the canonical remote is not, because the CI added here, the cloud
scheduled tasks and the pull-request workflow are all GitHub-shaped. Mirror first, and
treat a move as its own piece of work with its own plan.

## Open questions

**Which durability tier application writes should await.** Still open, and unchanged by
beta.12: `WriteWaitOptions` is the same, and no API distinguishes "offline" from
"rejected" inside a wait. The controllers await `'global'` on all 18 write paths (7
workspaces, 4 plants, 3 cultivars, 2 gardens, 2 observations), which blocks forever
offline. Moving to `'local'` needs a refusal path through `onMutationError`
(`code: "permission_denied"` with a `reason`): optimistic rollback plus a way to tell the
user. `syncStatus` from `jazz-tools/svelte` is the other half, if the UI should show the
difference. Needs a decision before Phase 4 makes it visible.

- **Policy enforcement in device-only mode.** In testing, a workspace under a `HIDDEN`
  garden with empty `adminIds` was still readable by the device account that created it.
  With no server there is no independent authority, so this may be correct by design
  (creator/device authority) rather than a leak. It does not affect `apps/demo`, where
  each visitor only sees their own data, and `apps/web` gets server-side enforcement.
  Worth confirming before relying on client-side policy for anything.
- **Better Auth token expiry defaults** for email verification and password reset were
  not confirmed from the docs. Compare them against the current hand-rolled lifetimes
  before cutting over, since they are a user-visible behaviour change.
- **Durable Objects plan requirements** for Phase 7.
- `jazz-tools/dev`'s `startLocalJazzServer` still exists programmatically even though the
  `jazz-tools server` CLI command is gone. Worth a look as a lighter dev loop than
  booting all of `apps/server`.
- `planner` needs no port (pure computation, no persisted tables), as the spike
  established.
