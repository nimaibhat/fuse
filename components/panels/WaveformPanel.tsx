"use client";

import { useMemo, useRef, useState, useCallback } from "react";
import { useSimulationStore } from "@/stores/simulationStore";

const TRACE_COLORS = [
  "hsl(220, 90%, 56%)",
  "hsl(0, 85%, 55%)",
  "hsl(142, 72%, 40%)",
  "hsl(280, 70%, 55%)",
  "hsl(35, 92%, 50%)",
  "hsl(190, 85%, 45%)",
  "hsl(330, 75%, 55%)",
  "hsl(60, 80%, 42%)",
];

interface WaveformPanelProps {
  onClose: () => void;
}

export function WaveformPanel({ onClose }: WaveformPanelProps) {
  const status = useSimulationStore((s) => s.status);
  const results = useSimulationStore((s) => s.results);
  const measurements = useSimulationStore((s) => s.measurements);
  const error = useSimulationStore((s) => s.error);
  const runSimulation = useSimulationStore((s) => s.runSimulation);

  const [hiddenSignals, setHiddenSignals] = useState<Set<string>>(new Set());
  const [cursorX, setCursorX] = useState<number | null>(null);

  const signalNames = useMemo(
    () => (results ? Object.keys(results.signals) : []),
    [results]
  );

  const toggleSignal = (name: string) => {
    setHiddenSignals((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  };

  const visibleSignals = signalNames.filter((n) => !hiddenSignals.has(n));

  return (
    <div className="flex h-full flex-col bg-muted/30">
      {/* Header */}
      <div className="flex items-center justify-between border-b px-4 py-2">
        <div className="flex items-center gap-3">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Waveforms
          </h2>
          {status === "running" && (
            <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-pulse" />
              Simulating...
            </span>
          )}
          {status === "completed" && results && (
            <span className="text-[10px] text-muted-foreground">
              {results.time.length} points &middot; {formatTime(results.time[results.time.length - 1] - results.time[0])}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => runSimulation()}
            disabled={status === "running"}
            className="rounded-md bg-primary px-2.5 py-1 text-xs font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors"
          >
            {status === "running" ? "Running..." : "Run"}
          </button>
          <button
            onClick={onClose}
            className="rounded-md px-2 py-1 text-xs text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
          >
            Close
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="flex flex-1 overflow-hidden">
        {/* Main chart area */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Loading state */}
          {status === "running" && !results && (
            <div className="flex flex-1 items-center justify-center">
              <div className="flex flex-col items-center gap-2">
                <LoadingSpinner />
                <p className="text-sm text-muted-foreground">Running simulation...</p>
              </div>
            </div>
          )}

          {/* Error state */}
          {error && (
            <div className="m-4 rounded-lg bg-destructive/10 px-4 py-3 text-sm text-destructive">
              <p className="font-medium">Simulation Error</p>
              <p className="mt-1 text-xs opacity-80">{error}</p>
            </div>
          )}

          {/* Idle state */}
          {status === "idle" && !results && !error && (
            <div className="flex flex-1 items-center justify-center">
              <p className="text-sm text-muted-foreground">
                Run a simulation to see waveforms
              </p>
            </div>
          )}

          {/* Chart */}
          {results && visibleSignals.length > 0 && (
            <WaveformChart
              time={results.time}
              signals={results.signals}
              visibleSignals={visibleSignals}
              cursorX={cursorX}
              onCursorChange={setCursorX}
            />
          )}

          {results && visibleSignals.length === 0 && (
            <div className="flex flex-1 items-center justify-center">
              <p className="text-sm text-muted-foreground">
                No signals visible. Toggle signals in the legend.
              </p>
            </div>
          )}
        </div>

        {/* Right sidebar: Legend + Measurements */}
        {results && (
          <div className="w-52 border-l overflow-y-auto">
            {/* Legend */}
            <div className="border-b p-3">
              <h3 className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                Signals
              </h3>
              <div className="space-y-1">
                {signalNames.map((name, i) => (
                  <LegendItem
                    key={name}
                    name={name}
                    color={TRACE_COLORS[i % TRACE_COLORS.length]}
                    visible={!hiddenSignals.has(name)}
                    onToggle={() => toggleSignal(name)}
                    data={results.signals[name]}
                    time={results.time}
                    cursorX={cursorX}
                  />
                ))}
              </div>
            </div>

            {/* Measurements */}
            {measurements && Object.keys(measurements).length > 0 && (
              <div className="p-3">
                <h3 className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Measurements
                </h3>
                <div className="space-y-1.5">
                  {Object.entries(measurements).map(([key, value]) => (
                    <div key={key} className="flex justify-between gap-2 text-xs">
                      <span className="truncate text-muted-foreground" title={key}>
                        {key}
                      </span>
                      <span className="font-mono whitespace-nowrap">
                        {formatValue(value)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function WaveformChart({
  time,
  signals,
  visibleSignals,
  cursorX,
  onCursorChange,
}: {
  time: number[];
  signals: Record<string, number[]>;
  visibleSignals: string[];
  cursorX: number | null;
  onCursorChange: (x: number | null) => void;
}) {
  const padding = { top: 20, right: 16, bottom: 32, left: 56 };

  // Compute global Y bounds across visible signals
  const { yMin, yMax } = useMemo(() => {
    let min = Infinity;
    let max = -Infinity;
    for (const name of visibleSignals) {
      const data = signals[name];
      if (!data) continue;
      for (let i = 0; i < data.length; i++) {
        if (data[i] < min) min = data[i];
        if (data[i] > max) max = data[i];
      }
    }
    if (!isFinite(min)) { min = 0; max = 1; }
    if (min === max) { min -= 0.5; max += 0.5; }
    // Add 5% margin
    const range = max - min;
    return { yMin: min - range * 0.05, yMax: max + range * 0.05 };
  }, [signals, visibleSignals]);

  const tMin = time[0];
  const tMax = time[time.length - 1];
  const tRange = tMax - tMin || 1;

  // Generate axis ticks
  const xTicks = useMemo(() => generateTicks(tMin, tMax, 6), [tMin, tMax]);
  const yTicks = useMemo(() => generateTicks(yMin, yMax, 5), [yMin, yMax]);

  const handleMouseMove = useCallback(
    (e: React.MouseEvent<SVGSVGElement>) => {
      const rect = e.currentTarget.getBoundingClientRect();
      const chartWidth = rect.width - padding.left - padding.right;
      const x = e.clientX - rect.left - padding.left;
      if (x >= 0 && x <= chartWidth) {
        const tNorm = x / chartWidth;
        onCursorChange(tNorm);
      }
    },
    [onCursorChange, padding.left, padding.right]
  );

  const handleMouseLeave = useCallback(() => {
    onCursorChange(null);
  }, [onCursorChange]);

  return (
    <div className="flex-1 p-2 overflow-hidden">
      <svg
        className="h-full w-full"
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
      >
        <ChartContent
          time={time}
          signals={signals}
          visibleSignals={visibleSignals}
          tMin={tMin}
          tRange={tRange}
          yMin={yMin}
          yMax={yMax}
          xTicks={xTicks}
          yTicks={yTicks}
          padding={padding}
          cursorX={cursorX}
        />
      </svg>
    </div>
  );
}

function ChartContent({
  time,
  signals,
  visibleSignals,
  tMin,
  tRange,
  yMin,
  yMax,
  xTicks,
  yTicks,
  padding,
  cursorX,
}: {
  time: number[];
  signals: Record<string, number[]>;
  visibleSignals: string[];
  tMin: number;
  tRange: number;
  yMin: number;
  yMax: number;
  xTicks: number[];
  yTicks: number[];
  padding: { top: number; right: number; bottom: number; left: number };
  cursorX: number | null;
}) {
  const svgRef = useRef<SVGGElement>(null);
  const [dims, setDims] = useState({ width: 600, height: 200 });

  // Observe parent SVG size
  const measuredRef = useCallback((node: SVGGElement | null) => {
    if (!node) return;
    (svgRef as React.MutableRefObject<SVGGElement | null>).current = node;
    const svg = node.ownerSVGElement;
    if (!svg) return;

    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        setDims({ width, height });
      }
    });
    observer.observe(svg);
    // Initial
    const rect = svg.getBoundingClientRect();
    setDims({ width: rect.width, height: rect.height });

    return () => observer.disconnect();
  }, []);

  const chartWidth = dims.width - padding.left - padding.right;
  const chartHeight = dims.height - padding.top - padding.bottom;
  const yRange = yMax - yMin || 1;

  const toX = (t: number) => padding.left + ((t - tMin) / tRange) * chartWidth;
  const toY = (v: number) => padding.top + (1 - (v - yMin) / yRange) * chartHeight;

  // Build paths
  const paths = useMemo(() => {
    const result: Record<string, string> = {};
    const step = Math.max(1, Math.floor(time.length / Math.max(chartWidth * 2, 200)));

    for (const name of visibleSignals) {
      const data = signals[name];
      if (!data || !data.length) continue;

      const points: string[] = [];
      for (let i = 0; i < data.length; i += step) {
        const x = padding.left + ((time[i] - tMin) / tRange) * chartWidth;
        const y = padding.top + (1 - (data[i] - yMin) / yRange) * chartHeight;
        points.push(`${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`);
      }
      result[name] = points.join(" ");
    }
    return result;
  }, [time, signals, visibleSignals, chartWidth, chartHeight, tMin, tRange, yMin, yRange, padding]);

  return (
    <g ref={measuredRef}>
      {/* Grid lines */}
      {yTicks.map((v) => {
        const y = toY(v);
        if (y < padding.top || y > padding.top + chartHeight) return null;
        return (
          <g key={`y-${v}`}>
            <line
              x1={padding.left}
              y1={y}
              x2={padding.left + chartWidth}
              y2={y}
              className="stroke-border"
              strokeWidth={0.5}
              strokeDasharray="2 2"
            />
            <text
              x={padding.left - 6}
              y={y}
              textAnchor="end"
              dominantBaseline="central"
              className="fill-muted-foreground text-[9px] font-mono"
            >
              {formatValue(v)}
            </text>
          </g>
        );
      })}

      {xTicks.map((t) => {
        const x = toX(t);
        if (x < padding.left || x > padding.left + chartWidth) return null;
        return (
          <g key={`x-${t}`}>
            <line
              x1={x}
              y1={padding.top}
              x2={x}
              y2={padding.top + chartHeight}
              className="stroke-border"
              strokeWidth={0.5}
              strokeDasharray="2 2"
            />
            <text
              x={x}
              y={padding.top + chartHeight + 14}
              textAnchor="middle"
              className="fill-muted-foreground text-[9px] font-mono"
            >
              {formatTime(t)}
            </text>
          </g>
        );
      })}

      {/* Axis border */}
      <rect
        x={padding.left}
        y={padding.top}
        width={chartWidth}
        height={chartHeight}
        fill="none"
        className="stroke-border"
        strokeWidth={1}
        rx={2}
      />

      {/* Signal traces */}
      {visibleSignals.map((name) => (
        <path
          key={name}
          d={paths[name] || ""}
          fill="none"
          stroke={TRACE_COLORS[Object.keys(signals).indexOf(name) % TRACE_COLORS.length]}
          strokeWidth={1.5}
          strokeLinejoin="round"
        />
      ))}

      {/* Cursor */}
      {cursorX !== null && (
        <line
          x1={padding.left + cursorX * chartWidth}
          y1={padding.top}
          x2={padding.left + cursorX * chartWidth}
          y2={padding.top + chartHeight}
          className="stroke-foreground/40"
          strokeWidth={1}
          strokeDasharray="3 2"
        />
      )}
    </g>
  );
}

function LegendItem({
  name,
  color,
  visible,
  onToggle,
  data,
  time,
  cursorX,
}: {
  name: string;
  color: string;
  visible: boolean;
  onToggle: () => void;
  data: number[];
  time: number[];
  cursorX: number | null;
}) {
  // Interpolate value at cursor position
  const cursorValue = useMemo(() => {
    if (cursorX === null || !data.length || !time.length) return null;
    const tMin = time[0];
    const tMax = time[time.length - 1];
    const t = tMin + cursorX * (tMax - tMin);
    // Binary search for nearest index
    let lo = 0;
    let hi = time.length - 1;
    while (lo < hi - 1) {
      const mid = (lo + hi) >> 1;
      if (time[mid] <= t) lo = mid;
      else hi = mid;
    }
    // Linear interpolation
    if (lo === hi) return data[lo];
    const frac = (t - time[lo]) / (time[hi] - time[lo]);
    return data[lo] + frac * (data[hi] - data[lo]);
  }, [cursorX, data, time]);

  return (
    <button
      onClick={onToggle}
      className={`flex w-full items-center gap-2 rounded px-1.5 py-1 text-left transition-colors hover:bg-accent/50 ${
        visible ? "" : "opacity-40"
      }`}
    >
      <span
        className="h-2.5 w-2.5 rounded-sm shrink-0"
        style={{ backgroundColor: visible ? color : "transparent", border: `1.5px solid ${color}` }}
      />
      <span className="flex-1 min-w-0">
        <span className="block truncate text-xs" title={name}>
          {name}
        </span>
        {visible && cursorValue !== null && (
          <span className="block text-[10px] font-mono text-muted-foreground">
            {formatValue(cursorValue)}
          </span>
        )}
      </span>
    </button>
  );
}

function LoadingSpinner() {
  return (
    <svg className="h-6 w-6 animate-spin text-muted-foreground" viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2" opacity="0.2" />
      <path
        d="M12 2a10 10 0 019.95 9"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

// --- Utilities ---

function generateTicks(min: number, max: number, count: number): number[] {
  const range = max - min;
  if (range === 0) return [min];

  const rough = range / count;
  const magnitude = Math.pow(10, Math.floor(Math.log10(rough)));
  const residual = rough / magnitude;
  let step: number;
  if (residual <= 1.5) step = magnitude;
  else if (residual <= 3.5) step = 2 * magnitude;
  else if (residual <= 7.5) step = 5 * magnitude;
  else step = 10 * magnitude;

  const ticks: number[] = [];
  const start = Math.ceil(min / step) * step;
  for (let t = start; t <= max + step * 0.01; t += step) {
    ticks.push(t);
  }
  return ticks;
}

function formatValue(v: number): string {
  const abs = Math.abs(v);
  if (abs === 0) return "0";
  if (abs >= 1e6) return `${(v / 1e6).toFixed(2)}M`;
  if (abs >= 1e3) return `${(v / 1e3).toFixed(2)}k`;
  if (abs >= 1) return v.toFixed(3);
  if (abs >= 1e-3) return `${(v * 1e3).toFixed(2)}m`;
  if (abs >= 1e-6) return `${(v * 1e6).toFixed(2)}u`;
  if (abs >= 1e-9) return `${(v * 1e9).toFixed(2)}n`;
  return v.toExponential(2);
}

function formatTime(t: number): string {
  const abs = Math.abs(t);
  if (abs === 0) return "0";
  if (abs >= 1) return `${t.toFixed(2)}s`;
  if (abs >= 1e-3) return `${(t * 1e3).toFixed(2)}ms`;
  if (abs >= 1e-6) return `${(t * 1e6).toFixed(2)}us`;
  if (abs >= 1e-9) return `${(t * 1e9).toFixed(2)}ns`;
  return t.toExponential(2);
}
