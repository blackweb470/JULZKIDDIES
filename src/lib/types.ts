export type ExecutionMode = "SIMULATION" | "LIVE";
export type DestinationType = "INSTAGRAM_DIRECT" | "WHATSAPP" | "WEBSITE";
export type DefaultDestinationSetting = DestinationType | "BOTH" | "ALL_THREE";
export type CreativeFormat = "STATIC_IMAGE" | "REEL_VIDEO";
export type CreativeStatus = "GENERATING" | "READY" | "LAUNCHED" | "FAILED";
export type GenerationSource =
  | "NANO_BANANA_3"
  | "NANO_BANANA_PRO"
  | "VEO_3_1"
  | "HIGGSFIELD_IMAGE"
  | "HIGGSFIELD_VIDEO"
  | "META_MUSE_IMAGE"
  | "META_MUSE_VIDEO"
  | "FOUNDER_REAL_VIDEO"
  | "FOUNDER_REAL_PHOTO"
  | "SIMULATED";

export type LlmProvider = "AUTO" | "GEMINI" | "CLAUDE" | "OPENAI";
export type ResolvedLlmProvider = "GEMINI" | "CLAUDE" | "OPENAI" | "SIMULATED";
export type MediaEngine = "META_MUSE" | "HIGGSFIELD" | "NANO_BANANA";

export type UgcContentType =
  | "MIRROR_TRY_ON"
  | "STREET_CANDID"
  | "GRWM_REEL"
  | "UNBOXING"
  | "MACRO_FABRIC"
  | "BEFORE_AFTER"
  | "TESTIMONIAL"
  | "OUTFIT_TRANSITION";

export const UGC_CONTENT_TYPES: Array<{ key: UgcContentType; label: string; hint: string }> = [
  { key: "MIRROR_TRY_ON", label: "Mirror Try-On", hint: "Full-body bedroom mirror fit check, handheld phone" },
  { key: "STREET_CANDID", label: "Street Candid", hint: "Mid-stride sunlit street style walk, effortless vibe" },
  { key: "GRWM_REEL", label: "GRWM Reel", hint: "Get ready with me styling & quick outfit layering" },
  { key: "UNBOXING", label: "Unboxing", hint: "First-impression package reveal & fabric reaction" },
  { key: "MACRO_FABRIC", label: "Macro Fabric", hint: "Close-up stitch, drape, and heavyweight GSM proof" },
  { key: "BEFORE_AFTER", label: "Before / After", hint: "Basic outfit transformed by the hero garment" },
  { key: "TESTIMONIAL", label: "Friend Testimonial", hint: "Direct-to-camera honest shopper review hook" },
  { key: "OUTFIT_TRANSITION", label: "Outfit Transition", hint: "Snap-cut wardrobe switch into styled look" },
];

export type AgentRoleKey =
  | "commander"
  | "trend_scout"
  | "competitor_spy"
  | "creative_director"
  | "ad_critic"
  | "media_buyer";

export interface AgentRoutingConfig {
  commander: LlmProvider;
  trend_scout: LlmProvider;
  competitor_spy: LlmProvider;
  creative_director: LlmProvider;
  ad_critic: LlmProvider;
  media_buyer: LlmProvider;
}

export const DEFAULT_AGENT_ROUTING: AgentRoutingConfig = {
  commander: "AUTO",
  trend_scout: "AUTO",
  competitor_spy: "AUTO",
  creative_director: "AUTO",
  ad_critic: "AUTO",
  media_buyer: "AUTO",
};

export type ReferenceSourceType =
  | "PINTEREST_URL"
  | "UPLOAD"
  | "AGENT_DISCOVERED"
  | "PERSONAL_VIDEO"
  | "PERSONAL_PHOTO";

export interface ReferenceSample {
  id: number;
  title: string;
  source_type: ReferenceSourceType;
  source_url: string | null;
  image_path: string | null;
  video_path?: string | null;
  media_kind?: "IMAGE" | "VIDEO";
  ugc_type: UgcContentType;
  aesthetic_dna: string;
  lighting_notes: string;
  framing_notes: string;
  motion_dna?: string;
  hook_formula?: string;
  created_at: string;
}

export interface CreativeCritique {
  score: number;
  hookScore: number;
  authenticityScore: number;
  dmPullScore: number;
  verdict: "APPROVE" | "REVISE";
  critique: string;
  revisionInstructions: string;
  provider?: ResolvedLlmProvider;
  model?: string;
}

