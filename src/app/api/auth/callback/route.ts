import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { siteUrl } from "@/lib/basket";
import { finishCfxLogin } from "@/lib/cfx";
import { CHAR_COOKIE } from "@/lib/portal";
import { authReady, setSession } from "@/lib/session";

/** Cfx.re sends players back here with an encrypted reply that only this browser's login can open. */
export async function GET(req: NextRequest) {
  const site = siteUrl(req);
  if (!authReady()) return NextResponse.redirect(`${site}/profile?auth=unavailable`);

  const login = await finishCfxLogin(req.nextUrl.searchParams.get("payload"));
  if (!login.ok) return NextResponse.redirect(`${site}${login.next}${login.next.includes("?") ? "&" : "?"}auth=${login.code}`);

  await setSession(login.id, login.name);
  (await cookies()).delete(CHAR_COOKIE);
  return NextResponse.redirect(`${site}${login.next}`);
}
