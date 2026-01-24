"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { useSchematicStore } from "@/stores/schematicStore";
import type { Component } from "@/types";

// --- Category Colors ---

const CATEGORY_COLORS: Record<string, { text: string; bg: string; border: string }> = {
  sources: { text: "text-red-400", bg: "bg-red-500/10", border: "border-red-500/20" },
  passive: { text: "text-purple-400", bg: "bg-purple-500/10", border: "border-purple-500/20" },
  semiconductors: { text: "text-blue-400", bg: "bg-blue-500/10", border: "border-blue-500/20" },
  microcontrollers: { text: "text-green-400", bg: "bg-green-500/10", border: "border-green-500/20" },
  connections: { text: "text-gray-400", bg: "bg-gray-500/10", border: "border-gray-500/20" },
};

// --- Component Definitions ---

interface ComponentDef {
  type: string;
  name: string;
  prefix: string;
  category: string;
  pins: number;
}

const COMPONENT_LIBRARY: Record<string, ComponentDef[]> = {
  sources: [
    { type: "voltage_source", name: "DC Source", prefix: "V", category: "sources", pins: 2 },
    { type: "ac_source", name: "AC Source", prefix: "V", category: "sources", pins: 2 },
    { type: "current_source", name: "Current Source", prefix: "I", category: "sources", pins: 2 },
    { type: "battery", name: "Battery", prefix: "V", category: "sources", pins: 2 },
  ],
  passive: [
    { type: "resistor", name: "Resistor", prefix: "R", category: "passive", pins: 2 },
    { type: "capacitor", name: "Capacitor", prefix: "C", category: "passive", pins: 2 },
    { type: "inductor", name: "Inductor", prefix: "L", category: "passive", pins: 2 },
    { type: "potentiometer", name: "Potentiometer", prefix: "R", category: "passive", pins: 2 },
  ],
  semiconductors: [
    { type: "diode", name: "Diode", prefix: "D", category: "semiconductors", pins: 2 },
    { type: "led", name: "LED", prefix: "D", category: "semiconductors", pins: 2 },
    { type: "zener", name: "Zener Diode", prefix: "D", category: "semiconductors", pins: 2 },
    { type: "schottky", name: "Schottky Diode", prefix: "D", category: "semiconductors", pins: 2 },
    { type: "npn", name: "NPN Transistor", prefix: "Q", category: "semiconductors", pins: 3 },
    { type: "pnp", name: "PNP Transistor", prefix: "Q", category: "semiconductors", pins: 3 },
    { type: "mosfet_n", name: "N-MOSFET", prefix: "M", category: "semiconductors", pins: 3 },
    { type: "mosfet_p", name: "P-MOSFET", prefix: "M", category: "semiconductors", pins: 3 },
    { type: "opamp", name: "Op-Amp", prefix: "E", category: "semiconductors", pins: 3 },
  ],
  microcontrollers: [
    { type: "atmega328p", name: "ATmega328P", prefix: "U", category: "microcontrollers", pins: 23 },
  ],
  connections: [
    { type: "ground", name: "Ground", prefix: "GND", category: "connections", pins: 1 },
    { type: "switch", name: "Switch (closed)", prefix: "R", category: "connections", pins: 2 },
    { type: "push_button", name: "Switch (open)", prefix: "R", category: "connections", pins: 2 },
  ],
};

const CATEGORY_LABELS: Record<string, string> = {
  sources: "Sources",
  passive: "Passive",
  semiconductors: "Semiconductors",
  microcontrollers: "Microcontrollers",
  connections: "Connections",
};

// --- Main Component ---

