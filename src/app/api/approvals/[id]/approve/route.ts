import { NextRequest, NextResponse } from "next/server";
import { executeApprovalItem } from "@/lib/merchandiser";

export const dynamic = "force-dynamic";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const approvalId = Number(id);
    if (!Number.isInteger(approvalId) || approvalId <= 0) {
      return NextResponse.json({ error: "Invalid approval ID" }, { status: 400 });
    }
    const result = await executeApprovalItem(approvalId);
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to approve item" },
      { status: 500 }
    );
  }
}
