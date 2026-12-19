import {
  ConflictException,
  ForbiddenException,
  HttpException,
  UnauthorizedException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { ErrorCodes } from '../../../../src/core/errors/error-codes.js';

type ErrorCode = (typeof ErrorCodes)[keyof typeof ErrorCodes];

// The specific exception class a status must be thrown as; other statuses only require an `HttpException`.
const EXCEPTION_CLASSES: Record<number, new () => HttpException> = {
  403: ForbiddenException,
  409: ConflictException,
  422: UnprocessableEntityException,
};

/**
 * Asserts `promise` rejects with an `UnauthorizedException`.
 *
 * @param {Promise<unknown>} promise - The service call under test.
 * @param {string} [message] - The exact exception message, asserted when given.
 * @returns {Promise<void>} Resolves once the assertions ran.
 */
export async function expectUnauthorized(promise: Promise<unknown>, message?: string): Promise<void> {
  await expect(promise).rejects.toThrow(UnauthorizedException);

  if (message !== undefined) {
    await expect(promise).rejects.toThrow(new UnauthorizedException(message));
  }
}

/**
 * Asserts `promise` rejects with the HTTP exception of `status`, whose
 * response is exactly `{ code, message }`.
 *
 * @param {Promise<unknown>} promise - The service call under test.
 * @param {number} status - The expected HTTP status.
 * @param {ErrorCode} code - The expected error code.
 * @param {string} message - The expected error message.
 * @returns {Promise<void>} Resolves once the assertions ran.
 */
export async function expectHttpError(
  promise: Promise<unknown>,
  status: number,
  code: ErrorCode,
  message: string,
): Promise<void> {
  const error = await promise.catch((caught: unknown) => caught);

  expect(error).toBeInstanceOf(EXCEPTION_CLASSES[status] ?? HttpException);
  expect((error as HttpException).getStatus()).toBe(status);
  expect((error as HttpException).getResponse()).toEqual({ code, message });
}
