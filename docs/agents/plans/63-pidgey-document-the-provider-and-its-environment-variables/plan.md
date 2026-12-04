# Plan: Pidgey: document the provider and its environment variables

Issue: [63-pidgey-document-the-provider-and-its-environment-variables.md](../../issues/63-pidgey-document-the-provider-and-its-environment-variables.md)

## Overview
Docs-only change, owned by `architect`. It documents the `pidgey` email method that the backend ships after #59–#62. The four `CITADEL_PLACEHOLDER_PIDGEY_*` variables go into the env-var reference and `.env.dev.sample`. A new `modules/pidgey.md` page is added, and `mail.md` and the doc indexes point to it. The existing SMTP rows are corrected to say they apply to `native` only.

## Context
- Config resolver: `backend/src/pidgey/pidgey.config.ts`. It reads the variables only when email is enabled and the method is `pidgey`. Rules:
  - base URL: `https://` only, with a non-empty host; no `@`, `?`, `#`, whitespace or control characters; a path prefix is allowed;
  - token: non-blank;
  - timeout: `1` to `2147483647`, default `10000`;
  - retries: `0` to `5`, default `1`.
  Blank values count as unset, and boot throws naming every invalid variable.
- `backend/src/mail/mail.config.ts`: for an enabled, known method other than `native`, no SMTP variable is read, `EMAIL_FROM` included.
- `backend/src/pidgey/pidgey-email.method.ts`: drops `from` and redacts failures as `mail: pidgey send failed: <code> (status <n>, possiblySent <bool>)`. The status part is omitted when there is no HTTP response, and an error that is not a `PidgeyError` is reported as `UNKNOWN (possiblySent true)`.
- Folding in the rest of the spec and deleting it stays in #56.

## Steps

- [01 — Environment variable reference](plan/01-environment-variables.md)
- [02 — `.env.dev.sample`](plan/02-env-dev-sample.md)
- [03 — Pidgey module page](plan/03-pidgey-module-page.md)
- [04 — Mail pointer and doc indexes](plan/04-mail-pointer-and-indexes.md)

## Notes
- There is no CI job for docs (CI covers backend, frontend and the proxy only). Verification is the manual cross-check listed in the issue's "Required tests". Put it in the PR description as a checklist.
- Copy each name, default and range from the code, not from the spec. If the code and the spec disagree on a decision, update the spec in `docs/agents/specs/pidgey/` in the same PR.
- Never write a real or realistic-looking token anywhere.
