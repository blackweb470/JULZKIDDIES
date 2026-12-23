-- Julz Kiddies — Supabase Postgres 17 Schema Migration
-- Run this SQL in Supabase SQL Editor (Project -> SQL Editor -> New Query)
-- Security: RLS is enabled on EVERY table in public. Public anon read is granted
-- ONLY to safe storefront catalog rows (active products, ready/launched creatives,
-- and public brand knowledge policies). All admin/secret/order tables are strictly
-- server-side only (accessed via SUPABASE_SERVICE_ROLE_KEY).

CREATE TABLE IF NOT EXISTS public.brand_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  brand_name TEXT NOT NULL DEFAULT 'Julz Kiddies',
  brand_voice TEXT NOT NULL DEFAULT 'Warm, stylish, trustworthy children''s fashion voice built around our promise: you don''t have to break the bank to dress your kids well.',
  brand_description TEXT NOT NULL DEFAULT 'You don''t have to break the bank when buying clothes for your kids. Julz Kiddies brings stylish, durable children''s clothes, shoes, and everyday essentials at parent-friendly prices.',
  brand_logo_path TEXT,
  brand_primary_color TEXT NOT NULL DEFAULT '#1c1917',
  whatsapp_number TEXT DEFAULT '',
  support_email TEXT NOT NULL DEFAULT 'orders@julzkiddies.com',
  store_address TEXT NOT NULL DEFAULT '',
  store_hours TEXT NOT NULL DEFAULT 'Mon–Sat · 9:00 AM – 6:00 PM',
  instagram_url TEXT NOT NULL DEFAULT '',
  facebook_url TEXT NOT NULL DEFAULT '',
  tiktok_url TEXT NOT NULL DEFAULT '',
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
  min_ctr_pct DOUBLE PRECISION NOT NULL DEFAULT 1.0,
  max_active_ads INTEGER NOT NULL DEFAULT 6,
  default_destination TEXT NOT NULL DEFAULT 'INSTAGRAM_DIRECT',
  target_countries_json TEXT NOT NULL DEFAULT '["NG"]',
  age_min INTEGER NOT NULL DEFAULT 24,
  age_max INTEGER NOT NULL DEFAULT 45,
  genders_json TEXT NOT NULL DEFAULT '[1,2]',
  gemini_image_model TEXT NOT NULL DEFAULT 'gemini-nano-banana-3',
  gemini_video_model TEXT NOT NULL DEFAULT 'veo-3.1-fast-generate-preview',
  gemini_strategist_model TEXT NOT NULL DEFAULT 'gemini-2.5-flash',
  anthropic_model TEXT NOT NULL DEFAULT 'claude-sonnet-4-5',
  openai_model TEXT NOT NULL DEFAULT 'gpt-4.1',
  higgsfield_base_url TEXT NOT NULL DEFAULT 'https://api.higgsfield.ai',
  higgsfield_image_model TEXT NOT NULL DEFAULT 'higgsfield-ai/soul/v2/standard',
  higgsfield_video_model TEXT NOT NULL DEFAULT 'wan/v2.7/image-to-video',
  default_image_engine TEXT NOT NULL DEFAULT 'HIGGSFIELD',
  default_video_engine TEXT NOT NULL DEFAULT 'HIGGSFIELD',
  agent_routing_json TEXT NOT NULL DEFAULT '{}',
  meta_ad_account_id TEXT,
  meta_page_id TEXT,
  meta_instagram_user_id TEXT,
  meta_api_version TEXT NOT NULL DEFAULT 'v22.0',
  closer_enabled INTEGER NOT NULL DEFAULT 1,
  closer_payment_instructions TEXT NOT NULL DEFAULT '',
  meta_webhook_verify_token TEXT NOT NULL DEFAULT 'starex_verify_token',
  meta_whatsapp_phone_number_id TEXT NOT NULL DEFAULT '',
  meta_pixel_id TEXT NOT NULL DEFAULT '',
  organic_autopilot_enabled INTEGER NOT NULL DEFAULT 0,
  organic_posts_per_day INTEGER NOT NULL DEFAULT 1,
  organic_post_hour_utc INTEGER NOT NULL DEFAULT 15,
  public_base_url TEXT NOT NULL DEFAULT '',
  last_webhook_received_at TIMESTAMPTZ,
  tship_mode TEXT NOT NULL DEFAULT 'SANDBOX',
  tship_pickup_address_id TEXT NOT NULL DEFAULT '',
  tship_packaging_id TEXT NOT NULL DEFAULT '',
  store_pickup_name TEXT NOT NULL DEFAULT 'Julz Kiddies Dispatch',
  store_pickup_email TEXT NOT NULL DEFAULT 'orders@julzkiddies.com',
  store_pickup_phone TEXT NOT NULL DEFAULT '',
  store_pickup_line1 TEXT NOT NULL DEFAULT '',
  store_pickup_city TEXT NOT NULL DEFAULT 'Ikeja',
  store_pickup_state TEXT NOT NULL DEFAULT 'Lagos',
  store_pickup_country TEXT NOT NULL DEFAULT 'NG',
  store_pickup_zip TEXT NOT NULL DEFAULT '100001',
  paystack_public_key TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.products (
  id BIGINT PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Clothes',
  price_display TEXT NOT NULL DEFAULT '$25',
  description TEXT NOT NULL DEFAULT '',
  selling_points TEXT NOT NULL DEFAULT '',
  image_path TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'ACTIVE',
  sizes_json TEXT NOT NULL DEFAULT '["2-3Y","3-4Y","5-6Y","7-8Y"]',
  in_stock INTEGER NOT NULL DEFAULT 1,
  gender TEXT NOT NULL DEFAULT 'UNISEX',
  age_group TEXT NOT NULL DEFAULT 'KIDS',
  season_tags_json TEXT NOT NULL DEFAULT '["EVERYDAY"]',
  is_new_arrival INTEGER NOT NULL DEFAULT 1,
  is_featured INTEGER NOT NULL DEFAULT 0,
  weight_kg DOUBLE PRECISION NOT NULL DEFAULT 0.5,
  care_notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.kid_models (
  id BIGINT PRIMARY KEY,
  name TEXT NOT NULL,
  age_range TEXT NOT NULL DEFAULT '5-6Y',
  gender TEXT NOT NULL DEFAULT 'UNISEX',
  notes TEXT NOT NULL DEFAULT '',
  image_path TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.reference_samples (
  id BIGINT PRIMARY KEY,
  title TEXT NOT NULL,
  source_type TEXT NOT NULL DEFAULT 'UPLOAD',
  source_url TEXT,
  image_path TEXT,
  ugc_type TEXT NOT NULL DEFAULT 'MIRROR_TRY_ON',
  aesthetic_dna TEXT NOT NULL DEFAULT '',
  lighting_notes TEXT NOT NULL DEFAULT '',
  framing_notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.creatives (
  id BIGINT PRIMARY KEY,
  product_id BIGINT NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  kid_model_id BIGINT REFERENCES public.kid_models(id) ON DELETE SET NULL,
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
  parent_creative_id BIGINT,
  hypothesis TEXT NOT NULL DEFAULT '',
  dossier_id BIGINT,
  intelligence_summary TEXT,
  ugc_type TEXT,
  reference_sample_id BIGINT,
  critic_score INTEGER,
  critic_notes TEXT,
  media_engine TEXT,
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.campaigns (
  id BIGINT PRIMARY KEY,
  meta_campaign_id TEXT NOT NULL,
  name TEXT NOT NULL,
  objective TEXT NOT NULL,
  destination TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'ACTIVE',
  mode TEXT NOT NULL DEFAULT 'SIMULATION',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.ads (
  id BIGINT PRIMARY KEY,
  creative_id BIGINT NOT NULL REFERENCES public.creatives(id) ON DELETE CASCADE,
  product_id BIGINT NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  campaign_id BIGINT NOT NULL REFERENCES public.campaigns(id) ON DELETE CASCADE,
  meta_adset_id TEXT NOT NULL,
  meta_creative_id TEXT NOT NULL,
  meta_ad_id TEXT NOT NULL,
  name TEXT NOT NULL,
  destination TEXT NOT NULL,
  format TEXT NOT NULL,
  daily_budget_cents INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'ACTIVE',
  mode TEXT NOT NULL DEFAULT 'SIMULATION',
  last_scaled_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.ad_insights (
  id BIGINT PRIMARY KEY,
  ad_id BIGINT NOT NULL REFERENCES public.ads(id) ON DELETE CASCADE,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  spend_cents INTEGER NOT NULL DEFAULT 0,
  impressions INTEGER NOT NULL DEFAULT 0,
  reach INTEGER NOT NULL DEFAULT 0,
  clicks INTEGER NOT NULL DEFAULT 0,
  ctr DOUBLE PRECISION NOT NULL DEFAULT 0,
  cpc_cents INTEGER NOT NULL DEFAULT 0,
  cpm_cents INTEGER NOT NULL DEFAULT 0,
  conversations_started INTEGER NOT NULL DEFAULT 0,
  cost_per_conversation_cents INTEGER,
  raw_json TEXT
);

CREATE TABLE IF NOT EXISTS public.sales_orders (
  id BIGINT PRIMARY KEY,
  ad_id BIGINT REFERENCES public.ads(id) ON DELETE SET NULL,
  product_id BIGINT REFERENCES public.products(id) ON DELETE SET NULL,
  channel TEXT NOT NULL DEFAULT 'INSTAGRAM_DM',
  customer_handle TEXT NOT NULL DEFAULT '',
  amount_cents INTEGER NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 1,
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.conversations (
  id BIGINT PRIMARY KEY,
  channel TEXT NOT NULL,
  external_thread_id TEXT NOT NULL,
  customer_name TEXT NOT NULL DEFAULT '',
  customer_handle TEXT NOT NULL DEFAULT '',
  referred_meta_ad_id TEXT,
  ad_id BIGINT REFERENCES public.ads(id) ON DELETE SET NULL,
  product_id BIGINT REFERENCES public.products(id) ON DELETE SET NULL,
  stage TEXT NOT NULL DEFAULT 'NEW_LEAD',
  ai_auto_reply INTEGER NOT NULL DEFAULT 1,
  estimated_amount_cents INTEGER NOT NULL DEFAULT 0,
  size_requested TEXT NOT NULL DEFAULT '',
  delivery_address TEXT NOT NULL DEFAULT '',
  order_id BIGINT,
  last_message_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(channel, external_thread_id)
);

CREATE TABLE IF NOT EXISTS public.conversation_messages (
  id BIGINT PRIMARY KEY,
  conversation_id BIGINT NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  direction TEXT NOT NULL,
  sender_type TEXT NOT NULL,
  body TEXT NOT NULL,
  media_url TEXT,
  intent_tag TEXT NOT NULL DEFAULT 'OTHER',
  meta_message_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.store_orders (
  id BIGINT PRIMARY KEY,
  order_ref TEXT NOT NULL UNIQUE,
  ad_id BIGINT REFERENCES public.ads(id) ON DELETE SET NULL,
  customer_name TEXT NOT NULL,
  customer_email TEXT NOT NULL DEFAULT '',
  customer_phone TEXT NOT NULL,
  customer_handle TEXT NOT NULL DEFAULT '',
  delivery_address TEXT NOT NULL,
  delivery_city TEXT NOT NULL DEFAULT '',
  delivery_state TEXT NOT NULL DEFAULT '',
  delivery_country TEXT NOT NULL DEFAULT 'NG',
  order_source TEXT NOT NULL DEFAULT 'WEBSITE',
  payment_method TEXT NOT NULL DEFAULT 'BANK_TRANSFER',
  items_json TEXT NOT NULL,
  shipping_fee_cents INTEGER NOT NULL DEFAULT 0,
  carrier_name TEXT NOT NULL DEFAULT '',
  tship_rate_id TEXT,
  tship_parcel_id TEXT,
  tship_delivery_address_id TEXT,
  tship_shipment_id TEXT,
  tracking_number TEXT,
  shipping_status TEXT NOT NULL DEFAULT 'NOT_BOOKED',
  total_cents INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDING_PAYMENT',
  paystack_reference TEXT,
  paid_at TIMESTAMPTZ,
  customer_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  conversation_id BIGINT REFERENCES public.conversations(id) ON DELETE SET NULL,
  sales_order_id BIGINT REFERENCES public.sales_orders(id) ON DELETE SET NULL,
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.content_pillars (
  id BIGINT PRIMARY KEY,
  name TEXT NOT NULL,
  goal TEXT NOT NULL DEFAULT 'BRAND_AWARENESS',
  description TEXT NOT NULL DEFAULT '',
  target_share_pct INTEGER NOT NULL DEFAULT 20,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.organic_posts (
  id BIGINT PRIMARY KEY,
  pillar_id BIGINT REFERENCES public.content_pillars(id) ON DELETE SET NULL,
  product_id BIGINT REFERENCES public.products(id) ON DELETE SET NULL,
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
  publish_to_facebook INTEGER NOT NULL DEFAULT 1,
  fb_post_id TEXT,
  scheduled_for TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'DRAFT',
  meta_container_id TEXT,
  meta_media_id TEXT,
  reach INTEGER NOT NULL DEFAULT 0,
  likes INTEGER NOT NULL DEFAULT 0,
  comments INTEGER NOT NULL DEFAULT 0,
  saves INTEGER NOT NULL DEFAULT 0,
  shares INTEGER NOT NULL DEFAULT 0,
  error_message TEXT,
  published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.approval_queue (
  id BIGINT PRIMARY KEY,
  item_type TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDING',
  title TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  reason TEXT NOT NULL DEFAULT '',
  season_tag TEXT NOT NULL DEFAULT '',
  product_id BIGINT REFERENCES public.products(id) ON DELETE SET NULL,
  creative_id BIGINT REFERENCES public.creatives(id) ON DELETE SET NULL,
  organic_post_id BIGINT REFERENCES public.organic_posts(id) ON DELETE SET NULL,
  proposed_budget_cents INTEGER NOT NULL DEFAULT 0,
  channels_json TEXT NOT NULL DEFAULT '["INSTAGRAM","FACEBOOK"]',
  payload_json TEXT,
  feedback_note TEXT NOT NULL DEFAULT '',
  decided_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.project_memory (
  id BIGINT PRIMARY KEY,
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  detail TEXT NOT NULL,
  metadata_json TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.brand_knowledge (
  id BIGINT PRIMARY KEY,
  category TEXT NOT NULL DEFAULT 'CUSTOM_RULE',
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.competitor_brands (
  id BIGINT PRIMARY KEY,
  name TEXT NOT NULL,
  ig_handle TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  last_scanned_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.intelligence_dossiers (
  id BIGINT PRIMARY KEY,
  mission_prompt TEXT NOT NULL,
  target_countries TEXT NOT NULL DEFAULT '["NG"]',
  weather_context TEXT NOT NULL DEFAULT '',
  calendar_context TEXT NOT NULL DEFAULT '',
  synthesis_thesis TEXT NOT NULL DEFAULT '',
  recommended_hooks_json TEXT NOT NULL DEFAULT '[]',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.intelligence_signals (
  id BIGINT PRIMARY KEY,
  dossier_id BIGINT NOT NULL REFERENCES public.intelligence_dossiers(id) ON DELETE CASCADE,
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  summary TEXT NOT NULL,
  actionable_angle TEXT NOT NULL,
  confidence_score DOUBLE PRECISION NOT NULL DEFAULT 0.75,
  sources_json TEXT NOT NULL DEFAULT '[]',
  raw_source_type TEXT NOT NULL DEFAULT 'SIMULATED',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.playbook_rules (
  id BIGINT PRIMARY KEY,
  rule_type TEXT NOT NULL,
  title TEXT NOT NULL UNIQUE,
  evidence TEXT NOT NULL,
  confidence DOUBLE PRECISION NOT NULL DEFAULT 0.75,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.autopilot_runs (
  id BIGINT PRIMARY KEY,
  trigger TEXT NOT NULL,
  mode TEXT NOT NULL,
  status TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  strategist_memo TEXT,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  finished_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS public.autopilot_actions (
  id BIGINT PRIMARY KEY,
  run_id BIGINT REFERENCES public.autopilot_runs(id) ON DELETE SET NULL,
  action_type TEXT NOT NULL,
  ad_id BIGINT,
  creative_id BIGINT,
  reasoning TEXT NOT NULL,
  payload_json TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.agent_traces (
  id BIGINT PRIMARY KEY,
  run_id BIGINT REFERENCES public.autopilot_runs(id) ON DELETE SET NULL,
  agent_name TEXT NOT NULL,
  delegated_by TEXT,
  llm_provider TEXT,
  llm_model TEXT,
  status TEXT NOT NULL,
  headline TEXT NOT NULL,
  detail TEXT NOT NULL,
  tool_name TEXT,
  citations_json TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.meta_historical_ads (
  id BIGINT PRIMARY KEY,
  meta_ad_id TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'PAUSED',
  creative_body TEXT NOT NULL DEFAULT '',
  creative_title TEXT NOT NULL DEFAULT '',
  thumbnail_url TEXT,
  spend_cents INTEGER NOT NULL DEFAULT 0,
  impressions INTEGER NOT NULL DEFAULT 0,
  clicks INTEGER NOT NULL DEFAULT 0,
  ctr DOUBLE PRECISION NOT NULL DEFAULT 0,
  conversations_started INTEGER NOT NULL DEFAULT 0,
  purchases INTEGER NOT NULL DEFAULT 0,
  cost_per_conversation_cents INTEGER,
  date_preset TEXT NOT NULL DEFAULT 'last_90d',
  raw_json TEXT,
  imported_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Public profiles linked to Supabase Auth
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT,
  full_name TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'admin')),
  default_address TEXT NOT NULL DEFAULT '',
  default_city TEXT NOT NULL DEFAULT '',
  default_state TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, phone, role)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', ''),
    COALESCE(NEW.raw_user_meta_data ->> 'phone', ''),
    'customer'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();

-- Indexes for query performance
CREATE INDEX IF NOT EXISTS idx_store_orders_customer_user ON public.store_orders(customer_user_id);
CREATE INDEX IF NOT EXISTS idx_products_status_cat ON public.products(status, category);
CREATE INDEX IF NOT EXISTS idx_products_age_gender ON public.products(age_group, gender);
CREATE INDEX IF NOT EXISTS idx_creatives_product_status ON public.creatives(product_id, status);
CREATE INDEX IF NOT EXISTS idx_ads_status ON public.ads(status);
CREATE INDEX IF NOT EXISTS idx_ad_insights_ad_id ON public.ad_insights(ad_id, id DESC);
CREATE INDEX IF NOT EXISTS idx_store_orders_status ON public.store_orders(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_store_orders_ref ON public.store_orders(order_ref);
CREATE INDEX IF NOT EXISTS idx_conv_messages_conv ON public.conversation_messages(conversation_id, id ASC);
CREATE INDEX IF NOT EXISTS idx_organic_posts_status ON public.organic_posts(status, scheduled_for);
CREATE INDEX IF NOT EXISTS idx_approval_queue_status ON public.approval_queue(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_project_memory_cat ON public.project_memory(category, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_autopilot_actions_run ON public.autopilot_actions(run_id);
CREATE INDEX IF NOT EXISTS idx_intel_signals_dossier ON public.intelligence_signals(dossier_id);
CREATE INDEX IF NOT EXISTS idx_agent_traces_run ON public.agent_traces(run_id);

-- Row Level Security on EVERY table in public
ALTER TABLE public.brand_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kid_models ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reference_samples ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.creatives ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ad_insights ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sales_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversation_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.content_pillars ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organic_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.approval_queue ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_memory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.brand_knowledge ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.competitor_brands ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.intelligence_dossiers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.intelligence_signals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.playbook_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.autopilot_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.autopilot_actions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agent_traces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meta_historical_ads ENABLE ROW LEVEL SECURITY;

-- Zero public anon access: all public storefront & tracking reads go through our locked-down backend.
DROP POLICY IF EXISTS "public_read_active_products" ON public.products;
DROP POLICY IF EXISTS "public_read_store_creatives" ON public.creatives;
DROP POLICY IF EXISTS "public_read_store_policies" ON public.brand_knowledge;

REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM anon;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
CREATE INDEX IF NOT EXISTS idx_store_orders_paystack_ref ON public.store_orders(paystack_reference);

-- Authenticated users can read & update their own profile (cannot change role)
DROP POLICY IF EXISTS "users_read_own_profile" ON public.profiles;
CREATE POLICY "users_read_own_profile"
  ON public.profiles FOR SELECT
  TO authenticated
  USING ((select auth.uid()) = id);

DROP POLICY IF EXISTS "users_update_own_profile" ON public.profiles;
CREATE POLICY "users_update_own_profile"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING ((select auth.uid()) = id)
  WITH CHECK ((select auth.uid()) = id AND role = (SELECT p.role FROM public.profiles p WHERE p.id = (select auth.uid())));

-- Authenticated customers can read their own orders
DROP POLICY IF EXISTS "customers_read_own_orders" ON public.store_orders;
CREATE POLICY "customers_read_own_orders"
  ON public.store_orders FOR SELECT
  TO authenticated
  USING ((select auth.uid()) = customer_user_id);

-- === v12 Growth & Attribution Upgrade ===
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS cost_cents INTEGER NOT NULL DEFAULT 0;

ALTER TABLE public.ad_insights ADD COLUMN IF NOT EXISTS frequency DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE public.ad_insights ADD COLUMN IF NOT EXISTS outbound_clicks INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.ad_insights ADD COLUMN IF NOT EXISTS outbound_ctr DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE public.ad_insights ADD COLUMN IF NOT EXISTS video_3s_views INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.ad_insights ADD COLUMN IF NOT EXISTS video_thruplays INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.ad_insights ADD COLUMN IF NOT EXISTS hook_rate_pct DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE public.ad_insights ADD COLUMN IF NOT EXISTS hold_rate_pct DOUBLE PRECISION NOT NULL DEFAULT 0;

ALTER TABLE public.store_orders ADD COLUMN IF NOT EXISTS utm_source TEXT NOT NULL DEFAULT '';
ALTER TABLE public.store_orders ADD COLUMN IF NOT EXISTS utm_medium TEXT NOT NULL DEFAULT '';
ALTER TABLE public.store_orders ADD COLUMN IF NOT EXISTS utm_campaign TEXT NOT NULL DEFAULT '';
ALTER TABLE public.store_orders ADD COLUMN IF NOT EXISTS utm_content TEXT NOT NULL DEFAULT '';
ALTER TABLE public.store_orders ADD COLUMN IF NOT EXISTS fbclid TEXT NOT NULL DEFAULT '';
ALTER TABLE public.store_orders ADD COLUMN IF NOT EXISTS fbp TEXT NOT NULL DEFAULT '';
ALTER TABLE public.store_orders ADD COLUMN IF NOT EXISTS fbc TEXT NOT NULL DEFAULT '';
ALTER TABLE public.store_orders ADD COLUMN IF NOT EXISTS event_id TEXT NOT NULL DEFAULT '';
ALTER TABLE public.store_orders ADD COLUMN IF NOT EXISTS survey_source TEXT NOT NULL DEFAULT '';
ALTER TABLE public.store_orders ADD COLUMN IF NOT EXISTS survey_note TEXT NOT NULL DEFAULT '';
ALTER TABLE public.store_orders ADD COLUMN IF NOT EXISTS payment_fee_cents INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.store_orders ADD COLUMN IF NOT EXISTS cogs_cents INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS public.store_events (
  id BIGSERIAL PRIMARY KEY,
  session_id TEXT NOT NULL DEFAULT '',
  event_name TEXT NOT NULL,
  event_id TEXT NOT NULL,
  product_id BIGINT,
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
  capi_sent BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.abandoned_carts (
  id BIGSERIAL PRIMARY KEY,
  session_id TEXT NOT NULL UNIQUE,
  customer_name TEXT NOT NULL DEFAULT '',
  customer_email TEXT NOT NULL DEFAULT '',
  customer_phone TEXT NOT NULL DEFAULT '',
  items_json TEXT NOT NULL DEFAULT '[]',
  subtotal_cents INTEGER NOT NULL DEFAULT 0,
  utm_source TEXT NOT NULL DEFAULT '',
  utm_campaign TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'OPEN',
  recovery_sent_at TIMESTAMPTZ,
  recovered_order_ref TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.product_reviews (
  id BIGSERIAL PRIMARY KEY,
  product_id BIGINT NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  order_ref TEXT NOT NULL DEFAULT '',
  customer_name TEXT NOT NULL,
  rating INTEGER NOT NULL DEFAULT 5,
  title TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL,
  verified_purchase BOOLEAN NOT NULL DEFAULT FALSE,
  approved BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.voc_insights (
  id BIGSERIAL PRIMARY KEY,
  source_type TEXT NOT NULL DEFAULT 'DM_OBJECTION',
  theme TEXT NOT NULL,
  customer_quote TEXT NOT NULL DEFAULT '',
  frequency_count INTEGER NOT NULL DEFAULT 1,
  recommended_hook TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.store_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.abandoned_carts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.voc_insights ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon;
