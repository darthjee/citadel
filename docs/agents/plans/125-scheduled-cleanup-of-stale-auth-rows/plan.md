# Plan: Scheduled cleanup of stale auth rows

Issue: [125-scheduled-cleanup-of-stale-auth-rows.md](../../issues/125-scheduled-cleanup-of-stale-auth-rows.md)

## Overview
Add `@nestjs/schedule` and an hourly `AuthCleanupService` cron in the auth module. Each run deletes stale rows from five auth tables using configurable retentions (default 7 days), and never deletes a row that a rate-limit window still counts or that holds an active lock or session.

See [backend.md](backend.md) for the full plan.
