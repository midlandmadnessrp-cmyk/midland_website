import "server-only";
import mysql, { type Pool } from "mysql2/promise";
import { isDemo } from "./demo";

const env = (k: string) => process.env[k]?.trim() || "";

const configured = () => Boolean(env("QBOX_DB_HOST") && env("QBOX_DB_USER") && env("QBOX_DB_NAME"));

/** True when the Qbox database env vars are filled in (or the dev preview is on). */
export const dbReady = () => configured() || isDemo();

// Reuse one pool across hot reloads in dev, otherwise every edit opens new connections.
const g = globalThis as unknown as { __qboxPool?: Pool };

export function db(): Pool {
  if (!configured()) throw new Error("Qbox database is not configured (QBOX_DB_* env vars).");
  g.__qboxPool ??= mysql.createPool({
    host: env("QBOX_DB_HOST"),
    port: Number(env("QBOX_DB_PORT")) || 3306,
    user: env("QBOX_DB_USER"),
    password: env("QBOX_DB_PASSWORD"),
    database: env("QBOX_DB_NAME"),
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
