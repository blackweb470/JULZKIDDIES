import { NextResponse } from "next/server";
import {
  buildFullAiContextSnapshot,
  getSalesTotals,
  listAdsWithDetails,
  listAgentTraces,
  listBrandKnowledge,
  listMetaHistoricalAds,
  listProducts,
  listProjectMemory,
  listRecentActions,
  listSalesOrders,
  sanitizeSettingsForClient,
} from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({
    settings: sanitizeSettingsForClient(),
    knowledge: listBrandKnowledge(),
    orders: listSalesOrders(100),
    sales_totals: getSalesTotals(),
    historical_ads: listMetaHistoricalAds(100),
    ads: listAdsWithDetails(),
    products: listProducts(),
    actions: listRecentActions(100),
    traces: listAgentTraces(80),
    project_memory: listProjectMemory(100),
    ai_context_snapshot: buildFullAiContextSnapshot(),
  });
}
