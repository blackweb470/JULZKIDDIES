import { NextRequest } from "next/server";
import { z } from "zod";
import { runAgenticMission } from "@/lib/agent";
import { GuardrailError } from "@/lib/guardrails";
import { hydrateCoreFromSupabase } from "@/lib/supabase-products";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

const MissionSchema = z.object({
  mode: z.enum(["INTEL_ONLY", "FULL_AUTOPILOT"]).optional(),
  mission_prompt: z.string().max(500).optional(),
  selected_product_ids: z.array(z.number().int().positive()).max(4).optional(),
  preferred_format: z.enum(["REEL_VIDEO", "STATIC_IMAGE"]).optional(),
});

export async function POST(req: NextRequest) {
  let mode: "INTEL_ONLY" | "FULL_AUTOPILOT" = "FULL_AUTOPILOT";
  let missionPrompt: string | undefined;
  let selectedProductIds: number[] | undefined;
  let preferredFormat: "REEL_VIDEO" | "STATIC_IMAGE" | undefined;

  try {
    const text = await req.text();
    if (text) {
      const parsed = MissionSchema.safeParse(JSON.parse(text));
      if (parsed.success) {
        if (parsed.data.mode) mode = parsed.data.mode;
        missionPrompt = parsed.data.mission_prompt;
        if (parsed.data.selected_product_ids?.length) {
          selectedProductIds = parsed.data.selected_product_ids;
        }
        if (parsed.data.preferred_format) {
          preferredFormat = parsed.data.preferred_format;
        }
      }
    }
  } catch {
    // default args
  }

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: string, data: unknown) => {
        try {
          controller.enqueue(
            encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
          );
        } catch {
          // stream closed by client
        }
      };

      try {
        send("start", { mode, mission_prompt: missionPrompt ?? "" });
        await hydrateCoreFromSupabase();
        const result = await runAgenticMission({
          trigger: "MANUAL",
          mode,
          missionPrompt,
          selectedProductIds,
          preferredFormat,
          onStep: (step) => {
            send("step", step);
          },
        });
        send("done", result);
      } catch (err) {
        const message =
          err instanceof GuardrailError
            ? err.message
            : err instanceof Error
              ? err.message
              : "Agent mission failed";
        send("error", { error: message });
      } finally {
        try {
          controller.close();
        } catch {
          // already closed
        }
      }
    },
  });

  return new Response(stream, {
    status: 200,
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
