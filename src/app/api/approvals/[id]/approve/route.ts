import { NextRequest, NextResponse } from "next/server";
import { getApprovalItemById, getCreativeById, getDb } from "@/lib/db";
import { executeApprovalItem } from "@/lib/merchandiser";
import {
  hydrateCoreFromSupabase,
  upsertAdInSupabase,
  upsertApprovalItemInSupabase,
  upsertCampaignInSupabase,
  upsertCreativeInSupabase,
} from "@/lib/supabase-products";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await hydrateCoreFromSupabase(true);
    const { id } = await context.params;
    const approvalId = Number(id);
    if (!Number.isInteger(approvalId) || approvalId <= 0) {
      return NextResponse.json({ error: "Invalid approval ID" }, { status: 400 });
    }
    const result = await executeApprovalItem(approvalId);
    const updatedItem = getApprovalItemById(approvalId);
    const db = getDb();
    const tasks: Promise<unknown>[] = [];
    if (updatedItem) {
      tasks.push(upsertApprovalItemInSupabase(updatedItem as unknown as Record<string, unknown>));
      if (updatedItem.creative_id) {
        const cr = getCreativeById(updatedItem.creative_id);
        if (cr) tasks.push(upsertCreativeInSupabase(cr as unknown as Record<string, unknown>));
        const ad = db
          .prepare("SELECT * FROM ads WHERE creative_id = ? ORDER BY id DESC LIMIT 1")
          .get(updatedItem.creative_id) as Record<string, unknown> | undefined;
        if (ad) {
          tasks.push(upsertAdInSupabase(ad));
          const camp = db
            .prepare("SELECT * FROM campaigns WHERE id = ?")
            .get(Number(ad.campaign_id)) as Record<string, unknown> | undefined;
          if (camp) tasks.push(upsertCampaignInSupabase(camp));
        }
      }
    }
    await Promise.all(tasks);
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to approve item" },
      { status: 500 }
    );
  }
}
