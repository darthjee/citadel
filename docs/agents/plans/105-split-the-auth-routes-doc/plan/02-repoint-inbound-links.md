# Re-point inbound links

Point each inbound link at the part that holds its target, where the target is known. Links that refer to the doc as a whole keep pointing at the hub.

| Location | Today | New target |
|---|---|---|
| `docs/agents/backend/routes/admin.md:108` | `auth.md#post-authreset-passwordjson` | `auth/classic-endpoints.md#post-authreset-passwordjson` |
| `docs/agents/modules/auth.md:11` ("full per-endpoint reference … source files") | `../backend/routes/auth.md` | hub (unchanged) |
| `docs/agents/modules/auth.md:36` (pending `status.json` / login answers) | `../backend/routes/auth.md` | `../backend/routes/auth/classic-endpoints.md` |
| `docs/agents/modules/auth.md:251` ("Device-authorization routes" section) | `../backend/routes/auth.md` | `../backend/routes/auth/device-authorization-endpoints.md` |
| `docs/agents/modules/auth/user-approval.md:17` ("per-endpoint behavior and error codes", spans parts) | `../../backend/routes/auth.md` | hub (unchanged) |
| `docs/agents/modules/auth/user-approval.md:87` (the `@Public()` endpoints' status handling) | `../../backend/routes/auth.md` | `../../backend/routes/auth/classic-endpoints.md` |
| `docs/agents/backend/routes.md:6` | `routes/auth.md` | hub (unchanged) |

Line numbers are from `main` when this plan was written. Find each link by its text, not its line number.

## Files to Change
- `docs/agents/backend/routes/admin.md`: rewrite the reset-password anchor link.
- `docs/agents/modules/auth.md`: re-point lines 36 and 251.
- `docs/agents/modules/auth/user-approval.md`: re-point line 87.
