# Proxy Plan: Enforce the 300-line file ceiling for the proxy automatically

Main plan: [plan.md](plan.md)

## Shared contracts

- You own the root `phpcs.xml`; it stays the single ruleset that `proxy_lint` (local and CI) and Codacy read.
- infra adds a CI job named `proxy_lint` that runs `vendor/bin/phpcs --standard=<repo root>/phpcs.xml` on `darthjee/tent-test:1.4.0`. Mention it in the docs.

## Implementation Steps

### Step 1 — Add the file-length rule to `phpcs.xml`

After `<rule ref="PSR12"/>`, add:

```xml
<rule ref="SlevomatCodingStandard.Files.FileLength">
    <properties>
        <property name="maxLinesLength" value="300"/>
        <property name="includeComments" value="true"/>
        <property name="includeWhitespace" value="true"/>
    </properties>
</rule>
```

Update the ruleset `<description>` (and the leading comment if useful) to say it also enforces the 300-line file ceiling. Do not add any exclude-pattern: the limit applies to all four linted paths, integration tests included.

Verify:
- `docker-compose run --rm proxy_lint` passes on the current tree (the largest file is 286 lines).
- The rule fires: lint a temporary PHP file of more than 300 lines from outside the repo, for example by mounting a scratch folder and running `vendor/bin/phpcs --standard=/repo/phpcs.xml --sniffs=SlevomatCodingStandard.Files.FileLength /scratch`. Expect `FileTooLong` and exit code 2. Do not commit the fixture.

### Step 2 — Update the docs

- `docs/agents/architecture/proxy.md`:
  - lib "Size ceiling" paragraph (around line 75): replace "It is a review criterion, as PHPCS checks style only (an automated check is tracked in #80)" with a statement that the root `phpcs.xml` enforces it through `SlevomatCodingStandard.Files.FileLength`, counting every physical line, checked by `proxy_lint` locally, the `proxy_lint` CI job and Codacy. Keep "split by responsibility".
  - tests "Size ceiling" paragraph (around line 87): remove "and 400 per integration-test file" and "It is a review criterion, with no automated check", and say it is enforced by the same rule. Keep the split-by-behaviour guidance.
  - The PSR-12 paragraph above (around line 71): mention that CI also runs the ruleset (the `proxy_lint` job).
- `.claude/agents/proxy.md` (around lines 16 and 114): where `phpcs.xml` is described as the PSR-12 ruleset, add that it also enforces the 300-line ceiling.
- `AGENTS.md:92`: change to say the 300-line ceiling is ESLint-enforced for backend and frontend and phpcs-enforced for the proxy. Keep "max complexity 10" scoped to backend and frontend.

## Files to Change

- `phpcs.xml` — add the `SlevomatCodingStandard.Files.FileLength` rule (300 lines, comments and whitespace included) and update the description.
- `docs/agents/architecture/proxy.md` — describe the ceiling as enforced, drop the 400-line exception, mention the CI job.
- `.claude/agents/proxy.md` — note that `phpcs.xml` also enforces the ceiling.
- `AGENTS.md` — add the proxy (phpcs) to the 300-line rule.

## CI Checks

- `proxy/`: `docker-compose run --rm proxy_lint` (CI job: `proxy_lint`, added by infra; Codacy PHP_CodeSniffer)
- `proxy/extension`: `docker-compose run --rm proxy_tests` (CI job: `proxy_extension_tests`), which should be unaffected

## Notes

- Codacy is expected to support the Slevomat standard through `phpcs.xml`. On the PR, check that Codacy reports the rule rather than silently ignoring it; if it does not, note this on the PR, since local and CI enforcement still hold.
- The sniff counts from the `<?php` tag, so its count is about one below `wc -l`. This is acceptable and errs on the lenient side.
- The ESLint `max-lines: warn` gap for backend/frontend is out of scope (#128). Don't claim in `AGENTS.md` that ESLint fails the build.
