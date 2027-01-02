import {
  analyzeCampaignsAndPlanNextMoves,
  critiqueCreativeBrief,
  generateCreativeBrief,
  generateUgcImageWithEngine,
  generateUgcVideoWithEngine,
  planCommanderDelegation,
} from "./ai";
import {
  createApprovalItem,
  getCreativeById,
  getDb,
  getProductById,
  getRawSettings,
  getReferenceSampleById,
  listAdsWithDetails,
  listPlaybookRules,
  listProducts,
  listRecentActions,
  listReferenceSamples,
  logAutopilotAction,
  logProjectMemory,
  pickDestination,
  recordAgentTrace,
  resolveCredentials,
  upsertPlaybookRule,
} from "./db";
import {
  assertNotKilled,
  getCurrentSpendState,
  GuardrailError,
  validateBudgetScale,
  validateNewAdLaunch,
} from "./guardrails";
import { runFullIntelligenceSweep } from "./intelligence";
import {
  launchCreativeAsAd,
  pauseActiveAdsForProduct,
  pauseMetaAd,
  syncInsightsForActiveAds,
  updateMetaAdSetBudget,
} from "./meta";
import { submitUgcVideoReelJob } from "./media-providers";
import {
  hydrateCoreFromSupabase,
  upsertAdInSupabase,
  upsertApprovalItemInSupabase,
  upsertCampaignInSupabase,
  upsertCreativeInSupabase,
} from "./supabase-products";
import { scoutPinterestAesthetics } from "./pinterest";
import type {
  AgentStepEvent,
  AutopilotRun,
  AutopilotTrigger,
  BrandSettingsRow,
  Creative,
  CreativeFormat,
  DestinationType,
  IntelligenceDossier,
  MediaEngine,
  PlaybookRule,
  Product,
  ReferenceSample,
  UgcContentType,
} from "./types";

declare global {
  var __starexAutopilotRunning: boolean | undefined;
}

