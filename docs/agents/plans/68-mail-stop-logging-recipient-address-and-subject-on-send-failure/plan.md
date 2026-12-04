# Plan: Mail: stop logging recipient address and subject on send failure

Issue: [68-mail-stop-logging-recipient-address-and-subject-on-send-failure.md](../../issues/68-mail-stop-logging-recipient-address-and-subject-on-send-failure.md)

## Overview
Mask the recipient address and drop the subject from every log line in `backend/src/mail/`: the pre-send `debug`, the failure `error` and the disabled-path `debug`. Template sends log the template name instead. The `native` recipient-rejected error is masked where it is thrown, so the address cannot reach the logs through `reason` either. The work is backend-only: a pure helper, three small code changes, the matching specs, and the module doc.

See [backend.md](backend.md) for the full plan.
