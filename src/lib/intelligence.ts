import { GoogleGenAI } from "@google/genai";
import {
  listAdsWithDetails,
  listCompetitors,
  listInsightsForAd,
  listPlaybookRules,
  markCompetitorsScanned,
  resolveCredentials,
  saveDossierWithSignals,
  upsertPlaybookRule,
} from "./db";
import type {
  AdWithDetails,
  AgentStepEvent,
  BrandSettingsRow,
  CompetitorBrand,
  IntelCategory,
  IntelRawSourceType,
  IntelSourceCitation,
  IntelligenceDossier,
  PlaybookRule,
  Product,
} from "./types";

interface DraftSignal {
  category: IntelCategory;
  title: string;
  summary: string;
  actionable_angle: string;
  confidence_score: number;
  sources: IntelSourceCitation[];
  raw_source_type: IntelRawSourceType;
}

const COUNTRY_COORDS: Record<
  string,
  { city: string; lat: number; lon: number; hemisphere: "N" | "S" }
> = {
  US: { city: "New York", lat: 40.7128, lon: -74.006, hemisphere: "N" },
  GB: { city: "London", lat: 51.5072, lon: -0.1276, hemisphere: "N" },
  NG: { city: "Lagos", lat: 6.5244, lon: 3.3792, hemisphere: "N" },
  CA: { city: "Toronto", lat: 43.6532, lon: -79.3832, hemisphere: "N" },
  AU: { city: "Sydney", lat: -33.8688, lon: 151.2093, hemisphere: "S" },
  ZA: { city: "Johannesburg", lat: -26.2041, lon: 28.0473, hemisphere: "S" },
  FR: { city: "Paris", lat: 48.8566, lon: 2.3522, hemisphere: "N" },
  DE: { city: "Berlin", lat: 52.52, lon: 13.405, hemisphere: "N" },
  AE: { city: "Dubai", lat: 25.2048, lon: 55.2708, hemisphere: "N" },
  GH: { city: "Accra", lat: 5.6037, lon: -0.187, hemisphere: "N" },
  KE: { city: "Nairobi", lat: -1.2921, lon: 36.8219, hemisphere: "S" },
};

