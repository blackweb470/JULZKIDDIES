import { NextRequest, NextResponse } from "next/server";
import { getCities, getStates } from "@/lib/tship";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const country = req.nextUrl.searchParams.get("country") || "NG";
  const state = req.nextUrl.searchParams.get("state") || "";
  const [states, cities] = await Promise.all([
    getStates(undefined, country),
    state ? getCities(undefined, country, state) : Promise.resolve([]),
  ]);
  return NextResponse.json({ country, states, cities });
}
