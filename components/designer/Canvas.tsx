"use client";

import { useCallback, useRef } from "react";
import { useSchematicStore } from "@/stores/schematicStore";
import type { Component, ComponentDefinition, Position } from "@/types";

export function Canvas() {
  const components = useSchematicStore((s) => s.components);
  const wires = useSchematicStore((s) => s.wires);
  const selectedIds = useSchematicStore((s) => s.selectedIds);
  const canvasOffset = useSchematicStore((s) => s.canvasOffset);
  const zoomLevel = useSchematicStore((s) => s.zoomLevel);
  const select = useSchematicStore((s) => s.select);
  const clearSelection = useSchematicStore((s) => s.clearSelection);
  const moveComponent = useSchematicStore((s) => s.moveComponent);
  const setCanvasOffset = useSchematicStore((s) => s.setCanvasOffset);
  const setZoomLevel = useSchematicStore((s) => s.setZoomLevel);
  const addComponent = useSchematicStore((s) => s.addComponent);

  const svgRef = useRef<SVGSVGElement>(null);
  const dragRef = useRef<{
    type: "component" | "canvas";
    id?: string;
    startMouse: Position;
    startPos: Position;
  } | null>(null);

  const screenToCanvas = useCallback(
    (screenX: number, screenY: number): Position => {
      const rect = svgRef.current?.getBoundingClientRect();
      if (!rect) return { x: screenX, y: screenY };
      return {
        x: (screenX - rect.left - canvasOffset.x) / zoomLevel,
        y: (screenY - rect.top - canvasOffset.y) / zoomLevel,
      };
    },
    [canvasOffset, zoomLevel]
  );

  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.target === svgRef.current) {
      clearSelection();
      dragRef.current = {
        type: "canvas",
        startMouse: { x: e.clientX, y: e.clientY },
        startPos: canvasOffset,
      };
    }
  };

  const handleComponentMouseDown = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    select([id]);
    const comp = components.find((c) => c.id === id);
    if (comp) {
      dragRef.current = {
        type: "component",
        id,
        startMouse: { x: e.clientX, y: e.clientY },
        startPos: comp.position,
      };
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!dragRef.current) return;
    const dx = (e.clientX - dragRef.current.startMouse.x) / zoomLevel;
    const dy = (e.clientY - dragRef.current.startMouse.y) / zoomLevel;

    if (dragRef.current.type === "canvas") {
      setCanvasOffset({
        x: dragRef.current.startPos.x + dx * zoomLevel,
        y: dragRef.current.startPos.y + dy * zoomLevel,
      });
    } else if (dragRef.current.type === "component" && dragRef.current.id) {
      moveComponent(dragRef.current.id, {
        x: dragRef.current.startPos.x + dx,
        y: dragRef.current.startPos.y + dy,
      });
    }
  };

  const handleMouseUp = () => {
    dragRef.current = null;
  };

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const delta = e.deltaY > 0 ? 0.9 : 1.1;
    const newZoom = Math.min(3, Math.max(0.25, zoomLevel * delta));
    setZoomLevel(newZoom);
  };

  const handleDragOver = (e: React.DragEvent) => {
    if (e.dataTransfer.types.includes("application/fuse-component")) {
      e.preventDefault();
      e.dataTransfer.dropEffect = "copy";
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const json = e.dataTransfer.getData("application/fuse-component");
    if (!json) return;

    const def: ComponentDefinition = JSON.parse(json);
    const position = screenToCanvas(e.clientX, e.clientY);

    const existing = useSchematicStore.getState().components;
    const count = existing.filter((c) => c.type === def.type).length;
    const prefix = def.type === "ground" ? "GND" : def.type.charAt(0).toUpperCase();
    const label = `${prefix}${count + 1}`;

    const comp: Component = {
      id: crypto.randomUUID(),
      type: def.type,
      position,
      rotation: 0,
      properties: { ...def.defaultProperties } as Record<string, string | number>,
      label,
    };
    addComponent(comp);
    select([comp.id]);
  };

  return (
    <div
      className="relative h-full w-full overflow-hidden bg-background"
      onDragOver={handleDragOver}
      onDrop={handleDrop}
    >
      <svg
        ref={svgRef}
        className="h-full w-full cursor-crosshair"
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onWheel={handleWheel}
      >
        {/* Grid */}
        <defs>
          <pattern
            id="grid"
            width={20 * zoomLevel}
            height={20 * zoomLevel}
            patternUnits="userSpaceOnUse"
            x={canvasOffset.x % (20 * zoomLevel)}
            y={canvasOffset.y % (20 * zoomLevel)}
          >
            <circle
              cx={1}
              cy={1}
              r={0.5}
              className="fill-muted-foreground/20"
            />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#grid)" />

        <g
          transform={`translate(${canvasOffset.x}, ${canvasOffset.y}) scale(${zoomLevel})`}
        >
          {/* Wires */}
          {wires.map((wire) => {
            const fromComp = components.find(
              (c) => c.id === wire.fromComponent || c.label === wire.fromComponent
            );
            const toComp = components.find(
              (c) => c.id === wire.toComponent || c.label === wire.toComponent
            );
            if (!fromComp || !toComp) return null;

            return (
              <line
                key={wire.id}
                x1={fromComp.position.x}
                y1={fromComp.position.y}
                x2={toComp.position.x}
                y2={toComp.position.y}
                className="stroke-foreground"
                strokeWidth={2}
              />
            );
          })}

          {/* Components */}
          {components.map((comp) => {
            const isSelected = selectedIds.includes(comp.id);
            return (
              <g
                key={comp.id}
                transform={`translate(${comp.position.x}, ${comp.position.y})`}
                onMouseDown={(e) => handleComponentMouseDown(e, comp.id)}
                className="cursor-move"
              >
                {/* Component body */}
                <rect
                  x={-30}
                  y={-20}
                  width={60}
                  height={40}
                  rx={4}
                  className={
                    isSelected
                      ? "fill-primary/10 stroke-primary"
                      : "fill-card stroke-border"
                  }
                  strokeWidth={isSelected ? 2 : 1}
                />
                {/* Type icon */}
                <text
                  textAnchor="middle"
                  dominantBaseline="central"
                  className="fill-foreground text-[10px] font-mono select-none pointer-events-none"
                >
                  {comp.type.slice(0, 3).toUpperCase()}
                </text>
                {/* Label */}
                <text
                  y={-26}
                  textAnchor="middle"
                  className="fill-muted-foreground text-[9px] select-none pointer-events-none"
                >
                  {comp.label}
                </text>
                {/* Value */}
                {comp.properties.value && (
                  <text
                    y={32}
                    textAnchor="middle"
                    className="fill-muted-foreground text-[9px] select-none pointer-events-none"
                  >
                    {String(comp.properties.value)}
                  </text>
                )}
              </g>
            );
          })}
        </g>
      </svg>

      {/* Zoom indicator */}
      <div className="absolute bottom-3 right-3 rounded bg-muted px-2 py-1 text-xs text-muted-foreground">
        {Math.round(zoomLevel * 100)}%
      </div>
    </div>
  );
}
