import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request, Response } from 'express';
import type { Observable } from 'rxjs';
import { CACHE_ALLOW_HEADER, CacheClass, PUBLIC_MAX_AGE_SECONDS, SKIP_CACHE_HEADER } from './cache-class.js';
import { CACHE_CLASS_KEY } from './cache-policy.decorator.js';

const READ_METHODS = new Set(['GET', 'HEAD']);

const CACHE_CONTROL_BY_CLASS: Record<CacheClass, string> = {
  [CacheClass.Public]: `public, max-age=${PUBLIC_MAX_AGE_SECONDS}`,
  [CacheClass.UserScoped]: 'private, no-store',
  [CacheClass.Never]: 'no-store',
};

/**
 * Global interceptor applying the route's (or controller's) `@CachePolicy()` class as response
 * headers before the handler runs, so errors thrown by pipes or the handler carry them too
 * (Tent only stores 2xx responses, so those are never cached):
 *
 * - `public` GET: `X-Cache-Allow` (opt-in to Tent's cache);
 * - `user-scoped` GET: `X-Cache-Allow`, plus the transitional `X-Skip-Cache` (dropped by #43);
 * - `never`, HEAD and every write: only `X-Skip-Cache`.
 *
 * `Cache-Control` (for browsers) follows the effective class. Any method other than GET/HEAD is
 * forced to the `never` class, since only reads are cacheable. HEAD keeps its declared class's
 * `Cache-Control` but is never opted in: Tent stores it under its own method folder, which
 * `X-Cache-Invalidate`'s nested-path scan (GET folders only) would miss. Routes without a
 * declared class are left untouched, so Tent does not store them (the cache-class coverage spec
 * keeps that from shipping).
 */
@Injectable()
export class CachePolicyInterceptor implements NestInterceptor {
  private readonly reflector: Reflector;

  /**
   * @param {Reflector} reflector - Reads the `@CachePolicy()` route metadata.
   */
  constructor(reflector: Reflector) {
    this.reflector = reflector;
  }

  /**
   * Sets the cache headers for the route's declared class, then delegates to the handler.
   * @param {ExecutionContext} context - The current request's execution context.
   * @param {CallHandler} next - Delegates to the remaining handler chain.
   * @returns {Observable<unknown>} The unmodified response stream.
   */
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const declared = this.reflector.getAllAndOverride<CacheClass | undefined>(CACHE_CLASS_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (declared) {
      const http = context.switchToHttp();
      const method = http.getRequest<Request>().method.toUpperCase();
      this.#applyHeaders(http.getResponse<Response>(), this.#effectiveClass(declared, method), method);
    }

    return next.handle();
  }

  #effectiveClass(declared: CacheClass, method: string): CacheClass {
    return READ_METHODS.has(method) ? declared : CacheClass.Never;
  }

  #applyHeaders(response: Response, cacheClass: CacheClass, method: string): void {
    const allowed = method === 'GET' && cacheClass !== CacheClass.Never;

    if (allowed) {
      response.set(CACHE_ALLOW_HEADER, 'true');
    }
    // `user-scoped` keeps the opt-out too until #43 (transitional).
    if (!allowed || cacheClass === CacheClass.UserScoped) {
      response.set(SKIP_CACHE_HEADER, 'true');
    }
    response.set('Cache-Control', CACHE_CONTROL_BY_CLASS[cacheClass]);
  }
}
