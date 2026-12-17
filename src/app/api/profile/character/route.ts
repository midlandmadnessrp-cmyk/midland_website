import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { dbReady } from "@/lib/db";
import { getSession, isSameOrigin } from "@/lib/session";
import { getCharacters } from "@/lib/qbox";
import { CHAR_COOKIE } from "@/lib/portal";

/** POST { citizenid } — switch the active character for the profile, garage and VIP store. */
export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return NextResponse.json({ error: "Bad origin" }, { status: 403 });
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Log in with Cfx.re first." }, { status: 401 });
  if (!dbReady()) return NextResponse.json({ error: "The city database isn't connected yet." }, { status: 503 });

  const { citizenid } = (await req.json().catch(() => ({}))) as { citizenid?: string };
  const characters = await getCharacters(session.id);
  if (!citizenid || !characters.some((c) => c.citizenid === citizenid)) {
    return NextResponse.json({ error: "That character isn't on your account." }, { status: 403 });
  }

  (await cookies()).set(CHAR_COOKIE, citizenid, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
  return NextResponse.json({ ok: true });
}