export type ProductStatus = "ACTIVE" | "PAUSED";
export type AdStatus = "ACTIVE" | "PAUSED" | "KILLED" | "ERROR";
export type AutopilotTrigger = "MANUAL" | "SCHEDULED";
export type AutopilotRunStatus = "RUNNING" | "COMPLETED" | "BLOCKED" | "FAILED";
export type AutopilotActionType =
  | "SYNC_INSIGHTS"
  | "PAUSE_LOSER"
  | "SCALE_WINNER"
  | "GENERATE_ITERATION"
  | "LAUNCH_AD"
  | "GUARDRAIL_BLOCK"
  | "KILL_SWITCH"
  | "RESET_KILL_SWITCH"
  | "INTEL_SWEEP"
  | "PLAYBOOK_UPDATE"
  | "META_HISTORY_IMPORT"
  | "SALE_LOGGED"
  | "BRAND_KNOWLEDGE_UPDATE"
  | "DEAL_CLOSED"
  | "AI_CLOSER_REPLY"
  | "CAPI_PURCHASE_SENT"
  | "ORGANIC_POST_CREATED"
  | "ORGANIC_POST_PUBLISHED"
  | "ORGANIC_TREND_REFRESH"
  | "FACEBOOK_POST_PUBLISHED"
  | "STORE_ORDER_PLACED"
  | "MERCHANDISER_SCAN"
  | "APPROVAL_STAGED"
  | "APPROVAL_APPROVED"
  | "APPROVAL_REJECTED"
  | "SHIPMENT_BOOKED"
  | "PAYSTACK_PAYMENT_VERIFIED"
  | "AUTO_PAUSE_OUT_OF_STOCK"
  | "CAPI_EVENT_SENT"
  | "VOC_MINED"
  | "ABANDONED_CART_RECOVERED"
  | "ORGANIC_INSIGHTS_SYNCED"
  | "ORGANIC_SPARKED_TO_AD"
  | "NOTE";

export type OperationMode = "AUTOPILOT" | "APPROVAL";
export type ProductGender = "UNISEX" | "BOYS" | "GIRLS";
export type ProductAgeGroup = "BABY" | "TODDLER" | "KIDS" | "PRETEEN" | "ALL";
export type SeasonTag =
  | "BACK_TO_SCHOOL"
  | "EVERYDAY"
  | "FESTIVE_PARTY"
  | "RAINY_OUTERWEAR"
  | "SUMMER"
  | "FOOTWEAR";

export const SEASON_TAG_OPTIONS: Array<{ key: SeasonTag; label: string }> = [
  { key: "BACK_TO_SCHOOL", label: "Back to School" },
  { key: "EVERYDAY", label: "Everyday" },
  { key: "FESTIVE_PARTY", label: "Festive & Party" },
  { key: "RAINY_OUTERWEAR", label: "Rainy / Outerwear" },
  { key: "SUMMER", label: "Summer & Play" },
  { key: "FOOTWEAR", label: "Footwear" },
];

export const AGE_GROUP_OPTIONS: Array<{ key: ProductAgeGroup; label: string; sizes: string[] }> = [
  { key: "BABY", label: "Baby (0–24M)", sizes: ["0-6M", "6-12M", "12-18M", "18-24M"] },
  { key: "TODDLER", label: "Toddler (2–5Y)", sizes: ["1-2Y", "2-3Y", "3-4Y", "4-5Y"] },
  { key: "KIDS", label: "Kids (5–9Y)", sizes: ["5-6Y", "6-7Y", "7-8Y", "8-9Y"] },
  { key: "PRETEEN", label: "Preteen (9–12Y)", sizes: ["9-10Y", "10-11Y", "11-12Y"] },
  { key: "ALL", label: "All Ages", sizes: ["2-3Y", "4-5Y", "6-7Y", "8-9Y", "10-12Y"] },
];

export const KIDS_CATEGORIES = [
  "Clothes",
  "Shoes",
  "Backpacks",
  "Sets",
  "Dresses",
  "Outerwear",
  "Accessories",
];

export interface KidModel {
  id: number;
  name: string;
  age_range: string;
  gender: ProductGender;
  notes: string;
  image_path: string;
  active: boolean;
  created_at: string;
}

export type ApprovalItemType = "PAID_AD" | "ORGANIC_POST" | "SEASONAL_CAMPAIGN";
export type ApprovalStatus = "PENDING" | "APPROVED" | "REJECTED" | "EXECUTED";

export interface ApprovalQueueItem {
  id: number;
  item_type: ApprovalItemType;
  status: ApprovalStatus;
  title: string;
  summary: string;
  reason: string;
  season_tag: string;
  product_id: number | null;
  creative_id: number | null;
  organic_post_id: number | null;
  proposed_budget_cents: number;
  channels: string[];
  payload_json: string | null;
  feedback_note: string;
  decided_at: string | null;
  created_at: string;
  product_name?: string | null;
  preview_image_path?: string | null;
}

export type ProjectMemoryCategory =
  | "SEASONAL_SCAN"
  | "AD_DECISION"
  | "CONTENT_PUBLISHED"
  | "APPROVAL_FEEDBACK"
  | "LOGISTICS"
  | "ORDER_CHANNEL"
  | "BRAND_FACT";

