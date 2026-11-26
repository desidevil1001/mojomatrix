import { DatabaseService } from '../db.js';

export interface TaskRecord {
  id: number;
  script_name: string;
  script_args: string;
  status: number; // 0=pending, 1=running, 2=success, 3=failed, 4=cancelled
  remark: string | null;
  serial: string;
  start_time: string;
  end_time: string;
  create_time: string;
  retry_count: number;
  platform: string;
  source: string;
}

export class TaskDao {
  private static get db() {
    return DatabaseService.get();
  }

  public static listAll(limit = 100): TaskRecord[] {
    return this.db.query<TaskRecord>('SELECT * FROM tasks ORDER BY id DESC LIMIT ?', [limit]);
  }

  public static getById(id: number): TaskRecord | undefined {
    return this.db.queryOne<TaskRecord>('SELECT * FROM tasks WHERE id = ?', [id]);
  }

  public static getPendingForDevice(serial: string): TaskRecord | undefined {
    return this.db.queryOne<TaskRecord>(
      'SELECT * FROM tasks WHERE serial = ? AND status = 0 ORDER BY id ASC LIMIT 1',
      [serial]
    );
  }

  public static create(task: { script_name: string; script_args?: string; serial: string; source?: string }): number {
    const res = this.db.run(
      `INSERT INTO tasks (script_name, script_args, status, serial, source)
       VALUES (?, ?, 0, ?, ?)`,
      [
        task.script_name,
        task.script_args || '{}',
        task.serial,
        task.source || 'ui'
      ]
    );
    return res.lastInsertRowid;
  }

  public static setStatus(id: number, status: number, remark?: string): void {
    if (status === 1) {
      this.db.run('UPDATE tasks SET status = 1, start_time = CURRENT_TIMESTAMP WHERE id = ?', [id]);
    } else if (status >= 2) {
      this.db.run(
        'UPDATE tasks SET status = ?, end_time = CURRENT_TIMESTAMP, remark = COALESCE(?, remark) WHERE id = ?',
        [status, remark ?? null, id]
      );
    } else {
      this.db.run('UPDATE tasks SET status = ?, remark = COALESCE(?, remark) WHERE id = ?', [status, remark ?? null, id]);
    }
  }

  public static incrementRetry(id: number, remark: string): void {
    this.db.run(
      'UPDATE tasks SET retry_count = retry_count + 1, status = 0, remark = ? WHERE id = ?',
      [remark, id]
    );
  }

  public static retryAllFailed(): number {
    const res = this.db.run(
      'UPDATE tasks SET status = 0, retry_count = 0, remark = "Retried by user" WHERE status = 3'
    );
    return res.changes;
  }

  public static appendLog(taskId: number, chunk: string): void {
    this.db.run('INSERT INTO task_logs (task_id, chunk) VALUES (?, ?)', [taskId, chunk]);
  }

  public static getLogs(taskId: number, sinceId = 0): { id: number; chunk: string; created_at: string }[] {
    return this.db.query('SELECT id, chunk, created_at FROM task_logs WHERE task_id = ? AND id > ? ORDER BY id ASC', [taskId, sinceId]);
  }

  public static countByStatus(): { status: number; count: number }[] {
    return this.db.query<{ status: number; count: number }>(
      'SELECT status, COUNT(*) as count FROM tasks GROUP BY status'
    );
  }

  public static listRunning(): TaskRecord[] {
    return this.db.query<TaskRecord>('SELECT * FROM tasks WHERE status = 1 ORDER BY id ASC');
  }

  public static deleteById(id: number): void {
    this.db.run('DELETE FROM task_logs WHERE task_id = ?', [id]);
    this.db.run('DELETE FROM tasks WHERE id = ?', [id]);
  }

  public static deleteAll(): void {
    this.db.run('DELETE FROM task_logs');
    this.db.run('DELETE FROM tasks');
  }

  public static listPaged(page: number, pageSize: number): { data: TaskRecord[]; total: number } {
    const total = this.db.queryOne<{ cnt: number }>('SELECT COUNT(*) as cnt FROM tasks')?.cnt ?? 0;
    const offset = (page - 1) * pageSize;
    const data = this.db.query<TaskRecord>('SELECT * FROM tasks ORDER BY id DESC LIMIT ? OFFSET ?', [pageSize, offset]);
    return { data, total };
  }
}
