import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { Odontogram } from "@odontogram/core";
import { svgPlugin } from "./index.js";
import {
  parseToothSvgMetadataJson,
  sanitizeToothSvg,
  TOOTH_SVG_SECURITY_POLICY,
  validateToothSvg,
} from "./contract/index.js";

const validSvg = readFileSync(
  resolve(process.cwd(), "packages/svg/fixtures/contract/valid-molar-occlusal.svg"),
  "utf8",
);
const validMetadata = parseToothSvgMetadataJson(
  readFileSync(
    resolve(process.cwd(), "packages/svg/fixtures/contract/valid-molar-occlusal.json"),
    "utf8",
  ),
);

const PAYLOAD = "alert(1)";
const EXTERNAL = "https://evil.example/sprite.svg";

function withThreats(svg: string): string {
  return svg.replace(
    "</svg>",
    `<script>${PAYLOAD}</script>
     <foreignObject><div xmlns="http://www.w3.org/1999/xhtml">${PAYLOAD}</div></foreignObject>
     <a href="javascript:${PAYLOAD}" onclick="${PAYLOAD}">link</a>
     <image href="${EXTERNAL}"/>
     <rect onclick="${PAYLOAD}" style="fill:url(${EXTERNAL})"/>
     <set attributeName="onclick" to="${PAYLOAD}"/>
     </svg>`,
  );
}

describe("configurable SVG security policy", () => {
  let container: HTMLElement;

  afterEach(() => {
    container?.remove();
  });

  it("publishes a closed policy", () => {
    expect(TOOTH_SVG_SECURITY_POLICY).toEqual({
      scripts: "reject",
      eventHandlers: "reject",
      foreignObject: "reject",
      externalLinks: "reject",
      externalResources: "reject",
      fragmentReferences: "allow",
      rasterDataImages: "allow",
    });
  });

  it("rejects scripts, event handlers, foreignObject, and external links without echoing payloads", () => {
    const result = validateToothSvg(withThreats(validSvg), { metadata: validMetadata });
    expect(result.valid).toBe(false);
    expect(result.ruleIds).toEqual(
      expect.arrayContaining([
        "contract.security.no-script",
        "contract.security.no-foreign-object",
        "contract.security.no-external-refs",
      ]),
    );
    const rendered = result.issues
      .map((issue) => `${issue.message} ${issue.elementId ?? ""}`)
      .join("\n");
    expect(rendered).not.toContain(PAYLOAD);
    expect(rendered).not.toContain(EXTERNAL);
    expect(rendered).not.toContain("evil.example");
  });

  it("allows fragment references and raster data images", () => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 44 52">
      <image href="data:image/png;base64,aaaa" width="1" height="1"/>
      <use href="#tooth-outline"/>
      <rect id="tooth-outline" fill="url(#pattern)"/>
    </svg>`;
    const result = validateToothSvg(svg);
    expect(result.ruleIds).not.toContain("contract.security.no-script");
    expect(result.ruleIds).not.toContain("contract.security.no-foreign-object");
    expect(result.ruleIds).not.toContain("contract.security.no-external-refs");
  });

  it("strips rejected constructs and keeps the tooth outline", () => {
    const sanitized = sanitizeToothSvg(withThreats(validSvg));
    expect(sanitized).toContain("tooth-outline");
    expect(sanitized.toLowerCase()).not.toContain("<script");
    expect(sanitized.toLowerCase()).not.toContain("foreignobject");
    expect(sanitized.toLowerCase()).not.toContain("onclick");
    expect(sanitized).not.toContain(PAYLOAD);
    expect(sanitized).not.toContain(EXTERNAL);
    expect(validateToothSvg(sanitized, { metadata: validMetadata }).ruleIds).not.toEqual(
      expect.arrayContaining([
        "contract.security.no-script",
        "contract.security.no-foreign-object",
        "contract.security.no-external-refs",
      ]),
    );
  });

  it("does not embed a hostile tooth resource in the chart", () => {
    container = document.createElement("div");
    document.body.appendChild(container);
    const odontogram = new Odontogram(container, {
      plugins: [svgPlugin],
      initialView: "permanent",
      toothResources: { "16": withThreats(validSvg) },
    });
    odontogram.render();

    expect(container.querySelector("script")).toBeNull();
    expect(container.querySelector("foreignObject")).toBeNull();
    expect(container.querySelector(".odontogram-tooth-resource")).toBeNull();
    expect(container.innerHTML).not.toContain(PAYLOAD);
    expect(container.innerHTML).not.toContain(EXTERNAL);
    expect(container.querySelector('.odontogram-tooth[data-tooth="16"]')).toBeTruthy();
    odontogram.destroy();
  });

  it("reports invalid resources by rule id when fallback is error", () => {
    container = document.createElement("div");
    document.body.appendChild(container);
    const odontogram = new Odontogram(container, {
      plugins: [svgPlugin],
      initialView: "permanent",
      toothResources: { "16": withThreats(validSvg) },
      toothResourceFallback: "error",
    });
    expect(() => odontogram.render()).toThrow(/contract\.security\.no-script/);
    try {
      odontogram.render();
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      expect(message).not.toContain(PAYLOAD);
      expect(message).not.toContain(EXTERNAL);
    }
  });
});
