import OpenAI from "openai";

import type { ComponentMapFile, ComponentSummary, DiscoveredFlow, FlowHintsFile } from "@/lib/types";
import { normalizeAiFlowResponse } from "@/lib/validation";

function getRequiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }

  return value;
}

function summarizeComponents(componentMap: ComponentMapFile): ComponentSummary[] {
  return Object.entries(componentMap.components)
    .map(([id, component]) => ({
      id,
      intent: component.intent,
      role: component.role,
      interaction: component.interaction,
      tags: component.tags ?? [],
      flowHints: component.flowHints ?? [],
      priority: component.priority,
      page: component.page,
      navigationTarget: component.navigationTarget,
      stableSelector: component.stableSelector,
      aiDescription: component.aiDescription,
    }))
    .sort((left, right) => (right.priority ?? 0) - (left.priority ?? 0));
}

function buildPrompt(componentMap: ComponentMapFile, flowHints?: FlowHintsFile): string {
  const summarizedComponents = summarizeComponents(componentMap);

  return [
    "You are a UI demo flow discovery engine.",
    "",
    "Given a list of UI components from component-map.json, generate logical user demo flows.",
    "",
    "Rules:",
    "1. Use intent and flowHints to detect flows.",
    "2. Checkout flows usually include: add-to-cart -> cart -> checkout.",
    "3. Auth flows include: login -> send_otp -> verify_otp.",
    "4. Address flows include: add-address -> save-address.",
    "5. Use priority to order steps.",
    "6. Only reference component IDs that exist in the supplied component list.",
    "7. Return compact JSON with the shape {\"flows\":[{\"name\":\"...\",\"steps\":[\"...\"]}]}.",
    "8. Prefer 2-5 high-value flows rather than listing every possible action.",
    "9. If a component belongs to the ProductDetails page, the flow should include a step that opens a product before interacting with ProductDetails-only actions such as add-to-cart.",
    "",
    "Component summaries:",
    JSON.stringify(summarizedComponents, null, 2),
    "",
    "Optional flow hints:",
    JSON.stringify(flowHints ?? { flows: [] }, null, 2),
  ].join("\n");
}

function flattenMessageContent(content: unknown): string {
  if (typeof content === "string") {
    return content;
  }

  if (!Array.isArray(content)) {
    return "";
  }

  return content
    .map((item) => {
      if (
        typeof item === "object" &&
        item !== null &&
        "text" in item &&
        typeof item.text === "string"
      ) {
        return item.text;
      }

      return "";
    })
    .join("\n")
    .trim();
}

export async function discoverFlows(params: {
  componentMap: ComponentMapFile;
  flowHints?: FlowHintsFile;
}): Promise<DiscoveredFlow[]> {
  const apiKey = getRequiredEnv("OPENAI_API_KEY");
  const model = getRequiredEnv("OPENAI_MODEL");
  const baseURL = process.env.OPENAI_BASE_URL;

  const client = new OpenAI({
    apiKey,
    baseURL,
  });

  const completion = await client.chat.completions.create({
    model,
    temperature: 0.2,
    response_format: { type: "json_object" },
    messages: [
      {
        role: "system",
        content: "You generate valid JSON only.",
      },
      {
        role: "user",
        content: buildPrompt(params.componentMap, params.flowHints),
      },
    ],
  });

  const content = flattenMessageContent(completion.choices[0]?.message?.content);
  if (!content) {
    throw new Error("The AI provider returned an empty response.");
  }

  const parsed = normalizeAiFlowResponse(content);

  const validFlows = parsed.flows.filter((flow) =>
    flow.steps.every((stepId) => stepId in params.componentMap.components),
  );

  if (validFlows.length === 0) {
    throw new Error("The AI response did not contain any flows with valid component IDs.");
  }

  return validFlows;
}
