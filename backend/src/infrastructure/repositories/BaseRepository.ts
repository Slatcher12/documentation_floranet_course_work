import type BetterSqlite3 from 'better-sqlite3';
import { Database } from '../db/Database';

/**
 * Базовий репозиторій (GRASP Pure Fabrication): інкапсулює доступ до SQLite,
 * щоб доменні класи нічого не знали про SQL.
 */
export abstract class BaseRepository {
  protected get db(): BetterSqlite3.Database {
    return Database.getInstance().connection;
  }
}

export const bool = (v: unknown): boolean => v === 1 || v === true;
export const int = (v: boolean | undefined): number => (v ? 1 : 0);
