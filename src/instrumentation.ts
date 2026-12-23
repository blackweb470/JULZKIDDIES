export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { startAutopilotScheduler } = await import("./lib/scheduler");
    startAutopilotScheduler();
  }
}
