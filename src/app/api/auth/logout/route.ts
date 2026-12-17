import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { clearSession, isSameOrigin } from "@/lib/session";
import { CHAR_COOKIE } from "@/lib/portal";

export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return NextResponse.json({ error: "Bad origin" }, { status: 403 });
  await clearSession();
  (await cookies()).delete(CHAR_COOKIE);
  return NextResponse.json({ ok: true });
}
