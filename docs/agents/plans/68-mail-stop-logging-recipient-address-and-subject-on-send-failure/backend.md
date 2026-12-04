# Backend Plan: Mail: stop logging recipient address and subject on send failure

Issue: [68-mail-stop-logging-recipient-address-and-subject-on-send-failure.md](../../issues/68-mail-stop-logging-recipient-address-and-subject-on-send-failure.md)

## Overview
Introduce a pure masking helper (`maskAddress` / `maskRecipients`) in `backend/src/mail/mask-address.ts` and use it in three places:

- `NativeEmailMethod.deliver`, for the recipient-rejected message (D1);
- `MailService.#send`, for both log lines, which also gain a `template` correlation field through a new optional `origin` parameter;
- the attributes `sendEmail` and `sendEmailTemplate` hand to `#resolveSendPlan` / `#skip` (D2).

`subject` is removed from every log line. The public API, the log levels, the log messages and the guard ordering are unchanged.

## Context
The issue file (Proposal, Semantics, Resolved decisions D1/D2, Edge cases, Testing) is the source of truth for the exact mask format and the pinned edge cases. In short:

- `user@example.com` becomes `u***@example.com`. The split is at the last `@`, and the first character is taken by code point.
- `Name <addr>` is reduced to `addr` before masking.
- Anything malformed becomes `***`; the helper never throws.
- `maskRecipients` splits on `,`, trims, masks each part and joins with `, `.

The order of operations inside `#send` is load-bearing and must not change: `from`, `debug`, `#assertSendable`, `#deliver`, then `catch` → `error` → rethrow.

## Steps

- [01 — Add the masking helper](backend/01-add-mask-address-helper.md)
- [02 — Mask the native recipient-rejected message](backend/02-mask-native-rejection.md)
- [03 — Mask MailService log lines and add template correlation](backend/03-mask-mail-service-logs.md)
- [04 — Update the mail module documentation](backend/04-update-mail-docs.md)

## CI Checks
- `backend`: `docker-compose run --rm citadel_placeholder_tests yarn test` (CI job: `backend_tests`, which runs `coverage`)
- `backend`: `docker-compose run --rm citadel_placeholder_tests yarn lint` (CI job: `backend_checks`)

## Notes
- Never run `yarn` on the host; always go through `docker-compose` (CLAUDE.md boundary).
- No new dependency, no environment variable, no change to `core/logger.service.ts` or `core/log-context.ts`.
- `expect.objectContaining` cannot prove a key is absent. Assert "no `subject`" with `expect(attrs).not.toHaveProperty('subject')`, and "no raw value" with `JSON.stringify(attrs)` plus `not.toContain`, mirroring the existing body-leak assertions.
- The password-recovery listener needs no change: it logs `reason`, which D1 already masks at the source.