function safeExtractJson<T>(raw: string): T | null {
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

function extractGroundingCitations(response: unknown): IntelSourceCitation[] {
  const citations: IntelSourceCitation[] = [];
  const seen = new Set<string>();
  const r = response as {
    candidates?: Array<{
      groundingMetadata?: {
        groundingChunks?: Array<{
          web?: { title?: string; uri?: string };
        }>;
      };
    }>;
  };
  const chunks = r.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
  for (const ch of chunks) {
    const uri = ch.web?.uri;
    if (!uri || seen.has(uri)) continue;
    seen.add(uri);
    citations.push({
      title: ch.web?.title || new URL(uri).hostname,
      uri,
    });
  }
  return citations.slice(0, 6);
}

function weatherCodeLabel(code: number): string {
  if (code === 0) return "Clear skies";
  if (code <= 3) return "Partly cloudy";
  if (code <= 48) return "Foggy / overcast";
  if (code <= 67) return "Light rain";
  if (code <= 77) return "Snow / wintry";
  if (code <= 82) return "Rain showers";
  return "Stormy / windy";
}

function parseCountries(raw: string): string[] {
  try {
    const arr = JSON.parse(raw);
    return Array.isArray(arr) && arr.length > 0 ? arr : ["NG"];
  } catch {
    return ["NG"];
  }
}

export interface LiveTimeSeasonContext {
  isoDate: string;
  monthName: string;
  monthIndex: number;
  dayName: string;
  dayOfMonth: number;
  watHour: number;
  timeWindowLabel: string;
  nigeriaSeason: string;
  activeEvent: string;
  trendingNow: string[];
  avoidNow: string[];
  summary: string;
}

export function getLiveNigeriaTimeSeasonContext(now = new Date()): LiveTimeSeasonContext {
  // Lagos / Nigeria is WAT (UTC+1)
  const watMs = now.getTime() + 60 * 60 * 1000;
  const wat = new Date(watMs);
  const monthIndex = wat.getUTCMonth(); // 0..11
  const dayOfMonth = wat.getUTCDate();
  const dayOfWeek = wat.getUTCDay();
  const watHour = wat.getUTCHours();

  const monthNames = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
  ];
  const dayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const monthName = monthNames[monthIndex];
  const dayName = dayNames[dayOfWeek];

  const timeWindowLabel =
    watHour >= 6 && watHour < 10
      ? "Morning School-Run Scroll (6–10 AM WAT)"
      : watHour >= 12 && watHour < 15
        ? "Midday Parent Lunch Break (12–3 PM WAT)"
        : watHour >= 18 && watHour <= 22
          ? "Prime Evening Parent Scroll (6–10 PM WAT)"
          : "Off-Peak Discovery Window (WAT)";

  const monthlyGuide: Record<
    number,
    { season: string; event: string; trending: string[]; avoid: string[] }
  > = {
    0: {
      season: "Harmattan / Cool Dry Season",
      event: "2nd Term Back-to-School Resumption",
      trending: ["school shoes", "durable backpacks", "light Harmattan jackets", "new-year budget value sets"],
      avoid: ["Christmas gifting", "heavy rain boots"],
    },
    1: {
      season: "Late Harmattan / Warm Dry",
      event: "Mid-Term Break & Everyday Restock",
      trending: ["breathable cotton sets", "play sneakers", "casual weekend dresses", "value bundles"],
      avoid: ["Christmas themes", "heavy winter coats"],
    },
    2: {
      season: "Hot Dry Season",
      event: "Pre-Easter & Sunny Weekend Outings",
      trending: ["lightweight breathable sets", "sandals & airy sneakers", "Sunday best outfits"],
      avoid: ["heavy jackets", "raincoats"],
    },
    3: {
      season: "Early Rains / Easter",
      event: "Easter Celebrations & 3rd Term School Prep",
      trending: ["Easter party dresses & kids suits", "school shoes for 3rd term", "matching sibling sets"],
      avoid: ["December holiday copy"],
    },
    4: {
      season: "Rainy Season",
      event: "Children's Day (May 27) & Rainy Days",
      trending: ["Children's Day party outfits", "closed-toe sturdy shoes", "soft hoodies & layers", "gift bundles"],
      avoid: ["Harmattan dust hooks", "summer beachwear"],
    },
    5: {
      season: "Peak Rainy Season",
      event: "Mid-Year Rainy Commutes & School Closing",
      trending: ["water-resistant jackets", "grippy closed sneakers", "cozy cotton joggers", "end-of-term party wear"],
      avoid: ["open flimsy sandals", "dry-season heat copy"],
    },
    6: {
      season: "Peak Rainy Season",
      event: "Graduation, School Parties & Summer Holiday Prep",
      trending: ["kids graduation suits & dresses", "cozy holiday travel sets", "durable sneakers"],
      avoid: ["Harmattan themes"],
    },
    7: {
      season: "August Break / Pre-Resumption",
      event: "Early Back-to-School Rush (New Academic Session)",
      trending: ["black school shoes", "school bags & lunch bags", "multi-pack everyday tops", "size-up bundles"],
      avoid: ["festive Christmas copy"],
    },
    8: {
      season: "Late Rainy Season",
      event: "Peak Back-to-School Resumption (September)",
      trending: ["school shoes", "school bags", "easy-wash everyday kidswear", "budget parent bundles"],
      avoid: ["holiday vacation themes"],
    },
    9: {
      season: "Transition to Dry Season",
      event: "Independence Day (Oct 1) & Mid-Term",
      trending: ["green-and-white / patriotic kidswear", "everyday sneakers", "fresh new arrivals"],
      avoid: ["heavy rainstorm copy"],
    },
    10: {
      season: "Early Dry / Pre-Harmattan",
      event: "Early Festive Shopping & Black Friday Value Deals",
      trending: ["festive preview drops", "bundle discounts", "kids party shoes", "early Christmas sizing"],
      avoid: ["rainy-season outerwear"],
    },
    11: {
      season: "Harmattan & Detty December",
      event: "Christmas, Family Outings & New Year Gifting",
      trending: ["kids Christmas & Owambe party suits", "festive dresses", "shiny party shoes", "fast Lagos delivery gifts", "Harmattan cozy layers"],
      avoid: ["rainy season hooks", "back-to-school uniforms"],
    },
  };

  const g = monthlyGuide[monthIndex] ?? monthlyGuide[0];
  const isPayday = dayOfMonth >= 25 || dayOfMonth <= 3;
  const summary = `${dayName}, ${monthName} ${dayOfMonth} (${String(watHour).padStart(2, "0")}:00 WAT — ${timeWindowLabel}) | Season: ${g.season} | Event: ${g.event}${isPayday ? " | Payday Spend Window Active" : ""} | Trending: ${g.trending.join(", ")} | Avoid/Not Trending: ${g.avoid.join(", ")}`;

  return {
    isoDate: wat.toISOString().slice(0, 10),
    monthName,
    monthIndex,
    dayName,
    dayOfMonth,
    watHour,
    timeWindowLabel,
    nigeriaSeason: g.season,
    activeEvent: g.event,
    trendingNow: g.trending,
    avoidNow: g.avoid,
    summary,
  };
}

