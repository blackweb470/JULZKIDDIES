import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { listOrganicPosts } from "@/lib/db";
import { generateOrganicPost, generateWeeklyCalendar } from "@/lib/organic";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ posts: listOrganicPosts(60) });
}

const PostSchema = z.object({
  mode: z.enum(["SINGLE", "WEEKLY_PLAN"]).optional(),
  days: z.number().int().min(1).max(14).optional(),
  pillar_id: z.number().int().positive().nullable().optional(),
  product_id: z.number().int().positive().nullable().optional(),
  format: z.enum(["STATIC_IMAGE", "REEL_VIDEO"]).optional(),
  scheduled_for: z.string().nullable().optional(),
  media_engine: z.enum(["NANO_BANANA", "HIGGSFIELD"]).optional(),
  custom_topic: z.string().max(200).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const parsed = PostSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid content request." }, { status: 400 });
    }
    const d = parsed.data;
    if (d.mode === "WEEKLY_PLAN") {
      const posts = await generateWeeklyCalendar(d.days ?? 7);
      return NextResponse.json({ posts }, { status: 201 });
    }

    const post = await generateOrganicPost({
      pillarId: d.pillar_id,
      productId: d.product_id,
      format: d.format,
      scheduledFor: d.scheduled_for,
      mediaEngine: d.media_engine,
      customTopic: d.custom_topic,
    });
    return NextResponse.json({ post, posts: [post] }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to generate content" },
      { status: 500 }
    );
  }
}
