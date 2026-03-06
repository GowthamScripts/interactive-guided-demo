import { discoverFlows } from "@/lib/ai/discoverFlows";
import { runDiscoveredFlows } from "@/lib/runner/playwrightRunner";
import { runStore } from "@/lib/runStore";
import { saveDemoScripts } from "@/lib/storage/demoScripts";
import type { RunInput } from "@/lib/types";

export async function processRun(runId: string, input: RunInput): Promise<void> {
  try {
    runStore.setStatus(runId, "discovering");
    runStore.addEvent(runId, {
      status: "pending",
      message: "Discovering flows with AI",
    });

    const discoveredFlows = await discoverFlows({
      componentMap: input.componentMap,
      flowHints: input.flowHints,
    });

    runStore.setDiscoveredFlows(runId, discoveredFlows);
    runStore.addEvent(runId, {
      status: "success",
      message: `Discovered ${discoveredFlows.length} flows`,
    });

    runStore.setStatus(runId, "running");
    await runDiscoveredFlows({
      runId,
      baseUrl: input.baseUrl,
      componentMap: input.componentMap,
      flows: discoveredFlows,
      otpMode: input.otpMode,
    });

    const savedScripts = await saveDemoScripts({
      runId,
      baseUrl: input.baseUrl,
      flows: discoveredFlows,
      components: input.componentMap.components,
    });

    runStore.setSavedScripts(runId, savedScripts);
    runStore.setStatus(runId, "completed");
    runStore.addEvent(runId, {
      status: "success",
      message: "Demo run completed",
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown run failure";
    runStore.setError(runId, message);
    runStore.addEvent(runId, {
      status: "error",
      message: `Run failed: ${message}`,
    });
  }
}
