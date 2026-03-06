"use client";

import { useEffect, useMemo, useState } from "react";

import { DemoChatPanel } from "@/components/demo/DemoChatPanel";
import { DemoVoicePanel } from "@/components/demo/DemoVoicePanel";
import { useVoiceGuide } from "@/components/demo/useVoiceGuide";
import type { ComponentMapFile, OtpMode, RunSnapshot } from "@/lib/types";
import { parseComponentMap } from "@/lib/validation";

function formatLabel(value: string): string {
  return value.replace(/[-_]+/g, " ");
}

function fileNameFromPath(path: string): string {
  const parts = path.split("/");
  return parts[parts.length - 1] ?? path;
}

const statusTone: Record<string, string> = {
  pending: "event event-pending",
  success: "event event-success",
  warning: "event event-warning",
  error: "event event-error",
};

export default function Page() {
  const [baseUrl, setBaseUrl] = useState("");
  const [otpMode, setOtpMode] = useState<OtpMode>("demo");
  const [componentMapFile, setComponentMapFile] = useState<File | null>(null);
  const [componentMap, setComponentMap] = useState<ComponentMapFile | null>(null);
  const [flowHintsFile, setFlowHintsFile] = useState<File | null>(null);
  const [runId, setRunId] = useState<string | null>(null);
  const [snapshot, setSnapshot] = useState<RunSnapshot | null>(null);
  const [otpValue, setOtpValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    agent3Error,
    askQuestion,
    canUseVoice,
    chatMessages,
    currentStepId,
    isBusy: isAgent3Busy,
    isGuideEnabled,
    isVoicePaused,
    latestNarration,
    pauseVoiceGuide,
    startVoiceGuide,
    stopVoiceGuide,
  } = useVoiceGuide({
    runId,
    snapshot,
    componentMap,
  });

  useEffect(() => {
    if (!runId) {
      return undefined;
    }

    const source = new EventSource(`/api/demo-events/${runId}`);

    source.onmessage = (event) => {
      const nextSnapshot = JSON.parse(event.data) as RunSnapshot;
      setSnapshot(nextSnapshot);
      setError(nextSnapshot.error ?? null);

      if (nextSnapshot.status === "completed" || nextSnapshot.status === "failed") {
        source.close();
        setIsSubmitting(false);
      }
    };

    source.onerror = () => {
      setError("Progress stream disconnected.");
      source.close();
      setIsSubmitting(false);
    };

    return () => {
      source.close();
    };
  }, [runId]);

  const discoveredFlows = useMemo(() => snapshot?.discoveredFlows ?? [], [snapshot]);
  const savedScripts = useMemo(() => snapshot?.savedScripts ?? [], [snapshot]);

  async function handleComponentMapChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    setComponentMapFile(file);

    if (!file) {
      setComponentMap(null);
      return;
    }

    try {
      const parsed = parseComponentMap(JSON.parse(await file.text()));
      setComponentMap(parsed);
      setError(null);
    } catch (parseError) {
      setComponentMap(null);
      setError(parseError instanceof Error ? parseError.message : "Invalid component-map.json");
    }
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!componentMapFile || !componentMap) {
      setError("Please upload component-map.json before starting a run.");
      return;
    }

    setError(null);
    setSnapshot(null);
    setRunId(null);
    setIsSubmitting(true);

    const formData = new FormData();
    formData.append("componentMap", componentMapFile);
    formData.append("baseUrl", baseUrl);
    formData.append("otpMode", otpMode);

    if (flowHintsFile) {
      formData.append("flowHints", flowHintsFile);
    }

    try {
      const response = await fetch("/api/run-demo", {
        method: "POST",
        body: formData,
      });

      const payload = (await response.json()) as { runId?: string; error?: string };
      if (!response.ok || !payload.runId) {
        throw new Error(payload.error ?? "Unable to start the demo run.");
      }

      setRunId(payload.runId);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Unknown submit error");
      setIsSubmitting(false);
    }
  }

  async function submitOtp() {
    if (!runId) {
      return;
    }

    setError(null);

    try {
      const response = await fetch(`/api/run-demo/${runId}/otp`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ otp: otpValue }),
      });

      const payload = (await response.json()) as { error?: string };
      if (!response.ok) {
        throw new Error(payload.error ?? "Unable to submit OTP.");
      }

      setOtpValue("");
    } catch (otpError) {
      setError(otpError instanceof Error ? otpError.message : "Unknown OTP submit error");
    }
  }

  return (
    <main className="page-shell">
      <section className="hero">
        <div>
          <p className="eyebrow">Agent2</p>
          <h1>AI Demo Flow Discovery + Runner</h1>
          <p className="hero-copy">
            Upload a component map, let AI discover the strongest demo flows, and run them through
            Playwright while the UI streams live progress.
          </p>
        </div>
      </section>

      <section className="grid">
        <form className="panel" onSubmit={handleSubmit}>
          <h2>Run Demo</h2>

          <label className="field">
            <span>Component map</span>
            <input
              accept=".json,application/json"
              required
              type="file"
              onChange={(event) => void handleComponentMapChange(event)}
            />
          </label>

          <label className="field">
            <span>Flow hints</span>
            <input
              accept=".json,application/json"
              type="file"
              onChange={(event) => setFlowHintsFile(event.target.files?.[0] ?? null)}
            />
          </label>

          <label className="field">
            <span>Base URL</span>
            <input
              placeholder="https://example.com"
              required
              type="url"
              value={baseUrl}
              onChange={(event) => setBaseUrl(event.target.value)}
            />
          </label>

          <label className="field">
            <span>OTP mode</span>
            <select value={otpMode} onChange={(event) => setOtpMode(event.target.value as OtpMode)}>
              <option value="demo">Demo mode (auto-fill 000000)</option>
              <option value="manual">Manual mode (pause for OTP)</option>
            </select>
          </label>

          <button className="primary-button" disabled={isSubmitting} type="submit">
            {isSubmitting ? "Running..." : "Run Demo"}
          </button>

          {error ? <p className="error-text">{error}</p> : null}
          {runId ? <p className="helper-text">Run ID: {runId}</p> : null}
        </form>

        <div className="panel">
          <h2>Live Progress</h2>
          <div className="status-row">
            <span className="status-pill">{snapshot?.status ?? "idle"}</span>
            <span className="helper-text">{snapshot?.baseUrl ?? "No run started yet."}</span>
          </div>

          <div className="event-list">
            {(snapshot?.events ?? []).length === 0 ? (
              <p className="helper-text">Progress events will appear here after the run starts.</p>
            ) : (
              snapshot?.events.map((entry) => (
                <article className={statusTone[entry.status] ?? "event"} key={entry.id}>
                  <strong>{entry.status === "success" ? "✔" : entry.status === "error" ? "!" : "…"}</strong>
                  <div>
                    <p>{entry.message}</p>
                    <small>{new Date(entry.timestamp).toLocaleTimeString()}</small>
                  </div>
                </article>
              ))
            )}
          </div>

          {snapshot?.otpRequest ? (
            <div className="otp-box">
              <p>{snapshot.otpRequest.prompt}</p>
              <div className="otp-row">
                <input
                  placeholder="Enter OTP"
                  value={otpValue}
                  onChange={(event) => setOtpValue(event.target.value)}
                />
                <button className="secondary-button" onClick={submitOtp} type="button">
                  Submit OTP
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </section>

      <section className="grid">
        <DemoVoicePanel
          canUseVoice={canUseVoice}
          currentStepId={currentStepId}
          isBusy={isAgent3Busy}
          isGuideEnabled={isGuideEnabled}
          isVoicePaused={isVoicePaused}
          latestNarration={latestNarration}
          onPause={pauseVoiceGuide}
          onStart={startVoiceGuide}
          onStop={stopVoiceGuide}
        />

        <DemoChatPanel
          chatMessages={chatMessages}
          currentStepId={currentStepId}
          error={agent3Error}
          isBusy={isAgent3Busy}
          onAskQuestion={askQuestion}
        />
      </section>

      <section className="grid">
        <div className="panel">
          <h2>Discovered Flows</h2>
          {discoveredFlows.length === 0 ? (
            <p className="helper-text">No flows discovered yet.</p>
          ) : (
            <div className="flow-list">
              {discoveredFlows.map((flow) => (
                <article className="flow-card" key={flow.name}>
                  <h3>{formatLabel(flow.name)}</h3>
                  <ol>
                    {flow.steps.map((stepId) => (
                      <li key={`${flow.name}-${stepId}`}>{formatLabel(stepId)}</li>
                    ))}
                  </ol>
                </article>
              ))}
            </div>
          )}
        </div>

        <div className="panel">
          <h2>Saved Scripts</h2>
          {savedScripts.length === 0 ? (
            <p className="helper-text">Saved script metadata will appear after a successful run.</p>
          ) : (
            <div className="flow-list">
              {savedScripts.map((script) => (
                <article className="flow-card" key={script.id}>
                  <h3>{formatLabel(script.flowName)}</h3>
                  <p className="helper-text">{fileNameFromPath(script.filePath)}</p>
                  <p className="helper-text">{script.baseUrl}</p>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
