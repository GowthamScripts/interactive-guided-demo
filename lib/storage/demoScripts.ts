import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

import type { ComponentMapFile, DiscoveredFlow, SavedDemoScript } from "@/lib/types";

const outputDirectory = path.join(process.cwd(), "data", "demo-scripts");

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

function createNarrations(flow: DiscoveredFlow, components: ComponentMapFile["components"]): string[] {
  return flow.steps.map((stepId, index) => {
    const component = components[stepId];
    const description =
      component?.aiDescription ||
      component?.intent ||
      stepId.replace(/[-_]+/g, " ").trim() ||
      `step ${index + 1}`;

    return `Step ${index + 1}: ${description}`;
  });
}

export async function saveDemoScripts(params: {
  runId: string;
  baseUrl: string;
  flows: DiscoveredFlow[];
  components: ComponentMapFile["components"];
}): Promise<SavedDemoScript[]> {
  await mkdir(outputDirectory, { recursive: true });

  const createdAt = new Date().toISOString();
  const savedScripts = await Promise.all(
    params.flows.map(async (flow) => {
      const id = crypto.randomUUID();
      const fileName = `${Date.now()}-${slugify(flow.name)}.json`;
      const filePath = path.join(outputDirectory, fileName);

      const record: SavedDemoScript = {
        id,
        runId: params.runId,
        flowName: flow.name,
        baseUrl: params.baseUrl,
        scriptJson: flow,
        narrations: createNarrations(flow, params.components),
        createdAt,
        filePath,
      };

      await writeFile(filePath, JSON.stringify(record, null, 2), "utf8");
      return record;
    }),
  );

  return savedScripts;
}
