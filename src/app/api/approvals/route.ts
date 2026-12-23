import { NextRequest, NextResponse } from "next/server";
import { countPendingApprovals, listApprovalQueue } from "@/lib/db";
import type { ApprovalStatus } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const statusParam = req.nextUrl.searchParams.get("status") as ApprovalStatus | null;
  const items = listApprovalQueue(statusParam || undefined);
  return NextResponse.json({
    items,
    pending_count: countPendingApprovals(),
  });
}
