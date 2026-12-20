# Architecture — Backend — Source layout

Part of [Architecture — Backend](../backend.md).

## Layout

```
backend/src/
├── main.ts                    # boots the app: cookie-parser, global ValidationPipe, PORT
├── app.module.ts              # root module: ConfigModule, TypeOrmModule, JwtModule (global),
│                               #   EventEmitterModule, AuthModule, core providers, global
│                               #   OriginGuard + JwtGuard + OwnerContextGuard + AdminGuard,
│                               #   CachePolicy/CacheInvalidation interceptors, HttpExceptionFilter
├── core/                      # Core layer — always resident, independent of any feature module
│   ├── access/                #   access area — authentication and admin authorization
│   │   ├── jwt.guard.ts       #     global CanActivate verifying the access-token cookie
│   │   ├── public.decorator.ts #    @Public() escape hatch from the JWT guard
│   │   ├── admin.guard.ts     #     global CanActivate enforcing @AdminOnly() routes
│   │   ├── admin-only.decorator.ts # @AdminOnly() marker read by AdminGuard
│   │   ├── access-token-payload.ts # shape signed by AuthService / verified by JwtGuard
│   │   ├── current-user.decorator.ts # @CurrentUser(): injects the verified access-token payload
│   │   ├── secret-keys.ts     #     buildSecretKeys: current + previous JWT secret keys
│   │   └── session-lookup.ts  #     SESSION_LOOKUP port / SessionLookup (implemented by auth/)
│   ├── errors/                #   errors area — standard error body and codes
│   │   ├── http-exception.filter.ts #  global APP_FILTER writing the standard error body
│   │   ├── error-codes.ts     #     category/specific error codes + status → code mapping
│   │   └── locked.exception.ts #    423 Locked HttpException
│   ├── logging/               #   logging area — structured logging and request context
│   │   ├── log-context.ts
│   │   ├── logger.service.ts
│   │   ├── logging.module.ts
│   │   ├── request-context.middleware.ts
│   │   └── request-context.service.ts
│   ├── validation/            #   validation area — strict body validation and route id parsing
│   │   ├── strict-validation.pipe.ts #  @StrictBody(): strict per-parameter body validation (unknown fields → 400)
│   │   ├── string-validators.ts #    trimString / MaxCodePoints / NO_CONTROL_CHARACTERS for DTOs
│   │   └── parse-id.ts        #     parseId / ownerNotFound: strict route id parsing, uniform 404
│   ├── shared/                #   shared area — standalone utilities with no owning concern
│   │   ├── boolean-metadata.ts #    readBooleanMetadata: reads a boolean handler/class metadata flag
│   │   ├── client-request.ts  #     extractClientRequestInfo / DEFAULT_TRUSTED_PROXY_HOPS
│   │   ├── lazy-module-loader.service.ts # thin wrapper around Nest's LazyModuleLoader
│   │   ├── lockout-state.ts   #     computeLockoutState: attempt count + lockout expiry
│   │   ├── numeric-config.ts  #     getNumberConfig: numeric config value with NaN-safe fallback
│   │   └── token-hash.ts      #     hashToken: SHA-256 hex digest of opaque tokens
│   ├── cache/                 #   cache area — cache class, policy and invalidation
│   │   ├── cache-class.ts     #     CacheClass enum + cache header names + PUBLIC_MAX_AGE_SECONDS
│   │   ├── cache-policy.decorator.ts #  @CachePolicy(CacheClass.X) / CACHE_CLASS_KEY
│   │   ├── cache-policy.interceptor.ts # global APP_INTERCEPTOR setting the cache headers
│   │   ├── cache-invalidation.decorator.ts #  InvalidatesOwner / InvalidatesPaths / NoCacheInvalidation
│   │   └── cache-invalidation.interceptor.ts # global APP_INTERCEPTOR emitting X-Cache-Invalidate
│   ├── origin/                #   origin area — CORS allowlist and CSRF origin check
│   │   ├── cors-config.ts     #     buildCorsOptions: credentialed CORS allowlist, resolved once at boot
│   │   └── origin.guard.ts    #     global CanActivate rejecting cross-site mutating requests (CSRF)
│   ├── owner/                 #   owner area — owner context, organization roles, owner-scoped routes
│   │   ├── parse-org-id.ts    #     parseOrgId: strict :orgId parsing (built on parseId)
│   │   ├── org-role.ts        #     OrgRole (user < admin < owner), hasMinRole, orgRoleForbidden
│   │   ├── owner-context.ts   #     OwnerContext / OwnerScope types, ownerRole, ownerWhere, ownerSqlWhere
│   │   ├── owner-context.guard.ts # global CanActivate resolving request.ownerContext on @OwnerScoped() routes
│   │   ├── owner-scoped.decorator.ts # @OwnerScoped() / @OwnerScopedController(path)
│   │   ├── current-owner.decorator.ts # @CurrentOwner(): injects request.ownerContext
│   │   ├── min-org-role.decorator.ts # @MinOrgRole(role): a route's minimum organization role
│   │   └── organization-membership-lookup.ts # ORGANIZATION_MEMBERSHIP_LOOKUP port (implemented by auth/)
├── database/
│   ├── data-source.ts         # TypeORM DataSource config, read once from env vars (CLI + AppModule)
│   └── migrations/            # <timestamp>-<module>-<action>.ts
├── health/
│   ├── health.controller.ts   # GET /health.json (liveness) + GET /ready.json (readiness) — @Public()
│   └── health.service.ts      # readiness checks (database only)
├── auth/                      # first feature module — see docs/agents/modules/auth.md
│   ├── auth.module.ts
│   ├── auth.controller.ts
│   ├── auth.service.ts
│   ├── account/               # account area — account edits, edit lockout, registration approval
│   │   ├── account.service.ts
│   │   ├── account-edit-abuse-guard.service.ts
│   │   ├── user-update.service.ts
│   │   └── user-approval.config.ts
│   ├── admin/                 # admin area — admin user tools (search, edit, approve, deny, recovery)
│   │   ├── admin.controller.ts
│   │   └── admin.service.ts
│   ├── cleanup/               # cleanup area — scheduled cleanup of stale auth rows
│   │   └── auth-cleanup.service.ts
│   ├── device-authorization/  # device-authorization area — authorization-request flow and its abuse guard
│   │   ├── authorization-request.controller.ts
│   │   ├── authorization-request.service.ts
│   │   ├── authorization-request-abuse-guard.service.ts
│   │   ├── authorization-request-result.ts
│   │   └── authorization-request-transition.ts
│   ├── organization/          # organization area — organizations and memberships, see docs/agents/modules/auth/organizations.md
│   │   ├── organization.controller.ts # /orgs.json, /orgs/:orgId.json
│   │   ├── organization.service.ts # organizations + memberships (only membership writer)
│   │   ├── organization-invalidation.ts
│   │   └── organization-response.ts
│   ├── password-recovery/     # password-recovery area — recover/reset flow and its throttle
│   │   ├── password-reset.service.ts
│   │   └── password-recovery-abuse-guard.service.ts
│   ├── session/               # session area — token issuing, cookies, session lookup
│   │   ├── session.service.ts
│   │   ├── session-status.service.ts
│   │   ├── token.service.ts
│   │   └── auth-response.ts
│   ├── shared/                # standalone utilities with no owning feature
│   │   ├── assert-any-field-present.ts
│   │   └── dummy-digest.ts
│   ├── dto/
│   ├── entities/
│   └── events/
├── mail/                      # Mail module — always-on, general-purpose transactional email sender, no HTTP surface
│   ├── mail.module.ts
│   ├── mail.config.ts
│   ├── mail.service.ts
│   ├── mail.method.ts
│   ├── mail.tokens.ts
│   ├── render-template.ts
│   ├── template-registry.ts
│   └── templates/            # Filesystem email templates — subject.txt / body.txt / body.html per <name>/
└── todo/                      # Todo module — always-on, owner-scoped example (lists + items) — see docs/agents/modules/todo.md
    ├── todo.module.ts
    ├── todo.controller.ts     # @OwnerScopedController('todo'): /todo/... and /orgs/:orgId/todo/...
    ├── todo.service.ts        # every rule: owner scoping, uniform 404s, 409 LIST_HAS_ITEMS
    ├── todo-response.ts       # allowlist serializers
    ├── dto/
    └── entities/
```

## Area folders (auth, core)

The auth module and the core layer have outgrown a flat root, so their source is split into
areas. For auth:

- auth source files live in `backend/src/auth/<area>/`, with the same area names as
  `backend/tests/auth/<area>/`;
- the root keeps only the module, controller and service that span several areas, next to
  `dto/`, `entities/` and `events/`;
- a file used by several areas goes to the area that owns the concept; `shared/` is only for
  standalone utilities with no owning feature;
- modules that have not outgrown a flat root stay flat; area folders are for a module that has.

For `backend/src/core/`:

- core source files live in `backend/src/core/<area>/`, and their specs in
  `backend/tests/core/<area>/`;
- the areas are `access/`, `owner/`, `cache/`, `logging/`, `errors/`, `validation/`, `origin/`
  and `shared/`;
- a new core file goes into its area folder, not into the root of `core/`;
- a file used by several areas goes to the area that owns the concept; `shared/` is only for
  standalone utilities with no owning concern.

Tests live outside this tree, in `backend/tests/`, mirroring `src/` (`tests/<module>/`) — see
[Testing](testing.md).
