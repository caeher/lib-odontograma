import { createPlugin, Odontogram } from "@odontogram/core";
import { svgPlugin } from "@odontogram/svg";

const symbolPlugin = createPlugin({
  id: "quality-browser-symbol",
  version: "1.0.0",
  apiCompatibility: "^1.0.0",
  symbols: [
    {
      id: "bridge-arc",
      markTypes: ["bridge"],
      render(context) {
        const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
        const d = context.targets
          .map((target, index) => `${index === 0 ? "M" : "L"} ${target.x} ${target.y}`)
          .join(" ");
        path.setAttribute("d", d);
        path.setAttribute("fill", "none");
        path.setAttribute("stroke", context.color);
        path.setAttribute("data-symbol", "bridge-arc");
        context.element.appendChild(path);
      },
    },
  ],
});

const chartElement = document.getElementById("chart");
if (!chartElement) throw new Error("Missing #chart");

const chart = new Odontogram(chartElement, {
  plugins: [svgPlugin, symbolPlugin],
  initialView: "permanent",
  width: 1100,
  height: 640,
});

function surfaceBox(tooth, surface) {
  const path = chartElement.querySelector(
    `.odontogram-surface[data-tooth="${tooth}"][data-surface="${surface}"] path`,
  );
  if (!path) throw new Error(`Missing surface ${tooth}/${surface}`);
  const rect = path.getBoundingClientRect();
  return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
}

function readChart() {
  const tooth = chartElement.querySelector('.odontogram-tooth[data-tooth="16"]');
  const mesial = chartElement.querySelector(
    '.odontogram-surface[data-tooth="16"][data-surface="M"]',
  );
  return {
    hosts: document.querySelectorAll(".odontogram-host").length,
    toothCount: chartElement.querySelectorAll(".odontogram-tooth").length,
    ariaLabel: tooth?.getAttribute("aria-label") ?? "",
    summary: chartElement.querySelector(".odontogram-text-summary")?.textContent ?? "",
    mesialFace: mesial?.getAttribute("data-face") ?? "",
    selection: chart.getSelection(),
    hasCaries: chart.hasMark("touch-caries"),
    markTypes:
      chartElement
        .querySelector('.odontogram-surface[data-tooth="16"][data-surface="O"]')
        ?.getAttribute("data-mark-types") ?? "",
    hasSymbol: Boolean(chartElement.querySelector("[data-symbol='bridge-arc']")),
    hasPrimary: Boolean(chartElement.querySelector('.odontogram-tooth[data-tooth="54"]')),
    hasPermanentOnPrimary: Boolean(
      chartElement.querySelector('.odontogram-tooth[data-tooth="16"]'),
    ),
    hasMixedPermanent: Boolean(chartElement.querySelector('.odontogram-tooth[data-tooth="16"]')),
    hasMixedPrimary: Boolean(chartElement.querySelector('.odontogram-tooth[data-tooth="55"]')),
  };
}

chart.render();

window.__odontogramMatrix = {
  surfaceBox,
  readChart,
  applyMark() {
    return chart.executeCommand({
      type: "apply-mark",
      mark: { id: "touch-caries", type: "caries", status: "existing" },
    });
  },
  addSymbol() {
    chart.addMark({
      id: "bridge-14-15-16",
      type: "bridge",
      target: { teeth: ["14", "15", "16"] },
    });
  },
  undo() {
    return chart.undo();
  },
  redo() {
    return chart.redo();
  },
  showPrimary() {
    chart.changeView("primary");
    return readChart();
  },
  showMixed() {
    chart.changeView("mixed");
    return readChart();
  },
  showPermanent() {
    chart.changeView("permanent");
    return readChart();
  },
  destroy() {
    chart.destroy();
    return { hosts: document.querySelectorAll(".odontogram-host").length };
  },
};
