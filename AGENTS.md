# Project Instructions

_Last updated: 2026-12-28_

Citadel Placeholder is a template for web applications: a NestJS backend and a React/Vite frontend, served
together through the Tent reverse proxy. It ships a ready-made lightweight account layer
(username/password, a JWT `access_token` cookie, and a rotating refresh token; users log in
directly or by approving the login from an already-logged-in device via the
device-authorization flow), plus a transactional-email module. Each project built from this template adds its own domain
on top. See [Flow](docs/agents/flow.md) for the request/data flow and
[Product Definitions](docs/agents/product.md) for what's decided vs. left to each project.

## Stack

### Backend

- Node.js, ECMAScript (ES) Modules, TypeScript (strict), NestJS
- TypeORM (Object-Relational Mapping — ORM — library, with CLI migrations)
- MySQL 9.3
- Yarn (package manager)
- Jest + `@swc/jest` + `supertest` + `@nestjs/testing` (tests and coverage)
- ESLint (linting, flat config, `typescript-eslint`)

Auth (with optional organizations), Mail and the owner-scoped Todo example ship with the
template — the domain data model is left to each project built from this template (see
[Product Definitions](docs/agents/product.md) and
[Owner Context](docs/agents/architecture/owner-context.md)). See
[Backend Architecture](docs/agents/architecture/backend.md) for the module classification
(Core/Always-on/Lazy) and inter-module communication guidelines. A new module must follow them
unless its issue or plan explicitly documents why it deviates.

### Frontend

- React 19
- Vite (build tool)
- Jasmine + c8 (tests and coverage)
- ESLint (linting)
- Yarn (package manager)

Real auth UI exists (a route-independent login/register/device-authorization modal, hash-based
routing, and a `client/` HTTP layer — see
[Frontend Architecture](docs/agents/architecture/frontend.md)); application-specific views are
added per project.

### Infrastructure

- Docker + Docker Compose
- Reverse proxy via `darthjee/tent`
- Cache warmer via `darthjee/navi-hey`

## Development

```bash
# Start the full stack (proxy + backend + frontend)
make dev-up

# Open a backend shell
make dev

# Open a test shell
make tests

# Run TypeORM migrations
make setup
```

Backend runs on port `3030`, frontend dev server on `3010`, full stack proxy on `3000`.