export async function fetchWeatherAndCalendarContext(
  countries: string[]
): Promise<{
  weatherSummary: string;
  calendarSummary: string;
  signal: DraftSignal;
  citations: IntelSourceCitation[];
}> {
  const code = (countries[0] || "NG").toUpperCase();
  const loc = COUNTRY_COORDS[code] ?? COUNTRY_COORDS.NG;
  const now = new Date();
  const ngTime = getLiveNigeriaTimeSeasonContext(now);
  const dayOfMonth = ngTime.dayOfMonth;
  const dayOfWeek = now.getUTCDay(); // 0 Sun .. 6 Sat

  const season = code === "NG" ? ngTime.nigeriaSeason : ngTime.nigeriaSeason;
  const isPaydayWindow = dayOfMonth >= 25 || dayOfMonth <= 3;
  const isWeekendDropWindow = dayOfWeek >= 4 && dayOfWeek <= 6;
  const calendarParts = [
    `${ngTime.dayName}, ${ngTime.monthName} ${ngTime.dayOfMonth} (${ngTime.timeWindowLabel})`,
    `${season} • ${ngTime.activeEvent}`,
    isPaydayWindow ? "Payday spend window active (days 25–3)" : "Mid-month value-conscious window",
    isWeekendDropWindow ? "Weekend family outing urgency (Thu–Sat)" : "Weekday parent discovery window",
    `Trending: ${ngTime.trendingNow.slice(0, 3).join(", ")}`,
    `Not trending: ${ngTime.avoidNow.join(", ")}`,
  ];
  const calendarSummary = calendarParts.join(" • ");

  let tempC: number | null = null;
  let condition = "";
  let rawSource: IntelRawSourceType = "CALENDAR";
  const citations: IntelSourceCitation[] = [];

  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 4000);
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${loc.lat}&longitude=${loc.lon}&current=temperature_2m,precipitation,weather_code&timezone=auto`;
    const res = await fetch(url, { signal: ctrl.signal });
    clearTimeout(timer);
    if (res.ok) {
      const data = (await res.json()) as {
        current?: { temperature_2m?: number; precipitation?: number; weather_code?: number };
      };
      if (typeof data.current?.temperature_2m === "number") {
        tempC = Math.round(data.current.temperature_2m);
        condition = weatherCodeLabel(data.current.weather_code ?? 1);
        rawSource = "OPEN_METEO";
        citations.push({
          title: `Open-Meteo Live Weather (${loc.city})`,
          uri: `https://open-meteo.com/en/docs`,
        });
      }
    }
  } catch {
    // Graceful offline fallback
  }

  const weatherSummary =
    tempC !== null
      ? `${loc.city}: ${tempC}°C (${Math.round((tempC * 9) / 5 + 32)}°F), ${condition}`
      : `${loc.city}: Seasonal ${season} conditions (weather API unreachable)`;

  const stylingHint =
    tempC !== null && tempC <= 14
      ? "Lead with layering, heavyweight fabric weight (gsm), cozy warmth, and street-cold comfort hooks."
      : tempC !== null && tempC >= 25
        ? "Lead with breathability, clean sunlit fit checks, and effortless warm-weather drape."
        : "Lead with versatile day-to-night transitional styling and relaxed silhouette proof.";

  const urgencyHint = isPaydayWindow
    ? "Higher buyer intent right now — use direct 'DM SIZE to lock yours' scarcity CTAs."
    : isWeekendDropWindow
      ? "Lean into 'Weekend fit sorted' hooks targeting Fri/Sat night plans."
      : "Anchor hooks on quality-per-wear and wardrobe staple utility to overcome mid-month hesitation.";

  return {
    weatherSummary,
    calendarSummary,
    citations,
    signal: {
      category: "WEATHER_SEASON",
      title: `${loc.city} ${tempC !== null ? `${tempC}°C` : season} • ${isPaydayWindow ? "Payday Peak" : isWeekendDropWindow ? "Weekend Window" : "Mid-Month Flow"}`,
      summary: `${weatherSummary}. ${calendarSummary}.`,
      actionable_angle: `${stylingHint} ${urgencyHint}`,
      confidence_score: rawSource === "OPEN_METEO" ? 0.91 : 0.72,
      sources: citations,
      raw_source_type: rawSource,
    },
  };
}

