# Plan: Move `mail` backend tests to `backend/src/tests/mail/`

Issue: [142-move-mail-backend-tests-to-backend-src-tests-mail.md](../../issues/142-move-mail-backend-tests-to-backend-src-tests-mail.md)

## Overview
This plan moves `backend/src/mail/tests/` to `backend/src/tests/mail/` as a pure test move (part of epic #140).
It rewrites the relative imports, fixes the one templates path built from `__dirname`, and updates the docs
that point at the old paths. The backend agent owns the whole change, following #141's precedent.

See [backend.md](backend.md) for the full plan.
