import { DatabaseService } from '../db.js';

export interface AccountRecord {
  id: number;
  email: string;
  pwd: string;
  device: string | null;
  username: string | null;
  logined: number;
  status: number;
  packagename: string | null;
  platform: string;
  register_time: string;
  last_login_time: string;
}

export class AccountDao {
  private static get db() {
    return DatabaseService.get();
  }

  public static listAll(limit = 100): AccountRecord[] {
    return this.db.query<AccountRecord>('SELECT * FROM account ORDER BY id DESC LIMIT ?', [limit]);
  }

  public static getById(id: number): AccountRecord | undefined {
    return this.db.queryOne<AccountRecord>('SELECT * FROM account WHERE id = ?', [id]);
  }

  public static getByDevice(serial: string): AccountRecord[] {
    return this.db.query<AccountRecord>('SELECT * FROM account WHERE device = ?', [serial]);
  }

  public static create(account: Partial<AccountRecord> & { email: string; pwd?: string }): number {
    const res = this.db.run(
      `INSERT INTO account (email, pwd, device, username, logined, status, packagename, platform)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        account.email,
        account.pwd || '',
        account.device ?? null,
        account.username ?? null,
        account.logined ?? 0,
        account.status ?? 0,
        account.packagename ?? 'com.zhiliaoapp.musically',
        account.platform ?? 'tiktok'
      ]
    );
    return res.lastInsertRowid;
  }

  public static update(id: number, patch: Partial<AccountRecord>): void {
    const fields: string[] = [];
    const values: any[] = [];
    for (const [k, v] of Object.entries(patch)) {
      if (k !== 'id') {
        fields.push(`${k} = ?`);
        values.push(v);
      }
    }
    if (fields.length > 0) {
      values.push(id);
      this.db.run(`UPDATE account SET ${fields.join(', ')} WHERE id = ?`, values);
    }
  }

  public static bindDevice(accountId: number, serial: string): void {
    this.db.run('UPDATE account SET device = ? WHERE id = ?', [serial, accountId]);
  }

  public static delete(id: number): void {
    this.db.run('DELETE FROM account WHERE id = ?', [id]);
  }

  public static count(): number {
    const res = this.db.queryOne<{ count: number }>('SELECT COUNT(*) as count FROM account');
    return res?.count || 0;
  }
}
