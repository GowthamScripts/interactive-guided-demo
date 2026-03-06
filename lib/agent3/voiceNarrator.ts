const DEFAULT_RATE = 1;
const DEFAULT_PITCH = 1;

function getSpeechSynthesis(): SpeechSynthesis | null {
  if (typeof window === "undefined" || typeof window.speechSynthesis === "undefined") {
    return null;
  }

  return window.speechSynthesis;
}

export function canUseVoiceNarration(): boolean {
  return getSpeechSynthesis() !== null && typeof window.SpeechSynthesisUtterance !== "undefined";
}

export function speak(text: string): Promise<void> {
  const synth = getSpeechSynthesis();
  if (!synth || !text.trim()) {
    return Promise.resolve();
  }

  synth.cancel();

  return new Promise<void>((resolve) => {
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = DEFAULT_RATE;
    utterance.pitch = DEFAULT_PITCH;
    utterance.onend = () => resolve();
    utterance.onerror = () => resolve();
    synth.speak(utterance);
  });
}

export function pauseVoice(): void {
  getSpeechSynthesis()?.pause();
}

export function resumeVoice(): void {
  getSpeechSynthesis()?.resume();
}

export function stopVoice(): void {
  getSpeechSynthesis()?.cancel();
}
