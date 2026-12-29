# Game 11 — Time Bomb Party

## Integration decision
- Source repository: [tobyyu5/Time-bomb](https://github.com/tobyyu5/Time-bomb)
- Source file: `index2.html`
- Integrated asset: `public/time-bomb/index.html`
- Collection route: `/games/time-bomb`
- Integration approach: preserve the legacy app as a standalone static HTML application and embed it in a full-viewport iframe. This avoids rewriting its existing game logic and synchronization behavior.

## Recovered functionality
- Six modes: 累進制、簡單倒數、隨機炸彈、命運炸彈、生存淘汰、極限挑戰.
- iPad large-screen display role.
- iPhone blind controller role.
- Hundredth-second display, progress bar, start/stop and round reset behavior.
- Web Audio beeps and explosion effect.
- Room code in URL.
- Local same-browser BroadcastChannel synchronization.
- Firebase Realtime Database REST writes, SSE listener, and polling fallback.

## Important technical boundary
The legacy app uses the Firebase endpoint hard-coded in its original source. It is independent of the planned Supabase shared platform and has not been migrated to Supabase. Keep the source isolated until a deliberate migration is planned.

## Verification still required
- Test room synchronization across separate devices and browsers.
- Confirm Firebase endpoint permissions and current availability.
- Test iOS Safari audio activation and clipboard link copying.
- Verify deployment build and public route after Vercel finishes deploying.

## Status
Integrated into the collection source tree; production behavior is not yet verified.
