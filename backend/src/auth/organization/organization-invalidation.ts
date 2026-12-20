import type { Request } from 'express';
import { parseOrgId } from '../../core/owner/parse-org-id.js';

const ORGANIZATIONS_LIST_PATH = '/orgs.json';

/**
 * Paths invalidated by `POST /orgs.json`: only the caller-facing organization list.
 * Never `/orgs`, whose recursive clear would wipe every organization's tree.
 * @returns {string[]} `['/orgs.json']`.
 */
export function organizationCreateInvalidation(): string[] {
  return [ORGANIZATIONS_LIST_PATH];
}

/**
 * Paths invalidated by `PATCH /orgs/:orgId.json`: the organization list and the
 * renamed organization's own document. `:orgId` is parsed strictly, as
 * `OwnerContextGuard` does; when parsing fails (a request that can't reach a
 * 2xx anyway) only the list is returned. Never `/orgs`.
 * @param {Request} request - The rename request, carrying the raw `:orgId`.
 * @returns {string[]} `['/orgs.json', '/orgs/<orgId>.json']`, or `['/orgs.json']`.
 */
export function organizationRenameInvalidation(request: Request): string[] {
  return listAndOrganizationPaths(request);
}

/**
 * Paths invalidated by a membership or role write under `/orgs/:orgId/members`:
 * the organization list and the organization's own document (both carry the
 * caller's role). Every membership or role write must declare
 * `InvalidatesPaths(organizationMembershipInvalidation)` — the invalidation
 * coverage spec compares the builder by reference. `:orgId` is parsed strictly;
 * when parsing fails only the list is returned. Never `/orgs`.
 * @param {Request} request - The membership write request, carrying the raw `:orgId`.
 * @returns {string[]} `['/orgs.json', '/orgs/<orgId>.json']`, or `['/orgs.json']`.
 */
export function organizationMembershipInvalidation(request: Request): string[] {
  return listAndOrganizationPaths(request);
}

function listAndOrganizationPaths(request: Request): string[] {
  try {
    const orgId = parseOrgId(request.params?.orgId);

    return [ORGANIZATIONS_LIST_PATH, `/orgs/${orgId}.json`];
  } catch {
    return [ORGANIZATIONS_LIST_PATH];
  }
}
