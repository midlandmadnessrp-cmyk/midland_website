import "server-only";
import { FIVEM_CONNECT } from "./site";

const IP = process.env.FIVEM_SERVER_IP?.trim() || "";
const PORT = process.env.FIVEM_SERVER_PORT?.trim() || "30120";
const ENDPOINT = IP ? `${IP}:${PORT}` : "";

/** Direct IP connect when FIVEM_SERVER_IP is set, otherwise the cfx.re join code from Config. */
export const CONNECT_LINK = ENDPOINT ? `fivem://connect/${ENDPOINT}` : FIVEM_CONNECT;
export const hasEndpoint = () => ENDPOINT.length > 0;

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

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(`http://${ENDPOINT}${path}`, {
    next: { revalidate: 10 },
    signal: AbortSignal.timeout(4000),
    headers: { "User-Agent": "MidlandMadnessWebsite/1.0" },
  });
  if (!res.ok) throw new Error(`${path} returned ${res.status}`);
  return res.json() as Promise<T>;
}

/** Reads dynamic.json + players.json straight from the server. Cached for 10 seconds. */
export async function getLiveStatus(): Promise<LiveStatus> {
  const base = { configured: hasEndpoint(), connect: CONNECT_LINK, updatedAt: new Date().toISOString() };
  if (!ENDPOINT) return { ...base, online: false, players: 0, maxPlayers: 0, hostname: null };

  try {
    const [dynamic, players] = await Promise.all([
      getJson<{ clients?: number; sv_maxclients?: number | string; hostname?: string }>("/dynamic.json"),
      getJson<unknown[]>("/players.json").catch(() => null),
    ]);
    return {
      ...base,
      online: true,
      players: Array.isArray(players) ? players.length : (dynamic.clients ?? 0),
      maxPlayers: Number(dynamic.sv_maxclients) || 0,
      hostname: dynamic.hostname ? stripColours(dynamic.hostname) : null,
    };
  } catch {
    return { ...base, online: false, players: 0, maxPlayers: 0, hostname: null };
  }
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
