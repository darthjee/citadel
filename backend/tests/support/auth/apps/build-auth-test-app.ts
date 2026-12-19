import { DynamicModule, INestApplication, Type, ValidationPipe } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { JwtModule } from '@nestjs/jwt';
import { ScheduleModule } from '@nestjs/schedule';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { AuthModule } from '../../../../src/auth/auth.module.js';
import { AccountEditLockout } from '../../../../src/auth/entities/account-edit-lockout.entity.js';
import { AuthorizationRequest } from '../../../../src/auth/entities/authorization-request.entity.js';
import { OrganizationMembership } from '../../../../src/auth/entities/organization-membership.entity.js';
import { Organization } from '../../../../src/auth/entities/organization.entity.js';
import { PasswordRecoveryRequest } from '../../../../src/auth/entities/password-recovery-request.entity.js';
import { PasswordResetToken } from '../../../../src/auth/entities/password-reset-token.entity.js';
import { RefreshToken } from '../../../../src/auth/entities/refresh-token.entity.js';
import { User } from '../../../../src/auth/entities/user.entity.js';
import { AdminGuard } from '../../../../src/core/access/admin.guard.js';
import { JwtGuard } from '../../../../src/core/access/jwt.guard.js';
import { SESSION_LOOKUP } from '../../../../src/core/access/session-lookup.js';
import { CacheInvalidationInterceptor } from '../../../../src/core/cache/cache-invalidation.interceptor.js';
import { CachePolicyInterceptor } from '../../../../src/core/cache/cache-policy.interceptor.js';
import { HttpExceptionFilter } from '../../../../src/core/errors/http-exception.filter.js';
import { LoggingModule } from '../../../../src/core/logging/logging.module.js';
import { OriginGuard } from '../../../../src/core/origin/origin.guard.js';
import { OwnerContextGuard } from '../../../../src/core/owner/owner-context.guard.js';
import {
  createInMemoryOrganizationRepos,
  type InMemoryMembershipRepo,
  type InMemoryOrganizationRepo,
} from '../doubles/in-memory-organization-repos.js';
import { createInMemoryRepo } from '../doubles/in-memory-repo.js';
import { InMemorySessionLookup } from '../doubles/in-memory-session-lookup.js';

export interface BuildAuthTestAppOptions {
  adminGuard?: boolean;
  ownerContextGuard?: boolean;
  registerDefaultUser?: boolean;
  configOverrides?: Record<string, string>;
  controllers?: Type<unknown>[];
  imports?: Array<Type<unknown> | DynamicModule>;
  repoOverrides?: Array<[entity: Type<unknown>, repo: unknown]>;
}

export interface BuildAuthTestAppResult {
  app: INestApplication;
  userRepo: ReturnType<typeof createInMemoryRepo<User>>;
  refreshTokenRepo: ReturnType<typeof createInMemoryRepo<RefreshToken>>;
  passwordResetTokenRepo: ReturnType<typeof createInMemoryRepo<PasswordResetToken>>;
  passwordRecoveryRequestRepo: ReturnType<typeof createInMemoryRepo<PasswordRecoveryRequest>>;
  authorizationRequestRepo: ReturnType<typeof createInMemoryRepo<AuthorizationRequest>>;
  accountEditLockoutRepo: ReturnType<typeof createInMemoryRepo<AccountEditLockout>>;
  organizationRepo: InMemoryOrganizationRepo;
  membershipRepo: InMemoryMembershipRepo;
}

