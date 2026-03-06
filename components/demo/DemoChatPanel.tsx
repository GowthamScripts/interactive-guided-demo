"use client";

import { useMemo, useRef, useState } from "react";

import type { Agent3ChatMessage } from "@/lib/types";

declare global {
  interface Window {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  }
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
  isFinal?: boolean;
  length: number;
}

interface SpeechRecognitionEventLike {
  results: {
    0: SpeechRecognitionResultLike;
    length: number;
  };
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  start: () => void;
}

interface SpeechRecognitionConstructor {
  new (): SpeechRecognitionLike;
}

interface DemoChatPanelProps {
  chatMessages: Agent3ChatMessage[];
  currentStepId?: string;
  error?: string | null;
  isBusy: boolean;
  onAskQuestion: (question: string) => Promise<void>;
}

function formatLabel(value?: string): string {
  if (!value) {
    return "No active step yet";
  }

  return value.replace(/[-_]+/g, " ");
}

export function DemoChatPanel({ chatMessages, currentStepId, error, isBusy, onAskQuestion }: DemoChatPanelProps) {
  const [question, setQuestion] = useState("");
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  const canUseVoiceInput = useMemo(() => {
    if (typeof window === "undefined") {
      return false;
    }

    return Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
  }, []);

  async function submitQuestion(value: string) {
    const trimmed = value.trim();
    if (!trimmed) {
      return;
    }

    setQuestion("");
    await onAskQuestion(trimmed);
  }

  function startVoiceInput() {
    if (!canUseVoiceInput || typeof window === "undefined") {
      return;
    }

    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) {
      return;
    }

    recognitionRef.current?.onend?.();
    const recognition = new Recognition();
    recognition.lang = "en-US";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.onend = () => {
      setIsListening(false);
    };
    recognition.onerror = () => {
      setIsListening(false);
    };
    recognition.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript ?? "";
      if (transcript) {
        setQuestion(transcript);
        void submitQuestion(transcript);
      }
    };

    recognitionRef.current = recognition;
    setIsListening(true);
    recognition.start();
  }

  return (
    <div className="panel">
      <div className="panel-header">
        <div>
          <h2>Ask About This Demo</h2>
          <p className="helper-text">Ask questions about the current step and let Agent3 answer in plain language.</p>
        </div>
        <span className="status-pill">{formatLabel(currentStepId)}</span>
      </div>

      <div className="chat-history">
        {chatMessages.length === 0 ? (
          <p className="helper-text">Ask about this demo step...</p>
        ) : (
          chatMessages.map((message) => (
            <article
              className={`chat-message ${message.role === "assistant" ? "chat-message-assistant" : "chat-message-user"}`}
              key={message.id}
            >
              <p>{message.text}</p>
              <small>{new Date(message.timestamp).toLocaleTimeString()}</small>
            </article>
          ))
        )}
      </div>

      <div className="chat-input-row">
        <input
          placeholder="Ask about this demo step..."
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
        />
        <button
          className="primary-button compact-button"
          disabled={isBusy || !question.trim()}
          onClick={() => void submitQuestion(question)}
          type="button"
        >
          Ask
        </button>
        <button
          className="secondary-button compact-button"
          disabled={isBusy || !canUseVoiceInput || isListening}
          onClick={startVoiceInput}
          type="button"
        >
          Speak Question
        </button>
      </div>

      {isListening ? <p className="helper-text">Listening for your question...</p> : null}
      {!canUseVoiceInput ? <p className="helper-text">Voice input is not available in this browser.</p> : null}
      {error ? <p className="error-text">{error}</p> : null}
    </div>
  );
}
