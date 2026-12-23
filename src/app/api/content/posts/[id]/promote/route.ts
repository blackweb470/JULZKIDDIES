import { NextRequest, NextResponse } from "next/server";
import { promoteOrganicPostToAd } from "@/lib/organic";

export const dynamic = "force-dynamic";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const postId = Number(id);
    if (!Number.isInteger(postId) || postId <= 0) {
      return NextResponse.json({ error: "Invalid post ID" }, { status: 400 });
    }
    const result = await promoteOrganicPostToAd(postId);
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to spark organic post to paid ad" },
      { status: 500 }
    );
  }
}
