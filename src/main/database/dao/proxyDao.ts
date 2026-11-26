import { DatabaseService } from '../db.js';

export interface ProxyRotationRecord {
  device_serial: string;
  rotation_url: string | null;
  method: string;
  headers: string;
  body: string;
  timeout_ms: number;
  wait_secs: number;
  cooldown_secs: number;
  last_status: string | null;
  last_message: string | null;
  last_rotated_at: string | null;
  last_username: string | null;
}

export class ProxyDao {
  private static get db() {
    return DatabaseService.get();
  }

  public static getBySerial(serial: string): ProxyRotationRecord | undefined {
    return this.db.queryOne<ProxyRotationRecord>(
      'SELECT * FROM proxy_rotations WHERE device_serial = ?',
      [serial]
    );
  }

  public static listAll(): ProxyRotationRecord[] {
    return this.db.query<ProxyRotationRecord>('SELECT * FROM proxy_rotations');
  }

  public static upsert(record: Partial<ProxyRotationRecord> & { device_serial: string }): void {
    const existing = this.getBySerial(record.device_serial);
    if (existing) {
      this.db.run(
        `UPDATE proxy_rotations SET
          rotation_url = COALESCE(?, rotation_url),
          method = COALESCE(?, method),
          headers = COALESCE(?, headers),
          body = COALESCE(?, body),
          timeout_ms = COALESCE(?, timeout_ms),
          wait_secs = COALESCE(?, wait_secs),
          cooldown_secs = COALESCE(?, cooldown_secs),
          update_time = CURRENT_TIMESTAMP
        WHERE device_serial = ?`,
        [
          record.rotation_url ?? null,
          record.method ?? null,
          record.headers ?? null,
          record.body ?? null,
          record.timeout_ms ?? null,
          record.wait_secs ?? null,
          record.cooldown_secs ?? null,
          record.device_serial
        ]
      );
    } else {
      this.db.run(
        `INSERT INTO proxy_rotations (device_serial, rotation_url, method, headers, body, timeout_ms, wait_secs, cooldown_secs)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          record.device_serial,
          record.rotation_url ?? '',
          record.method ?? 'GET',
          record.headers ?? '{}',
          record.body ?? 'null',
          record.timeout_ms ?? 10000,
          record.wait_secs ?? 5,
          record.cooldown_secs ?? 30
        ]
      );
    }
  }

  public static updateStatus(serial: string, status: string, message: string): void {
    this.db.run(
      `UPDATE proxy_rotations 
       SET last_status = ?, last_message = ?, last_rotated_at = CURRENT_TIMESTAMP, update_time = CURRENT_TIMESTAMP 
       WHERE device_serial = ?`,
      [status, message, serial]
    );
  }
}
