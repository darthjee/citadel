import { Controller, Delete, Get, Patch, Post, RequestMethod } from '@nestjs/common';
import { organizationMembershipInvalidation, organizationRenameInvalidation } from '../../../src/auth/organization/organization-invalidation.js';
import { CacheClass } from '../../../src/core/cache/cache-class.js';
import { type CacheInvalidation, InvalidatesPaths, NoCacheInvalidation } from '../../../src/core/cache/cache-invalidation.decorator.js';
import { CachePolicy } from '../../../src/core/cache/cache-policy.decorator.js';
import { MinOrgRole } from '../../../src/core/owner/min-org-role.decorator.js';
import { OrgRole } from '../../../src/core/owner/org-role.js';
import { OwnerScoped, OwnerScopedController } from '../../../src/core/owner/owner-scoped.decorator.js';
import {
  discoverControllers,
  KNOWN_CONTROLLERS,
  READ_METHODS,
  routesOf,
  type RouteEntry,
} from '../../support/core/discovery/route-discovery.js';

// Keeps cached `user-scoped` reads fresh, failing closed: **every** write (non-GET/HEAD) route in
// the app, owner-scoped or not, must declare which cached GETs it invalidates —
// `InvalidatesOwner()` (set by `@OwnerScopedController()`), `InvalidatesPaths(build)` or an
// explicit `NoCacheInvalidation()`. Membership and role writes (under `orgs/:orgId/members`) must
// use `organizationMembershipInvalidation`. Only static decorator metadata is read — no app
// bootstrap, no DB.

const MEMBERSHIP_PATH_PREFIX = 'orgs/:orgId/members';

function describeRoute(route: RouteEntry): string {
  return `${route.controller}#${route.method} ${RequestMethod[route.httpMethod]} ${route.path}`;
}

function writeRoutes(routes: RouteEntry[]): RouteEntry[] {
  return routes.filter((route) => !READ_METHODS.includes(route.httpMethod));
}

function undeclaredInvalidations(routes: RouteEntry[]): string[] {
  return writeRoutes(routes)
    .filter((route) => route.invalidation === undefined)
    .map(describeRoute);
}

function isMembershipRoute(route: RouteEntry): boolean {
  return route.mountedPaths.some((path) => path.startsWith(MEMBERSHIP_PATH_PREFIX));
}

function usesMembershipBuilder(invalidation: CacheInvalidation | undefined): boolean {
  return invalidation?.kind === 'paths' && invalidation.build === organizationMembershipInvalidation;
}

function misdeclaredMembershipWrites(routes: RouteEntry[]): string[] {
  return writeRoutes(routes)
    .filter(isMembershipRoute)
    .filter((route) => !usesMembershipBuilder(route.invalidation))
    .map(describeRoute);
}

// Fixtures proving the checks actually detect violations (never registered anywhere).
@Controller('fixture-bare')
@OwnerScoped()
@CachePolicy(CacheClass.UserScoped)
class BareOwnerScopedController {
  @Get('read.json')
  read(): void {}

  @Post('write.json')
  @MinOrgRole(OrgRole.USER)
  write(): void {}

  @Delete('remove.json')
  @MinOrgRole(OrgRole.ADMIN)
  @NoCacheInvalidation()
  remove(): void {}
}

@OwnerScopedController('fixture-declared')
class DeclaredController {
  @Post('write.json')
  @MinOrgRole(OrgRole.USER)
  write(): void {}

  @Patch('update.json')
  @MinOrgRole(OrgRole.USER)
  @NoCacheInvalidation()
  update(): void {}
}

@Controller('fixture-plain')
class PlainWriteController {
  @Get('read.json')
  @CachePolicy(CacheClass.UserScoped)
  read(): void {}

  @Post('write.json')
  write(): void {}
}

@Controller('orgs/:orgId')
class MembershipController {
  @Get('members.json')
  index(): void {}

  @Post('members.json')
  @InvalidatesPaths(organizationRenameInvalidation)
  add(): void {}

  @Patch('members/:userId.json')
  @InvalidatesPaths(organizationMembershipInvalidation)
  changeRole(): void {}

  @Delete('members/:userId.json')
  @NoCacheInvalidation()
  remove(): void {}
}

@OwnerScopedController('members')
class OwnerScopedMembersController {
  @Post('invite.json')
  @MinOrgRole(OrgRole.ADMIN)
  invite(): void {}
}

describe('cache-invalidation coverage', () => {
  let routes: RouteEntry[];

  beforeAll(async () => {
    const controllers = await discoverControllers();

    expect(controllers.map((controller) => controller.name)).toEqual(expect.arrayContaining(KNOWN_CONTROLLERS));
    routes = controllers.flatMap(routesOf);
  });

  it('discovers write routes, both owner-scoped and plain (> 0)', () => {
    const writes = writeRoutes(routes);

    expect(writes.filter((route) => route.ownerScoped).length).toBeGreaterThan(0);
    expect(writes.filter((route) => !route.ownerScoped).length).toBeGreaterThan(0);
  });

  it('declares a cache invalidation on every write route', () => {
    const undeclared = undeclaredInvalidations(routes);

    if (undeclared.length > 0) {
      throw new Error(
        `Write routes without a cache invalidation: ${undeclared.join(', ')}. ` +
          'Use @OwnerScopedController(), or add InvalidatesOwner(), InvalidatesPaths(build) or ' +
          'NoCacheInvalidation() — see docs/agents/architecture/caching.md.',
      );
    }

    expect(undeclared).toEqual([]);
  });

  it('uses organizationMembershipInvalidation on every membership write route', () => {
    const misdeclared = misdeclaredMembershipWrites(routes);

    if (misdeclared.length > 0) {
      throw new Error(
        `Membership write routes not using organizationMembershipInvalidation: ${misdeclared.join(', ')}. ` +
          'Add @InvalidatesPaths(organizationMembershipInvalidation) — see docs/agents/architecture/caching.md.',
      );
    }

    expect(misdeclared).toEqual([]);
  });

  describe('the check itself', () => {
    it('flags an undeclared owner-scoped write but not reads or NoCacheInvalidation()', () => {
      expect(undeclaredInvalidations(routesOf(BareOwnerScopedController))).toEqual([
        'BareOwnerScopedController#write POST fixture-bare/write.json',
      ]);
    });

    it('flags an undeclared write on a plain (non-owner-scoped) controller', () => {
      expect(undeclaredInvalidations(routesOf(PlainWriteController))).toEqual([
        'PlainWriteController#write POST fixture-plain/write.json',
      ]);
    });

    it('accepts @OwnerScopedController() writes and NoCacheInvalidation() overrides', () => {
      expect(undeclaredInvalidations(routesOf(DeclaredController))).toEqual([]);
    });

    it('flags membership writes using another builder or none, but not reads', () => {
      expect(misdeclaredMembershipWrites(routesOf(MembershipController))).toEqual([
        'MembershipController#add POST orgs/:orgId/members.json',
        'MembershipController#remove DELETE orgs/:orgId/members/:userId.json',
      ]);
    });

    it('flags a membership write mounted under a secondary controller prefix', () => {
      expect(misdeclaredMembershipWrites(routesOf(OwnerScopedMembersController))).toEqual([
        'OwnerScopedMembersController#invite POST members/invite.json',
      ]);
    });
  });
});
