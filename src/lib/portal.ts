import "server-only";
import { cookies } from "next/headers";
import { dbReady } from "./db";
import { authReady, getSession, type Session } from "./session";
import { getCharacters, getCoinBalance, type Character } from "./qbox";

export const CHAR_COOKIE = "mm_char";

export type Portal =
  | { state: "signed-out"; canLogin: boolean }
  | { state: "offline"; session: Session; reason: string }
  | { state: "no-characters"; session: Session; coins: number }
  | { state: "ready"; session: Session; characters: Character[]; character: Character; coins: number };

export interface Account {
  name: string;
  /** null when the database can't be reached. */
  coins: number | null;
  characters: { citizenid: string; name: string }[];
  current: string | null;
}

/** The bits of the portal state the client-side account bar needs. */
export function accountFor(p: Portal): Account | null {
  if (p.state === "ready") {
    return { name: p.session.name, coins: p.coins, current: p.character.citizenid, characters: p.characters.map((c) => ({ citizenid: c.citizenid, name: c.name })) };
  }
  if (p.state === "no-characters") return { name: p.session.name, coins: p.coins, characters: [], current: null };
  if (p.state === "offline") return { name: p.session.name, coins: null, characters: [], current: null };
  return null;
}

/** Everything a portal page needs: who is logged in, their Qbox characters and coin balance. */
export async function loadPortal(): Promise<Portal> {
  const session = await getSession();
  if (!session) return { state: "signed-out", canLogin: authReady() };
  if (!dbReady()) return { state: "offline", session, reason: "The city database isn't connected yet." };

  try {
    const [characters, coins] = await Promise.all([getCharacters(session.id), getCoinBalance(session.id)]);
    if (!characters.length) return { state: "no-characters", session, coins };

    const picked = (await cookies()).get(CHAR_COOKIE)?.value;
    const character = characters.find((c) => c.citizenid === picked) ?? characters[0];
    return { state: "ready", session, characters, character, coins };
  } catch (err) {
    console.error("[portal]", err);
    return { state: "offline", session, reason: "We couldn't reach the city database. Try again in a minute." };
  }
}