export interface ProjectMemoryEntry {
  id: number;
  category: ProjectMemoryCategory;
  title: string;
  detail: string;
  metadata_json: string | null;
  created_at: string;
}

export type ShippingStatus =
  | "NOT_BOOKED"
  | "PICKUP_SCHEDULED"
  | "IN_TRANSIT"
  | "DELIVERED"
  | "FAILED";

export interface ShippingRateOption {
  rate_id: string;
  carrier_name: string;
  carrier_slug: string;
  carrier_logo: string | null;
  amount_cents: number;
  currency: string;
  delivery_eta: string;
  pickup_options: string[];
  parcel_id: string;
  delivery_address_id: string;
  simulated: boolean;
}

export interface AppUser {
  id: number;
  email: string;
  full_name: string;
  phone: string;
  role: "admin" | "customer";
  default_address: string;
  default_city: string;
  default_state: string;
  supabase_user_id: string | null;
  created_at: string;
}

export interface ActiveSeasonBanner {
  season_tag: SeasonTag;
  title: string;
  subtitle: string;
  trending_hook: string;
}

export type ContentPillarGoal =
  | "BRAND_AWARENESS"
  | "EDUCATION"
  | "SOCIAL_PROOF"
  | "LIFESTYLE"
  | "SOFT_PROMO";

export interface ContentPillar {
  id: number;
  name: string;
  goal: ContentPillarGoal;
  description: string;
  target_share_pct: number;
  active: boolean;
  post_count?: number;
  created_at: string;
}

export type OrganicPostStatus =
  | "DRAFT"
  | "SCHEDULED"
  | "PUBLISHING"
  | "PUBLISHED"
  | "FAILED";

export interface OrganicPost {
  id: number;
  pillar_id: number | null;
  product_id: number | null;
  format: CreativeFormat;
  title: string;
  hook: string;
  caption: string;
  hashtags: string;
  image_prompt: string;
  video_prompt: string | null;
  image_path: string | null;
  video_path: string | null;
  media_engine: MediaEngine;
  publish_to_facebook?: boolean;
  fb_post_id?: string | null;
  scheduled_for: string | null;
  status: OrganicPostStatus;
  meta_container_id: string | null;
  meta_media_id: string | null;
  reach: number;
  likes: number;
  comments: number;
  saves: number;
  shares: number;
  error_message: string | null;
  published_at: string | null;
  created_at: string;
  pillar_name?: string | null;
  pillar_goal?: ContentPillarGoal | null;
  product_name?: string | null;
}

export type DealStage =
  | "NEW_LEAD"
  | "QUALIFYING"
  | "PAYMENT_SENT"
  | "RECEIPT_REVIEW"
  | "PAID"
  | "LOST";

export type MessageIntent =
  | "PRICE_CHECK"
  | "SIZING_Q"
  | "DELIVERY_Q"
  | "READY_TO_BUY"
  | "PAYMENT_PROOF"
  | "OBJECTION"
  | "OTHER";

export interface DealConversation {
  id: number;
  channel: "INSTAGRAM_DM" | "WHATSAPP";
  external_thread_id: string;
  customer_name: string;
  customer_handle: string;
  referred_meta_ad_id: string | null;
  ad_id: number | null;
  product_id: number | null;
  stage: DealStage;
  ai_auto_reply: boolean;
  estimated_amount_cents: number;
  size_requested: string;
  delivery_address: string;
  order_id: number | null;
  last_message_at: string;
  created_at: string;
  last_message_preview?: string | null;
  ad_name?: string | null;
  product_name?: string | null;
}

export interface DealMessage {
  id: number;
  conversation_id: number;
  direction: "INBOUND" | "OUTBOUND";
  sender_type: "CUSTOMER" | "AI_CLOSER" | "HUMAN";
  body: string;
  media_url: string | null;
  intent_tag: MessageIntent;
  meta_message_id: string | null;
  created_at: string;
}

export interface DealPipelineStats {
  total: number;
  new_lead: number;
  qualifying: number;
  payment_sent: number;
  receipt_review: number;
  paid: number;
  lost: number;
  open_deals: number;
  close_rate_pct: number;
}

export type BrandKnowledgeCategory =
  | "SIZING_GUIDE"
  | "SHIPPING_POLICY"
  | "OFFER_PROMO"
  | "PAYMENT_INFO"
  | "CUSTOMER_PERSONA"
  | "CUSTOM_RULE";

export const BRAND_KNOWLEDGE_CATEGORIES: Array<{
  key: BrandKnowledgeCategory;
  label: string;
}> = [
  { key: "SIZING_GUIDE", label: "Sizing Guide" },
  { key: "SHIPPING_POLICY", label: "Shipping & Delivery" },
  { key: "OFFER_PROMO", label: "Offers & Discounts" },
  { key: "PAYMENT_INFO", label: "Payment & COD" },
  { key: "CUSTOMER_PERSONA", label: "Target Buyer Persona" },
  { key: "CUSTOM_RULE", label: "Custom Brand Rule" },
];

