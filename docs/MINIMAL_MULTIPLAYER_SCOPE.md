# Minimal Multiplayer v1 — zero-recurring-cost scope

Date: 2027-01-01
Working branch: `feature/minimal-multiplayer-v1`

## Product goal

Party Game Collection is a personal/friends party-game website, not a commercial service. The target is **NT$0 / US$0 recurring platform spend**. Do not recommend or enable paid Supabase Pro, paid database branches, Vercel Pro, paid compute, or other recurring add-ons for this scope.

A one-time setup cost is acceptable only if the user explicitly approves it. Prefer free tiers and existing accounts.

## Keep only what makes a game playable together

1. Host creates a room and receives a short room code.
2. Other players enter the code and a nickname to join.
3. Everyone receives the same shared game state / current prompt.
4. Players submit the minimum required action (vote, answer, choice, or response).
5. The game advances and everyone sees the resulting state.

Use a simple polling or Supabase Realtime approach only where it is already justified by the current game implementation. Avoid adding infrastructure solely for sophistication.

## Explicitly out of scope unless a specific game cannot work without it

- Online/offline presence indicators and heartbeat infrastructure.
- Ready/unready roster and readiness confirmation.
- Host kick-player controls.
- Host pause/resume synchronization.
- Complex reconnect/session recovery beyond preserving a room code and player token where necessary.
- Late join and settlement-phase orchestration.
- Cross-game lifecycle abstractions that add more complexity than they remove.
- Paid Supabase branches or paid hosting.

A game-specific action (e.g. a vote or turn) is not optional if the game rules depend on it. Only generic platform extras are removed.

## Architecture target

- GitHub: source control and CI.
- Cloudflare Pages: preferred free frontend hosting candidate, subject to Next.js compatibility/build verification.
- Supabase Free: shared room state and database, subject to free-tier limits and inactivity pause.
- Vercel: keep the existing production deployment untouched until the Cloudflare test site is verified. Do not pay to upgrade it for this project.

No production Supabase schema/data changes and no production deployment are permitted as part of the simplification work.

## Migration and validation rules

- First inspect every game’s current room RPCs and identify the smallest working path.
- Preserve existing game rules and private information boundaries (e.g. hidden Undercover roles).
- Never remove a game-specific RPC or security check merely because it looks complex.
- Build and lint after each code change.
- Validate at least two independent browser sessions/devices for room create/join, shared prompt/state, and game action/result.
- Test the free Supabase project separately from production. Do not assume that a free project or branch has been created until verified.
- Keep the Cloudflare test deployment separate from the formal Vercel production deployment.
- If free-tier limits prevent a test, stop and report the exact blocker; do not silently create paid resources.

## Acceptance criteria

A game is considered minimally multiplayer-ready when:
- One host can create a room.
- At least one guest can join from another browser/device using the room code.
- Both sessions see the same round/question and synchronized progress.
- The game-specific action can be submitted and the result appears in both sessions.
- A refresh or temporary disconnect does not corrupt the game state (basic recovery only).
- No paid recurring resource was created or enabled.

## Delivery order

1. Inventory existing multiplayer games and RPC dependencies.
2. Identify a shared minimal room pattern and game-specific exceptions.
3. Remove generic extras only where they are not required by game rules.
4. Prepare a free-tier-compatible database migration/setup.
5. Build and lint.
6. Deploy only to the existing Cloudflare test project when safe and authorized.
7. Run two-device tests before considering any production change.


## Initial code inventory (2027-01-01)

The current app contains 11 game routes:

| Current room implementation | Games | Simplification approach |
|---|---|---|
| Shared room provider | Broken Telephone, Know Me, Ranking Chaos, Whodunit | Keep create/join, shared session read/write, private-state setup, and game-specific turn/vote rules. Remove generic readiness and kick UI/RPC dependencies. |
| Custom room RPCs | Most Likely, Undercover, Fate Wheel | Keep each game's required state/action RPCs. Remove generic readiness, kick, and presence-only heartbeat where not essential. |
| Dedicated room RPCs | Reaction Test | Keep its game-specific synchronized signal/response flow. Remove generic lobby extras where they are not required for the game. |
| Local-only placeholders | Music Quiz, Secret Mission, Time Bomb | Not currently multiplayer implementations; assess separately rather than treating them as ready. |

### Current generic extras identified

- Shared provider currently polls session state every second and calls a presence heartbeat every 15 seconds.
- Shared provider currently includes readiness reads/writes, readiness reset, and host kick controls.
- Most Likely, Undercover, Fate Wheel, and Reaction Test have additional readiness and/or kick integrations.
- The existing 502-line SQL draft combines leave, cleanup, kick, and readiness features. It is not a production migration and must not be applied as-is for the minimal scope.

### Important safety boundary

Do not remove game-specific operations such as Undercover role assignment/voting, Most Likely voting, Fate Wheel spinning, or Reaction Test signal/response synchronization. Those are gameplay, not optional room-management features. Preserve private role visibility and server-side authorization.

### Current implementation status

- The minimal-scope document and working branch exist.
- No application code has yet been simplified in this branch.
- No SQL has been applied to any database.
- No paid resource has been created.
- No deployment has been made.
