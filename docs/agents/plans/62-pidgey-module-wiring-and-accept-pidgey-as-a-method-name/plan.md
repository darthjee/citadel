# Plan: Pidgey: module wiring and accept pidgey as a method name

Issue: [62-pidgey-module-wiring-and-accept-pidgey-as-a-method-name.md](../../issues/62-pidgey-module-wiring-and-accept-pidgey-as-a-method-name.md)

## Overview
Connect the four shipped Pidgey pieces: widen `MAIL_METHOD_NAMES` to accept `pidgey`, export `MAIL_CONFIG` from `MailModule`, add a `PidgeyModule` that builds the client, constructs `PidgeyEmailMethod` and registers it in `onModuleInit`, and import it in `AppModule`.

See [backend.md](backend.md) for the full plan.
