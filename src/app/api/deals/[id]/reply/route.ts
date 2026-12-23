import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  classifyAndDraftCloserReply,
  handleInboundCustomerMessage,
  sendOutboundMetaMessage,
} from "@/lib/closer";
import {
  appendConversationMessage,
  getConversationWithMessages,
  getRawSettings,
  logAutopilotAction,
  updateConversation,
} from "@/lib/db";

export const dynamic = "force-dynamic";

const Schema = z.object({
  mode: z.enum(["HUMAN", "AI_DRAFT", "AI_SEND", "CUSTOMER_SIM"]),
  text: z.string().max(1500).optional(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const convId = Number(id);
    const data = getConversationWithMessages(convId);
    if (!data) {
      return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
    }

    const parsed = Schema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid reply request." }, { status: 400 });
    }
    const { mode, text } = parsed.data;
    const settings = getRawSettings();

    if (mode === "CUSTOMER_SIM") {
      if (!text?.trim()) {
        return NextResponse.json({ error: "Customer message text required." }, { status: 400 });
      }
      const res = await handleInboundCustomerMessage({
        channel: data.conversation.channel,
        externalThreadId: data.conversation.external_thread_id,
        customerName: data.conversation.customer_name,
        customerHandle: data.conversation.customer_handle,
        body: text.trim(),
        triggerAutoReply: true,
      });
      return NextResponse.json({
        ...res,
        thread: getConversationWithMessages(convId),
      });
    }

    if (mode === "HUMAN") {
      if (!text?.trim()) {
        return NextResponse.json({ error: "Reply text required." }, { status: 400 });
      }
      await sendOutboundMetaMessage({
        settings,
        conversation: data.conversation,
        text: text.trim(),
      });
      const msg = appendConversationMessage({
        conversation_id: convId,
        direction: "OUTBOUND",
        sender_type: "HUMAN",
        body: text.trim(),
      });
      return NextResponse.json({
        message: msg,
        thread: getConversationWithMessages(convId),
      });
    }

    // AI_DRAFT or AI_SEND
    const lastInbound =
      [...data.messages].reverse().find((m) => m.direction === "INBOUND")?.body ||
      "Hi, interested in this piece";

    const draft = await classifyAndDraftCloserReply({
      settings,
      conversation: data.conversation,
      messages: data.messages,
      inboundText: lastInbound,
    });

    if (mode === "AI_DRAFT") {
      return NextResponse.json({ draft });
    }

    await sendOutboundMetaMessage({
      settings,
      conversation: data.conversation,
      text: draft.replyText,
    });
    const msg = appendConversationMessage({
      conversation_id: convId,
      direction: "OUTBOUND",
      sender_type: "AI_CLOSER",
      body: draft.replyText,
      intent_tag: draft.intent,
    });
    if (data.conversation.stage !== "PAID") {
      updateConversation(convId, { stage: draft.nextStage });
    }
    logAutopilotAction({
      runId: null,
      actionType: "AI_CLOSER_REPLY",
      adId: data.conversation.ad_id,
      reasoning: `AI Closer sent reply to ${data.conversation.customer_handle} [${draft.intent}].`,
    });

    return NextResponse.json({
      message: msg,
      draft,
      thread: getConversationWithMessages(convId),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Reply failed" },
      { status: 500 }
    );
  }
}
