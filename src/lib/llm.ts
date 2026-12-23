import { GoogleGenAI } from "@google/genai";
import { getAgentRouting, getRawSettings, resolveCredentials } from "./db";
import type {
  AgentRoleKey,
  BrandSettingsRow,
  IntelSourceCitation,
  LlmProvider,
  ResolvedLlmProvider,
} from "./types";

const ROLE_PRIORITY: Record<AgentRoleKey, Array<"GEMINI" | "CLAUDE" | "OPENAI">> = {
  commander: ["CLAUDE", "GEMINI", "OPENAI"],
  trend_scout: ["CLAUDE", "GEMINI", "OPENAI"],
  competitor_spy: ["CLAUDE", "GEMINI", "OPENAI"],
  creative_director: ["CLAUDE", "GEMINI", "OPENAI"],
  ad_critic: ["CLAUDE", "GEMINI", "OPENAI"],
  media_buyer: ["CLAUDE", "GEMINI", "OPENAI"],
};

export function extractJsonLoose<T>(raw: string): T | null {
  try {
    const trimmed = raw.trim();
    const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(trimmed);
    const candidate = fenced ? fenced[1].trim() : trimmed;
    return JSON.parse(candidate) as T;
  } catch {
    const start = raw.indexOf("{");
    const end = raw.lastIndexOf("}");
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(raw.slice(start, end + 1)) as T;
      } catch {
        return null;
      }
    }
    return null;
  }
}

export function resolveProviderForRole(
  settings: BrandSettingsRow,
  role: AgentRoleKey,
  override?: LlmProvider
): { provider: ResolvedLlmProvider; model: string } {
  const creds = resolveCredentials(settings);
  const routing = getAgentRouting(settings);
  const requested: LlmProvider = override ?? routing[role] ?? "AUTO";

  const availability: Record<"GEMINI" | "CLAUDE" | "OPENAI", { ok: boolean; model: string }> = {
    GEMINI: { ok: Boolean(creds.geminiApiKey), model: creds.geminiStrategistModel },
    CLAUDE: { ok: Boolean(creds.anthropicApiKey), model: creds.anthropicModel },
    OPENAI: { ok: Boolean(creds.openaiApiKey), model: creds.openaiModel },
  };

  if (requested !== "AUTO" && availability[requested].ok) {
    return { provider: requested, model: availability[requested].model };
  }

  for (const p of ROLE_PRIORITY[role]) {
    if (availability[p].ok) {
      return { provider: p, model: availability[p].model };
    }
  }

  return { provider: "SIMULATED", model: "local-rules" };
}

function extractGeminiCitations(response: unknown): IntelSourceCitation[] {
  const citations: IntelSourceCitation[] = [];
  const seen = new Set<string>();
  const r = response as {
    candidates?: Array<{
      groundingMetadata?: {
        groundingChunks?: Array<{ web?: { title?: string; uri?: string } }>;
      };
    }>;
  };
  for (const ch of r.candidates?.[0]?.groundingMetadata?.groundingChunks ?? []) {
    const uri = ch.web?.uri;
    if (!uri || seen.has(uri)) continue;
    seen.add(uri);
    let title = ch.web?.title || "";
    if (!title) {
      try {
        title = new URL(uri).hostname;
      } catch {
        title = "Web Source";
      }
    }
    citations.push({ title, uri });
  }
  return citations.slice(0, 6);
}

async function invokeSingleProvider(
  provider: "GEMINI" | "CLAUDE" | "OPENAI",
  model: string,
  params: {
    system?: string;
    prompt: string;
    imageAttachments?: Array<{ mimeType: string; base64: string }>;
    requireJson?: boolean;
    useGoogleSearch?: boolean;
  },
  creds: ReturnType<typeof resolveCredentials>
): Promise<{
  text: string;
  provider: ResolvedLlmProvider;
  model: string;
  citations: IntelSourceCitation[];
}> {
  if (provider === "GEMINI") {
    const ai = new GoogleGenAI({ apiKey: creds.geminiApiKey! });
    const parts: Array<Record<string, unknown>> = [];
    for (const img of params.imageAttachments ?? []) {
      parts.push({
        inlineData: { mimeType: img.mimeType, data: img.base64 },
      });
    }
    const fullPrompt = params.system
      ? `${params.system}\n\n${params.prompt}`
      : params.prompt;
    parts.push({ text: fullPrompt });

    const config: Record<string, unknown> = {};
    if (params.useGoogleSearch) {
      config.tools = [{ googleSearch: {} }];
      // IMPORTANT: do NOT combine googleSearch with responseMimeType: "application/json"
    } else if (params.requireJson) {
      config.responseMimeType = "application/json";
    }

    const res = await ai.models.generateContent({
      model,
      contents: [{ role: "user", parts }],
      config,
    });

    return {
      text: res.text ?? "",
      provider: "GEMINI",
      model,
      citations: params.useGoogleSearch ? extractGeminiCitations(res) : [],
    };
  }

  if (provider === "CLAUDE") {
    const contentBlocks: Array<Record<string, unknown>> = [];
    for (const img of params.imageAttachments ?? []) {
      contentBlocks.push({
        type: "image",
        source: {
          type: "base64",
          media_type: img.mimeType,
          data: img.base64,
        },
      });
    }
    contentBlocks.push({ type: "text", text: params.prompt });

    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "x-api-key": creds.anthropicApiKey!,
        "anthropic-version": "2023-06-01",
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model,
        max_tokens: 1800,
        system: params.system || undefined,
        messages: [{ role: "user", content: contentBlocks }],
      }),
    });

    const data = (await res.json()) as {
      content?: Array<{ type: string; text?: string }>;
      error?: { message?: string };
    };
    if (!res.ok) {
      throw new Error(
        `Anthropic Claude Error (${res.status}): ${data.error?.message || "Request failed"}`
      );
    }

    const text = (data.content ?? [])
      .filter((c) => c.type === "text")
      .map((c) => c.text ?? "")
      .join("\n");

    return { text, provider: "CLAUDE", model, citations: [] };
  }

  // OPENAI
  const userContent: Array<Record<string, unknown>> = [
    { type: "text", text: params.prompt },
  ];
  for (const img of params.imageAttachments ?? []) {
    userContent.push({
      type: "image_url",
      image_url: {
        url: `data:${img.mimeType};base64,${img.base64}`,
      },
    });
  }

  const messages: Array<Record<string, unknown>> = [];
  if (params.system) {
    messages.push({ role: "system", content: params.system });
  }
  messages.push({ role: "user", content: userContent });

  const body: Record<string, unknown> = {
    model,
    messages,
  };
  if (params.requireJson) {
    body.response_format = { type: "json_object" };
  }

  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${creds.openaiApiKey!}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
    error?: { message?: string };
  };
  if (!res.ok) {
    throw new Error(
      `OpenAI Error (${res.status}): ${data.error?.message || "Request failed"}`
    );
  }

  return {
    text: data.choices?.[0]?.message?.content ?? "",
    provider: "OPENAI",
    model,
    citations: [],
  };
}