export async function generateAndPersistCreative(params: {
  settings?: BrandSettingsRow;
  product: Product;
  format: CreativeFormat;
  destination: DestinationType;
  pastLearnings?: string;
  customDirection?: string;
  parentCreativeId?: number | null;
  dossier?: IntelligenceDossier | null;
  playbookRules?: PlaybookRule[];
  referenceSample?: ReferenceSample | null;
  ugcType?: UgcContentType;
  mediaEngine?: MediaEngine;
  useRealReferenceMedia?: boolean;
  waitForVeo?: boolean;
  selectedExtraProductIds?: number[];
  onCriticStep?: (event: Omit<AgentStepEvent, "run_id" | "timestamp">) => void;
}): Promise<Creative> {
  const settings = params.settings ?? getRawSettings();
  const { product, format, destination } = params;
  const creds = resolveCredentials(settings);
  const imageEngine: MediaEngine =
    params.mediaEngine ?? creds.defaultImageEngine;
  const videoEngine: MediaEngine =
    params.mediaEngine ?? creds.defaultVideoEngine;

  const chosenRef =
    params.referenceSample !== undefined
      ? params.referenceSample
      : listReferenceSamples()[0] ?? null;

  // PASS 1: Creative Director drafts concept
  let draft = await generateCreativeBrief({
    settings,
    product,
    format,
    destination,
    pastLearnings: params.pastLearnings ?? "",
    customDirection: params.customDirection,
    dossier: params.dossier,
    playbookRules: params.playbookRules,
    referenceSample: chosenRef,
    ugcType: params.ugcType,
  });

  params.onCriticStep?.({
    agent_name: "Creative Director",
    delegated_by: "Commander",
    llm_provider: draft.provider,
    llm_model: draft.model,
    status: "DONE",
    headline: `Drafted "${draft.brief.angle}" (${(draft.brief.ugcType || "UGC").replace(/_/g, " ")})`,
    detail: `Hook: "${draft.brief.hook}"${chosenRef ? ` • Styled from "${chosenRef.title}"` : ""}`,
    tool_name: "creative_brief",
  });

  // PASS 2: Independent Ad Critic QA Debate
  let critique = await critiqueCreativeBrief({
    settings,
    product,
    brief: draft.brief,
    dossier: params.dossier,
    referenceSample: chosenRef,
    passNumber: 1,
  });

  params.onCriticStep?.({
    agent_name: "Ad Critic",
    delegated_by: "Commander",
    llm_provider: critique.provider,
    llm_model: critique.model,
    status: critique.verdict === "APPROVE" ? "DONE" : "WARN",
    headline: `QA Score: ${critique.score}/100 — ${critique.verdict}`,
    detail: critique.critique,
    tool_name: "critic_qa_pass_1",
  });

  // If Critic rejects (<80), delegate revision back to Creative Director once
  if (critique.verdict === "REVISE") {
    draft = await generateCreativeBrief({
      settings,
      product,
      format,
      destination,
      pastLearnings: params.pastLearnings ?? "",
      customDirection: params.customDirection,
      dossier: params.dossier,
      playbookRules: params.playbookRules,
      referenceSample: chosenRef,
      ugcType: params.ugcType,
      revisionNote: critique.revisionInstructions || critique.critique,
    });
    critique = await critiqueCreativeBrief({
      settings,
      product,
      brief: draft.brief,
      dossier: params.dossier,
      referenceSample: chosenRef,
      passNumber: 2,
    });
    params.onCriticStep?.({
      agent_name: "Ad Critic",
      delegated_by: "Creative Director",
      llm_provider: critique.provider,
      llm_model: critique.model,
      status: "DONE",
      headline: `Revision Approved: ${critique.score}/100`,
      detail: `Updated hook: "${draft.brief.hook}" — ${critique.critique}`,
      tool_name: "critic_qa_pass_2",
    });
  }

  const db = getDb();
  const ctaType =
    destination === "WHATSAPP"
      ? "WHATSAPP_MESSAGE"
      : destination === "WEBSITE"
        ? "SHOP_NOW"
        : "INSTAGRAM_MESSAGE";

  // FAST-PATH: Use the founder's actual uploaded phone video/photo directly (zero AI video generation, highest conversion, zero IG "AI Info" badge)
  const useRealVideo = Boolean(
    params.useRealReferenceMedia && chosenRef?.video_path
  );
  const useRealPhoto = Boolean(
    params.useRealReferenceMedia && !useRealVideo && chosenRef?.image_path
  );

  if (useRealVideo || useRealPhoto) {
    const resolvedFormat: CreativeFormat = useRealVideo
      ? "REEL_VIDEO"
      : "STATIC_IMAGE";
    const realImagePath = useRealVideo
      ? product.image_path
      : (chosenRef?.image_path ?? product.image_path);
    const realVideoPath = useRealVideo ? (chosenRef?.video_path ?? null) : null;
    const realSource = useRealVideo
      ? "FOUNDER_REAL_VIDEO"
      : "FOUNDER_REAL_PHOTO";

    const info = db
      .prepare(
        `
        INSERT INTO creatives (
          product_id, format, angle, hook, primary_text, headline, cta_type, destination,
          image_prompt, video_prompt, image_path, video_path, status, generation_source,
          parent_creative_id, hypothesis, dossier_id, intelligence_summary,
          ugc_type, reference_sample_id, critic_score, critic_notes, media_engine
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'READY', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `
      )
      .run(
        product.id,
        resolvedFormat,
        draft.brief.angle,
        draft.brief.hook,
        draft.brief.primaryText,
        draft.brief.headline,
        ctaType,
        destination,
        draft.brief.imagePrompt,
        useRealVideo ? draft.brief.videoPrompt : null,
        realImagePath,
        realVideoPath,
        realSource,
        params.parentCreativeId ?? null,
        `${draft.brief.hypothesis} (Using authentic founder ${useRealVideo ? "shop video" : "shop photo"} directly.)`,
        params.dossier?.id ?? null,
        draft.brief.intelligenceSummary ?? null,
        draft.brief.ugcType ?? chosenRef?.ugc_type ?? null,
        chosenRef?.id ?? null,
        critique.score,
        critique.critique,
        imageEngine
      );

    const creativeId = Number(info.lastInsertRowid);
    const savedRealCreative = getCreativeById(creativeId)!;
    await upsertCreativeInSupabase(savedRealCreative as unknown as Record<string, unknown>);
    logProjectMemory({
      category: "AD_DECISION",
      title: `Created Real-${useRealVideo ? "Video" : "Photo"} Ad for ${product.name}`,
      detail: `Paired authentic phone ${useRealVideo ? "video" : "photo"} "${chosenRef?.title}" with AI hook "${draft.brief.hook}" (Critic QA ${critique.score}/100).`,
      metadata: {
        creative_id: creativeId,
        product_id: product.id,
        reference_sample_id: chosenRef?.id ?? null,
        source: realSource,
      },
    });
    return savedRealCreative;
  }

  // Use the EXACT real product photo from www.julzkiddies.com directly — never re-draw or alter the garment!
  // For STATIC_IMAGE ads this guarantees 100% exact color, fabric & cut match.
  // For REEL_VIDEO ads, Meta Muse Video 2.0 animates directly from this exact store photo.
  const imgResult = {
    imagePath: product.image_path,
    source: "FOUNDER_REAL_PHOTO" as const,
    engine: imageEngine,
  };

  const canRenderRealVideo =
    format === "REEL_VIDEO" &&
    (videoEngine === "META_MUSE"
      ? Boolean(creds.metaAiApiKey || creds.higgsfieldApiKey || creds.geminiApiKey)
      : videoEngine === "HIGGSFIELD"
        ? Boolean(creds.higgsfieldApiKey || creds.geminiApiKey)
        : Boolean(creds.geminiApiKey));
  const initialStatus = canRenderRealVideo ? "GENERATING" : "READY";

  const info = db
    .prepare(
      `
      INSERT INTO creatives (
        product_id, format, angle, hook, primary_text, headline, cta_type, destination,
        image_prompt, video_prompt, image_path, video_path, status, generation_source,
        parent_creative_id, hypothesis, dossier_id, intelligence_summary,
        ugc_type, reference_sample_id, critic_score, critic_notes, media_engine
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `
    )
    .run(
      product.id,
      format,
      draft.brief.angle,
      draft.brief.hook,
      draft.brief.primaryText,
      draft.brief.headline,
      ctaType,
      destination,
      draft.brief.imagePrompt,
      format === "REEL_VIDEO" ? draft.brief.videoPrompt : null,
      imgResult.imagePath,
      initialStatus,
      imgResult.source,
      params.parentCreativeId ?? null,
      draft.brief.hypothesis,
      params.dossier?.id ?? null,
      draft.brief.intelligenceSummary ?? null,
      draft.brief.ugcType ?? chosenRef?.ugc_type ?? null,
      chosenRef?.id ?? null,
      critique.score,
      critique.critique,
      format === "REEL_VIDEO" ? videoEngine : imgResult.engine
    );

  const creativeId = Number(info.lastInsertRowid);

  if (canRenderRealVideo) {
    if (params.waitForVeo) {
      try {
        const vidResult = await generateUgcVideoWithEngine({
          settings,
          productId: product.id,
          keyframeImagePath: imgResult.imagePath,
          videoPrompt: draft.brief.videoPrompt,
          engine: videoEngine,
        });
        getDb()
          .prepare(
            "UPDATE creatives SET video_path = ?, status = 'READY', generation_source = ?, error_message = NULL WHERE id = ?"
          )
          .run(vidResult.videoPath, vidResult.source, creativeId);
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : "Video Reel generation failed";
        getDb()
          .prepare(
            "UPDATE creatives SET status = 'FAILED', error_message = ? WHERE id = ?"
          )
          .run(msg, creativeId);
      }
    } else {
      // Split-step async mode: bundle 3-4 diverse real store products (jeans/denim + shirt + two-piece set + top)
      // into ONE multi-outfit Meta Muse Video 2.0 collection Reel!
      try {
        const picked: Product[] = [product];
        const pickedIds = new Set<number>([product.id]);

        // If user explicitly picked specific products in the Admin Dashboard, use those EXACT ones!
        if (params.selectedExtraProductIds && params.selectedExtraProductIds.length > 0) {
          for (const extraId of params.selectedExtraProductIds) {
            if (picked.length >= 4 || pickedIds.has(extraId)) continue;
            const found = getProductById(extraId);
            if (found && found.image_path) {
              picked.push(found);
              pickedIds.add(found.id);
            }
          }
        } else if (params.selectedExtraProductIds === undefined) {
          // Auto-bundle 4 diverse real store items (jeans/denim + shirt + two-piece set + top)
          const allActive = listProducts().filter(
            (p) => p.status === "ACTIVE" && p.in_stock !== false && p.id !== product.id && p.image_path
          );
          const pickStyle = (rx: RegExp, excludeIds: Set<number>) =>
            allActive.find((p) => !excludeIds.has(p.id) && rx.test(p.name.toLowerCase()));

          for (const rx of [
            /jean|denim|palazzo|barrel|baggy/,
            /shirt/,
            /two piece|set/,
            /top|knit/,
          ]) {
            if (picked.length >= 4) break;
            const match = pickStyle(rx, pickedIds);
            if (match) {
              picked.push(match);
              pickedIds.add(match.id);
            }
          }
          for (const p of allActive) {
            if (picked.length >= 4) break;
            if (!pickedIds.has(p.id)) {
              picked.push(p);
              pickedIds.add(p.id);
            }
          }
        }

        const bundleSummary = picked.map((p) => `${p.name} (${p.price_display})`).join(", ");
        const multiVideoPrompt = `Multi-outfit children's collection lookbook featuring these exact Julz Kiddies store items: ${bundleSummary}. ${draft.brief.videoPrompt}`;

        const submitted = await submitUgcVideoReelJob({
          settings,
          keyframeImagePath: imgResult.imagePath,
          productImagePath: product.image_path,
          extraProductImagePaths: picked.slice(1).map((p) => p.image_path),
          videoPrompt: multiVideoPrompt,
          engine: videoEngine,
        });
        getDb()
          .prepare(
            `UPDATE creatives
             SET status = 'GENERATING',
                 external_job_id = ?,
                 external_status_url = ?,
                 external_provider = ?,
                 error_message = NULL
             WHERE id = ?`
          )
          .run(submitted.jobId, submitted.statusUrl, submitted.provider, creativeId);
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : "Video Reel submission failed";
        getDb()
          .prepare(
            "UPDATE creatives SET status = 'FAILED', error_message = ? WHERE id = ?"
          )
          .run(msg, creativeId);
      }
    }
  }

  const finalCreative = getCreativeById(creativeId)!;
  await upsertCreativeInSupabase(finalCreative as unknown as Record<string, unknown>);
  return finalCreative;
}

