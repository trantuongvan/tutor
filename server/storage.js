import { AsyncLocalStorage } from "node:async_hooks";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { createClient } from "@libsql/client/web";

const url = process.env.TURSO_DATABASE_URL;
export const catalogOnly = !!process.env.VERCEL && !url;
const file = catalogOnly
  ? ":memory:"
  : process.env.DATABASE_PATH || "./data/tutor.sqlite";
if (!url && file !== ":memory:")
  mkdirSync(path.dirname(file), { recursive: true });
export const db = url
  ? createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN })
  : new DatabaseSync(file);

export function executeSchema(sql) {
  if (url) return db.executeMultiple(sql);
  db.exec(
    "PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=4000;",
  );
  db.exec(sql);
}

const current = new AsyncLocalStorage();
// A local transaction owns the single SQLite connection until commit or rollback.
let localQueue = Promise.resolve();
function withConnection(work) {
  if (current.getStore()) return work(current.getStore());
  if (url) return work(db);
  const result = localQueue.then(() => work(db));
  localQueue = result.catch(() => {});
  return result;
}

export function run(sql, ...args) {
  return withConnection((conn) =>
    url ? conn.execute({ sql, args }) : conn.prepare(sql).run(...args),
  );
}
export function all(sql, ...args) {
  return withConnection(async (conn) =>
    url
      ? (await conn.execute({ sql, args })).rows
      : conn.prepare(sql).all(...args),
  );
}
export async function one(sql, ...args) {
  return (await all(sql, ...args))[0];
}
export function transaction(work) {
  return withConnection(async (conn) => {
    const tx = url ? await conn.transaction("write") : conn;
    if (!url) tx.exec("BEGIN IMMEDIATE");
    try {
      const result = await current.run(tx, work);
      if (url) await tx.commit();
      else tx.exec("COMMIT");
      return result;
    } catch (error) {
      if (url) {
        if (!tx.closed) await tx.rollback();
      } else tx.exec("ROLLBACK");
      throw error;
    } finally {
      if (url) tx.close();
    }
  });
}
