"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { createDemoGuide, DEMO_INTRODUCTION, getCurrentStepContext } from "@/lib/agent3/demoGuide";
import {
  canUseVoiceNarration,
  pauseVoice as pauseVoicePlayback,
  resumeVoice,
  speak,
  stopVoice as stopVoicePlayback,
} from "@/lib/agent3/voiceNarrator";
import type {
  Agent3AnswerResponse,
  Agent3ChatMessage,
  Agent3ExplainResponse,
  ComponentMapFile,
  RunSnapshot,
} from "@/lib/types";

function createChatMessage(role: Agent3ChatMessage["role"], text: string): Agent3ChatMessage {
  return {
    id: crypto.randomUUID(),
    role,
    text,
    timestamp: new Date().toISOString(),
  };
}

export function useVoiceGuide(params: {
  runId: string | null;
  snapshot: RunSnapshot | null;
  componentMap: ComponentMapFile | null;
}) {
  const { runId, snapshot, componentMap } = params;
  const guideRef = useRef(createDemoGuide());
  const [isGuideEnabled, setIsGuideEnabled] = useState(false);
  const [isVoicePaused, setIsVoicePaused] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [latestNarration, setLatestNarration] = useState<string | null>(null);
  const [chatMessages, setChatMessages] = useState<Agent3ChatMessage[]>([]);
  const [agent3Error, setAgent3Error] = useState<string | null>(null);
  const [processingTick, setProcessingTick] = useState(0);
  const isAnsweringRef = useRef(false);

  const currentStepContext = useMemo(
    () => getCurrentStepContext(snapshot, componentMap?.components),
    [snapshot, componentMap],
  );

  useEffect(() => {
    guideRef.current.reset(runId);
    setLatestNarration(null);
    setChatMessages([]);
    setAgent3Error(null);
    setIsVoicePaused(false);
    setProcessingTick(0);
    isAnsweringRef.current = false;
    stopVoicePlayback();
  }, [runId]);

  useEffect(() => {
    if (!isGuideEnabled || !snapshot || !runId || isBusy || isVoicePaused || isAnsweringRef.current) {
      return;
    }

    const transition = guideRef.current.consume(snapshot);
    if (!transition.shouldSpeakIntro && !transition.completedStepEvent) {
      return;
    }

    let cancelled = false;

    async function narrate() {
      setIsBusy(true);

      try {
        if (transition.shouldSpeakIntro) {
          await speak(DEMO_INTRODUCTION);
          if (!cancelled) {
            setLatestNarration(DEMO_INTRODUCTION);
          }
        }

        if (transition.completedStepEvent?.stepId) {
          const component = componentMap?.components?.[transition.completedStepEvent.stepId];
          const response = await fetch("/api/agent3/explain", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              stepId: transition.completedStepEvent.stepId,
              component,
            }),
          });

          const payload = (await response.json()) as Agent3ExplainResponse & { error?: string };
          if (!response.ok || !payload.text) {
            throw new Error(payload.error ?? "Unable to explain the current step.");
          }

          await speak(payload.text);
          if (!cancelled) {
            setLatestNarration(payload.text);
          }
        }
      } catch (error) {
        if (!cancelled) {
          setAgent3Error(error instanceof Error ? error.message : "Voice guide failed.");
        }
      } finally {
        if (!cancelled) {
          setIsBusy(false);
          setProcessingTick((value) => value + 1);
        }
      }
    }

    void narrate();

    return () => {
      cancelled = true;
    };
  }, [componentMap, isBusy, isGuideEnabled, isVoicePaused, processingTick, runId, snapshot]);

  async function askQuestion(question: string): Promise<void> {
    const trimmedQuestion = question.trim();
    if (!trimmedQuestion) {
      return;
    }

    setAgent3Error(null);
    setChatMessages((messages) => [...messages, createChatMessage("user", trimmedQuestion)]);
    setIsBusy(true);
    isAnsweringRef.current = true;
    stopVoicePlayback();

    try {
      const response = await fetch("/api/agent3/answer", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          question: trimmedQuestion,
          stepId: currentStepContext.stepId,
          component: currentStepContext.component,
        }),
      });

      const payload = (await response.json()) as Agent3AnswerResponse & { error?: string };
      if (!response.ok || !payload.text) {
        throw new Error(payload.error ?? "Unable to answer the question.");
      }

      setChatMessages((messages) => [...messages, createChatMessage("assistant", payload.text)]);
      setLatestNarration(payload.text);

      if (isGuideEnabled) {
        await speak(payload.text);
      }
    } catch (error) {
      setAgent3Error(error instanceof Error ? error.message : "Question answering failed.");
    } finally {
      isAnsweringRef.current = false;
      setIsBusy(false);
      setProcessingTick((value) => value + 1);
    }
  }

  function startVoiceGuide(): void {
    setAgent3Error(null);
    setIsGuideEnabled(true);
    if (isVoicePaused) {
      resumeVoice();
      setIsVoicePaused(false);
    }
    setProcessingTick((value) => value + 1);
  }

  function pauseVoiceGuide(): void {
    pauseVoicePlayback();
    setIsVoicePaused(true);
  }

  function stopVoiceGuide(): void {
    stopVoicePlayback();
    setIsGuideEnabled(false);
    setIsVoicePaused(false);
    setLatestNarration(null);
  }

  return {
    askQuestion,
    agent3Error,
    canUseVoice: canUseVoiceNarration(),
    chatMessages,
    currentStepComponent: currentStepContext.component,
    currentStepId: currentStepContext.stepId,
    isBusy,
    isGuideEnabled,
    isVoicePaused,
    latestNarration,
    pauseVoiceGuide,
    startVoiceGuide,
    stopVoiceGuide,
  };
}
