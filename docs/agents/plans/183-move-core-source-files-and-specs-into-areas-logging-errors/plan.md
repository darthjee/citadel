# Plan: Move core source files and specs into areas: logging, errors

Issue: [183-move-core-source-files-and-specs-into-areas-logging-errors.md](../../issues/183-move-core-source-files-and-specs-into-areas-logging-errors.md)

## Overview

Move the 8 logging and error-handling files of `backend/src/core/` into `logging/` and `errors/`, together with their 6 specs and the console-spies helper, update every reference, and document the area-folder convention for `core/`. It is a pure move with no behaviour change.

See [backend.md](backend.md) for the full plan.
