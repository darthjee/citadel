# Plan: Move auth specs into areas: login, session, account

Issue: [164-move-auth-specs-into-areas-login-session-account.md](../../issues/164-move-auth-specs-into-areas-login-session-account.md)

## Overview

Pure move of 25 specs from `backend/tests/auth/` into `backend/tests/auth/{login,session,account}/`
(`git mv` plus import-specifier rewrites), and update of the references in
`docs/agents/modules/auth/testing.md` to the new paths and recursive globs. No behaviour, test text
or fixture changes.

See [backend.md](backend.md) for the full plan.
