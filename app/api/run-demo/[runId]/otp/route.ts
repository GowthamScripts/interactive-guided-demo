import { NextResponse } from "next/server";

import { runStore } from "@/lib/runStore";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ runId: string }> },
) {
  const { runId } = await params;
  const snapshot = runStore.getSnapshot(runId);

  if (!snapshot) {
    return NextResponse.json({ error: "Run not found" }, { status: 404 });
  }

  const body = (await request.json()) as { otp?: string };
  const otp = body.otp?.trim();

  if (!otp) {
    return NextResponse.json({ error: "OTP is required" }, { status: 400 });
  }

  const resolved = runStore.resolveOtp(runId, otp);
  if (!resolved) {
    return NextResponse.json({ error: "This run is not waiting for OTP input" }, { status: 409 });
  }

  runStore.addEvent(runId, {
    status: "success",
    message: "OTP submitted from UI",
  });

  return NextResponse.json({ success: true });
}
