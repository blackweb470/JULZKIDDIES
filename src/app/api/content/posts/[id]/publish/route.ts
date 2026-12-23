import { NextRequest, NextResponse } from "next/server";
import { publishOrganicPostToInstagram } from "@/lib/organic";

export const dynamic = "force-dynamic";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const result = await publishOrganicPostToInstagram(Number(id));
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to publish post" },
      { status: 400 }
    );
  }
}