export interface BrandKnowledgeItem {
  id: number;
  category: BrandKnowledgeCategory;
  title: string;
  content: string;
  created_at: string;
}

export interface SalesOrder {
  id: number;
  ad_id: number | null;
  product_id: number | null;
  channel: "INSTAGRAM_DM" | "WHATSAPP" | "OTHER";
  customer_handle: string;
  amount_cents: number;
  quantity: number;
  notes: string;
  created_at: string;
  ad_name?: string | null;
  product_name?: string | null;
}

export interface MetaHistoricalAd {
  id: number;
  meta_ad_id: string;
  name: string;
  status: string;
  creative_body: string;
  creative_title: string;
  thumbnail_url: string | null;
  spend_cents: number;
  impressions: number;
  clicks: number;
  ctr: number;
  conversations_started: number;
  purchases: number;
  cost_per_conversation_cents: number | null;
  date_preset: string;
  imported_at: string;
}

export interface MetaDiscoveredAssets {
  ok: boolean;
  message: string;
  ad_accounts: Array<{
    id: string;
    name: string;
    currency: string;
    account_status: number;
    balance: string;
    amount_spent: string;
  }>;
  pages: Array<{
    id: string;
    name: string;
    instagram_business_account?: { id: string; username?: string } | null;
  }>;
}

export type IntelCategory =
  | "SOCIAL_TREND"
  | "COMPETITOR_AD"
  | "WEATHER_SEASON"
  | "BUYER_PSYCHOLOGY"
  | "ACCOUNT_MEMORY";

export type IntelRawSourceType =
  | "LIVE_WEB_SEARCH"
  | "META_AD_LIBRARY"
  | "OPEN_METEO"
  | "CALENDAR"
  | "ACCOUNT_ANALYTICS"
  | "SIMULATED";

export interface IntelSourceCitation {
  title: string;
  uri: string;
}

export interface IntelligenceSignal {
  id: number;
  dossier_id: number;
  category: IntelCategory;
  title: string;
  summary: string;
  actionable_angle: string;
  confidence_score: number;
  sources: IntelSourceCitation[];
  raw_source_type: IntelRawSourceType;
  created_at: string;
}

export interface IntelligenceDossier {
  id: number;
  mission_prompt: string;
  target_countries: string[];
  weather_context: string;
  calendar_context: string;
  synthesis_thesis: string;
  recommended_hooks: string[];
  signals: IntelligenceSignal[];
  created_at: string;
}

export interface CompetitorBrand {
  id: number;
  name: string;
  ig_handle: string;
  notes: string;
  last_scanned_at: string | null;
  created_at: string;
}

export type PlaybookRuleType =
  | "WINNING_PATTERN"
  | "AVOID_PATTERN"
  | "AUDIENCE_INSIGHT"
  | "COMPETITOR_GAP";

export interface PlaybookRule {
  id: number;
  rule_type: PlaybookRuleType;
  title: string;
  evidence: string;
  confidence: number;
  created_at: string;
}

export type AgentName =
  | "Commander"
  | "Trend Scout"
  | "Pinterest Scout"
  | "Competitor Spy"
  | "Context & Weather"
  | "Performance Analyst"
  | "Chief Strategist"
  | "Creative Director"
  | "Ad Critic"
  | "Creative Producer"
  | "Media Buyer"
  | "Memory Keeper";

export interface AgentStepEvent {
  id?: number;
  run_id?: number | null;
  agent_name: AgentName;
  delegated_by?: AgentName | null;
  llm_provider?: string | null;
  llm_model?: string | null;
  status: "RUNNING" | "DONE" | "WARN" | "ERROR";
  headline: string;
  detail: string;
  citations?: IntelSourceCitation[];
  tool_name?: string;
  timestamp: string;
}

export interface ChartTimelinePoint {
  label: string;
  spend_usd: number;
  chats: number;
  ctr: number;
}

export interface ChartAngleStat {
  angle: string;
  spend_usd: number;
  chats: number;
  avg_cpa_usd: number | null;
  ctr: number;
  ad_count: number;
}

export interface DashboardCharts {
  timeline: ChartTimelinePoint[];
  angles: ChartAngleStat[];
}