export async function scoutLiveSocialTrends(params: {
  settings: BrandSettingsRow;
  products: Product[];
  missionPrompt?: string;
}): Promise<{ signals: DraftSignal[]; citations: IntelSourceCitation[] }> {
  const { settings, products, missionPrompt } = params;
  const creds = resolveCredentials(settings);
  const countries = parseCountries(settings.target_countries_json);
  const productNames = products
    .slice(0, 4)
    .map((p) => `${p.name} (${p.category}, ${p.price_display})`)
    .join(", ");

  if (creds.geminiApiKey) {
    try {
      const ai = new GoogleGenAI({ apiKey: creds.geminiApiKey });
      const prompt = `You are a real-time social media trend scout for Instagram Reels & TikTok clothing ads.
Brand: ${settings.brand_name}. Target countries: ${countries.join(", ")}.
Catalog items: ${productNames || "Children's clothes, baby wear, kids' shoes & back-to-school essentials"}.
${missionPrompt ? `Mission focus: ${missionPrompt}` : ""}

Search the web right now for current viral Nigerian children's fashion ad formats, Instagram Reels hooks for moms and parents, kids' outfit styling trends, and buyer objections parents have when ordering children's clothes via Instagram DMs / WhatsApp in Nigeria.

Return ONLY valid JSON (no markdown commentary) with this shape:
{
  "signals": [
    {
      "category": "SOCIAL_TREND",
      "title": "short sharp trend name",
      "summary": "1-2 sentences of what is trending right now with specifics",
      "actionable_angle": "exact hook/visual angle to film or generate with Nano Banana Pro & Veo 3.1",
      "confidence_score": 0.85
    },
    {
      "category": "BUYER_PSYCHOLOGY",
      "title": "top buyer objection or desire",
      "summary": "why shoppers hesitate or impulse-buy apparel via DMs",
      "actionable_angle": "exact proof element or CTA to remove friction in the ad",
      "confidence_score": 0.82
    }
  ]
}
Produce 2 SOCIAL_TREND signals and 1 BUYER_PSYCHOLOGY signal.`;

      const res = await ai.models.generateContent({
        model: creds.geminiStrategistModel,
        contents: prompt,
        config: {
          tools: [{ googleSearch: {} }],
        },
      });

      const citations = extractGroundingCitations(res);
      const parsed = safeExtractJson<{
        signals?: Array<{
          category?: IntelCategory;
          title?: string;
          summary?: string;
          actionable_angle?: string;
          confidence_score?: number;
        }>;
      }>(res.text || "");

      if (parsed?.signals && parsed.signals.length > 0) {
        return {
          citations,
          signals: parsed.signals.slice(0, 4).map((s) => ({
            category:
              s.category === "BUYER_PSYCHOLOGY"
                ? "BUYER_PSYCHOLOGY"
                : "SOCIAL_TREND",
            title: s.title?.trim() || "Live Apparel Trend",
            summary: s.summary?.trim() || "Active social creative trend detected.",
            actionable_angle:
              s.actionable_angle?.trim() || "Use handheld try-on POV framing.",
            confidence_score: Math.max(0.5, Math.min(0.98, Number(s.confidence_score) || 0.84)),
            sources: citations,
            raw_source_type: "LIVE_WEB_SEARCH",
          })),
        };
      }
    } catch {
      // Fallback below if grounding unavailable or quota hit
    }
  }

  // Structured simulation intelligence clearly tagged SIMULATED
  const mainItem = products[0]?.name || "signature piece";
  return {
    citations: [],
    signals: [
      {
        category: "SOCIAL_TREND",
        title: "Handheld '3-Second Fit Check' Beats Studio Lookbooks",
        summary: `Short vertical Reels opening mid-motion (walking past a mirror or doorway wearing the ${mainItem}) are holding viewers past the 3-second mark far better than static posed studio shots.`,
        actionable_angle:
          "Start the first frame mid-step adjusting the collar/hem with a bold POV text overlay: 'I stopped gatekeeping where I got this...'",
        confidence_score: 0.84,
        sources: [],
        raw_source_type: "SIMULATED",
      },
      {
        category: "SOCIAL_TREND",
        title: "Macro Texture Zoom + Daylight Proof",
        summary:
          "Shoppers browsing Instagram clothing ads increasingly pause on raw daylight close-ups showing fabric thickness, stitching, and true color tone before tapping DM.",
        actionable_angle:
          "Generate a sunlit outdoor 4:5 UGC frame emphasizing fabric drape and weight, paired with exact GSM/material callout in line 1.",
        confidence_score: 0.79,
        sources: [],
        raw_source_type: "SIMULATED",
      },
      {
        category: "BUYER_PSYCHOLOGY",
        title: "DM Sizing Uncertainty Is the #1 Drop-Off",
        summary:
          "Click-to-DM buyers hesitate when unsure if an item runs boxy, oversized, or slim. Ads stating model height/size + fast DM sizing help convert 2x faster.",
        actionable_angle:
          "Include 'DM your height & weight — we'll reply with your exact fit in minutes' in the primary caption and WhatsApp greeting.",
        confidence_score: 0.86,
        sources: [],
        raw_source_type: "SIMULATED",
      },
    ],
  };
}

