import type { MigrationInterface, QueryRunner } from 'typeorm';
import { Table, TableIndex } from 'typeorm';
import { createdAtColumn, idColumn } from './helpers.js';

const TABLE_NAME = 'auth_password_recovery_requests';

/**
 * Creates the Auth module's `auth_password_recovery_requests` table, the append-only request log
 * `PasswordRecoveryAbuseGuardService` counts to throttle `POST /auth/recover.json` per client IP
 * and per email. `email_hash` holds the SHA-256 hex digest of the normalized email (never the
 * plaintext); both lookups are served by a `(column, created_at)` index.
 */
export class AuthCreatePasswordRecoveryRequests20261207120017 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: TABLE_NAME,
        columns: [
          idColumn(),
          { name: 'email_hash', type: 'varchar', length: '64' },
          { name: 'request_ip', type: 'varchar', length: '45' },
          createdAtColumn(),
        ],
      }),
      true,
    );

    await queryRunner.createIndex(
      TABLE_NAME,
      new TableIndex({
        name: 'idx_auth_password_recovery_requests_email_hash_created_at',
        columnNames: ['email_hash', 'created_at'],
      }),
    );
    await queryRunner.createIndex(
      TABLE_NAME,
      new TableIndex({
        name: 'idx_auth_password_recovery_requests_request_ip_created_at',
        columnNames: ['request_ip', 'created_at'],
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable(TABLE_NAME);
  }
}
