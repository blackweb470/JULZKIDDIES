import { NextRequest, NextResponse } from "next/server";
import { getAdminSessionFromRequest } from "@/lib/auth";
import { countAdminUsers } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const user = getAdminSessionFromRequest(req);
  const needsSetup = countAdminUsers() === 0;
  return NextResponse.json({
    authenticated: Boolean(user),
    user,
    needs_setup: needsSetup,
  });
}
