import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { siteUrl } from "@/lib/basket";
import { canRedirect, startCfxLogin } from "@/lib/cfx";
import { CHAR_COOKIE } from "@/lib/portal";
import { authReady, localPlayer, safeNext, setSession } from "@/lib/session";

/** GET /api/auth/login?next=/profile — sends the player to Cfx.re to approve the login. */
export async function GET(req: NextRequest) {
  const next = safeNext(req.nextUrl.searchParams.get("next"));
  const site = siteUrl(req);
  const back = (code: string) => NextResponse.redirect(`${site}${next}${next.includes("?") ? "&" : "?"}auth=${code}`);
  if (!authReady()) return back("unavailable");
  if (canRedirect(site)) return NextResponse.redirect(await startCfxLogin(site, next));

  const local = localPlayer(site);
  if (local) {
    await setSession(local.id, "Local player");
    (await cookies()).delete(CHAR_COOKIE);
    return NextResponse.redirect(`${site}${next}`);
  }
  return back(process.env.NODE_ENV === "production" ? "https" : "setup");
}
