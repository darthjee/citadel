# Plan: Pidgey: mail module method registration and per-method SMTP requirements

Issue: [59-pidgey-mail-module-method-registration-and-per-method-smtp-requirements.md](../../issues/59-pidgey-mail-module-method-registration-and-per-method-smtp-requirements.md)

## Overview
Prepare `backend/src/mail/` for a second `EmailMethod`. `MailService` gains `registerMethod` and a bootstrap check. SMTP variables become required only for `native`. `NativeEmailMethod` tolerates a `null` transporter. The boot log reports the method. `MAIL_METHOD_NAMES` is not widened. All work is in the `backend` agent's scope.

See [backend.md](backend.md) for the full plan.
