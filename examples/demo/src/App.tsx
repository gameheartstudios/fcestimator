import React, { useState } from "react";
import { EstimatorWidget, Builder, type EstimatorConfig, type EstimateResult } from "fcestimator";
import { sampleConfig } from "./sample-config";

type View = "widget" | "builder";

export default function App() {
  const [view, setView] = useState<View>("widget");
  const [config, setConfig] = useState<EstimatorConfig>(sampleConfig);
  const [lastResult, setLastResult] = useState<EstimateResult | null>(null);

  return (
    <div className="demo-shell">
      <header className="demo-header">
        <h1>FCEstimator demo</h1>
        <nav>
          <button className={view === "widget" ? "active" : ""} onClick={() => setView("widget")}>
            Customer widget
          </button>
          <button className={view === "builder" ? "active" : ""} onClick={() => setView("builder")}>
            Admin builder
          </button>
        </nav>
      </header>

      <main>
        {view === "widget" ? (
          <>
            <EstimatorWidget config={config} onChange={setLastResult} />
            {lastResult && (
              <pre className="demo-debug">{JSON.stringify(lastResult, null, 2)}</pre>
            )}
          </>
        ) : (
          <Builder config={config} onChange={setConfig} onSave={(c) => alert(`Saved "${c.name}" — wire this up to your backend / storage.`)} />
        )}
      </main>
    </div>
  );
}
