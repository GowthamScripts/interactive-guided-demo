"use client";

interface DemoVoicePanelProps {
  canUseVoice: boolean;
  currentStepId?: string;
  isBusy: boolean;
  isGuideEnabled: boolean;
  isVoicePaused: boolean;
  latestNarration: string | null;
  onPause: () => void;
  onStart: () => void;
  onStop: () => void;
}

function formatLabel(value?: string): string {
  if (!value) {
    return "No active step";
  }

  return value.replace(/[-_]+/g, " ");
}

export function DemoVoicePanel(props: DemoVoicePanelProps) {
  const {
    canUseVoice,
    currentStepId,
    isBusy,
    isGuideEnabled,
    isVoicePaused,
    latestNarration,
    onPause,
    onStart,
    onStop,
  } = props;

  return (
    <div className="panel">
      <div className="panel-header">
        <div>
          <h2>Live Demo Guide</h2>
          <p className="helper-text">
            Agent3 narrates the current demo step and gives simple product explanations.
          </p>
        </div>
        <span className="status-pill">
          {!canUseVoice ? "unsupported" : isVoicePaused ? "paused" : isGuideEnabled ? "active" : "idle"}
        </span>
      </div>

      <div className="button-row">
        <button className="primary-button compact-button" disabled={!canUseVoice} onClick={onStart} type="button">
          Start Voice Guide
        </button>
        <button
          className="secondary-button compact-button"
          disabled={!canUseVoice || !isGuideEnabled}
          onClick={onPause}
          type="button"
        >
          Pause Voice
        </button>
        <button
          className="secondary-button compact-button"
          disabled={!canUseVoice || (!isGuideEnabled && !isVoicePaused)}
          onClick={onStop}
          type="button"
        >
          Stop Voice
        </button>
      </div>

      {!canUseVoice ? (
        <p className="helper-text">Speech synthesis is not available in this browser.</p>
      ) : null}

      <div className="voice-summary">
        <p className="helper-text">Current step</p>
        <p>{formatLabel(currentStepId)}</p>
      </div>

      <div className="voice-summary">
        <p className="helper-text">Latest narration</p>
        <p>{latestNarration ?? "Voice explanations will appear here when the guide starts."}</p>
      </div>

      {isBusy ? <p className="helper-text">Agent3 is preparing the next explanation...</p> : null}
    </div>
  );
}
