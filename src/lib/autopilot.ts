import { generateAndPersistCreative, runAgenticMission } from "./agent";
import type { AutopilotRun, AutopilotTrigger } from "./types";

export { generateAndPersistCreative };

export async function runAutopilotCycle(
  trigger: AutopilotTrigger,
  missionPrompt?: string
): Promise<AutopilotRun> {
  const { run } = await runAgenticMission({
    trigger,
    mode: "FULL_AUTOPILOT",
    missionPrompt,
  });
  return run;
}
