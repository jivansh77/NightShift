import { pathToFileURL } from 'node:url';
import { rejectLink } from './boundary.mjs';
import { mkdirSync, writeFileSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export class Ledger {
  constructor(dir) {
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    this.dir = dir;
    this.dbPath = join(dir, 'ledger.sqlite');
    this.lockPath = join(dir, '.lock.sqlite');

    rejectLink(this.lockPath);
    rejectLink(this.dbPath);

    // Setup Lock
    this.lockDb = new DatabaseSync(pathToFileURL(this.lockPath));
    this.lockDb.exec('PRAGMA busy_timeout=0');
    try {
      this.lockDb.exec('BEGIN EXCLUSIVE');
    } catch (err) {
      this.lockDb.close();
      throw new Error('Run already has an active owner', { cause: err });
    }

    // Setup Main Ledger
    this.db = new DatabaseSync(pathToFileURL(this.dbPath));
    this.db.exec('PRAGMA journal_mode=WAL');
    this.db.exec('PRAGMA synchronous=FULL');
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS kv (key TEXT PRIMARY KEY, value TEXT);
      CREATE TABLE IF NOT EXISTS events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        at TEXT NOT NULL,
        kind TEXT NOT NULL,
        data TEXT NOT NULL
      );
    `);
  }

  get(key) {
    const row = this.db.prepare('SELECT value FROM kv WHERE key = ?').get(key);
    return row ? JSON.parse(row.value) : undefined;
  }

  set(key, value) {
    this.db
      .prepare('INSERT OR REPLACE INTO kv (key, value) VALUES (?, ?)')
      .run(key, JSON.stringify(value));
  }

  event(kind, data = {}) {
    this.db
      .prepare('INSERT INTO events (at, kind, data) VALUES (?, ?, ?)')
      .run(new Date().toISOString(), kind, JSON.stringify(data));
  }

  events() {
    const rows = this.db.prepare('SELECT * FROM events ORDER BY id ASC').all();
    return rows.map((r) => ({ ...r, data: JSON.parse(r.data) }));
  }

  exportLog() {
    const rows = this.events();
    const content = rows.map((r) => JSON.stringify(r)).join('\n') + '\n';
    const tmp = join(this.dir, 'events.jsonl.tmp');
    writeFileSync(tmp, content);
    renameSync(tmp, join(this.dir, 'events.jsonl'));
  }

  async once(key, fn, { paid = false } = {}) {
    const existing = this.get(key);
    if (existing !== undefined) return existing;

    if (paid) {
      // Check for intent
      const intent = this.get(`intent:${key}`);
      if (intent) {
        const held = { status: 'held', reason: 'unknown outcome' };
        this.set(key, held);
        this.event('held', { key, reason: held.reason });
        return held;
      }
      this.set(`intent:${key}`, { status: 'pending' });
    }

    this.event('started', { key });
    const value = await fn();
    this.set(key, value);
    this.event('finished', {
      key,
      status: value?.status,
      session: value?.session,
      micros: value?.micros,
    });
    return value;
  }

  close() {
    this.db.close();
    this.lockDb.close();
  }
}
