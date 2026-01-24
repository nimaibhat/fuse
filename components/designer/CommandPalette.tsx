"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSchematicStore } from "@/stores/schematicStore";
import { useSimulationStore } from "@/stores/simulationStore";
import { useChatStore } from "@/stores/chatStore";
import { generateNetlist } from "@/lib/api";
import type { Component } from "@/types";

interface Command {
  id: string;
  label: string;
  group: string;
  keywords?: string;
  shortcut?: string;
  action: () => void | Promise<void>;
}

interface CommandPaletteProps {
  onToggleWaveform: () => void;
  projectName: string;
}

export function CommandPalette({ onToggleWaveform, projectName }: CommandPaletteProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [isAiMode, setIsAiMode] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // Toggle open on Cmd+K / Ctrl+K
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setOpen((prev) => {
          if (!prev) {
            setQuery("");
            setActiveIndex(0);
            setIsAiMode(false);
          }
          return !prev;
        });
      }
      if (e.key === "Escape" && open) {
        setOpen(false);
      }
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [open]);

  // Focus input when opened
  useEffect(() => {
    if (open) {
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  const commands = useCommands({ onToggleWaveform, projectName, onClose: () => setOpen(false) });

  const filtered = useMemo(() => {
    if (!query.trim()) return commands;
    const q = query.toLowerCase();
    return commands.filter(
      (cmd) =>
        cmd.label.toLowerCase().includes(q) ||
        cmd.group.toLowerCase().includes(q) ||
        cmd.keywords?.toLowerCase().includes(q)
    );
  }, [commands, query]);

  // Group results
  const grouped = useMemo(() => {
    const groups: Record<string, Command[]> = {};
    for (const cmd of filtered) {
      if (!groups[cmd.group]) groups[cmd.group] = [];
      groups[cmd.group].push(cmd);
    }
    return groups;
  }, [filtered]);

  // Reset active index when query changes
  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  // Scroll active item into view
  useEffect(() => {
    const item = listRef.current?.querySelector(`[data-index="${activeIndex}"]`);
    item?.scrollIntoView({ block: "nearest" });
  }, [activeIndex]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => Math.min(prev + 1, filtered.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) => Math.max(prev - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (isAiMode || (query.trim() && filtered.length === 0)) {
        handleAiQuery();
      } else if (filtered[activeIndex]) {
        executeCommand(filtered[activeIndex]);
      }
    } else if (e.key === "Tab" && query.trim() && filtered.length === 0) {
      e.preventDefault();
      setIsAiMode(true);
    }
  };

  const executeCommand = (cmd: Command) => {
    setOpen(false);
    cmd.action();
  };

  const handleAiQuery = () => {
    const text = query.trim();
    if (!text) return;
    setOpen(false);
    useChatStore.getState().sendMessage(text);
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-[20vh]">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />

      {/* Palette */}
      <div className="relative w-full max-w-lg overflow-hidden rounded-xl border bg-popover shadow-2xl">
        {/* Input */}
        <div className="flex items-center border-b px-4">
          <SearchIcon />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => { setQuery(e.target.value); setIsAiMode(false); }}
            onKeyDown={handleKeyDown}
            placeholder={isAiMode ? "Ask AI..." : "Search commands or ask AI..."}
            className="flex-1 bg-transparent py-3 pl-2 text-sm outline-none placeholder:text-muted-foreground"
          />
          {query && (
            <kbd className="hidden sm:inline-flex items-center rounded border bg-muted px-1.5 py-0.5 text-[10px] font-mono text-muted-foreground">
              {filtered.length === 0 && !isAiMode ? "Tab for AI" : "Enter"}
            </kbd>
          )}
        </div>

        {/* Results */}
        <div ref={listRef} className="max-h-72 overflow-y-auto p-2">
          {/* AI mode indicator */}
          {isAiMode && (
            <div className="mb-2 flex items-center gap-2 rounded-md bg-primary/5 px-3 py-2 text-xs text-primary">
              <AiIcon />
              Press Enter to send to AI assistant
            </div>
          )}

          {/* No results - suggest AI */}
          {!isAiMode && filtered.length === 0 && query.trim() && (
            <div className="py-6 text-center">
              <p className="text-sm text-muted-foreground">No matching commands</p>
              <button
                onClick={() => setIsAiMode(true)}
                className="mt-2 text-xs text-primary hover:underline"
              >
                Ask AI instead
              </button>
            </div>
          )}

          {/* Command list */}
          {!isAiMode && Object.entries(grouped).map(([group, cmds]) => (
            <div key={group} className="mb-1">
              <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                {group}
              </div>
              {cmds.map((cmd) => {
                const globalIndex = filtered.indexOf(cmd);
                return (
                  <button
                    key={cmd.id}
                    data-index={globalIndex}
                    onClick={() => executeCommand(cmd)}
                    onMouseEnter={() => setActiveIndex(globalIndex)}
                    className={`flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-sm transition-colors ${
                      globalIndex === activeIndex
                        ? "bg-accent text-accent-foreground"
                        : "text-foreground hover:bg-accent/50"
                    }`}
                  >
                    <span>{cmd.label}</span>
                    {cmd.shortcut && (
                      <kbd className="text-[10px] font-mono text-muted-foreground">
                        {cmd.shortcut}
                      </kbd>
                    )}
                  </button>
                );
              })}
            </div>
          ))}

          {/* Empty state (no query) - show hint */}
          {!query && filtered.length > 0 && (
            <div className="mt-1 border-t px-3 py-2 text-[10px] text-muted-foreground">
              Type to filter commands, or ask a question to send to AI
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// --- Command definitions ---

function useCommands({
  onToggleWaveform,
  projectName,
  onClose,
}: {
  onToggleWaveform: () => void;
  projectName: string;
  onClose: () => void;
}): Command[] {
  const addComponent = useSchematicStore((s) => s.addComponent);
  const select = useSchematicStore((s) => s.select);

  const createComponentCommand = useCallback(
    (type: string, label: string, prefix: string): Command => ({
      id: `add-${type}`,
      label: `Add ${label}`,
      group: "Components",
      keywords: `component ${type} ${label} create new`,
      action: () => {
        const existing = useSchematicStore.getState().components;
        const count = existing.filter((c) => c.type === type).length;
        const compLabel = `${prefix}${count + 1}`;
        const comp: Component = {
          id: crypto.randomUUID(),
          type,
          position: {
            x: 200 + (count % 4) * 140,
            y: 150 + Math.floor(count / 4) * 120,
          },
          rotation: 0,
          properties: {},
          label: compLabel,
        };
        addComponent(comp);
        select([comp.id]);
      },
    }),
    [addComponent, select]
  );

  return useMemo(
    () => [
      // Edit
      {
        id: "undo",
        label: "Undo",
        group: "Edit",
        keywords: "undo revert back",
        shortcut: "⌘Z",
        action: () => useSchematicStore.getState().undo(),
      },
      {
        id: "redo",
        label: "Redo",
        group: "Edit",
        keywords: "redo forward",
        shortcut: "⌘⇧Z",
        action: () => useSchematicStore.getState().redo(),
      },
      {
        id: "clear",
        label: "Clear Schematic",
        group: "Edit",
        keywords: "clear delete all reset schematic",
        action: () => useSchematicStore.getState().clear(),
      },
      {
        id: "select-all",
        label: "Select All",
        group: "Edit",
        keywords: "select all components",
        shortcut: "⌘A",
        action: () => {
          const ids = useSchematicStore.getState().components.map((c) => c.id);
          useSchematicStore.getState().select(ids);
        },
      },
      {
        id: "delete-selected",
        label: "Delete Selected",
        group: "Edit",
        keywords: "delete remove selected",
        shortcut: "⌫",
        action: () => {
          const state = useSchematicStore.getState();
          for (const id of state.selectedIds) {
            state.removeComponent(id);
            state.removeWire(id);
          }
        },
      },

      // Components
      createComponentCommand("resistor", "Resistor", "R"),
      createComponentCommand("capacitor", "Capacitor", "C"),
      createComponentCommand("inductor", "Inductor", "L"),
      createComponentCommand("potentiometer", "Potentiometer", "R"),
      createComponentCommand("voltage_source", "DC Source", "V"),
      createComponentCommand("ac_source", "AC Source", "V"),
      createComponentCommand("current_source", "Current Source", "I"),
      createComponentCommand("battery", "Battery", "V"),
      createComponentCommand("diode", "Diode", "D"),
      createComponentCommand("led", "LED", "D"),
      createComponentCommand("zener", "Zener Diode", "D"),
      createComponentCommand("schottky", "Schottky Diode", "D"),
      createComponentCommand("npn", "NPN Transistor", "Q"),
      createComponentCommand("pnp", "PNP Transistor", "Q"),
      createComponentCommand("mosfet_n", "N-MOSFET", "M"),
      createComponentCommand("mosfet_p", "P-MOSFET", "M"),
      createComponentCommand("opamp", "Op-Amp", "E"),
      createComponentCommand("atmega328p", "ATmega328P", "U"),
      createComponentCommand("ground", "Ground", "GND"),
      createComponentCommand("switch", "Switch (closed)", "R"),
      createComponentCommand("push_button", "Switch (open)", "R"),

      // Simulation
      {
        id: "run-sim",
        label: "Run Simulation",
        group: "Simulation",
        keywords: "simulate run transient analysis spice",
        action: () => useSimulationStore.getState().runSimulation(),
      },
      {
        id: "toggle-waveform",
        label: "Toggle Waveform Panel",
        group: "Simulation",
        keywords: "waveform panel show hide results",
        action: onToggleWaveform,
      },

      // View
      {
        id: "zoom-in",
        label: "Zoom In",
        group: "View",
        keywords: "zoom in magnify",
        shortcut: "⌘+",
        action: () => {
          const z = useSchematicStore.getState().zoomLevel;
          useSchematicStore.getState().setZoomLevel(Math.min(3, z * 1.25));
        },
      },
      {
        id: "zoom-out",
        label: "Zoom Out",
        group: "View",
        keywords: "zoom out shrink",
        shortcut: "⌘-",
        action: () => {
          const z = useSchematicStore.getState().zoomLevel;
          useSchematicStore.getState().setZoomLevel(Math.max(0.25, z * 0.8));
        },
      },
      {
        id: "zoom-reset",
        label: "Reset Zoom",
        group: "View",
        keywords: "zoom reset 100",
        shortcut: "⌘0",
        action: () => {
          useSchematicStore.getState().setZoomLevel(1);
          useSchematicStore.getState().setCanvasOffset({ x: 0, y: 0 });
        },
      },

      // Export
      {
        id: "export-png",
        label: "Export as PNG",
        group: "Export",
        keywords: "export png image screenshot download",
        action: async () => {
          const svg = document.querySelector<SVGSVGElement>("svg.h-full.w-full");
          if (!svg) return;
          const blob = await svgToPngBlob(svg);
          downloadBlob(blob, `${sanitize(projectName)}.png`);
        },
      },
      {
        id: "export-json",
        label: "Export as JSON",
        group: "Export",
        keywords: "export json data download save",
        action: () => {
          const data = useSchematicStore.getState().toJSON();
          const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
          downloadBlob(blob, `${sanitize(projectName)}.json`);
        },
      },
      {
        id: "export-netlist",
        label: "Export SPICE Netlist",
        group: "Export",
        keywords: "export netlist spice cir download",
        action: async () => {
          const schematic = useSchematicStore.getState().toJSON();
          if (schematic.components.length === 0) return;
          const res = await generateNetlist({ schematic });
          const blob = new Blob([res.netlist], { type: "text/plain" });
          downloadBlob(blob, `${sanitize(projectName)}.cir`);
        },
      },
      {
        id: "export-bom",
        label: "Export Bill of Materials",
        group: "Export",
        keywords: "export bom bill materials csv components list parts",
        action: () => {
          const components = useSchematicStore.getState().components;
          if (components.length === 0) return;
          const csv = buildBomCsv(components);
          const blob = new Blob([csv], { type: "text/csv" });
          downloadBlob(blob, "fuse-bom.csv");
        },
      },
    ],
    [createComponentCommand, onToggleWaveform, projectName]
  );
}

// --- Utilities ---

function sanitize(name: string): string {
  return name.replace(/[^a-zA-Z0-9_-]/g, "_") || "schematic";
}

function buildBomCsv(components: Component[]): string {
  const groups = new Map<string, { type: string; value: string; quantity: number; references: string[] }>();
  for (const comp of components) {
    if (comp.type === "ground") continue;
    const value = String(comp.properties.value ?? "");
    const key = `${comp.type}::${value}`;
    const existing = groups.get(key);
    if (existing) {
      existing.quantity += 1;
      existing.references.push(comp.label);
    } else {
      groups.set(key, { type: comp.type, value, quantity: 1, references: [comp.label] });
    }
  }
  const rows = Array.from(groups.values()).sort((a, b) => a.type.localeCompare(b.type) || a.value.localeCompare(b.value));
  const header = "Item,Type,Value,Quantity,References";
  const lines = rows.map((row, i) => {
    const typeName = row.type.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
    const value = row.value.includes(",") ? `"${row.value}"` : row.value;
    return `${i + 1},${typeName},${value},${row.quantity},${row.references.join(" ")}`;
  });
  return [header, ...lines].join("\n");
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

async function svgToPngBlob(svg: SVGSVGElement): Promise<Blob> {
  const rect = svg.getBoundingClientRect();
  const width = rect.width * 2;
  const height = rect.height * 2;

  const clone = svg.cloneNode(true) as SVGSVGElement;
  clone.setAttribute("width", String(width));
  clone.setAttribute("height", String(height));
  clone.setAttribute("viewBox", `0 0 ${rect.width} ${rect.height}`);
  inlineStyles(svg, clone);

  const svgStr = new XMLSerializer().serializeToString(clone);
  const svgBlob = new Blob([svgStr], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(svgBlob);

  const img = new Image();
  img.width = width;
  img.height = height;
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error("SVG render failed"));
    img.src = url;
  });

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);
  URL.revokeObjectURL(url);

  return new Promise((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob failed"))), "image/png");
  });
}

function inlineStyles(source: Element, target: Element) {
  const computed = window.getComputedStyle(source);
  const props = ["fill", "stroke", "stroke-width", "stroke-dasharray", "opacity", "font-size", "font-family", "font-weight", "text-anchor", "dominant-baseline"];
  for (const prop of props) {
    const val = computed.getPropertyValue(prop);
    if (val && val !== "none" && val !== "normal") {
      (target as SVGElement).style.setProperty(prop, val);
    }
  }
  for (let i = 0; i < source.children.length && i < target.children.length; i++) {
    inlineStyles(source.children[i], target.children[i]);
  }
}

// --- Icons ---

function SearchIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" className="shrink-0 text-muted-foreground">
      <circle cx="7" cy="7" r="4.5" />
      <path d="M10.5 10.5L14 14" />
    </svg>
  );
}

function AiIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.2" className="shrink-0">
      <path d="M7 1v3M7 10v3M1 7h3M10 7h3M2.8 2.8l2.1 2.1M9.1 9.1l2.1 2.1M11.2 2.8l-2.1 2.1M4.9 9.1l-2.1 2.1" />
    </svg>
  );
}
