# Infra Plan: Enforce the 300-line file ceiling for the proxy automatically

Main plan: [plan.md](plan.md)

## Shared contracts

- Job name: `proxy_lint`.
- Image: `darthjee/tent-test:1.4.0`, the same image and version as the docker-compose `proxy_lint` service and the `proxy_extension_tests` job. It already ships phpcs and `slevomat/coding-standard` under `vendor/` in its working directory.
- Command: `vendor/bin/phpcs --standard=<checkout>/phpcs.xml`. `phpcs.xml`'s `<file>` entries are relative to the ruleset's own directory, so the repo root (with `phpcs.xml` and `proxy/`) must be checked out as-is. Non-zero exit fails the job.
- proxy owns the content of `phpcs.xml` (it adds the file-length rule); this job just runs it.

## Implementation Steps

### Step 1 — Add the `proxy_lint` job

In `.circleci/config.yml`, under `jobs:`, add `proxy_lint` next to `proxy_extension_tests` (line 201), modelled on it:

```yaml
  # PSR-12 and the 300-line file ceiling for proxy PHP (ruleset: root phpcs.xml), mirroring the
  # docker-compose proxy_lint service.
  proxy_lint:
    docker:
      - image: darthjee/tent-test:1.4.0
    working_directory: /home/app/app
    steps:
      - checkout:
          path: /tmp/checkout
      - run:
          name: PHPCS
          command: vendor/bin/phpcs --standard=/tmp/checkout/phpcs.xml
```

Confirm that `vendor/bin/phpcs` resolves from `/home/app/app`, the same way `vendor/bin/phpunit` does in `proxy_extension_tests`. Also update the "Minimal bootstrap CI" comment if it lists the jobs.

### Step 2 — Wire it into the workflow

- Add `- proxy_lint:` with `filters: *all_tags` right after `- proxy_extension_tests:` (around line 47).
- Add `proxy_lint` to every `requires` list that contains `proxy_extension_tests`: `build-and-release` (around line 59), `upload_proxy_files` (line 68) and `upload_fe_files` (around line 77). This way a lint failure blocks releases, like the other lint jobs.

## Files to Change

- `.circleci/config.yml` — new `proxy_lint` job, its workflow entry, and the added `requires` dependencies.

## CI Checks

- `.circleci/config.yml`: validate with `circleci config validate` if available through docker. Otherwise check that the job runs green on the PR (CI job: `proxy_lint`).

## Notes

- `.claude/agents/infra.md` lists `proxy_lint` with a stale image tag (`darthjee/tent-test:0.10.4`; docker-compose uses `1.4.0`). Fix that row while there, since it describes the same service.
- If proxy's `phpcs.xml` change has not landed yet when this job first runs, the job still passes (PSR-12 only, and the current tree is clean).
