import { NextResponse, type NextRequest } from "next/server";
import * as tebex from "@/lib/tebex";
import { ensureBasket, siteUrl } from "@/lib/basket";
import { authReady, safeNext, setSession } from "@/lib/session";

/** GET /api/auth/login?next=/profile — sends the player through Tebex's Cfx.re login. */
export async function GET(req: NextRequest) {
  const next = safeNext(req.nextUrl.searchParams.get("next"));
  const site = siteUrl(req);
  const back = (code: string) => NextResponse.redirect(`${site}${next}${next.includes("?") ? "&" : "?"}auth=${code}`);

  if (!authReady() || !tebex.isLive()) return back("unavailable");

  try {
    const basket = await ensureBasket(req);
    if (basket.username_id) {
      await setSession(String(basket.username_id), basket.username ?? "Player");
      return NextResponse.redirect(`${site}${next}`);
    }
    const links = await tebex.getAuthLinks(basket.ident, `${site}/api/auth/callback?next=${encodeURIComponent(next)}`);
    return links.length ? NextResponse.redirect(links[0].url) : back("failed");
  } catch (err) {
    console.error("[auth/login]", err);
    return back("failed");
  }
}
