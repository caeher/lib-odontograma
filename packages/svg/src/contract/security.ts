import { parseSvgMarkup, serializeSvgElement } from "./instance-ids.js";
import type { ToothSvgRuleId } from "./types.js";

/**
 * Closed policy for configurable tooth SVG (`toothResources` and contract files).
 * Fragment references stay inside the document. Raster data images are allowed
 * on `<image>` only. Script URLs, event handlers, foreign markup, and external
 * links or resources are rejected and removed by {@link sanitizeSvgElement}.
 */
export const TOOTH_SVG_SECURITY_POLICY = {
  scripts: "reject",
  eventHandlers: "reject",
  foreignObject: "reject",
  externalLinks: "reject",
  externalResources: "reject",
  fragmentReferences: "allow",
  rasterDataImages: "allow",
} as const;

const BLOCKED_ELEMENTS = new Set([
  "script",
  "handler",
  "foreignobject",
  "iframe",
  "embed",
  "object",
]);

const SCRIPT_URL = /^(?:javascript|vbscript):/i;
const ACTIVE_DATA_URL =
  /^data:(?:text\/html|image\/svg\+xml|application\/(?:xhtml\+xml|javascript|xml))/i;
const RASTER_DATA_URL = /^data:image\/(?:png|jpeg|jpg|gif|webp)(?:[;,]|$)/i;

type ThreatKind =
  "script" | "event-handler" | "foreign-object" | "external-link" | "external-resource";

interface SecurityFinding {
  ruleId: ToothSvgRuleId;
  message: string;
  element: Element;
  attributeName?: string;
  elementId?: string;
}

function ruleFor(kind: ThreatKind): ToothSvgRuleId {
  switch (kind) {
    case "script":
    case "event-handler":
      return "contract.security.no-script";
    case "foreign-object":
      return "contract.security.no-foreign-object";
    case "external-link":
    case "external-resource":
      return "contract.security.no-external-refs";
    default: {
      const unreachable: never = kind;
      return unreachable;
    }
  }
}

function messageFor(kind: ThreatKind, elementName: string, attributeName?: string): string {
  switch (kind) {
    case "script":
      return attributeName
        ? `Script URL in ${attributeName} is not allowed on ${elementName}`
        : `SVG element ${elementName} is not allowed`;
    case "event-handler":
      return `Event handler attribute ${attributeName ?? "on*"} is not allowed`;
    case "foreign-object":
      return `Embedded markup element ${elementName} is not allowed`;
    case "external-link":
      return `External link in ${attributeName ?? "href"} is not allowed`;
    case "external-resource":
      return `External resource in ${attributeName ?? "href"} is not allowed`;
    default: {
      const unreachable: never = kind;
      return unreachable;
    }
  }
}

function safeElementId(el: Element): string | undefined {
  const id = el.getAttribute("id");
  if (!id || id.length > 64 || !/^[A-Za-z][\w:.-]*$/.test(id)) return undefined;
  return id;
}

function normalizeUrl(value: string): string {
  let normalized = "";
  for (const char of value) {
    const code = char.charCodeAt(0);
    if (code <= 0x20 || code === 0x7f) continue;
    normalized += char;
  }
  return normalized;
}

function isScriptUrl(value: string): boolean {
  const normalized = normalizeUrl(value);
  return SCRIPT_URL.test(normalized) || ACTIVE_DATA_URL.test(normalized);
}

function isFragmentReference(value: string): boolean {
  const trimmed = value.trim();
  return trimmed.startsWith("#") && !isScriptUrl(trimmed);
}

function isRasterDataImage(value: string): boolean {
  return RASTER_DATA_URL.test(normalizeUrl(value));
}

function isUrlAttribute(attr: Attr): boolean {
  const name = attr.name.toLowerCase();
  const local = attr.localName.toLowerCase();
  return local === "href" || local === "src" || name === "xlink:href" || name.endsWith(":href");
}

function linkOrResource(el: Element): "external-link" | "external-resource" {
  const name = el.localName.toLowerCase();
  if (name === "a" || name === "link") return "external-link";
  return "external-resource";
}