export interface BrandSettingsRow {
  id: number;
  brand_name: string;
  brand_voice: string;
  brand_description: string;
  brand_logo_path: string | null;
  brand_primary_color: string;
  whatsapp_number: string | null;
  welcome_message: string;
  execution_mode: ExecutionMode;
  operation_mode: OperationMode;
  require_ad_approval: number;
  autopilot_enabled: number;
  kill_switch_active: number;
  autopilot_interval_minutes: number;
  currency: string;
  max_daily_budget_cents: number;
  max_adset_daily_budget_cents: number;
  initial_test_budget_cents: number;
  max_scale_step_pct: number;
  min_spend_before_decision_cents: number;
  target_cpa_cents: number;
  max_cpa_cents: number;
  min_ctr_pct: number;
  max_active_ads: number;
  default_destination: DefaultDestinationSetting;
  target_countries_json: string;
  age_min: number;
  age_max: number;
  genders_json: string;
  gemini_api_key: string | null;
  gemini_image_model: string;
  gemini_video_model: string;
  gemini_strategist_model: string;
  anthropic_api_key: string | null;
  anthropic_model: string;
  openai_api_key: string | null;
  openai_model: string;
  higgsfield_api_key: string | null;
  higgsfield_base_url: string;
  higgsfield_image_model: string;
  higgsfield_video_model: string;
  meta_ai_api_key: string | null;
  meta_ai_base_url: string;
  meta_image_model: string;
  meta_video_model: string;
  default_image_engine: MediaEngine;
  default_video_engine: MediaEngine;
  agent_routing_json: string;
  meta_access_token: string | null;
  meta_ad_account_id: string | null;
  meta_page_id: string | null;
  meta_instagram_user_id: string | null;
  meta_api_version: string;
  closer_enabled: number;
  closer_payment_instructions: string;
  meta_webhook_verify_token: string;
  meta_whatsapp_phone_number_id: string;
  meta_pixel_id: string;
  organic_autopilot_enabled: number;
  organic_posts_per_day: number;
  organic_post_hour_utc: number;
  public_base_url: string;
  last_webhook_received_at: string | null;
  supabase_url: string;
  supabase_anon_key: string | null;
  supabase_service_role_key: string | null;
  tship_api_key: string | null;
  tship_mode: "SANDBOX" | "LIVE";
  tship_pickup_address_id: string;
  tship_packaging_id: string;
  store_pickup_name: string;
  store_pickup_email: string;
  store_pickup_phone: string;
  store_pickup_line1: string;
  store_pickup_city: string;
  store_pickup_state: string;
  store_pickup_country: string;
  store_pickup_zip: string;
  support_email: string;
  store_address: string;
  store_hours: string;
  instagram_url: string;
  facebook_url: string;
  tiktok_url: string;
  paystack_secret_key: string | null;
  paystack_public_key: string;
  updated_at: string;
}

export interface SanitizedBrandSettings {
  brand_name: string;
  brand_voice: string;
  brand_description: string;
  brand_logo_path: string | null;
  brand_primary_color: string;
  whatsapp_number: string;
  welcome_message: string;
  execution_mode: ExecutionMode;
  operation_mode: OperationMode;
  require_ad_approval: boolean;
  autopilot_enabled: boolean;
  kill_switch_active: boolean;
  autopilot_interval_minutes: number;
  currency: string;
  max_daily_budget_cents: number;
  max_adset_daily_budget_cents: number;
  initial_test_budget_cents: number;
  max_scale_step_pct: number;
  min_spend_before_decision_cents: number;
  target_cpa_cents: number;
  max_cpa_cents: number;
  min_ctr_pct: number;
  max_active_ads: number;
  default_destination: DefaultDestinationSetting;
  target_countries: string[];
  age_min: number;
  age_max: number;
  genders: number[];
  gemini_image_model: string;
  gemini_video_model: string;
  gemini_strategist_model: string;
  has_gemini_key: boolean;
  gemini_key_masked: string | null;
  gemini_key_source: "DB" | "ENV" | "NONE";
  anthropic_model: string;
  has_anthropic_key: boolean;
  anthropic_key_masked: string | null;
  anthropic_key_source: "DB" | "ENV" | "NONE";
  openai_model: string;
  has_openai_key: boolean;
  openai_key_masked: string | null;
  openai_key_source: "DB" | "ENV" | "NONE";
  higgsfield_base_url: string;
  higgsfield_image_model: string;
  higgsfield_video_model: string;
  has_higgsfield_key: boolean;
  higgsfield_key_masked: string | null;
  higgsfield_key_source: "DB" | "ENV" | "NONE";
  meta_ai_base_url: string;
  meta_image_model: string;
  meta_video_model: string;
  has_meta_ai_key: boolean;
  meta_ai_key_masked: string | null;
  meta_ai_key_source: "DB" | "ENV" | "NONE";
  default_image_engine: MediaEngine;
  default_video_engine: MediaEngine;
  agent_routing: AgentRoutingConfig;
  meta_ad_account_id: string;
  meta_page_id: string;
  meta_instagram_user_id: string;
  meta_api_version: string;
  has_meta_token: boolean;
  meta_token_masked: string | null;
  meta_token_source: "DB" | "ENV" | "NONE";
  closer_enabled: boolean;
  closer_payment_instructions: string;
  meta_webhook_verify_token: string;
  meta_whatsapp_phone_number_id: string;
  meta_pixel_id: string;
  organic_autopilot_enabled: boolean;
  organic_posts_per_day: number;
  organic_post_hour_utc: number;
  public_base_url: string;
  last_webhook_received_at: string | null;
  supabase_url: string;
  has_supabase_anon_key: boolean;
  supabase_anon_key_masked: string | null;
  has_supabase_service_key: boolean;
  supabase_service_key_masked: string | null;
  has_tship_key: boolean;
  tship_key_masked: string | null;
  tship_mode: "SANDBOX" | "LIVE";
  tship_pickup_address_id: string;
  tship_packaging_id: string;
  store_pickup_name: string;
  store_pickup_email: string;
  store_pickup_phone: string;
  store_pickup_line1: string;
  store_pickup_city: string;
  store_pickup_state: string;
  store_pickup_country: string;
  store_pickup_zip: string;
  support_email: string;
  store_address: string;
  store_hours: string;
  instagram_url: string;
  facebook_url: string;
  tiktok_url: string;
  has_paystack_key: boolean;
  paystack_key_masked: string | null;
  paystack_public_key: string;
  updated_at: string;
}

