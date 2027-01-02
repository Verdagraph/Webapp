---
status: Ahead of the implementation: GardenPresence and the change marks are designed but not built.
---

# Garden - Models

```mermaid
---
title: Garden Domain Model
---
classDiagram
    Garden
    Garden --> User : refers to one or none
    Garden --> GardenMembership : composed of N
    class Garden{
        id: string
        name: string
        visibility: VisibilityEnum
        description: text
        creator: User
        isActive: bool
        adminMemberships: set of GardenMembership
        editorMemberships: set of GardenMembership
        viewerMemberships: set of GardenMembership
    }
    class GardenPresence{
        garden: Garden
        user: User
        lastSeen: date
        viewing: string
    }
    class GardenMembership{
        garden: Garden
        user: User
        role: RoleEnum
        inviter: one or none User
        status: GardenMembershipStatusEnum
        acceptedAt: date
        favorite: boolean
    }
```

# Garden

A Garden is an container model that contextualizes most other models in the application. While a Workspace is a representation of a physical space, a Garden is an environment for multiple Workspaces and a permissions system for multiple Users.

## id

A unique but readable string id should be generated for each Garden, mostly for the purposes of URLs.

## name

A Garden's name should be non-unique and able to be changed at any time.

## creator

A Garden should keep track of the User that created it, but have no reliance on this references such that if the creator is deleted, the reference is set to None and nothing changes. This mean creators sill have an admin membership and are treated as an admin.

## visibility

A Garden should be able to have these levels of visibility:

- Hidden: View permissions and up are restricted to members.
- Unlisted: Edit permissions and up are restricted to members. Anyone with a link can view, but can't be found with a search.
- Public: Edit permissions and up are restricted to members. Anyone with a link can view, and potentially find on the site without a link.

## adminMemberships, editorMemberships, and viewerMemberships

Gardens should delete themselves after a set amount of time if they have no admins, editors, or viewers. If all Admins leave, the oldest Edit GardenMembership should be promoted to Admin.

# GardenMembership

GardenMembership models provide metadata for links between User and Garden models.

## garden

A GardenMembership should refer to only one Garden.

## user

A GardenMembership should refer to only one main User.

## inviter

A GardenMembership should keep track of who created it. If the inviter and the user are the same, the inviter should be None. The deletion of the inviter should be of no consequence to the GardenMembership.

## role

A GardenMembership should be able to grant these levels of access:

- Admins:
  - Invite, demote, or revoke user memberships.
  - Change the garden attributes.
  - Add and remove Workspaces, CultivarSets.
  - Manipulate all model state.
- Edit:
  - Update most model state.
- View:
  - Restricted to read-only.

## favorite

A garden membership should be able to be marked as a favorite, so it can show up at the top of the Gardens menu

# GardenPresence

A record that a user is in a garden right now, and roughly where. It exists so
collaborators can see each other: a garden is a shared space, and editing one without
knowing who else is in it leads to two people moving the same bed.

Presence is not membership. A membership is a lasting fact about who may do what; a
presence record is a short-lived fact about who is here at this moment, and it is
expected to go stale. Nothing about access control reads it.

## user and garden

Who is present, and where. One record per user per garden, keyed so that a user's own
record is the only one they write.

## lastSeen

Refreshed while the user has the garden open. A record whose `lastSeen` is older than a
couple of minutes is treated as gone rather than deleted, so a closed laptop fades out
instead of needing a sign-off that may never arrive.

## viewing

Which part of the garden the user is looking at, such as a workspace or the planner, so
the interface can show presence where it is relevant rather than only as a count. Free
text, since the set of places grows with the application.

## Storage note

Presence is overwritten constantly and has no value as history. It is stored so that only
each record's latest version is kept, which the data layer supports for exactly this kind
of state. Without that, a heartbeat would grow history forever.

# Seeing others' changes

Separate from presence, and more important: a change someone else makes arrives live,
and the interface should make it legible rather than letting the layout move under the
user's hands.

Every record carries who last wrote it, so the interface can tell its own changes from
everyone else's. A record another user changed is marked briefly when it arrives, and the
mark fades. The planner canvas is where this matters most, since a plant moving on its own
is otherwise indistinguishable from a bug.

This is deliberately not a conflict prompt. Concurrent edits resolve themselves, and the
interface's job is to say what happened, not to ask the user to arbitrate.

## Default cultivars

When a Garden is created it also gets a CultivarCollection of its own, "Garden cultivars", which inherits the default cultivar collection (see [Cultivars](../cultivars/models.md#default-collection)). The Garden therefore starts with the default cultivars and adds its own beside them.
