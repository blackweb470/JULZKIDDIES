"use client";

import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  PlugZap,
  Save,
} from "lucide-react";
import { useShell } from "@/components/ShellProvider";
import type {
  AgentRoleKey,
  AgentRoutingConfig,
  DefaultDestinationSetting,
  ExecutionMode,
  LlmProvider,
  MediaEngine,
} from "@/lib/types";

type TabKey = "BRAINS" | "MEDIA" | "META" | "CLOUD";

const AGENT_ROLES: Array<{ key: AgentRoleKey; label: string; desc: string }> = [
  { key: "commander", label: "Commander", desc: "Plans delegation & dispatches specialist agents" },
  { key: "trend_scout", label: "Trend & Pinterest Scout", desc: "Researches social hooks, weather & Pinterest DNA" },
  { key: "competitor_spy", label: "Competitor Spy", desc: "Audits rival brand ads & finds counter-angles" },
  { key: "creative_director", label: "Creative Director", desc: "Writes hooks, captions, Nano Banana & Higgsfield prompts" },
  { key: "ad_critic", label: "Ad Critic (QA)", desc: "Independently scores drafts 0-100 & demands revisions" },
  { key: "media_buyer", label: "Media Buyer", desc: "Optimizes budgets, kills losers & scales winners" },
];

