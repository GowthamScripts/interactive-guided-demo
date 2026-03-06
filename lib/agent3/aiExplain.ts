import OpenAI from "openai";

import type { ComponentDefinition } from "@/lib/types";

function getRequiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }

  return value;
}

function flattenMessageContent(content: unknown): string {
  if (typeof content === "string") {
    return content.trim();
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

function createClient(): OpenAI {
  return new OpenAI({
    apiKey: getRequiredEnv("OPENAI_API_KEY"),
    baseURL: process.env.OPENAI_BASE_URL,
  });
}

function sanitizeNarration(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

export async function explainStep(stepId: string, component?: ComponentDefinition): Promise<string> {
  const client = createClient();
  const model = getRequiredEnv("OPENAI_MODEL");

  const completion = await client.chat.completions.create({
    model,
    temperature: 0.4,
    max_tokens: 80,
    messages: [
      {
        role: "system",
        content: "You explain demo steps in one short customer-friendly sentence.",
      },
      {
        role: "user",
        content: `You are a product demo assistant.

Explain the current step of a product demo to a customer.

Step ID:
${stepId}

Component description:
${component?.aiDescription ?? "Not provided"}

Intent:
${component?.intent ?? "Not provided"}

Rules:

* Use simple language
* One short sentence
* Focus on product value
* Keep the answer under 30 words`,
      },
    ],
  });

  const text = sanitizeNarration(flattenMessageContent(completion.choices[0]?.message?.content));

  if (!text) {
    return "This step highlights a key part of the shopping experience.";
  }

  return text;
}
