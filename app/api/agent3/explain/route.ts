import { NextResponse } from "next/server";
import { z } from "zod";

import { explainStep } from "@/lib/agent3/aiExplain";
import type { Agent3ExplainResponse } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const requestSchema = z.object({
  stepId: z.string().min(1),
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
    const text = await explainStep(body.stepId, body.component);

    return NextResponse.json<Agent3ExplainResponse>({ text });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to explain the current step";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
