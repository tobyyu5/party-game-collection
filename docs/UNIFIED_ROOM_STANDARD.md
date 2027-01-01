# Unified Room Standard — Games 01–10

## Scope

This standard applies to GAME 01 through GAME 10. GAME 11 (Time Bomb Party) remains an isolated legacy application and must not be migrated into this room system.

The standard unifies the player journey and room UI, not the gameplay rules. Each game keeps its own mechanics, content, private information model, and game-specific settings.

## Required player journey

1. **Game entry**
   - Show the game identity and a short explanation.
   - Ask for a player nickname.
   - Offer Create Room and Join Room.
   - A room invitation URL carries the room code in the `room` query parameter and opens the matching game route with the code prefilled.
2. **Room lobby**
   - Show the room code with a one-tap Copy Code action.
   - Show a game-specific invitation URL with Copy Link and native Share actions.
   - Show the player list, host identity, and connection/presence status when the backend exposes it.
   - Show the current room capacity and a clear waiting state.
3. **Game setup**
   - The host configures game-specific options after the room exists: mode, player/role counts, difficulty, question deck, rounds, or other relevant options.
   - Other players see a read-only synchronized summary of the current setup.
   - Only the host can change settings or start the game.
   - The host starts only when the game's own minimum/maximum player and configuration rules are satisfied.
4. **Gameplay**
   - Keep game-specific screens and rules.
   - Keep private answers, roles, and submissions private until the game's intended reveal phase.
   - Use server-side authorization and validation for host-only transitions and protected results.
5. **Results and replay**
   - Show the game's own result screen.
   - Host can restart or return to setup; the reset must synchronize for all players.
   - Leave-room and reconnect behavior must remain supported.

## Shared invitation behavior

- Copy Code copies the current room code.
- Copy Link copies the current route with `?room=<room-code>`.
- Share uses the device's native share sheet when available; otherwise it copies the invite URL.
- On opening an invite URL, the room code is prefilled in the join field. Joining still requires the player to enter a nickname and explicitly join.
- Do not share player tokens or private session credentials in URLs.

## Authority and synchronization

- Room membership and host identity come from the authoritative backend snapshot, not local UI state.
- Only the host may change setup or advance host-controlled phases.
- Game settings are synchronized to all room members.
- Once a round starts, settings that would invalidate the active round are locked until reset/replay.
- Optimistic revision checks or equivalent server-side concurrency protection must be retained.
- Preserve existing privacy, membership, host authorization, and phase-transition protections in the Cloudflare Worker; browser UI state is never authoritative.

## Migration notes

- GAME 01–10 use the same `RoomEntryPanel` entry form and `RoomLobbyPanel` lobby shell. The shared lobby owns the room code/invitation actions, player count, player list, host badge, and waiting/status hierarchy.
- The target multiplayer backend is a room-scoped Cloudflare Durable Object:
  - GAME 01, GAME 04, GAME 05, GAME 07, and GAME 08 use shared room/session/private-state operations.
  - GAME 02 uses the same room object with Undercover-specific role, turn, and voting transitions plus the versioned word-pair catalogue.
  - GAME 03 uses the same room object with Fate Wheel configuration, draw and spin transitions.
  - GAME 06 uses the same room object with its dedicated Reaction Test signal/response flow and authenticated WebSocket updates, alongside its separate in-person host-observation mode.
  - GAME 09 and GAME 10 remain route/specification placeholders; their gameplay rules and multiplayer requirements are not yet defined. They use the shared entry/lobby shell only and must not imply that gameplay is ready.
- The migration branch currently contains a first-pass Worker implementation and client adapter; backend parity and automated acceptance are not yet complete. The live production backend remains unchanged until a separately approved cutover.
- GAME 11 is excluded and remains standalone.

## Acceptance checklist

- [x] All ten game routes use the shared entry form and lobby shell with the same room information hierarchy.
- [ ] Room code copy works on supported mobile and desktop browsers.
- [ ] Invite URL copy works and includes the correct game route and room code.
- [ ] Native share works where supported; fallback copies the invite URL.
- [ ] Opening an invite URL prefills the correct room code.
- [ ] Host-only settings and start controls are enforced in both UI and backend.
- [ ] Settings changes are synchronized and visible to all players.
- [ ] Player presence and reconnect behavior are correct.
- [ ] Game-specific private information remains private until the intended reveal.
- [ ] Cross-device test passes for each game that supports multiplayer.
- [ ] Production build and lint pass.
- [ ] GAME 11 remains unchanged.