`docker-compose.yml` publishes no host port, so tests (`make tests`, `docker-compose run`) never
collide with other projects. `make dev-up`, `make dev` and `make setup` add
`docker-compose.ports.yml`, which publishes them on `127.0.0.1`; pass both files for any other
development command (see
[Compose files and host ports](docs/agents/architecture/infra.md#compose-files-and-host-ports)).

**Always run project commands through `docker-compose`.** Never install packages or invoke
tooling (`yarn`, `npm`, `php`, etc.) directly on the host machine. The only exception is when the
user explicitly allows running a specific command on the host — either in their message in the
current conversation, or through a standing user instruction (for example a user memory entry or
a `CLAUDE.md` override). The host may not even have the required runtime installed, and
dependencies must stay reproducible inside the project's containers. Examples:

```bash
docker-compose run --rm citadel_placeholder_fe yarn lint
docker-compose run --rm citadel_placeholder_tests yarn test
```

## Conventions

- All documentation and code comments must be written in **English**, with no exceptions — even
  when the user writes in another language.
- Backend code lives in `backend/`, frontend in `frontend/`.
- Backend source lives under `backend/src/`, one folder per module (e.g. `backend/src/auth/`),
  following the standard module structure (`<name>.module.ts`, `.controller.ts`, `.service.ts`,
  `dto/`, `entities/`, `events/`; tests live under `backend/tests/<module>/`) — see
  [Backend Architecture — Source layout](docs/agents/architecture/backend/source-layout.md).
  TypeORM migrations live under `backend/src/database/migrations/`.
- Frontend JS/JSX lives under `frontend/assets/js/`, specs under `frontend/specs/`.
- Max 300 lines per file (ESLint-enforced for backend and frontend, phpcs-enforced for the proxy),
  max complexity 10 (backend and frontend, ESLint-enforced).
- Keep backend controllers thin — business logic belongs in each module's service, not the
  controller, unless a change explicitly documents why an exception is warranted.
- The backend image family (`citadel_placeholder`, `circleci_citadel_placeholder-base`, `production_citadel_placeholder-base`) is
  **not published to Docker Hub** — built locally / in CI only. Only the frontend/proxy
  (`vite_citadel_placeholder*`) images are published.
- Citadel Placeholder has a lightweight per-user account/login — see [Flow](docs/agents/flow.md).

## Documentation

All project documentation lives under [`docs/agents/`](docs/agents/):

| File | Contents |
|------|----------|
| [Index](docs/agents/index.md) | Link-only table of contents for `docs/agents/` — fetch this first to navigate the doc set. |
| [Summary](docs/agents/summary.md) | 2-4 line abstract of each doc under `docs/agents/`, to decide whether to open the full file. |
| [Folder Structure](docs/agents/folder-structure.md) | Top-level directory layout and the role of each folder. |
| [Flow](docs/agents/flow.md) | Stub: the generic login flow; each derived project adds its own request/data flow. |
| [Architecture](docs/agents/architecture.md) | Hub page linking to per-area architecture pages (`proxy`, `frontend`, `infra`, `backend`) plus the cross-cutting modular-pattern page. |
| [Contributing](docs/agents/contributing.md) | Commit guidelines, PR standards, code organization, agent-doc size ceiling, and refactoring rules. |
| [Releasing](docs/agents/releasing.md) | Releasing with `scripts/release.sh`, releasing by hand, and recovering a run that stopped halfway. |
| [Product Definitions](docs/agents/product.md) | Stub — template-level decisions plus sections each derived project fills in. Consult before planning any issue that introduces new entities. |
| [External Tooling](docs/agents/external.md) | Hub linking full usage guides for external, project-agnostic tools (Tent, Navi, navi-hey-client). |
| [Cache Warmer](docs/agents/cache-warmer.md) | Navi setup for warming the proxy cache after release (CI and local); used by the `cache` agent. |
| [Specs](docs/agents/specs.md) | Permanent hub for feature specs: temporary, shared definitions of multi-issue features (lifecycle, conventions, active/completed list). |
| [Plans](docs/agents/plans/) | Implementation plans for ongoing or upcoming features. |
| [Issues](docs/agents/issues/) | Detailed specs for open issues. |
| [Issue Enhancement](docs/agents/issue-enhancement.md) | Checklist of concerns used by `/enhance-issue` to flesh out vague issue ideas. |

Permanent docs (everything under `docs/agents/` except `issues/`, `plans/` and active spec folders,
plus `.claude/agents/` and the root instruction files) describe current or planned behavior. They
never cite the issue, PR or commit that introduced something. Upstream issues that track a pending
external change are the exception. See the [Specs lifecycle](docs/agents/specs.md#lifecycle) for
how this applies when folding a spec.

### Issues (`docs/agents/issues/`)

Each file documents an issue in detail. Naming convention:

```
docs/agents/issues/<issue_id>_<issue_name>.md
```

### Plans (`docs/agents/plans/`)

Each plan is a directory named after the issue ID and topic, containing one or more related
files:

```
docs/agents/plans/<issue_id>_<topic>/<related_files>.md
```

### Specs (`docs/agents/specs/`)

Forward-looking designs that guide future work but are not implemented yet. Unlike issues and plans, a spec is not tied to one issue: it records the agreed direction, prerequisites, and open points for a later change. Naming convention (kebab-case topic):

```text
docs/agents/specs/<topic>.md
```

Example: `docs/agents/specs/user-authentication.md`.

A large spec may be split into an index file plus parts, in a folder named after the topic:

```text
docs/agents/specs/<topic>.md          # index: status, goal, decisions, links to each part
docs/agents/specs/<topic>/<part>.md   # one file per part
```

Every spec is listed in [`docs/agents/specs.md`](docs/agents/specs.md), the permanent specs index. Add an entry there when you create a spec, and remove it when the spec is removed.

## Specialist agents

See `.claude/agents/` for the full roster (`architect`, `backend`, `infra`, `frontend`, `proxy`,
`cache`, `security`, `data-access`, `product-owner`).

## Commit Attribution

Commit co-author trailers follow arcanum's resolved `git.omit_model_coauthor` and `git.remove_coauthors` config (check them with `/arcanum-check-config`); this overrides Claude Code's own attribution reminder for every commit, including ones written by hand.
