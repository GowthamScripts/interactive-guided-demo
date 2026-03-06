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

export async function answerQuestion(
  question: string,
  stepId?: string,
  component?: ComponentDefinition,
): Promise<string> {
  const client = createClient();
  const model = getRequiredEnv("OPENAI_MODEL");

  const completion = await client.chat.completions.create({
    model,
    temperature: 0.4,
    max_tokens: 160,
    messages: [
      {
        role: "system",
        content: "You are a helpful product demo assistant. Answer clearly, simply, and briefly.",
      },
      {
        role: "user",
        content: `You are a helpful product demo assistant.

User question:
${question}

Current demo step:
${stepId ?? "Unknown"}

Component description:
${component?.aiDescription ?? "Not provided"}

Intent:
${component?.intent ?? "Not provided"}

Explain clearly and simply.

Rules:
* Reference the current step when relevant
* Focus on customer value
* Keep the answer concise
* Avoid technical implementation details`,
      },
    ],
  });

  const text = flattenMessageContent(completion.choices[0]?.message?.content).replace(/\s+/g, " ").trim();

  if (!text) {
    return "This step helps the customer move smoothly through the demo experience.";
  }

  return text;
}
