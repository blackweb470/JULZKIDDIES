import crypto from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import {
  DEFAULT_AGENT_ROUTING,
  type ActiveSeasonBanner,
  type AdInsight,
  type AdRecord,
  type AdWithDetails,
  type AgentRoutingConfig,
  type AgentStepEvent,
  type AppUser,
  type ApprovalItemType,
  type ApprovalQueueItem,
  type ApprovalStatus,
  type AutopilotAction,
  type AutopilotActionType,
  type AutopilotRun,
  type BrandKnowledgeCategory,
  type BrandKnowledgeItem,
  type BrandSettingsRow,
  type Campaign,
  type CompetitorBrand,
  type ContentPillar,
  type ContentPillarGoal,
  type Creative,
  type DashboardCharts,
  type DealConversation,
  type DealMessage,
  type DealPipelineStats,
  type DealStage,
  type DestinationType,
  type ExecutionMode,
  type IntelCategory,
  type IntelRawSourceType,
  type IntelSourceCitation,
  type IntelligenceDossier,
  type IntelligenceSignal,
  type KidModel,
  type MediaEngine,
  type MessageIntent,
  type MetaHistoricalAd,
  type OperationMode,
  type OrganicPost,
  type OrganicPostStatus,
  type PlaybookRule,
  type PlaybookRuleType,
  type Product,
  type ProductAgeGroup,
  type ProductGender,
  type ProductReview,
  type ProjectMemoryCategory,
  type ProjectMemoryEntry,
  type PublicStoreLookbookItem,
  type PublicStorePayload,
  type PublicStoreProduct,
  type ReferenceSample,
  type ReferenceSourceType,
  type ResolvedCredentials,
  type SalesOrder,
  type SanitizedBrandSettings,
  type SeasonTag,
  type ShippingStatus,
  type StoreEventRecord,
  type StoreOrder,
  type StoreOrderItem,
  type StoreOrderStatus,
  type AbandonedCartRecord,
  type VocInsight,
  type UgcContentType,
} from "./types";

