import { drizzle, type MySql2Database } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import * as schema from "@repo/db";

type DbInstance = MySql2Database<typeof schema>;

// Cache the database connection globally in development.
// This prevents connection limit exhaustion during Next.js hot-reloads.
const globalForDb = globalThis as unknown as {
  mysqlPool: mysql.Pool | undefined;
  db: DbInstance | undefined;
};

let cachedDb: DbInstance | undefined = globalForDb.db;

function getDb(): DbInstance {
  if (cachedDb) return cachedDb;

  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is missing in apps/admin/.env");
  }

  const mysqlPool =
    globalForDb.mysqlPool ??
    mysql.createPool({
      uri: process.env.DATABASE_URL,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
    });

  cachedDb = drizzle(mysqlPool, { schema, mode: "default" });

  if (process.env.NODE_ENV !== "production") {
    globalForDb.mysqlPool = mysqlPool;
    globalForDb.db = cachedDb;
  }

  return cachedDb;
}

export const db = new Proxy({} as DbInstance, {
  get(_target, prop, receiver) {
    const instance = getDb();
    const value = Reflect.get(instance, prop, receiver);
    return typeof value === "function" ? value.bind(instance) : value;
  },
});