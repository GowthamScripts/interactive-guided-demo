import { NextResponse } from "next/server";
import { z } from "zod";

import { answerQuestion } from "@/lib/agent3/questionAnswerer";
import type { Agent3AnswerResponse } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const requestSchema = z.object({
  question: z.string().min(1),
  stepId: z.string().optional(),
  component: z
    .object({
      intent: z.string().default(""),
      interaction: z.string().default("none"),
      tags: z.array(z.string()).default([]),
      flowHints: z.array(z.string()).default([]),
      role: z.string().optional(),
      type: z.string().optional(),
      context: z.string().optional(),
      repeating: z.boolean().optional(),
      navigationTarget: z.string().optional(),
      priority: z.number().optional(),
      page: z.string().optional(),
      file: z.string().optional(),
      component: z.string().optional(),
      tag: z.string().optional(),
      stableSelector: z.string().optional(),
      fallbackSelectors: z.array(z.string()).optional(),
      aiDescription: z.string().optional(),
    })
    .optional(),
});

export async function POST(request: Request) {
  try {
    const body = requestSchema.parse(await request.json());
    const text = await answerQuestion(body.question, body.stepId, body.component);

    return NextResponse.json<Agent3AnswerResponse>({ text });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to answer the question";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
