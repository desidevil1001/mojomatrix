import { DatabaseSync } from 'node:sqlite';
import { SettingsManager } from '../config/settings.js';
import { ALL_TABLES_DDL } from './schema.js';

export class DatabaseService {
  private static instance: DatabaseService;
  private db: DatabaseSync;

  private constructor() {
    const dbPath = SettingsManager.get().getDatabasePath();
    this.db = new DatabaseSync(dbPath);
    
    // Configure WAL mode and busy timeout for high concurrency
    this.db.exec('PRAGMA journal_mode = WAL;');
    this.db.exec('PRAGMA synchronous = NORMAL;');
    this.db.exec('PRAGMA foreign_keys = ON;');
    
    this.initTables();
  }

  public static get(): DatabaseService {
    if (!DatabaseService.instance) {
      DatabaseService.instance = new DatabaseService();
    }
    return DatabaseService.instance;
  }

  private initTables(): void {
    for (const ddl of ALL_TABLES_DDL) {
      try {
        this.db.exec(ddl);
      } catch (err: any) {
        console.error(`Failed executing DDL: ${err.message}`);
      }
    }
  }

  private normalizeParam(p: any): string | number | bigint | null | Uint8Array {
    if (typeof p === 'boolean') return p ? 1 : 0;
    return p;
  }

  public query<T = any>(sql: string, params: any[] = []): T[] {
    const norm = params.map(p => this.normalizeParam(p));
    const stmt = this.db.prepare(sql);
    return stmt.all(...norm) as T[];
  }

  public queryOne<T = any>(sql: string, params: any[] = []): T | undefined {
    const norm = params.map(p => this.normalizeParam(p));
    const stmt = this.db.prepare(sql);
    return stmt.get(...norm) as T | undefined;
  }

  public run(sql: string, params: any[] = []): { changes: number; lastInsertRowid: number } {
    const norm = params.map(p => this.normalizeParam(p));
    const stmt = this.db.prepare(sql);
    const result = stmt.run(...norm);
    return {
      changes: Number(result.changes),
      lastInsertRowid: Number(result.lastInsertRowid)
    };
  }

  public exec(sql: string): void {
    this.db.exec(sql);
  }

  public transaction<T>(fn: () => T): T {
    this.db.exec('BEGIN TRANSACTION');
    try {
      const res = fn();
      this.db.exec('COMMIT');
      return res;
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }
  }
}
