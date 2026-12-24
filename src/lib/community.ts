import "server-only";
import { DISCORD_INVITE } from "./site";
import { getLiveStatus } from "./fivem";

export interface DiscordStats {
  members: number;
  online: number;
}

export interface ServerStatus {
  online: boolean;
  players: number;
  maxPlayers: number;
}

/** Public invite endpoint, no bot token needed. Refreshed every 5 minutes. */
export async function getDiscordStats(): Promise<DiscordStats | null> {
  if (!DISCORD_INVITE) return null;
  try {
    const res = await fetch(`https://discord.com/api/v10/invites/${DISCORD_INVITE}?with_counts=true`, { next: { revalidate: 300 } });
    if (!res.ok) return null;
    const d = await res.json();
    return { members: d.approximate_member_count ?? 0, online: d.approximate_presence_count ?? 0 };
  } catch {
    return null;
  }
}

/** null until the server address or join link is set. */
export async function getServerStatus(): Promise<ServerStatus | null> {
  const s = await getLiveStatus();
  return s.configured ? { online: s.online, players: s.players, maxPlayers: s.maxPlayers } : null;
}
