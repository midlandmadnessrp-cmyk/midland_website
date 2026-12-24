import "server-only";
import { FIVEM_CONNECT, JOIN_CODE } from "./site";

const IP = process.env.FIVEM_SERVER_IP?.trim() || "";
const PORT = process.env.FIVEM_SERVER_PORT?.trim() || "30120";
const ENDPOINT = IP ? `${IP}:${PORT}` : "";

/** The cfx.re join code from Config (keeps working if the server moves), otherwise direct IP connect. */
export const CONNECT_LINK = FIVEM_CONNECT || (ENDPOINT ? `fivem://connect/${ENDPOINT}` : "");

export interface LiveStatus {
  configured: boolean;
  online: boolean;
  players: number;
  maxPlayers: number;
  hostname: string | null;
  connect: string;
  updatedAt: string;
}

const stripColours = (s: string) => s.replace(/\^\d/g, "").trim();

const HEADERS = { "User-Agent": "MidlandMadnessWebsite/1.0" };

async function getJson<T>(base: string, path: string): Promise<T> {
  const res = await fetch(`${base}${path}`, { next: { revalidate: 10 }, signal: AbortSignal.timeout(4000), headers: HEADERS });
  if (!res.ok) throw new Error(`${path} returned ${res.status}`);
  return res.json() as Promise<T>;
}

/** cfx.re/join/<code> says where the server really is in a response header. Checked every 5 minutes. */
async function addressFromJoinCode(): Promise<string | null> {
  if (!JOIN_CODE) return null;
  try {
    const res = await fetch(`https://cfx.re/join/${JOIN_CODE}`, { next: { revalidate: 300 }, signal: AbortSignal.timeout(5000), headers: HEADERS });
    const url = res.headers.get("x-citizenfx-url") ?? "";
    return /^https?:\/\/[\w.-]+(:\d+)?\/?$/.test(url) ? url.replace(/\/$/, "") : null;
  } catch {
    return null;
  }
}

async function readServer(base: string) {
  const [dynamic, players] = await Promise.all([
    getJson<{ clients?: number; sv_maxclients?: number | string; hostname?: string }>(base, "/dynamic.json"),
    getJson<unknown[]>(base, "/players.json").catch(() => null),
  ]);
  return {
    online: true,
    players: Array.isArray(players) ? players.length : (dynamic.clients ?? 0),
    maxPlayers: Number(dynamic.sv_maxclients) || 0,
    hostname: dynamic.hostname ? stripColours(dynamic.hostname) : null,
  };
}

/** Player count straight from the server: FIVEM_SERVER_IP first, then the join code's address. Cached for 10 seconds. */
export async function getLiveStatus(): Promise<LiveStatus> {
  const base = { configured: Boolean(ENDPOINT || JOIN_CODE), connect: CONNECT_LINK, updatedAt: new Date().toISOString() };

  if (ENDPOINT) {
    const direct = await readServer(`http://${ENDPOINT}`).catch(() => null);
    if (direct) return { ...base, ...direct };
  }
  const address = await addressFromJoinCode();
  const viaCode = address ? await readServer(address).catch(() => null) : null;
  return { ...base, ...(viaCode ?? { online: false, players: 0, maxPlayers: 0, hostname: null }) };
}

/* ---------- mmrp_app_bridge webhook ---------- */

export type BridgeResult = "delivered" | "pending" | "refunded" | "unreachable";

const BRIDGE_URL = process.env.FIVEM_BRIDGE_URL?.trim() || (ENDPOINT ? `http://${ENDPOINT}/mmrp_app_bridge/deliver` : "");
const BRIDGE_SECRET = process.env.FIVEM_BRIDGE_SECRET?.trim() || "";

/**
 * Nudges the in-game bridge to deliver a redemption now. The bridge re-reads the order from the
 * database, so the payload is only an id. If the server is down the order stays queued and the
 * bridge picks it up on its next poll.
 */
export async function notifyBridge(redemptionId: number): Promise<BridgeResult> {
  if (!BRIDGE_URL || !BRIDGE_SECRET) return "unreachable";
  try {
    const res = await fetch(BRIDGE_URL, {
      method: "POST",
      cache: "no-store",
      signal: AbortSignal.timeout(6000),
      headers: { "Content-Type": "application/json", "X-API-Secret": BRIDGE_SECRET },
      body: JSON.stringify({ redemptionId }),
    });
    if (!res.ok) return "unreachable";
    const body = (await res.json().catch(() => ({}))) as { status?: BridgeResult };
    return body.status === "delivered" || body.status === "refunded" ? body.status : "pending";
  } catch {
    return "unreachable";
  }
}
