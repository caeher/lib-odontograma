import { afterEach, describe, expect, it, vi } from "vitest";
import { Odontogram } from "@odontogram/core";
import { svgPlugin } from "./index.js";

const PAYLOAD = `<img src=x onerror="alert(1)"><script>alert(1)</script>`;

describe("untrusted labels stay text", () => {
  let container: HTMLElement;

  afterEach(() => {
    container?.remove();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("renders hook, legend, locale, and mark text without creating elements or calling the network", () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    const setItem = vi.spyOn(Storage.prototype, "setItem");
    container = document.createElement("div");
    document.body.appendChild(container);

    const chart = new Odontogram(container, {
      plugins: [svgPlugin],
      initialView: "permanent",
      legend: { label: PAYLOAD, items: [{ type: "caries", label: PAYLOAD, symbol: PAYLOAD }] },
      localeText: { "ui.legend": PAYLOAD, "a11y.summary": PAYLOAD },
      toothLabelContent: () => PAYLOAD,
      surfaceContent: () => PAYLOAD,
      annotationContent: () => PAYLOAD,
      toothClassNames: () => `x">${PAYLOAD}`,
    });
    chart.render();
    chart.importDocument({
      schemaVersion: "1.0.0",
      view: "permanent",
      marks: [
        {
          id: "span",
          type: "bridge",
          text: PAYLOAD,
          target: { kind: "teeth", teeth: ["14", "15"] },
        },
      ],
      teeth: {},
    });

    const label = container.querySelector('[data-tooth="16"] [data-role="label"]');
    expect(label?.textContent).toBe(PAYLOAD);
    expect(container.querySelector(".odontogram-legend h3")?.textContent).toBe(PAYLOAD);
    expect(container.querySelector(".odontogram-legend-symbol")?.textContent).toBe(PAYLOAD);
    expect(container.querySelector("[data-odontogram-text-summary]")?.textContent).toContain(
      PAYLOAD,
    );
    expect(container.querySelector('[data-mark-id="span"]')?.getAttribute("aria-label")).toBe(
      PAYLOAD,
    );
    expect(container.querySelector('[data-mark-id="span"]')?.textContent).toContain(PAYLOAD);
    expect(container.querySelector("script")).toBeNull();
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector("foreignObject")).toBeNull();
    expect(container.querySelector("[onerror]")).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(setItem).not.toHaveBeenCalled();
    chart.destroy();
  });
});
