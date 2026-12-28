# Tests, compose service and CI job
Plain bash tests with a stubbed `gh` and a temporary local bare repository as `origin` (style of `clients/scripts/test/` in Pidgey). Make the poll interval and timeout overridable so tests do not sleep. Cover: usage and argument errors, dirty tree, each version stop condition, dry run, classification (pending with no checks, red, green, `Codacy*` ignored), failed query, refused confirmation, tag skip and conflict, a full run, and the bump run twice.

Add a `scripts_tests` compose service and a CircleCI job of the same name on `darthjee/circleci_node:0.3.0` (check that it has `bash` and `git`), filtered with `all_tags`, and add it to the `requires` of `build-and-release`, `upload_proxy_files` and `upload_fe_files`.

## Files to Change
- `scripts/tests/release_test.sh` — new.
- `docker-compose.yml` — `scripts_tests` service, repository mounted read-only.
- `.circleci/config.yml` — job and `requires`.
