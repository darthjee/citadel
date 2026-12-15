# Verify

1. Run build, lint, the unit and e2e suites, and the integration suite through `docker-compose`. All must pass, with the suite and test counts recorded in step 1.
2. Search for the old paths; the only match allowed is the URL in `session.service.ts`:

   ```bash
   grep -rnE "auth/(session\.service|session-status\.service|token\.service|auth-response|assert-any-field-present|dummy-digest)\.(ts|js)" backend/src backend/tests docs .claude/agents AGENTS.md | grep -vE "docs/agents/(issues|plans)/"
   ```

3. Check that `git diff -M --stat origin/main` shows the six files as renames, and that the `.ts` diff holds only import and comment lines.
4. List `backend/src/auth/`: the six files are gone from the root, and `session/` (4 files) and `shared/` (2 files) exist.

## Files to Change
- None, unless a check finds a missed reference.
