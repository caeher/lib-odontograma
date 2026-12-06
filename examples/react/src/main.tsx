import { useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import { Odontogram } from "@odontogram/core";
import { svgPlugin } from "@odontogram/svg";
import "@odontogram/core/style.css";
import "@odontogram/svg/style.css";
import "./style.css";

function OdontogramChart() {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = host.current;
    if (!element) return undefined;
    const chart = new Odontogram(element, {
      plugins: [svgPlugin],
      initialView: "permanent",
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
    return () => {
      chart.destroy();
    };
  }, []);

  return (
    <main>
      <h1>React example</h1>
      <p>
        Synthetic permanent chart, mounted after the client effect and destroyed with the component.
        React 19.3 and Vite 6. No patient record is stored.
      </p>
      <div ref={host} />
    </main>
  );
}

const root = document.querySelector("#root");
if (!root) {
  throw new Error("Missing #root");
}

createRoot(root).render(<OdontogramChart />);