export async function spyOnCompetitorAds(params: {
  settings: BrandSettingsRow;
  competitors: CompetitorBrand[];
  products: Product[];
}): Promise<{ signals: DraftSignal[]; citations: IntelSourceCitation[]; usedMetaLibrary: boolean }> {
  const { settings, competitors, products } = params;
  const creds = resolveCredentials(settings);
  const countries = parseCountries(settings.target_countries_json);
  const activeComps = competitors.slice(0, 4);

  if (activeComps.length === 0) {
    return { signals: [], citations: [], usedMetaLibrary: false };
  }

  // Path A: Try Meta Ad Library API if token is present
  if (creds.metaAccessToken) {
    const libSignals: DraftSignal[] = [];
    for (const comp of activeComps.slice(0, 2)) {
      try {
        const version = creds.metaApiVersion || "v22.0";
        const url = new URL(`https://graph.facebook.com/${version}/ads_archive`);
        url.searchParams.set("search_terms", comp.name);
        url.searchParams.set("ad_reached_countries", JSON.stringify(countries.slice(0, 2)));
        url.searchParams.set("ad_active_status", "ACTIVE");
        url.searchParams.set("limit", "10");
        url.searchParams.set(
          "fields",
          "id,page_name,ad_creative_bodies,ad_creative_link_titles,ad_delivery_start_time,ad_snapshot_url,publisher_platforms"
        );
        url.searchParams.set("access_token", creds.metaAccessToken);

        const res = await fetch(url.toString());
        if (res.ok) {
          const data = (await res.json()) as {
            data?: Array<{
              id?: string;
              page_name?: string;
              ad_creative_bodies?: string[];
              ad_creative_link_titles?: string[];
              ad_delivery_start_time?: string;
              ad_snapshot_url?: string;
            }>;
          };
          if (data.data && data.data.length > 0) {
            const nowMs = Date.now();
            const ranked = data.data
              .map((ad) => {
                const startMs = ad.ad_delivery_start_time
                  ? new Date(ad.ad_delivery_start_time).getTime()
                  : nowMs;
                const daysRunning = Math.max(
                  1,
                  Math.floor((nowMs - startMs) / (1000 * 60 * 60 * 24))
                );
                return { ad, daysRunning };
              })
              .sort((a, b) => b.daysRunning - a.daysRunning);

            const longest = ranked[0];
            const copy =
              longest.ad.ad_creative_bodies?.[0]?.slice(0, 140) ||
              "Active paid creative running";
            const provenTag = longest.daysRunning >= 21 ? "PROVEN WINNER" : "ACTIVE";
            libSignals.push({
              category: "COMPETITOR_AD",
              title: `${comp.name}: ${provenTag} (${longest.daysRunning}d running)`,
              summary: `${data.data.length} active Meta ads found. Longest-running ad (${longest.daysRunning} days live — strong profitability signal): "${copy}"`,
              actionable_angle: `Counter-position ${comp.name}'s ${longest.daysRunning}-day winner with authentic kids' UGC + "Style without breaking the bank" hook.`,
              confidence_score: longest.daysRunning >= 21 ? 0.95 : 0.9,
              sources: [
                {
                  title: `Meta Ad Library Snapshot — ${comp.name} (${longest.daysRunning}d)`,
                  uri:
                    longest.ad.ad_snapshot_url ||
                    `https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=${countries[0] || "NG"}&q=${encodeURIComponent(comp.name)}`,
                },
              ],
              raw_source_type: "META_AD_LIBRARY",
            });
          }
        }
      } catch {
        // Silently fall through to Gemini web search / simulation
      }
    }

    if (libSignals.length > 0) {
      markCompetitorsScanned(activeComps.map((c) => c.id));
      return {
        signals: libSignals,
        citations: libSignals.flatMap((s) => s.sources),
        usedMetaLibrary: true,
      };
    }
  }

  // Path B: Gemini Google Search Grounding on competitors
  if (creds.geminiApiKey) {
    try {
      const ai = new GoogleGenAI({ apiKey: creds.geminiApiKey });
      const compList = activeComps
        .map((c) => `${c.name} (${c.ig_handle || "clothing brand"}): ${c.notes}`)
        .join("\n");
      const prompt = `Research current Instagram/Meta marketing strategies, ad hooks, drop offers, and audience complaints for these competing clothing brands:
${compList}

Our brand "${settings.brand_name}" sells ONLY children's clothing, baby wear, kids' shoes, and kids' essentials: ${products.map((p) => p.name).join(", ") || "children's clothes & baby wear"}.
Find 2 specific competitive gaps or counter-angles we can exploit right now in Click-to-DM / Click-to-WhatsApp UGC ads.

Return ONLY valid JSON:
{
  "signals": [
    {
      "title": "Competitor name — observed tactic & gap",
      "summary": "what they are doing in their campaigns/content right now",
      "actionable_angle": "exact counter-hook or offer our ad should test to beat them",
      "confidence_score": 0.82
    }
  ]
}`;

      const res = await ai.models.generateContent({
        model: creds.geminiStrategistModel,
        contents: prompt,
        config: {
          tools: [{ googleSearch: {} }],
        },
      });

      const citations = extractGroundingCitations(res);
      const parsed = safeExtractJson<{
        signals?: Array<{
          title?: string;
          summary?: string;
          actionable_angle?: string;
          confidence_score?: number;
        }>;
      }>(res.text || "");

      if (parsed?.signals && parsed.signals.length > 0) {
        markCompetitorsScanned(activeComps.map((c) => c.id));
        return {
          citations,
          usedMetaLibrary: false,
          signals: parsed.signals.slice(0, 3).map((s) => ({
            category: "COMPETITOR_AD",
            title: s.title?.trim() || "Competitor Gap",
            summary: s.summary?.trim() || "Active competitor positioning observed.",
            actionable_angle: s.actionable_angle?.trim() || "Counter with faster DM response & raw try-on proof.",
            confidence_score: Math.max(0.55, Math.min(0.95, Number(s.confidence_score) || 0.8)),
            sources: citations,
            raw_source_type: "LIVE_WEB_SEARCH",
          })),
        };
      }
    } catch {
      // Fallback below
    }
  }

  // Path C: Simulated competitor spy insight
  const pick = activeComps[0];
  markCompetitorsScanned(activeComps.map((c) => c.id));
  return {
    usedMetaLibrary: false,
    citations: [],
    signals: [
      {
        category: "COMPETITOR_AD",
        title: `${pick.name} Gap: High-Hype Editorial vs Personal Fit Help`,
        summary: `Watched brands (${activeComps.map((c) => c.name).join(", ")}) rely heavily on moody polished shoots and broad website links, leaving DM-first shoppers waiting for sizing answers.`,
        actionable_angle: `Counter-position with relatable friend-filmed UGC + instant personalized sizing via ${settings.default_destination === "WHATSAPP" ? "WhatsApp" : "Instagram DM"}.`,
        confidence_score: 0.77,
        sources: [
          {
            title: `Open Meta Ad Library (${pick.name})`,
            uri: `https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=${countries[0] || "US"}&q=${encodeURIComponent(pick.name)}`,
          },
        ],
        raw_source_type: "SIMULATED",
      },
    ],
  };
}