export interface ResolvedCredentials {
  geminiApiKey: string | null;
  geminiKeySource: "DB" | "ENV" | "NONE";
  geminiImageModel: string;
  geminiVideoModel: string;
  geminiStrategistModel: string;
  anthropicApiKey: string | null;
  anthropicKeySource: "DB" | "ENV" | "NONE";
  anthropicModel: string;
  openaiApiKey: string | null;
  openaiKeySource: "DB" | "ENV" | "NONE";
  openaiModel: string;
  higgsfieldApiKey: string | null;
  higgsfieldKeySource: "DB" | "ENV" | "NONE";
  higgsfieldBaseUrl: string;
  higgsfieldImageModel: string;
  higgsfieldVideoModel: string;
  metaAiApiKey: string | null;
  metaAiKeySource: "DB" | "ENV" | "NONE";
  metaAiBaseUrl: string;
  metaImageModel: string;
  metaVideoModel: string;
  defaultImageEngine: MediaEngine;
  defaultVideoEngine: MediaEngine;
  metaAccessToken: string | null;
  metaTokenSource: "DB" | "ENV" | "NONE";
  metaAdAccountId: string | null;
  metaPageId: string | null;
  metaInstagramUserId: string | null;
  metaApiVersion: string;
}

export interface Product {
  id: number;
  name: string;
  category: string;
  price_display: string;
  cost_cents?: number;
  description: string;
  selling_points: string;
  image_path: string;
  status: ProductStatus;
  sizes?: string[];
  in_stock?: boolean;
  gender?: ProductGender;
  age_group?: ProductAgeGroup;
  season_tags?: SeasonTag[];
  is_new_arrival?: boolean;
  is_featured?: boolean;
  weight_kg?: number;
  care_notes?: string;
  created_at: string;
  creative_count?: number;
  active_ad_count?: number;
}

export type StoreOrderStatus =
  | "PENDING_PAYMENT"
  | "PAID"
  | "SHIPPED"
  | "CANCELLED";

export interface StoreOrderItem {
  product_id: number;
  product_name: string;
  image_path: string;
  size: string;
  quantity: number;
  unit_price_cents: number;
}

export interface StoreOrder {
  id: number;
  order_ref: string;
  ad_id: number | null;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  customer_handle: string;
  delivery_address: string;
  delivery_city: string;
  delivery_state: string;
  delivery_country: string;
  order_source: "WEBSITE" | "INSTAGRAM_DM" | "WHATSAPP" | "MANUAL";
  payment_method: string;
  items: StoreOrderItem[];
  shipping_fee_cents: number;
  carrier_name: string;
  tship_rate_id: string | null;
  tship_parcel_id: string | null;
  tship_delivery_address_id: string | null;
  tship_shipment_id: string | null;
  tracking_number: string | null;
  shipping_status: ShippingStatus;
  total_cents: number;
  status: StoreOrderStatus;
  paystack_reference: string | null;
  paid_at: string | null;
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_content?: string;
  fbclid?: string;
  fbp?: string;
  fbc?: string;
  event_id?: string;
  survey_source?: string;
  survey_note?: string;
  payment_fee_cents?: number;
  cogs_cents?: number;
  customer_user_id?: string | null;
  conversation_id: number | null;
  sales_order_id: number | null;
  notes: string;
  created_at: string;
}

export interface PublicStoreProduct {
  id: number;
  name: string;
  category: string;
  price_display: string;
  price_cents: number;
  description: string;
  selling_points: string;
  image_path: string;
  sizes: string[];
  in_stock: boolean;
  gender: ProductGender;
  age_group: ProductAgeGroup;
  season_tags: SeasonTag[];
  is_new_arrival: boolean;
  is_featured: boolean;
  weight_kg: number;
  care_notes: string;
  gallery_images: string[];
  created_at: string;
}

