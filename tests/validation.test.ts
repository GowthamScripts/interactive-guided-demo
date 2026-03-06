import { describe, expect, it } from "vitest";

import { normalizeAiFlowResponse, parseComponentMap, parseFlowHints } from "@/lib/validation";

describe("validation helpers", () => {
  it("parses the uploaded component map shape", () => {
    const componentMap = parseComponentMap({
      version: "1.1",
      generatedAt: "2026-03-06T06:42:19.235Z",
      components: {
        "add-to-cart": {
          intent: "add_product_to_cart",
          interaction: "click",
          tags: ["cart"],
          flowHints: ["checkout"],
        },
      },
    });

    expect(componentMap.components["add-to-cart"]?.interaction).toBe("click");
  });

  it("parses optional flow hints", () => {
    const flowHints = parseFlowHints({
      flows: [
        {
          name: "checkout_flow",
          steps: ["add-to-cart", "cart-checkout-button"],
        },
      ],
    });

    expect(flowHints.flows).toHaveLength(1);
  });

  it("extracts JSON wrapped in markdown fences", () => {
    const response = normalizeAiFlowResponse(`
\`\`\`json
{"flows":[{"name":"checkout_flow","steps":["add-to-cart","cart-checkout-button"]}]}
\`\`\`
`);

    expect(response.flows[0]?.name).toBe("checkout_flow");
  });
});
