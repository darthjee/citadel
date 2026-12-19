import { Body, Controller, Delete, HttpCode, HttpStatus, Patch, Post, Req, Res } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request, Response } from 'express';
import { AccountService } from './account/account.service.js';
import { AuthService } from './auth.service.js';
import { respondWithSession } from './session/auth-response.js';
import { SessionStatusService } from './session/session-status.service.js';
import type { AccessTokenPayload } from '../core/access/access-token-payload.js';
import { CacheClass } from '../core/cache/cache-class.js';
import { NoCacheInvalidation } from '../core/cache/cache-invalidation.decorator.js';
import { CachePolicy } from '../core/cache/cache-policy.decorator.js';
import { CurrentUser } from '../core/access/current-user.decorator.js';
import { Public } from '../core/access/public.decorator.js';
import { LoginDto } from './dto/login.dto.js';
import { RecoverDto } from './dto/recover.dto.js';
import { RefreshTokenDto } from './dto/refresh-token.dto.js';
import { RegisterDto } from './dto/register.dto.js';
import { ResetPasswordDto } from './dto/reset-password.dto.js';
import { UpdateAccountDto } from './dto/update-account.dto.js';
import { DEFAULT_TRUSTED_PROXY_HOPS, extractClientRequestInfo } from '../core/shared/client-request.js';

const ACCESS_TOKEN_COOKIE = 'access_token';

/**
 * Auth module routes — thin, delegating all business logic to
 * `AuthService` (and `status` to `SessionStatusService`). `login`/`register`/`refresh`/`logout`/`status` are all
 * `@Public()`: the first four exist precisely to establish or renew
 * credentials, and `status` exists to let an already-logged-out client
 * check its session without one — so all of them must stay reachable
 * without an already-valid access token. `@CachePolicy(CacheClass.Never)` is
 * applied once at the controller level so Tent's proxy never caches — and
 * cross-serves — a login/session response between users, and browsers never
 * store it either. No route overrides it: every route here is a write that
 * issues, renews, or revokes credentials.
 */
@Controller('auth')
@CachePolicy(CacheClass.Never)
// Writes here change no cached `user-scoped` read.
@NoCacheInvalidation()
export class AuthController {
  private readonly authService: AuthService;
  private readonly configService: ConfigService;
  private readonly accountService: AccountService;
  private readonly sessionStatusService: SessionStatusService;

  /**
   * @param {AuthService} authService - The Auth module's business logic.
   * @param {ConfigService} configService - Supplies the access-token TTL used
   *   for the cookie's `maxAge`, and the trusted proxy hop count used to
   *   resolve the client IP for `recover.json`'s throttling.
   * @param {AccountService} accountService - The self-service "My Account" update flow's business logic.
   * @param {SessionStatusService} sessionStatusService - Answers `status.json`.
   */
  constructor(
    authService: AuthService,
    configService: ConfigService,
    accountService: AccountService,
    sessionStatusService: SessionStatusService,
  ) {
    this.authService = authService;
    this.configService = configService;
    this.accountService = accountService;
    this.sessionStatusService = sessionStatusService;
  }

  /**
   * `PATCH /auth/account.json`. Authenticated (default `JwtGuard`, no
   * `@Public()`). Updates the caller's own username, email, and/or password,
   * always confirmed by their current password (see `AccountService#updateAccount`).
   * @param {UpdateAccountDto} dto - The requested changes plus the current password.
   * @param {AccessTokenPayload} user - The caller's own authenticated user, supplying the user ID.
   * @returns {Promise<object>} `{ username, email }` on success.
   */
  @Patch('account.json')
  async updateAccount(@Body() dto: UpdateAccountDto, @CurrentUser() user: AccessTokenPayload): Promise<object> {
    return this.accountService.updateAccount(user.sub, dto);
  }

  /**
   * `POST /auth/login.json`.
   * @param {LoginDto} dto - The login credentials.
   * @param {Response} res - Used to set the httpOnly access-token cookie.
   * @returns {Promise<object>} The public user view plus the refresh token.
   */
  @Public()
  @Post('login.json')
  async login(@Body() dto: LoginDto, @Res({ passthrough: true }) res: Response): Promise<object> {
    return respondWithSession(await this.authService.login(dto), res, this.configService);
  }