export interface PublicStoreLookbookItem {
  id: number;
  product_id: number;
  product_name: string;
  format: CreativeFormat;
  ugc_type: UgcContentType | null;
  hook: string;
  image_path: string | null;
  video_path: string | null;
}

export interface PublicStorePayload {
  brand: {
    brand_name: string;
    brand_description: string;
    brand_logo_path: string | null;
    brand_primary_color: string;
    whatsapp_number: string;
    currency: string;
    payment_instructions: string;
    store_pickup_city: string;
    store_pickup_state: string;
    tship_enabled: boolean;
    support_email: string;
    store_address: string;
    store_hours: string;
    instagram_url: string;
    facebook_url: string;
    tiktok_url: string;
    paystack_enabled: boolean;
    paystack_public_key: string;
    meta_pixel_id: string;
  };
  active_season: ActiveSeasonBanner;
  products: PublicStoreProduct[];
  new_arrivals: PublicStoreProduct[];
  latest_arrivals: PublicStoreProduct[];
  categories: string[];
  lookbook: PublicStoreLookbookItem[];
  policies: Array<{
    id: number;
    category: BrandKnowledgeCategory;
    title: string;
    content: string;
  }>;
}

export interface Creative {
  id: number;
  product_id: number;
  kid_model_id?: number | null;
  format: CreativeFormat;
  angle: string;
  hook: string;
  primary_text: string;
  headline: string;
  cta_type: string;
  destination: DestinationType;
  image_prompt: string;
  video_prompt: string | null;
  image_path: string | null;
  video_path: string | null;
  status: CreativeStatus;
  generation_source: GenerationSource;
  parent_creative_id: number | null;
  hypothesis: string;
  dossier_id?: number | null;
  intelligence_summary?: string | null;
  ugc_type?: UgcContentType | null;
  reference_sample_id?: number | null;
  reference_sample_title?: string | null;
  critic_score?: number | null;
  critic_notes?: string | null;
  media_engine?: MediaEngine | null;
  external_job_id?: string | null;
  external_status_url?: string | null;
  external_provider?: string | null;
  pending_launch_json?: string | null;
  error_message: string | null;
  created_at: string;
  product_name?: string;
  product_image_path?: string;
  product_price_display?: string;
  ad_id?: number | null;
  ad_status?: AdStatus | null;
}

export interface Campaign {
  id: number;
  meta_campaign_id: string;
  name: string;
  objective: string;
  destination: DestinationType;
  status: string;
  mode: ExecutionMode;
  created_at: string;
}

export interface AdRecord {
  id: number;
  creative_id: number;
  product_id: number;
  campaign_id: number;
  meta_adset_id: string;
  meta_creative_id: string;
  meta_ad_id: string;
  name: string;
  destination: DestinationType;
  format: CreativeFormat;
  daily_budget_cents: number;
  status: AdStatus;
  mode: ExecutionMode;
  last_scaled_at: string | null;
  created_at: string;
}

export interface AdInsight {
  id: number;
  ad_id: number;
  recorded_at: string;
  spend_cents: number;
  impressions: number;
  reach: number;
  frequency?: number;
  clicks: number;
  ctr: number;
  outbound_clicks?: number;
  outbound_ctr?: number;
  cpc_cents: number;
  cpm_cents: number;
  video_3s_views?: number;
  video_thruplays?: number;
  hook_rate_pct?: number;
  hold_rate_pct?: number;
  conversations_started: number;
  cost_per_conversation_cents: number | null;
  raw_json: string | null;
}

export interface AdWithDetails extends AdRecord {
  product_name: string;
  product_price_display: string;
  product_image_path: string;
  creative_angle: string;
  creative_hook: string;
  creative_headline: string;
  creative_image_path: string | null;
  creative_video_path: string | null;
  creative_generation_source: GenerationSource;
  creative_hypothesis: string;
  latest_insight: AdInsight | null;
  revenue_cents: number;
  orders_count: number;
  roas: number | null;
}

export interface AutopilotRun {
  id: number;
  trigger: AutopilotTrigger;
  mode: ExecutionMode;
  status: AutopilotRunStatus;
  summary: string;
  strategist_memo: string | null;
  started_at: string;
  finished_at: string | null;
  actions?: AutopilotAction[];
  traces?: AgentStepEvent[];
}

export interface AutopilotAction {
  id: number;
  run_id: number | null;
  action_type: AutopilotActionType;
  ad_id: number | null;
  creative_id: number | null;
  reasoning: string;
  payload_json: string | null;
  created_at: string;
}

export interface SpendState {
  committed_daily_budget_cents: number;
  max_daily_budget_cents: number;
  remaining_daily_budget_cents: number;
  active_ad_count: number;
  max_active_ads: number;
  total_spend_cents: number;
  utilization_pct: number;
}

