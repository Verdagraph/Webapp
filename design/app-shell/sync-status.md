---
status: Ahead of the implementation: designed and prototyped, not built.
---

# App Shell - Sync Status

How the application tells the user about its connection, the work it is holding, and a
write that was refused.

The application is local-first: edits are written to the device and uploaded afterwards.
Being offline is therefore an ordinary condition, not a failure, and the interface should
make that obvious rather than alarming. The whole design follows from one line: **nothing
is lost, so nothing should look lost.**

# Status pill

A single indicator in the navigation bar, derived from the sync engine's reported status.
It is a pure function of that status, so there is no separate state to keep in step.

The status the engine reports carries the link state, how many writes are waiting to
upload, when the oldest of them was made, and how many were refused.

| Condition                  | Reads                 | Tone     | Action   |
| -------------------------- | --------------------- | -------- | -------- |
| No server configured       | On this device        | quiet    | none     |
| Connecting                 | Connecting            | quiet    | none     |
| Connected, nothing waiting | Saved                 | positive | none     |
| Connected, writes waiting  | Saving N              | quiet    | none     |
| Offline, retrying          | Offline, N saved here | waiting  | none     |
| Another tab holds the data | Open in another tab   | waiting  | Use here |
| Credential refused         | Signed out            | waiting  | Sign in  |
| Sync stopped               | Sync stopped          | critical | Retry    |
| Device out of step         | Out of step           | critical | Resolve  |

## Offline is not an error

The common case is a dropped connection with work saved and queued. It is shown in a
waiting tone, never a critical one, and never uses the word failed. The client is already
retrying, so there is nothing to ask of the user and the pill carries no button: a button
that does nothing invites the user to blame themselves.

If the oldest waiting write passes a few minutes, a single line appears saying where the
work is. Silence for that long reads as a bug even when nothing is wrong.

## A button only where acting helps

Sign in, use this tab, retry, resolve. Each is a thing the user can actually do. The two
critical states are the only ones where nothing improves without them:

- **Sync stopped** is a failure retrying cannot fix.
- **Out of step** means the device and the server hold different histories, so nothing
  will sync again until it is resolved. Unsent work is deliberately kept rather than
  discarded, and the user chooses what happens to it. This is the one state worth
  interrupting for.

# Refused writes

A refused write is a different kind of event from an outage, and never shares an
affordance with one. An outage is temporary and lives in the pill until it clears; a
refusal is permanent and appears once, as a dismissable message naming what could not be
done and what would allow it.

The wording follows the distinction: a refusal says **can't**, an outage says **not yet**.

A refusal does not need undoing. A write the local policy refuses never becomes visible,
so there is no optimistic state to roll back and the user never sees something appear and
then vanish. What the interface owes them is the explanation.

In practice a refusal means the interface and the server disagreed about the user's role,
since actions the role forbids are already hidden. It is a message, not a form error.

# Writes and waiting

A write is awaited only until it is stored on the device, not until the server has
accepted it. That is what lets the application work offline at all: waiting for the
server would block every edit for as long as the connection is gone.

The cost is that the call site cannot see its own write refused, because a local wait
reports success either way. Refusals are therefore delivered out of band, through the
single handler that feeds the message above, rather than returned to the caller.

# Presence

Who else is in the garden is a related but separate concern, specified as a domain model
in _[Garden Models](../gardens/models.md)_. The shell shows it; the garden owns it.