export function ComponentsPanel() {
  const [search, setSearch] = useState("");
  const [openCategories, setOpenCategories] = useState<Set<string>>(
    new Set(Object.keys(COMPONENT_LIBRARY))
  );
  const addComponent = useSchematicStore((s) => s.addComponent);
  const select = useSchematicStore((s) => s.select);

  const toggleCategory = (category: string) => {
    setOpenCategories((prev) => {
      const next = new Set(prev);
      if (next.has(category)) next.delete(category);
      else next.add(category);
      return next;
    });
  };

  const handleAdd = (def: ComponentDef) => {
    const existing = useSchematicStore.getState().components;
    const count = existing.filter((c) => c.type === def.type).length;
    const label = `${def.prefix}${count + 1}`;

    const comp: Component = {
      id: crypto.randomUUID(),
      type: def.type,
      position: {
        x: 200 + (count % 5) * 120,
        y: 150 + Math.floor(count / 5) * 100,
      },
      rotation: 0,
      properties: {},
      label,
    };
    addComponent(comp);
    select([comp.id]);
  };

  const handleDragStart = (e: React.DragEvent, def: ComponentDef) => {
    e.dataTransfer.setData(
      "application/fuse-component",
      JSON.stringify({ type: def.type, name: def.name, category: def.category, pins: Array.from({ length: def.pins }, (_, i) => ({ id: String(i + 1), name: `pin${i + 1}`, position: { x: 0, y: 0 } })), defaultProperties: {} })
    );
    e.dataTransfer.effectAllowed = "copy";
  };

  // Filter
  const filtered = Object.entries(COMPONENT_LIBRARY).reduce(
    (acc, [category, defs]) => {
      if (!search) {
        acc[category] = defs;
        return acc;
      }
      const q = search.toLowerCase();
      const matches = defs.filter(
        (d) =>
          d.name.toLowerCase().includes(q) ||
          d.type.toLowerCase().includes(q) ||
          d.prefix.toLowerCase().includes(q)
      );
      if (matches.length > 0) acc[category] = matches;
      return acc;
    },
    {} as Record<string, ComponentDef[]>
  );

  return (
    <div className="flex h-full flex-col">
      {/* Search */}
      <div className="border-b p-3">
        <div className="relative">
          <svg className="absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
            <circle cx="7" cy="7" r="4.5" />
            <path d="M10.5 10.5L14 14" />
          </svg>
          <input
            type="text"
            placeholder="Search components..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-md border bg-background py-1.5 pl-7 pr-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring"
          />
        </div>
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto">
        {Object.entries(filtered).map(([category, defs]) => {
          const colors = CATEGORY_COLORS[category] || CATEGORY_COLORS.connections;
          const isOpen = search !== "" || openCategories.has(category);

          return (
            <div key={category} className="border-b last:border-b-0">
              <button
                onClick={() => toggleCategory(category)}
                className="flex w-full items-center justify-between px-3 py-2 text-left hover:bg-accent/50"
              >
                <div className="flex items-center gap-2">
                  <CategoryIcon category={category} className={colors.text} />
                  <span className="text-xs font-medium">
                    {CATEGORY_LABELS[category] || category}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] text-muted-foreground">{defs.length}</span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 text-muted-foreground transition-transform ${isOpen ? "rotate-0" : "-rotate-90"}`}
                  />
                </div>
              </button>

              {isOpen && (
                <div className="space-y-0.5 px-2 pb-2">
                  {defs.map((def) => (
                    <div
                      key={def.type}
                      draggable
                      onDragStart={(e) => handleDragStart(e, def)}
                      onDoubleClick={() => handleAdd(def)}
                      className="flex cursor-grab items-center gap-2.5 rounded-md px-2 py-2 hover:bg-accent active:cursor-grabbing"
                    >
                      <div className={`flex h-9 w-9 items-center justify-center rounded-lg border ${colors.bg} ${colors.border}`}>
                        <ComponentIcon type={def.type} className={colors.text} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm">{def.name}</div>
                        <div className="text-[10px] text-muted-foreground">{def.prefix}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Footer hint */}
      <div className="border-t px-3 py-2">
        <p className="text-[10px] text-muted-foreground">
          Drag or double-click to add
        </p>
      </div>
    </div>
  );
}

// --- Category Icons ---

function CategoryIcon({ category, className }: { category: string; className: string }) {
  const cn = `h-3.5 w-3.5 ${className}`;
  switch (category) {
    case "sources":
      return (
        <svg className={cn} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
          <path d="M9 1L4 9h4l-1 6 5-8H8l1-6z" />
        </svg>
      );
    case "passive":
      return (
        <svg className={cn} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
          <path d="M1.5 8H4l1-3 2 6 2-6 2 6 1-3h2.5" />
        </svg>
      );
    case "semiconductors":
      return (
        <svg className={cn} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
          <path d="M4 3l6 5-6 5z" />
          <path d="M10 3v10" />
        </svg>
      );
    case "microcontrollers":
      return (
        <svg className={cn} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
          <rect x="4" y="3" width="8" height="10" rx="1" />
          <path d="M2 5h2M2 8h2M2 11h2M12 5h2M12 8h2M12 11h2" />
        </svg>
      );
    case "connections":
      return (
        <svg className={cn} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
          <path d="M8 2v4M4 6h8M5.5 8.5h5M7 11h2" />
        </svg>
      );
    default:
      return null;
  }
}

// --- Component Icons ---

function ComponentIcon({ type, className }: { type: string; className: string }) {
  const cn = `h-4 w-4 ${className}`;

  switch (type) {
    // Sources
    case "voltage_source":
      return (
        <svg className={cn} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3">
          <circle cx="8" cy="8" r="5" />
          <path d="M8 5v2M8 9v2M6.5 6h3" />
        </svg>
      );
    case "ac_source":
      return (
        <svg className={cn} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3">
          <circle cx="8" cy="8" r="5" />
          <path d="M5 8c1-2 2-2 3 0s2 2 3 0" />
        </svg>
      );
    case "current_source":
      return (
        <svg className={cn} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3">
          <circle cx="8" cy="8" r="5" />
          <path d="M8 11V5M6 7l2-2 2 2" />
        </svg>
      );
    case "battery":
      return (
        <svg className={cn} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3">
          <path d="M4 5v6M7 3.5v9M10 5v6M13 6.5v3" />
          <path d="M1.5 8H4M13 8h1.5" />
        </svg>
      );

    // Passive
    case "resistor":
      return (
        <svg className={cn} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3">
          <path d="M1.5 8H4l1-3 2 6 2-6 2 6 1-3h2.5" />
        </svg>
      );
    case "capacitor":
      return (
        <svg className={cn} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3">
          <path d="M2 8h5M9 8h5" />
          <path d="M7 4v8M9 4v8" />
        </svg>
      );
    case "inductor":
      return (
        <svg className={cn} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3">
          <path d="M1.5 8H3c0-2 1.5-2 1.5 0s1.5 2 1.5 0 1.5-2 1.5 0 1.5 2 1.5 0 1.5-2 1.5 0h1.5" />
        </svg>
      );
    case "potentiometer":
      return (
        <svg className={cn} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3">
          <path d="M1.5 10H4l1-2.5 2 5 2-5 2 5 1-2.5h2.5" />
          <path d="M8 3v4" />
          <path d="M6.5 5.5L8 7l1.5-1.5" />
        </svg>
      );

    // Semiconductors
    case "diode":
      return (
        <svg className={cn} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3">
          <path d="M2 8h4M10 8h4" />
          <path d="M6 4l4 4-4 4z" />
          <path d="M10 4v8" />
        </svg>
      );
    case "led":
      return (
        <svg className={cn} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3">
          <path d="M2 8h4M10 8h4" />
          <path d="M6 4l4 4-4 4z" />
          <path d="M10 4v8" />
          <path d="M11 3l2-1M11 5l2-1" />
        </svg>
      );
    case "zener":
      return (
        <svg className={cn} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3">
          <path d="M2 8h4M10 8h4" />
          <path d="M6 4l4 4-4 4z" />
          <path d="M9 4l1 0v8l1 0" />
        </svg>
      );
    case "schottky":
      return (
        <svg className={cn} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3">
          <path d="M2 8h4M10 8h4" />
          <path d="M6 4l4 4-4 4z" />
          <path d="M9.5 4.5a1.5 1.5 0 011.5 1.5v4a1.5 1.5 0 01-1.5 1.5" />
        </svg>
      );
    case "npn":
      return (
        <svg className={cn} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3">
          <path d="M6 4v8" />
          <path d="M2 8h4M6 6l5-3M6 10l5 3" />
          <path d="M9.5 11.5l1.5 1.5-2 0" />
        </svg>
      );
    case "pnp":
      return (
        <svg className={cn} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3">
          <path d="M6 4v8" />
          <path d="M2 8h4M6 6l5-3M6 10l5 3" />
          <path d="M7.5 7l-1.5-1 0 2" />
        </svg>
      );
    case "mosfet_n":
      return (
        <svg className={cn} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3">
          <path d="M6 3v10" />
          <path d="M8 4v3M8 9v3" />
          <path d="M2 8h4M8 5.5h5M8 10.5h5M13 5.5v-2.5M13 10.5v2.5" />
        </svg>
      );
    case "mosfet_p":
      return (
        <svg className={cn} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3">
          <path d="M6 3v10" />
          <path d="M8 4v3M8 9v3" />
          <path d="M2 8h4M8 5.5h5M8 10.5h5M13 5.5v-2.5M13 10.5v2.5" />
          <circle cx="7" cy="8" r="0.5" fill="currentColor" />
        </svg>
      );
    case "opamp":
      return (
        <svg className={cn} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3">
          <path d="M3 2v12l10-6L3 2z" />
          <path d="M4 5h2M4 11h2M4.5 10.5v1" />
        </svg>
      );

    // Microcontrollers
    case "atmega328p":
      return (
        <svg className={cn} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3">
          <rect x="4" y="2" width="8" height="12" rx="1" />
          <path d="M2 4h2M2 7h2M2 10h2M2 13h2M12 4h2M12 7h2M12 10h2M12 13h2" />
          <circle cx="8" cy="5" r="1" />
        </svg>
      );

    // Connections
    case "ground":
      return (
        <svg className={cn} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3">
          <path d="M8 3v5M4 8h8M5.5 10.5h5M7 13h2" />
        </svg>
      );
    case "switch":
      return (
        <svg className={cn} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3">
          <circle cx="4" cy="10" r="1" />
          <circle cx="12" cy="10" r="1" />
          <path d="M5 9.5h6" />
          <path d="M2 10h1M13 10h1" />
        </svg>
      );
    case "push_button":
      return (
        <svg className={cn} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3">
          <circle cx="4" cy="10" r="1" />
          <circle cx="12" cy="10" r="1" />
          <path d="M5 10l6-4" />
          <path d="M2 10h1M13 10h1" />
        </svg>
      );

    // Fallback
    default:
      return (
        <svg className={cn} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3">
          <rect x="3" y="3" width="10" height="10" rx="2" />
          <path d="M6 8h4" />
        </svg>
      );
  }
}