export function analyzeAccountMemoryAndFatigue(
  ads: AdWithDetails[],
  playbookRules: PlaybookRule[]
): { signal: DraftSignal; fatiguedAdIds: number[]; summary: string } {
  const fatiguedAdIds: number[] = [];

  for (const ad of ads) {
    if (ad.status !== "ACTIVE") continue;
    const history = listInsightsForAd(ad.id, 4);
    if (history.length >= 2) {
      const newest = history[0];
      const oldest = history[history.length - 1];
      if (oldest.ctr > 0 && newest.ctr < oldest.ctr * 0.72) {
        fatiguedAdIds.push(ad.id);
      }
    }
  }

  const withInsights = ads.filter((a) => a.latest_insight);
  const reels = withInsights.filter((a) => a.format === "REEL_VIDEO");
  const photos = withInsights.filter((a) => a.format === "STATIC_IMAGE");

  const avgCtr = (list: AdWithDetails[]) =>
    list.length === 0
      ? 0
      : list.reduce((acc, a) => acc + (a.latest_insight?.ctr ?? 0), 0) / list.length;

  const reelCtr = avgCtr(reels);
  const photoCtr = avgCtr(photos);

  const winner = [...withInsights]
    .filter((a) => (a.latest_insight?.conversations_started ?? 0) > 0)
    .sort(
      (a, b) =>
        (a.latest_insight?.cost_per_conversation_cents ?? 999999) -
        (b.latest_insight?.cost_per_conversation_cents ?? 999999)
    )[0];

  const parts: string[] = [];
  if (withInsights.length === 0) {
    parts.push("Cold-start account: zero historical ad data yet.");
  } else {
    parts.push(
      `Analyzed ${withInsights.length} ads (${reels.length} Reels avg ${reelCtr.toFixed(2)}% CTR vs ${photos.length} Photos avg ${photoCtr.toFixed(2)}% CTR).`
    );
  }
  if (winner) {
    parts.push(
      `Top historical angle: "${winner.creative_angle}" ($${((winner.latest_insight?.cost_per_conversation_cents ?? 0) / 100).toFixed(2)}/chat).`
    );
  }
  if (fatiguedAdIds.length > 0) {
    parts.push(`Creative fatigue warning on ad IDs: ${fatiguedAdIds.join(", ")}.`);
  }
  if (playbookRules.length > 0) {
    parts.push(`${playbookRules.length} durable playbook rules loaded from memory.`);
  }

  const summary = parts.join(" ");
  return {
    fatiguedAdIds,
    summary,
    signal: {
      category: "ACCOUNT_MEMORY",
      title: winner
        ? `Account Winner: ${winner.creative_angle}`
        : "Cold-Start Exploration Phase",
      summary,
      actionable_angle: winner
        ? `Fork "${winner.creative_angle}" with a fresh hook & ${reelCtr >= photoCtr ? "9:16 Reel" : "4:5 Photo"} framing to stay ahead of fatigue.`
        : "Split-test 1x 9:16 Reel and 1x 4:5 Static UGC Photo with contrasting hooks to discover your baseline winner.",
      confidence_score: withInsights.length >= 2 ? 0.9 : 0.68,
      sources: [],
      raw_source_type: "ACCOUNT_ANALYTICS",
    },
  };
}

