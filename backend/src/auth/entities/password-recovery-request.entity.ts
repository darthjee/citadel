import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

/**
 * One unthrottled `POST /auth/recover.json` request, logged so
 * `PasswordRecoveryAbuseGuardService` can count recent requests per client IP
 * and, separately, per email inside a sliding window. Owns table
 * `auth_password_recovery_requests`. Rows are append-only (no `updated_at`).
 *
 * The email is never stored in plaintext — only the SHA-256 hex digest of its
 * normalized (trimmed, lower-cased) form, so the table can be counted by email
 * without leaking which addresses were requested.
 */
@Entity('auth_password_recovery_requests')
@Index('idx_auth_password_recovery_requests_email_hash_created_at', ['emailHash', 'createdAt'])
@Index('idx_auth_password_recovery_requests_request_ip_created_at', ['requestIp', 'createdAt'])
export class PasswordRecoveryRequest {
  @PrimaryGeneratedColumn()
    id!: number;

  @Column({ name: 'email_hash', type: 'varchar', length: 64 })
    emailHash!: string;

  @Column({ name: 'request_ip', type: 'varchar', length: 45 })
    requestIp!: string;

  @CreateDateColumn({ name: 'created_at' })
    createdAt!: Date;
}
