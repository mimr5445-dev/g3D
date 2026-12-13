import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

const globalForDb = globalThis as typeof globalThis & {
  __arenaNextJsPostgresqlPool?: Pool;
  __arenaNextJsDrizzleDb?: Db;
};

function createPool(): Pool {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("DATABASE_URL is required");
  }
  return new Pool({
    connectionString: databaseUrl,
  });
}

function getPool(): Pool {
  const existing = globalForDb.__arenaNextJsPostgresqlPool;
  if (existing) return existing;
  const created = createPool();
  if (process.env.NODE_ENV !== "production") {
    globalForDb.__arenaNextJsPostgresqlPool = created;
  }
  return created;
}

function createDb() {
  return drizzle(getPool(), { schema });
}

type Db = ReturnType<typeof createDb>;

function getDb(): Db {
  const existing = globalForDb.__arenaNextJsDrizzleDb;
  if (existing) return existing;
  const created = createDb();
  if (process.env.NODE_ENV !== "production") {
    globalForDb.__arenaNextJsDrizzleDb = created;
  }
  return created;
}

// Lazily create the pool and the drizzle client on first use so that
// importing this module (e.g. during `next build` page-data collection)
// does not throw when DATABASE_URL is not set. The error surfaces at the
// first real query instead.
export const pool = new Proxy({} as Pool, {
  get(_target, prop) {
    const real = getPool();
    const value = Reflect.get(real, prop);
    return typeof value === "function" ? value.bind(real) : value;
  },
  set(_target, prop, value) {
    Reflect.set(getPool(), prop, value);
    return true;
  },
});

export const db = new Proxy({} as Db, {
  get(_target, prop) {
    const real = getDb();
    const value = Reflect.get(real, prop);
    return typeof value === "function" ? value.bind(real) : value;
  },
  set(_target, prop, value) {
    Reflect.set(getDb(), prop, value);
    return true;
  },
});