declare global {
  var __starexDb: DatabaseSync | undefined;
}

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function ensureColumn(db: DatabaseSync, table: string, column: string, definition: string) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
  if (!cols.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

function initSchema(db: DatabaseSync) {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS brand_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      brand_name TEXT NOT NULL DEFAULT 'Julz Kiddies',
      brand_voice TEXT NOT NULL DEFAULT 'Warm, stylish, trustworthy children''s fashion voice built around our promise: you don''t have to break the bank to dress your kids well.',
      brand_description TEXT NOT NULL DEFAULT 'You don''t have to break the bank when buying clothes for your kids. Julz Kiddies brings stylish, durable children''s clothes, shoes, and everyday essentials at parent-friendly prices.',
      brand_logo_path TEXT,
      brand_primary_color TEXT NOT NULL DEFAULT '#1c1917',
      whatsapp_number TEXT DEFAULT '+2348125135262',
      welcome_message TEXT NOT NULL DEFAULT 'Hi! Welcome to Julz Kiddies — tell us your child''s age or size and we''ll help you pick the perfect outfit.',
      execution_mode TEXT NOT NULL DEFAULT 'SIMULATION',
      operation_mode TEXT NOT NULL DEFAULT 'APPROVAL',
      require_ad_approval INTEGER NOT NULL DEFAULT 1,
      autopilot_enabled INTEGER NOT NULL DEFAULT 0,
      kill_switch_active INTEGER NOT NULL DEFAULT 0,
      autopilot_interval_minutes INTEGER NOT NULL DEFAULT 360,
      currency TEXT NOT NULL DEFAULT 'NGN',
      max_daily_budget_cents INTEGER NOT NULL DEFAULT 5000,
      max_adset_daily_budget_cents INTEGER NOT NULL DEFAULT 2000,
      initial_test_budget_cents INTEGER NOT NULL DEFAULT 1000,
      max_scale_step_pct INTEGER NOT NULL DEFAULT 20,
      min_spend_before_decision_cents INTEGER NOT NULL DEFAULT 800,
      target_cpa_cents INTEGER NOT NULL DEFAULT 300,
      max_cpa_cents INTEGER NOT NULL DEFAULT 600,
      min_ctr_pct REAL NOT NULL DEFAULT 1.0,
      max_active_ads INTEGER NOT NULL DEFAULT 6,
      default_destination TEXT NOT NULL DEFAULT 'INSTAGRAM_DIRECT',
      target_countries_json TEXT NOT NULL DEFAULT '["NG"]',
      age_min INTEGER NOT NULL DEFAULT 24,
      age_max INTEGER NOT NULL DEFAULT 45,
      genders_json TEXT NOT NULL DEFAULT '[1,2]',
      gemini_api_key TEXT,
      gemini_image_model TEXT NOT NULL DEFAULT 'gemini-nano-banana-3',
      gemini_video_model TEXT NOT NULL DEFAULT 'veo-3.1-generate-preview',
      gemini_strategist_model TEXT NOT NULL DEFAULT 'gemini-3.1-pro-preview',
      anthropic_api_key TEXT,
      anthropic_model TEXT NOT NULL DEFAULT 'claude-opus-4-6',
      openai_api_key TEXT,
      openai_model TEXT NOT NULL DEFAULT 'gpt-4.1',
      higgsfield_api_key TEXT,
      higgsfield_base_url TEXT NOT NULL DEFAULT 'https://platform.higgsfield.ai',
      higgsfield_image_model TEXT NOT NULL DEFAULT 'higgsfield-ai/soul/v2/standard',
      higgsfield_video_model TEXT NOT NULL DEFAULT 'meta/muse-video-2.0/reference-to-video',
      default_image_engine TEXT NOT NULL DEFAULT 'HIGGSFIELD',
      default_video_engine TEXT NOT NULL DEFAULT 'HIGGSFIELD',
      agent_routing_json TEXT NOT NULL DEFAULT '{}',
      meta_access_token TEXT,
      meta_ad_account_id TEXT,
      meta_page_id TEXT,
      meta_instagram_user_id TEXT,
      meta_api_version TEXT NOT NULL DEFAULT 'v22.0',
      closer_enabled INTEGER NOT NULL DEFAULT 1,
      closer_payment_instructions TEXT NOT NULL DEFAULT 'Bank Transfer / Payment Link: [Add your account details or Paystack/Stripe link in Deals → Closer Setup]',
      meta_webhook_verify_token TEXT NOT NULL DEFAULT 'starex_verify_token',
      meta_whatsapp_phone_number_id TEXT NOT NULL DEFAULT '',
      meta_pixel_id TEXT NOT NULL DEFAULT '',
      organic_autopilot_enabled INTEGER NOT NULL DEFAULT 0,
      organic_posts_per_day INTEGER NOT NULL DEFAULT 1,
      organic_post_hour_utc INTEGER NOT NULL DEFAULT 15,
      public_base_url TEXT NOT NULL DEFAULT '',
      last_webhook_received_at TEXT,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'Apparel',
      price_display TEXT NOT NULL DEFAULT '$45',
      description TEXT NOT NULL DEFAULT '',
      selling_points TEXT NOT NULL DEFAULT '',
      image_path TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'ACTIVE',
      sizes_json TEXT NOT NULL DEFAULT '["S","M","L","XL"]',
      in_stock INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS store_orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_ref TEXT NOT NULL UNIQUE,
      ad_id INTEGER,
      customer_name TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      customer_handle TEXT NOT NULL DEFAULT '',
      delivery_address TEXT NOT NULL,
      payment_method TEXT NOT NULL DEFAULT 'BANK_TRANSFER',
      items_json TEXT NOT NULL,
      total_cents INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'PENDING_PAYMENT',
      conversation_id INTEGER,
      sales_order_id INTEGER,
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (ad_id) REFERENCES ads(id) ON DELETE SET NULL,
      FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE SET NULL,
      FOREIGN KEY (sales_order_id) REFERENCES sales_orders(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS creatives (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL,
      format TEXT NOT NULL,
      angle TEXT NOT NULL,
      hook TEXT NOT NULL,
      primary_text TEXT NOT NULL,
      headline TEXT NOT NULL,
      cta_type TEXT NOT NULL,
      destination TEXT NOT NULL,
      image_prompt TEXT NOT NULL,
      video_prompt TEXT,
      image_path TEXT,
      video_path TEXT,
      status TEXT NOT NULL DEFAULT 'READY',
      generation_source TEXT NOT NULL DEFAULT 'SIMULATED',
      parent_creative_id INTEGER,
      hypothesis TEXT NOT NULL DEFAULT '',
      dossier_id INTEGER,
      intelligence_summary TEXT,
      ugc_type TEXT,
      reference_sample_id INTEGER,
      critic_score INTEGER,
      critic_notes TEXT,
      media_engine TEXT,
      error_message TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
      FOREIGN KEY (parent_creative_id) REFERENCES creatives(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS campaigns (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      meta_campaign_id TEXT NOT NULL,
      name TEXT NOT NULL,
      objective TEXT NOT NULL,
      destination TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'ACTIVE',
      mode TEXT NOT NULL DEFAULT 'SIMULATION',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS ads (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      creative_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,
      campaign_id INTEGER NOT NULL,
      meta_adset_id TEXT NOT NULL,
      meta_creative_id TEXT NOT NULL,
      meta_ad_id TEXT NOT NULL,
      name TEXT NOT NULL,
      destination TEXT NOT NULL,
      format TEXT NOT NULL,
      daily_budget_cents INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'ACTIVE',
      mode TEXT NOT NULL DEFAULT 'SIMULATION',
      last_scaled_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (creative_id) REFERENCES creatives(id) ON DELETE CASCADE,
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
      FOREIGN KEY (campaign_id) REFERENCES campaigns(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS ad_insights (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ad_id INTEGER NOT NULL,
      recorded_at TEXT NOT NULL DEFAULT (datetime('now')),
      spend_cents INTEGER NOT NULL DEFAULT 0,
      impressions INTEGER NOT NULL DEFAULT 0,
      reach INTEGER NOT NULL DEFAULT 0,
      clicks INTEGER NOT NULL DEFAULT 0,
      ctr REAL NOT NULL DEFAULT 0,
      cpc_cents INTEGER NOT NULL DEFAULT 0,
      cpm_cents INTEGER NOT NULL DEFAULT 0,
      conversations_started INTEGER NOT NULL DEFAULT 0,
      cost_per_conversation_cents INTEGER,
      raw_json TEXT,
      FOREIGN KEY (ad_id) REFERENCES ads(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS autopilot_runs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      trigger TEXT NOT NULL,
      mode TEXT NOT NULL,
      status TEXT NOT NULL,
      summary TEXT NOT NULL DEFAULT '',
      strategist_memo TEXT,
      started_at TEXT NOT NULL DEFAULT (datetime('now')),
      finished_at TEXT
    );

    CREATE TABLE IF NOT EXISTS autopilot_actions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      run_id INTEGER,
      action_type TEXT NOT NULL,
      ad_id INTEGER,
      creative_id INTEGER,
      reasoning TEXT NOT NULL,
      payload_json TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (run_id) REFERENCES autopilot_runs(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS competitor_brands (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      ig_handle TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      last_scanned_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS intelligence_dossiers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      mission_prompt TEXT NOT NULL DEFAULT 'Autonomous Multi-Source Pre-Flight Sweep',
      target_countries TEXT NOT NULL DEFAULT '["NG"]',
      weather_context TEXT NOT NULL DEFAULT '',
      calendar_context TEXT NOT NULL DEFAULT '',
      synthesis_thesis TEXT NOT NULL DEFAULT '',
      recommended_hooks_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS intelligence_signals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      dossier_id INTEGER NOT NULL,
      category TEXT NOT NULL,
      title TEXT NOT NULL,
      summary TEXT NOT NULL,
      actionable_angle TEXT NOT NULL,
      confidence_score REAL NOT NULL DEFAULT 0.75,
      sources_json TEXT NOT NULL DEFAULT '[]',
      raw_source_type TEXT NOT NULL DEFAULT 'SIMULATED',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (dossier_id) REFERENCES intelligence_dossiers(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS playbook_rules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      rule_type TEXT NOT NULL,
      title TEXT NOT NULL UNIQUE,
      evidence TEXT NOT NULL,
      confidence REAL NOT NULL DEFAULT 0.75,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS agent_traces (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      run_id INTEGER,
      agent_name TEXT NOT NULL,
      delegated_by TEXT,
      llm_provider TEXT,
      llm_model TEXT,
      status TEXT NOT NULL,
      headline TEXT NOT NULL,
      detail TEXT NOT NULL,
      tool_name TEXT,
      citations_json TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (run_id) REFERENCES autopilot_runs(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS reference_samples (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      source_type TEXT NOT NULL DEFAULT 'UPLOAD',
      source_url TEXT,
      image_path TEXT,
      ugc_type TEXT NOT NULL DEFAULT 'MIRROR_TRY_ON',
      aesthetic_dna TEXT NOT NULL DEFAULT '',
      lighting_notes TEXT NOT NULL DEFAULT '',
      framing_notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS brand_knowledge (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category TEXT NOT NULL DEFAULT 'CUSTOM_RULE',
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sales_orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ad_id INTEGER,
      product_id INTEGER,
      channel TEXT NOT NULL DEFAULT 'INSTAGRAM_DM',
      customer_handle TEXT NOT NULL DEFAULT '',
      amount_cents INTEGER NOT NULL,
      quantity INTEGER NOT NULL DEFAULT 1,
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (ad_id) REFERENCES ads(id) ON DELETE SET NULL,
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS meta_historical_ads (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      meta_ad_id TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'PAUSED',
      creative_body TEXT NOT NULL DEFAULT '',
      creative_title TEXT NOT NULL DEFAULT '',
      thumbnail_url TEXT,
      spend_cents INTEGER NOT NULL DEFAULT 0,
      impressions INTEGER NOT NULL DEFAULT 0,
      clicks INTEGER NOT NULL DEFAULT 0,
      ctr REAL NOT NULL DEFAULT 0,
      conversations_started INTEGER NOT NULL DEFAULT 0,
      purchases INTEGER NOT NULL DEFAULT 0,
      cost_per_conversation_cents INTEGER,
      date_preset TEXT NOT NULL DEFAULT 'last_90d',
      raw_json TEXT,
      imported_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS conversations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      channel TEXT NOT NULL,
      external_thread_id TEXT NOT NULL,
      customer_name TEXT NOT NULL DEFAULT '',
      customer_handle TEXT NOT NULL DEFAULT '',
      referred_meta_ad_id TEXT,
      ad_id INTEGER,
      product_id INTEGER,
      stage TEXT NOT NULL DEFAULT 'NEW_LEAD',
      ai_auto_reply INTEGER NOT NULL DEFAULT 1,
      estimated_amount_cents INTEGER NOT NULL DEFAULT 0,
      size_requested TEXT NOT NULL DEFAULT '',
      delivery_address TEXT NOT NULL DEFAULT '',
      order_id INTEGER,
      last_message_at TEXT NOT NULL DEFAULT (datetime('now')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(channel, external_thread_id),
      FOREIGN KEY (ad_id) REFERENCES ads(id) ON DELETE SET NULL,
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS conversation_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      conversation_id INTEGER NOT NULL,
      direction TEXT NOT NULL,
      sender_type TEXT NOT NULL,
      body TEXT NOT NULL,
      media_url TEXT,
      intent_tag TEXT NOT NULL DEFAULT 'OTHER',
      meta_message_id TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS content_pillars (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      goal TEXT NOT NULL DEFAULT 'BRAND_AWARENESS',
      description TEXT NOT NULL DEFAULT '',
      target_share_pct INTEGER NOT NULL DEFAULT 20,
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS organic_posts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      pillar_id INTEGER,
      product_id INTEGER,
      format TEXT NOT NULL DEFAULT 'STATIC_IMAGE',
      title TEXT NOT NULL,
      hook TEXT NOT NULL DEFAULT '',
      caption TEXT NOT NULL DEFAULT '',
      hashtags TEXT NOT NULL DEFAULT '',
      image_prompt TEXT NOT NULL DEFAULT '',
      video_prompt TEXT,
      image_path TEXT,
      video_path TEXT,
      media_engine TEXT NOT NULL DEFAULT 'HIGGSFIELD',
      scheduled_for TEXT,
      status TEXT NOT NULL DEFAULT 'DRAFT',
      meta_container_id TEXT,
      meta_media_id TEXT,
      reach INTEGER NOT NULL DEFAULT 0,
      likes INTEGER NOT NULL DEFAULT 0,
      comments INTEGER NOT NULL DEFAULT 0,
      saves INTEGER NOT NULL DEFAULT 0,
      shares INTEGER NOT NULL DEFAULT 0,
      error_message TEXT,
      published_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (pillar_id) REFERENCES content_pillars(id) ON DELETE SET NULL,
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL
    );

    CREATE INDEX IF NOT EXISTS idx_creatives_product ON creatives(product_id);
    CREATE INDEX IF NOT EXISTS idx_ads_status ON ads(status);
    CREATE INDEX IF NOT EXISTS idx_ad_insights_ad ON ad_insights(ad_id, id DESC);
    CREATE INDEX IF NOT EXISTS idx_autopilot_actions_run ON autopilot_actions(run_id);
    CREATE INDEX IF NOT EXISTS idx_intel_signals_dossier ON intelligence_signals(dossier_id);
    CREATE INDEX IF NOT EXISTS idx_agent_traces_run ON agent_traces(run_id);
    CREATE INDEX IF NOT EXISTS idx_conv_messages_conv ON conversation_messages(conversation_id, id ASC);

    CREATE TABLE IF NOT EXISTS kid_models (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      age_range TEXT NOT NULL DEFAULT '5-6Y',
      gender TEXT NOT NULL DEFAULT 'UNISEX',
      notes TEXT NOT NULL DEFAULT '',
      image_path TEXT NOT NULL,
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS approval_queue (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      item_type TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'PENDING',
      title TEXT NOT NULL,
      summary TEXT NOT NULL DEFAULT '',
      reason TEXT NOT NULL DEFAULT '',
      season_tag TEXT NOT NULL DEFAULT '',
      product_id INTEGER,
      creative_id INTEGER,
      organic_post_id INTEGER,
      proposed_budget_cents INTEGER NOT NULL DEFAULT 0,
      channels_json TEXT NOT NULL DEFAULT '["INSTAGRAM","FACEBOOK"]',
      payload_json TEXT,
      feedback_note TEXT NOT NULL DEFAULT '',
      decided_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL,
      FOREIGN KEY (creative_id) REFERENCES creatives(id) ON DELETE SET NULL,
      FOREIGN KEY (organic_post_id) REFERENCES organic_posts(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS project_memory (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category TEXT NOT NULL,
      title TEXT NOT NULL,
      detail TEXT NOT NULL,
      metadata_json TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_approval_queue_status ON approval_queue(status, id DESC);
    CREATE INDEX IF NOT EXISTS idx_project_memory_cat ON project_memory(category, id DESC);

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      full_name TEXT NOT NULL DEFAULT '',
      phone TEXT NOT NULL DEFAULT '',
      role TEXT NOT NULL DEFAULT 'customer',
      default_address TEXT NOT NULL DEFAULT '',
      default_city TEXT NOT NULL DEFAULT '',
      default_state TEXT NOT NULL DEFAULT '',
      supabase_user_id TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS store_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id TEXT NOT NULL DEFAULT '',
      event_name TEXT NOT NULL,
      event_id TEXT NOT NULL,
      product_id INTEGER,
      value_cents INTEGER NOT NULL DEFAULT 0,
      currency TEXT NOT NULL DEFAULT 'NGN',
      utm_source TEXT NOT NULL DEFAULT '',
      utm_medium TEXT NOT NULL DEFAULT '',
      utm_campaign TEXT NOT NULL DEFAULT '',
      utm_content TEXT NOT NULL DEFAULT '',
      fbclid TEXT NOT NULL DEFAULT '',
      fbp TEXT NOT NULL DEFAULT '',
      fbc TEXT NOT NULL DEFAULT '',
      page_url TEXT NOT NULL DEFAULT '',
      capi_sent INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS abandoned_carts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id TEXT NOT NULL UNIQUE,
      customer_name TEXT NOT NULL DEFAULT '',
      customer_email TEXT NOT NULL DEFAULT '',
      customer_phone TEXT NOT NULL DEFAULT '',
      items_json TEXT NOT NULL DEFAULT '[]',
      subtotal_cents INTEGER NOT NULL DEFAULT 0,
      utm_source TEXT NOT NULL DEFAULT '',
      utm_campaign TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'OPEN',
      recovery_sent_at TEXT,
      recovered_order_ref TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS product_reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL,
      order_ref TEXT NOT NULL DEFAULT '',
      customer_name TEXT NOT NULL,
      rating INTEGER NOT NULL DEFAULT 5,
      title TEXT NOT NULL DEFAULT '',
      body TEXT NOT NULL,
      verified_purchase INTEGER NOT NULL DEFAULT 0,
      approved INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS voc_insights (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      source_type TEXT NOT NULL DEFAULT 'DM_OBJECTION',
      theme TEXT NOT NULL,
      customer_quote TEXT NOT NULL DEFAULT '',
      frequency_count INTEGER NOT NULL DEFAULT 1,
      recommended_hook TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS email_verifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL,
      purpose TEXT NOT NULL,
      code_hash TEXT NOT NULL,
      attempts INTEGER NOT NULL DEFAULT 0,
      verified INTEGER NOT NULL DEFAULT 0,
      verification_token TEXT,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_store_events_name ON store_events(event_name, id DESC);
    CREATE INDEX IF NOT EXISTS idx_abandoned_carts_status ON abandoned_carts(status, updated_at DESC);
    CREATE INDEX IF NOT EXISTS idx_product_reviews_prod ON product_reviews(product_id, id DESC);
    CREATE INDEX IF NOT EXISTS idx_email_verifications_lookup ON email_verifications(email, purpose, id DESC);
  `);

  // Safe migrations for pre-existing DB files
  ensureColumn(db, "brand_settings", "operation_mode", "TEXT NOT NULL DEFAULT 'APPROVAL'");
  ensureColumn(db, "brand_settings", "require_ad_approval", "INTEGER NOT NULL DEFAULT 1");
  ensureColumn(db, "brand_settings", "supabase_url", "TEXT NOT NULL DEFAULT 'https://slxmckkfvndhlqxaheko.supabase.co'");
  ensureColumn(db, "brand_settings", "supabase_anon_key", "TEXT");
  ensureColumn(db, "brand_settings", "supabase_service_role_key", "TEXT");
  ensureColumn(db, "brand_settings", "tship_api_key", "TEXT");
  ensureColumn(db, "brand_settings", "tship_mode", "TEXT NOT NULL DEFAULT 'SANDBOX'");
  ensureColumn(db, "brand_settings", "tship_pickup_address_id", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "brand_settings", "tship_packaging_id", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "brand_settings", "store_pickup_name", "TEXT NOT NULL DEFAULT 'Julz Kiddies Dispatch'");
  ensureColumn(db, "brand_settings", "store_pickup_email", "TEXT NOT NULL DEFAULT 'orders@julzkiddies.com'");
  ensureColumn(db, "brand_settings", "store_pickup_phone", "TEXT NOT NULL DEFAULT '+2348125135262'");
  ensureColumn(db, "brand_settings", "store_pickup_line1", "TEXT NOT NULL DEFAULT 'Ogunlana Bus Stop, off Akowonjo Road, Egbeda'");
  ensureColumn(db, "brand_settings", "store_pickup_city", "TEXT NOT NULL DEFAULT 'Alimosho'");
  ensureColumn(db, "brand_settings", "store_pickup_state", "TEXT NOT NULL DEFAULT 'Lagos'");
  ensureColumn(db, "brand_settings", "store_pickup_country", "TEXT NOT NULL DEFAULT 'NG'");
  ensureColumn(db, "brand_settings", "store_pickup_zip", "TEXT NOT NULL DEFAULT '110110'");
  ensureColumn(db, "brand_settings", "support_email", "TEXT NOT NULL DEFAULT 'orders@julzkiddies.com'");
  ensureColumn(db, "brand_settings", "store_address", "TEXT NOT NULL DEFAULT 'Ogunlana Bus Stop, off Akowonjo Road, Egbeda, Lagos'");
  ensureColumn(db, "brand_settings", "store_hours", "TEXT NOT NULL DEFAULT 'Mon–Sat · 9:00 AM – 6:00 PM'");
  ensureColumn(db, "brand_settings", "instagram_url", "TEXT NOT NULL DEFAULT 'https://www.instagram.com/julz_kiddies/'");
  ensureColumn(db, "brand_settings", "facebook_url", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "brand_settings", "tiktok_url", "TEXT NOT NULL DEFAULT 'https://www.tiktok.com/@julzkiddies'");
  ensureColumn(db, "brand_settings", "paystack_secret_key", "TEXT");
  ensureColumn(db, "brand_settings", "paystack_public_key", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "brand_settings", "brand_logo_path", "TEXT");
  ensureColumn(db, "brand_settings", "brand_primary_color", "TEXT NOT NULL DEFAULT '#10b981'");
  ensureColumn(db, "brand_settings", "closer_enabled", "INTEGER NOT NULL DEFAULT 1");
  ensureColumn(db, "brand_settings", "closer_payment_instructions", "TEXT NOT NULL DEFAULT 'Bank Transfer / Payment Link: [Add your account details or Paystack/Stripe link in Deals → Closer Setup]'");
  ensureColumn(db, "brand_settings", "meta_webhook_verify_token", "TEXT NOT NULL DEFAULT 'starex_verify_token'");
  ensureColumn(db, "brand_settings", "meta_whatsapp_phone_number_id", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "brand_settings", "meta_pixel_id", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "brand_settings", "organic_autopilot_enabled", "INTEGER NOT NULL DEFAULT 0");
  ensureColumn(db, "brand_settings", "organic_posts_per_day", "INTEGER NOT NULL DEFAULT 1");
  ensureColumn(db, "brand_settings", "organic_post_hour_utc", "INTEGER NOT NULL DEFAULT 15");
  ensureColumn(db, "brand_settings", "public_base_url", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "brand_settings", "last_webhook_received_at", "TEXT");
  ensureColumn(db, "brand_settings", "anthropic_api_key", "TEXT");
  ensureColumn(db, "brand_settings", "anthropic_model", "TEXT NOT NULL DEFAULT 'claude-opus-4-6'");
  ensureColumn(db, "brand_settings", "openai_api_key", "TEXT");
  ensureColumn(db, "brand_settings", "openai_model", "TEXT NOT NULL DEFAULT 'gpt-4.1'");
  ensureColumn(db, "brand_settings", "higgsfield_api_key", "TEXT");
  ensureColumn(db, "brand_settings", "higgsfield_base_url", "TEXT NOT NULL DEFAULT 'https://platform.higgsfield.ai'");
  ensureColumn(db, "brand_settings", "higgsfield_image_model", "TEXT NOT NULL DEFAULT 'higgsfield-ai/soul/v2/standard'");
  ensureColumn(db, "brand_settings", "higgsfield_video_model", "TEXT NOT NULL DEFAULT 'meta/muse-video-2.0/reference-to-video'");
  ensureColumn(db, "brand_settings", "meta_ai_api_key", "TEXT");
  ensureColumn(db, "brand_settings", "meta_ai_base_url", "TEXT NOT NULL DEFAULT 'https://api.meta.ai/v1'");
  ensureColumn(db, "brand_settings", "meta_image_model", "TEXT NOT NULL DEFAULT 'muse-image-2.0'");
  ensureColumn(db, "brand_settings", "meta_video_model", "TEXT NOT NULL DEFAULT 'muse-video-2.0'");
  ensureColumn(db, "brand_settings", "default_image_engine", "TEXT NOT NULL DEFAULT 'META_MUSE'");
  ensureColumn(db, "brand_settings", "default_video_engine", "TEXT NOT NULL DEFAULT 'META_MUSE'");
  ensureColumn(db, "brand_settings", "agent_routing_json", "TEXT NOT NULL DEFAULT '{}'");

  ensureColumn(db, "creatives", "dossier_id", "INTEGER");
  ensureColumn(db, "creatives", "intelligence_summary", "TEXT");
  ensureColumn(db, "creatives", "ugc_type", "TEXT");
  ensureColumn(db, "creatives", "reference_sample_id", "INTEGER");
  ensureColumn(db, "creatives", "critic_score", "INTEGER");
  ensureColumn(db, "creatives", "critic_notes", "TEXT");
  ensureColumn(db, "creatives", "media_engine", "TEXT");

  ensureColumn(db, "agent_traces", "delegated_by", "TEXT");
  ensureColumn(db, "agent_traces", "llm_provider", "TEXT");
  ensureColumn(db, "agent_traces", "llm_model", "TEXT");

  ensureColumn(
    db,
    "products",
    "sizes_json",
    "TEXT NOT NULL DEFAULT '[\"2-3Y\",\"3-4Y\",\"5-6Y\",\"7-8Y\"]'"
  );
  ensureColumn(db, "products", "in_stock", "INTEGER NOT NULL DEFAULT 1");
  ensureColumn(db, "products", "gender", "TEXT NOT NULL DEFAULT 'UNISEX'");
  ensureColumn(db, "products", "age_group", "TEXT NOT NULL DEFAULT 'KIDS'");
  ensureColumn(db, "products", "season_tags_json", "TEXT NOT NULL DEFAULT '[\"EVERYDAY\"]'");
  ensureColumn(db, "products", "is_new_arrival", "INTEGER NOT NULL DEFAULT 1");
  ensureColumn(db, "products", "is_featured", "INTEGER NOT NULL DEFAULT 0");
  ensureColumn(db, "products", "weight_kg", "REAL NOT NULL DEFAULT 0.5");
  ensureColumn(db, "products", "care_notes", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "products", "cost_cents", "INTEGER NOT NULL DEFAULT 0");
  ensureColumn(db, "users", "email_verified", "INTEGER NOT NULL DEFAULT 1");

  ensureColumn(db, "ad_insights", "frequency", "REAL NOT NULL DEFAULT 0");
  ensureColumn(db, "ad_insights", "outbound_clicks", "INTEGER NOT NULL DEFAULT 0");
  ensureColumn(db, "ad_insights", "outbound_ctr", "REAL NOT NULL DEFAULT 0");
  ensureColumn(db, "ad_insights", "video_3s_views", "INTEGER NOT NULL DEFAULT 0");
  ensureColumn(db, "ad_insights", "video_thruplays", "INTEGER NOT NULL DEFAULT 0");
  ensureColumn(db, "ad_insights", "hook_rate_pct", "REAL NOT NULL DEFAULT 0");
  ensureColumn(db, "ad_insights", "hold_rate_pct", "REAL NOT NULL DEFAULT 0");

  ensureColumn(db, "creatives", "kid_model_id", "INTEGER");
  ensureColumn(db, "creatives", "external_job_id", "TEXT");
  ensureColumn(db, "creatives", "external_status_url", "TEXT");
  ensureColumn(db, "creatives", "external_provider", "TEXT");
  ensureColumn(db, "creatives", "pending_launch_json", "TEXT");

  ensureColumn(db, "reference_samples", "media_kind", "TEXT NOT NULL DEFAULT 'IMAGE'");
  ensureColumn(db, "reference_samples", "video_path", "TEXT");
  ensureColumn(db, "reference_samples", "motion_dna", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "reference_samples", "hook_formula", "TEXT NOT NULL DEFAULT ''");

  ensureColumn(db, "organic_posts", "publish_to_facebook", "INTEGER NOT NULL DEFAULT 1");
  ensureColumn(db, "organic_posts", "fb_post_id", "TEXT");

  ensureColumn(db, "store_orders", "customer_email", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "store_orders", "delivery_city", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "store_orders", "delivery_state", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "store_orders", "delivery_country", "TEXT NOT NULL DEFAULT 'NG'");
  ensureColumn(db, "store_orders", "order_source", "TEXT NOT NULL DEFAULT 'WEBSITE'");
  ensureColumn(db, "store_orders", "shipping_fee_cents", "INTEGER NOT NULL DEFAULT 0");
  ensureColumn(db, "store_orders", "carrier_name", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "store_orders", "tship_rate_id", "TEXT");
  ensureColumn(db, "store_orders", "tship_parcel_id", "TEXT");
  ensureColumn(db, "store_orders", "tship_delivery_address_id", "TEXT");
  ensureColumn(db, "store_orders", "tship_shipment_id", "TEXT");
  ensureColumn(db, "store_orders", "tracking_number", "TEXT");
  ensureColumn(db, "store_orders", "shipping_status", "TEXT NOT NULL DEFAULT 'NOT_BOOKED'");
  ensureColumn(db, "store_orders", "customer_user_id", "TEXT");
  ensureColumn(db, "store_orders", "paystack_reference", "TEXT");
  ensureColumn(db, "store_orders", "paid_at", "TEXT");
  ensureColumn(db, "store_orders", "utm_source", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "store_orders", "utm_medium", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "store_orders", "utm_campaign", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "store_orders", "utm_content", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "store_orders", "fbclid", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "store_orders", "fbp", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "store_orders", "fbc", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "store_orders", "event_id", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "store_orders", "survey_source", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "store_orders", "survey_note", "TEXT NOT NULL DEFAULT ''");
  ensureColumn(db, "store_orders", "payment_fee_cents", "INTEGER NOT NULL DEFAULT 0");
  ensureColumn(db, "store_orders", "cogs_cents", "INTEGER NOT NULL DEFAULT 0");

  const existing = db
    .prepare("SELECT id FROM brand_settings WHERE id = 1")
    .get() as { id: number } | undefined;

  if (!existing) {
    db.prepare("INSERT INTO brand_settings (id) VALUES (1)").run();
  }

  // Optional env-bootstrapped owner admin (ideal for Vercel serverless deployments)
  const bootAdminEmail = process.env.ADMIN_BOOTSTRAP_EMAIL?.trim().toLowerCase();
  const bootAdminPass = process.env.ADMIN_BOOTSTRAP_PASSWORD?.trim();
  if (bootAdminEmail && bootAdminPass && bootAdminPass.length >= 6) {
    const adminCnt = db
      .prepare("SELECT COUNT(*) AS cnt FROM users WHERE role = 'admin'")
      .get() as { cnt: number };
    if (Number(adminCnt.cnt || 0) === 0) {
      const salt = crypto.randomBytes(16).toString("hex");
      const hash = `${salt}:${crypto.scryptSync(bootAdminPass, salt, 64).toString("hex")}`;
      db.prepare(
        `INSERT OR IGNORE INTO users (email, password_hash, full_name, role, email_verified)
         VALUES (?, ?, ?, 'admin', 1)`
      ).run(
        bootAdminEmail,
        hash,
        process.env.ADMIN_BOOTSTRAP_NAME?.trim() || "Julz Kiddies Owner"
      );
    }
  }

  // Seed default example competitors only on fresh DB
  const compCount = db
    .prepare("SELECT COUNT(*) AS cnt FROM competitor_brands")
    .get() as { cnt: number };
  if (compCount.cnt === 0) {
    const insertComp = db.prepare(
      "INSERT INTO competitor_brands (name, ig_handle, notes) VALUES (?, ?, ?)"
    );
    insertComp.run(
      "Ruff 'n' Tumble",
      "@ruffntumblekids",
      "Leading Nigerian kids fashion brand — festive family sets, school wear, bright Lagos parent Reels"
    );
    insertComp.run(
      "Next Kids Nigeria",
      "@nextofficial",
      "Clean multi-pack baby & kids essentials, crisp fit-check sizing guides, high-trust everyday wear"
    );
    insertComp.run(
      "Lagos Baby & Kiddies Boutiques",
      "@lagoskidswear",
      "Handheld shop rack reveals, WhatsApp/IG DM order hooks, fast Lagos same-day delivery proof"
    );
  }

  // Seed starter Pinterest/UGC aesthetic reference templates on fresh DB
  const refCount = db
    .prepare("SELECT COUNT(*) AS cnt FROM reference_samples")
    .get() as { cnt: number };
  if (refCount.cnt === 0) {
    const insertRef = db.prepare(
      `
      INSERT INTO reference_samples (
        title, source_type, source_url, image_path, ugc_type,
        aesthetic_dna, lighting_notes, framing_notes
      )
      VALUES (?, 'AGENT_DISCOVERED', ?, NULL, ?, ?, ?, ?)
    `
    );
    insertRef.run(
      "Pinterest: Bedroom Mirror Fit Check",
      "https://www.pinterest.com/search/pins/?q=streetwear+mirror+fit+check+ugc",
      "MIRROR_TRY_ON",
      "Raw iPhone mirror selfie in a lived-in minimalist bedroom. Relaxed shoulder posture, neutral rug/concrete floor, coffee cup or tote bag prop.",
      "Soft indirect morning window light from the side, slight natural warmth, zero studio ring-light glare.",
      "Vertical 9:16 or 4:5 mirror reflection, phone held slightly below chin level, full upper-to-mid-thigh garment silhouette visible."
    );
    insertRef.run(
      "Pinterest: Golden-Hour Street Walk",
      "https://www.pinterest.com/search/pins/?q=streetwear+candid+street+walk+outfit",
      "STREET_CANDID",
      "Effortless off-duty crosswalk or sidewalk stride shot by a friend on handheld smartphone. Subtle motion blur in background, sharp garment drape.",
      "Warm late-afternoon golden-hour backlight with soft lens flare and crisp edge highlights on fabric texture.",
      "Mid-full body vertical shot slightly off-center, leading lines down urban street, slight upward camera tilt."
    );
    insertRef.run(
      "Pinterest: Macro 480gsm Fabric Proof",
      "https://www.pinterest.com/search/pins/?q=heavyweight+hoodie+fabric+texture+closeup",
      "MACRO_FABRIC",
      "Tactile close-up showing stitching density, ribbed cuffs, seam weight, and collar structure to eliminate cheap-quality hesitation.",
      "Direct soft outdoor daylight revealing authentic yarn weave and matte finish without over-saturation.",
      "Tight 4:5 macro crop with hand lightly pinching or brushing the fabric to convey thickness and drape."
    );
  }

  // Seed default brand-awareness content pillars on fresh DB
  const pillarCount = db
    .prepare("SELECT COUNT(*) AS cnt FROM content_pillars")
    .get() as { cnt: number };
  if (pillarCount.cnt === 0) {
    const insertPillar = db.prepare(
      "INSERT INTO content_pillars (name, goal, description, target_share_pct, active) VALUES (?, ?, ?, ?, 1)"
    );
    insertPillar.run(
      "Brand Story & Studio BTS",
      "BRAND_AWARENESS",
      "Behind-the-scenes fabric sourcing, packing orders, design notes, and why the brand exists.",
      25
    );
    insertPillar.run(
      "Styling & Fit Education",
      "EDUCATION",
      "How to style pieces 3 ways, fabric weight guides, and sizing tips people save & share.",
      25
    );
    insertPillar.run(
      "Street Culture & Lifestyle",
      "LIFESTYLE",
      "Effortless daily outfits, coffee runs, weekend fits, and relatable moodboard visuals.",
      20
    );
    insertPillar.run(
      "Community & Fit Checks",
      "SOCIAL_PROOF",
      "Real mirror try-ons, customer reactions, and unfiltered everyday wear proof.",
      15
    );
    insertPillar.run(
      "Soft Product Spotlights",
      "SOFT_PROMO",
      "Clean hero showcase with subtle DM/link prompt — awareness first, never pushy.",
      15
    );
  }
}

export function getDb(): DatabaseSync {
  if (!globalThis.__starexDb) {
    // Pure in-memory working cache — permanent storage lives 100% in Supabase Postgres (zero SQLite disk files)
    const db = new DatabaseSync(":memory:");
    initSchema(db);
    globalThis.__starexDb = db;
  }
  return globalThis.__starexDb;
}

export function getRawSettings(): BrandSettingsRow {
  const db = getDb();
  return db
    .prepare("SELECT * FROM brand_settings WHERE id = 1")
    .get() as unknown as BrandSettingsRow;
}

function maskSecret(val: string | null): string | null {
  if (!val || val.trim().length === 0) return null;
  const trimmed = val.trim();
  if (trimmed.length <= 6) return "••••••";
  return `••••${trimmed.slice(-4)}`;
}

export function resolveCredentials(settings?: BrandSettingsRow): ResolvedCredentials {
  const s = settings ?? getRawSettings();

  const pickKey = (dbVal: string | null | undefined, envName: string) => {
    const d = dbVal?.trim() || "";
    const e = process.env[envName]?.trim() || "";
    return {
      val: d || e || null,
      source: (d ? "DB" : e ? "ENV" : "NONE") as "DB" | "ENV" | "NONE",
    };
  };

  const gem = pickKey(s.gemini_api_key, "GEMINI_API_KEY");
  const ant = pickKey(s.anthropic_api_key, "ANTHROPIC_API_KEY");
  const oai = pickKey(s.openai_api_key, "OPENAI_API_KEY");
  const hgf = pickKey(s.higgsfield_api_key, "HIGGSFIELD_API_KEY");
  const mai = pickKey(s.meta_ai_api_key, "META_AI_API_KEY");
  const met = pickKey(s.meta_access_token, "META_ACCESS_TOKEN");

  return {
    geminiApiKey: gem.val,
    geminiKeySource: gem.source,
    geminiImageModel:
      s.gemini_image_model?.trim() ||
      process.env.GEMINI_IMAGE_MODEL?.trim() ||
      "gemini-nano-banana-3",
    geminiVideoModel:
      s.gemini_video_model?.trim() ||
      process.env.GEMINI_VIDEO_MODEL?.trim() ||
      "veo-3.1-generate-preview",
    geminiStrategistModel:
      s.gemini_strategist_model?.trim() ||
      process.env.GEMINI_STRATEGIST_MODEL?.trim() ||
      "gemini-3.1-pro-preview",
    anthropicApiKey: ant.val,
    anthropicKeySource: ant.source,
    anthropicModel:
      s.anthropic_model?.trim() ||
      process.env.ANTHROPIC_MODEL?.trim() ||
      "claude-opus-4-6",
    openaiApiKey: oai.val,
    openaiKeySource: oai.source,
    openaiModel:
      s.openai_model?.trim() ||
      process.env.OPENAI_MODEL?.trim() ||
      "gpt-4.1",
    higgsfieldApiKey: hgf.val,
    higgsfieldKeySource: hgf.source,
    higgsfieldBaseUrl: (
      s.higgsfield_base_url?.trim() ||
      process.env.HIGGSFIELD_BASE_URL?.trim() ||
      "https://platform.higgsfield.ai"
    )
      .replace(/^https?:\/\/api\.higgsfield\.ai/i, "https://platform.higgsfield.ai")
      .replace(/\/+$/, ""),
    higgsfieldImageModel:
      s.higgsfield_image_model?.trim() ||
      process.env.HIGGSFIELD_IMAGE_MODEL?.trim() ||
      "higgsfield-ai/soul/v2/standard",
    higgsfieldVideoModel:
      s.higgsfield_video_model?.trim() ||
      process.env.HIGGSFIELD_VIDEO_MODEL?.trim() ||
      "meta/muse-video-2.0/reference-to-video",
    metaAiApiKey: mai.val,
    metaAiKeySource: mai.source,
    metaAiBaseUrl: (
      s.meta_ai_base_url?.trim() ||
      process.env.META_AI_BASE_URL?.trim() ||
      "https://api.meta.ai/v1"
    ).replace(/\/+$/, ""),
    metaImageModel:
      s.meta_image_model?.trim() ||
      process.env.META_IMAGE_MODEL?.trim() ||
      "muse-image-2.0",
    metaVideoModel:
      s.meta_video_model?.trim() ||
      process.env.META_VIDEO_MODEL?.trim() ||
      "muse-video-2.0",
    defaultImageEngine: s.default_image_engine || "META_MUSE",
    defaultVideoEngine: s.default_video_engine || "META_MUSE",
    metaAccessToken: met.val,
    metaTokenSource: met.source,
    metaAdAccountId:
      s.meta_ad_account_id?.trim() ||
      process.env.META_AD_ACCOUNT_ID?.trim() ||
      null,
    metaPageId:
      s.meta_page_id?.trim() || process.env.META_PAGE_ID?.trim() || null,
    metaInstagramUserId:
      s.meta_instagram_user_id?.trim() ||
      process.env.META_INSTAGRAM_USER_ID?.trim() ||
      null,
    metaApiVersion:
      s.meta_api_version?.trim() ||
      process.env.META_API_VERSION?.trim() ||
      "v22.0",
  };
}

export function getAgentRouting(settings?: BrandSettingsRow): AgentRoutingConfig {
  const s = settings ?? getRawSettings();
  const parsed = safeJsonParse<Partial<AgentRoutingConfig>>(
    s.agent_routing_json,
    {}
  );
  return { ...DEFAULT_AGENT_ROUTING, ...parsed };
}

export function sanitizeSettingsForClient(
  settings?: BrandSettingsRow
): SanitizedBrandSettings {
  const s = settings ?? getRawSettings();
  const creds = resolveCredentials(s);
  const DEFAULT_SB_PUBLISHABLE = "sb_publishable_uCi6jWmZTvbtdoc9HSeZNw_cGAQCCPL";
  const resolvedAnon =
    s.supabase_anon_key?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
    DEFAULT_SB_PUBLISHABLE;
  return {
    brand_name: s.brand_name,
    brand_voice: s.brand_voice,
    brand_description: s.brand_description,
    brand_logo_path: s.brand_logo_path ?? null,
    brand_primary_color: s.brand_primary_color || "#10b981",
    whatsapp_number: s.whatsapp_number ?? "",
    welcome_message: s.welcome_message,
    execution_mode: s.execution_mode,
    operation_mode: (s.operation_mode as OperationMode) || "APPROVAL",
    require_ad_approval: (s.require_ad_approval ?? 1) === 1,
    autopilot_enabled: s.autopilot_enabled === 1,
    kill_switch_active: s.kill_switch_active === 1,
    autopilot_interval_minutes: s.autopilot_interval_minutes,
    currency: s.currency,
    max_daily_budget_cents: s.max_daily_budget_cents,
    max_adset_daily_budget_cents: s.max_adset_daily_budget_cents,
    initial_test_budget_cents: s.initial_test_budget_cents,
    max_scale_step_pct: s.max_scale_step_pct,
    min_spend_before_decision_cents: s.min_spend_before_decision_cents,
    target_cpa_cents: s.target_cpa_cents,
    max_cpa_cents: s.max_cpa_cents,
    min_ctr_pct: s.min_ctr_pct,
    max_active_ads: s.max_active_ads,
    default_destination: s.default_destination,
    target_countries: safeJsonParse<string[]>(s.target_countries_json, ["NG"]),
    age_min: s.age_min,
    age_max: s.age_max,
    genders: safeJsonParse<number[]>(s.genders_json, [1, 2]),
    gemini_image_model: creds.geminiImageModel,
    gemini_video_model: creds.geminiVideoModel,
    gemini_strategist_model: creds.geminiStrategistModel,
    has_gemini_key: Boolean(creds.geminiApiKey),
    gemini_key_masked: maskSecret(creds.geminiApiKey),
    gemini_key_source: creds.geminiKeySource,
    anthropic_model: creds.anthropicModel,
    has_anthropic_key: Boolean(creds.anthropicApiKey),
    anthropic_key_masked: maskSecret(creds.anthropicApiKey),
    anthropic_key_source: creds.anthropicKeySource,
    openai_model: creds.openaiModel,
    has_openai_key: Boolean(creds.openaiApiKey),
    openai_key_masked: maskSecret(creds.openaiApiKey),
    openai_key_source: creds.openaiKeySource,
    higgsfield_base_url: creds.higgsfieldBaseUrl,
    higgsfield_image_model: creds.higgsfieldImageModel,
    higgsfield_video_model: creds.higgsfieldVideoModel,
    has_higgsfield_key: Boolean(creds.higgsfieldApiKey),
    higgsfield_key_masked: maskSecret(creds.higgsfieldApiKey),
    higgsfield_key_source: creds.higgsfieldKeySource,
    meta_ai_base_url: creds.metaAiBaseUrl,
    meta_image_model: creds.metaImageModel,
    meta_video_model: creds.metaVideoModel,
    has_meta_ai_key: Boolean(creds.metaAiApiKey),
    meta_ai_key_masked: maskSecret(creds.metaAiApiKey),
    meta_ai_key_source: creds.metaAiKeySource,
    default_image_engine: creds.defaultImageEngine,
    default_video_engine: creds.defaultVideoEngine,
    agent_routing: getAgentRouting(s),
    meta_ad_account_id: creds.metaAdAccountId ?? "",
    meta_page_id: creds.metaPageId ?? "",
    meta_instagram_user_id: creds.metaInstagramUserId ?? "",
    meta_api_version: creds.metaApiVersion,
    has_meta_token: Boolean(creds.metaAccessToken),
    meta_token_masked: maskSecret(creds.metaAccessToken),
    meta_token_source: creds.metaTokenSource,
    closer_enabled: s.closer_enabled === 1,
    closer_payment_instructions: s.closer_payment_instructions || "",
    meta_webhook_verify_token: s.meta_webhook_verify_token || "starex_verify_token",
    meta_whatsapp_phone_number_id: s.meta_whatsapp_phone_number_id || "",
    meta_pixel_id: s.meta_pixel_id || "",
    organic_autopilot_enabled: s.organic_autopilot_enabled === 1,
    organic_posts_per_day: s.organic_posts_per_day || 1,
    organic_post_hour_utc: s.organic_post_hour_utc ?? 15,
    public_base_url: s.public_base_url || "",
    last_webhook_received_at: s.last_webhook_received_at ?? null,
    supabase_url:
      s.supabase_url?.trim() ||
      process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ||
      "https://slxmckkfvndhlqxaheko.supabase.co",
    has_supabase_anon_key: Boolean(resolvedAnon),
    supabase_anon_key_masked: maskSecret(resolvedAnon),
    has_supabase_service_key: Boolean(
      s.supabase_service_role_key?.trim() || process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
    ),
    supabase_service_key_masked: maskSecret(
      s.supabase_service_role_key?.trim() || process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || null
    ),
    has_tship_key: Boolean(
      s.tship_api_key?.trim() || process.env.TSHIP_API_KEY?.trim()
    ),
    tship_key_masked: maskSecret(
      s.tship_api_key?.trim() || process.env.TSHIP_API_KEY?.trim() || null
    ),
    tship_mode: (s.tship_mode === "LIVE" ? "LIVE" : "SANDBOX") as "SANDBOX" | "LIVE",
    tship_pickup_address_id: s.tship_pickup_address_id || "",
    tship_packaging_id: s.tship_packaging_id || "",
    store_pickup_name: s.store_pickup_name || "Julz Kiddies Dispatch",
    store_pickup_email: s.store_pickup_email || "orders@julzkiddies.com",
    store_pickup_phone: s.store_pickup_phone || "",
    store_pickup_line1: s.store_pickup_line1 || "",
    store_pickup_city: s.store_pickup_city || "Ikeja",
    store_pickup_state: s.store_pickup_state || "Lagos",
    store_pickup_country: s.store_pickup_country || "NG",
    store_pickup_zip: s.store_pickup_zip || "100001",
    support_email: s.support_email || "orders@julzkiddies.com",
    store_address: s.store_address || "",
    store_hours: s.store_hours || "Mon–Sat · 9:00 AM – 6:00 PM",
    instagram_url: s.instagram_url || "",
    facebook_url: s.facebook_url || "",
    tiktok_url: s.tiktok_url || "",
    has_paystack_key: Boolean(
      s.paystack_secret_key?.trim() || process.env.PAYSTACK_SECRET_KEY?.trim()
    ),
    paystack_key_masked: maskSecret(
      s.paystack_secret_key?.trim() || process.env.PAYSTACK_SECRET_KEY?.trim() || null
    ),
    paystack_public_key:
      s.paystack_public_key?.trim() || process.env.PAYSTACK_PUBLIC_KEY?.trim() || "",
    updated_at: s.updated_at,
  };
}

function hydrateProductRow(row: Record<string, unknown>): Product {
  const sizesRaw = safeJsonParse<string[]>(row.sizes_json as string | null, [
    "2-3Y",
    "3-4Y",
    "5-6Y",
    "7-8Y",
  ]);
  const seasonsRaw = safeJsonParse<SeasonTag[]>(row.season_tags_json as string | null, [
    "EVERYDAY",
  ]);
  return {
    id: Number(row.id),
    name: String(row.name),
    category: String(row.category || "Clothes"),
    price_display: String(row.price_display || "₦25,000"),
    cost_cents: Number(row.cost_cents || 0),
    description: String(row.description || ""),
    selling_points: String(row.selling_points || ""),
    image_path: String(row.image_path),
    status: row.status as Product["status"],
    sizes: Array.isArray(sizesRaw) && sizesRaw.length > 0 ? sizesRaw : ["2-3Y", "3-4Y", "5-6Y", "7-8Y"],
    in_stock: Number(row.in_stock ?? 1) === 1,
    gender: (row.gender as ProductGender) || "UNISEX",
    age_group: (row.age_group as ProductAgeGroup) || "KIDS",
    season_tags: Array.isArray(seasonsRaw) && seasonsRaw.length > 0 ? seasonsRaw : ["EVERYDAY"],
    is_new_arrival: Number(row.is_new_arrival ?? 1) === 1,
    is_featured: Number(row.is_featured ?? 0) === 1,
    weight_kg: Number(row.weight_kg ?? 0.5) > 0 ? Number(row.weight_kg) : 0.5,
    care_notes: String(row.care_notes || ""),
    created_at: String(row.created_at),
    creative_count: row.creative_count !== undefined ? Number(row.creative_count) : undefined,
    active_ad_count: row.active_ad_count !== undefined ? Number(row.active_ad_count) : undefined,
  };
}

export function listProducts(): Product[] {
  const db = getDb();
  const rows = db
    .prepare(
      `
      SELECT
        p.*,
        (SELECT COUNT(*) FROM creatives c WHERE c.product_id = p.id) AS creative_count,
        (SELECT COUNT(*) FROM ads a WHERE a.product_id = p.id AND a.status = 'ACTIVE') AS active_ad_count
      FROM products p
      ORDER BY p.id DESC
    `
    )
    .all() as unknown as Array<Record<string, unknown>>;
  return rows.map(hydrateProductRow);
}

export function getProductById(id: number): Product | null {
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM products WHERE id = ?")
    .get(id) as unknown as Record<string, unknown> | undefined;
  return row ? hydrateProductRow(row) : null;
}

export function listCreatives(): Creative[] {
  const db = getDb();
  return db
    .prepare(
      `
      SELECT
        c.*,
        p.name AS product_name,
        p.image_path AS product_image_path,
        p.price_display AS product_price_display,
        r.title AS reference_sample_title,
        (SELECT a.id FROM ads a WHERE a.creative_id = c.id ORDER BY a.id DESC LIMIT 1) AS ad_id,
        (SELECT a.status FROM ads a WHERE a.creative_id = c.id ORDER BY a.id DESC LIMIT 1) AS ad_status
      FROM creatives c
      JOIN products p ON p.id = c.product_id
      LEFT JOIN reference_samples r ON r.id = c.reference_sample_id
      ORDER BY c.id DESC
    `
    )
    .all() as unknown as Creative[];
}

export function getCreativeById(id: number): Creative | null {
  const db = getDb();
  const row = db
    .prepare(
      `
      SELECT
        c.*,
        p.name AS product_name,
        p.image_path AS product_image_path,
        p.price_display AS product_price_display,
        r.title AS reference_sample_title,
        (SELECT a.id FROM ads a WHERE a.creative_id = c.id ORDER BY a.id DESC LIMIT 1) AS ad_id,
        (SELECT a.status FROM ads a WHERE a.creative_id = c.id ORDER BY a.id DESC LIMIT 1) AS ad_status
      FROM creatives c
      JOIN products p ON p.id = c.product_id
      LEFT JOIN reference_samples r ON r.id = c.reference_sample_id
      WHERE c.id = ?
    `
    )
    .get(id) as unknown as Creative | undefined;
  return row ?? null;
}

export function getLatestInsightForAd(adId: number): AdInsight | null {
  const db = getDb();
  const row = db
    .prepare(
      "SELECT * FROM ad_insights WHERE ad_id = ? ORDER BY id DESC LIMIT 1"
    )
    .get(adId) as unknown as AdInsight | undefined;
  return row ?? null;
}

export function listInsightsForAd(adId: number, limit = 10): AdInsight[] {
  const db = getDb();
  return db
    .prepare(
      "SELECT * FROM ad_insights WHERE ad_id = ? ORDER BY id DESC LIMIT ?"
    )
    .all(adId, limit) as unknown as AdInsight[];
}

export function listAdsWithDetails(): AdWithDetails[] {
  const db = getDb();
  const rows = db
    .prepare(
      `
      SELECT
        a.*,
        p.name AS product_name,
        p.price_display AS product_price_display,
        p.image_path AS product_image_path,
        c.angle AS creative_angle,
        c.hook AS creative_hook,
        c.headline AS creative_headline,
        c.image_path AS creative_image_path,
        c.video_path AS creative_video_path,
        c.generation_source AS creative_generation_source,
        c.hypothesis AS creative_hypothesis,
        COALESCE((SELECT SUM(so.amount_cents) FROM sales_orders so WHERE so.ad_id = a.id), 0) AS revenue_cents,
        COALESCE((SELECT COUNT(*) FROM sales_orders so WHERE so.ad_id = a.id), 0) AS orders_count
      FROM ads a
      JOIN products p ON p.id = a.product_id
      JOIN creatives c ON c.id = a.creative_id
      ORDER BY
        CASE a.status WHEN 'ACTIVE' THEN 0 WHEN 'PAUSED' THEN 1 WHEN 'KILLED' THEN 2 ELSE 3 END,
        a.id DESC
    `
    )
    .all() as unknown as Array<
    Omit<AdWithDetails, "latest_insight" | "roas">
  >;

  return rows.map((row) => {
    const insight = getLatestInsightForAd(row.id);
    const spendCents = insight?.spend_cents ?? 0;
    const roas =
      spendCents > 0 && row.revenue_cents > 0
        ? Number((row.revenue_cents / spendCents).toFixed(2))
        : null;
    return {
      ...row,
      latest_insight: insight,
      roas,
    };
  });
}

export function getAdById(id: number): AdRecord | null {
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM ads WHERE id = ?")
    .get(id) as unknown as AdRecord | undefined;
  return row ?? null;
}

export function findActiveCampaign(
  destination: DestinationType,
  mode: ExecutionMode
): Campaign | null {
  const db = getDb();
  const row = db
    .prepare(
      "SELECT * FROM campaigns WHERE destination = ? AND mode = ? AND status = 'ACTIVE' ORDER BY id DESC LIMIT 1"
    )
    .get(destination, mode) as unknown as Campaign | undefined;
  return row ?? null;
}

export function logAutopilotAction(params: {
  runId: number | null;
  actionType: AutopilotActionType;
  adId?: number | null;
  creativeId?: number | null;
  reasoning: string;
  payload?: unknown;
}): AutopilotAction {
  const db = getDb();
  const payloadJson =
    params.payload !== undefined ? JSON.stringify(params.payload) : null;
  const info = db
    .prepare(
      `
      INSERT INTO autopilot_actions (run_id, action_type, ad_id, creative_id, reasoning, payload_json)
      VALUES (?, ?, ?, ?, ?, ?)
    `
    )
    .run(
      params.runId,
      params.actionType,
      params.adId ?? null,
      params.creativeId ?? null,
      params.reasoning,
      payloadJson
    );
  const id = Number(info.lastInsertRowid);
  return db
    .prepare("SELECT * FROM autopilot_actions WHERE id = ?")
    .get(id) as unknown as AutopilotAction;
}

export function recordAgentTrace(
  event: AgentStepEvent
): AgentStepEvent {
  const db = getDb();
  const info = db
    .prepare(
      `
      INSERT INTO agent_traces (
        run_id, agent_name, delegated_by, llm_provider, llm_model,
        status, headline, detail, tool_name, citations_json
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `
    )
    .run(
      event.run_id ?? null,
      event.agent_name,
      event.delegated_by ?? null,
      event.llm_provider ?? null,
      event.llm_model ?? null,
      event.status,
      event.headline,
      event.detail,
      event.tool_name ?? null,
      event.citations ? JSON.stringify(event.citations) : null
    );
  return {
    ...event,
    id: Number(info.lastInsertRowid),
  };
}

export function listAgentTraces(limit = 30, runId?: number): AgentStepEvent[] {
  const db = getDb();
  const rows = (
    runId !== undefined
      ? db
          .prepare(
            "SELECT * FROM agent_traces WHERE run_id = ? ORDER BY id ASC LIMIT ?"
          )
          .all(runId, limit)
      : db
          .prepare("SELECT * FROM agent_traces ORDER BY id DESC LIMIT ?")
          .all(limit)
  ) as unknown as Array<{
    id: number;
    run_id: number | null;
    agent_name: AgentStepEvent["agent_name"];
    delegated_by: AgentStepEvent["agent_name"] | null;
    llm_provider: string | null;
    llm_model: string | null;
    status: AgentStepEvent["status"];
    headline: string;
    detail: string;
    tool_name: string | null;
    citations_json: string | null;
    created_at: string;
  }>;

  return rows.map((r) => ({
    id: r.id,
    run_id: r.run_id,
    agent_name: r.agent_name,
    delegated_by: r.delegated_by ?? null,
    llm_provider: r.llm_provider ?? null,
    llm_model: r.llm_model ?? null,
    status: r.status,
    headline: r.headline,
    detail: r.detail,
    tool_name: r.tool_name ?? undefined,
    citations: safeJsonParse<IntelSourceCitation[]>(r.citations_json, []),
    timestamp: r.created_at,
  }));
}

export function listReferenceSamples(): ReferenceSample[] {
  const db = getDb();
  return db
    .prepare("SELECT * FROM reference_samples ORDER BY id DESC")
    .all() as unknown as ReferenceSample[];
}

export function getReferenceSampleById(id: number): ReferenceSample | null {
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM reference_samples WHERE id = ?")
    .get(id) as unknown as ReferenceSample | undefined;
  return row ?? null;
}

export function createReferenceSample(params: {
  title: string;
  source_type: ReferenceSourceType;
  source_url?: string | null;
  image_path?: string | null;
  video_path?: string | null;
  media_kind?: "IMAGE" | "VIDEO";
  ugc_type: UgcContentType;
  aesthetic_dna: string;
  lighting_notes?: string;
  framing_notes?: string;
  motion_dna?: string;
  hook_formula?: string;
}): ReferenceSample {
  const db = getDb();
  const info = db
    .prepare(
      `
      INSERT INTO reference_samples (
        title, source_type, source_url, image_path, video_path, media_kind, ugc_type,
        aesthetic_dna, lighting_notes, framing_notes, motion_dna, hook_formula
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `
    )
    .run(
      params.title.trim(),
      params.source_type,
      params.source_url ?? null,
      params.image_path ?? null,
      params.video_path ?? null,
      params.media_kind ?? (params.video_path ? "VIDEO" : "IMAGE"),
      params.ugc_type,
      params.aesthetic_dna.trim(),
      (params.lighting_notes || "").trim(),
      (params.framing_notes || "").trim(),
      (params.motion_dna || "").trim(),
      (params.hook_formula || "").trim()
    );
  return getReferenceSampleById(Number(info.lastInsertRowid))!;
}

export function deleteReferenceSample(id: number): void {
  getDb().prepare("DELETE FROM reference_samples WHERE id = ?").run(id);
}

export function listBrandKnowledge(): BrandKnowledgeItem[] {
  return getDb()
    .prepare("SELECT * FROM brand_knowledge ORDER BY id DESC")
    .all() as unknown as BrandKnowledgeItem[];
}

export function createBrandKnowledge(params: {
  category: BrandKnowledgeCategory;
  title: string;
  content: string;
}): BrandKnowledgeItem {
  const db = getDb();
  const info = db
    .prepare(
      "INSERT INTO brand_knowledge (category, title, content) VALUES (?, ?, ?)"
    )
    .run(params.category, params.title.trim(), params.content.trim());
  return db
    .prepare("SELECT * FROM brand_knowledge WHERE id = ?")
    .get(Number(info.lastInsertRowid)) as unknown as BrandKnowledgeItem;
}

export function deleteBrandKnowledge(id: number): void {
  getDb().prepare("DELETE FROM brand_knowledge WHERE id = ?").run(id);
}

export function listSalesOrders(limit = 100): SalesOrder[] {
  return getDb()
    .prepare(
      `
      SELECT
        so.*,
        a.name AS ad_name,
        p.name AS product_name
      FROM sales_orders so
      LEFT JOIN ads a ON a.id = so.ad_id
      LEFT JOIN products p ON p.id = so.product_id
      ORDER BY so.id DESC
      LIMIT ?
    `
    )
    .all(limit) as unknown as SalesOrder[];
}

export function createSalesOrder(params: {
  ad_id?: number | null;
  product_id?: number | null;
  channel: SalesOrder["channel"];
  customer_handle?: string;
  amount_cents: number;
  quantity?: number;
  notes?: string;
}): SalesOrder {
  const db = getDb();
  const info = db
    .prepare(
      `
      INSERT INTO sales_orders (
        ad_id, product_id, channel, customer_handle, amount_cents, quantity, notes
      )
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `
    )
    .run(
      params.ad_id ?? null,
      params.product_id ?? null,
      params.channel,
      (params.customer_handle || "").trim(),
      params.amount_cents,
      params.quantity ?? 1,
      (params.notes || "").trim()
    );
  return db
    .prepare(
      `
      SELECT so.*, a.name AS ad_name, p.name AS product_name
      FROM sales_orders so
      LEFT JOIN ads a ON a.id = so.ad_id
      LEFT JOIN products p ON p.id = so.product_id
      WHERE so.id = ?
    `
    )
    .get(Number(info.lastInsertRowid)) as unknown as SalesOrder;
}

export function deleteSalesOrder(id: number): void {
  getDb().prepare("DELETE FROM sales_orders WHERE id = ?").run(id);
}

export function getSalesTotals(): { total_revenue_cents: number; total_orders: number } {
  const row = getDb()
    .prepare(
      "SELECT COALESCE(SUM(amount_cents), 0) AS total_revenue_cents, COUNT(*) AS total_orders FROM sales_orders"
    )
    .get() as { total_revenue_cents: number; total_orders: number };
  return {
    total_revenue_cents: Number(row.total_revenue_cents || 0),
    total_orders: Number(row.total_orders || 0),
  };
}

export function listMetaHistoricalAds(limit = 100): MetaHistoricalAd[] {
  return getDb()
    .prepare(
      "SELECT * FROM meta_historical_ads ORDER BY spend_cents DESC, id DESC LIMIT ?"
    )
    .all(limit) as unknown as MetaHistoricalAd[];
}

export function upsertMetaHistoricalAd(params: {
  meta_ad_id: string;
  name: string;
  status: string;
  creative_body: string;
  creative_title: string;
  thumbnail_url?: string | null;
  spend_cents: number;
  impressions: number;
  clicks: number;
  ctr: number;
  conversations_started: number;
  purchases: number;
  cost_per_conversation_cents: number | null;
  date_preset: string;
  raw_json?: string | null;
}): void {
  getDb()
    .prepare(
      `
      INSERT INTO meta_historical_ads (
        meta_ad_id, name, status, creative_body, creative_title, thumbnail_url,
        spend_cents, impressions, clicks, ctr, conversations_started, purchases,
        cost_per_conversation_cents, date_preset, raw_json, imported_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
      ON CONFLICT(meta_ad_id) DO UPDATE SET
        name = excluded.name,
        status = excluded.status,
        creative_body = excluded.creative_body,
        creative_title = excluded.creative_title,
        thumbnail_url = excluded.thumbnail_url,
        spend_cents = excluded.spend_cents,
        impressions = excluded.impressions,
        clicks = excluded.clicks,
        ctr = excluded.ctr,
        conversations_started = excluded.conversations_started,
        purchases = excluded.purchases,
        cost_per_conversation_cents = excluded.cost_per_conversation_cents,
        date_preset = excluded.date_preset,
        raw_json = excluded.raw_json,
        imported_at = datetime('now')
    `
    )
    .run(
      params.meta_ad_id,
      params.name,
      params.status,
      params.creative_body,
      params.creative_title,
      params.thumbnail_url ?? null,
      params.spend_cents,
      params.impressions,
      params.clicks,
      params.ctr,
      params.conversations_started,
      params.purchases,
      params.cost_per_conversation_cents,
      params.date_preset,
      params.raw_json ?? null
    );
}

/**
 * Secret-free snapshot of EVERY single piece of data Starex feeds to the AI agents.
 */
export function buildFullAiContextSnapshot() {
  const settings = sanitizeSettingsForClient();
  const knowledge = listBrandKnowledge();
  const products = listProducts();
  const moodboard = listReferenceSamples();
  const historical = listMetaHistoricalAds(25);
  const ads = listAdsWithDetails();
  const sales = listSalesOrders(50);
  const salesTotals = getSalesTotals();
  const dossier = getLatestDossier();
  const playbook = listPlaybookRules(20);
  const projectMemory = listProjectMemory(20);
  const kidModels = listKidModels();

  return {
    generated_at: new Date().toISOString(),
    brand: {
      name: settings.brand_name,
      voice: settings.brand_voice,
      description: settings.brand_description,
      logo_uploaded: Boolean(settings.brand_logo_path),
      logo_path: settings.brand_logo_path,
      primary_color: settings.brand_primary_color,
      destination: settings.default_destination,
      countries: settings.target_countries,
      age_range: `${settings.age_min}-${settings.age_max}`,
      operation_mode: settings.operation_mode,
      require_ad_approval: settings.require_ad_approval,
      guardrails: {
        execution_mode: settings.execution_mode,
        max_daily_budget_usd: settings.max_daily_budget_cents / 100,
        target_cost_per_chat_usd: settings.target_cpa_cents / 100,
        max_cost_per_chat_usd: settings.max_cpa_cents / 100,
        min_ctr_pct: settings.min_ctr_pct,
      },
    },
    brand_kid_models: kidModels.map((m) => ({
      id: m.id,
      name: m.name,
      age_range: m.age_range,
      gender: m.gender,
      notes: m.notes,
    })),
    grounded_project_memory: projectMemory.map((pm) => ({
      category: pm.category,
      title: pm.title,
      detail: pm.detail,
      at: pm.created_at,
    })),
    brand_knowledge_vault: knowledge.map((k) => ({
      category: k.category,
      title: k.title,
      content: k.content,
    })),
    catalog_products: products.map((p) => ({
      id: p.id,
      name: p.name,
      category: p.category,
      price: p.price_display,
      selling_points: p.selling_points,
      status: p.status,
    })),
    pinterest_moodboard: moodboard.map((m) => ({
      id: m.id,
      title: m.title,
      ugc_type: m.ugc_type,
      aesthetic_dna: m.aesthetic_dna,
      has_image: Boolean(m.image_path),
    })),
    historical_meta_ads: historical.slice(0, 12).map((h) => ({
      name: h.name,
      spend_usd: Number((h.spend_cents / 100).toFixed(2)),
      ctr_pct: h.ctr,
      chats: h.conversations_started,
      purchases: h.purchases,
      copy_preview: h.creative_body.slice(0, 120),
    })),
    closed_sales_summary: {
      total_orders: salesTotals.total_orders,
      total_revenue_usd: Number((salesTotals.total_revenue_cents / 100).toFixed(2)),
      recent_orders: sales.slice(0, 10).map((o) => ({
        channel: o.channel,
        amount_usd: Number((o.amount_cents / 100).toFixed(2)),
        product: o.product_name,
        ad: o.ad_name,
      })),
    },
    active_ads_performance: ads.slice(0, 12).map((a) => ({
      id: a.id,
      name: a.name,
      status: a.status,
      format: a.format,
      angle: a.creative_angle,
      spend_usd: Number(((a.latest_insight?.spend_cents ?? 0) / 100).toFixed(2)),
      ctr_pct: a.latest_insight?.ctr ?? 0,
      chats: a.latest_insight?.conversations_started ?? 0,
      orders: a.orders_count,
      revenue_usd: Number((a.revenue_cents / 100).toFixed(2)),
      roas: a.roas,
    })),
    latest_intelligence_dossier: dossier
      ? {
          id: dossier.id,
          weather: dossier.weather_context,
          calendar: dossier.calendar_context,
          thesis: dossier.synthesis_thesis,
          signals_count: dossier.signals.length,
        }
      : null,
    living_playbook_rules: playbook.map((r) => ({
      type: r.rule_type,
      title: r.title,
      evidence: r.evidence,
    })),
  };
}

export function formatAiContextForPrompt(): string {
  const snap = buildFullAiContextSnapshot();
  const sections: string[] = [];

  if (snap.brand.logo_uploaded) {
    sections.push(
      `BRAND LOGO: Uploaded (${snap.brand.primary_color} brand accent). Mention subtle brand tag/packaging consistency for Unboxing or Macro Fabric shots.`
    );
  }

  if (snap.brand_knowledge_vault.length > 0) {
    sections.push(
      `BRAND KNOWLEDGE VAULT (never contradict these facts):\n${snap.brand_knowledge_vault
        .slice(0, 10)
        .map((k) => `- [${k.category}] ${k.title}: ${k.content}`)
        .join("\n")}`
    );
  }

  if (snap.historical_meta_ads.length > 0) {
    sections.push(
      `PAST META ADS HISTORY:\n${snap.historical_meta_ads
        .slice(0, 6)
        .map(
          (h) =>
            `- "${h.name}": $${h.spend_usd} spend, ${h.ctr_pct}% CTR, ${h.chats} chats, ${h.purchases} purchases`
        )
        .join("\n")}`
    );
  }

  if (snap.closed_sales_summary.total_orders > 0) {
    sections.push(
      `REAL CLOSED SALES (DM/WhatsApp): ${snap.closed_sales_summary.total_orders} paid order(s) = $${snap.closed_sales_summary.total_revenue_usd.toFixed(2)} revenue.`
    );
  }

  const dealStats = getDealStats();
  if (dealStats.total > 0) {
    const objections = getDb()
      .prepare(
        "SELECT intent_tag, COUNT(*) AS cnt FROM conversation_messages WHERE direction = 'INBOUND' GROUP BY intent_tag ORDER BY cnt DESC LIMIT 4"
      )
      .all() as Array<{ intent_tag: string; cnt: number }>;
    sections.push(
      `LIVE DM/WHATSAPP DEAL PIPELINE: ${dealStats.open_deals} open deal(s), ${dealStats.receipt_review} awaiting payment verification, ${dealStats.paid} paid (${dealStats.close_rate_pct}% close rate). Top buyer intents: ${objections.map((o) => `${o.intent_tag}(${o.cnt})`).join(", ") || "none"}.`
    );
  }

  const recentMem = listProjectMemory(12);
  if (recentMem.length > 0) {
    sections.push(
      `GROUNDED JULZ KIDDIES PROJECT MEMORY (learn from past actions & approvals):\n${recentMem
        .map((m) => `- [${m.category}] ${m.title}: ${m.detail}`)
        .join("\n")}`
    );
  }

  const vocList = listVocInsights(6);
  if (vocList.length > 0) {
    sections.push(
      `MINED VOICE-OF-CUSTOMER (REAL PARENT OBJECTIONS & QUOTES — USE IN HOOKS):\n${vocList
        .map(
          (v) =>
            `- [${v.source_type}] ${v.theme} ("${v.customer_quote}") → Recommended Hook: ${v.recommended_hook}`
        )
        .join("\n")}`
    );
  }

  const personalVault = listReferenceSamples()
    .filter(
      (r) =>
        r.source_type === "PERSONAL_VIDEO" ||
        r.source_type === "PERSONAL_PHOTO" ||
        r.media_kind === "VIDEO"
    )
    .slice(0, 4);
  if (personalVault.length > 0) {
    sections.push(
      `PERSONAL BRAND VIDEO & PHOTO TRAINING VAULT (LEARN & REPLICATE THIS REAL JULZ KIDDIES FILMING STYLE):\n${personalVault
        .map(
          (v) =>
            `- [${v.media_kind === "VIDEO" ? "PERSONAL VIDEO" : "PERSONAL PHOTO"}] "${v.title}" (${v.ugc_type}): Aesthetic=${v.aesthetic_dna}${v.motion_dna ? ` | Camera/Motion DNA=${v.motion_dna}` : ""}${v.hook_formula ? ` | 3s Hook Formula=${v.hook_formula}` : ""}`
        )
        .join("\n")}`
    );
  }

  const marginProds = listProducts()
    .filter((p) => p.status === "ACTIVE" && p.in_stock !== false)
    .map((p) => {
      const priceCents = parsePriceDisplayToCents(p.price_display);
      const costCents = p.cost_cents || Math.round(priceCents * 0.5);
      const marginPct =
        priceCents > 0 ? Math.round(((priceCents - costCents) / priceCents) * 100) : 50;
      return { name: p.name, price: p.price_display, marginPct };
    })
    .sort((a, b) => b.marginPct - a.marginPct)
    .slice(0, 5);
  if (marginProds.length > 0) {
    sections.push(
      `TOP IN-STOCK HIGH-MARGIN SKUs (prioritize these for profitable scaling):\n${marginProds
        .map((m) => `- ${m.name} (${m.price}, ~${m.marginPct}% gross margin)`)
        .join("\n")}`
    );
  }

  return sections.join("\n\n");
}

function hydrateConversation(row: Record<string, unknown>): DealConversation {
  return {
    id: Number(row.id),
    channel: row.channel as DealConversation["channel"],
    external_thread_id: String(row.external_thread_id),
    customer_name: String(row.customer_name || ""),
    customer_handle: String(row.customer_handle || ""),
    referred_meta_ad_id: (row.referred_meta_ad_id as string | null) ?? null,
    ad_id: row.ad_id !== null && row.ad_id !== undefined ? Number(row.ad_id) : null,
    product_id:
      row.product_id !== null && row.product_id !== undefined
        ? Number(row.product_id)
        : null,
    stage: row.stage as DealStage,
    ai_auto_reply: Number(row.ai_auto_reply) === 1,
    estimated_amount_cents: Number(row.estimated_amount_cents || 0),
    size_requested: String(row.size_requested || ""),
    delivery_address: String(row.delivery_address || ""),
    order_id:
      row.order_id !== null && row.order_id !== undefined
        ? Number(row.order_id)
        : null,
    last_message_at: String(row.last_message_at),
    created_at: String(row.created_at),
    last_message_preview: (row.last_message_preview as string | null) ?? null,
    ad_name: (row.ad_name as string | null) ?? null,
    product_name: (row.product_name as string | null) ?? null,
  };
}

export function listConversations(limit = 100): DealConversation[] {
  const rows = getDb()
    .prepare(
      `
      SELECT
        c.*,
        a.name AS ad_name,
        p.name AS product_name,
        (SELECT m.body FROM conversation_messages m WHERE m.conversation_id = c.id ORDER BY m.id DESC LIMIT 1) AS last_message_preview
      FROM conversations c
      LEFT JOIN ads a ON a.id = c.ad_id
      LEFT JOIN products p ON p.id = c.product_id
      ORDER BY
        CASE c.stage WHEN 'RECEIPT_REVIEW' THEN 0 WHEN 'PAYMENT_SENT' THEN 1 WHEN 'QUALIFYING' THEN 2 WHEN 'NEW_LEAD' THEN 3 WHEN 'PAID' THEN 4 ELSE 5 END,
        c.last_message_at DESC,
        c.id DESC
      LIMIT ?
    `
    )
    .all(limit) as unknown as Array<Record<string, unknown>>;
  return rows.map(hydrateConversation);
}

export function getConversationWithMessages(id: number): {
  conversation: DealConversation;
  messages: DealMessage[];
} | null {
  const db = getDb();
  const row = db
    .prepare(
      `
      SELECT
        c.*,
        a.name AS ad_name,
        p.name AS product_name,
        (SELECT m.body FROM conversation_messages m WHERE m.conversation_id = c.id ORDER BY m.id DESC LIMIT 1) AS last_message_preview
      FROM conversations c
      LEFT JOIN ads a ON a.id = c.ad_id
      LEFT JOIN products p ON p.id = c.product_id
      WHERE c.id = ?
    `
    )
    .get(id) as unknown as Record<string, unknown> | undefined;
  if (!row) return null;
  const messages = db
    .prepare(
      "SELECT * FROM conversation_messages WHERE conversation_id = ? ORDER BY id ASC"
    )
    .all(id) as unknown as DealMessage[];
  return { conversation: hydrateConversation(row), messages };
}

export function findOrCreateConversation(params: {
  channel: "INSTAGRAM_DM" | "WHATSAPP";
  external_thread_id: string;
  customer_name?: string;
  customer_handle?: string;
  referred_meta_ad_id?: string | null;
  ad_id?: number | null;
  product_id?: number | null;
}): DealConversation {
  const db = getDb();
  const existing = db
    .prepare(
      "SELECT id FROM conversations WHERE channel = ? AND external_thread_id = ?"
    )
    .get(params.channel, params.external_thread_id) as { id: number } | undefined;

  if (existing) {
    if (params.ad_id || params.product_id || params.referred_meta_ad_id) {
      db.prepare(
        `
        UPDATE conversations
        SET
          ad_id = COALESCE(ad_id, ?),
          product_id = COALESCE(product_id, ?),
          referred_meta_ad_id = COALESCE(referred_meta_ad_id, ?),
          last_message_at = datetime('now')
        WHERE id = ?
      `
      ).run(
        params.ad_id ?? null,
        params.product_id ?? null,
        params.referred_meta_ad_id ?? null,
        existing.id
      );
    }
    return getConversationWithMessages(existing.id)!.conversation;
  }

  const info = db
    .prepare(
      `
      INSERT INTO conversations (
        channel, external_thread_id, customer_name, customer_handle,
        referred_meta_ad_id, ad_id, product_id, stage, ai_auto_reply
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, 'NEW_LEAD', 1)
    `
    )
    .run(
      params.channel,
      params.external_thread_id,
      params.customer_name || "",
      params.customer_handle || params.external_thread_id,
      params.referred_meta_ad_id ?? null,
      params.ad_id ?? null,
      params.product_id ?? null
    );
  return getConversationWithMessages(Number(info.lastInsertRowid))!.conversation;
}

export function appendConversationMessage(params: {
  conversation_id: number;
  direction: DealMessage["direction"];
  sender_type: DealMessage["sender_type"];
  body: string;
  media_url?: string | null;
  intent_tag?: MessageIntent;
  meta_message_id?: string | null;
}): DealMessage {
  const db = getDb();
  const info = db
    .prepare(
      `
      INSERT INTO conversation_messages (
        conversation_id, direction, sender_type, body, media_url, intent_tag, meta_message_id
      )
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `
    )
    .run(
      params.conversation_id,
      params.direction,
      params.sender_type,
      params.body,
      params.media_url ?? null,
      params.intent_tag ?? "OTHER",
      params.meta_message_id ?? null
    );
  db.prepare(
    "UPDATE conversations SET last_message_at = datetime('now') WHERE id = ?"
  ).run(params.conversation_id);
  return db
    .prepare("SELECT * FROM conversation_messages WHERE id = ?")
    .get(Number(info.lastInsertRowid)) as unknown as DealMessage;
}

export function updateConversation(
  id: number,
  patch: Partial<{
    stage: DealStage;
    ai_auto_reply: boolean;
    estimated_amount_cents: number;
    size_requested: string;
    delivery_address: string;
    order_id: number | null;
    product_id: number | null;
    ad_id: number | null;
  }>
): DealConversation | null {
  const current = getConversationWithMessages(id)?.conversation;
  if (!current) return null;
  getDb()
    .prepare(
      `
      UPDATE conversations SET
        stage = ?,
        ai_auto_reply = ?,
        estimated_amount_cents = ?,
        size_requested = ?,
        delivery_address = ?,
        order_id = ?,
        product_id = ?,
        ad_id = ?
      WHERE id = ?
    `
    )
    .run(
      patch.stage ?? current.stage,
      patch.ai_auto_reply !== undefined
        ? patch.ai_auto_reply
          ? 1
          : 0
        : current.ai_auto_reply
          ? 1
          : 0,
      patch.estimated_amount_cents ?? current.estimated_amount_cents,
      patch.size_requested ?? current.size_requested,
      patch.delivery_address ?? current.delivery_address,
      patch.order_id !== undefined ? patch.order_id : current.order_id,
      patch.product_id !== undefined ? patch.product_id : current.product_id,
      patch.ad_id !== undefined ? patch.ad_id : current.ad_id,
      id
    );
  return getConversationWithMessages(id)!.conversation;
}

export function getDealStats(): DealPipelineStats {
  const rows = getDb()
    .prepare("SELECT stage, COUNT(*) AS cnt FROM conversations GROUP BY stage")
    .all() as Array<{ stage: DealStage; cnt: number }>;
  const map = new Map(rows.map((r) => [r.stage, Number(r.cnt)]));
  const new_lead = map.get("NEW_LEAD") ?? 0;
  const qualifying = map.get("QUALIFYING") ?? 0;
  const payment_sent = map.get("PAYMENT_SENT") ?? 0;
  const receipt_review = map.get("RECEIPT_REVIEW") ?? 0;
  const paid = map.get("PAID") ?? 0;
  const lost = map.get("LOST") ?? 0;
  const total = new_lead + qualifying + payment_sent + receipt_review + paid + lost;
  const open_deals = new_lead + qualifying + payment_sent + receipt_review;
  const close_rate_pct =
    total > 0 ? Number(((paid / total) * 100).toFixed(1)) : 0;

  return {
    total,
    new_lead,
    qualifying,
    payment_sent,
    receipt_review,
    paid,
    lost,
    open_deals,
    close_rate_pct,
  };
}

export function touchWebhookReceivedAt(): void {
  getDb()
    .prepare("UPDATE brand_settings SET last_webhook_received_at = datetime('now') WHERE id = 1")
    .run();
}

export function listContentPillars(): ContentPillar[] {
  const rows = getDb()
    .prepare(
      `
      SELECT
        cp.*,
        (SELECT COUNT(*) FROM organic_posts op WHERE op.pillar_id = cp.id) AS post_count
      FROM content_pillars cp
      ORDER BY cp.active DESC, cp.target_share_pct DESC, cp.id ASC
    `
    )
    .all() as unknown as Array<Record<string, unknown>>;

  return rows.map((r) => ({
    id: Number(r.id),
    name: String(r.name),
    goal: r.goal as ContentPillarGoal,
    description: String(r.description || ""),
    target_share_pct: Number(r.target_share_pct || 20),
    active: Number(r.active) === 1,
    post_count: Number(r.post_count || 0),
    created_at: String(r.created_at),
  }));
}

export function createContentPillar(params: {
  name: string;
  goal: ContentPillarGoal;
  description?: string;
  target_share_pct?: number;
}): ContentPillar {
  const db = getDb();
  const info = db
    .prepare(
      "INSERT INTO content_pillars (name, goal, description, target_share_pct, active) VALUES (?, ?, ?, ?, 1)"
    )
    .run(
      params.name.trim(),
      params.goal,
      (params.description || "").trim(),
      params.target_share_pct ?? 20
    );
  return listContentPillars().find((p) => p.id === Number(info.lastInsertRowid))!;
}

export function updateContentPillar(
  id: number,
  patch: Partial<{ name: string; goal: ContentPillarGoal; description: string; target_share_pct: number; active: boolean }>
): ContentPillar | null {
  const existing = listContentPillars().find((p) => p.id === id);
  if (!existing) return null;
  getDb()
    .prepare(
      "UPDATE content_pillars SET name = ?, goal = ?, description = ?, target_share_pct = ?, active = ? WHERE id = ?"
    )
    .run(
      patch.name ?? existing.name,
      patch.goal ?? existing.goal,
      patch.description ?? existing.description,
      patch.target_share_pct ?? existing.target_share_pct,
      patch.active !== undefined ? (patch.active ? 1 : 0) : existing.active ? 1 : 0,
      id
    );
  return listContentPillars().find((p) => p.id === id) ?? null;
}

export function deleteContentPillar(id: number): void {
  getDb().prepare("DELETE FROM content_pillars WHERE id = ?").run(id);
}

export function listOrganicPosts(limit = 60): OrganicPost[] {
  return getDb()
    .prepare(
      `
      SELECT
        op.*,
        cp.name AS pillar_name,
        cp.goal AS pillar_goal,
        p.name AS product_name
      FROM organic_posts op
      LEFT JOIN content_pillars cp ON cp.id = op.pillar_id
      LEFT JOIN products p ON p.id = op.product_id
      ORDER BY
        CASE op.status WHEN 'SCHEDULED' THEN 0 WHEN 'DRAFT' THEN 1 WHEN 'PUBLISHING' THEN 2 WHEN 'PUBLISHED' THEN 3 ELSE 4 END,
        COALESCE(op.scheduled_for, op.created_at) DESC,
        op.id DESC
      LIMIT ?
    `
    )
    .all(limit) as unknown as OrganicPost[];
}

export function getOrganicPostById(id: number): OrganicPost | null {
  const row = getDb()
    .prepare(
      `
      SELECT
        op.*,
        cp.name AS pillar_name,
        cp.goal AS pillar_goal,
        p.name AS product_name
      FROM organic_posts op
      LEFT JOIN content_pillars cp ON cp.id = op.pillar_id
      LEFT JOIN products p ON p.id = op.product_id
      WHERE op.id = ?
    `
    )
    .get(id) as unknown as OrganicPost | undefined;
  return row ?? null;
}

export function createOrganicPost(params: {
  pillar_id?: number | null;
  product_id?: number | null;
  format: OrganicPost["format"];
  title: string;
  hook: string;
  caption: string;
  hashtags: string;
  image_prompt: string;
  video_prompt?: string | null;
  image_path?: string | null;
  video_path?: string | null;
  media_engine?: MediaEngine;
  scheduled_for?: string | null;
  status?: OrganicPostStatus;
}): OrganicPost {
  const info = getDb()
    .prepare(
      `
      INSERT INTO organic_posts (
        pillar_id, product_id, format, title, hook, caption, hashtags,
        image_prompt, video_prompt, image_path, video_path, media_engine,
        scheduled_for, status
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `
    )
    .run(
      params.pillar_id ?? null,
      params.product_id ?? null,
      params.format,
      params.title,
      params.hook,
      params.caption,
      params.hashtags,
      params.image_prompt,
      params.video_prompt ?? null,
      params.image_path ?? null,
      params.video_path ?? null,
      params.media_engine ?? "HIGGSFIELD",
      params.scheduled_for ?? null,
      params.status ?? (params.scheduled_for ? "SCHEDULED" : "DRAFT")
    );
  return getOrganicPostById(Number(info.lastInsertRowid))!;
}

export function updateOrganicPost(
  id: number,
  patch: Partial<{
    status: OrganicPostStatus;
    hook: string;
    caption: string;
    hashtags: string;
    video_prompt: string | null;
    scheduled_for: string | null;
    meta_container_id: string | null;
    meta_media_id: string | null;
    reach: number;
    likes: number;
    comments: number;
    saves: number;
    shares: number;
    error_message: string | null;
    published_at: string | null;
  }>
): OrganicPost | null {
  const cur = getOrganicPostById(id);
  if (!cur) return null;
  getDb()
    .prepare(
      `
      UPDATE organic_posts SET
        status = ?, hook = ?, caption = ?, hashtags = ?, video_prompt = ?, scheduled_for = ?,
        meta_container_id = ?, meta_media_id = ?, reach = ?, likes = ?,
        comments = ?, saves = ?, shares = ?, error_message = ?, published_at = ?
      WHERE id = ?
    `
    )
    .run(
      patch.status ?? cur.status,
      patch.hook ?? cur.hook,
      patch.caption ?? cur.caption,
      patch.hashtags ?? cur.hashtags,
      patch.video_prompt !== undefined ? patch.video_prompt : cur.video_prompt,
      patch.scheduled_for !== undefined ? patch.scheduled_for : cur.scheduled_for,
      patch.meta_container_id !== undefined ? patch.meta_container_id : cur.meta_container_id,
      patch.meta_media_id !== undefined ? patch.meta_media_id : cur.meta_media_id,
      patch.reach ?? cur.reach,
      patch.likes ?? cur.likes,
      patch.comments ?? cur.comments,
      patch.saves ?? cur.saves,
      patch.shares ?? cur.shares,
      patch.error_message !== undefined ? patch.error_message : cur.error_message,
      patch.published_at !== undefined ? patch.published_at : cur.published_at,
      id
    );
  return getOrganicPostById(id);
}

export function deleteOrganicPost(id: number): void {
  getDb().prepare("DELETE FROM organic_posts WHERE id = ?").run(id);
}

export function listAutopilotRunsWithActions(limit = 20): AutopilotRun[] {
  const db = getDb();
  const runs = db
    .prepare("SELECT * FROM autopilot_runs ORDER BY id DESC LIMIT ?")
    .all(limit) as unknown as AutopilotRun[];

  const actionsStmt = db.prepare(
    "SELECT * FROM autopilot_actions WHERE run_id = ? ORDER BY id ASC"
  );

  return runs.map((run) => ({
    ...run,
    actions: actionsStmt.all(run.id) as unknown as AutopilotAction[],
    traces: listAgentTraces(60, run.id),
  }));
}

export function listRecentActions(limit = 15): AutopilotAction[] {
  const db = getDb();
  return db
    .prepare("SELECT * FROM autopilot_actions ORDER BY id DESC LIMIT ?")
    .all(limit) as unknown as AutopilotAction[];
}

export function listCompetitors(): CompetitorBrand[] {
  const db = getDb();
  return db
    .prepare("SELECT * FROM competitor_brands ORDER BY id DESC")
    .all() as unknown as CompetitorBrand[];
}

export function addCompetitor(params: {
  name: string;
  ig_handle?: string;
  notes?: string;
}): CompetitorBrand {
  const db = getDb();
  const info = db
    .prepare(
      "INSERT INTO competitor_brands (name, ig_handle, notes) VALUES (?, ?, ?)"
    )
    .run(params.name.trim(), (params.ig_handle || "").trim(), (params.notes || "").trim());
  return db
    .prepare("SELECT * FROM competitor_brands WHERE id = ?")
    .get(Number(info.lastInsertRowid)) as unknown as CompetitorBrand;
}

export function deleteCompetitor(id: number): void {
  getDb().prepare("DELETE FROM competitor_brands WHERE id = ?").run(id);
}

export function markCompetitorsScanned(ids: number[]): void {
  if (ids.length === 0) return;
  const db = getDb();
  const stmt = db.prepare(
    "UPDATE competitor_brands SET last_scanned_at = datetime('now') WHERE id = ?"
  );
  for (const id of ids) {
    stmt.run(id);
  }
}

export function saveDossierWithSignals(params: {
  missionPrompt: string;
  targetCountries: string[];
  weatherContext: string;
  calendarContext: string;
  synthesisThesis: string;
  recommendedHooks: string[];
  signals: Array<{
    category: IntelCategory;
    title: string;
    summary: string;
    actionable_angle: string;
    confidence_score: number;
    sources: IntelSourceCitation[];
    raw_source_type: IntelRawSourceType;
  }>;
}): IntelligenceDossier {
  const db = getDb();
  const dInfo = db
    .prepare(
      `
      INSERT INTO intelligence_dossiers (
        mission_prompt, target_countries, weather_context, calendar_context,
        synthesis_thesis, recommended_hooks_json
      )
      VALUES (?, ?, ?, ?, ?, ?)
    `
    )
    .run(
      params.missionPrompt,
      JSON.stringify(params.targetCountries),
      params.weatherContext,
      params.calendarContext,
      params.synthesisThesis,
      JSON.stringify(params.recommendedHooks)
    );
  const dossierId = Number(dInfo.lastInsertRowid);

  const insertSig = db.prepare(
    `
    INSERT INTO intelligence_signals (
      dossier_id, category, title, summary, actionable_angle, confidence_score,
      sources_json, raw_source_type
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `
  );
  for (const s of params.signals) {
    insertSig.run(
      dossierId,
      s.category,
      s.title,
      s.summary,
      s.actionable_angle,
      s.confidence_score,
      JSON.stringify(s.sources ?? []),
      s.raw_source_type
    );
  }

  return getDossierById(dossierId)!;
}

function hydrateDossier(row: {
  id: number;
  mission_prompt: string;
  target_countries: string;
  weather_context: string;
  calendar_context: string;
  synthesis_thesis: string;
  recommended_hooks_json: string;
  created_at: string;
}): IntelligenceDossier {
  const db = getDb();
  const sigRows = db
    .prepare(
      "SELECT * FROM intelligence_signals WHERE dossier_id = ? ORDER BY confidence_score DESC, id ASC"
    )
    .all(row.id) as unknown as Array<{
    id: number;
    dossier_id: number;
    category: IntelCategory;
    title: string;
    summary: string;
    actionable_angle: string;
    confidence_score: number;
    sources_json: string;
    raw_source_type: IntelRawSourceType;
    created_at: string;
  }>;

  return {
    id: row.id,
    mission_prompt: row.mission_prompt,
    target_countries: safeJsonParse<string[]>(row.target_countries, ["NG"]),
    weather_context: row.weather_context,
    calendar_context: row.calendar_context,
    synthesis_thesis: row.synthesis_thesis,
    recommended_hooks: safeJsonParse<string[]>(row.recommended_hooks_json, []),
    created_at: row.created_at,
    signals: sigRows.map((s) => ({
      id: s.id,
      dossier_id: s.dossier_id,
      category: s.category,
      title: s.title,
      summary: s.summary,
      actionable_angle: s.actionable_angle,
      confidence_score: s.confidence_score,
      sources: safeJsonParse<IntelSourceCitation[]>(s.sources_json, []),
      raw_source_type: s.raw_source_type,
      created_at: s.created_at,
    })),
  };
}

export function getDossierById(id: number): IntelligenceDossier | null {
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM intelligence_dossiers WHERE id = ?")
    .get(id) as unknown as Parameters<typeof hydrateDossier>[0] | undefined;
  return row ? hydrateDossier(row) : null;
}

export function getLatestDossier(): IntelligenceDossier | null {
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM intelligence_dossiers ORDER BY id DESC LIMIT 1")
    .get() as unknown as Parameters<typeof hydrateDossier>[0] | undefined;
  return row ? hydrateDossier(row) : null;
}

export function listDossiersWithSignals(limit = 10): IntelligenceDossier[] {
  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM intelligence_dossiers ORDER BY id DESC LIMIT ?")
    .all(limit) as unknown as Array<Parameters<typeof hydrateDossier>[0]>;
  return rows.map(hydrateDossier);
}

export function listPlaybookRules(limit = 20): PlaybookRule[] {
  const db = getDb();
  return db
    .prepare(
      "SELECT * FROM playbook_rules ORDER BY confidence DESC, id DESC LIMIT ?"
    )
    .all(limit) as unknown as PlaybookRule[];
}

export function upsertPlaybookRule(params: {
  rule_type: PlaybookRuleType;
  title: string;
  evidence: string;
  confidence: number;
}): PlaybookRule {
  const db = getDb();
  const cleanTitle = params.title.trim().slice(0, 140);
  db.prepare(
    `
    INSERT INTO playbook_rules (rule_type, title, evidence, confidence)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(title) DO UPDATE SET
      rule_type = excluded.rule_type,
      evidence = excluded.evidence,
      confidence = MAX(playbook_rules.confidence, excluded.confidence),
      created_at = datetime('now')
  `
  ).run(params.rule_type, cleanTitle, params.evidence.trim(), params.confidence);

  return db
    .prepare("SELECT * FROM playbook_rules WHERE title = ?")
    .get(cleanTitle) as unknown as PlaybookRule;
}

export function getPerformanceSeries(ads: AdWithDetails[]): DashboardCharts {
  const db = getDb();
  const insightRows = db
    .prepare(
      `
      SELECT
        id,
        spend_cents,
        impressions,
        clicks,
        conversations_started,
        recorded_at
      FROM ad_insights
      ORDER BY id ASC
      LIMIT 80
    `
    )
    .all() as Array<{
    id: number;
    spend_cents: number;
    impressions: number;
    clicks: number;
    conversations_started: number;
    recorded_at: string;
  }>;

  // Group into up to 8 buckets so the curve stays smooth and readable
  const bucketMap = new Map<
    string,
    { spend: number; impressions: number; clicks: number; chats: number }
  >();
  for (const row of insightRows) {
    const key = row.recorded_at.slice(5, 16); // MM-DD HH:MM
    const cur = bucketMap.get(key) ?? {
      spend: 0,
      impressions: 0,
      clicks: 0,
      chats: 0,
    };
    cur.spend += row.spend_cents;
    cur.impressions += row.impressions;
    cur.clicks += row.clicks;
    cur.chats += row.conversations_started;
    bucketMap.set(key, cur);
  }

  const timeline = Array.from(bucketMap.entries())
    .slice(-10)
    .map(([label, v]) => ({
      label: label.slice(6) || label,
      spend_usd: Number((v.spend / 100).toFixed(2)),
      chats: v.chats,
      ctr: v.impressions > 0 ? Number(((v.clicks / v.impressions) * 100).toFixed(2)) : 0,
    }));

  // Angle leaderboard
  const angleMap = new Map<
    string,
    { spend: number; impressions: number; clicks: number; chats: number; count: number }
  >();
  for (const ad of ads) {
    const key = ad.creative_angle || "UGC Test";
    const cur = angleMap.get(key) ?? {
      spend: 0,
      impressions: 0,
      clicks: 0,
      chats: 0,
      count: 0,
    };
    cur.count += 1;
    if (ad.latest_insight) {
      cur.spend += ad.latest_insight.spend_cents;
      cur.impressions += ad.latest_insight.impressions;
      cur.clicks += ad.latest_insight.clicks;
      cur.chats += ad.latest_insight.conversations_started;
    }
    angleMap.set(key, cur);
  }

  const angles = Array.from(angleMap.entries())
    .map(([angle, v]) => ({
      angle,
      spend_usd: Number((v.spend / 100).toFixed(2)),
      chats: v.chats,
      avg_cpa_usd: v.chats > 0 ? Number((v.spend / 100 / v.chats).toFixed(2)) : null,
      ctr: v.impressions > 0 ? Number(((v.clicks / v.impressions) * 100).toFixed(2)) : 0,
      ad_count: v.count,
    }))
    .sort((a, b) => b.chats - a.chats || b.ctr - a.ctr)
    .slice(0, 6);

  return { timeline, angles };
}

export function formatMoney(cents: number | null | undefined, currency = "NGN"): string {
  if (cents === null || cents === undefined || Number.isNaN(cents)) return "—";
  const amount = cents / 100;
  if ((currency || "NGN").toUpperCase() === "NGN") {
    return `₦${amount.toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: currency || "NGN",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `₦${amount.toFixed(2)}`;
  }
}

export function normalizeAdAccountId(raw: string | null | undefined): string {
  if (!raw) return "";
  const cleaned = raw.trim();
  if (!cleaned) return "";
  return cleaned.startsWith("act_") ? cleaned.slice(4) : cleaned;
}

export function pickDestination(
  setting: BrandSettingsRow["default_destination"],
  indexHint = 0
): DestinationType {
  if (setting === "WHATSAPP") return "WHATSAPP";
  if (setting === "INSTAGRAM_DIRECT") return "INSTAGRAM_DIRECT";
  if (setting === "WEBSITE") return "WEBSITE";
  if (setting === "BOTH") {
    return indexHint % 2 === 0 ? "INSTAGRAM_DIRECT" : "WHATSAPP";
  }
  const mod = Math.abs(indexHint) % 3;
  if (mod === 0) return "WHATSAPP";
  if (mod === 1) return "INSTAGRAM_DIRECT";
  return "WEBSITE";
}

export function parsePriceDisplayToCents(priceDisplay: string): number {
  const num = parseFloat(String(priceDisplay || "").replace(/[^0-9.]/g, ""));
  return Number.isFinite(num) && num > 0 ? Math.round(num * 100) : 0;
}

export function detectActiveSeasonBanner(date = new Date()): ActiveSeasonBanner {
  const m = date.getUTCMonth() + 1;
  if (m === 8 || m === 9) {
    return {
      season_tag: "BACK_TO_SCHOOL",
      title: "The Back-to-School Edit",
      subtitle: "Smart shoes, durable backpacks, and fresh everyday school-ready outfits built for comfort from morning bell to playtime.",
      trending_hook: "Back-to-school essentials parents are locking in early before sizes run out",
    };
  }
  if (m === 11 || m === 12) {
    return {
      season_tag: "FESTIVE_PARTY",
      title: "Holiday & Festive Edit",
      subtitle: "Picture-ready outfits, statement shoes, and polished two-piece sets for family gatherings, celebrations, and gifting.",
      trending_hook: "The festive kids' outfits turning heads at every family celebration",
    };
  }
  if (m >= 5 && m <= 7) {
    return {
      season_tag: "RAINY_OUTERWEAR",
      title: "Rain-Ready & Cozy Layers",
      subtitle: "Breathable jackets, sturdy closed-toe shoes, and soft everyday layers made for cool, unpredictable days.",
      trending_hook: "Weather-ready layers that keep little ones dry, warm, and stylish",
    };
  }
  if (m >= 2 && m <= 4) {
    return {
      season_tag: "SUMMER",
      title: "Play & Sunshine Drop",
      subtitle: "Lightweight sets, breezy dresses, and comfortable sneakers ready for sunny weekends and active kids.",
      trending_hook: "Cool, breathable outfits made for sunny playdates and weekend outings",
    };
  }
  return {
    season_tag: "EVERYDAY",
    title: "The New Season Collection",
    subtitle: "Fashionable clothes, sturdy shoes, and thoughtful everyday pieces crafted for happy, confident kids.",
    trending_hook: "Everyday kidswear favorites parents keep coming back for",
  };
}

function hydratePublicProduct(
  row: Record<string, unknown>,
  galleryImages: string[]
): PublicStoreProduct {
  const sizesRaw = safeJsonParse<string[]>(row.sizes_json as string | null, [
    "2-3Y",
    "3-4Y",
    "5-6Y",
    "7-8Y",
  ]);
  const sizes =
    Array.isArray(sizesRaw) && sizesRaw.length > 0
      ? sizesRaw.map((s) => String(s))
      : ["2-3Y", "3-4Y", "5-6Y", "7-8Y"];
  const seasonsRaw = safeJsonParse<SeasonTag[]>(row.season_tags_json as string | null, [
    "EVERYDAY",
  ]);
  const priceDisplay = String(row.price_display || "$0");
  return {
    id: Number(row.id),
    name: String(row.name),
    category: String(row.category || "Clothes"),
    price_display: priceDisplay,
    price_cents: parsePriceDisplayToCents(priceDisplay),
    description: String(row.description || ""),
    selling_points: String(row.selling_points || ""),
    image_path: String(row.image_path),
    sizes,
    in_stock: Number(row.in_stock ?? 1) === 1,
    gender: (row.gender as ProductGender) || "UNISEX",
    age_group: (row.age_group as ProductAgeGroup) || "KIDS",
    season_tags: Array.isArray(seasonsRaw) && seasonsRaw.length > 0 ? seasonsRaw : ["EVERYDAY"],
    is_new_arrival: Number(row.is_new_arrival ?? 1) === 1,
    is_featured: Number(row.is_featured ?? 0) === 1,
    weight_kg: Number(row.weight_kg ?? 0.5) > 0 ? Number(row.weight_kg) : 0.5,
    care_notes: String(row.care_notes || ""),
    gallery_images: galleryImages,
    created_at: String(row.created_at),
  };
}

export interface PublicStoreFilters {
  category?: string;
  age_group?: string;
  gender?: string;
  season?: string;
  size?: string;
  search?: string;
  new_only?: boolean;
  in_stock_only?: boolean;
  sort?: "newest" | "price_asc" | "price_desc";
}

export function getPublicStorePayload(filters?: PublicStoreFilters): PublicStorePayload {
  const db = getDb();
  const s = getRawSettings();

  const productRows = db
    .prepare("SELECT * FROM products WHERE status = 'ACTIVE' ORDER BY id DESC")
    .all() as unknown as Array<Record<string, unknown>>;

  const creativeRows = db
    .prepare(
      `
      SELECT
        c.id, c.product_id, c.format, c.ugc_type, c.hook, c.image_path, c.video_path,
        p.name AS product_name
      FROM creatives c
      JOIN products p ON p.id = c.product_id
      WHERE c.status IN ('READY', 'LAUNCHED')
        AND p.status = 'ACTIVE'
        AND (c.image_path IS NOT NULL OR c.video_path IS NOT NULL)
      ORDER BY c.id DESC
    `
    )
    .all() as unknown as Array<{
    id: number;
    product_id: number;
    format: PublicStoreLookbookItem["format"];
    ugc_type: UgcContentType | null;
    hook: string;
    image_path: string | null;
    video_path: string | null;
    product_name: string;
  }>;

  const galleryByProduct = new Map<number, string[]>();
  for (const c of creativeRows) {
    if (!c.image_path) continue;
    const list = galleryByProduct.get(c.product_id) ?? [];
    if (!list.includes(c.image_path)) list.push(c.image_path);
    galleryByProduct.set(c.product_id, list);
  }

  const allProducts = productRows.map((row) =>
    hydratePublicProduct(row, galleryByProduct.get(Number(row.id)) ?? [])
  );

  let products = [...allProducts];
  if (filters) {
    if (filters.category && filters.category !== "ALL") {
      const catLow = filters.category.toLowerCase();
      products = products.filter((p) => p.category.toLowerCase() === catLow);
    }
    if (filters.age_group && filters.age_group !== "ALL") {
      products = products.filter((p) => p.age_group === filters.age_group || p.age_group === "ALL");
    }
    if (filters.gender && filters.gender !== "ALL") {
      products = products.filter((p) => p.gender === filters.gender || p.gender === "UNISEX");
    }
    if (filters.season && filters.season !== "ALL") {
      products = products.filter((p) => p.season_tags.includes(filters.season as SeasonTag));
    }
    if (filters.size && filters.size !== "ALL") {
      products = products.filter((p) => p.sizes.includes(filters.size!));
    }
    if (filters.new_only) {
      products = products.filter((p) => p.is_new_arrival);
    }
    if (filters.in_stock_only) {
      products = products.filter((p) => p.in_stock);
    }
    if (filters.search?.trim()) {
      const q = filters.search.trim().toLowerCase();
      products = products.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.selling_points.toLowerCase().includes(q)
      );
    }
    if (filters.sort === "price_asc") {
      products.sort((a, b) => a.price_cents - b.price_cents);
    } else if (filters.sort === "price_desc") {
      products.sort((a, b) => b.price_cents - a.price_cents);
    }
  }

  const categories = Array.from(
    new Set(allProducts.map((p) => p.category).filter(Boolean))
  ).sort((a, b) => a.localeCompare(b));

  const new_arrivals = allProducts.filter((p) => p.is_new_arrival).slice(0, 8);
  const latest_arrivals = allProducts.slice(0, 8);

  const lookbook: PublicStoreLookbookItem[] = creativeRows.slice(0, 8).map((c) => ({
    id: c.id,
    product_id: c.product_id,
    product_name: c.product_name,
    format: c.format,
    ugc_type: c.ugc_type ?? null,
    hook: c.hook,
    image_path: c.image_path,
    video_path: c.video_path,
  }));

  const publicCats = new Set<BrandKnowledgeCategory>([
    "SIZING_GUIDE",
    "SHIPPING_POLICY",
    "PAYMENT_INFO",
    "OFFER_PROMO",
  ]);
  const policies = listBrandKnowledge()
    .filter((k) => publicCats.has(k.category))
    .map((k) => ({
      id: k.id,
      category: k.category,
      title: k.title,
      content: k.content,
    }));

  return {
    brand: {
      brand_name: s.brand_name || "Julz Kiddies",
      brand_description: s.brand_description,
      brand_logo_path: s.brand_logo_path ?? null,
      brand_primary_color: s.brand_primary_color || "#1c1917",
      whatsapp_number: s.whatsapp_number ?? "",
      currency: s.currency || "NGN",
      payment_instructions: s.closer_payment_instructions || "",
      store_pickup_city: s.store_pickup_city || "Ikeja",
      store_pickup_state: s.store_pickup_state || "Lagos",
      tship_enabled: true,
      support_email: s.support_email || "orders@julzkiddies.com",
      store_address: s.store_address || "",
      store_hours: s.store_hours || "Mon–Sat · 9:00 AM – 6:00 PM",
      instagram_url: s.instagram_url || "",
      facebook_url: s.facebook_url || "",
      tiktok_url: s.tiktok_url || "",
      paystack_enabled: Boolean(
        s.paystack_secret_key?.trim() ||
          process.env.PAYSTACK_SECRET_KEY?.trim() ||
          s.execution_mode !== "LIVE"
      ),
      paystack_public_key:
        s.paystack_public_key?.trim() || process.env.PAYSTACK_PUBLIC_KEY?.trim() || "",
      meta_pixel_id: s.meta_pixel_id?.trim() || "",
    },
    active_season: detectActiveSeasonBanner(),
    products,
    new_arrivals,
    latest_arrivals,
    categories,
    lookbook,
    policies,
  };
}

export function getPublicProductById(id: number): PublicStoreProduct | null {
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM products WHERE id = ? AND status = 'ACTIVE'")
    .get(id) as unknown as Record<string, unknown> | undefined;
  if (!row) return null;

  const creativeImgs = db
    .prepare(
      `
      SELECT image_path FROM creatives
      WHERE product_id = ? AND status IN ('READY', 'LAUNCHED') AND image_path IS NOT NULL
      ORDER BY id DESC LIMIT 6
    `
    )
    .all(id) as Array<{ image_path: string }>;

  return hydratePublicProduct(
    row,
    creativeImgs.map((c) => c.image_path)
  );
}

function hydrateStoreOrder(row: Record<string, unknown>): StoreOrder {
  return {
    id: Number(row.id),
    order_ref: String(row.order_ref),
    ad_id: row.ad_id !== null && row.ad_id !== undefined ? Number(row.ad_id) : null,
    customer_name: String(row.customer_name || ""),
    customer_email: String(row.customer_email || ""),
    customer_phone: String(row.customer_phone || ""),
    customer_handle: String(row.customer_handle || ""),
    delivery_address: String(row.delivery_address || ""),
    delivery_city: String(row.delivery_city || ""),
    delivery_state: String(row.delivery_state || ""),
    delivery_country: String(row.delivery_country || "NG"),
    order_source: (row.order_source as StoreOrder["order_source"]) || "WEBSITE",
    payment_method: String(row.payment_method || "BANK_TRANSFER"),
    items: safeJsonParse<StoreOrderItem[]>(row.items_json as string | null, []),
    shipping_fee_cents: Number(row.shipping_fee_cents || 0),
    carrier_name: String(row.carrier_name || ""),
    tship_rate_id: (row.tship_rate_id as string | null) ?? null,
    tship_parcel_id: (row.tship_parcel_id as string | null) ?? null,
    tship_delivery_address_id: (row.tship_delivery_address_id as string | null) ?? null,
    tship_shipment_id: (row.tship_shipment_id as string | null) ?? null,
    tracking_number: (row.tracking_number as string | null) ?? null,
    shipping_status: (row.shipping_status as ShippingStatus) || "NOT_BOOKED",
    total_cents: Number(row.total_cents || 0),
    status: (row.status as StoreOrderStatus) || "PENDING_PAYMENT",
    paystack_reference: (row.paystack_reference as string | null) ?? null,
    paid_at: (row.paid_at as string | null) ?? null,
    utm_source: String(row.utm_source || ""),
    utm_medium: String(row.utm_medium || ""),
    utm_campaign: String(row.utm_campaign || ""),
    utm_content: String(row.utm_content || ""),
    fbclid: String(row.fbclid || ""),
    fbp: String(row.fbp || ""),
    fbc: String(row.fbc || ""),
    event_id: String(row.event_id || ""),
    survey_source: String(row.survey_source || ""),
    survey_note: String(row.survey_note || ""),
    payment_fee_cents: Number(row.payment_fee_cents || 0),
    cogs_cents: Number(row.cogs_cents || 0),
    customer_user_id: (row.customer_user_id as string | null) ?? null,
    conversation_id:
      row.conversation_id !== null && row.conversation_id !== undefined
        ? Number(row.conversation_id)
        : null,
    sales_order_id:
      row.sales_order_id !== null && row.sales_order_id !== undefined
        ? Number(row.sales_order_id)
        : null,
    notes: String(row.notes || ""),
    created_at: String(row.created_at),
  };
}

export function createStoreOrder(params: {
  order_ref: string;
  ad_id?: number | null;
  customer_name: string;
  customer_email?: string;
  customer_phone: string;
  customer_handle?: string;
  delivery_address: string;
  delivery_city?: string;
  delivery_state?: string;
  delivery_country?: string;
  order_source?: StoreOrder["order_source"];
  payment_method: string;
  items: StoreOrderItem[];
  shipping_fee_cents?: number;
  carrier_name?: string;
  tship_rate_id?: string | null;
  tship_parcel_id?: string | null;
  tship_delivery_address_id?: string | null;
  total_cents: number;
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_content?: string;
  fbclid?: string;
  fbp?: string;
  fbc?: string;
  event_id?: string;
  payment_fee_cents?: number;
  cogs_cents?: number;
  customer_user_id?: string | null;
  conversation_id?: number | null;
  notes?: string;
}): StoreOrder {
  const db = getDb();
  const info = db
    .prepare(
      `
      INSERT INTO store_orders (
        order_ref, ad_id, customer_name, customer_email, customer_phone, customer_handle,
        delivery_address, delivery_city, delivery_state, delivery_country, order_source,
        payment_method, items_json, shipping_fee_cents, carrier_name,
        tship_rate_id, tship_parcel_id, tship_delivery_address_id,
        total_cents, status, utm_source, utm_medium, utm_campaign, utm_content,
        fbclid, fbp, fbc, event_id, payment_fee_cents, cogs_cents,
        customer_user_id, conversation_id, notes
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING_PAYMENT', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `
    )
    .run(
      params.order_ref,
      params.ad_id ?? null,
      params.customer_name.trim(),
      (params.customer_email || "").trim(),
      params.customer_phone.trim(),
      (params.customer_handle || "").trim(),
      params.delivery_address.trim(),
      (params.delivery_city || "").trim(),
      (params.delivery_state || "").trim(),
      (params.delivery_country || "NG").trim(),
      params.order_source ?? "WEBSITE",
      params.payment_method,
      JSON.stringify(params.items),
      params.shipping_fee_cents ?? 0,
      (params.carrier_name || "").trim(),
      params.tship_rate_id ?? null,
      params.tship_parcel_id ?? null,
      params.tship_delivery_address_id ?? null,
      params.total_cents,
      (params.utm_source || "").trim(),
      (params.utm_medium || "").trim(),
      (params.utm_campaign || "").trim(),
      (params.utm_content || "").trim(),
      (params.fbclid || "").trim(),
      (params.fbp || "").trim(),
      (params.fbc || "").trim(),
      (params.event_id || "").trim(),
      params.payment_fee_cents ?? 0,
      params.cogs_cents ?? 0,
      params.customer_user_id ?? null,
      params.conversation_id ?? null,
      (params.notes || "").trim()
    );
  return getStoreOrderById(Number(info.lastInsertRowid))!;
}

export function listStoreOrders(limit = 100): StoreOrder[] {
  const rows = getDb()
    .prepare("SELECT * FROM store_orders ORDER BY id DESC LIMIT ?")
    .all(limit) as unknown as Array<Record<string, unknown>>;
  return rows.map(hydrateStoreOrder);
}

export function getStoreOrderById(id: number): StoreOrder | null {
  const row = getDb()
    .prepare("SELECT * FROM store_orders WHERE id = ?")
    .get(id) as unknown as Record<string, unknown> | undefined;
  return row ? hydrateStoreOrder(row) : null;
}

export function updateStoreOrderStatus(
  id: number,
  patch: Partial<{
    status: StoreOrderStatus;
    sales_order_id: number | null;
    conversation_id: number | null;
    tship_shipment_id: string | null;
    tracking_number: string | null;
    shipping_status: ShippingStatus;
    paystack_reference: string | null;
    paid_at: string | null;
  }>
): StoreOrder | null {
  const cur = getStoreOrderById(id);
  if (!cur) return null;
  getDb()
    .prepare(
      `UPDATE store_orders SET
        status = ?, sales_order_id = ?, conversation_id = ?,
        tship_shipment_id = ?, tracking_number = ?, shipping_status = ?,
        paystack_reference = ?, paid_at = ?
      WHERE id = ?`
    )
    .run(
      patch.status ?? cur.status,
      patch.sales_order_id !== undefined ? patch.sales_order_id : cur.sales_order_id,
      patch.conversation_id !== undefined ? patch.conversation_id : cur.conversation_id,
      patch.tship_shipment_id !== undefined ? patch.tship_shipment_id : cur.tship_shipment_id,
      patch.tracking_number !== undefined ? patch.tracking_number : cur.tracking_number,
      patch.shipping_status ?? cur.shipping_status,
      patch.paystack_reference !== undefined ? patch.paystack_reference : cur.paystack_reference,
      patch.paid_at !== undefined ? patch.paid_at : cur.paid_at,
      id
    );
  return getStoreOrderById(id);
}

export function findStoreOrderByPaystackRef(ref: string): StoreOrder | null {
  const q = ref.trim();
  if (!q) return null;
  const row = getDb()
    .prepare("SELECT * FROM store_orders WHERE LOWER(COALESCE(paystack_reference, '')) = LOWER(?) LIMIT 1")
    .get(q) as unknown as Record<string, unknown> | undefined;
  return row ? hydrateStoreOrder(row) : null;
}

// === Kid Models ===
export function listKidModels(): KidModel[] {
  const rows = getDb()
    .prepare("SELECT * FROM kid_models ORDER BY id DESC")
    .all() as unknown as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    id: Number(r.id),
    name: String(r.name),
    age_range: String(r.age_range || "5-6Y"),
    gender: (r.gender as ProductGender) || "UNISEX",
    notes: String(r.notes || ""),
    image_path: String(r.image_path),
    active: Number(r.active ?? 1) === 1,
    created_at: String(r.created_at),
  }));
}

export function getKidModelById(id: number): KidModel | null {
  return listKidModels().find((m) => m.id === id) ?? null;
}

export function createKidModel(params: {
  name: string;
  age_range?: string;
  gender?: ProductGender;
  notes?: string;
  image_path: string;
}): KidModel {
  const info = getDb()
    .prepare(
      "INSERT INTO kid_models (name, age_range, gender, notes, image_path, active) VALUES (?, ?, ?, ?, ?, 1)"
    )
    .run(
      params.name.trim(),
      (params.age_range || "5-6Y").trim(),
      params.gender ?? "UNISEX",
      (params.notes || "").trim(),
      params.image_path
    );
  return getKidModelById(Number(info.lastInsertRowid))!;
}

export function deleteKidModel(id: number): void {
  getDb().prepare("DELETE FROM kid_models WHERE id = ?").run(id);
}

// === Approval Queue ===
function hydrateApprovalItem(row: Record<string, unknown>): ApprovalQueueItem {
  return {
    id: Number(row.id),
    item_type: row.item_type as ApprovalItemType,
    status: row.status as ApprovalStatus,
    title: String(row.title),
    summary: String(row.summary || ""),
    reason: String(row.reason || ""),
    season_tag: String(row.season_tag || ""),
    product_id: row.product_id !== null && row.product_id !== undefined ? Number(row.product_id) : null,
    creative_id: row.creative_id !== null && row.creative_id !== undefined ? Number(row.creative_id) : null,
    organic_post_id:
      row.organic_post_id !== null && row.organic_post_id !== undefined ? Number(row.organic_post_id) : null,
    proposed_budget_cents: Number(row.proposed_budget_cents || 0),
    channels: safeJsonParse<string[]>(row.channels_json as string | null, ["INSTAGRAM", "FACEBOOK"]),
    payload_json: (row.payload_json as string | null) ?? null,
    feedback_note: String(row.feedback_note || ""),
    decided_at: (row.decided_at as string | null) ?? null,
    created_at: String(row.created_at),
    product_name: (row.product_name as string | null) ?? null,
    preview_image_path: (row.preview_image_path as string | null) ?? null,
  };
}

export function listApprovalQueue(status?: ApprovalStatus): ApprovalQueueItem[] {
  const baseSql = `
    SELECT
      aq.*,
      p.name AS product_name,
      COALESCE(c.image_path, op.image_path, p.image_path) AS preview_image_path
    FROM approval_queue aq
    LEFT JOIN products p ON p.id = aq.product_id
    LEFT JOIN creatives c ON c.id = aq.creative_id
    LEFT JOIN organic_posts op ON op.id = aq.organic_post_id
  `;
  const rows = (
    status
      ? getDb().prepare(`${baseSql} WHERE aq.status = ? ORDER BY aq.id DESC LIMIT 100`).all(status)
      : getDb()
          .prepare(
            `${baseSql} ORDER BY CASE aq.status WHEN 'PENDING' THEN 0 WHEN 'APPROVED' THEN 1 ELSE 2 END, aq.id DESC LIMIT 100`
          )
          .all()
  ) as unknown as Array<Record<string, unknown>>;
  return rows.map(hydrateApprovalItem);
}

export function getApprovalItemById(id: number): ApprovalQueueItem | null {
  return listApprovalQueue().find((a) => a.id === id) ?? null;
}

export function createApprovalItem(params: {
  item_type: ApprovalItemType;
  title: string;
  summary: string;
  reason: string;
  season_tag?: string;
  product_id?: number | null;
  creative_id?: number | null;
  organic_post_id?: number | null;
  proposed_budget_cents?: number;
  channels?: string[];
  payload?: unknown;
}): ApprovalQueueItem {
  const info = getDb()
    .prepare(
      `
      INSERT INTO approval_queue (
        item_type, status, title, summary, reason, season_tag,
        product_id, creative_id, organic_post_id, proposed_budget_cents,
        channels_json, payload_json
      )
      VALUES (?, 'PENDING', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `
    )
    .run(
      params.item_type,
      params.title,
      params.summary,
      params.reason,
      params.season_tag || "",
      params.product_id ?? null,
      params.creative_id ?? null,
      params.organic_post_id ?? null,
      params.proposed_budget_cents ?? 0,
      JSON.stringify(params.channels ?? ["INSTAGRAM", "FACEBOOK"]),
      params.payload !== undefined ? JSON.stringify(params.payload) : null
    );
  return getApprovalItemById(Number(info.lastInsertRowid))!;
}

export function updateApprovalItem(
  id: number,
  patch: Partial<{ status: ApprovalStatus; feedback_note: string; decided_at: string }>
): ApprovalQueueItem | null {
  const cur = getApprovalItemById(id);
  if (!cur) return null;
  getDb()
    .prepare(
      "UPDATE approval_queue SET status = ?, feedback_note = ?, decided_at = ? WHERE id = ?"
    )
    .run(
      patch.status ?? cur.status,
      patch.feedback_note ?? cur.feedback_note,
      patch.decided_at ?? cur.decided_at ?? new Date().toISOString(),
      id
    );
  return getApprovalItemById(id);
}

export function countPendingApprovals(): number {
  const row = getDb()
    .prepare("SELECT COUNT(*) AS cnt FROM approval_queue WHERE status = 'PENDING'")
    .get() as { cnt: number };
  return Number(row.cnt || 0);
}

// === Grounded Project Memory ===
export function logProjectMemory(params: {
  category: ProjectMemoryCategory;
  title: string;
  detail: string;
  metadata?: unknown;
}): ProjectMemoryEntry {
  const info = getDb()
    .prepare(
      "INSERT INTO project_memory (category, title, detail, metadata_json) VALUES (?, ?, ?, ?)"
    )
    .run(
      params.category,
      params.title.trim().slice(0, 160),
      params.detail.trim(),
      params.metadata !== undefined ? JSON.stringify(params.metadata) : null
    );
  return getDb()
    .prepare("SELECT * FROM project_memory WHERE id = ?")
    .get(Number(info.lastInsertRowid)) as unknown as ProjectMemoryEntry;
}

export function listProjectMemory(
  limit = 80,
  category?: ProjectMemoryCategory
): ProjectMemoryEntry[] {
  if (category) {
    return getDb()
      .prepare(
        "SELECT * FROM project_memory WHERE category = ? ORDER BY id DESC LIMIT ?"
      )
      .all(category, limit) as unknown as ProjectMemoryEntry[];
  }
  return getDb()
    .prepare("SELECT * FROM project_memory ORDER BY id DESC LIMIT ?")
    .all(limit) as unknown as ProjectMemoryEntry[];
}

// === Users & Auth Helpers ===
function hydrateUser(row: Record<string, unknown>): AppUser {
  return {
    id: Number(row.id),
    email: String(row.email),
    full_name: String(row.full_name || ""),
    phone: String(row.phone || ""),
    role: row.role === "admin" ? "admin" : "customer",
    default_address: String(row.default_address || ""),
    default_city: String(row.default_city || ""),
    default_state: String(row.default_state || ""),
    supabase_user_id: (row.supabase_user_id as string | null) ?? null,
    created_at: String(row.created_at),
  };
}

export function getUserById(id: number): AppUser | null {
  const row = getDb()
    .prepare("SELECT * FROM users WHERE id = ?")
    .get(id) as unknown as Record<string, unknown> | undefined;
  return row ? hydrateUser(row) : null;
}

export function getUserWithPasswordByEmail(
  email: string
): (AppUser & { password_hash: string }) | null {
  const row = getDb()
    .prepare("SELECT * FROM users WHERE LOWER(email) = LOWER(?) LIMIT 1")
    .get(email.trim()) as unknown as Record<string, unknown> | undefined;
  if (!row) return null;
  return { ...hydrateUser(row), password_hash: String(row.password_hash) };
}

export function countAdminUsers(): number {
  const row = getDb()
    .prepare("SELECT COUNT(*) AS cnt FROM users WHERE role = 'admin'")
    .get() as { cnt: number };
  return Number(row.cnt || 0);
}

export function createUser(params: {
  email: string;
  password_hash: string;
  full_name: string;
  phone?: string;
  role: "admin" | "customer";
  supabase_user_id?: string | null;
}): AppUser {
  const info = getDb()
    .prepare(
      `INSERT INTO users (email, password_hash, full_name, phone, role, supabase_user_id)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(
      params.email.trim().toLowerCase(),
      params.password_hash,
      params.full_name.trim(),
      (params.phone || "").trim(),
      params.role,
      params.supabase_user_id ?? null
    );
  return getUserById(Number(info.lastInsertRowid))!;
}

export function listOrdersForCustomer(
  customerUserId: number,
  email: string
): StoreOrder[] {
  const rows = getDb()
    .prepare(
      `SELECT * FROM store_orders
       WHERE customer_user_id = ? OR (LOWER(customer_email) = LOWER(?) AND customer_email != '')
       ORDER BY id DESC LIMIT 100`
    )
    .all(String(customerUserId), email.trim()) as unknown as Array<Record<string, unknown>>;
  return rows.map(hydrateStoreOrder);
}

export function findStoreOrderByRefOrTracking(query: string): StoreOrder | null {
  const q = query.trim();
  if (!q) return null;
  const row = getDb()
    .prepare(
      `SELECT * FROM store_orders
       WHERE LOWER(order_ref) = LOWER(?)
          OR LOWER(COALESCE(tracking_number, '')) = LOWER(?)
          OR LOWER(COALESCE(tship_shipment_id, '')) = LOWER(?)
       LIMIT 1`
    )
    .get(q, q, q) as unknown as Record<string, unknown> | undefined;
  return row ? hydrateStoreOrder(row) : null;
}

// === Storefront Funnel Events (CAPI + First-Party Analytics) ===
export function recordStoreEvent(params: {
  session_id: string;
  event_name: StoreEventRecord["event_name"];
  event_id: string;
  product_id?: number | null;
  value_cents?: number;
  currency?: string;
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_content?: string;
  fbclid?: string;
  fbp?: string;
  fbc?: string;
  page_url?: string;
  capi_sent?: boolean;
}): StoreEventRecord {
  const info = getDb()
    .prepare(
      `INSERT INTO store_events (
        session_id, event_name, event_id, product_id, value_cents, currency,
        utm_source, utm_medium, utm_campaign, utm_content, fbclid, fbp, fbc, page_url, capi_sent
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      params.session_id || "",
      params.event_name,
      params.event_id,
      params.product_id ?? null,
      params.value_cents ?? 0,
      params.currency || "NGN",
      params.utm_source || "",
      params.utm_medium || "",
      params.utm_campaign || "",
      params.utm_content || "",
      params.fbclid || "",
      params.fbp || "",
      params.fbc || "",
      params.page_url || "",
      params.capi_sent ? 1 : 0
    );
  const row = getDb()
    .prepare("SELECT * FROM store_events WHERE id = ?")
    .get(Number(info.lastInsertRowid)) as unknown as Record<string, unknown>;
  return {
    id: Number(row.id),
    session_id: String(row.session_id || ""),
    event_name: row.event_name as StoreEventRecord["event_name"],
    event_id: String(row.event_id || ""),
    product_id: row.product_id !== null && row.product_id !== undefined ? Number(row.product_id) : null,
    value_cents: Number(row.value_cents || 0),
    currency: String(row.currency || "NGN"),
    utm_source: String(row.utm_source || ""),
    utm_medium: String(row.utm_medium || ""),
    utm_campaign: String(row.utm_campaign || ""),
    utm_content: String(row.utm_content || ""),
    fbclid: String(row.fbclid || ""),
    fbp: String(row.fbp || ""),
    fbc: String(row.fbc || ""),
    page_url: String(row.page_url || ""),
    capi_sent: Number(row.capi_sent || 0) === 1,
    created_at: String(row.created_at),
  };
}

export function listStoreEvents(limit = 500): StoreEventRecord[] {
  const rows = getDb()
    .prepare("SELECT * FROM store_events ORDER BY id DESC LIMIT ?")
    .all(limit) as unknown as Array<Record<string, unknown>>;
  return rows.map((row) => ({
    id: Number(row.id),
    session_id: String(row.session_id || ""),
    event_name: row.event_name as StoreEventRecord["event_name"],
    event_id: String(row.event_id || ""),
    product_id: row.product_id !== null && row.product_id !== undefined ? Number(row.product_id) : null,
    value_cents: Number(row.value_cents || 0),
    currency: String(row.currency || "NGN"),
    utm_source: String(row.utm_source || ""),
    utm_medium: String(row.utm_medium || ""),
    utm_campaign: String(row.utm_campaign || ""),
    utm_content: String(row.utm_content || ""),
    fbclid: String(row.fbclid || ""),
    fbp: String(row.fbp || ""),
    fbc: String(row.fbc || ""),
    page_url: String(row.page_url || ""),
    capi_sent: Number(row.capi_sent || 0) === 1,
    created_at: String(row.created_at),
  }));
}

// === Abandoned Carts ===
function hydrateAbandonedCart(row: Record<string, unknown>): AbandonedCartRecord {
  return {
    id: Number(row.id),
    session_id: String(row.session_id),
    customer_name: String(row.customer_name || ""),
    customer_email: String(row.customer_email || ""),
    customer_phone: String(row.customer_phone || ""),
    items: safeJsonParse<StoreOrderItem[]>(row.items_json as string | null, []),
    subtotal_cents: Number(row.subtotal_cents || 0),
    utm_source: String(row.utm_source || ""),
    utm_campaign: String(row.utm_campaign || ""),
    status: (row.status as AbandonedCartRecord["status"]) || "OPEN",
    recovery_sent_at: (row.recovery_sent_at as string | null) ?? null,
    recovered_order_ref: (row.recovered_order_ref as string | null) ?? null,
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

export function upsertAbandonedCart(params: {
  session_id: string;
  customer_name?: string;
  customer_email?: string;
  customer_phone?: string;
  items: StoreOrderItem[];
  subtotal_cents: number;
  utm_source?: string;
  utm_campaign?: string;
}): AbandonedCartRecord {
  const db = getDb();
  db.prepare(
    `INSERT INTO abandoned_carts (
      session_id, customer_name, customer_email, customer_phone,
      items_json, subtotal_cents, utm_source, utm_campaign, status, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'OPEN', datetime('now'))
    ON CONFLICT(session_id) DO UPDATE SET
      customer_name = CASE WHEN excluded.customer_name != '' THEN excluded.customer_name ELSE abandoned_carts.customer_name END,
      customer_email = CASE WHEN excluded.customer_email != '' THEN excluded.customer_email ELSE abandoned_carts.customer_email END,
      customer_phone = CASE WHEN excluded.customer_phone != '' THEN excluded.customer_phone ELSE abandoned_carts.customer_phone END,
      items_json = excluded.items_json,
      subtotal_cents = excluded.subtotal_cents,
      utm_source = CASE WHEN excluded.utm_source != '' THEN excluded.utm_source ELSE abandoned_carts.utm_source END,
      utm_campaign = CASE WHEN excluded.utm_campaign != '' THEN excluded.utm_campaign ELSE abandoned_carts.utm_campaign END,
      status = CASE WHEN abandoned_carts.status = 'RECOVERED' THEN 'RECOVERED' ELSE 'OPEN' END,
      updated_at = datetime('now')`
  ).run(
    params.session_id.trim(),
    (params.customer_name || "").trim(),
    (params.customer_email || "").trim(),
    (params.customer_phone || "").trim(),
    JSON.stringify(params.items),
    params.subtotal_cents,
    (params.utm_source || "").trim(),
    (params.utm_campaign || "").trim()
  );
  const row = db
    .prepare("SELECT * FROM abandoned_carts WHERE session_id = ?")
    .get(params.session_id.trim()) as unknown as Record<string, unknown>;
  return hydrateAbandonedCart(row);
}

export function markAbandonedCartRecovered(params: {
  session_id?: string;
  customer_phone?: string;
  order_ref: string;
}): void {
  const db = getDb();
  if (params.session_id?.trim()) {
    db.prepare(
      `UPDATE abandoned_carts
       SET status = 'RECOVERED', recovered_order_ref = ?, updated_at = datetime('now')
       WHERE session_id = ? AND status = 'OPEN'`
    ).run(params.order_ref, params.session_id.trim());
  }
  if (params.customer_phone?.trim()) {
    db.prepare(
      `UPDATE abandoned_carts
       SET status = 'RECOVERED', recovered_order_ref = ?, updated_at = datetime('now')
       WHERE customer_phone = ? AND status = 'OPEN'`
    ).run(params.order_ref, params.customer_phone.trim());
  }
}

export function markAbandonedCartRecoverySent(id: number): AbandonedCartRecord | null {
  const db = getDb();
  db.prepare(
    "UPDATE abandoned_carts SET recovery_sent_at = datetime('now'), updated_at = datetime('now') WHERE id = ?"
  ).run(id);
  const row = db
    .prepare("SELECT * FROM abandoned_carts WHERE id = ?")
    .get(id) as unknown as Record<string, unknown> | undefined;
  return row ? hydrateAbandonedCart(row) : null;
}

export function getAbandonedCartById(id: number): AbandonedCartRecord | null {
  const row = getDb()
    .prepare("SELECT * FROM abandoned_carts WHERE id = ?")
    .get(id) as unknown as Record<string, unknown> | undefined;
  return row ? hydrateAbandonedCart(row) : null;
}

export function listAbandonedCarts(limit = 100): AbandonedCartRecord[] {
  const rows = getDb()
    .prepare("SELECT * FROM abandoned_carts ORDER BY CASE status WHEN 'OPEN' THEN 0 ELSE 1 END, updated_at DESC LIMIT ?")
    .all(limit) as unknown as Array<Record<string, unknown>>;
  return rows.map(hydrateAbandonedCart);
}

// === Post-Purchase Survey ===
export function saveStoreOrderSurvey(params: {
  order_ref: string;
  survey_source: string;
  survey_note?: string;
}): StoreOrder | null {
  const db = getDb();
  db.prepare(
    "UPDATE store_orders SET survey_source = ?, survey_note = ? WHERE LOWER(order_ref) = LOWER(?)"
  ).run(
    params.survey_source.trim().slice(0, 80),
    (params.survey_note || "").trim().slice(0, 400),
    params.order_ref.trim()
  );
  return findStoreOrderByRefOrTracking(params.order_ref);
}

// === Product Reviews ===
export function createProductReview(params: {
  product_id: number;
  order_ref?: string;
  customer_name: string;
  rating: number;
  title?: string;
  body: string;
  verified_purchase?: boolean;
}): ProductReview {
  const info = getDb()
    .prepare(
      `INSERT INTO product_reviews (product_id, order_ref, customer_name, rating, title, body, verified_purchase, approved)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1)`
    )
    .run(
      params.product_id,
      (params.order_ref || "").trim(),
      params.customer_name.trim().slice(0, 80),
      Math.max(1, Math.min(5, Math.round(params.rating))),
      (params.title || "").trim().slice(0, 120),
      params.body.trim().slice(0, 1000),
      params.verified_purchase ? 1 : 0
    );
  const row = getDb()
    .prepare(
      `SELECT r.*, p.name AS product_name
       FROM product_reviews r
       LEFT JOIN products p ON p.id = r.product_id
       WHERE r.id = ?`
    )
    .get(Number(info.lastInsertRowid)) as unknown as Record<string, unknown>;
  return {
    id: Number(row.id),
    product_id: Number(row.product_id),
    order_ref: String(row.order_ref || ""),
    customer_name: String(row.customer_name),
    rating: Number(row.rating || 5),
    title: String(row.title || ""),
    body: String(row.body || ""),
    verified_purchase: Number(row.verified_purchase || 0) === 1,
    approved: Number(row.approved ?? 1) === 1,
    created_at: String(row.created_at),
    product_name: (row.product_name as string | undefined) ?? undefined,
  };
}

export function listProductReviews(productId?: number, limit = 50): ProductReview[] {
  const rows = (
    productId
      ? getDb()
          .prepare(
            `SELECT r.*, p.name AS product_name
             FROM product_reviews r
             LEFT JOIN products p ON p.id = r.product_id
             WHERE r.product_id = ? AND r.approved = 1
             ORDER BY r.id DESC LIMIT ?`
          )
          .all(productId, limit)
      : getDb()
          .prepare(
            `SELECT r.*, p.name AS product_name
             FROM product_reviews r
             LEFT JOIN products p ON p.id = r.product_id
             WHERE r.approved = 1
             ORDER BY r.id DESC LIMIT ?`
          )
          .all(limit)
  ) as unknown as Array<Record<string, unknown>>;
  return rows.map((row) => ({
    id: Number(row.id),
    product_id: Number(row.product_id),
    order_ref: String(row.order_ref || ""),
    customer_name: String(row.customer_name),
    rating: Number(row.rating || 5),
    title: String(row.title || ""),
    body: String(row.body || ""),
    verified_purchase: Number(row.verified_purchase || 0) === 1,
    approved: Number(row.approved ?? 1) === 1,
    created_at: String(row.created_at),
    product_name: (row.product_name as string | undefined) ?? undefined,
  }));
}

// === Voice-of-Customer (VoC) Insights ===
export function replaceVocInsights(
  items: Array<{
    source_type: VocInsight["source_type"];
    theme: string;
    customer_quote: string;
    frequency_count: number;
    recommended_hook: string;
  }>
): VocInsight[] {
  const db = getDb();
  db.prepare("DELETE FROM voc_insights").run();
  const stmt = db.prepare(
    `INSERT INTO voc_insights (source_type, theme, customer_quote, frequency_count, recommended_hook)
     VALUES (?, ?, ?, ?, ?)`
  );
  for (const item of items) {
    stmt.run(
      item.source_type,
      item.theme.trim().slice(0, 140),
      item.customer_quote.trim().slice(0, 300),
      Math.max(1, Math.round(item.frequency_count || 1)),
      item.recommended_hook.trim().slice(0, 300)
    );
  }
  return listVocInsights(20);
}

export function listVocInsights(limit = 20): VocInsight[] {
  const rows = getDb()
    .prepare("SELECT * FROM voc_insights ORDER BY frequency_count DESC, id DESC LIMIT ?")
    .all(limit) as unknown as Array<Record<string, unknown>>;
  return rows.map((row) => ({
    id: Number(row.id),
    source_type: (row.source_type as VocInsight["source_type"]) || "DM_OBJECTION",
    theme: String(row.theme || ""),
    customer_quote: String(row.customer_quote || ""),
    frequency_count: Number(row.frequency_count || 1),
    recommended_hook: String(row.recommended_hook || ""),
    created_at: String(row.created_at),
  }));
}
