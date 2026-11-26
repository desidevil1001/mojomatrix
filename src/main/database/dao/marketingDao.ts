import { DatabaseService } from '../db.js';

export interface DatasetRecord {
  id: number;
  data_type: string;
  strategy: string;
  label: string | null;
  created_at: string;
}

export interface DatasetEntryRecord {
  id: number;
  dataset_id: number;
  value: string;
  hash: string;
  consumed: number;
  consumed_by: string | null;
  consumed_at: string | null;
}

export class MarketingDao {
  private static get db() {
    return DatabaseService.get();
  }

  public static listDatasets(): DatasetRecord[] {
    return this.db.query<DatasetRecord>('SELECT * FROM super_marketing_datasets ORDER BY id DESC');
  }

  public static createDataset(dataType: string, strategy: string, label?: string): number {
    const res = this.db.run(
      'INSERT INTO super_marketing_datasets (data_type, strategy, label) VALUES (?, ?, ?)',
      [dataType, strategy, label ?? null]
    );
    return res.lastInsertRowid;
  }

  public static importEntries(datasetId: number, values: string[]): number {
    return this.db.transaction(() => {
      let inserted = 0;
      for (const val of values) {
        const trimmed = val.trim();
        if (!trimmed) continue;
        const hash = Buffer.from(trimmed).toString('base64');
        this.db.run(
          'INSERT INTO super_marketing_entries (dataset_id, value, hash, consumed) VALUES (?, ?, ?, 0)',
          [datasetId, trimmed, hash]
        );
        inserted++;
      }
      return inserted;
    });
  }

  public static claimEntries(datasetId: number, consumer: string, count: number): string[] {
    return this.db.transaction(() => {
      const rows = this.db.query<{ id: number; value: string }>(
        'SELECT id, value FROM super_marketing_entries WHERE dataset_id = ? AND consumed = 0 LIMIT ?',
        [datasetId, count]
      );
      if (rows.length === 0) return [];

      const ids = rows.map(r => r.id);
      const placeholders = ids.map(() => '?').join(',');
      this.db.run(
        `UPDATE super_marketing_entries 
         SET consumed = 1, consumed_by = ?, consumed_at = CURRENT_TIMESTAMP 
         WHERE id IN (${placeholders})`,
        [consumer, ...ids]
      );

      return rows.map(r => r.value);
    });
  }

  public static getStats(datasetId: number): { total: number; consumed: number; remaining: number } {
    const total = this.db.queryOne<{ cnt: number }>('SELECT count(*) as cnt FROM super_marketing_entries WHERE dataset_id = ?', [datasetId])?.cnt ?? 0;
    const consumed = this.db.queryOne<{ cnt: number }>('SELECT count(*) as cnt FROM super_marketing_entries WHERE dataset_id = ? AND consumed = 1', [datasetId])?.cnt ?? 0;
    return {
      total,
      consumed,
      remaining: total - consumed
    };
  }

  public static getById(id: number): DatasetRecord | undefined {
    return this.db.queryOne<DatasetRecord>('SELECT * FROM super_marketing_datasets WHERE id = ?', [id]);
  }

  public static updateDataset(id: number, patch: Partial<DatasetRecord>): void {
    const fields: string[] = [];
    const values: any[] = [];
    for (const [k, v] of Object.entries(patch)) {
      if (k !== 'id') { fields.push(`${k} = ?`); values.push(v); }
    }
    if (fields.length > 0) {
      fields.push('updated_at = CURRENT_TIMESTAMP');
      values.push(id);
      this.db.run(`UPDATE super_marketing_datasets SET ${fields.join(', ')} WHERE id = ?`, values);
    }
  }

  public static clearEntries(datasetId: number): number {
    const res = this.db.run('DELETE FROM super_marketing_entries WHERE dataset_id = ?', [datasetId]);
    return res.changes;
  }

  public static deleteEntry(entryId: number): void {
    this.db.run('DELETE FROM super_marketing_entries WHERE id = ?', [entryId]);
  }
}
