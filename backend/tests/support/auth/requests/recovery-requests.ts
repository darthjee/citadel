import { INestApplication } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import request from 'supertest';
import { UserStatus } from '../../../../src/auth/entities/user.entity.js';
import type { TestAppContext } from '../apps/auth.controller.e2e-test-support.js';

// Issues `POST /auth/recover.json` with `{ email }` against `app`. Returns the un-awaited supertest
// `Test`, so callers chain their own `.expect(status)`.
export function requestRecovery(app: INestApplication, email: string): request.Test {
  return request(app.getHttpServer()).post('/auth/recover.json').send({ email });
}

// Requests a password recovery for `email` and resolves with the plaintext token.
//
// Captures the plaintext token from the fired event, standing in for
// the recovery-email listener that #39 will add — this issue's own
// code never returns the plaintext token over HTTP.
export async function captureRecoveryToken(
  ctx: TestAppContext,
  email = 'darthjee@example.com',
): Promise<string> {
  const eventEmitter = ctx.app.get(EventEmitter2);
  const tokenPromise = new Promise<string>((resolve) => {
    eventEmitter.once('password-recovery.requested', (event: { token: string }) => resolve(event.token));
  });

  await requestRecovery(ctx.app, email);

  return tokenPromise;
}

// Issues `POST /auth/reset-password.json` with `{ token, password }` against `app`. Returns the
// un-awaited supertest `Test`, like `requestRecovery`.
export function resetPassword(
  app: INestApplication,
  token: string,
  password = 'brand-new-password',
): request.Test {
  return request(app.getHttpServer()).post('/auth/reset-password.json').send({ token, password });
}

// Sets the seeded (first) user's account status.
export function setUserStatus(ctx: TestAppContext, status: UserStatus): void {
  ctx.userRepo.rows[0].status = status;
}
