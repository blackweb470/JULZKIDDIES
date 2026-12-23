"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  CalendarDays,
  Clapperboard,
  Image as ImageIcon,
  Loader2,
  Plus,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { useShell } from "@/components/ShellProvider";
import type {
  ContentPillar,
  ContentPillarGoal,
  CreativeFormat,
  MediaEngine,
  OrganicPost,
  OrganicPostStatus,
  Product,
} from "@/lib/types";

const GOAL_LABEL: Record<ContentPillarGoal, string> = {
  BRAND_AWARENESS: "Awareness",
  EDUCATION: "Education",
  SOCIAL_PROOF: "Social Proof",
  LIFESTYLE: "Lifestyle",
  SOFT_PROMO: "Soft Promo",
};

const STATUS_STYLE: Record<OrganicPostStatus, string> = {
  DRAFT: "border-[#2c2c35] bg-[#16161b] text-zinc-300",
  SCHEDULED: "border-sky-500/40 bg-sky-500/10 text-sky-300",
  PUBLISHING: "border-amber-500/40 bg-amber-500/10 text-amber-300",
  PUBLISHED: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300",
  FAILED: "border-rose-500/40 bg-rose-500/10 text-rose-300",
};

export default function BrandContentPage() {
  const { dashboard, notify, refresh } = useShell();
  const [pillars, setPillars] = useState<ContentPillar[]>([]);
  const [posts, setPosts] = useState<OrganicPost[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"ALL" | OrganicPostStatus>("ALL");

  const [postsPerDay, setPostsPerDay] = useState("1");
  const [postHourUtc, setPostHourUtc] = useState("15");
  const [publicBaseUrl, setPublicBaseUrl] = useState("");
  const [savingCadence, setSavingCadence] = useState(false);

  const [generatingPlan, setGeneratingPlan] = useState(false);
  const [publishingId, setPublishingId] = useState<number | null>(null);

  const [showAddPillar, setShowAddPillar] = useState(false);
  const [pName, setPName] = useState("");
  const [pGoal, setPGoal] = useState<ContentPillarGoal>("BRAND_AWARENESS");
  const [pDesc, setPDesc] = useState("");
  const [pShare, setPShare] = useState("20");
  const [savingPillar, setSavingPillar] = useState(false);

  const [showCreatePost, setShowCreatePost] = useState(false);
  const [cpPillarId, setCpPillarId] = useState("");
  const [cpProductId, setCpProductId] = useState("");
  const [cpFormat, setCpFormat] = useState<CreativeFormat>("STATIC_IMAGE");
  const [cpEngine, setCpEngine] = useState<MediaEngine>("HIGGSFIELD");
  const [cpTopic, setCpTopic] = useState("");
  const [cpSchedule, setCpSchedule] = useState("");
  const [creatingPost, setCreatingPost] = useState(false);
  const [syncingInsights, setSyncingInsights] = useState(false);
  const [refreshingTrends, setRefreshingTrends] = useState(false);
  const [promotingId, setPromotingId] = useState<number | null>(null);

  const loadAll = useCallback(async () => {
    try {
      const [plRes, poRes, prRes] = await Promise.all([
        fetch("/api/content/pillars", { cache: "no-store" }),
        fetch("/api/content/posts", { cache: "no-store" }),
        fetch("/api/products", { cache: "no-store" }),
      ]);
      if (plRes.ok) {
        const d = await plRes.json();
        setPillars(d.pillars ?? []);
      }
      if (poRes.ok) {
        const d = await poRes.json();
        setPosts(d.posts ?? []);
      }
      if (prRes.ok) {
        const d = await prRes.json();
        setProducts(d.products ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    const s = dashboard?.settings;
    if (!s) return;
    setPostsPerDay(String(s.organic_posts_per_day ?? 1));
    setPostHourUtc(String(s.organic_post_hour_utc ?? 15));
    setPublicBaseUrl(s.public_base_url ?? "");
  }, [dashboard?.settings]);

  const handleToggleOrganicAutopilot = async () => {
    const next = !dashboard?.settings.organic_autopilot_enabled;
    const res = await fetch("/api/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ organic_autopilot_enabled: next }),
    });
    if (res.ok) {
      notify(
        next ? "success" : "info",
        `Daily Organic Autopilot turned ${next ? "ON" : "OFF"}.`
      );
      await refresh();
    }
  };

  const handleSaveCadence = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCadence(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          organic_posts_per_day: Math.min(5, Math.max(1, Number(postsPerDay) || 1)),
          organic_post_hour_utc: Math.min(23, Math.max(0, Number(postHourUtc) || 15)),
          public_base_url: publicBaseUrl.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify("error", data.error || "Failed to save cadence.");
      } else {
        notify("success", "Daily cadence & public HTTPS URL saved.");
        await refresh();
      }
    } finally {
      setSavingCadence(false);
    }
  };

  const handleGenerateWeekly = async () => {
    setGeneratingPlan(true);
    try {
      const res = await fetch("/api/content/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "WEEKLY_PLAN", days: 7 }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify("error", data.error || "Could not generate 7-day plan.");
      } else {
        notify(
          "success",
          `Generated ${data.posts?.length ?? 7} scheduled organic posts across your active pillars.`
        );
        await loadAll();
      }
    } finally {
      setGeneratingPlan(false);
    }
  };

  const handleAddPillar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pName.trim()) return;
    setSavingPillar(true);
    try {
      const res = await fetch("/api/content/pillars", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: pName.trim(),
          goal: pGoal,
          description: pDesc.trim(),
          target_share_pct: Math.min(100, Math.max(5, Number(pShare) || 20)),
        }),
      });
      if (res.ok) {
        setPName("");
        setPDesc("");
        setPShare("20");
        setShowAddPillar(false);
        notify("success", "Content pillar added.");
        await loadAll();
      } else {
        const d = await res.json();
        notify("error", d.error || "Failed to add pillar.");
      }
    } finally {
      setSavingPillar(false);
    }
  };

  const handleTogglePillar = async (p: ContentPillar) => {
    const res = await fetch(`/api/content/pillars/${p.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active: !p.active }),
    });
    if (res.ok) await loadAll();
  };

  const handleDeletePillar = async (id: number) => {
    await fetch(`/api/content/pillars/${id}`, { method: "DELETE" });
    await loadAll();
  };

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingPost(true);
    try {
      const res = await fetch("/api/content/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "SINGLE",
          pillar_id: cpPillarId ? Number(cpPillarId) : null,
          product_id: cpProductId ? Number(cpProductId) : null,
          format: cpFormat,
          media_engine: cpEngine,
          custom_topic: cpTopic.trim() || undefined,
          scheduled_for: cpSchedule ? new Date(cpSchedule).toISOString() : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify("error", data.error || "Failed to create post.");
      } else {
        setShowCreatePost(false);
        setCpTopic("");
        setCpSchedule("");
        notify("success", `Created organic post "${data.post.title}".`);
        await loadAll();
      }
    } finally {
      setCreatingPost(false);
    }
  };

  const handlePublishPost = async (postId: number) => {
    setPublishingId(postId);
    try {
      const res = await fetch(`/api/content/posts/${postId}/publish`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        notify("error", data.error || "Publish failed.");
      } else {
        notify(
          "success",
          data.mode === "LIVE"
            ? `Published LIVE to Instagram (Media ID: ${data.post.meta_media_id}).`
            : `Published (Simulation): ${data.post.reach} reach, ${data.post.saves} saves.`
        );
        await loadAll();
      }
    } finally {
      setPublishingId(null);
    }
  };

  const handleDeletePost = async (id: number) => {
    await fetch(`/api/content/posts/${id}`, { method: "DELETE" });
    await loadAll();
  };

  const handleSyncOrganicInsights = async () => {
    setSyncingInsights(true);
    try {
      const res = await fetch("/api/content/posts/sync-insights", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        notify("error", data.error || "Sync failed.");
      } else {
        notify("success", `Synced IG reach, saves & shares for ${data.synced ?? 0} post(s).`);
        await loadAll();
      }
    } finally {
      setSyncingInsights(false);
    }
  };

  const handleTrendRefresh = async (generateTrendVideoAd: boolean) => {
    setRefreshingTrends(true);
    try {
      const res = await fetch("/api/content/trend-refresh", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          max_edits: 5,
          generate_trend_video_ad: generateTrendVideoAd,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify("error", data.error || "Trend refresh failed.");
      } else {
        notify("success", data.summary || "Updated queued posts for live trends.");
        await loadAll();
        await refresh();
      }
    } finally {
      setRefreshingTrends(false);
    }
  };

  const handlePromotePost = async (postId: number) => {
    setPromotingId(postId);
    try {
      const res = await fetch(`/api/content/posts/${postId}/promote`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        notify("error", data.error || "Could not spark post to paid ad.");
      } else {
        notify("success", data.message || "Sparked organic post to paid ad!");
        await refresh();
      }
    } finally {
      setPromotingId(null);
    }
  };

  const filteredPosts = posts.filter((p) =>
    filter === "ALL" ? true : p.status === filter
  );

  const organicOn = dashboard?.settings.organic_autopilot_enabled ?? false;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Brand Content &amp; Daily Posting
          </h1>
          <p className="text-xs text-zinc-400 mt-1">
            Organic brand-awareness content pillars, 7-day calendar generator, and Instagram Graph API v22.0 publishing.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleToggleOrganicAutopilot()}
            className={`rounded-md border px-3 py-1.5 text-xs font-medium cursor-pointer ${
              organicOn
                ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                : "border-[#27272f] bg-[#141418] text-zinc-400"
            }`}
          >
            Daily Autopilot {organicOn ? "ON" : "OFF"}
          </button>
          <button
            type="button"
            onClick={() => void handleTrendRefresh(false)}
            disabled={refreshingTrends}
            className="inline-flex items-center gap-1.5 rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs font-medium text-amber-300 hover:bg-amber-500/20 disabled:opacity-50 cursor-pointer"
          >
            {refreshingTrends ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            Trend Quick-Edit Posts
          </button>
          <button
            type="button"
            onClick={() => void handleTrendRefresh(true)}
            disabled={refreshingTrends}
            className="inline-flex items-center gap-1.5 rounded-md bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50 cursor-pointer"
          >
            {refreshingTrends ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Clapperboard className="h-3.5 w-3.5" />
            )}
            Trend Sync + AI Video Ad
          </button>
          <button
            type="button"
            onClick={() => void handleSyncOrganicInsights()}
            disabled={syncingInsights}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#2c2c35] bg-[#16161b] px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-[#1f1f27] disabled:opacity-50 cursor-pointer"
          >
            {syncingInsights ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            Sync IG Insights
          </button>
          <button
            type="button"
            onClick={() => void handleGenerateWeekly()}
            disabled={generatingPlan}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#2c2c35] bg-[#16161b] px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-[#1f1f27] disabled:opacity-50 cursor-pointer"
          >
            {generatingPlan ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <CalendarDays className="h-3.5 w-3.5" />
            )}
            {generatingPlan ? "Generating..." : "Generate 7-Day Plan"}
          </button>
          <button
            type="button"
            onClick={() => setShowCreatePost(true)}
            className="inline-flex items-center gap-1.5 rounded-md bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Create Post
          </button>
        </div>
      </div>

      {/* Cadence & Public HTTPS URL Bar */}
      <form
        onSubmit={handleSaveCadence}
        className="flat-card p-4 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
      >
        <div className="md:col-span-2">
          <label className="block text-[10px] font-mono uppercase text-zinc-500 mb-1">
            Posts / Day
          </label>
          <input
            type="number"
            min={1}
            max={5}
            value={postsPerDay}
            onChange={(e) => setPostsPerDay(e.target.value)}
            className="flat-input w-full px-3 py-2 text-xs tabular-nums"
          />
        </div>
        <div className="md:col-span-2">
          <label className="block text-[10px] font-mono uppercase text-zinc-500 mb-1">
            Post Hour (UTC)
          </label>
          <input
            type="number"
            min={0}
            max={23}
            value={postHourUtc}
            onChange={(e) => setPostHourUtc(e.target.value)}
            className="flat-input w-full px-3 py-2 text-xs tabular-nums"
          />
        </div>
        <div className="md:col-span-6">
          <label className="block text-[10px] font-mono uppercase text-zinc-500 mb-1">
            Public HTTPS Base URL (shared with Meta Webhooks &amp; IG Media Publishing)
          </label>
          <input
            value={publicBaseUrl}
            onChange={(e) => setPublicBaseUrl(e.target.value)}
            placeholder="https://your-domain.com (or ngrok / Cloudflare Tunnel URL)"
            className="flat-input w-full px-3 py-2 text-xs font-mono"
          />
        </div>
        <div className="md:col-span-2">
          <button
            type="submit"
            disabled={savingCadence}
            className="w-full rounded-md bg-zinc-100 px-3 py-2 text-xs font-semibold text-zinc-950 hover:bg-white disabled:opacity-50 cursor-pointer"
          >
            {savingCadence ? "Saving..." : "Save Cadence"}
          </button>
        </div>
      </form>

      {/* Content Pillars */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-white">
            Content Pillars ({pillars.filter((p) => p.active).length} active)
          </h2>
          <button
            type="button"
            onClick={() => setShowAddPillar(!showAddPillar)}
            className="inline-flex items-center gap-1 rounded-md border border-[#2c2c35] bg-[#16161b] px-2.5 py-1 text-xs text-zinc-200 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Pillar
          </button>
        </div>

        {showAddPillar && (
          <form onSubmit={handleAddPillar} className="flat-card p-4 grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end">
            <div className="md:col-span-3">
              <label className="block text-[10px] text-zinc-500 mb-1">Pillar Name</label>
              <input
                value={pName}
                onChange={(e) => setPName(e.target.value)}
                placeholder="e.g. Behind the Fabric"
                className="flat-input w-full px-3 py-2 text-xs"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-[10px] text-zinc-500 mb-1">Goal</label>
              <select
                value={pGoal}
                onChange={(e) => setPGoal(e.target.value as ContentPillarGoal)}
                className="flat-input w-full px-2.5 py-2 text-xs"
              >
                {Object.entries(GOAL_LABEL).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div className="md:col-span-4">
              <label className="block text-[10px] text-zinc-500 mb-1">Description</label>
              <input
                value={pDesc}
                onChange={(e) => setPDesc(e.target.value)}
                placeholder="What this pillar posts about..."
                className="flat-input w-full px-3 py-2 text-xs"
              />
            </div>
            <div className="md:col-span-1">
              <label className="block text-[10px] text-zinc-500 mb-1">Share %</label>
              <input
                type="number"
                min={5}
                max={100}
                value={pShare}
                onChange={(e) => setPShare(e.target.value)}
                className="flat-input w-full px-2 py-2 text-xs tabular-nums"
              />
            </div>
            <div className="md:col-span-2">
              <button
                type="submit"
                disabled={savingPillar}
                className="w-full rounded-md bg-emerald-500 px-3 py-2 text-xs font-semibold text-zinc-950 cursor-pointer"
              >
                {savingPillar ? "Saving..." : "Save Pillar"}
              </button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {pillars.map((p) => (
            <div
              key={p.id}
              className={`flat-card p-3.5 flex flex-col gap-2 ${
                p.active ? "" : "opacity-55"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <span className="font-mono text-[9px] px-1.5 py-0.5 rounded border border-[#2c2c35] bg-[#16161b] text-emerald-300">
                  {GOAL_LABEL[p.goal]} • {p.target_share_pct}%
                </span>
                <button
                  type="button"
                  onClick={() => void handleDeletePillar(p.id)}
                  className="text-zinc-600 hover:text-rose-400 cursor-pointer"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
              <div className="text-xs font-semibold text-white">{p.name}</div>
              <p className="text-[11px] text-zinc-500 line-clamp-2 flex-1">
                {p.description}
              </p>
              <div className="flex items-center justify-between pt-2 border-t border-[#1e1e26]">
                <span className="font-mono text-[10px] text-zinc-500">
                  {p.post_count ?? 0} post(s)
                </span>
                <button
                  type="button"
                  onClick={() => void handleTogglePillar(p)}
                  className={`font-mono text-[10px] px-1.5 py-0.5 rounded border cursor-pointer ${
                    p.active
                      ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                      : "border-[#2c2c35] bg-[#16161b] text-zinc-400"
                  }`}
                >
                  {p.active ? "ACTIVE" : "PAUSED"}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Posts Calendar / Filter */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-white">
            Organic Post Queue ({filteredPosts.length})
          </h2>
          <div className="flex gap-1">
            {(["ALL", "SCHEDULED", "PUBLISHED", "DRAFT", "FAILED"] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setFilter(s)}
                className={`rounded-md px-2.5 py-1 text-[10px] font-mono border cursor-pointer ${
                  filter === s
                    ? "bg-zinc-100 text-zinc-950 border-zinc-100 font-semibold"
                    : "bg-[#111114] text-zinc-400 border-[#222228] hover:text-white"
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="text-xs text-zinc-500 font-mono">Loading calendar...</div>
        ) : filteredPosts.length === 0 ? (
          <div className="flat-card p-10 text-center text-xs text-zinc-500">
            No organic posts yet. Click &ldquo;Generate 7-Day Plan&rdquo; or &ldquo;Create Post&rdquo; to populate your brand awareness calendar.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredPosts.map((post) => (
              <div key={post.id} className="flat-card overflow-hidden flex flex-col">
                <div className="flex items-center justify-between px-3.5 py-2 border-b border-[#222228] bg-[#0e0e11] text-[10px] font-mono">
                  <span className="inline-flex items-center gap-1.5 text-zinc-300">
                    {post.format === "REEL_VIDEO" ? (
                      <Clapperboard className="h-3 w-3 text-amber-400" />
                    ) : (
                      <ImageIcon className="h-3 w-3 text-emerald-400" />
                    )}
                    {post.pillar_name || "Organic"}
                  </span>
                  <span className={`px-1.5 py-0.5 rounded border ${STATUS_STYLE[post.status]}`}>
                    {post.status}
                  </span>
                </div>

                {post.image_path && (
                  <div className="aspect-[4/3] bg-[#09090b] border-b border-[#222228] overflow-hidden">
                    <img
                      src={`/api/media/${post.image_path}`}
                      alt={post.title}
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}

                <div className="p-4 flex-1 flex flex-col gap-2">
                  <div className="text-xs font-semibold text-white">{post.hook}</div>
                  <p className="text-[11px] text-zinc-400 line-clamp-3 leading-relaxed">
                    {post.caption}
                  </p>
                  <div className="text-[10px] font-mono text-zinc-500 line-clamp-1">
                    {post.hashtags}
                  </div>

                  {post.scheduled_for && (
                    <div className="text-[10px] font-mono text-sky-300">
                      Scheduled: {new Date(post.scheduled_for).toUTCString().slice(0, 22)}
                    </div>
                  )}

                  {post.status === "PUBLISHED" && (
                    <div className="space-y-1.5 pt-2 border-t border-[#1e1e26]">
                      <div className="grid grid-cols-4 gap-1 text-center font-mono text-[10px]">
                        <div>
                          <div className="text-white font-semibold tabular-nums">{post.reach}</div>
                          <div className="text-zinc-500">Reach</div>
                        </div>
                        <div>
                          <div className="text-white font-semibold tabular-nums">{post.likes}</div>
                          <div className="text-zinc-500">Likes</div>
                        </div>
                        <div>
                          <div className="text-emerald-400 font-semibold tabular-nums">{post.saves}</div>
                          <div className="text-zinc-500">Saves</div>
                        </div>
                        <div>
                          <div className="text-white font-semibold tabular-nums">{post.shares}</div>
                          <div className="text-zinc-500">Shares</div>
                        </div>
                      </div>
                      {post.reach > 0 && (
                        <div className="flex items-center justify-between text-[10px] font-mono text-zinc-400 px-1">
                          <span>Save Rate: {((post.saves / post.reach) * 100).toFixed(1)}%</span>
                          <span>Share Rate: {((post.shares / post.reach) * 100).toFixed(1)}%</span>
                        </div>
                      )}
                    </div>
                  )}

                  {post.error_message && (
                    <div className="text-[11px] text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded p-2">
                      {post.error_message}
                    </div>
                  )}

                  <div className="mt-auto pt-3 border-t border-[#222228] flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => void handleDeletePost(post.id)}
                      className="text-zinc-600 hover:text-rose-400 p-1 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>

                    {post.status === "PUBLISHED" ? (
                      <button
                        type="button"
                        disabled={promotingId === post.id}
                        onClick={() => void handlePromotePost(post.id)}
                        className="inline-flex items-center gap-1.5 rounded-md border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/25 disabled:opacity-50 cursor-pointer"
                      >
                        {promotingId === post.id ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Sparkles className="h-3 w-3" />
                        )}
                        Spark to Paid Ad
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={publishingId === post.id}
                        onClick={() => void handlePublishPost(post.id)}
                        className="inline-flex items-center gap-1.5 rounded-md bg-zinc-100 px-3 py-1.5 text-[11px] font-semibold text-zinc-950 hover:bg-white disabled:opacity-50 cursor-pointer"
                      >
                        {publishingId === post.id ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Send className="h-3 w-3" />
                        )}
                        Publish to Instagram
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Create Post Modal */}
      {showCreatePost && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreatePost}
            className="w-full max-w-md flat-card p-5 space-y-3 border-[#34343f]"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white">Create Organic Brand Post</h2>
              <button
                type="button"
                onClick={() => setShowCreatePost(false)}
                className="text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[10px] text-zinc-400 mb-1">Content Pillar</label>
                <select
                  value={cpPillarId}
                  onChange={(e) => setCpPillarId(e.target.value)}
                  className="flat-input w-full px-2.5 py-2 text-xs"
                >
                  <option value="">Auto-rotate active</option>
                  {pillars.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[10px] text-zinc-400 mb-1">Garment (optional)</label>
                <select
                  value={cpProductId}
                  onChange={(e) => setCpProductId(e.target.value)}
                  className="flat-input w-full px-2.5 py-2 text-xs"
                >
                  <option value="">Brand-only editorial</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[10px] text-zinc-400 mb-1">Format</label>
                <select
                  value={cpFormat}
                  onChange={(e) => setCpFormat(e.target.value as CreativeFormat)}
                  className="flat-input w-full px-2.5 py-2 text-xs"
                >
                  <option value="STATIC_IMAGE">4:5 Feed Photo</option>
                  <option value="REEL_VIDEO">9:16 Reel</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] text-zinc-400 mb-1">Media Engine</label>
                <select
                  value={cpEngine}
                  onChange={(e) => setCpEngine(e.target.value as MediaEngine)}
                  className="flat-input w-full px-2.5 py-2 text-xs"
                >
                  <option value="HIGGSFIELD">Higgsfield AI (Primary)</option>
                  <option value="NANO_BANANA">Nano Banana 3 / Pro (Gemini Fallback)</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-[10px] text-zinc-400 mb-1">Custom Topic (optional)</label>
              <input
                value={cpTopic}
                onChange={(e) => setCpTopic(e.target.value)}
                placeholder="e.g. How to wash heavyweight fleece so it never shrinks"
                className="flat-input w-full px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-[10px] text-zinc-400 mb-1">Schedule For (optional)</label>
              <input
                type="datetime-local"
                value={cpSchedule}
                onChange={(e) => setCpSchedule(e.target.value)}
                className="flat-input w-full px-3 py-2 text-xs"
              />
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowCreatePost(false)}
                className="rounded border border-[#2c2c35] px-3 py-1.5 text-xs text-zinc-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creatingPost}
                className="inline-flex items-center gap-1 rounded bg-emerald-500 px-3.5 py-1.5 text-xs font-semibold text-zinc-950 cursor-pointer"
              >
                {creatingPost && <Loader2 className="h-3 w-3 animate-spin" />}
                Generate Post
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
