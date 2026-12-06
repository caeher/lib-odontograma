import { OdontogramValidationError, VALIDATION_CODES } from "./errors.js";

/**
 * Limits for data copied into the chart from `importDocument`, `setState`,
 * initial data, and migrations. Counts are values visited, including primitives.
 * Depth is the number of nested objects or arrays below the root.
 */
export const IMPORT_LIMITS = {
  maxDepth: 32,
  maxNodes: 20_000,
  maxStringLength: 100_000,
} as const;

const BLOCKED_KEYS = new Set(["__proto__", "constructor", "prototype"]);

function isDomNode(value: object): boolean {
  return typeof (value as { nodeType?: unknown }).nodeType === "number";
}

function issuePath(path: string): string {
  return path.length > 120 ? `${path.slice(0, 117)}...` : path;
}

function unsafeImport(message: string, path: string, ruleId: string): OdontogramValidationError {
  return new OdontogramValidationError(
    message,
    [
      {
        ruleId,
        code: VALIDATION_CODES.ERR_UNSAFE_IMPORT,
        severity: "error",
        message,
        path: issuePath(path),
      },
    ],
    VALIDATION_CODES.ERR_UNSAFE_IMPORT,
  );
}

/**
 * Reject prototype keys, cycles, and documents that exceed {@link IMPORT_LIMITS}.
 * Errors name the limit and a structural path. They do not include values.
 */
export function assertSafeImportValue(value: unknown): void {
  const seen = new Set<object>();
  let nodes = 0;

  const walk = (current: unknown, path: string, depth: number): void => {
    nodes += 1;
    if (nodes > IMPORT_LIMITS.maxNodes) {
      throw unsafeImport(
        `Import rejected because the document exceeds ${IMPORT_LIMITS.maxNodes} values.`,
        path,
        "import-size",
      );
    }

    if (typeof current === "string") {
      if (current.length > IMPORT_LIMITS.maxStringLength) {
        throw unsafeImport(
          `Import rejected because a string exceeds ${IMPORT_LIMITS.maxStringLength} characters.`,
          path,
          "import-size",
        );
      }
      return;
    }

    if (current === null || typeof current !== "object") return;
    if (seen.has(current)) {
      throw unsafeImport(
        "Import rejected because the document contains a circular reference.",
        path,
        "import-cycle",
      );
    }
    if (isDomNode(current)) return;
    if (depth > IMPORT_LIMITS.maxDepth) {
      throw unsafeImport(
        `Import rejected because nesting exceeds ${IMPORT_LIMITS.maxDepth} levels.`,
        path,
        "import-depth",
      );
    }

    seen.add(current);
    if (Array.isArray(current)) {
      for (let index = 0; index < current.length; index += 1) {
        walk(current[index], `${path}[${index}]`, depth + 1);
      }
      return;
    }

    for (const key of Object.keys(current)) {
      if (BLOCKED_KEYS.has(key)) {
        throw unsafeImport(
          `Import rejected because "${key}" is not an allowed object key.`,
          `${path}.${key}`,
          "import-prototype",
        );
      }
      const segment = /^[A-Za-z0-9_-]{1,40}$/.test(key) ? key : "key";
      walk((current as Record<string, unknown>)[key], `${path}.${segment}`, depth + 1);
    }
  };

  walk(value, "document", 0);
}
