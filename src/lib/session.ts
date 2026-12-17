import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import { DEMO_FIVEM_ID, isDemo } from "./demo";

/**
 * Portal login. Players sign in with Cfx.re through Tebex (the same login the store uses),
 * then we keep their Cfx.re id in our own signed cookie so it survives checkout / basket resets.
 */
const COOKIE = "mm_session";
const MAX_AGE = 60 * 60 * 24 * 30;

export interface Session {
  /** Cfx.re user id (the number in the `fivem:` identifier). */
  id: string;
  name: string;
  exp: number;
}

const secret = () => {
  const s = process.env.SESSION_SECRET?.trim() || "";
  return s.length >= 32 ? s : null;
};

export const authReady = () => secret() !== null;

const sign = (data: string, key: string) => createHmac("sha256", key).update(data).digest("base64url");

function devSession(): Session | null {
  const id = process.env.DEV_FIVEM_ID?.trim() || (isDemo() ? DEMO_FIVEM_ID : "");
  if (process.env.NODE_ENV === "production" || !id) return null;
  return { id, name: "Dev player", exp: Date.now() / 1000 + MAX_AGE };
}

export async function getSession(): Promise<Session | null> {
  const key = secret();
  const raw = (await cookies()).get(COOKIE)?.value;
  if (!key || !raw) return devSession();

  const [data, sig] = raw.split(".");
  if (!data || !sig) return devSession();
  const expected = Buffer.from(sign(data, key));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return devSession();

  try {
    const s = JSON.parse(Buffer.from(data, "base64url").toString()) as Session;
    return s.exp > Date.now() / 1000 && /^\d+$/.test(s.id) ? s : devSession();
  } catch {
    return devSession();
  }
}

export async function setSession(id: string, name: string) {
  const key = secret();
  if (!key) throw new Error("SESSION_SECRET is missing or shorter than 32 characters.");
  const data = Buffer.from(JSON.stringify({ id, name, exp: Math.floor(Date.now() / 1000) + MAX_AGE })).toString("base64url");
  (await cookies()).set(COOKIE, `${data}.${sign(data, key)}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function clearSession() {
  (await cookies()).delete(COOKIE);
}

/** Blocks cross-site POSTs to state-changing routes. */
export function isSameOrigin(req: NextRequest) {
  const origin = req.headers.get("origin");
  if (!origin) return false;
  const site = process.env.SITE_URL?.replace(/\/$/, "");
  return origin === req.nextUrl.origin || origin === site;
}

/** Only allow redirects back into this site. */
export function safeNext(next: string | null | undefined, fallback = "/profile") {
  return next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : fallback;
}
