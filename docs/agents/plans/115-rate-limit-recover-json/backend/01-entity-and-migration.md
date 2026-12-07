# Add the recovery-request entity and migration

Create the table that records each unthrottled `recover.json` request. Every guard query runs against this table.

- **Entity:** add `PasswordRecoveryRequest` in `backend/src/auth/entities/password-recovery-request.entity.ts`, mapped to table `auth_password_recovery_requests`. Columns:
  - `id`
  - `emailHash` (`email_hash`, `varchar(64)`): the SHA-256 hex digest of the normalized email
  - `requestIp` (`request_ip`, `varchar`): use the same length as `auth_authorization_requests.request_ip`
  - `createdAt` (`created_at`, `@CreateDateColumn`)

  There is no `updated_at`: rows are append-only. Follow the style of the existing auth entities.
- **Migration:** add `backend/src/database/migrations/<timestamp>-auth-create-password-recovery-requests.ts`. Its timestamp must sort after `20261125120016`, and the sequence suffix should be `...120017`. It creates the table with the `idColumn`/`createdAtColumn` helpers, plus two non-unique indexes:
  - `idx_auth_password_recovery_requests_email_hash_created_at` on `(email_hash, created_at)`
  - `idx_auth_password_recovery_requests_request_ip_created_at` on `(request_ip, created_at)`

  `down()` drops the table. Model the migration on `20260914120010-auth-create-account-edit-lockouts.ts`.
- **Registration:** register the entity in `AuthModule`'s `TypeOrmModule.forFeature([...])`.

## Files to Change
- `backend/src/auth/entities/password-recovery-request.entity.ts` — new entity.
- `backend/src/database/migrations/<timestamp>-auth-create-password-recovery-requests.ts` — new migration.
- `backend/src/auth/auth.module.ts` — register the entity in `forFeature`.
