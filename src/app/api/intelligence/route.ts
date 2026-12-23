import { NextResponse } from "next/server";
import {
  getLatestDossier,
  listAgentTraces,
  listCompetitors,
  listDossiersWithSignals,
  listPlaybookRules,
} from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({
    latest_dossier: getLatestDossier(),
    dossiers: listDossiersWithSignals(10),
    competitors: listCompetitors(),
    playbook_rules: listPlaybookRules(25),
    recent_traces: listAgentTraces(40),
  });
}
