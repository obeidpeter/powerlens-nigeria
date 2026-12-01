// Local preview/test adapter. The hosted Worker uses its Sites-provisioned D1 binding.
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
const migrations = new URL('../drizzle/', import.meta.url);

export function createTestDB(path=':memory:') {
  const sql = new DatabaseSync(path);
  sql.exec('CREATE TABLE IF NOT EXISTS applied_migrations (tag TEXT PRIMARY KEY)');
  const journal = JSON.parse(readFileSync(new URL('meta/_journal.json',migrations),'utf8'));
  for (const entry of journal.entries) {
    if (sql.prepare('SELECT 1 FROM applied_migrations WHERE tag=?').get(entry.tag)) continue;
    sql.exec('BEGIN');
    try {
      sql.exec(readFileSync(new URL(entry.tag+'.sql',migrations),'utf8'));
      sql.prepare('INSERT INTO applied_migrations VALUES (?)').run(entry.tag);
      sql.exec('COMMIT');
    } catch (err) { sql.exec('ROLLBACK'); throw err; }
  }
  return {
    close() { sql.close(); },
    prepare(query) {
      const statement=sql.prepare(query);
      const wrap=args=>({
        bind(...values){return wrap(values);},
        first:async()=>statement.get(...args) || null,
        all:async()=>({results:statement.all(...args)}),
        run:async()=>({meta:statement.run(...args)}),
      });
      return wrap([]);
    },
  };
}
