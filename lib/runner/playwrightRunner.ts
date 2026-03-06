import { chromium, type Locator, type Page } from "playwright";

import { runStore } from "@/lib/runStore";
import { buildInputValue, buildSelectorCandidates, isOtpStep } from "@/lib/runner/selectorUtils";
import type { ComponentDefinition, ComponentMapFile, DiscoveredFlow, OtpMode } from "@/lib/types";

async function resolveLocator(page: Page, stepId: string, component?: ComponentDefinition): Promise<Locator> {
  const selectors = buildSelectorCandidates(stepId, component);

  for (const selector of selectors) {
    const locator = page.locator(selector).first();
    if ((await locator.count()) > 0) {
      return locator;
    }
  }

  throw new Error(`Unable to resolve a selector for step "${stepId}".`);
}

async function waitForPageToSettle(page: Page): Promise<void> {
  await page.waitForLoadState("networkidle").catch(() => undefined);
}

function pageToken(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "");
}

async function openProductFromListing(page: Page, index = 0): Promise<boolean> {
  const product = page.locator('[data-demo-id^="product-card-"]').nth(index);

  if ((await product.count()) === 0) {
    return false;
  }

  await product.click();
  await waitForPageToSettle(page);
  return true;
}

async function ensurePage(page: Page, component?: ComponentDefinition): Promise<boolean> {
  if (!component?.page) {
    return false;
  }

  const url = page.url();
  if (url.toLowerCase().includes(pageToken(component.page))) {
    return false;
  }

  if (component.page === "ProductDetails") {
    return openProductFromListing(page);
  }

  return false;
}

async function prepareAddToCart(page: Page): Promise<{
  navigatedToProduct: boolean;
  switchedProduct: boolean;
}> {
  let navigatedToProduct = false;
  let switchedProduct = false;

  const currentButton = page.locator('[data-demo-id="add-to-cart"]').first();
  if ((await currentButton.count()) === 0) {
    navigatedToProduct = await openProductFromListing(page);
  }

  const addButton = page.locator('[data-demo-id="add-to-cart"]').first();
  if ((await addButton.count()) > 0 && (await addButton.isDisabled().catch(() => false))) {
    switchedProduct = await openProductFromListing(page, 1);
  }

  return { navigatedToProduct, switchedProduct };
}

async function executeStep(params: {
  runId: string;
  page: Page;
  flowName: string;
  stepId: string;
  component?: ComponentDefinition;
  otpMode: OtpMode;
}): Promise<"completed" | "skipped"> {
  const { runId, page, flowName, stepId, component, otpMode } = params;
  const interaction = component?.interaction ?? "click";

  const autoNavigated = await ensurePage(page, component);
  if (autoNavigated) {
    runStore.addEvent(runId, {
      status: "success",
      message: `Auto-navigated to ${component?.page} for ${stepId}`,
      flowName,
      stepId,
    });
  }

  if (stepId === "add-to-cart") {
    const preparation = await prepareAddToCart(page);

    if (preparation.navigatedToProduct) {
      runStore.addEvent(runId, {
        status: "success",
        message: "Opened a product before add-to-cart",
        flowName,
        stepId,
      });
    }

    if (preparation.switchedProduct) {
      runStore.addEvent(runId, {
        status: "warning",
        message: "First product was unavailable, switched to another product",
        flowName,
        stepId,
      });
    }
  }

  let locator: Locator;
  try {
    locator = await resolveLocator(page, stepId, component);
  } catch {
    runStore.addEvent(runId, {
      status: "warning",
      message: `Skipping step ${stepId} - element not found`,
      flowName,
      stepId,
    });
    return "skipped";
  }

  switch (interaction) {
    case "click":
      await locator.click();
      break;
    case "type": {
      let value = buildInputValue(stepId, component);
      if (otpMode === "manual" && isOtpStep(stepId, component)) {
        runStore.addEvent(runId, {
          status: "warning",
          message: `Waiting for OTP input at ${stepId}`,
          flowName,
          stepId,
        });

        value = await runStore.requestOtp(runId, {
          flowName,
          stepId,
          prompt: `Enter the OTP for ${flowName}`,
        });
      }

      await locator.fill(value);
      break;
    }
    case "wait":
      await locator.waitFor({ state: "visible", timeout: 10_000 });
      break;
    case "none":
      return "completed";
    default:
      runStore.addEvent(runId, {
        status: "warning",
        message: `Skipped unsupported interaction "${interaction}" for ${stepId}`,
        flowName,
        stepId,
      });
      return "skipped";
  }

  if (component?.navigationTarget) {
    await waitForPageToSettle(page);
  }

  return "completed";
}

export async function runDiscoveredFlows(params: {
  runId: string;
  baseUrl: string;
  componentMap: ComponentMapFile;
  flows: DiscoveredFlow[];
  otpMode: OtpMode;
}): Promise<void> {
  const browser = await chromium.launch({
    headless: process.env.PLAYWRIGHT_HEADLESS === "true" || Boolean(process.env.CI),
  });

  const page = await browser.newPage();

  try {
    await page.goto(params.baseUrl, { waitUntil: "domcontentloaded" });

    runStore.addEvent(params.runId, {
      status: "success",
      message: "Opened homepage",
    });

    for (const flow of params.flows) {
      runStore.addEvent(params.runId, {
        status: "pending",
        message: `Starting flow: ${flow.name}`,
        flowName: flow.name,
      });

      for (const stepId of flow.steps) {
        const component = params.componentMap.components[stepId];
        runStore.addEvent(params.runId, {
          status: "pending",
          message: `Running step ${stepId}`,
          flowName: flow.name,
          stepId,
        });

        try {
          const result = await executeStep({
            runId: params.runId,
            page,
            flowName: flow.name,
            stepId,
            component,
            otpMode: params.otpMode,
          });

          if (result === "completed") {
            runStore.addEvent(params.runId, {
              status: "success",
              message: `Completed step ${stepId}`,
              flowName: flow.name,
              stepId,
            });
          }
        } catch (error) {
          const message = error instanceof Error ? error.message : "Unknown step error";
          runStore.addEvent(params.runId, {
            status: "error",
            message: `Failed step ${stepId}: ${message}`,
            flowName: flow.name,
            stepId,
          });
          throw error;
        }
      }
    }
  } finally {
    await page.close().catch(() => undefined);
    await browser.close().catch(() => undefined);
  }
}
