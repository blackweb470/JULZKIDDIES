import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { confirmDealPaid } from "@/lib/closer";

export const dynamic = "force-dynamic";

const Schema = z.object({
  amount_cents: z.number().int().min(1),
  notes: z.string().max(400).optional(),
  send_confirmation: z.boolean().optional(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const parsed = Schema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Provide a valid payment amount." },
        { status: 400 }
      );
    }
    const result = await confirmDealPaid({
      conversationId: Number(id),
      amountCents: parsed.data.amount_cents,
      notes: parsed.data.notes,
      sendConfirmation: parsed.data.send_confirmation ?? true,
    });
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to confirm payment" },
      { status: 500 }
    );
  }
}
