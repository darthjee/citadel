# Plan: Move core source files and specs into areas: validation, shared

Issue: [184-move-core-source-files-and-specs-into-areas-validation-shared.md](../../issues/184-move-core-source-files-and-specs-into-areas-validation-shared.md)

## Overview
Move 9 source files and their 9 specs out of the flat roots of `backend/src/core/` and `backend/tests/core/` into new `validation/` and `shared/` area folders, then update every import, path string and doc reference. Pure move, no behaviour change.

See [backend.md](backend.md) for the full plan.
