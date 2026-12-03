# Confirm the CircleCI Node.js version
`pidgey-client` needs Node.js 22.12 or later. The local `darthjee/node:0.2.1` base image ships 22.21.1, but the CircleCI jobs use `darthjee/circleci_node:0.2.1` (and `darthjee/circleci_citadel_placeholder-base:0.0.1`, built from it via `bin/image.sh`), which was not verified.

Check the Node.js version of that image (for example `docker run --rm darthjee/circleci_node:0.2.1 node --version`, or the image's `NODE_VERSION` env from `docker image inspect` after pulling). Record the result in `tooling.md` (step 05).

If it is below 22.12, open an `infra` issue under epic #53 titled along the lines of "Pidgey: raise the CircleCI Node.js image to 22.12+", state in `tooling.md` that it blocks adding the dependency, and link it there.

## Files to Change
- None directly; the outcome is written into `docs/agents/specs/pidgey/tooling.md` in step 05.
