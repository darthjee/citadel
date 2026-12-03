# Plan: Pidgey: write the feature spec

Issue: [54-pidgey-write-the-feature-spec.md](../../issues/54-pidgey-write-the-feature-spec.md)

## Overview
Write the Pidgey feature spec under `docs/agents/specs/pidgey/` (five files, signatures only) recording the decisions of epic #53, and list it under Active specs in `docs/agents/specs.md`. Documentation only; no code changes. Also confirm the CircleCI Node.js version before the spec states the floor as met.

## Context
`backend/src/mail/` sends email through the `EmailMethod` seam with `native` (SMTP) as the only method. Epic #53 adds an always-on `backend/src/pidgey/` module supplying a second method, `pidgey`, backed by `pidgey-client` 0.1.0. All product decisions are in issue #53 and summarised in the issue file; the spec records them, fixes the signatures, and becomes the source of truth for the implementation issues #55 will create.

## Steps

- [01 — Confirm the CircleCI Node.js version](plan/01-confirm-circleci-node.md)
- [02 — Write README.md and register the spec](plan/02-readme-and-hub.md)
- [03 — Write mail-changes.md](plan/03-mail-changes.md)
- [04 — Write pidgey-module.md and security.md](plan/04-pidgey-module-and-security.md)
- [05 — Write tooling.md](plan/05-tooling.md)

## Notes
- Follow the hub conventions in `docs/agents/specs.md`: every file ends with a **Reference** section (GitHub web URLs only, never local paths) and a **Required tests** section.
- No `code_sample/` folder; signatures only, written as TypeScript snippets inside the markdown.
- The vendored client guide links to `../pidgey-api/`, which is not in the repository. Cite only `docs/agents/external/pidgey-nodejs/*.md` and note the gap in the Reference sections.
- Root instruction files and doc indexes must link to the hub, never to `specs/pidgey/` directly.
- No CI job lints markdown; there is nothing to run locally beyond proofreading links.
