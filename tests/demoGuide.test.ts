import { describe, expect, it } from "vitest";

import { createDemoGuide, DEMO_INTRODUCTION, getCurrentStepContext, isCompletedStepEvent } from "@/lib/agent3/demoGuide";
import type { ComponentMapFile, RunSnapshot } from "@/lib/types";

function createSnapshot(): RunSnapshot {
  return {
    runId: "run-1",
    status: "running",
    baseUrl: "https://example.com",
    startedAt: "2026-03-06T00:00:00.000Z",
    updatedAt: "2026-03-06T00:00:00.000Z",
    discoveredFlows: [],
    savedScripts: [],
    events: [
      {
        id: "event-1",
        status: "pending",
        message: "Running step add-to-cart",
        timestamp: "2026-03-06T00:00:01.000Z",
        stepId: "add-to-cart",
        flowName: "checkout_flow",
      },
      {
        id: "event-2",
        status: "success",
        message: "Completed step add-to-cart",
        timestamp: "2026-03-06T00:00:02.000Z",
        stepId: "add-to-cart",
        flowName: "checkout_flow",
      },
    ],
  };
}

describe("demo guide controller", () => {
  it("detects completed step events", () => {
    expect(
      isCompletedStepEvent({
        id: "1",
        status: "success",
        message: "Completed step add-to-cart",
        timestamp: "2026-03-06T00:00:02.000Z",
        stepId: "add-to-cart",
      }),
    ).toBe(true);
  });

  it("speaks intro once and deduplicates completed events", () => {
    const guide = createDemoGuide();
    const snapshot = createSnapshot();

    const first = guide.consume(snapshot);
    expect(first.shouldSpeakIntro).toBe(true);
    expect(first.completedStepEvent?.id).toBe("event-2");

    const second = guide.consume(snapshot);
    expect(second.shouldSpeakIntro).toBe(false);
    expect(second.completedStepEvent).toBeUndefined();
    expect(DEMO_INTRODUCTION).toContain("Welcome!");
  });

  it("returns the latest step context from the snapshot", () => {
    const componentMap: ComponentMapFile = {
      components: {
        "add-to-cart": {
          intent: "add_product_to_cart",
          interaction: "click",
          tags: ["cart"],
          flowHints: ["checkout"],
          aiDescription: "Adds the selected product to the cart",
        },
      },
    };

    const context = getCurrentStepContext(createSnapshot(), componentMap.components);
    expect(context.stepId).toBe("add-to-cart");
    expect(context.component?.aiDescription).toContain("selected product");
  });
});