function unsafeCssReference(value: string): boolean {
  if (/expression\s*\(|@import/i.test(value)) return true;
  const pattern = /url\(\s*(['"]?)([\s\S]*?)\1\s*\)/gi;
  let match: RegExpExecArray | null = pattern.exec(value);
  while (match) {
    const inner = match[2] ?? "";
    if (!isFragmentReference(inner)) return true;
    match = pattern.exec(value);
  }
  return false;
}

function classifyAttribute(el: Element, attr: Attr): ThreatKind | null {
  const name = attr.name.toLowerCase();
  const local = attr.localName.toLowerCase();
  if ((name.startsWith("on") || local.startsWith("on")) && local.length > 2) {
    return "event-handler";
  }

  const value = attr.value;
  if (isUrlAttribute(attr)) {
    if (!value.trim()) return null;
    if (isScriptUrl(value)) return "script";
    if (isFragmentReference(value)) return null;
    if (el.localName.toLowerCase() === "image" && isRasterDataImage(value)) return null;
    return linkOrResource(el);
  }

  if (name === "style" || local === "style" || /url\s*\(|expression\s*\(|@import/i.test(value)) {
    if (/javascript\s*:|vbscript\s*:/i.test(value)) return "script";
    if (unsafeCssReference(value)) return "external-resource";
  }

  return null;
}

function referenceThreat(value: string | null, el: Element): ThreatKind | null {
  if (!value || !value.trim()) return null;
  if (isScriptUrl(value)) return "script";
  if (isFragmentReference(value)) return null;
  if (el.localName.toLowerCase() === "image" && isRasterDataImage(value)) return null;
  return linkOrResource(el);
}

function classifyAnimation(el: Element): ThreatKind | null {
  const name = el.localName.toLowerCase();
  if (name !== "set" && name !== "animate" && name !== "animatetransform") return null;
  const target = (el.getAttribute("attributeName") ?? "").toLowerCase();
  if (!target) return null;
  if (target.startsWith("on") && target.length > 2) return "event-handler";
  if (target !== "href" && target !== "xlink:href" && target !== "src") return null;
  return (
    referenceThreat(el.getAttribute("to"), el) ?? referenceThreat(el.getAttribute("values"), el)
  );
}

/** Collect policy violations. Messages name the element or attribute, not the payload. */
export function inspectSvgSecurity(root: Element): SecurityFinding[] {
  const findings: SecurityFinding[] = [];
  const elements = [root, ...root.querySelectorAll("*")];
  for (const el of elements) {
    const elementName = el.localName.toLowerCase();
    if (BLOCKED_ELEMENTS.has(elementName)) {
      const kind: ThreatKind =
        elementName === "script" || elementName === "handler" ? "script" : "foreign-object";
      findings.push({
        ruleId: ruleFor(kind),
        message: messageFor(kind, elementName),
        element: el,
        elementId: safeElementId(el),
      });
      continue;
    }

    const animation = classifyAnimation(el);
    if (animation) {
      findings.push({
        ruleId: ruleFor(animation),
        message: messageFor(animation, elementName, "attributeName"),
        element: el,
        elementId: safeElementId(el),
      });
    }

    for (const attr of [...el.attributes]) {
      const kind = classifyAttribute(el, attr);
      if (!kind) continue;
      findings.push({
        ruleId: ruleFor(kind),
        message: messageFor(kind, elementName, attr.name),
        element: el,
        attributeName: attr.name,
        elementId: safeElementId(el),
      });
    }
  }
  return findings;
}

/** Remove nodes and attributes rejected by {@link TOOTH_SVG_SECURITY_POLICY}. */
export function sanitizeSvgElement(root: Element): void {
  const findings = inspectSvgSecurity(root);
  const removed = new Set<Element>();
  for (const finding of findings) {
    if (finding.attributeName && !removed.has(finding.element)) {
      finding.element.removeAttribute(finding.attributeName);
      if (
        finding.attributeName.toLowerCase() === "xlink:href" ||
        finding.attributeName.includes(":")
      ) {
        finding.element.removeAttributeNS("http://www.w3.org/1999/xlink", "href");
      }
    }
  }
  for (const finding of findings) {
    if (!finding.attributeName) removed.add(finding.element);
  }
  for (const el of removed) el.remove();
}

/**
 * Return markup with scripts, event handlers, foreign markup, and external
 * links or resources removed. Throws a short error when the markup is not SVG.
 */
export function sanitizeToothSvg(markup: string): string {
  let root: SVGSVGElement;
  try {
    root = parseSvgMarkup(markup);
  } catch {
    throw new Error("SVG markup could not be parsed");
  }
  sanitizeSvgElement(root);
  return serializeSvgElement(root);
}

export function securityIssues(
  root: Element,
): Array<{ ruleId: ToothSvgRuleId; message: string; elementId?: string }> {
  return inspectSvgSecurity(root).map((finding) => ({
    ruleId: finding.ruleId,
    message: finding.message,
    elementId: finding.elementId,
  }));
}
