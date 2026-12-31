# GAME 06 — Preview Acceptance Checklist

This checklist is for the first Vercel Preview build. It is intentionally not marked complete until a real browser session has been tested.

## Before opening the preview
- [ ] Confirm the Preview deployment uses the `game-06/reaction-test-complete` branch.
- [ ] Confirm only `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` are exposed to the browser.
- [ ] Confirm the browser console and network panel do not expose a Supabase secret/service-role key.
- [ ] Confirm the deployed commit matches the branch commit intended for testing.

## Host-observation mode
- [ ] Open GAME 06 on a mobile viewport.
- [ ] Add, rename (by remove/re-add), and remove players; confirm duplicate and empty names cannot be added.
- [ ] Complete all three modes, all ten questions in each mode.
- [ ] Confirm questions 01–05 show one signal and questions 06–10 show 2, 3, 4, 5, and 6 signals.
- [ ] Confirm the host can record and correct each player's errors before confirming a question.
- [ ] Confirm cumulative ranking and the final “反應力之王” result match the recorded errors.
- [ ] Mute and unmute audio; confirm scoring and progression are unaffected.

## Phone-sync mode — two or more devices
- [ ] Device A creates a room; Device B joins using the room code.
- [ ] Confirm lobby names update on all devices and the host cannot start with fewer than two players.
- [ ] Confirm only the host can start a challenge, advance a question, or prepare the next mode.
- [ ] Confirm all devices receive the same signal and the displayed signal does not reveal the expected action.
- [ ] Confirm a correct response scores zero errors and an incorrect response scores one error.
- [ ] Confirm a no-action signal scores zero errors when the player does nothing, and one error if the player taps an action.
- [ ] Confirm a missed required response is scored once at signal finalization.
- [ ] Confirm the server rejects an early signal-finalization request before the signal deadline.
- [ ] Confirm the server rejects starting the next signal or finishing the question until the current signal has been finalized.
- [ ] Confirm duplicate signal-finalization requests are rejected and do not change scores.
- [ ] Confirm the server rejects skipped signal indices, skipped questions, and out-of-order mode transitions.
- [ ] Confirm duplicate submissions are rejected and do not add a second score.
- [ ] Confirm responses are rejected during rules screens, question transitions, and after signal finalization.
- [ ] Confirm each signal in a continuous question is independently scored.
- [ ] Confirm mode transitions show the correct rules screen to every player.
- [ ] Complete all 30 challenges and confirm final ranking on every device.

## Recovery and edge cases
- [ ] Refresh a player device during the lobby; confirm the same player session is restored.
- [ ] Refresh during an active signal before responding; confirm the active signal and remaining time are restored.
- [ ] Refresh after submitting a response; confirm private response feedback is restored and cannot be submitted twice.
- [ ] Refresh during question review and mode-result screens; confirm the correct screen and scores return.
- [ ] Disconnect and reconnect a device; confirm state refresh recovers the authoritative room state.
- [ ] Attempt to join after the host has started; confirm the join is rejected.
- [ ] Attempt to use a wrong room code or unrelated player token; confirm the RPC rejects the request.
- [ ] Confirm a room code is not treated as a public share link; it is a join credential.

## Final verification
- [ ] Test the layout at narrow phone width and desktop width.
- [ ] Check browser console for uncaught errors and failed network requests.
- [ ] Check Supabase logs for unexpected RPC errors or Realtime failures during the session.
- [ ] Record the tested commit SHA, browser/device models, and any remaining issues.
- [ ] Do not merge or publish until all blocking acceptance items pass.
