# Plan: Exclude tests/ from backend coverage and record the baseline

Issue: [83-exclude-tests-from-backend-coverage-and-record-the-baseline.md](../../issues/83-exclude-tests-from-backend-coverage-and-record-the-baseline.md)

## Overview

Stop counting backend test helpers (everything under a `tests/` folder) as source in the Jest coverage report. Also produce `coverage-summary.json` without losing the `lcov` report that CI uploads to Codacy. The measured per-file coverage becomes the baseline for the rest of Epic #78. Test configuration and docs only; no production or spec file changes.

See [backend.md](backend.md) for the full plan.
