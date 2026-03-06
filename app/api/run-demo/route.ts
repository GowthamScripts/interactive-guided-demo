import { NextResponse } from "next/server";

import { processRun } from "@/lib/orchestrator";
import { runStore } from "@/lib/runStore";
import type { OtpMode } from "@/lib/types";
import { parseComponentMap, parseFlowHints } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function readFileField(formData: FormData, key: string): File {
  const entry = formData.get(key);
  if (!(entry instanceof File)) {
    throw new Error(`Missing required file field: ${key}`);
  }

  return entry;
}

function readTextField(formData: FormData, key: string): string {
  const entry = formData.get(key);
  if (typeof entry !== "string" || !entry.trim()) {
    throw new Error(`Missing required field: ${key}`);
  }

  return entry.trim();
}

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const componentMapFile = readFileField(formData, "componentMap");
    const flowHintsFile = formData.get("flowHints");
    const otpMode = (formData.get("otpMode") === "manual" ? "manual" : "demo") as OtpMode;
    const baseUrl = readTextField(formData, "baseUrl");

    new URL(baseUrl);

    const componentMap = parseComponentMap(JSON.parse(await componentMapFile.text()));
    const flowHints =
      flowHintsFile instanceof File && flowHintsFile.size > 0
        ? parseFlowHints(JSON.parse(await flowHintsFile.text()))
        : undefined;

    const run = runStore.createRun(baseUrl);
    runStore.addEvent(run.runId, {
      status: "pending",
      message: "Run queued",
    });

    void processRun(run.runId, {
      baseUrl,
      componentMap,
      flowHints,
      otpMode,
    });

    return NextResponse.json(
      {
        runId: run.runId,
      },
      { status: 202 },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to start demo run";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
