import fs from 'fs';
import path from 'path';
import BetterSqlite3 from 'better-sqlite3';
import { config } from '../../config';
import { SCHEMA_SQL } from './schema';

/**
 * GoF Singleton — єдине підключення до SQLite на весь процес.
 *
 * better-sqlite3 працює синхронно і безпечно розділяє одне з'єднання,
 * тому зайві підключення лише марнують ресурси та ускладнюють транзакції.
 * Для тестів передбачено `Database.useInMemory()`, що підміняє екземпляр.
 */
export class Database {
  private static instance: Database | null = null;
  public readonly connection: BetterSqlite3.Database;

  private constructor(file: string) {
    if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
    this.connection = new BetterSqlite3(file);
    this.connection.pragma('journal_mode = WAL');
    this.connection.pragma('foreign_keys = ON');
    this.connection.exec(SCHEMA_SQL);
  }

  static getInstance(): Database {
    if (!Database.instance) Database.instance = new Database(config.dbFile);
    return Database.instance;
  }

  /** Тестовий хук: свіжа in-memory БД. */
  static useInMemory(): Database {
    Database.instance?.connection.close();
    Database.instance = new Database(':memory:');
    return Database.instance;
  }

  static reset(): void {
    Database.instance?.connection.close();
    Database.instance = null;
  }

  transaction<T>(fn: () => T): T {
    return this.connection.transaction(fn)();
  }
}
