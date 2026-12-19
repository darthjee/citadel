# Plan: Move core source files and specs into areas: owner

Issue: [187-move-core-source-files-and-specs-into-areas-owner.md](../../issues/187-move-core-source-files-and-specs-into-areas-owner.md)

## Overview
Move 8 source files and 9 specs from the root of `core/` into `core/owner/`, move `app.module.spec.ts` to `backend/tests/`, and update every import and path reference. Pure move, no behaviour change. This completes the `core/` layout of #182.

See [backend.md](backend.md) for the full plan.