export default function SettingsPage() {
  const { dashboard, notify, refresh } = useShell();
  const s = dashboard?.settings;
  const [tab, setTab] = useState<TabKey>("BRAINS");

  const [geminiKey, setGeminiKey] = useState("");
  const [stratModel, setStratModel] = useState("gemini-3.1-pro-preview");
  const [anthropicKey, setAnthropicKey] = useState("");
  const [anthropicModel, setAnthropicModel] = useState("claude-opus-4-6");
  const [openaiKey, setOpenaiKey] = useState("");
  const [openaiModel, setOpenaiModel] = useState("gpt-4.1");

  const [routing, setRouting] = useState<AgentRoutingConfig>({
    commander: "AUTO",
    trend_scout: "AUTO",
    competitor_spy: "AUTO",
    creative_director: "AUTO",
    ad_critic: "AUTO",
    media_buyer: "AUTO",
  });

  const [imageModel, setImageModel] = useState("gemini-nano-banana-3");
  const [videoModel, setVideoModel] = useState("veo-3.1-generate-preview");
  const [higgsKey, setHiggsKey] = useState("");
  const [higgsUrl, setHiggsUrl] = useState("https://platform.higgsfield.ai");
  const [higgsImgModel, setHiggsImgModel] = useState("higgsfield-ai/soul/v2/standard");
  const [higgsVidModel, setHiggsVidModel] = useState("meta/muse-video-2.0/reference-to-video");
  const [defaultImgEngine, setDefaultImgEngine] = useState<MediaEngine>("HIGGSFIELD");
  const [defaultVidEngine, setDefaultVidEngine] = useState<MediaEngine>("META_MUSE");
  const [metaAiKey, setMetaAiKey] = useState("");
  const [metaAiUrl, setMetaAiUrl] = useState("https://api.meta.ai/v1");
  const [metaImgModel, setMetaImgModel] = useState("muse-image-2.0");
  const [metaVidModel, setMetaVidModel] = useState("muse-video-2.0");

  const [brandName, setBrandName] = useState("");
  const [brandVoice, setBrandVoice] = useState("");
  const [whatsappNumber, setWhatsappNumber] = useState("");
  const [welcomeMsg, setWelcomeMsg] = useState("");
  const [defaultDest, setDefaultDest] = useState<DefaultDestinationSetting>("ALL_THREE");
  const [countries, setCountries] = useState("NG");
  const [ageMin, setAgeMin] = useState("18");
  const [ageMax, setAgeMax] = useState("40");
  const [executionMode, setExecutionMode] = useState<ExecutionMode>("SIMULATION");
  const [liveConfirm, setLiveConfirm] = useState(false);

  const [metaToken, setMetaToken] = useState("");
  const [metaActId, setMetaActId] = useState("");
  const [metaPageId, setMetaPageId] = useState("");
  const [metaIgId, setMetaIgId] = useState("");
  const [metaVersion, setMetaVersion] = useState("v22.0");

  // Supabase & Terminal Africa (TShip)
  const [supabaseUrl, setSupabaseUrl] = useState("https://slxmckkfvndhlqxaheko.supabase.co");
  const [supabaseAnonKey, setSupabaseAnonKey] = useState("");
  const [supabaseServiceKey, setSupabaseServiceKey] = useState("");
  const [syncingSupabase, setSyncingSupabase] = useState(false);

  const [tshipKey, setTshipKey] = useState("");
  const [tshipMode, setTshipMode] = useState<"SANDBOX" | "LIVE">("SANDBOX");
  const [pickupName, setPickupName] = useState("Julz Kiddies Dispatch");
  const [pickupEmail, setPickupEmail] = useState("orders@julzkiddies.com");
  const [pickupPhone, setPickupPhone] = useState("");
  const [pickupLine1, setPickupLine1] = useState("");
  const [pickupCity, setPickupCity] = useState("Ikeja");
  const [pickupState, setPickupState] = useState("Lagos");
  const [pickupCountry, setPickupCountry] = useState("NG");
  const [pickupZip, setPickupZip] = useState("100001");
  const [supportEmail, setSupportEmail] = useState("orders@julzkiddies.com");
  const [storeAddress, setStoreAddress] = useState("");
  const [storeHours, setStoreHours] = useState("Mon–Sat · 9:00 AM – 6:00 PM");
  const [instagramUrl, setInstagramUrl] = useState("");
  const [facebookUrl, setFacebookUrl] = useState("");
  const [tiktokUrl, setTiktokUrl] = useState("");
  const [paystackSecret, setPaystackSecret] = useState("");
  const [paystackPublic, setPaystackPublic] = useState("");

  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState<string | null>(null);
  const [testMessages, setTestMessages] = useState<Record<string, { ok: boolean; msg: string }>>({});
  const [discovering, setDiscovering] = useState(false);
  const [discovered, setDiscovered] = useState<{
    message: string;
    ad_accounts: Array<{ id: string; name: string; currency: string }>;
    pages: Array<{
      id: string;
      name: string;
      instagram_business_account?: { id: string; username?: string } | null;
    }>;
  } | null>(null);

  useEffect(() => {
    if (!s) return;
    setStratModel(s.gemini_strategist_model);
    setAnthropicModel(s.anthropic_model);
    setOpenaiModel(s.openai_model);
    setRouting(s.agent_routing);
    setImageModel(s.gemini_image_model);
    setVideoModel(s.gemini_video_model);
    setHiggsUrl(s.higgsfield_base_url);
    setHiggsImgModel(s.higgsfield_image_model);
    setHiggsVidModel(s.higgsfield_video_model);
    setMetaAiUrl(s.meta_ai_base_url || "https://api.meta.ai/v1");
    setMetaImgModel(s.meta_image_model || "muse-image-2.0");
    setMetaVidModel(s.meta_video_model || "muse-video-2.0");
    setDefaultImgEngine(s.default_image_engine);
    setDefaultVidEngine(s.default_video_engine);
    setBrandName(s.brand_name);
    setBrandVoice(s.brand_voice);
    setWhatsappNumber(s.whatsapp_number);
    setWelcomeMsg(s.welcome_message);
    setDefaultDest(s.default_destination);
    setCountries(s.target_countries.join(", "));
    setAgeMin(String(s.age_min));
    setAgeMax(String(s.age_max));
    setExecutionMode(s.execution_mode);
    setMetaActId(s.meta_ad_account_id);
    setMetaPageId(s.meta_page_id);
    setMetaIgId(s.meta_instagram_user_id);
    setMetaVersion(s.meta_api_version);
    setSupabaseUrl(s.supabase_url || "https://slxmckkfvndhlqxaheko.supabase.co");
    setTshipMode(s.tship_mode || "SANDBOX");
    setPickupName(s.store_pickup_name || "Julz Kiddies Dispatch");
    setPickupEmail(s.store_pickup_email || "orders@julzkiddies.com");
    setPickupPhone(s.store_pickup_phone || "");
    setPickupLine1(s.store_pickup_line1 || "");
    setPickupCity(s.store_pickup_city || "Ikeja");
    setPickupState(s.store_pickup_state || "Lagos");
    setPickupCountry(s.store_pickup_country || "NG");
    setPickupZip(s.store_pickup_zip || "100001");
    setSupportEmail(s.support_email || "orders@julzkiddies.com");
    setStoreAddress(s.store_address || "");
    setStoreHours(s.store_hours || "Mon–Sat · 9:00 AM – 6:00 PM");
    setInstagramUrl(s.instagram_url || "");
    setFacebookUrl(s.facebook_url || "");
    setTiktokUrl(s.tiktok_url || "");
    setPaystackPublic(s.paystack_public_key || "");
  }, [s]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (executionMode === "LIVE" && s?.execution_mode !== "LIVE" && !liveConfirm) {
      notify("error", "Confirm the safety checklist before switching to LIVE Ads.");
      return;
    }
    setSaving(true);
    try {
      const countryCodes = countries
        .split(",")
        .map((c) => c.trim().toUpperCase())
        .filter((c) => c.length === 2);

      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          gemini_api_key: geminiKey.trim() || undefined,
          gemini_strategist_model: stratModel.trim(),
          gemini_image_model: imageModel.trim(),
          gemini_video_model: videoModel.trim(),
          anthropic_api_key: anthropicKey.trim() || undefined,
          anthropic_model: anthropicModel.trim(),
          openai_api_key: openaiKey.trim() || undefined,
          openai_model: openaiModel.trim(),
          higgsfield_api_key: higgsKey.trim() || undefined,
          higgsfield_base_url: higgsUrl.trim(),
          higgsfield_image_model: higgsImgModel.trim(),
          higgsfield_video_model: higgsVidModel.trim(),
          ...(metaAiKey.trim() ? { meta_ai_api_key: metaAiKey.trim() } : {}),
          meta_ai_base_url: metaAiUrl.trim(),
          meta_image_model: metaImgModel.trim(),
          meta_video_model: metaVidModel.trim(),
          default_image_engine: defaultImgEngine,
          default_video_engine: defaultVidEngine,
          agent_routing: routing,
          brand_name: brandName.trim(),
          brand_voice: brandVoice.trim(),
          whatsapp_number: whatsappNumber.trim(),
          welcome_message: welcomeMsg.trim(),
          default_destination: defaultDest,
          target_countries: countryCodes.length > 0 ? countryCodes : ["NG"],
          age_min: Number(ageMin),
          age_max: Number(ageMax),
          execution_mode: executionMode,
          meta_access_token: metaToken.trim() || undefined,
          meta_ad_account_id: metaActId.trim(),
          meta_page_id: metaPageId.trim(),
          meta_instagram_user_id: metaIgId.trim(),
          meta_api_version: metaVersion.trim(),
          supabase_url: supabaseUrl.trim(),
          supabase_anon_key: supabaseAnonKey.trim() || undefined,
          supabase_service_role_key: supabaseServiceKey.trim() || undefined,
          tship_api_key: tshipKey.trim() || undefined,
          tship_mode: tshipMode,
          store_pickup_name: pickupName.trim(),
          store_pickup_email: pickupEmail.trim(),
          store_pickup_phone: pickupPhone.trim(),
          store_pickup_line1: pickupLine1.trim(),
          store_pickup_city: pickupCity.trim(),
          store_pickup_state: pickupState.trim(),
          store_pickup_country: pickupCountry.trim().toUpperCase(),
          store_pickup_zip: pickupZip.trim(),
          support_email: supportEmail.trim(),
          store_address: storeAddress.trim(),
          store_hours: storeHours.trim(),
          instagram_url: instagramUrl.trim(),
          facebook_url: facebookUrl.trim(),
          tiktok_url: tiktokUrl.trim(),
          paystack_secret_key: paystackSecret.trim() || undefined,
          paystack_public_key: paystackPublic.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify("error", data.error || "Save failed.");
      } else {
        setGeminiKey("");
        setAnthropicKey("");
        setOpenaiKey("");
        setHiggsKey("");
        setMetaToken("");
        setSupabaseAnonKey("");
        setSupabaseServiceKey("");
        setTshipKey("");
        setPaystackSecret("");
        setLiveConfirm(false);
        notify("success", "All connections & multi-agent routing saved.");
        await refresh();
      }
    } finally {
      setSaving(false);
    }
  };

  const runTest = async (provider: "GEMINI" | "CLAUDE" | "OPENAI" | "HIGGSFIELD" | "META" | "SUPABASE" | "TSHIP" | "PAYSTACK") => {
    setTesting(provider);
    try {
      const res = await fetch("/api/settings/test-provider", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider }),
      });
      const data = await res.json();
      setTestMessages((prev) => ({
        ...prev,
        [provider]: { ok: Boolean(data.ok), msg: data.message || "Done" },
      }));
      notify(data.ok ? "success" : "error", data.message || `${provider} check finished.`);
    } finally {
      setTesting(null);
    }
  };

  const TestBtn = ({ provider }: { provider: "GEMINI" | "CLAUDE" | "OPENAI" | "HIGGSFIELD" | "META" | "SUPABASE" | "TSHIP" | "PAYSTACK" }) => (
    <button
      type="button"
      onClick={() => void runTest(provider)}
      disabled={testing === provider}
      className="inline-flex items-center gap-1.5 rounded-md border border-[#2c2c35] bg-[#16161b] px-2.5 py-1 text-[11px] text-zinc-200 hover:bg-[#202028] disabled:opacity-50 cursor-pointer"
    >
      {testing === provider ? (
        <Loader2 className="h-3 w-3 animate-spin" />
      ) : (
        <PlugZap className="h-3 w-3" />
      )}
      Test
    </button>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Connections &amp; Multi-Agent Routing
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            Primary stack: Anthropic Claude (brains) + Higgsfield AI (images &amp; Reels), with automatic Google Gemini / Nano Banana 3 fallback.
          </p>
        </div>
      </div>

      {/* Flat Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-[#222228] pb-3">
        {[
          { key: "BRAINS" as const, label: "1. Multi-LLM Brains & Delegation" },
          { key: "MEDIA" as const, label: "2. Higgsfield AI & Gemini Fallback" },
          { key: "META" as const, label: "3. Brand & Meta Ads" },
          { key: "CLOUD" as const, label: "4. Cloud, TShip & Paystack" },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`rounded-md px-3.5 py-1.5 text-xs font-medium border cursor-pointer ${tab === t.key
              ? "bg-zinc-100 text-zinc-950 border-zinc-100"
              : "bg-[#111114] text-zinc-400 border-[#222228] hover:text-white"
              }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <form onSubmit={handleSave} className="space-y-5">
        {tab === "BRAINS" && (
          <>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {/* Anthropic Claude (Primary) */}
              <div className="flat-card p-4 space-y-3 border-emerald-500/30">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-white">Anthropic Claude</span>
                    <span className="rounded bg-emerald-500/15 border border-emerald-500/30 px-1.5 py-0.5 font-mono text-[9px] uppercase text-emerald-400">
                      Primary
                    </span>
                  </div>
                  <TestBtn provider="CLAUDE" />
                </div>
                <div className="text-[11px] text-zinc-500">
                  Primary brain for all agents — Commander, copywriting, QA &amp; media buying. Auto-falls back to Gemini on error.
                </div>
                <input
                  type="password"
                  value={anthropicKey}
                  onChange={(e) => setAnthropicKey(e.target.value)}
                  placeholder={s?.has_anthropic_key ? `Saved (${s.anthropic_key_masked})` : "sk-ant-..."}
                  className="flat-input w-full px-3 py-2 text-xs"
                />
                <input
                  value={anthropicModel}
                  onChange={(e) => setAnthropicModel(e.target.value)}
                  placeholder="claude-opus-4-6"
                  className="flat-input w-full px-3 py-2 text-xs font-mono"
                />
                {testMessages.CLAUDE && (
                  <div className={`text-[11px] ${testMessages.CLAUDE.ok ? "text-emerald-400" : "text-rose-400"}`}>
                    {testMessages.CLAUDE.msg}
                  </div>
                )}
              </div>

              {/* Google Gemini (Fallback) */}
              <div className="flat-card p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-white">Google Gemini</span>
                    <span className="rounded bg-amber-500/15 border border-amber-500/30 px-1.5 py-0.5 font-mono text-[9px] uppercase text-amber-300">
                      Fallback
                    </span>
                  </div>
                  <TestBtn provider="GEMINI" />
                </div>
                <div className="text-[11px] text-zinc-500">
                  Automatic fallback brain + Google Search Grounding &amp; Nano Banana 3 / Veo 3.1 media fallback.
                </div>
                <input
                  type="password"
                  value={geminiKey}
                  onChange={(e) => setGeminiKey(e.target.value)}
                  placeholder={s?.has_gemini_key ? `Saved (${s.gemini_key_masked})` : "AIza..."}
                  className="flat-input w-full px-3 py-2 text-xs"
                />
                <input
                  value={stratModel}
                  onChange={(e) => setStratModel(e.target.value)}
                  placeholder="gemini-3.1-pro-preview"
                  className="flat-input w-full px-3 py-2 text-xs font-mono"
                />
                {testMessages.GEMINI && (
                  <div className={`text-[11px] ${testMessages.GEMINI.ok ? "text-emerald-400" : "text-rose-400"}`}>
                    {testMessages.GEMINI.msg}
                  </div>
                )}
              </div>

              {/* OpenAI (Optional Secondary Fallback) */}
              <div className="flat-card p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-white">OpenAI</span>
                  <TestBtn provider="OPENAI" />
                </div>
                <div className="text-[11px] text-zinc-500">
                  Optional secondary fallback after Claude and Gemini.
                </div>
                <input
                  type="password"
                  value={openaiKey}
                  onChange={(e) => setOpenaiKey(e.target.value)}
                  placeholder={s?.has_openai_key ? `Saved (${s.openai_key_masked})` : "sk-..."}
                  className="flat-input w-full px-3 py-2 text-xs"
                />
                <input
                  value={openaiModel}
                  onChange={(e) => setOpenaiModel(e.target.value)}
                  placeholder="gpt-4.1"
                  className="flat-input w-full px-3 py-2 text-xs font-mono"
                />
                {testMessages.OPENAI && (
                  <div className={`text-[11px] ${testMessages.OPENAI.ok ? "text-emerald-400" : "text-rose-400"}`}>
                    {testMessages.OPENAI.msg}
                  </div>
                )}
              </div>
            </div>

            {/* Per-Agent Brain Assignment Matrix */}
            <div className="flat-card p-5 space-y-4">
              <div>
                <h2 className="text-sm font-semibold text-white">
                  Per-Agent Brain Assignment (Multi-Model Delegation)
                </h2>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Choose which AI model powers each specialist agent. &ldquo;AUTO&rdquo; routes smartly across whichever keys you connected.
                </p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {AGENT_ROLES.map((r) => (
                  <div key={r.key} className="flat-surface p-3 space-y-2">
                    <div>
                      <div className="text-xs font-semibold text-white">{r.label}</div>
                      <div className="text-[11px] text-zinc-500">{r.desc}</div>
                    </div>
                    <select
                      value={routing[r.key]}
                      onChange={(e) =>
                        setRouting((prev) => ({
                          ...prev,
                          [r.key]: e.target.value as LlmProvider,
                        }))
                      }
                      className="flat-input w-full px-2.5 py-1.5 text-xs font-mono"
                    >
                      <option value="AUTO">AUTO (Claude → Gemini fallback)</option>
                      <option value="CLAUDE">Anthropic Claude (Primary)</option>
                      <option value="GEMINI">Google Gemini (Fallback)</option>
                      <option value="OPENAI">OpenAI</option>
                    </select>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        {tab === "MEDIA" && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Higgsfield AI (Primary) */}
            <div className="flat-card p-5 space-y-4 border-emerald-500/30">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-semibold text-white">
                    Higgsfield AI (Static &amp; Video)
                  </h2>
                  <span className="rounded bg-emerald-500/15 border border-emerald-500/30 px-1.5 py-0.5 font-mono text-[9px] uppercase text-emerald-400">
                    Primary
                  </span>
                </div>
                <TestBtn provider="HIGGSFIELD" />
              </div>
              <p className="text-[11px] text-zinc-500">
                Primary image &amp; 9:16 Reel engine. Automatically falls back to Gemini Nano Banana 3 / Veo 3.1 if unconfigured or unavailable.
              </p>
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">
                  Higgsfield API Key (<span className="font-mono text-zinc-300">KEY_ID:KEY_SECRET</span> from{" "}
                  <a
                    href="https://open.higgsfield.ai/api-keys"
                    target="_blank"
                    rel="noreferrer"
                    className="text-emerald-400 underline underline-offset-2"
                  >
                    open.higgsfield.ai/api-keys
                  </a>
                  )
                </label>
                <input
                  type="password"
                  value={higgsKey}
                  onChange={(e) => setHiggsKey(e.target.value)}
                  placeholder={s?.has_higgsfield_key ? `Saved (${s.higgsfield_key_masked})` : "Paste KEY_ID:KEY_SECRET"}
                  className="flat-input w-full px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">Base URL</label>
                <input
                  value={higgsUrl}
                  onChange={(e) => setHiggsUrl(e.target.value)}
                  className="flat-input w-full px-3 py-2 text-xs font-mono"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-zinc-400 mb-1">
                    Static Image Model
                  </label>
                  <input
                    value={higgsImgModel}
                    onChange={(e) => setHiggsImgModel(e.target.value)}
                    className="flat-input w-full px-3 py-2 text-xs font-mono"
                  />
                  <div className="flex flex-wrap gap-1.5 mt-1.5">
                    {[
                      "higgsfield-ai/soul/v2/standard",
                      "higgsfield-ai/soul-cinema",
                    ].map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setHiggsImgModel(m)}
                        className="rounded border border-[#2c2c35] bg-[#16161b] px-1.5 py-0.5 font-mono text-[9px] text-zinc-300 hover:border-emerald-500/40 cursor-pointer"
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] text-zinc-400 mb-1">
                    Video Reel Model
                  </label>
                  <input
                    value={higgsVidModel}
                    onChange={(e) => setHiggsVidModel(e.target.value)}
                    className="flat-input w-full px-3 py-2 text-xs font-mono"
                  />
                  <div className="flex flex-wrap gap-1.5 mt-1.5">
                    {[
                      "meta/muse-video-2.0/reference-to-video",
                      "meta/muse-video-2.0/text-to-video",
                      "meta/muse-video-2.0/video-edit",
                    ].map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setHiggsVidModel(m)}
                        className="rounded border border-[#2c2c35] bg-[#16161b] px-1.5 py-0.5 font-mono text-[9px] text-zinc-300 hover:border-emerald-500/40 cursor-pointer"
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              {testMessages.HIGGSFIELD && (
                <div className={`text-[11px] ${testMessages.HIGGSFIELD.ok ? "text-emerald-400" : "text-rose-400"}`}>
                  {testMessages.HIGGSFIELD.msg}
                </div>
              )}
            </div>

            {/* Nano Banana 3 / Pro + Veo (Automatic Gemini Fallback) */}
            <div className="flat-card p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-semibold text-white">
                    Nano Banana 3 / Pro + Veo 3.1
                  </h2>
                  <span className="rounded bg-amber-500/15 border border-amber-500/30 px-1.5 py-0.5 font-mono text-[9px] uppercase text-amber-300">
                    Fallback
                  </span>
                </div>
                {s?.has_gemini_key && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-mono text-emerald-400">
                    <CheckCircle2 className="h-3 w-3" /> Uses Gemini Key
                  </span>
                )}
              </div>
              <p className="text-[11px] text-zinc-500">
                Automatic fallback whenever Higgsfield AI is unconfigured, rate-limited, or returns an error.
              </p>
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">
                  Image Generation Model
                </label>
                <input
                  value={imageModel}
                  onChange={(e) => setImageModel(e.target.value)}
                  className="flat-input w-full px-3 py-2 text-xs font-mono"
                />
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {[
                    "gemini-nano-banana-3",
                    "gemini-3-pro-image",
                    "gemini-3-pro-image-preview",
                  ].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setImageModel(m)}
                      className="rounded border border-[#2c2c35] bg-[#16161b] px-2 py-0.5 font-mono text-[10px] text-zinc-300 hover:border-emerald-500/40 cursor-pointer"
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">
                  Video Reel Model (Veo)
                </label>
                <input
                  value={videoModel}
                  onChange={(e) => setVideoModel(e.target.value)}
                  className="flat-input w-full px-3 py-2 text-xs font-mono"
                />
              </div>
            </div>

            {/* Meta Muse Video 2 (Primary Video Engine) */}
            <div className="lg:col-span-2 flat-card p-5 space-y-4 border-emerald-500/30">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-semibold text-white">
                    Meta Muse Video 2 (Primary Video Engine)
                  </h2>
                  <span className="rounded bg-emerald-500/15 border border-emerald-500/30 px-1.5 py-0.5 font-mono text-[9px] uppercase text-emerald-300">
                    Primary Video
                  </span>
                </div>
                {s?.has_meta_ai_key && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-mono text-emerald-400">
                    <CheckCircle2 className="h-3 w-3" /> Connected ({s.meta_ai_key_source})
                  </span>
                )}
              </div>
              <p className="text-[11px] text-zinc-400">
                Meta Model API (<span className="font-mono text-zinc-300">muse-video-2.0</span>) for authentic 9:16 AI Reels with native audio. Automatically falls back to Higgsfield AI → Gemini Veo 3.1 if unconfigured or rate-limited.
              </p>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] text-zinc-400 mb-1">
                    Meta Model API Key (<span className="font-mono">META_AI_API_KEY</span>)
                  </label>
                  <input
                    type="password"
                    value={metaAiKey}
                    onChange={(e) => setMetaAiKey(e.target.value)}
                    placeholder={s?.has_meta_ai_key ? `Saved (${s.meta_ai_key_masked})` : "Paste Meta Model API key"}
                    className="flat-input w-full px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-zinc-400 mb-1">Base URL</label>
                  <input
                    value={metaAiUrl}
                    onChange={(e) => setMetaAiUrl(e.target.value)}
                    className="flat-input w-full px-3 py-2 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-zinc-400 mb-1">Image Model ID</label>
                  <input
                    value={metaImgModel}
                    onChange={(e) => setMetaImgModel(e.target.value)}
                    className="flat-input w-full px-3 py-2 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-zinc-400 mb-1">Video Model ID</label>
                  <input
                    value={metaVidModel}
                    onChange={(e) => setMetaVidModel(e.target.value)}
                    className="flat-input w-full px-3 py-2 text-xs font-mono"
                  />
                </div>
              </div>
            </div>

            {/* Defaults */}
            <div className="lg:col-span-2 flat-card p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">
                  Default Static Image Engine
                </label>
                <select
                  value={defaultImgEngine}
                  onChange={(e) => setDefaultImgEngine(e.target.value as MediaEngine)}
                  className="flat-input w-full px-3 py-2 text-xs"
                >
                  <option value="META_MUSE">Meta Muse Image 2 (Primary — muse-image-2.0)</option>
                  <option value="HIGGSFIELD">Higgsfield AI (Secondary — Soul 2)</option>
                  <option value="NANO_BANANA">Nano Banana 3 / Pro (Gemini Fallback)</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">
                  Default Video Reel Engine
                </label>
                <select
                  value={defaultVidEngine}
                  onChange={(e) => setDefaultVidEngine(e.target.value as MediaEngine)}
                  className="flat-input w-full px-3 py-2 text-xs"
                >
                  <option value="HIGGSFIELD">Higgsfield AI (Primary — Wan 2.7 / Kling / Seedance)</option>
                  <option value="NANO_BANANA">Google Veo 3.1 Full (Gemini Fallback)</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {tab === "META" && (
          <div className="space-y-4">
            <div className="flat-card p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">Brand Name</label>
                <input
                  value={brandName}
                  onChange={(e) => setBrandName(e.target.value)}
                  className="flat-input w-full px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">Default Destination</label>
                <select
                  value={defaultDest}
                  onChange={(e) => setDefaultDest(e.target.value as DefaultDestinationSetting)}
                  className="flat-input w-full px-3 py-2 text-xs"
                >
                  <option value="ALL_THREE">All 3 Mixed (Website + WhatsApp + IG DM)</option>
                  <option value="BOTH">WhatsApp + Instagram DM</option>
                  <option value="WHATSAPP">WhatsApp Only</option>
                  <option value="INSTAGRAM_DIRECT">Instagram DMs Only</option>
                  <option value="WEBSITE">Website Shop Now Only</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">WhatsApp Number</label>
                <input
                  value={whatsappNumber}
                  onChange={(e) => setWhatsappNumber(e.target.value)}
                  placeholder="+15551234567"
                  className="flat-input w-full px-3 py-2 text-xs"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[11px] text-zinc-400 mb-1">Countries</label>
                  <input
                    value={countries}
                    onChange={(e) => setCountries(e.target.value)}
                    className="flat-input w-full px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-zinc-400 mb-1">Age Min</label>
                  <input
                    type="number"
                    value={ageMin}
                    onChange={(e) => setAgeMin(e.target.value)}
                    className="flat-input w-full px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-zinc-400 mb-1">Age Max</label>
                  <input
                    type="number"
                    value={ageMax}
                    onChange={(e) => setAgeMax(e.target.value)}
                    className="flat-input w-full px-3 py-2 text-xs"
                  />
                </div>
              </div>
              <div className="md:col-span-2">
                <label className="block text-[11px] text-zinc-400 mb-1">Brand Voice</label>
                <textarea
                  rows={2}
                  value={brandVoice}
                  onChange={(e) => setBrandVoice(e.target.value)}
                  className="flat-input w-full px-3 py-2 text-xs"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-[11px] text-zinc-400 mb-1">DM / WhatsApp Welcome Message</label>
                <input
                  value={welcomeMsg}
                  onChange={(e) => setWelcomeMsg(e.target.value)}
                  className="flat-input w-full px-3 py-2 text-xs"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-[11px] text-zinc-400 mb-1">Public Store Address (Shown on /store/about)</label>
                <input
                  value={storeAddress}
                  onChange={(e) => setStoreAddress(e.target.value)}
                  placeholder="Enter your physical store address"
                  className="flat-input w-full px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">Support Email</label>
                <input
                  value={supportEmail}
                  onChange={(e) => setSupportEmail(e.target.value)}
                  placeholder="orders@julzkiddies.com"
                  className="flat-input w-full px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">Opening Hours</label>
                <input
                  value={storeHours}
                  onChange={(e) => setStoreHours(e.target.value)}
                  placeholder="Mon–Sat · 9:00 AM – 6:00 PM"
                  className="flat-input w-full px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">Instagram URL</label>
                <input
                  value={instagramUrl}
                  onChange={(e) => setInstagramUrl(e.target.value)}
                  placeholder="https://instagram.com/julzkiddies"
                  className="flat-input w-full px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">Facebook Page URL</label>
                <input
                  value={facebookUrl}
                  onChange={(e) => setFacebookUrl(e.target.value)}
                  placeholder="https://facebook.com/julzkiddies"
                  className="flat-input w-full px-3 py-2 text-xs"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-[11px] text-zinc-400 mb-1">TikTok URL (Optional)</label>
                <input
                  value={tiktokUrl}
                  onChange={(e) => setTiktokUrl(e.target.value)}
                  placeholder="https://tiktok.com/@julzkiddies"
                  className="flat-input w-full px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div className="flat-card p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-white">
                  Meta Marketing API v22.0 (Existing Funded Ad Account)
                </h2>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={discovering}
                    onClick={async () => {
                      setDiscovering(true);
                      try {
                        const res = await fetch("/api/meta/discover", { method: "POST" });
                        const data = await res.json();
                        setDiscovered(data);
                        notify(data.ok ? "success" : "error", data.message || "Discovery complete.");
                      } finally {
                        setDiscovering(false);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 rounded-md border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300 hover:bg-emerald-500/20 disabled:opacity-50 cursor-pointer"
                  >
                    {discovering ? <Loader2 className="h-3 w-3 animate-spin" /> : <PlugZap className="h-3 w-3" />}
                    Auto-Discover My IDs
                  </button>
                  <TestBtn provider="META" />
                </div>
              </div>
              {discovered && (discovered.ad_accounts.length > 0 || discovered.pages.length > 0) && (
                <div className="flat-surface p-3 space-y-2 text-[11px]">
                  <div className="text-zinc-400">{discovered.message}</div>
                  {discovered.ad_accounts.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      <span className="text-zinc-500 mr-1">Ad Accounts:</span>
                      {discovered.ad_accounts.map((a) => (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() => setMetaActId(a.id)}
                          className="rounded border border-[#2c2c35] bg-[#111114] px-2 py-0.5 font-mono text-zinc-200 hover:border-emerald-500/50 cursor-pointer"
                        >
                          {a.name} ({a.id} • {a.currency})
                        </button>
                      ))}
                    </div>
                  )}
                  {discovered.pages.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      <span className="text-zinc-500 mr-1">Pages + IG:</span>
                      {discovered.pages.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            setMetaPageId(p.id);
                            if (p.instagram_business_account?.id) {
                              setMetaIgId(p.instagram_business_account.id);
                            }
                          }}
                          className="rounded border border-[#2c2c35] bg-[#111114] px-2 py-0.5 font-mono text-zinc-200 hover:border-emerald-500/50 cursor-pointer"
                        >
                          {p.name}
                          {p.instagram_business_account?.username
                            ? ` (@${p.instagram_business_account.username})`
                            : " (no IG linked)"}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="md:col-span-2">
                  <input
                    type="password"
                    value={metaToken}
                    onChange={(e) => setMetaToken(e.target.value)}
                    placeholder={s?.has_meta_token ? `Saved (${s.meta_token_masked})` : "System User Token (EAAG...)"}
                    className="flat-input w-full px-3 py-2 text-xs"
                  />
                </div>
                <input
                  value={metaActId}
                  onChange={(e) => setMetaActId(e.target.value)}
                  placeholder="act_1234567890"
                  className="flat-input px-3 py-2 text-xs font-mono"
                />
                <input
                  value={metaPageId}
                  onChange={(e) => setMetaPageId(e.target.value)}
                  placeholder="Facebook Page ID"
                  className="flat-input px-3 py-2 text-xs font-mono"
                />
                <input
                  value={metaIgId}
                  onChange={(e) => setMetaIgId(e.target.value)}
                  placeholder="Instagram User ID (v22+)"
                  className="flat-input px-3 py-2 text-xs font-mono"
                />
                <input
                  value={metaVersion}
                  onChange={(e) => setMetaVersion(e.target.value)}
                  placeholder="v22.0"
                  className="flat-input px-3 py-2 text-xs font-mono"
                />
              </div>
              {testMessages.META && (
                <div className={`text-[11px] ${testMessages.META.ok ? "text-emerald-400" : "text-rose-400"}`}>
                  {testMessages.META.msg}
                </div>
              )}
            </div>

            <div className="flat-card p-5 space-y-3">
              <h2 className="text-sm font-semibold text-white">Execution Mode</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setExecutionMode("SIMULATION")}
                  className={`rounded-lg border p-3.5 text-left cursor-pointer ${executionMode === "SIMULATION"
                    ? "border-amber-500/50 bg-amber-500/10"
                    : "border-[#27272f] bg-[#141418]"
                    }`}
                >
                  <div className="text-xs font-semibold text-amber-300">SIMULATION (Safe)</div>
                  <div className="text-[11px] text-zinc-400 mt-0.5">
                    Zero ad spend; preview payloads, multi-agent delegation &amp; simulated metrics.
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setExecutionMode("LIVE")}
                  className={`rounded-lg border p-3.5 text-left cursor-pointer ${executionMode === "LIVE"
                    ? "border-emerald-500/50 bg-emerald-500/10"
                    : "border-[#27272f] bg-[#141418]"
                    }`}
                >
                  <div className="text-xs font-semibold text-emerald-300">LIVE META ADS</div>
                  <div className="text-[11px] text-zinc-400 mt-0.5">
                    Publishes generated ads directly to your funded Meta Ad Account.
                  </div>
                </button>
              </div>
              {executionMode === "LIVE" && s?.execution_mode !== "LIVE" && (
                <label className="flex items-start gap-2 text-xs text-amber-200 bg-amber-500/10 border border-amber-500/30 rounded-lg p-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={liveConfirm}
                    onChange={(e) => setLiveConfirm(e.target.checked)}
                    className="mt-0.5"
                  />
                  <span>
                    <AlertTriangle className="h-3.5 w-3.5 inline mr-1" />
                    I confirm my hard daily spend cap is set AND I configured a backup account spend limit in Meta Ads Manager.
                  </span>
                </label>
              )}
            </div>
          </div>
        )}

        {tab === "CLOUD" && (
          <div className="space-y-4">
            {/* Supabase Backend */}
            <div className="flat-card p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-white">Supabase Backend (julz kiddies)</h2>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Run <code className="text-emerald-300">supabase/migrations/001_jyzkiddies_schema.sql</code> in your Supabase SQL Editor, then paste your keys to sync.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <TestBtn provider="SUPABASE" />
                  <button
                    type="button"
                    disabled={syncingSupabase}
                    onClick={async () => {
                      setSyncingSupabase(true);
                      try {
                        const res = await fetch("/api/supabase/sync", { method: "POST" });
                        const json = await res.json();
                        notify(res.ok ? "success" : "error", json.message || json.error || "Sync complete.");
                      } finally {
                        setSyncingSupabase(false);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 rounded-md bg-emerald-500 px-3 py-1 text-[11px] font-semibold text-zinc-950 hover:bg-emerald-400 cursor-pointer disabled:opacity-50"
                  >
                    {syncingSupabase && <Loader2 className="h-3 w-3 animate-spin" />}
                    Sync All to Supabase
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="md:col-span-2">
                  <label className="block text-[11px] text-zinc-500 mb-1">Supabase Project URL</label>
                  <input
                    value={supabaseUrl}
                    onChange={(e) => setSupabaseUrl(e.target.value)}
                    placeholder="https://slxmckkfvndhlqxaheko.supabase.co"
                    className="flat-input w-full px-3 py-2 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-zinc-500 mb-1">Anon / Publishable Key</label>
                  <input
                    type="password"
                    value={supabaseAnonKey}
                    onChange={(e) => setSupabaseAnonKey(e.target.value)}
                    placeholder={s?.has_supabase_anon_key ? `Saved (${s.supabase_anon_key_masked})` : "eyJ... / sb_publishable_..."}
                    className="flat-input w-full px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-zinc-500 mb-1">Service Role Key (Server-Side Only)</label>
                  <input
                    type="password"
                    value={supabaseServiceKey}
                    onChange={(e) => setSupabaseServiceKey(e.target.value)}
                    placeholder={s?.has_supabase_service_key ? `Saved (${s.supabase_service_key_masked})` : "eyJ... / sb_secret_..."}
                    className="flat-input w-full px-3 py-2 text-xs"
                  />
                </div>
              </div>
              {testMessages.SUPABASE && (
                <div className={`text-[11px] ${testMessages.SUPABASE.ok ? "text-emerald-400" : "text-rose-400"}`}>
                  {testMessages.SUPABASE.msg}
                </div>
              )}
            </div>

            {/* Terminal Africa (TShip) Logistics */}
            <div className="flat-card p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-white">Terminal Africa (TShip) Logistics</h2>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Lets shoppers pick couriers &amp; rates on /store and automatically schedules doorstep pickup once payment is confirmed.
                  </p>
                </div>
                <TestBtn provider="TSHIP" />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-zinc-500 mb-1">TShip Secret API Key</label>
                  <input
                    type="password"
                    value={tshipKey}
                    onChange={(e) => setTshipKey(e.target.value)}
                    placeholder={s?.has_tship_key ? `Saved (${s.tship_key_masked})` : "sk_test_... / sk_live_..."}
                    className="flat-input w-full px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-zinc-500 mb-1">Environment</label>
                  <select
                    value={tshipMode}
                    onChange={(e) => setTshipMode(e.target.value as "SANDBOX" | "LIVE")}
                    className="flat-input w-full px-3 py-2 text-xs"
                  >
                    <option value="SANDBOX">SANDBOX (sandbox.terminal.africa)</option>
                    <option value="LIVE">LIVE (api.terminal.africa)</option>
                  </select>
                </div>
                <input value={pickupName} onChange={(e) => setPickupName(e.target.value)} placeholder="Store Pickup Contact Name" className="flat-input px-3 py-2 text-xs" />
                <input value={pickupPhone} onChange={(e) => setPickupPhone(e.target.value)} placeholder="Pickup Phone (+234...)" className="flat-input px-3 py-2 text-xs" />
                <input value={pickupEmail} onChange={(e) => setPickupEmail(e.target.value)} placeholder="Pickup Email" className="flat-input px-3 py-2 text-xs" />
                <input value={pickupLine1} onChange={(e) => setPickupLine1(e.target.value)} placeholder="Store Pickup Street Address" className="flat-input px-3 py-2 text-xs" />
                <input value={pickupCity} onChange={(e) => setPickupCity(e.target.value)} placeholder="Pickup City (e.g. Ikeja)" className="flat-input px-3 py-2 text-xs" />
                <input value={pickupState} onChange={(e) => setPickupState(e.target.value)} placeholder="Pickup State (e.g. Lagos)" className="flat-input px-3 py-2 text-xs" />
                <input value={pickupCountry} onChange={(e) => setPickupCountry(e.target.value)} placeholder="Country (NG)" className="flat-input px-3 py-2 text-xs font-mono" />
                <input value={pickupZip} onChange={(e) => setPickupZip(e.target.value)} placeholder="Postal Code (100001)" className="flat-input px-3 py-2 text-xs font-mono" />
              </div>
              {testMessages.TSHIP && (
                <div className={`text-[11px] ${testMessages.TSHIP.ok ? "text-emerald-400" : "text-rose-400"}`}>
                  {testMessages.TSHIP.msg}
                </div>
              )}
            </div>

            {/* Paystack Payments */}
            <div className="flat-card p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-white">Paystack Payments (Card, Transfer, USSD)</h2>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Server-side verified Paystack checkout with HMAC-SHA512 webhook protection. Auto-schedules Terminal Africa pickup on verified payment.
                  </p>
                </div>
                <TestBtn provider="PAYSTACK" />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-zinc-500 mb-1">Paystack Secret Key (Server-Side Only)</label>
                  <input
                    type="password"
                    value={paystackSecret}
                    onChange={(e) => setPaystackSecret(e.target.value)}
                    placeholder={s?.has_paystack_key ? `Saved (${s.paystack_key_masked})` : "sk_test_... / sk_live_..."}
                    className="flat-input w-full px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-zinc-500 mb-1">Paystack Public Key</label>
                  <input
                    value={paystackPublic}
                    onChange={(e) => setPaystackPublic(e.target.value)}
                    placeholder="pk_test_... / pk_live_..."
                    className="flat-input w-full px-3 py-2 text-xs font-mono"
                  />
                </div>
              </div>
              <div className="flat-surface p-3 text-[11px] text-zinc-400 space-y-1">
                <div>
                  <strong className="text-zinc-200">Paystack Webhook URL:</strong>{" "}
                  <code className="text-emerald-300">
                    {(s?.public_base_url || "https://YOUR_DOMAIN")}/api/webhooks/paystack
                  </code>
                </div>
                <div>
                  <strong className="text-zinc-200">Security Lockdown Active:</strong> Direct anonymous Supabase DB reads are revoked, cross-origin browser requests are blocked by strict CORS, and all admin API routes require signed admin session cookies.
                </div>
              </div>
              {testMessages.PAYSTACK && (
                <div className={`text-[11px] ${testMessages.PAYSTACK.ok ? "text-emerald-400" : "text-rose-400"}`}>
                  {testMessages.PAYSTACK.msg}
                </div>
              )}
            </div>
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-5 py-2.5 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50 cursor-pointer"
          >
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            Save Configuration
          </button>
        </div>
      </form>
    </div>
  );
}
