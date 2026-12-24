import "server-only";
import mysql, { type Pool } from "mysql2/promise";
import { isDemo } from "./demo";

const env = (k: string) => process.env[k]?.trim() || "";

const decode = (s: string) => {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
};

/**
 * MYSQL_CONNECTION_STRING (same mysql://user:pass@host:port/db value as server.cfg) wins over the QBOX_DB_* vars.
 * Also accepts it pasted with quotes or as the whole `set mysql_connection_string "..."` line.
 */
function connection() {
  const raw = env("MYSQL_CONNECTION_STRING");
  const m = raw.match(/(?:mysql|mariadb):\/\/([^:@/\s]+)(?::(.*))?@([^:@/\s]+)(?::(\d+))?\/([^?"'\s]+)/i);
  if (raw && !m) console.error("[db] MYSQL_CONNECTION_STRING is set but isn't a mysql://user:password@host:3306/database address.");
  if (m) return { user: decode(m[1]), password: decode(m[2] ?? ""), host: m[3], port: Number(m[4]) || 3306, database: decode(m[5]) };
  return {
    host: env("QBOX_DB_HOST"),
    port: Number(env("QBOX_DB_PORT")) || 3306,
    user: env("QBOX_DB_USER"),
    password: env("QBOX_DB_PASSWORD"),
    database: env("QBOX_DB_NAME"),
  };
}

const configured = () => {
  const c = connection();
  return Boolean(c.host && c.user && c.database);
};

/** True when the Qbox database env vars are filled in (or the dev preview is on). */
export const dbReady = () => configured() || isDemo();

// Reuse one pool across hot reloads in dev, otherwise every edit opens new connections.
const g = globalThis as unknown as { __qboxPool?: Pool };

export function db(): Pool {
  if (!configured()) throw new Error("Qbox database is not configured (set MYSQL_CONNECTION_STRING in .env.local).");
  g.__qboxPool ??= mysql.createPool({
    ...connection(),
    ssl: env("QBOX_DB_SSL") === "true" ? { rejectUnauthorized: true } : undefined,
    charset: "utf8mb4",
    connectionLimit: 8,
    waitForConnections: true,
    connectTimeout: 5000,
    supportBigNumbers: true,
    dateStrings: true,
  });
  return g.__qboxPool;
}

/** Qbox stores JSON in TEXT columns (strings); real JSON columns come back already parsed. */
export function json<T>(value: unknown, fallback: T): T {
  if (value == null) return fallback;
  if (typeof value === "object") return value as T;
  try {
    return (JSON.parse(String(value)) as T) ?? fallback;
  } catch {
    return fallback;
  }
}
