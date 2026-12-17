import { NextResponse, type NextRequest } from "next/server";
import { existingBasket, siteUrl } from "@/lib/basket";
import { safeNext, setSession } from "@/lib/session";

/** Tebex sends players here after the Cfx.re login. The basket (verified with Tebex) tells us who they are. */
export async function GET(req: NextRequest) {
  const next = safeNext(req.nextUrl.searchParams.get("next"));
  const site = siteUrl(req);
  const basket = await existingBasket();

  if (!basket?.username_id) return NextResponse.redirect(`${site}${next}${next.includes("?") ? "&" : "?"}auth=failed`);

  await setSession(String(basket.username_id), basket.username ?? "Player");
  return NextResponse.redirect(`${site}${next}`);
}