export async function runFullIntelligenceSweep(params: {
  settings: BrandSettingsRow;
  products: Product[];
  missionPrompt?: string;
  runId?: number | null;
  onStep?: (event: AgentStepEvent) => void;
}): Promise<{ dossier: IntelligenceDossier; fatiguedAdIds: number[] }> {
  const { settings, products, runId = null, onStep } = params;
  const missionPrompt =
    params.missionPrompt?.trim() ||
    "Autonomous pre-flight multi-source intelligence sweep";
  const countries = parseCountries(settings.target_countries_json);
  const competitors = listCompetitors();
  const ads = listAdsWithDetails();
  const playbook = listPlaybookRules(20);

  const emit = (
    agent_name: AgentStepEvent["agent_name"],
    status: AgentStepEvent["status"],
    headline: string,
    detail: string,
    tool_name?: string,
    citations?: IntelSourceCitation[]
  ) => {
    onStep?.({
      run_id: runId,
      agent_name,
      status,
      headline,
      detail,
      tool_name,
      citations,
      timestamp: new Date().toISOString(),
    });
  };

  // 1. Weather & Calendar Agent
  emit(
    "Context & Weather",
    "RUNNING",
    `Scanning live weather & buying calendar for ${countries.join(", ")}`,
    "Checking real-time temperature, precipitation, payday cycles, and weekend outfit urgency.",
    "open_meteo_api"
  );
  const weather = await fetchWeatherAndCalendarContext(countries);
  emit(
    "Context & Weather",
    "DONE",
    weather.weatherSummary,
    `${weather.calendarSummary} — ${weather.signal.actionable_angle}`,
    weather.signal.raw_source_type === "OPEN_METEO" ? "open_meteo_live" : "commerce_calendar",
    weather.citations
  );

  // 2. Trend Scout Agent
  emit(
    "Trend Scout",
    "RUNNING",
    "Scouting live Instagram Reels & TikTok clothing UGC trends",
    "Querying real-time fashion hooks, creative formats, and buyer objections.",
    resolveCredentials(settings).geminiApiKey ? "google_search_grounding" : "trend_model_sim"
  );
  const trends = await scoutLiveSocialTrends({
    settings,
    products,
    missionPrompt,
  });
  emit(
    "Trend Scout",
    "DONE",
    `Captured ${trends.signals.length} trend & psychology signals`,
    trends.signals.map((s) => `• ${s.title}`).join(" | "),
    trends.signals[0]?.raw_source_type === "LIVE_WEB_SEARCH" ? "google_search_live" : "trend_simulator",
    trends.citations
  );

  // 3. Competitor Spy Agent
  emit(
    "Competitor Spy",
    "RUNNING",
    `Auditing ${competitors.length} competing clothing brand(s)`,
    competitors.map((c) => c.name).join(", ") || "No competitors configured.",
    "meta_ad_library + search"
  );
  const compIntel = await spyOnCompetitorAds({
    settings,
    competitors,
    products,
  });
  emit(
    "Competitor Spy",
    "DONE",
    compIntel.signals.length > 0
      ? `Found ${compIntel.signals.length} competitor gap(s)`
      : "No rival brands in watchlist",
    compIntel.signals.map((s) => s.title).join(" • ") ||
      "Add competitors in Intelligence Hub to spy on their active ads.",
    compIntel.usedMetaLibrary ? "meta_ad_library" : compIntel.signals[0]?.raw_source_type === "LIVE_WEB_SEARCH" ? "google_search_live" : "competitor_sim",
    compIntel.citations
  );

  // 4. Account Memory & Fatigue
  emit(
    "Performance Analyst",
    "RUNNING",
    "Checking historical ad memory & creative fatigue",
    "Comparing Reel vs Photo CTR, top winning angles, and past playbook rules.",
    "supabase_memory"
  );
  const accountMem = analyzeAccountMemoryAndFatigue(ads, playbook);
  emit(
    "Performance Analyst",
    "DONE",
    accountMem.fatiguedAdIds.length > 0
      ? `Fatigue spotted on ${accountMem.fatiguedAdIds.length} active ad(s)`
      : "Account memory & fatigue audit complete",
    accountMem.summary,
    "supabase_analytics"
  );

  // Consolidate all signals
  const allSignals: DraftSignal[] = [
    weather.signal,
    ...trends.signals,
    ...compIntel.signals,
    accountMem.signal,
  ];

  // Synthesize Pre-Flight Thesis
  const recommendedHooks = [
    trends.signals[0]?.actionable_angle?.slice(0, 110) ||
      `POV: Trying on the ${products[0]?.name || "new drop"} before it sells out`,
    compIntel.signals[0]?.actionable_angle?.slice(0, 110) ||
      `Don't guess your size — DM us and we'll fit-check you in 2 minutes`,
    weather.signal.actionable_angle.slice(0, 110),
  ];

  const synthesisThesis = [
    `Pre-Flight Thesis (${weather.weatherSummary}; ${weather.calendarSummary}):`,
    trends.signals[0] ? `Social momentum favors "${trends.signals[0].title}".` : "",
    compIntel.signals[0] ? `Competitor opening: ${compIntel.signals[0].title}.` : "",
    `Account signal: ${accountMem.signal.title}.`,
    `Strategy: Push authentic handheld UGC with explicit sizing proof and fast ${settings.default_destination === "WHATSAPP" ? "WhatsApp" : "Instagram DM"} conversion CTA.`,
  ]
    .filter(Boolean)
    .join(" ");

  const dossier = saveDossierWithSignals({
    missionPrompt,
    targetCountries: countries,
    weatherContext: weather.weatherSummary,
    calendarContext: weather.calendarSummary,
    synthesisThesis,
    recommendedHooks,
    signals: allSignals,
  });

  // Update living Playbook memory from high-confidence competitor / psychology findings
  for (const sig of allSignals) {
    if (sig.category === "COMPETITOR_AD" && sig.confidence_score >= 0.75) {
      upsertPlaybookRule({
        rule_type: "COMPETITOR_GAP",
        title: sig.title,
        evidence: sig.actionable_angle,
        confidence: sig.confidence_score,
      });
    } else if (sig.category === "BUYER_PSYCHOLOGY" && sig.confidence_score >= 0.8) {
      upsertPlaybookRule({
        rule_type: "AUDIENCE_INSIGHT",
        title: sig.title,
        evidence: sig.actionable_angle,
        confidence: sig.confidence_score,
      });
    }
  }

  return { dossier, fatiguedAdIds: accountMem.fatiguedAdIds };
}
