import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { deleteOrganicPost, updateOrganicPost } from "@/lib/db";

export const dynamic = "force-dynamic";

const PatchSchema = z.object({
  caption: z.string().max(2200).optional(),
  hashtags: z.string().max(600).optional(),
  scheduled_for: z.string().nullable().optional(),
  status: z.enum(["DRAFT", "SCHEDULED"]).optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const parsed = PatchSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid post update." }, { status: 400 });
  }
  const post = updateOrganicPost(Number(id), parsed.data);
  if (!post) return NextResponse.json({ error: "Post not found" }, { status: 404 });
  return NextResponse.json({ post });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  deleteOrganicPost(Number(id));
  return NextResponse.json({ ok: true });
}