export async function callLlmText(params: {
  settings?: BrandSettingsRow;
  role: AgentRoleKey;
  system?: string;
  prompt: string;
  imageAttachments?: Array<{ mimeType: string; base64: string }>;
  forceProvider?: LlmProvider;
  requireJson?: boolean;
  useGoogleSearch?: boolean;
}): Promise<{
  text: string;
  provider: ResolvedLlmProvider;
  model: string;
  citations: IntelSourceCitation[];
}> {
  const settings = params.settings ?? getRawSettings();
  const creds = resolveCredentials(settings);

  const availability: Record<"GEMINI" | "CLAUDE" | "OPENAI", { ok: boolean; model: string }> = {
    CLAUDE: { ok: Boolean(creds.anthropicApiKey), model: creds.anthropicModel },
    GEMINI: { ok: Boolean(creds.geminiApiKey), model: creds.geminiStrategistModel },
    OPENAI: { ok: Boolean(creds.openaiApiKey), model: creds.openaiModel },
  };

  let candidates: Array<"GEMINI" | "CLAUDE" | "OPENAI"> = [];

  if (params.forceProvider && params.forceProvider !== "AUTO") {
    // Explicit provider override (e.g. testLlmProvider) must NOT silently fall back
    if (availability[params.forceProvider].ok) {
      candidates = [params.forceProvider];
    }
  } else if (params.useGoogleSearch && creds.geminiApiKey) {
    // Google Search Grounding is exclusive to Gemini, with automatic fallback to Claude then OpenAI
    candidates = (["GEMINI", "CLAUDE", "OPENAI"] as const).filter(
      (p) => availability[p].ok
    );
  } else {
    const resolved = resolveProviderForRole(settings, params.role);
    const ordered: Array<"GEMINI" | "CLAUDE" | "OPENAI"> = [];
    if (resolved.provider !== "SIMULATED") {
      ordered.push(resolved.provider);
    }
    for (const p of ["CLAUDE", "GEMINI", "OPENAI"] as const) {
      if (availability[p].ok && !ordered.includes(p)) {
        ordered.push(p);
      }
    }
    candidates = ordered;
  }

  if (candidates.length === 0) {
    throw new Error("NO_LLM_KEY_CONFIGURED");
  }

  let lastErr: unknown;
  for (let i = 0; i < candidates.length; i++) {
    const p = candidates[i];
    const model = availability[p].model;
    try {
      return await invokeSingleProvider(p, model, params, creds);
    } catch (err) {
      lastErr = err;
      const next = candidates[i + 1];
      if (next) {
        console.warn(
          `[LLM] ${p} failed for ${params.role}, falling back to ${next}:`,
          err instanceof Error ? err.message : err
        );
        continue;
      }
    }
  }

  throw lastErr instanceof Error ? lastErr : new Error("LLM call failed");
}

export async function testLlmProvider(
  provider: "GEMINI" | "CLAUDE" | "OPENAI",
  settings?: BrandSettingsRow
): Promise<{
  ok: boolean;
  provider: string;
  model: string;
  message: string;
}> {
  const s = settings ?? getRawSettings();
  const creds = resolveCredentials(s);
  const keyMap = {
    GEMINI: creds.geminiApiKey,
    CLAUDE: creds.anthropicApiKey,
    OPENAI: creds.openaiApiKey,
  };
  const modelMap = {
    GEMINI: creds.geminiStrategistModel,
    CLAUDE: creds.anthropicModel,
    OPENAI: creds.openaiModel,
  };

  if (!keyMap[provider]) {
    return {
      ok: false,
      provider,
      model: modelMap[provider],
      message: `No ${provider} API key saved yet.`,
    };
  }

  try {
    const res = await callLlmText({
      settings: s,
      role: "commander",
      forceProvider: provider,
      prompt: "Reply with OK only.",
    });
    return {
      ok: true,
      provider: res.provider,
      model: res.model,
      message: `Connected to ${res.provider} (${res.model}). Reply: ${res.text.trim().slice(0, 40)}`,
    };
  } catch (err) {
    return {
      ok: false,
      provider,
      model: modelMap[provider],
      message: err instanceof Error ? err.message : `${provider} test failed.`,
    };
  }
}
