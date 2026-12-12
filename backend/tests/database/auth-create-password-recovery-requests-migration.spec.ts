import type { Table, TableIndex } from 'typeorm';
import { asQueryRunner, fakeQueryRunner } from './fake-query-runner.js';
import { AuthCreatePasswordRecoveryRequests20261207120017 } from '../../src/database/migrations/20261207120017-auth-create-password-recovery-requests.js';

describe('AuthCreatePasswordRecoveryRequests20261207120017', () => {
  const migration = new AuthCreatePasswordRecoveryRequests20261207120017();

  describe('up', () => {
    it('creates the table (if missing), then its two indexes', async () => {
      const runner = fakeQueryRunner();

      await migration.up(asQueryRunner(runner));

      expect(runner.calls).toEqual(['createTable', 'createIndex', 'createIndex']);
      const [[table, ifNotExist]] = runner.createTable.mock.calls as Array<[Table, boolean]>;
      expect(table.name).toBe('auth_password_recovery_requests');
      expect(ifNotExist).toBe(true);
    });

    it('declares id, email_hash, request_ip and created_at', async () => {
      const runner = fakeQueryRunner();

      await migration.up(asQueryRunner(runner));

      const [[table]] = runner.createTable.mock.calls as Array<[Table, boolean]>;
      expect(table.columns.map((c) => [c.name, c.type, c.length, c.isPrimary])).toEqual([
        ['id', 'int', '', true],
        ['email_hash', 'varchar', '64', false],
        ['request_ip', 'varchar', '45', false],
        ['created_at', 'datetime', '', false],
      ]);
    });

    it('indexes (email_hash, created_at) and (request_ip, created_at), non-unique', async () => {
      const runner = fakeQueryRunner();

      await migration.up(asQueryRunner(runner));

      const indexes = (runner.createIndex.mock.calls as Array<[string, TableIndex]>).map(
        ([tableName, index]) => [tableName, index.name, index.columnNames, index.isUnique],
      );
      expect(indexes).toEqual([
        [
          'auth_password_recovery_requests',
          'idx_auth_password_recovery_requests_email_hash_created_at',
          ['email_hash', 'created_at'],
          false,
        ],
        [
          'auth_password_recovery_requests',
          'idx_auth_password_recovery_requests_request_ip_created_at',
          ['request_ip', 'created_at'],
          false,
        ],
      ]);
    });
  });

  describe('down', () => {
    it('drops the table', async () => {
      const runner = fakeQueryRunner();

      await migration.down(asQueryRunner(runner));

      expect(runner.calls).toEqual(['dropTable']);
      expect(runner.dropTable).toHaveBeenCalledWith('auth_password_recovery_requests');
    });
  });
});
