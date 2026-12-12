# Infra Plan: Finalize single backend test root: tighten config, add layout guard, update docs

Main plan: [plan.md](plan.md)

## Shared contracts

- After `yarn build` in the builder stage, test code lives only in `src/tests`, which the backend guard spec enforces. Removing that one folder is enough.

## Implementation Steps

### Step 1 — Remove only the single test root in the production image

In `dockerfiles/production_citadel_placeholder/Dockerfile`, builder stage, replace:

```dockerfile
RUN find src -type d -name tests -exec rm -rf {} +
```

with:

```dockerfile
RUN rm -rf src/tests
```

## Files to Change

- `dockerfiles/production_citadel_placeholder/Dockerfile`: builder stage, swap the tree-wide `find` sweep for `rm -rf src/tests`.

## CI Checks

- Build the production image, for example `docker build -f dockerfiles/production_citadel_placeholder/Dockerfile .`, or the project's equivalent build command or the CircleCI release job. Then check that the final image has no `/home/node/app/src/tests`, and that `/home/node/app/dist` holds no `*.spec.js` / `*.e2e-spec.js` / `tests/` output.

## Notes

- `docs/agents/architecture/infra.md` does not mention the `find` sweep, so no infra doc change is needed. The backend agent updates the backend docs.
