import { DatabaseService } from '../db.js';

export interface DeviceRecord {
  id: number;
  serial: string;
  name: string;
  group_id: number;
  online: number;
  busy: number;
  adb_serial: string;
  apk_version: string;
  test_apk_version: string;
  connect_type: number;
  update_time: string;
}

export class DeviceDao {
  private static get db() {
    return DatabaseService.get();
  }

  public static listAll(): DeviceRecord[] {
    return this.db.query<DeviceRecord>('SELECT * FROM device ORDER BY id ASC');
  }

  public static listOnline(): DeviceRecord[] {
    return this.db.query<DeviceRecord>('SELECT * FROM device WHERE online = 1 ORDER BY id ASC');
  }

  public static getBySerial(serial: string): DeviceRecord | undefined {
    return this.db.queryOne<DeviceRecord>('SELECT * FROM device WHERE serial = ?', [serial]);
  }

  public static upsertDevice(device: Partial<DeviceRecord> & { serial: string }): void {
    const existing = this.getBySerial(device.serial);
    if (existing) {
      this.db.run(
        `UPDATE device SET 
          name = COALESCE(?, name),
          online = COALESCE(?, online),
          busy = COALESCE(?, busy),
          adb_serial = COALESCE(?, adb_serial),
          apk_version = COALESCE(?, apk_version),
          connect_type = COALESCE(?, connect_type),
          update_time = CURRENT_TIMESTAMP
        WHERE serial = ?`,
        [
          device.name ?? null,
          device.online ?? null,
          device.busy ?? null,
          device.adb_serial ?? null,
          device.apk_version ?? null,
          device.connect_type ?? null,
          device.serial
        ]
      );
    } else {
      this.db.run(
        `INSERT INTO device (serial, name, group_id, online, busy, adb_serial, apk_version, test_apk_version, connect_type)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          device.serial,
          device.name || 'Android Phone',
          device.group_id || 0,
          device.online ?? 1,
          device.busy ?? 0,
          device.adb_serial || device.serial,
          device.apk_version || '1.0.0',
          device.test_apk_version || '1.0.0',
          device.connect_type || 0
        ]
      );
    }
  }

  public static setOnline(serial: string, online: boolean): void {
    this.db.run('UPDATE device SET online = ?, update_time = CURRENT_TIMESTAMP WHERE serial = ?', [online ? 1 : 0, serial]);
  }

  public static setBusy(serial: string, busy: boolean): void {
    this.db.run('UPDATE device SET busy = ?, update_time = CURRENT_TIMESTAMP WHERE serial = ?', [busy ? 1 : 0, serial]);
  }

  public static deleteDevice(serial: string): void {
    this.db.run('DELETE FROM device WHERE serial = ?', [serial]);
  }
}
