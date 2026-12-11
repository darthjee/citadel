# Plan: Send the Pidgey integration slug from the backend

Issue: [137-send-the-pidgey-integration-slug-from-the-backend.md](../../issues/137-send-the-pidgey-integration-slug-from-the-backend.md)

## Overview
Add an optional `CITADEL_PLACEHOLDER_PIDGEY_INTEGRATION` setting and forward it as the `integration` field of every `pidgey-client` `send()` call, only when it is set.

See [backend.md](backend.md) for the full plan.
