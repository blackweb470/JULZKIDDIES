import { NextRequest, NextResponse } from "next/server";
import { sendAbandonedCartRecovery } from "@/lib/growth-intelligence";

export const dynamic = "force-dynamic";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const cartId = Number(id);
    if (!Number.isInteger(cartId) || cartId <= 0) {
      return NextResponse.json({ error: "Invalid cart ID" }, { status: 400 });
    }
    const result = await sendAbandonedCartRecovery(cartId);
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to trigger recovery" },
      { status: 500 }
    );
  }
}
