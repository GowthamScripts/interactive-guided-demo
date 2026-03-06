import type { ComponentDefinition } from "@/lib/types";

function toPrefixSelector(selector: string): string | undefined {
  const match = selector.match(/\[data-demo-id="([^"]*?)\$\{[^"]+"\]/);
  if (!match?.[1]) {
    return undefined;
  }

  return `[data-demo-id^="${match[1]}"]`;
}

function inferPrefixSelector(stepId: string): string | undefined {
  if (!stepId.includes("${")) {
    return undefined;
  }

  const prefix = stepId.split("${")[0];
  if (!prefix) {
    return undefined;
  }

  return `[data-demo-id^="${prefix}"]`;
}

export function buildSelectorCandidates(stepId: string, component?: ComponentDefinition): string[] {
  const selectors = new Set<string>();

  const stableSelector = component?.stableSelector?.trim();
  if (stableSelector) {
    selectors.add(stableSelector);
    const prefixSelector = toPrefixSelector(stableSelector);
    if (prefixSelector) {
      selectors.add(prefixSelector);
    }
  }

  for (const fallbackSelector of component?.fallbackSelectors ?? []) {
    const trimmed = fallbackSelector.trim();
    if (trimmed) {
      selectors.add(trimmed);
    }
  }

  const inferredPrefix = inferPrefixSelector(stepId);
  if (inferredPrefix) {
    selectors.add(inferredPrefix);
  }

  if (selectors.size === 0) {
    selectors.add(`[data-demo-id="${stepId}"]`);
  }

  return [...selectors];
}

export function isOtpStep(stepId: string, component?: ComponentDefinition): boolean {
  const haystack = [
    stepId,
    component?.intent,
    component?.aiDescription,
    ...(component?.tags ?? []),
    ...(component?.flowHints ?? []),
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  return haystack.includes("otp");
}

export function buildInputValue(stepId: string, component?: ComponentDefinition): string {
  if (isOtpStep(stepId, component)) {
    return "000000";
  }

  const haystack = [stepId, component?.intent, component?.aiDescription]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  if (haystack.includes("email")) {
    return "demo@example.com";
  }

  if (haystack.includes("phone") || haystack.includes("mobile")) {
    return "0770000000";
  }

  if (haystack.includes("name")) {
    return "Demo User";
  }

  return "demo";
}