  /**
   * `DELETE /auth/logoff.json`. Invalidates the given refresh token
   * server-side and clears the access-token cookie.
   * @param {RefreshTokenDto} dto - Carries the refresh token to invalidate.
   * @param {Response} res - Used to clear the access-token cookie.
   * @returns {Promise<void>} Resolves once the token has been revoked.
   */
  @Public()
  @Delete('logoff.json')
  @HttpCode(HttpStatus.NO_CONTENT)
  async logout(@Body() dto: RefreshTokenDto, @Res({ passthrough: true }) res: Response): Promise<void> {
    await this.authService.logout(dto.refreshToken);
    res.clearCookie(ACCESS_TOKEN_COOKIE);
  }

  /**
   * `POST /auth/recover.json`. Always responds `200 { sent: true }`,
   * whether or not `dto.email` matches an account — no status, body, or
   * timing difference reveals whether the email is registered: token
   * issuance and the recovery email are deferred until after the response
   * (see `PasswordResetService#recover`). Requests are throttled per
   * client IP and per email; a throttled request still answers
   * `200 { sent: true }`, but mints no token and sends no email.
   * @param {RecoverDto} dto - Carries the email to look up.
   * @param {Request} req - Used to resolve the client IP the throttle counts.
   * @returns {Promise<object>} `{ sent: true }`, always `200`.
   */
  @Public()
  @Post('recover.json')
  @HttpCode(HttpStatus.OK)
  async recover(@Body() dto: RecoverDto, @Req() req: Request): Promise<object> {
    const { ip } = extractClientRequestInfo(req, this.#trustedProxyHops());

    await this.authService.recover(dto, ip);

    return { sent: true };
  }

  /**
   * `POST /auth/refresh.json`. Rotates the given refresh token.
   * @param {RefreshTokenDto} dto - Carries the refresh token to rotate.
   * @param {Response} res - Used to set the renewed access-token cookie.
   * @returns {Promise<object>} The public user view plus the new refresh token.
   */
  @Public()
  @Post('refresh.json')
  async refresh(
    @Body() dto: RefreshTokenDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<object> {
    return respondWithSession(await this.authService.refresh(dto.refreshToken), res, this.configService);
  }

  /**
   * `POST /auth/register.json`.
   * @param {RegisterDto} dto - The registration payload.
   * @param {Response} res - Used to set the httpOnly access-token cookie.
   * @returns {Promise<object>} The public user view plus the refresh token.
   */
  @Public()
  @Post('register.json')
  async register(
    @Body() dto: RegisterDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<object> {
    return respondWithSession(await this.authService.register(dto), res, this.configService);
  }

  /**
   * `POST /auth/reset-password.json`. Finishes a self-service password
   * recovery. Every rejection reason (unknown token, already-used token,
   * expired token) surfaces as the exact same `400 Bad Request` — never
   * `401`, so the frontend's shared `ApiClient` doesn't intercept it as a
   * session-refresh candidate (see `AuthService#resetPassword`).
   * @param {ResetPasswordDto} dto - Carries the token and the new password.
   * @returns {Promise<object>} `{ reset: true }` on success.
   */
  @Public()
  @Post('reset-password.json')
  @HttpCode(HttpStatus.OK)
  async resetPassword(@Body() dto: ResetPasswordDto): Promise<object> {
    await this.authService.resetPassword(dto);

    return { reset: true };
  }

  /**
   * `POST /auth/status.json`. Reports whether the given refresh token still
   * identifies an active session, without setting/clearing the
   * access-token cookie or mutating anything server-side — used for
   * mount-time login-state confirmation (e.g. the frontend header), not for
   * establishing or renewing credentials. The only server-side write is
   * revoking a denied user's token (see `SessionStatusService#status`).
   * @param {RefreshTokenDto} dto - Carries the refresh token to check.
   * @returns {Promise<object>} `{ loggedIn, isAdmin }`, plus `userId` (the
   *   caller's own id) for an approved user only and `status: 'pending'` for a
   *   pending user only; always `200`.
   */
  @Public()
  @Post('status.json')
  async status(@Body() dto: RefreshTokenDto): Promise<object> {
    return this.sessionStatusService.status(dto.refreshToken);
  }

  #trustedProxyHops(): number {
    return Number(this.configService.get('CITADEL_PLACEHOLDER_TRUSTED_PROXY_HOPS') ?? DEFAULT_TRUSTED_PROXY_HOPS);
  }
}