export interface DashboardPayload {
  settings: SanitizedBrandSettings;
  spend: SpendState;
  kpis: {
    total_spend_cents: number;
    total_revenue_cents: number;
    total_orders: number;
    blended_roas: number | null;
    total_conversations: number;
    avg_cpa_cents: number | null;
    avg_ctr_pct: number;
    active_ads: number;
    total_products: number;
    total_creatives: number;
    generating_creatives?: number;
    killed_ads: number;
    reference_samples: number;
    historical_ads_count: number;
    knowledge_count: number;
    open_deals: number;
    pending_receipts: number;
    pending_approvals: number;
    net_profit_cents?: number;
    blended_mer?: number | null;
    avg_hook_rate_pct?: number;
    avg_hold_rate_pct?: number;
    open_abandoned_carts?: number;
  };
  ads: AdWithDetails[];
  latest_run: AutopilotRun | null;
  recent_actions: AutopilotAction[];
  latest_dossier: IntelligenceDossier | null;
  recent_traces: AgentStepEvent[];
  playbook_rules: PlaybookRule[];
  charts: DashboardCharts;
}

export interface CreativeBrief {
  angle: string;
  hook: string;
  primaryText: string;
  headline: string;
  imagePrompt: string;
  videoPrompt: string;
  hypothesis: string;
  ugcType?: UgcContentType;
  intelligenceSummary?: string;
}

export interface StoreEventRecord {
  id: number;
  session_id: string;
  event_name: "ViewContent" | "AddToCart" | "InitiateCheckout" | "Purchase";
  event_id: string;
  product_id: number | null;
  value_cents: number;
  currency: string;
  utm_source: string;
  utm_medium: string;
  utm_campaign: string;
  utm_content: string;
  fbclid: string;
  fbp: string;
  fbc: string;
  page_url: string;
  capi_sent: boolean;
  created_at: string;
}

export interface AbandonedCartRecord {
  id: number;
  session_id: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  items: StoreOrderItem[];
  subtotal_cents: number;
  utm_source: string;
  utm_campaign: string;
  status: "OPEN" | "RECOVERED" | "EXPIRED";
  recovery_sent_at: string | null;
  recovered_order_ref: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProductReview {
  id: number;
  product_id: number;
  order_ref: string;
  customer_name: string;
  rating: number;
  title: string;
  body: string;
  verified_purchase: boolean;
  approved: boolean;
  created_at: string;
  product_name?: string;
}

export interface VocInsight {
  id: number;
  source_type: "DM_OBJECTION" | "REVIEW" | "SURVEY";
  theme: string;
  customer_quote: string;
  frequency_count: number;
  recommended_hook: string;
  created_at: string;
}

export interface GrowthAnalyticsPayload {
  currency: string;
  catalog_feed_xml_path: string;
  catalog_feed_csv_path: string;
  unit_economics: {
    gross_revenue_cents: number;
    total_cogs_cents: number;
    total_payment_fees_cents: number;
    total_ad_spend_cents: number;
    net_profit_cents: number;
    profit_margin_pct: number;
    blended_mer: number | null;
    break_even_roas: number | null;
    sku_margins: Array<{
      product_id: number;
      name: string;
      price_cents: number;
      cost_cents: number;
      margin_pct: number;
      break_even_roas: number | null;
      units_sold: number;
      in_stock: boolean;
    }>;
  };
  funnel: {
    view_content: number;
    add_to_cart: number;
    initiate_checkout: number;
    purchases: number;
    atc_rate_pct: number;
    checkout_rate_pct: number;
    purchase_rate_pct: number;
    capi_events_sent: number;
    emq_readiness_score: number;
    utm_breakdown: Array<{
      source: string;
      campaign: string;
      events: number;
      orders: number;
      revenue_cents: number;
    }>;
  };
  creative_diagnostics: Array<{
    ad_id: number;
    name: string;
    product_name: string;
    format: CreativeFormat;
    status: AdStatus;
    spend_cents: number;
    impressions: number;
    frequency: number;
    ctr: number;
    outbound_ctr: number;
    hook_rate_pct: number;
    hold_rate_pct: number;
    roas: number | null;
    diagnosis: string;
  }>;
  abandoned_carts: {
    open_count: number;
    recovered_count: number;
    recoverable_cents: number;
    items: AbandonedCartRecord[];
  };
  retention: {
    unique_buyers: number;
    repeat_buyers: number;
    repeat_rate_pct: number;
    avg_ltv_cents: number;
    size_up_opportunities: Array<{
      customer_name: string;
      customer_phone: string;
      last_product: string;
      last_size: string;
      next_size: string;
      days_since_order: number;
      total_spent_cents: number;
      whatsapp_url: string;
    }>;
  };
  voc: {
    insights: VocInsight[];
    survey_breakdown: Array<{ source: string; count: number; pct: number }>;
    reviews: ProductReview[];
    avg_rating: number;
  };
}
