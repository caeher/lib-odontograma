import { describe, expect, it } from "vitest";
import { OdontogramValidationError, VALIDATION_CODES } from "./errors.js";
import { IMPORT_LIMITS, assertSafeImportValue } from "./import-guard.js";
import { importOdontogramDocument } from "./interoperability.js";
import { Odontogram } from "./odontogram.js";
import { deepClone } from "./validation.js";

const SECRET = "SECRET_CHART_NOTE";

function baseDocument(): Record<string, unknown> {
  return {
    schemaVersion: "1.0.0",
    view: "permanent",
    marks: [],
    teeth: {},
  };
}

function rejected(run: () => void): OdontogramValidationError {
  try {
    run();
  } catch (error) {
    expect(error).toBeInstanceOf(OdontogramValidationError);
    return error as OdontogramValidationError;
  }
  throw new Error("expected import to reject");
}

describe("import prototype and size limits", () => {
  it("blocks prototype keys without copying them onto Object.prototype", () => {
    const protoPayload = JSON.parse(
      '{"schemaVersion":"1.0.0","view":"permanent","marks":[],"metadata":{"__proto__":{"polluted":"SECRET_CHART_NOTE"}}}',
    ) as Record<string, unknown>;
    const constructorPayload = {
      ...baseDocument(),
      metadata: { constructor: { prototype: { polluted: SECRET } } },
    };

    for (const payload of [protoPayload, constructorPayload]) {
      const error = rejected(() => importOdontogramDocument(payload));
      expect(error.code).toBe(VALIDATION_CODES.ERR_UNSAFE_IMPORT);
      expect(error.message).toContain("is not an allowed object key");
      expect(error.message).not.toContain(SECRET);
      expect(JSON.stringify(error.issues)).not.toContain(SECRET);
    }

    deepClone(protoPayload);
    deepClone(constructorPayload);
    expect(({} as { polluted?: string }).polluted).toBeUndefined();
    expect(Object.prototype).not.toHaveProperty("polluted");
  });

  it("leaves the current chart untouched when an import is unsafe", () => {
    const container = document.createElement("div");
    const chart = new Odontogram(container);
    chart.addMark({ id: "keep", type: "caries", tooth: "16", surfaces: ["O"] });
    const payload = {
      ...baseDocument(),
      metadata: { note: SECRET, constructor: { prototype: { polluted: true } } },
    };

    const error = rejected(() => chart.importDocument(payload));
    expect(error.code).toBe(VALIDATION_CODES.ERR_UNSAFE_IMPORT);
    expect(error.message).not.toContain(SECRET);
    expect(chart.getState().marks.map((mark) => mark.id)).toEqual(["keep"]);
    expect(({} as { polluted?: boolean }).polluted).toBeUndefined();
  });

  it("rejects setState and initial data that exceed depth or size", () => {
    let nested: unknown = { note: SECRET };
    for (let level = 0; level < IMPORT_LIMITS.maxDepth + 2; level += 1) {
      nested = { child: nested };
    }
    const container = document.createElement("div");
    const chart = new Odontogram(container);
    const depthError = rejected(() => chart.setState({ teeth: { "16": nested as never } }));
    expect(depthError.issues[0]?.ruleId).toBe("import-depth");
    expect(depthError.message).not.toContain(SECRET);
    expect(chart.getState().teeth).toEqual({});

    const bulky = {
      ...baseDocument(),
      metadata: { values: Array.from({ length: IMPORT_LIMITS.maxNodes }, () => SECRET) },
    };
    const sizeError = rejected(() => assertSafeImportValue(bulky));
    expect(sizeError.issues[0]?.ruleId).toBe("import-size");
    expect(sizeError.message).toContain(String(IMPORT_LIMITS.maxNodes));
    expect(sizeError.message).not.toContain(SECRET);

    const longNote = SECRET.repeat(IMPORT_LIMITS.maxStringLength);
    const stringError = rejected(
      () =>
        new Odontogram(document.createElement("div"), {
          initialData: { ...baseDocument(), metadata: { note: longNote } },
        }),
    );
    expect(stringError.message).not.toContain(SECRET);
    expect(stringError.issues[0]?.path?.includes(SECRET)).toBe(false);
  });

  it("rejects circular documents without serializing them", () => {
    const doc = baseDocument();
    doc.metadata = doc;
    const error = rejected(() => importOdontogramDocument(doc));
    expect(error.issues[0]?.ruleId).toBe("import-cycle");
    expect(error.message).not.toContain("schemaVersion");
    expect(error.issues[0]?.details).toBeUndefined();
  });

  it("still accepts a normal chart document and ordinary metadata", () => {
    const imported = importOdontogramDocument({
      ...baseDocument(),
      marks: [
        {
          id: "m1",
          type: "caries",
          target: { tooth: "16", surfaces: ["O"] },
          metadata: { shade: "A2", notes: { priority: 1 } },
        },
      ],
    });
    expect(imported.ok).toBe(true);
    expect(imported.state.marks[0]?.metadata).toEqual({ shade: "A2", notes: { priority: 1 } });
  });
});
