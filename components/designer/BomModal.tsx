"use client";

import { useMemo } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import type { Component } from "@/types";

interface BomRow {
  type: string;
  value: string;
  quantity: number;
  references: string[];
}

interface BomModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  components: Component[];
  projectName: string;
}

function buildBom(components: Component[]): BomRow[] {
  const groups = new Map<string, BomRow>();

  for (const comp of components) {
    // Skip non-physical items like ground nodes
    if (comp.type === "ground") continue;

    const value = String(comp.properties.value ?? "");
    const key = `${comp.type}::${value}`;

    const existing = groups.get(key);
    if (existing) {
      existing.quantity += 1;
      existing.references.push(comp.label);
    } else {
      groups.set(key, {
        type: comp.type,
        value,
        quantity: 1,
        references: [comp.label],
      });
    }
  }

  return Array.from(groups.values()).sort((a, b) =>
    a.type.localeCompare(b.type) || a.value.localeCompare(b.value)
  );
}

function formatTypeName(type: string): string {
  return type
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function bomToCsv(rows: BomRow[]): string {
  const header = "Item,Type,Value,Quantity,References";
  const lines = rows.map((row, i) => {
    const refs = row.references.join(" ");
    // Escape fields that might contain commas
    const value = row.value.includes(",") ? `"${row.value}"` : row.value;
    return `${i + 1},${formatTypeName(row.type)},${value},${row.quantity},${refs}`;
  });
  return [header, ...lines].join("\n");
}

export function BomModal({ open, onOpenChange, components, projectName }: BomModalProps) {
  const rows = useMemo(() => buildBom(components), [components]);

  const handleDownload = () => {
    const csv = bomToCsv(rows);
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "fuse-bom.csv";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Bill of Materials</DialogTitle>
          <DialogDescription>
            {projectName} &mdash; {rows.reduce((sum, r) => sum + r.quantity, 0)} components
          </DialogDescription>
        </DialogHeader>

        {rows.length === 0 ? (
          <div className="py-6 text-center text-sm text-muted-foreground">
            No components in schematic.
          </div>
        ) : (
          <div className="max-h-64 overflow-auto rounded-md border">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-muted/80 backdrop-blur-sm">
                <tr className="text-left text-xs text-muted-foreground">
                  <th className="px-3 py-2 font-medium">#</th>
                  <th className="px-3 py-2 font-medium">Type</th>
                  <th className="px-3 py-2 font-medium">Value</th>
                  <th className="px-3 py-2 font-medium text-center">Qty</th>
                  <th className="px-3 py-2 font-medium">References</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {rows.map((row, i) => (
                  <tr key={`${row.type}-${row.value}`} className="hover:bg-accent/50">
                    <td className="px-3 py-1.5 text-muted-foreground">{i + 1}</td>
                    <td className="px-3 py-1.5 font-medium">{formatTypeName(row.type)}</td>
                    <td className="px-3 py-1.5 font-mono text-xs">{row.value || "\u2014"}</td>
                    <td className="px-3 py-1.5 text-center">{row.quantity}</td>
                    <td className="px-3 py-1.5 text-xs text-muted-foreground">
                      {row.references.join(", ")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <DialogFooter>
          <button
            onClick={() => onOpenChange(false)}
            className="rounded-md border px-3 py-1.5 text-sm font-medium text-muted-foreground hover:bg-accent transition-colors"
          >
            Close
          </button>
          <button
            onClick={handleDownload}
            disabled={rows.length === 0}
            className="rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50"
          >
            Download CSV
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
