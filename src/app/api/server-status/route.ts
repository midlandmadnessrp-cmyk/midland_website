import { NextResponse } from "next/server";
import { getLiveStatus } from "@/lib/fivem";

export const revalidate = 10;

export async function GET() {
  const status = await getLiveStatus();
  return NextResponse.json(status, { headers: { "Cache-Control": "public, s-maxage=10, stale-while-revalidate=20" } });
}
