import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import { SITE_URL } from "./site";
import { DEMO_FIVEM_ID, isDemo } from "./demo";

/**
 * Portal login. Players sign in with Cfx.re (see cfx.ts), then we keep their Cfx.re id in our own signed cookie so it survives checkout / basket resets.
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

/** Stands in for a Cfx.re id when testing a character that has no Cfx.re account linked. */
export const LOCAL_UNLINKED_ID = "0";

/**
 * On your own computer (`npm run dev` on localhost) the login button signs in as the player picked in
 * START-WEBSITE.bat, because Cfx.re can't send logins back to localhost. Never active on a live site.
 */
export function localPlayer(site: string): { id: string; citizenid: string } | null {
  if (process.env.NODE_ENV === "production" || !["localhost", "127.0.0.1"].includes(new URL(site).hostname)) return null;
  const id = process.env.DEV_FIVEM_ID?.trim() || "";
  const citizenid = process.env.DEV_CITIZENID?.trim() || "";
  if (/^[1-9]\d*$/.test(id)) return { id, citizenid: "" };
  return citizenid ? { id: LOCAL_UNLINKED_ID, citizenid } : null;
}

/** Only the PORTAL_DEMO preview (fake data) skips the login. */
const demoSession = (): Session | null => (isDemo() ? { id: DEMO_FIVEM_ID, name: "Demo player", exp: Date.now() / 1000 + MAX_AGE } : null);

export async function getSession(): Promise<Session | null> {
  const key = secret();
  const raw = (await cookies()).get(COOKIE)?.value;
  if (!key || !raw) return demoSession();

  const [data, sig] = raw.split(".");
  if (!data || !sig) return demoSession();
  const expected = Buffer.from(sign(data, key));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return demoSession();

  try {
    const s = JSON.parse(Buffer.from(data, "base64url").toString()) as Session;
    return s.exp > Date.now() / 1000 && /^\d+$/.test(s.id) ? s : demoSession();
  } catch {
    return demoSession();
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
  return origin === req.nextUrl.origin || origin === SITE_URL;
}

/** Only allow redirects back into this site. */
export function safeNext(next: string | null | undefined, fallback = "/profile") {
  return next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : fallback;
}
