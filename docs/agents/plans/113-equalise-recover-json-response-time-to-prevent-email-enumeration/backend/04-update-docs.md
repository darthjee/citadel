# Update the docs

Drop the accepted timing risk and describe the deferred issuance:

- `docs/agents/architecture/security/session-lookup-gate.md` (Non-disclosure bullet, around
  line 26): replace "**Response time is not equalised** for `recover.json` ... denied simply sits
  on the unknown side." with a sentence saying token issuance and the event run in a deferred
  task after the response, so every status does the same request-path work and a token-insert
  failure cannot change the response.
- `docs/agents/backend/routes/auth/classic-endpoints.md` (`POST /auth/recover.json`, around line
  119): replace "Response time is not equalised (see ...)" with the same point. For
  approved/pending users the token is minted and the event fired just after the response.
- `docs/agents/modules/auth.md` (`password-recovery.requested` event section, around line 345):
  the event is now fired from the deferred task, after `/auth/recover.json` has already
  responded. Keep the paragraph's existing point about mail failures.

Keep each doc under the 300-line ceiling. If `docs/agents/summary.md` or `docs/agents/index.md`
mentions the accepted timing risk, update it too.

## Files to Change
- `docs/agents/architecture/security/session-lookup-gate.md` — remove the accepted risk.
- `docs/agents/backend/routes/auth/classic-endpoints.md` — `recover.json` timing note.
- `docs/agents/modules/auth.md` — event timing.
