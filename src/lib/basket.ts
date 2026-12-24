import "server-only";
import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import * as tebex from "./tebex";
import { SITE_URL } from "./site";
import type { TebexBasket } from "./types";

const COOKIE = "mm_basket";

export function siteUrl(req: NextRequest) {
  return process.env.SITE_URL || process.env.NODE_ENV === "production" ? SITE_URL : req.nextUrl.origin;
}

export async function existingBasket(): Promise<TebexBasket | null> {
  const ident = (await cookies()).get(COOKIE)?.value;
  if (!ident) return null;
  try {
    const basket = await tebex.getBasket(ident);
    return basket.complete ? null : basket; // paid baskets can't be reused
  } catch {
    return null;
  }
}

export async function ensureBasket(req: NextRequest) {
  const found = await existingBasket();
  if (found) return found;
  const basket = await tebex.createBasket(siteUrl(req));
  (await cookies()).set(COOKIE, basket.ident, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
  return basket;
}

export async function clearBasket() {
  (await cookies()).delete(COOKIE);
}
