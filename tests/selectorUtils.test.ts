import { describe, expect, it } from "vitest";

import { buildInputValue, buildSelectorCandidates, isOtpStep } from "@/lib/runner/selectorUtils";

describe("selector utils", () => {
  it("keeps the stable selector and adds a prefix selector for dynamic ids", () => {
    const selectors = buildSelectorCandidates("cart-item-${item.id}", {
      intent: "select_cart_item",
      interaction: "click",
      tags: ["cart"],
      flowHints: ["checkout"],
      stableSelector: '[data-demo-id="cart-item-${item.id}"]',
    });

    expect(selectors).toContain('[data-demo-id="cart-item-${item.id}"]');
    expect(selectors).toContain('[data-demo-id^="cart-item-"]');
  });

  it("detects otp steps from metadata", () => {
    expect(
      isOtpStep("verify-otp", {
        intent: "verify_otp",
        interaction: "type",
        tags: ["auth"],
        flowHints: ["login"],
      }),
    ).toBe(true);
  });

  it("returns a useful default value for email fields", () => {
    expect(
      buildInputValue("login-email", {
        intent: "enter_email",
        interaction: "type",
        tags: ["auth"],
        flowHints: ["login"],
      }),
    ).toBe("demo@example.com");
  });
});
