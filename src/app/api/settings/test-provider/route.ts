import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { testLlmProvider } from "@/lib/llm";
import { testHiggsfieldConnection } from "@/lib/media-providers";
import { testMetaConnection } from "@/lib/meta";
import { testPaystackConnection } from "@/lib/paystack";
import { testSupabaseConnection } from "@/lib/supabase";
import { testTshipConnection } from "@/lib/tship";

export const dynamic = "force-dynamic";

const Schema = z.object({
  provider: z.enum(["GEMINI", "CLAUDE", "OPENAI", "HIGGSFIELD", "META", "SUPABASE", "TSHIP", "PAYSTACK"]),
});

export async function POST(req: NextRequest) {
  try {
    const parsed = Schema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid provider" }, { status: 400 });
    }

    const p = parsed.data.provider;
    const result =
      p === "HIGGSFIELD"
        ? await testHiggsfieldConnection()
        : p === "META"
          ? await testMetaConnection()
          : p === "SUPABASE"
            ? await testSupabaseConnection()
            : p === "TSHIP"
              ? await testTshipConnection()
              : p === "PAYSTACK"
                ? await testPaystackConnection()
                : await testLlmProvider(p);

    return NextResponse.json(result, { status: result.ok ? 200 : 400 });
  } catch (err) {
    return NextResponse.json(
      { ok: false, message: err instanceof Error ? err.message : "Test failed" },
      { status: 500 }
    );
  }
}
