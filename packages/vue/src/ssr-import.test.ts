// @vitest-environment node

import { describe, expect, it } from "vitest";
import { OdontogramChart } from "./index.js";

describe("Vue adapter module", () => {
  it("imports on the server without document or window", () => {
    expect("document" in globalThis).toBe(false);
    expect("window" in globalThis).toBe(false);
    expect(OdontogramChart.name).toBe("OdontogramChart");
  });
});
