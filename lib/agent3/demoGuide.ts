import type { ComponentDefinition, DemoRunEvent, RunSnapshot } from "@/lib/types";

export const DEMO_INTRODUCTION =
  "Welcome! I will guide you through this product demo. Let's start by exploring the main shopping flow.";

export interface GuideTransition {
  shouldSpeakIntro: boolean;
  completedStepEvent?: DemoRunEvent;
}

export interface CurrentStepContext {
  event?: DemoRunEvent;
  stepId?: string;
  component?: ComponentDefinition;
}

export interface DemoGuideController {
  reset(runId?: string | null): void;
  consume(snapshot: RunSnapshot | null): GuideTransition;
}

export function isCompletedStepEvent(event: DemoRunEvent): boolean {
  return event.status === "success" && Boolean(event.stepId) && event.message.startsWith("Completed step ");
}

export function getCurrentStepContext(
  snapshot: RunSnapshot | null,
  components?: Record<string, ComponentDefinition>,
): CurrentStepContext {
  if (!snapshot) {
    return {};
  }

  const event = [...snapshot.events].reverse().find((entry) => Boolean(entry.stepId));
  if (!event?.stepId) {
    return {};
  }

  return {
    event,
    stepId: event.stepId,
    component: components?.[event.stepId],
  };
}

export function createDemoGuide(): DemoGuideController {
  let activeRunId: string | null = null;
  let hasSpokenIntro = false;
  let narratedEventIds = new Set<string>();

  return {
    reset(runId) {
      activeRunId = runId ?? null;
      hasSpokenIntro = false;
      narratedEventIds = new Set<string>();
    },
    consume(snapshot) {
      if (!snapshot) {
        return { shouldSpeakIntro: false };
      }

      if (snapshot.runId !== activeRunId) {
        activeRunId = snapshot.runId;
        hasSpokenIntro = false;
        narratedEventIds = new Set<string>();
      }

      const completedStepEvent = [...snapshot.events]
        .reverse()
        .find((event) => isCompletedStepEvent(event) && !narratedEventIds.has(event.id));

      const shouldSpeakIntro = !hasSpokenIntro && snapshot.events.length > 0;
      if (shouldSpeakIntro) {
        hasSpokenIntro = true;
      }

      if (completedStepEvent) {
        narratedEventIds.add(completedStepEvent.id);
      }

      return {
        shouldSpeakIntro,
        completedStepEvent,
      };
    },
  };
}