// Builds a fresh app instance wired the same way across every auth e2e spec
// file: registers `ConfigModule`, `EventEmitterModule`, `ScheduleModule` (needed by
// `AuthModule`'s `AuthCleanupService`), `JwtModule`,
// `LoggingModule`, `AuthModule`, the `APP_GUARD`/`OriginGuard` provider (first,
// as in `AppModule`, so CSRF rejections answer `403` before authentication),
// the `APP_GUARD`/`JwtGuard` provider, and the
// `APP_INTERCEPTOR`/`CachePolicyInterceptor` provider (so `@CachePolicy()`-annotated
// routes still get their cache headers/`Cache-Control` set, as under the real `AppModule`),
// the `APP_INTERCEPTOR`/`CacheInvalidationInterceptor` provider (so writes emit
// `X-Cache-Invalidate`, as under the real `AppModule`),
// and the `APP_FILTER`/`HttpExceptionFilter` provider (so error responses use
// the standard error body, as under the real `AppModule`);
// overrides the `User`, `RefreshToken`, `PasswordResetToken`, `PasswordRecoveryRequest`,
// `AuthorizationRequest`, and `AccountEditLockout` repository tokens with fresh
// `createInMemoryRepo()` instances, and the `Organization`/`OrganizationMembership`
// tokens with `createInMemoryOrganizationRepos()` (sharing a fake transaction manager); overrides `SESSION_LOOKUP` with an
// `InMemorySessionLookup` over the user/refresh-token repos' live rows (the
// real `SessionService` join cannot run on the in-memory repos), so
// `JwtGuard`'s session gate sees logouts, revocations and row edits made by
// the spec; and registers the `darthjee` test user via
// `POST /auth/register.json`.
//
// Options (defaults preserve the behavior described above):
// - `adminGuard: true` also registers the `APP_GUARD`/`AdminGuard` provider,
//   after `JwtGuard` (order matters: `JwtGuard` must run first so
//   `AdminGuard` sees the authenticated user).
// - `ownerContextGuard: true` also registers the `APP_GUARD`/`OwnerContextGuard`
//   provider, last (after `JwtGuard`/`AdminGuard`, as in `AppModule`), backed by
//   the real `OrganizationService` over the in-memory organization repos.
// - `registerDefaultUser: false` skips registering the `darthjee` user, for
//   specs that register their own users.
// - `configOverrides` (non-empty) overrides `ConfigService` with a plain
//   `{ get }` stub reading from it — used by the rate-limiting/abuse-hardening
//   tests to exercise non-default limits without env-var plumbing (every real
//   consumer only ever calls `.get(key)`). When empty, the real `ConfigService`
//   is kept.
// - `controllers` registers extra (throwaway) controllers on the test module.
// - `imports` imports extra feature modules (e.g. `TodoModule`) next to `AuthModule`.
// - `repoOverrides` overrides `getRepositoryToken(entity)` with the given (in-memory) repo, for
//   the extra modules' entities.
export async function buildAuthTestApp({
  adminGuard = false,
  ownerContextGuard = false,
  registerDefaultUser = true,
  configOverrides = {},
  controllers = [],
  imports = [],
  repoOverrides = [],
}: BuildAuthTestAppOptions = {}): Promise<BuildAuthTestAppResult> {
  const userRepo = createInMemoryRepo<User>();
  const refreshTokenRepo = createInMemoryRepo<RefreshToken>();
  const passwordResetTokenRepo = createInMemoryRepo<PasswordResetToken>();
  const passwordRecoveryRequestRepo = createInMemoryRepo<PasswordRecoveryRequest>();
  const authorizationRequestRepo = createInMemoryRepo<AuthorizationRequest>();
  const accountEditLockoutRepo = createInMemoryRepo<AccountEditLockout>();
  const { organizationRepo, membershipRepo } = createInMemoryOrganizationRepos();

  const moduleBuilder = Test.createTestingModule({
    imports: [
      ConfigModule.forRoot({ isGlobal: true }),
      EventEmitterModule.forRoot(),
      ScheduleModule.forRoot(),
      JwtModule.register({ global: true, secret: 'test-secret', signOptions: { expiresIn: '15m' } }),
      LoggingModule,
      AuthModule,
      ...imports,
    ],
    controllers,
    providers: [
      { provide: APP_GUARD, useClass: OriginGuard },
      { provide: APP_GUARD, useClass: JwtGuard },
      ...(adminGuard ? [{ provide: APP_GUARD, useClass: AdminGuard }] : []),
      ...(ownerContextGuard ? [{ provide: APP_GUARD, useClass: OwnerContextGuard }] : []),
      { provide: APP_INTERCEPTOR, useClass: CachePolicyInterceptor },
      { provide: APP_INTERCEPTOR, useClass: CacheInvalidationInterceptor },
      { provide: APP_FILTER, useClass: HttpExceptionFilter },
    ],
  })
    .overrideProvider(getRepositoryToken(User))
    .useValue(userRepo)
    .overrideProvider(getRepositoryToken(RefreshToken))
    .useValue(refreshTokenRepo)
    .overrideProvider(getRepositoryToken(PasswordResetToken))
    .useValue(passwordResetTokenRepo)
    .overrideProvider(getRepositoryToken(PasswordRecoveryRequest))
    .useValue(passwordRecoveryRequestRepo)
    .overrideProvider(getRepositoryToken(AuthorizationRequest))
    .useValue(authorizationRequestRepo)
    .overrideProvider(getRepositoryToken(AccountEditLockout))
    .useValue(accountEditLockoutRepo)
    .overrideProvider(getRepositoryToken(Organization))
    .useValue(organizationRepo)
    .overrideProvider(getRepositoryToken(OrganizationMembership))
    .useValue(membershipRepo)
    .overrideProvider(SESSION_LOOKUP)
    .useValue(new InMemorySessionLookup(userRepo.rows, refreshTokenRepo.rows));

  repoOverrides.forEach(([entity, repo]) => {
    moduleBuilder.overrideProvider(getRepositoryToken(entity)).useValue(repo);
  });

  if (Object.keys(configOverrides).length > 0) {
    moduleBuilder.overrideProvider(ConfigService).useValue({ get: (key: string) => configOverrides[key] });
  }

  const moduleRef = await moduleBuilder.compile();

  const app = moduleRef.createNestApplication();
  app.use(cookieParser());
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  await app.init();

  if (registerDefaultUser) {
    await request(app.getHttpServer())
      .post('/auth/register.json')
      .send({ username: 'darthjee', email: 'darthjee@example.com', password: 'my-password' });
  }

  return {
    app,
    userRepo,
    refreshTokenRepo,
    passwordResetTokenRepo,
    passwordRecoveryRequestRepo,
    authorizationRequestRepo,
    accountEditLockoutRepo,
    organizationRepo,
    membershipRepo,
  };
}
