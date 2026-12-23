import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getConversationWithMessages, updateConversation } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const data = getConversationWithMessages(Number(id));
  if (!data) {
    return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
  }
  return NextResponse.json(data);
}

const PatchSchema = z.object({
  stage: z
    .enum(["NEW_LEAD", "QUALIFYING", "PAYMENT_SENT", "RECEIPT_REVIEW", "PAID", "LOST"])
    .optional(),
  ai_auto_reply: z.boolean().optional(),
  estimated_amount_cents: z.number().int().min(0).optional(),
  size_requested: z.string().max(40).optional(),
  delivery_address: z.string().max(300).optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const parsed = PatchSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid update payload." }, { status: 400 });
  }
  const updated = updateConversation(Number(id), parsed.data);
  if (!updated) {
    return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
  }
  return NextResponse.json({ conversation: updated });
}
