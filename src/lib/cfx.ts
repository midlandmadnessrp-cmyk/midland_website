import "server-only";
import { constants, createCipheriv, createDecipheriv, createHash, generateKeyPair, privateDecrypt, randomBytes, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";

/**
 * "Log in with Cfx.re", using the forum's User API Keys (the login Cfx.re tells community sites to use).
 * The player approves on forum.cfx.re, which sends back a one-time key encrypted for us. We read their
 * account id with it, then revoke it. That id is the same number as the in-game `fivem:` identifier.
 */
const FORUM = (process.env.NODE_ENV !== "production" && process.env.CFX_FORUM_URL?.trim()) || "https://forum.cfx.re";
const COOKIE = "mm_cfx_login";
const MAX_AGE = 60 * 15;

/** Cfx.re only redirects back to real https:// websites. It refuses localhost and plain http. */
export function canRedirect(site: string) {
  const { protocol, hostname } = new URL(site);
  return protocol === "https:" && hostname !== "localhost" && hostname !== "127.0.0.1";
}

interface Pending {
  /** Private key for this one login attempt. */
  key: string;
  nonce: string;
  next: string;
  exp: number;
}

const secret = () => createHash("sha256").update(`cfx-login:${process.env.SESSION_SECRET?.trim()}`).digest();

function seal(value: Pending) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", secret(), iv);
  const body = Buffer.concat([c.update(JSON.stringify(value)), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), body]).toString("base64url");
}

function unseal(raw: string): Pending | null {
  try {
    const buf = Buffer.from(raw, "base64url");
    const d = createDecipheriv("aes-256-gcm", secret(), buf.subarray(0, 12), { authTagLength: 16 });
    d.setAuthTag(buf.subarray(12, 28));
    const p = JSON.parse(Buffer.concat([d.update(buf.subarray(28)), d.final()]).toString()) as Pending;
    return p.exp > Date.now() ? p : null;
  } catch {
    return null;
  }
}

/** Stores this attempt in an encrypted cookie and returns the forum page to send the player to. */
export async function startCfxLogin(site: string, next: string) {
  const pair = await promisify(generateKeyPair)("rsa", {
    modulusLength: 2048,
    publicKeyEncoding: { type: "spki", format: "pem" },
    privateKeyEncoding: { type: "pkcs8", format: "der" },
  });
  const nonce = randomBytes(16).toString("hex");

  (await cookies()).set(COOKIE, seal({ key: pair.privateKey.toString("base64"), nonce, next, exp: Date.now() + MAX_AGE * 1000 }), {
    httpOnly: true,
    sameSite: "lax", // sent when the forum redirects back
    secure: process.env.NODE_ENV === "production",
    path: "/api/auth",
    maxAge: MAX_AGE,
  });

  return `${FORUM}/user-api-key/new?${new URLSearchParams({
    application_name: "Midland Madness Roleplay",
    client_id: randomBytes(16).toString("hex"),
    scopes: "session_info",
    nonce,
    public_key: pair.publicKey,
    padding: "oaep",
    auth_redirect: `${site}/api/auth/callback`,
  })}`;
}

/** OAEP is what we ask for; older forum versions ignore that and answer with PKCS#1 v1.5. */
function decrypt(payload: string, der: string) {
  const data = Buffer.from(payload.replace(/\s/g, ""), "base64");
  const key = { key: Buffer.from(der, "base64"), format: "der", type: "pkcs8" } as const;
  try {
    return privateDecrypt({ ...key, padding: constants.RSA_PKCS1_OAEP_PADDING, oaepHash: "sha1" }, data).toString();
  } catch {
    const raw = privateDecrypt({ ...key, padding: constants.RSA_NO_PADDING }, data);
    const end = raw.indexOf(0, 2);
    if (raw[0] !== 0 || raw[1] !== 2 || end < 10) throw new Error("Could not read the Cfx.re reply.");
    return raw.subarray(end + 1).toString();
  }
}

export type CfxLogin = { ok: true; id: string; name: string; next: string } | { ok: false; next: string; code: "expired" | "failed" };

export async function finishCfxLogin(payload: string | null): Promise<CfxLogin> {
  const jar = await cookies();
  const raw = jar.get(COOKIE)?.value;
  jar.delete({ name: COOKIE, path: "/api/auth" });

  const pending = raw ? unseal(raw) : null;
  if (!pending) return { ok: false, next: "/profile", code: "expired" };
  const next = pending.next;
  if (!payload) return { ok: false, next, code: "failed" };

  try {
    const reply = JSON.parse(decrypt(payload, pending.key)) as { key?: string; nonce?: string };
    const given = Buffer.from(String(reply.nonce ?? ""));
    const expected = Buffer.from(pending.nonce);
    if (!reply.key || given.length !== expected.length || !timingSafeEqual(given, expected)) throw new Error("Login reply doesn't match this browser.");

    const headers = { "User-Api-Key": reply.key, Accept: "application/json", "User-Agent": "MidlandMadnessWebsite/1.0" };
    const res = await fetch(`${FORUM}/session/current.json`, { headers, cache: "no-store", signal: AbortSignal.timeout(10_000) });
    // One use only: hand the key back whatever happens next.
    await fetch(`${FORUM}/user-api-key/revoke`, { method: "POST", headers, cache: "no-store", signal: AbortSignal.timeout(5_000) }).catch(() => {});
    if (!res.ok) throw new Error(`Cfx.re answered ${res.status}.`);

    const user = ((await res.json()) as { current_user?: { id?: number; username?: string } }).current_user;
    if (!user || !Number.isSafeInteger(user.id) || Number(user.id) <= 0) throw new Error("Cfx.re didn't return an account.");
    return { ok: true, id: String(user.id), name: user.username ?? "Player", next };
  } catch (err) {
    console.error("[auth/cfx]", err instanceof Error ? err.message : err);
    return { ok: false, next, code: "failed" };
  }
}
