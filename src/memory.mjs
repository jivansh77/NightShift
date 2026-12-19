import { DatabaseSync } from 'node:sqlite';
import { rejectLink } from './boundary.mjs';

function access(path, operation) {
  rejectLink(path);
  const db = new DatabaseSync(path);
  try {
    db.exec(`PRAGMA busy_timeout=5000;
   CREATE TABLE IF NOT EXISTS runs (id TEXT, family TEXT, failed INTEGER, total INTEGER, PRIMARY KEY(id,family));`);
    return operation(db);
  } finally {
    db.close();
  }
}

export function recall(path) {
  return access(path, (db) => {
    const ranking = db
      .prepare(
        `SELECT family, SUM(failed) AS failed, SUM(total) AS total FROM runs
    GROUP BY family ORDER BY CAST(SUM(failed) AS FLOAT)/SUM(total) DESC,SUM(failed) DESC,family`,
      )
      .all();
    const { runs } = db.prepare('SELECT COUNT(DISTINCT id) AS runs FROM runs').get();
    return { runs, ranking, focus: ranking.find((row) => row.failed)?.family ?? null };
  });
}

export function remember(path, id, rows) {
  return access(path, (db) => {
    db.exec('BEGIN IMMEDIATE');
    db.prepare('DELETE FROM runs WHERE id=?').run(id);
    const insert = db.prepare('INSERT INTO runs VALUES (?,?,?,?)');
    for (const family of ['retry', 'race', 'price', 'outage']) {
      const subset = rows.filter((row) => row.family === family);
      if (subset.length) insert.run(id, family, subset.filter((row) => !row.ok).length, subset.length);
    }
    db.exec(`DELETE FROM runs WHERE id NOT IN (SELECT id FROM runs GROUP BY id ORDER BY MAX(rowid) DESC LIMIT 20);
   COMMIT`);
  });
}
