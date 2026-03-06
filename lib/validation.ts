import { z } from "zod";

import type { ComponentMapFile, DiscoveredFlow, FlowHintsFile } from "@/lib/types";

const componentDefinitionSchema = z.object({
  intent: z.string().default(""),
  type: z.string().optional(),
  role: z.string().optional(),
  interaction: z.string().default("none"),
  context: z.string().optional(),
  repeating: z.boolean().optional(),
  navigationTarget: z.string().optional(),
  tags: z.array(z.string()).default([]),
  flowHints: z.array(z.string()).default([]),
  priority: z.number().optional(),
  page: z.string().optional(),
  file: z.string().optional(),
  component: z.string().optional(),
  tag: z.string().optional(),
  stableSelector: z.string().optional(),
  fallbackSelectors: z.array(z.string()).optional(),
  aiDescription: z.string().optional(),
});

const flowSchema = z.object({
  name: z.string().min(1),
  steps: z.array(z.string().min(1)).min(1),
  rationale: z.string().optional(),
});

export const componentMapSchema = z.object({
  version: z.string().optional(),
  generatedAt: z.string().optional(),
  components: z.record(z.string(), componentDefinitionSchema),
});

export const flowHintsSchema = z.object({
  flows: z.array(
    z.object({
      name: z.string().min(1),
      steps: z.array(z.string().min(1)).min(1),
      description: z.string().optional(),
    }),
  ),
});

export const discoveredFlowsSchema = z.object({
  flows: z.array(flowSchema).min(1),
});

export function parseComponentMap(value: unknown): ComponentMapFile {
  return componentMapSchema.parse(value);
}

export function parseFlowHints(value: unknown): FlowHintsFile {
  return flowHintsSchema.parse(value);
}

export function parseDiscoveredFlows(value: unknown): { flows: DiscoveredFlow[] } {
  return discoveredFlowsSchema.parse(value);
}

export function extractJsonObject(raw: string): string {
  const fenced = raw.match(/```json\s*([\s\S]*?)```/i) ?? raw.match(/```\s*([\s\S]*?)```/);
  if (fenced?.[1]) {
    return fenced[1].trim();
  }

  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");

  if (start === -1 || end === -1 || end <= start) {
    throw new Error("The AI response did not contain a JSON object.");
  }

  return raw.slice(start, end + 1);
}

export function normalizeAiFlowResponse(raw: string): { flows: DiscoveredFlow[] } {
  const parsed = JSON.parse(extractJsonObject(raw)) as unknown;
  return parseDiscoveredFlows(parsed);
}