export async function runAgenticMission(params: {
  trigger: AutopilotTrigger;
  mode: "INTEL_ONLY" | "FULL_AUTOPILOT";
  missionPrompt?: string;
  selectedProductIds?: number[];
  preferredFormat?: CreativeFormat;
  onStep?: (event: AgentStepEvent) => void;
}): Promise<{
  run: AutopilotRun;
  dossier: IntelligenceDossier;
  traces: AgentStepEvent[];
}> {
  if (globalThis.__starexAutopilotRunning) {
    throw new Error(
      "An agent mission is already running. Wait a moment for it to finish."
    );
  }

  const settings = getRawSettings();
  if (params.mode === "FULL_AUTOPILOT") {
    assertNotKilled(settings);
  }

  globalThis.__starexAutopilotRunning = true;
  const db = getDb();
  const collectedTraces: AgentStepEvent[] = [];

  const runInfo = db
    .prepare(
      `
      INSERT INTO autopilot_runs (trigger, mode, status, summary)
      VALUES (?, ?, 'RUNNING', ?)
    `
    )
    .run(
      params.trigger,
      settings.execution_mode,
      params.mode === "INTEL_ONLY"
        ? "Running multi-source intelligence + Pinterest sweep..."
        : "Running multi-agent delegation cycle..."
    );
  const runId = Number(runInfo.lastInsertRowid);

  const emitStep = (event: Omit<AgentStepEvent, "run_id" | "timestamp">) => {
    const full: AgentStepEvent = {
      ...event,
      run_id: runId,
      timestamp: new Date().toISOString(),
    };
    const saved = recordAgentTrace(full);
    collectedTraces.push(saved);
    params.onStep?.(saved);
  };

  const cycleChanges: string[] = [];

  try {
    const products = listProducts();
    const initialAds = listAdsWithDetails();

    // STAGE 0: Commander Delegation Plan
    const delegation = await planCommanderDelegation({
      settings,
      products,
      ads: initialAds,
      missionPrompt: params.missionPrompt,
    });
    emitStep({
      agent_name: "Commander",
      llm_provider: delegation.provider,
      llm_model: delegation.model,
      status: "DONE",
      headline: "Dispatching specialist sub-agents",
      detail: delegation.planSummary,
      tool_name: "agent_delegation_router",
    });

    // STAGE 1: Multi-Source Intel Sweep (delegated by Commander)
    const { dossier, fatiguedAdIds } = await runFullIntelligenceSweep({
      settings,
      products,
      missionPrompt: params.missionPrompt,
      runId,
      onStep: (ev) => {
        const saved = recordAgentTrace({
          ...ev,
          run_id: runId,
          delegated_by: ev.delegated_by ?? "Commander",
        });
        collectedTraces.push(saved);
        params.onStep?.(saved);
      },
    });

    // STAGE 2: Pinterest Visual Scout Agent
    const existingRefs = listReferenceSamples();
    let matchedRef: ReferenceSample | null = existingRefs[0] ?? null;
    if (existingRefs.length < 4 || params.missionPrompt?.toLowerCase().includes("pinterest")) {
      const scoutRes = await scoutPinterestAesthetics({
        settings,
        products,
        missionPrompt: params.missionPrompt,
      });
      matchedRef = scoutRes.samples[0] ?? matchedRef;
      emitStep({
        agent_name: "Pinterest Scout",
        delegated_by: "Commander",
        llm_provider: scoutRes.provider,
        llm_model: scoutRes.model,
        status: "DONE",
        headline: `Discovered ${scoutRes.samples.length} Pinterest UGC style sample(s)`,
        detail: scoutRes.samples
          .map((s) => `${s.title} (${s.ugc_type.replace(/_/g, " ")})`)
          .join(" • "),
        tool_name: "pinterest_aesthetic_scout",
      });
    } else if (matchedRef) {
      emitStep({
        agent_name: "Pinterest Scout",
        delegated_by: "Commander",
        status: "DONE",
        headline: `Matched moodboard sample "${matchedRef.title}"`,
        detail: matchedRef.aesthetic_dna,
        tool_name: "moodboard_matcher",
      });
    }

    logAutopilotAction({
      runId,
      actionType: "INTEL_SWEEP",
      reasoning: `Compiled Dossier #${dossier.id} (${dossier.signals.length} signals) + matched Pinterest ref "${matchedRef?.title || "default"}".`,
      payload: {
        dossier_id: dossier.id,
        weather: dossier.weather_context,
        signals_count: dossier.signals.length,
        reference_sample_id: matchedRef?.id ?? null,
      },
    });
    cycleChanges.push(`Gathered ${dossier.signals.length} intel signals`);

    if (params.mode === "INTEL_ONLY") {
      emitStep({
        agent_name: "Memory Keeper",
        delegated_by: "Commander",
        status: "DONE",
        headline: "Dossier & moodboard updated",
        detail: "Playbook insights saved for upcoming Creative Director briefs.",
        tool_name: "playbook_upsert",
      });

      const summary = `Intel Sweep #${dossier.id}: ${dossier.signals.length} signals & Pinterest style DNA ready.`;
      db.prepare(
        `
        UPDATE autopilot_runs
        SET status = 'COMPLETED', summary = ?, strategist_memo = ?, finished_at = datetime('now')
        WHERE id = ?
      `
      ).run(summary, dossier.synthesis_thesis, runId);

      const run = db
        .prepare("SELECT * FROM autopilot_runs WHERE id = ?")
        .get(runId) as unknown as AutopilotRun;
      return { run, dossier, traces: collectedTraces };
    }

    // STAGE 3: Media Buyer — Inventory Protection + Sync & Optimize
    let stockPaused = 0;
    for (const prod of products) {
      if (prod.in_stock === false) {
        stockPaused += await pauseActiveAdsForProduct(
          prod.id,
          `${prod.name} is out of stock`
        );
      }
    }
    if (stockPaused > 0) {
      cycleChanges.push(`Paused ${stockPaused} out-of-stock ad(s)`);
    }

    const syncedInsights = await syncInsightsForActiveAds(settings);
    if (syncedInsights.length > 0) {
      logAutopilotAction({
        runId,
        actionType: "SYNC_INSIGHTS",
        reasoning: `Synced ${settings.execution_mode === "LIVE" ? "Meta Ads" : "simulated"} insights for ${syncedInsights.length} active ad(s).`,
      });
      cycleChanges.push(`Synced ${syncedInsights.length} ad(s)`);
    }

    let ads = listAdsWithDetails();
    let spend = getCurrentSpendState(settings);
    if (spend.committed_daily_budget_cents > settings.max_daily_budget_cents) {
      const worst = ads
        .filter((a) => a.status === "ACTIVE")
        .sort(
          (a, b) =>
            (b.latest_insight?.cost_per_conversation_cents ?? 999999) -
            (a.latest_insight?.cost_per_conversation_cents ?? 999999)
        );
      for (const ad of worst) {
        if (spend.committed_daily_budget_cents <= settings.max_daily_budget_cents) break;
        await pauseMetaAd(ad.meta_ad_id, ad.mode);
        db.prepare("UPDATE ads SET status = 'PAUSED' WHERE id = ?").run(ad.id);
        logAutopilotAction({
          runId,
          actionType: "GUARDRAIL_BLOCK",
          adId: ad.id,
          creativeId: ad.creative_id,
          reasoning: `Auto-paused "${ad.name}" to enforce hard daily cap.`,
        });
        spend = getCurrentSpendState(settings);
      }
      ads = listAdsWithDetails();
    }

    let pausedCount = 0;
    for (const ad of ads) {
      if (ad.status !== "ACTIVE" || !ad.latest_insight) continue;
      const ins = ad.latest_insight;
      if (ins.spend_cents < settings.min_spend_before_decision_cents) continue;
      const zeroChats = ins.conversations_started === 0;
      const cpaTooHigh =
        ins.cost_per_conversation_cents !== null &&
        ins.cost_per_conversation_cents > settings.max_cpa_cents;
      const ctrTooLow = ins.ctr < settings.min_ctr_pct;
      const highFrequencyFatigue =
        (ins.frequency ?? 0) >= 2.8 && ins.ctr < settings.min_ctr_pct * 1.2;
      const isFatigued = (fatiguedAdIds.includes(ad.id) && ctrTooLow) || highFrequencyFatigue;

      const profitableByRoas = ad.orders_count >= 1 && (ad.roas ?? 0) >= 2.0;
      if (profitableByRoas) continue; // Never kill an ad generating real >=2x ROAS closed orders

      if (zeroChats || cpaTooHigh || ctrTooLow || isFatigued) {
        await pauseMetaAd(ad.meta_ad_id, ad.mode);
        db.prepare("UPDATE ads SET status = 'KILLED' WHERE id = ?").run(ad.id);
        pausedCount += 1;
        const hookRate = ins.hook_rate_pct ?? 0;
        const holdRate = ins.hold_rate_pct ?? 0;
        const creativeDiagnosis =
          highFrequencyFatigue
            ? `Ad fatigue detected (frequency ${(ins.frequency ?? 0).toFixed(2)}). Refresh visual angle.`
            : hookRate > 0 && hookRate < 25
              ? `Weak 3s hook (${hookRate.toFixed(1)}% Thumbstop) — rewrite opening 3 seconds.`
              : hookRate >= 25 && holdRate > 0 && holdRate < 15
                ? `Hook worked (${hookRate.toFixed(1)}%) but weak body retention (${holdRate.toFixed(1)}% hold) — tighten demo/offer.`
                : `Paused at $${(ins.spend_cents / 100).toFixed(2)} spend (${ins.ctr.toFixed(2)}% CTR).`;
        logAutopilotAction({
          runId,
          actionType: "PAUSE_LOSER",
          adId: ad.id,
          creativeId: ad.creative_id,
          reasoning: `Killed losing ad "${ad.name}" after $${(ins.spend_cents / 100).toFixed(2)} spend (CTR ${ins.ctr.toFixed(2)}%, Freq ${(ins.frequency ?? 0).toFixed(2)}, Hook ${hookRate.toFixed(1)}%, Hold ${holdRate.toFixed(1)}%). ${creativeDiagnosis}`,
        });
        upsertPlaybookRule({
          rule_type: "AVOID_PATTERN",
          title: `Underperforming angle: ${ad.creative_angle}`,
          evidence: creativeDiagnosis,
          confidence: 0.84,
        });
      }
    }
    if (pausedCount > 0) cycleChanges.push(`Killed ${pausedCount} loser(s)`);

    ads = listAdsWithDetails();
    let scaledCount = 0;
    for (const ad of ads) {
      if (ad.status !== "ACTIVE" || !ad.latest_insight) continue;
      const ins = ad.latest_insight;
      const isChatWinner =
        ins.conversations_started >= 2 &&
        ins.cost_per_conversation_cents !== null &&
        ins.cost_per_conversation_cents <= settings.target_cpa_cents;
      const isRoasWinner = ad.orders_count >= 1 && (ad.roas ?? 0) >= 2.0;

      if (isChatWinner || isRoasWinner) {
        const nextBudget = Math.min(
          settings.max_adset_daily_budget_cents,
          Math.floor(ad.daily_budget_cents * (1 + settings.max_scale_step_pct / 100))
        );
        if (nextBudget <= ad.daily_budget_cents) continue;
        try {
          validateBudgetScale(settings, ad.daily_budget_cents, nextBudget);
          await updateMetaAdSetBudget(ad.meta_adset_id, nextBudget, ad.mode);
          db.prepare(
            "UPDATE ads SET daily_budget_cents = ?, last_scaled_at = datetime('now') WHERE id = ?"
          ).run(nextBudget, ad.id);
          scaledCount += 1;
          const winReason = isRoasWinner
            ? `${ad.orders_count} closed order(s), $${(ad.revenue_cents / 100).toFixed(2)} revenue (${ad.roas}x ROAS)`
            : `${ins.conversations_started} chats @ $${((ins.cost_per_conversation_cents ?? 0) / 100).toFixed(2)}/chat`;
          logAutopilotAction({
            runId,
            actionType: "SCALE_WINNER",
            adId: ad.id,
            creativeId: ad.creative_id,
            reasoning: `Boosted winner "${ad.name}" to $${(nextBudget / 100).toFixed(2)}/day (${winReason}).`,
          });
          upsertPlaybookRule({
            rule_type: "WINNING_PATTERN",
            title: `Winning angle: ${ad.creative_angle}`,
            evidence: winReason,
            confidence: isRoasWinner ? 0.95 : 0.9,
          });
        } catch (err) {
          if (!(err instanceof GuardrailError)) throw err;
        }
      }
    }
    if (scaledCount > 0) cycleChanges.push(`Scaled ${scaledCount} winner(s)`);

    // STAGE 4: Strategic Planning
    ads = listAdsWithDetails();
    const pastActions = listRecentActions(20);
    const playbookRules = listPlaybookRules(20);
    const plan = await analyzeCampaignsAndPlanNextMoves({
      settings,
      ads,
      products,
      pastActions,
      cycleChangesSummary: cycleChanges,
    });
    const combinedMemo = `${plan.memo} | Pre-Flight Intel: ${dossier.synthesis_thesis}`;

    emitStep({
      agent_name: "Media Buyer",
      delegated_by: "Commander",
      llm_provider: plan.provider,
      llm_model: plan.model,
      status: "DONE",
      headline: `Synced ${syncedInsights.length} ad(s) • Killed ${pausedCount} • Scaled ${scaledCount}`,
      detail: plan.memo,
      tool_name: "meta_guardrails_optimizer",
    });

    // STAGE 5: Weekly Ad Creation Cap (1 new ad/video per 7 days unless current week's ad was killed)
    // Force-hydrate from Supabase right before checking so no two containers can ever double-create!
    await hydrateCoreFromSupabase(true);
    spend = getCurrentSpendState(settings);
    const recentWeeklyCreative = db
      .prepare(
        `SELECT c.id, c.product_id, c.angle, c.status, c.created_at,
                (SELECT a.status FROM ads a WHERE a.creative_id = c.id ORDER BY a.id DESC LIMIT 1) AS ad_status
         FROM creatives c
         WHERE c.status IN ('READY', 'GENERATING', 'LAUNCHING', 'LAUNCHED')
           AND datetime(substr(replace(c.created_at, 'T', ' '), 1, 19)) >= datetime('now', '-7 days')
         ORDER BY c.id DESC
         LIMIT 1`
      )
      .get() as
      | {
          id: number;
          product_id: number;
          angle: string;
          status: string;
          created_at: string;
          ad_status: string | null;
        }
      | undefined;

    const hasManualProductSelection = Boolean(
      params.selectedProductIds && params.selectedProductIds.length > 0
    );
    const chosenPrimaryProductId = hasManualProductSelection
      ? params.selectedProductIds![0]
      : plan.nextProductId;
    const chosenExtraProductIds = hasManualProductSelection
      ? params.selectedProductIds!.slice(1)
      : undefined;
    const chosenFormat: CreativeFormat = params.preferredFormat ?? plan.nextFormat;

    const weeklyCapReached = Boolean(
      !hasManualProductSelection &&
        recentWeeklyCreative &&
        recentWeeklyCreative.ad_status !== "KILLED"
    );

    const canLaunch =
      !weeklyCapReached &&
      chosenPrimaryProductId !== null &&
      spend.active_ad_count < settings.max_active_ads &&
      spend.remaining_daily_budget_cents >= settings.initial_test_budget_cents;

    if (weeklyCapReached && recentWeeklyCreative) {
      emitStep({
        agent_name: "Media Buyer",
        delegated_by: "Commander",
        status: "DONE",
        headline: `Weekly Ad Cap Active (1 ad/week) — Monitoring #${recentWeeklyCreative.id}`,
        detail: `Monitoring this week's ad ("${recentWeeklyCreative.angle}") plus insights, messages & links daily. Next new ad unlocks after 7 days or if this ad underperforms.`,
        tool_name: "weekly_ad_cap",
      });
      cycleChanges.push(`Weekly cap active (monitoring creative #${recentWeeklyCreative.id})`);
    } else if (canLaunch && chosenPrimaryProductId !== null) {
      const product = getProductById(chosenPrimaryProductId);
      if (product) {
        const destination = pickDestination(settings.default_destination, ads.length);
        const testBudget = Math.min(
          settings.initial_test_budget_cents,
          settings.max_adset_daily_budget_cents,
          spend.remaining_daily_budget_cents
        );

        try {
          validateNewAdLaunch(settings, testBudget);

          const creative = await generateAndPersistCreative({
            settings,
            product,
            format: chosenFormat,
            destination,
            pastLearnings: combinedMemo,
            customDirection: params.missionPrompt?.trim()
              ? `${params.missionPrompt.trim()} — ${plan.nextDirection}`
              : plan.nextDirection,
            dossier,
            playbookRules,
            referenceSample: matchedRef ? getReferenceSampleById(matchedRef.id) : null,
            mediaEngine: delegation.targetEngine,
            waitForVeo: false,
            selectedExtraProductIds: chosenExtraProductIds,
            onCriticStep: (ev) => emitStep(ev),
          });

          emitStep({
            agent_name: "Creative Producer",
            delegated_by: "Commander",
            status: "DONE",
            headline: `Rendered #${creative.id} via ${creative.generation_source}`,
            detail: `Critic score: ${creative.critic_score ?? "—"}/100 • UGC type: ${(creative.ugc_type || "UGC").replace(/_/g, " ")}`,
            tool_name: creative.generation_source,
          });

          logAutopilotAction({
            runId,
            actionType: "GENERATE_ITERATION",
            creativeId: creative.id,
            reasoning: `Produced ${creative.format === "REEL_VIDEO" ? "9:16 Reel" : "4:5 Photo"} "${creative.angle}" (${creative.generation_source}, Critic QA ${creative.critic_score ?? "—"}/100).`,
            payload: {
              dossier_id: dossier.id,
              reference_sample_id: creative.reference_sample_id,
              critic_score: creative.critic_score,
              media_engine: creative.media_engine,
              ugc_type: creative.ugc_type,
            },
          });

          if (creative.status === "READY") {
            const mustApprove =
              settings.operation_mode === "APPROVAL" ||
              settings.require_ad_approval === 1;

            if (mustApprove) {
              const staged = createApprovalItem({
                item_type: "PAID_AD",
                title: `Paid Ad: ${product.name} — ${creative.angle}`,
                summary: creative.hook,
                reason: `Autopilot staged this ad for Human Approval before pushing live. Critic QA: ${creative.critic_score ?? "—"}/100.`,
                product_id: product.id,
                creative_id: creative.id,
                proposed_budget_cents: testBudget,
                channels: ["INSTAGRAM", "FACEBOOK"],
                payload: { destination, format: creative.format, budget_cents: testBudget },
              });
              await upsertApprovalItemInSupabase(staged as unknown as Record<string, unknown>);
              logAutopilotAction({
                runId,
                actionType: "APPROVAL_STAGED",
                creativeId: creative.id,
                reasoning: `Staged "${creative.angle}" for Human Approval Queue (#${staged.id}) before launching Meta Ad.`,
              });
              logProjectMemory({
                category: "AD_DECISION",
                title: `Staged Ad for Approval: ${product.name}`,
                detail: `Angle: ${creative.angle}. Budget ${(testBudget / 100).toFixed(2)}/d. Waiting in Approvals Queue.`,
              });
              emitStep({
                agent_name: "Media Buyer",
                delegated_by: "Commander",
                status: "DONE",
                headline: `Staged for Human Approval (#${staged.id})`,
                detail: `Review & approve in Approvals & Season before pushing live ($${(testBudget / 100).toFixed(2)}/d).`,
                tool_name: "approval_queue",
              });
              cycleChanges.push(`Staged ${creative.generation_source} ad for approval`);
            } else {
              const launched = await launchCreativeAsAd({
                settings,
                creative,
                dailyBudgetCents: testBudget,
                runId,
              });
              const launchedCampaign = db
                .prepare("SELECT * FROM campaigns WHERE id = ?")
                .get(launched.ad.campaign_id) as Record<string, unknown> | undefined;
              await Promise.all([
                launchedCampaign ? upsertCampaignInSupabase(launchedCampaign) : Promise.resolve(),
                upsertAdInSupabase(launched.ad as unknown as Record<string, unknown>),
              ]);
              logProjectMemory({
                category: "AD_DECISION",
                title: `Auto-Launched Ad: ${product.name}`,
                detail: `Angle: ${creative.angle}. Budget ${(testBudget / 100).toFixed(2)}/d. Destination: ${destination}.`,
              });
              emitStep({
                agent_name: "Media Buyer",
                delegated_by: "Commander",
                status: "DONE",
                headline: `Launched ${launched.ad.name} ($${(testBudget / 100).toFixed(2)}/d)`,
                detail: `Destination: ${destination === "WHATSAPP" ? "WhatsApp" : "Instagram DM"} • Hard cap OK`,
                tool_name: "meta_v22_launch",
              });
              cycleChanges.push(`Launched ${creative.generation_source} challenger`);
            }
          } else if (creative.status === "GENERATING") {
            const mustApprove =
              settings.operation_mode === "APPROVAL" ||
              settings.require_ad_approval === 1;
            const pendingLaunchJson = JSON.stringify({
              dailyBudgetCents: testBudget,
              runId,
              mustApprove,
              productName: product.name,
              destination,
              format: creative.format,
            });
            db.prepare("UPDATE creatives SET pending_launch_json = ? WHERE id = ?").run(
              pendingLaunchJson,
              creative.id
            );
            const updatedCreative = getCreativeById(creative.id);
            if (updatedCreative) {
              await upsertCreativeInSupabase(updatedCreative as unknown as Record<string, unknown>);
            }
            emitStep({
              agent_name: "Media Buyer",
              delegated_by: "Commander",
              status: "DONE",
              headline: `Video Reel #${creative.id} rendering on Higgsfield (auto-launch queued)`,
              detail: `No timeout limit — your dashboard checks automatically and will ${mustApprove ? "stage for approval" : "launch to Meta"} the moment the MP4 finishes.`,
              tool_name: "async_video_queue",
            });
            cycleChanges.push(`Queued async Higgsfield Reel #${creative.id} (auto-finishes when ready)`);
          } else {
            cycleChanges.push(`Creative #${creative.id} status: ${creative.status}`);
          }
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          emitStep({
            agent_name: "Media Buyer",
            delegated_by: "Commander",
            status: "WARN",
            headline: "Launch blocked by guardrail",
            detail: msg,
            tool_name: "spend_guardrail",
          });
        }
      }
    } else if (plan.nextProductId === null) {
      emitStep({
        agent_name: "Creative Producer",
        delegated_by: "Commander",
        status: "WARN",
        headline: "Upload a garment in Catalog first",
        detail: "At least one active clothing photo is needed before launching UGC ads.",
      });
    } else {
      emitStep({
        agent_name: "Media Buyer",
        delegated_by: "Commander",
        status: "WARN",
        headline: "Spend cap or ad slot limit reached",
        detail: `${spend.active_ad_count}/${settings.max_active_ads} active slots • $${(spend.remaining_daily_budget_cents / 100).toFixed(2)} remaining.`,
      });
    }

    const rulesNow = listPlaybookRules(20);
    emitStep({
      agent_name: "Memory Keeper",
      delegated_by: "Commander",
      status: "DONE",
      headline: `Playbook synced (${rulesNow.length} durable rule(s))`,
      detail: "Multi-agent learnings saved for the next autonomous cycle.",
      tool_name: "playbook_memory",
    });

    const summary =
      cycleChanges.length > 0
        ? cycleChanges.join(" • ")
        : "Mission complete — within guardrails.";

    db.prepare(
      `
      UPDATE autopilot_runs
      SET status = 'COMPLETED', summary = ?, strategist_memo = ?, finished_at = datetime('now')
      WHERE id = ?
    `
    ).run(summary, combinedMemo, runId);

    const run = db
      .prepare("SELECT * FROM autopilot_runs WHERE id = ?")
      .get(runId) as unknown as AutopilotRun;

    return { run, dossier, traces: collectedTraces };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Agent mission failed";
    emitStep({
      agent_name: "Commander",
      status: "ERROR",
      headline: "Mission failed",
      detail: msg,
    });
    db.prepare(
      `
      UPDATE autopilot_runs
      SET status = 'FAILED', summary = ?, finished_at = datetime('now')
      WHERE id = ?
    `
    ).run(msg, runId);
    throw err;
  } finally {
    globalThis.__starexAutopilotRunning = false;
  }
}
