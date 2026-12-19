import { INestApplication } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import request from 'supertest';
import { hashToken } from '../../../src/core/shared/token-hash.js';
import { buildAuthTestApp, BuildAuthTestAppResult } from '../../support/auth/apps/build-auth-test-app.js';
import { flushDeferred } from '../../support/auth/services/password-reset-service.js';

// The recover.json throttle, end to end: a small configured limit, the client IP taken from
// `X-Forwarded-For` (one trusted hop), and the in-memory request log behind the guard.
const LIMIT = 2;
const REGISTERED = 'darthjee@example.com';

describe('AuthController (e2e) — recover.json throttling', () => {
  let ctx: BuildAuthTestAppResult;
  let app: INestApplication;
  let recoveryEvents: number;

  beforeEach(async () => {
    ctx = await buildAuthTestApp({
      configOverrides: {
        CITADEL_PLACEHOLDER_PASSWORD_RECOVERY_LIMIT: String(LIMIT),
        CITADEL_PLACEHOLDER_TRUSTED_PROXY_HOPS: '1',
      },
    });
    app = ctx.app;
    recoveryEvents = 0;
    app.get(EventEmitter2).on('password-recovery.requested', () => {
      recoveryEvents++;
    });
  });

  afterEach(async () => {
    await app.close();
  });

  async function recover(email: string, ip: string): Promise<request.Response> {
    const response = await request(app.getHttpServer())
      .post('/auth/recover.json')
      .set('X-Forwarded-For', ip)
      .send({ email })
      .expect(200);
    await flushDeferred();

    return response;
  }

  it('lets requests under the limit through, logging each one by hashed email', async () => {
    await recover(REGISTERED, '198.51.100.1');
    await recover(REGISTERED, '198.51.100.2');

    expect(ctx.passwordResetTokenRepo.rows).toHaveLength(LIMIT);
    expect(recoveryEvents).toBe(LIMIT);
    expect(ctx.passwordRecoveryRequestRepo.rows.map(({ emailHash, requestIp }) => [emailHash, requestIp])).toEqual([
      [hashToken(REGISTERED), '198.51.100.1'],
      [hashToken(REGISTERED), '198.51.100.2'],
    ]);
  });

  it('throttles the same email past the limit, even from a fresh IP', async () => {
    await recover(REGISTERED, '198.51.100.1');
    await recover(REGISTERED, '198.51.100.2');

    const response = await recover(REGISTERED, '198.51.100.3');

    expect(response.body).toEqual({ sent: true });
    expect(ctx.passwordResetTokenRepo.rows).toHaveLength(LIMIT);
    expect(recoveryEvents).toBe(LIMIT);
    expect(ctx.passwordRecoveryRequestRepo.rows).toHaveLength(LIMIT);
  });

  it('throttles the same IP past the limit, even for a different email', async () => {
    await recover('nobody-1@example.com', '198.51.100.1');
    await recover('nobody-2@example.com', '198.51.100.1');

    const response = await recover(REGISTERED, '198.51.100.1');

    expect(response.body).toEqual({ sent: true });
    expect(ctx.passwordResetTokenRepo.rows).toHaveLength(0);
    expect(recoveryEvents).toBe(0);
    expect(ctx.passwordRecoveryRequestRepo.rows).toHaveLength(LIMIT);
  });

  it('answers a throttled request identically for a registered and an unregistered email', async () => {
    await recover('nobody-1@example.com', '198.51.100.1');
    await recover('nobody-2@example.com', '198.51.100.1');

    const registered = await recover(REGISTERED, '198.51.100.1');
    const unregistered = await recover('nobody-3@example.com', '198.51.100.1');

    expect(registered.status).toBe(unregistered.status);
    expect(registered.text).toBe(unregistered.text);
    expect(registered.body).toEqual({ sent: true });
    expect(ctx.passwordResetTokenRepo.rows).toHaveLength(0);
    expect(recoveryEvents).toBe(0);
  });
});
