import { Odontogram } from "@odontogram/core";
import { svgPlugin } from "@odontogram/svg";
import "@odontogram/core/style.css";
import "@odontogram/svg/style.css";

const el = document.querySelector("#odontogram");
if (!el) {
  throw new Error("Missing #odontogram");
}

const chart = new Odontogram(el, {
  plugins: [svgPlugin],
  initialView: "permanent",
  notation: "fdi",
  height: 420,
  toothColor: "#f7f4ef",
  surfaceColor: "#e7e1d8",
  markColors: { caries: "#c62828" },
});

chart.render();
chart.addMark({
  id: "demo-caries",
  tooth: "16",
  surfaces: ["O"],
  type: "caries",
  status: "existing",
});
