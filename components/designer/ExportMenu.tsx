"use client";

import { useState, useRef, useEffect } from "react";
import { useSchematicStore } from "@/stores/schematicStore";
import { generateNetlist } from "@/lib/api";
import { BomModal } from "./BomModal";

interface ExportMenuProps {
  projectName: string;
}

export function ExportMenu({ projectName }: ExportMenuProps) {
  const [open, setOpen] = useState(false);
  const [exporting, setExporting] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [bomOpen, setBomOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Close menu on outside click
  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  const sanitizedName = projectName.replace(/[^a-zA-Z0-9_-]/g, "_") || "schematic";

  const handleExportPNG = async () => {
    setExporting("png");
    setError(null);
    try {
      const svg = document.querySelector<SVGSVGElement>(
        "svg.h-full.w-full"
      );
      if (!svg) throw new Error("Canvas not found");

      const blob = await svgToPng(svg);
      downloadBlob(blob, `${sanitizedName}.png`);
      setOpen(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "PNG export failed");
    } finally {
      setExporting(null);
    }
  };

  const handleExportJSON = () => {
    setExporting("json");
    setError(null);
    try {
      const data = useSchematicStore.getState().toJSON();
      const json = JSON.stringify(data, null, 2);
      const blob = new Blob([json], { type: "application/json" });
      downloadBlob(blob, `${sanitizedName}.json`);
      setOpen(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "JSON export failed");
    } finally {
      setExporting(null);
    }
  };

  const handleExportNetlist = async () => {
    setExporting("netlist");
    setError(null);
    try {
      const schematic = useSchematicStore.getState().toJSON();
      if (schematic.components.length === 0) {
        throw new Error("Schematic is empty");
      }
      const response = await generateNetlist({ schematic });
      const blob = new Blob([response.netlist], { type: "text/plain" });
      downloadBlob(blob, `${sanitizedName}.cir`);
      setOpen(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Netlist export failed");
    } finally {
      setExporting(null);
    }
  };

  const components = useSchematicStore((s) => s.components);

  return (
    <div ref={menuRef} className="relative">
      <button
        onClick={() => { setOpen(!open); setError(null); }}
        className="rounded-md border px-2.5 py-1 text-xs font-medium text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
      >
        Export
      </button>

      <BomModal
        open={bomOpen}
        onOpenChange={setBomOpen}
        components={components}
        projectName={projectName}
      />

      {open && (
        <div className="absolute right-0 top-full z-50 mt-1 w-52 rounded-lg border bg-popover p-1 shadow-md">
          <ExportItem
            label="PNG Image"
            description="Screenshot of the canvas"
            loading={exporting === "png"}
            icon={<ImageIcon />}
            onClick={handleExportPNG}
          />
          <ExportItem
            label="JSON File"
            description="Schematic data (.json)"
            loading={exporting === "json"}
            icon={<FileIcon />}
            onClick={handleExportJSON}
          />
          <ExportItem
            label="SPICE Netlist"
            description="Circuit netlist (.cir)"
            loading={exporting === "netlist"}
            icon={<NetlistIcon />}
            onClick={handleExportNetlist}
          />
          <ExportItem
            label="Bill of Materials"
            description="Component list (.csv)"
            loading={false}
            icon={<BomIcon />}
            onClick={() => { setBomOpen(true); setOpen(false); }}
          />

          {error && (
            <div className="mt-1 rounded-md bg-destructive/10 px-2 py-1.5 text-[11px] text-destructive">
              {error}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function ExportItem({
  label,
  description,
  loading,
  icon,
  onClick,
}: {
  label: string;
  description: string;
  loading: boolean;
  icon: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      disabled={loading}
      className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left hover:bg-accent transition-colors disabled:opacity-50"
    >
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border bg-background text-muted-foreground">
        {loading ? <Spinner /> : icon}
      </span>
      <div className="min-w-0">
        <div className="text-sm font-medium">{label}</div>
        <div className="text-[11px] text-muted-foreground">{description}</div>
      </div>
    </button>
  );
}

// --- SVG to PNG ---

async function svgToPng(svg: SVGSVGElement): Promise<Blob> {
  const rect = svg.getBoundingClientRect();
  const width = rect.width * 2; // 2x for retina
  const height = rect.height * 2;

  // Clone SVG and inline computed styles
  const clone = svg.cloneNode(true) as SVGSVGElement;
  clone.setAttribute("width", String(width));
  clone.setAttribute("height", String(height));
  clone.setAttribute("viewBox", `0 0 ${rect.width} ${rect.height}`);

  // Resolve class-based styles to inline
  inlineStyles(svg, clone);

  // Serialize
  const serializer = new XMLSerializer();
  const svgStr = serializer.serializeToString(clone);
  const svgBlob = new Blob([svgStr], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(svgBlob);

  // Draw to canvas
  const img = new Image();
  img.width = width;
  img.height = height;

  const loaded = new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error("Failed to load SVG as image"));
  });
  img.src = url;
  await loaded;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;

  // White background
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);
  URL.revokeObjectURL(url);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Canvas toBlob failed"));
    }, "image/png");
  });
}

function inlineStyles(source: Element, target: Element) {
  const computed = window.getComputedStyle(source);
  const targetEl = target as HTMLElement | SVGElement;

  // Copy key visual styles
  const props = ["fill", "stroke", "stroke-width", "stroke-dasharray", "opacity", "font-size", "font-family", "font-weight", "text-anchor", "dominant-baseline"];
  for (const prop of props) {
    const value = computed.getPropertyValue(prop);
    if (value && value !== "none" && value !== "normal" && value !== "") {
      (targetEl as SVGElement).style.setProperty(prop, value);
    }
  }

  const sourceChildren = source.children;
  const targetChildren = target.children;
  for (let i = 0; i < sourceChildren.length && i < targetChildren.length; i++) {
    inlineStyles(sourceChildren[i], targetChildren[i]);
  }
}

// --- Helpers ---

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

// --- Icons ---

function Spinner() {
  return (
    <svg className="h-3.5 w-3.5 animate-spin" viewBox="0 0 16 16" fill="none">
      <circle cx="8" cy="8" r="6" stroke="currentColor" strokeWidth="1.5" opacity="0.2" />
      <path d="M8 2a6 6 0 015.96 5.25" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

function ImageIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.2">
      <rect x="1.5" y="2.5" width="11" height="9" rx="1.5" />
      <circle cx="4.5" cy="5.5" r="1" />
      <path d="M1.5 9.5l3-3 2 2 3-3 3 3" />
    </svg>
  );
}

function FileIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.2">
      <path d="M4 1.5h4.5L11 4v8.5a1 1 0 01-1 1H4a1 1 0 01-1-1v-11a1 1 0 011-1z" />
      <path d="M8.5 1.5V4H11" />
      <path d="M5 7h4M5 9h4" />
    </svg>
  );
}

function NetlistIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.2">
      <path d="M4 1.5h4.5L11 4v8.5a1 1 0 01-1 1H4a1 1 0 01-1-1v-11a1 1 0 011-1z" />
      <path d="M8.5 1.5V4H11" />
      <path d="M5 7h1.5l1-1.5 1 3 1-1.5H11" />
    </svg>
  );
}

function BomIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.2">
      <path d="M4 1.5h4.5L11 4v8.5a1 1 0 01-1 1H4a1 1 0 01-1-1v-11a1 1 0 011-1z" />
      <path d="M8.5 1.5V4H11" />
      <path d="M5 6.5h4M5 8.5h4M5 10.5h2.5" />
    </svg>
  );
}
