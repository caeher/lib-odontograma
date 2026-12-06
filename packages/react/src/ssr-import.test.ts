// @vitest-environment node

import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { OdontogramChart } from "./index.js";

describe("React adapter module", () => {
  it("renders an empty host on the server without document or window", () => {
    expect("document" in globalThis).toBe(false);
    expect("window" in globalThis).toBe(false);

    const html = renderToString(
      createElement(OdontogramChart, {
        plugins: [{ id: "ssr-probe" }] as never,
        defaultData: {
          marks: [
            {
              id: "demo-caries",
              tooth: "16",
              surfaces: ["O"],
              type: "caries",
              status: "existing",
            },
          ],
        },
        options: { initialView: "permanent", height: 420 },
      }),
    );

    expect(html).toContain("odontogram-chart");
    expect(html).not.toContain("odontogram-host");
    expect(html).not.toContain("<svg");
    expect("document" in globalThis).toBe(false);
    expect("window" in globalThis).toBe(false);
    expect(OdontogramChart.displayName).toBe("OdontogramChart");
  });
});
