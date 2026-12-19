import {
  CallHandler,
  Controller,
  ExecutionContext,
  Get,
  INestApplication,
  NotFoundException,
  Post,
} from '@nestjs/common';
import { APP_INTERCEPTOR, Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { of } from 'rxjs';
import request from 'supertest';
import { CACHE_ALLOW_HEADER, CacheClass, PUBLIC_MAX_AGE_SECONDS, SKIP_CACHE_HEADER } from '../../../src/core/cache/cache-class.js';
import { CachePolicy } from '../../../src/core/cache/cache-policy.decorator.js';
import { CachePolicyInterceptor } from '../../../src/core/cache/cache-policy.interceptor.js';

function contextFor(set: jest.Mock, method: string): ExecutionContext {
  return {
    switchToHttp: () => ({ getResponse: () => ({ set }), getRequest: () => ({ method }) }),
    getHandler: () => jest.fn(),
    getClass: () => jest.fn(),
  } as unknown as ExecutionContext;
}

function handlerReturning(value: unknown): CallHandler {
  return { handle: () => of(value) };
}

describe('CachePolicyInterceptor', () => {
  let reflector: { getAllAndOverride: jest.Mock };
  let interceptor: CachePolicyInterceptor;
  let set: jest.Mock;

  const run = (method: string): Promise<unknown> =>
    new Promise((resolve) => {
      interceptor.intercept(contextFor(set, method), handlerReturning({ ok: true })).subscribe(resolve);
    });

  beforeEach(() => {
    reflector = { getAllAndOverride: jest.fn() };
    interceptor = new CachePolicyInterceptor(reflector as unknown as Reflector);
    set = jest.fn();
  });

  describe('when the route declares no cache class', () => {
    beforeEach(() => {
      reflector.getAllAndOverride.mockReturnValue(undefined);
    });

    it('does not set any header', async () => {
      await run('GET');
      expect(set).not.toHaveBeenCalled();
    });

    it('passes the handler response through unchanged', async () => {
      expect(await run('GET')).toEqual({ ok: true });
    });
  });

  const ALLOW = { [CACHE_ALLOW_HEADER]: 'true' };
  const SKIP = { [SKIP_CACHE_HEADER]: 'true' };
  const PUBLIC_CONTROL = { 'Cache-Control': `public, max-age=${PUBLIC_MAX_AGE_SECONDS}` };
  const PRIVATE_CONTROL = { 'Cache-Control': 'private, no-store' };
  const NEVER = { ...SKIP, 'Cache-Control': 'no-store' };
  const WRITES = ['POST', 'PATCH', 'PUT', 'DELETE'];

  // The exact headers expected per declared class and method; anything not listed must be absent.
  const MATRIX: [CacheClass, string, Record<string, string>][] = [
    [CacheClass.Public, 'GET', { ...ALLOW, ...PUBLIC_CONTROL }],
    [CacheClass.Public, 'HEAD', { ...SKIP, ...PUBLIC_CONTROL }],
    [CacheClass.UserScoped, 'GET', { ...ALLOW, ...PRIVATE_CONTROL }],
    [CacheClass.UserScoped, 'HEAD', { ...SKIP, ...PRIVATE_CONTROL }],
    [CacheClass.Never, 'GET', NEVER],
    [CacheClass.Never, 'HEAD', NEVER],
    ...Object.values(CacheClass).flatMap((cacheClass) =>
      WRITES.map((method): [CacheClass, string, Record<string, string>] => [cacheClass, method, NEVER]),
    ),
  ];

  it.each(MATRIX)('sets exactly the expected headers for a %s route on %s', async (cacheClass, method, expected) => {
    reflector.getAllAndOverride.mockReturnValue(cacheClass);

    await run(method);

    expect(Object.fromEntries(set.mock.calls as [string, string][])).toEqual(expected);
    expect(set).toHaveBeenCalledTimes(Object.keys(expected).length);
  });
});

@CachePolicy(CacheClass.Never)
@Controller('policy')
class PolicyTestController {
  @Get('inherited.json')
  inherited(): object {
    return { ok: true };
  }

  @CachePolicy(CacheClass.Public)
  @Get('overridden.json')
  overridden(): object {
    return { ok: true };
  }

  @CachePolicy(CacheClass.Public)
  @Post('overridden.json')
  overriddenPost(): object {
    return { ok: true };
  }

  @CachePolicy(CacheClass.UserScoped)
  @Get('failing.json')
  failing(): never {
    throw new NotFoundException();
  }
}

@Controller('bare')
class BareTestController {
  @Get('index.json')
  index(): object {
    return { ok: true };
  }
}

describe('CachePolicyInterceptor (wired globally)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [PolicyTestController, BareTestController],
      providers: [{ provide: APP_INTERCEPTOR, useClass: CachePolicyInterceptor }],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('applies the controller-level class to routes without their own', async () => {
    const response = await request(app.getHttpServer()).get('/policy/inherited.json');
    expect(response.headers['x-skip-cache']).toBe('true');
    expect(response.headers['x-cache-allow']).toBeUndefined();
    expect(response.headers['cache-control']).toBe('no-store');
  });

  it('lets a route-level class override the controller-level one', async () => {
    const response = await request(app.getHttpServer()).get('/policy/overridden.json');
    expect(response.headers['x-cache-allow']).toBe('true');
    expect(response.headers['x-skip-cache']).toBeUndefined();
    expect(response.headers['cache-control']).toBe(`public, max-age=${PUBLIC_MAX_AGE_SECONDS}`);
  });

  it('never opts a HEAD request in, keeping the class Cache-Control', async () => {
    const response = await request(app.getHttpServer()).head('/policy/overridden.json');
    expect(response.headers['x-cache-allow']).toBeUndefined();
    expect(response.headers['x-skip-cache']).toBe('true');
    expect(response.headers['cache-control']).toBe(`public, max-age=${PUBLIC_MAX_AGE_SECONDS}`);
  });

  it('forces non-GET requests to the never headers even on a public route', async () => {
    const response = await request(app.getHttpServer()).post('/policy/overridden.json');
    expect(response.headers['x-cache-allow']).toBeUndefined();
    expect(response.headers['x-skip-cache']).toBe('true');
    expect(response.headers['cache-control']).toBe('no-store');
  });

  it('sets the headers on an error response thrown by the handler too', async () => {
    const response = await request(app.getHttpServer()).get('/policy/failing.json').expect(404);
    expect(response.headers['x-cache-allow']).toBe('true');
    expect(response.headers['x-skip-cache']).toBeUndefined();
    expect(response.headers['cache-control']).toBe('private, no-store');
  });

  it('sets no cache headers when no class is declared', async () => {
    const response = await request(app.getHttpServer()).get('/bare/index.json');
    expect(response.headers['x-cache-allow']).toBeUndefined();
    expect(response.headers['x-skip-cache']).toBeUndefined();
    expect(response.headers['cache-control']).toBeUndefined();
  });
});
