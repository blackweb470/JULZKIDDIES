import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { rejectApprovalItem } from "@/lib/merchandiser";

export const dynamic = "force-dynamic";

const RejectSchema = z.object({
  reason: z.string().max(400).optional().default("Rejected by owner"),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const approvalId = Number(id);
    if (!Number.isInteger(approvalId) || approvalId <= 0) {
      return NextResponse.json({ error: "Invalid approval ID" }, { status: 400 });
    }
    const parsed = RejectSchema.safeParse(await req.json().catch(() => ({})));
    const reason = parsed.success ? parsed.data.reason : "Rejected by owner";
    const item = rejectApprovalItem(approvalId, reason);
    return NextResponse.json({ item });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to reject item" },
      { status: 500 }
    );
  }
}
