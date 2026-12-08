# Issue: Enforce the 300-line file ceiling for the proxy automatically

## Description
Make the 300-line file ceiling for proxy PHP code a lint failure instead of a review criterion, using a phpcs rule that the local `proxy_lint` service, a new CI job and Codacy all read.

Spun off from #77 — "Reduce the size of proxy lib files".

## Problem
`docs/agents/architecture/proxy.md` sets a 300-line ceiling per file under `proxy/extension/lib` and `proxy/extension/tests` (400 for integration-test files). It is a review criterion only: `phpcs.xml` configures PSR-12 and sets no file-length threshold, so an oversized file is only caught when a reviewer notices it. Backend and frontend apply the same ceiling through ESLint `max-lines`.

There is also no proxy lint step in CI today: `.circleci/config.yml`'s `proxy_extension_tests` job runs PHPUnit only, and PSR-12 is checked only by Codacy and by the local `proxy_lint` service.

## Expected Behavior
- `docker-compose run --rm proxy_lint` fails when a PHP file under `proxy/extension/lib`, `proxy/extension/tests`, `proxy/dev_configuration` or `proxy/prod_configuration` exceeds 300 lines.
- A new CI job runs the same `phpcs.xml` ruleset, so the ceiling (and PSR-12) gates merges in CI, not only in Codacy.
- Codacy reads the same rule through `phpcs.xml`.
- `docs/agents/architecture/proxy.md` and `AGENTS.md` describe the proxy ceiling as enforced, not only reviewed.

## Solution
### Mechanism

Use the third-party sniff `SlevomatCodingStandard.Files.FileLength` in the root `phpcs.xml`:

```xml
<rule ref="SlevomatCodingStandard.Files.FileLength">
    <properties>
        <property name="maxLinesLength" value="300"/>
        <property name="includeComments" value="true"/>
        <property name="includeWhitespace" value="true"/>
    </properties>
</rule>
```

Why this mechanism:

- `slevomat/coding-standard` already ships in `darthjee/tent-test:1.4.0` (the `proxy_lint` image; `phpcs -i` lists `SlevomatCodingStandard`), so it needs no image or dependency change.
- It lives in `phpcs.xml`, so one ruleset feeds the local `proxy_lint`, the new CI job and Codacy.
- Alternatives rejected: a custom in-repo sniff (more code to maintain, and Codacy cannot load custom sniffs); a `wc -l` script (Codacy would not see it, and it adds a second lint path next to phpcs).
- Codacy's PHP_CodeSniffer tool supports the Slevomat standard; confirm on the PR that Codacy reports the rule (for example, that it shows up in the repository's tool patterns) rather than ignoring it.

### CI

Add a `proxy_lint` CI job on `darthjee/tent-test:1.4.0` that checks out the repo and runs `vendor/bin/phpcs --standard=<checkout>/phpcs.xml`, mirroring the docker-compose `proxy_lint` service. Add it to the workflow next to `proxy_extension_tests`, and add it to the `requires` of `upload_proxy_files`, as the other test and lint jobs are.

### Scope

- In scope: every path `phpcs.xml` lints, which are `proxy/extension/lib`, `proxy/extension/tests`, `proxy/dev_configuration` and `proxy/prod_configuration`. The configuration rule files are 84–88 lines today, and one rule for every linted path is simpler than excluding them.
- In scope: the new CI lint job, which also makes PSR-12 a CI gate for the first time. The current tree passes PSR-12, so this adds no immediate failure.
- Out of scope: backend and frontend ESLint `max-lines` is set to `warn`, so in practice it does not fail lint either. That is tracked in #128.

### Edge cases

- Line counting: `includeComments` and `includeWhitespace` set to `true` make the sniff count physical lines, matching ESLint `max-lines`' defaults and the `wc -l` wording in the docs. The sniff counts from the opening `<?php` tag, so its number comes out about one below `wc -l`. That is close enough, and it errs in the lenient direction.
- Only `.php` files are checked (`<arg name="extensions" value="php"/>`), so fixtures in other formats are not counted.
- The 400-line exception for integration tests is dropped: 300 applies to every proxy PHP file. `phpcs.xml` can configure only one limit per sniff, and keeping 400 would need a second ruleset that Codacy cannot read. The largest integration test is 181 lines today, so nothing breaks.

### Backward compatibility

#77 is closed and every proxy PHP file is already under the ceiling. The largest are `lib/middlewares/PrivateCacheGcMiddleware.php` at 286 lines and `tests/integration/private_cache_interaction/DeferralAndInvalidationTest.php` at 181. Enabling the rule fails nothing on day one; this was checked by running the trial ruleset against the current tree. phpcs reports the sniff as an error (exit code 2), so the lint run fails, as intended.

### Testing strategy

- Run `docker-compose run --rm proxy_lint` on the PR branch and confirm it passes.
- Confirm the rule fires: lint a temporary file of more than 300 lines and check for `SlevomatCodingStandard.Files.FileLength.FileTooLong` and a non-zero exit, then discard the file. Do not commit a permanent oversized fixture, because it would itself break the lint run.
- Confirm the new CI job runs and passes on the PR, and that Codacy picks up the rule.

### Performance & security

Negligible: one token-count pass per file, adding well under a second to a lint run of about 2 seconds. No runtime or proxy behaviour changes, and no new attack surface.

### Docs

- `docs/agents/architecture/proxy.md`: in both "Size ceiling" paragraphs (lib and tests), replace "a review criterion … (an automated check is tracked in #80)" / "with no automated check" with a statement that `phpcs.xml` enforces the ceiling through `SlevomatCodingStandard.Files.FileLength`, and mention the CI lint job. Remove the "400 per integration-test file" exception from the tests paragraph.
- `AGENTS.md:92` ("Max 300 lines per file … both backend and frontend, ESLint-enforced"): add the proxy (phpcs-enforced).

## Benefits
- Oversized proxy files are caught automatically, locally and in CI, instead of relying on reviewers to notice them.
- The proxy gets the same 300-line ceiling as backend and frontend, now uniform across all proxy PHP files.
- CI gains a PSR-12 gate for the proxy, which today is checked only by Codacy and locally.
