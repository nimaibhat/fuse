"use client";

import { useMemo } from "react";
import { useSimulationStore } from "@/stores/simulationStore";

interface WaveformPanelProps {
  onClose: () => void;
}

export function WaveformPanel({ onClose }: WaveformPanelProps) {
  const status = useSimulationStore((s) => s.status);
  const results = useSimulationStore((s) => s.results);
  const measurements = useSimulationStore((s) => s.measurements);
  const error = useSimulationStore((s) => s.error);
  const runSimulation = useSimulationStore((s) => s.runSimulation);

  const signalNames = useMemo(
    () => (results ? Object.keys(results.signals) : []),
    [results]
  );

  return (
    <div className="flex h-full flex-col border-t bg-muted/30">
      {/* Header */}
      <div className="flex items-center justify-between border-b px-4 py-2">
        <div className="flex items-center gap-3">
          <h2 className="text-xs font-semibold uppercase text-muted-foreground">
            Waveforms
          </h2>
          {status === "running" && (
            <span className="text-xs text-muted-foreground animate-pulse">
              Running...
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => runSimulation()}
            disabled={status === "running"}
            className="rounded bg-primary px-2 py-1 text-xs font-medium text-primary-foreground disabled:opacity-50"
          >
            Run
          </button>
          <button
            onClick={onClose}
            className="text-xs text-muted-foreground hover:text-foreground"
          >
            Close
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="flex flex-1 overflow-hidden">
        {/* Waveform display */}
        <div className="flex-1 overflow-auto p-4">
          {error && (
            <div className="rounded bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {error}
            </div>
          )}

          {status === "idle" && !results && (
            <p className="text-center text-sm text-muted-foreground">
              Run a simulation to see waveforms
            </p>
          )}

          {results && (
            <div className="space-y-2">
              {signalNames.map((name) => (
                <WaveformTrace
                  key={name}
                  name={name}
                  data={results.signals[name]}
                  time={results.time}
                />
              ))}
            </div>
          )}
        </div>

        {/* Measurements sidebar */}
        {measurements && Object.keys(measurements).length > 0 && (
          <div className="w-48 border-l p-3">
            <h3 className="mb-2 text-xs font-semibold uppercase text-muted-foreground">
              Measurements
            </h3>
            <div className="space-y-1">
              {Object.entries(measurements).map(([key, value]) => (
                <div key={key} className="flex justify-between text-xs">
                  <span className="text-muted-foreground">{key}</span>
                  <span className="font-mono">{formatValue(value)}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function WaveformTrace({
  name,
  data,
  time,
}: {
  name: string;
  data: number[];
  time: number[];
}) {
  const width = 600;
  const height = 80;
  const padding = 4;

  const path = useMemo(() => {
    if (!data.length || !time.length) return "";

    const minVal = Math.min(...data);
    const maxVal = Math.max(...data);
    const range = maxVal - minVal || 1;
    const tMin = time[0];
    const tMax = time[time.length - 1];
    const tRange = tMax - tMin || 1;

    // Downsample if too many points
    const step = Math.max(1, Math.floor(data.length / width));
    const points: string[] = [];

    for (let i = 0; i < data.length; i += step) {
      const x = padding + ((time[i] - tMin) / tRange) * (width - 2 * padding);
      const y =
        padding +
        (1 - (data[i] - minVal) / range) * (height - 2 * padding);
      points.push(`${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`);
    }

    return points.join(" ");
  }, [data, time]);

  const minVal = data.length ? Math.min(...data) : 0;
  const maxVal = data.length ? Math.max(...data) : 0;

  return (
    <div className="flex items-center gap-3">
      <div className="w-20 text-right">
        <div className="text-xs font-mono truncate" title={name}>
          {name}
        </div>
        <div className="text-[10px] text-muted-foreground">
          {formatValue(minVal)} ~ {formatValue(maxVal)}
        </div>
      </div>
      <svg
        width={width}
        height={height}
        className="rounded border bg-background"
      >
        <path d={path} fill="none" className="stroke-primary" strokeWidth={1.5} />
      </svg>
    </div>
  );
}

function formatValue(v: number): string {
  const abs = Math.abs(v);
  if (abs === 0) return "0";
  if (abs >= 1e6) return `${(v / 1e6).toFixed(2)}M`;
  if (abs >= 1e3) return `${(v / 1e3).toFixed(2)}k`;
  if (abs >= 1) return v.toFixed(3);
  if (abs >= 1e-3) return `${(v * 1e3).toFixed(2)}m`;
  if (abs >= 1e-6) return `${(v * 1e6).toFixed(2)}μ`;
  if (abs >= 1e-9) return `${(v * 1e9).toFixed(2)}n`;
  return v.toExponential(2);
}
