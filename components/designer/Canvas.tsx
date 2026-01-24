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

            if (comp.type === "atmega328p") {
              return (
                <MCUComponent
                  key={comp.id}
                  component={comp}
                  isSelected={isSelected}
                  onMouseDown={(e) => handleComponentMouseDown(e, comp.id)}
                />
              );
            }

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

// --- MCU Component Renderer ---

const MCU_LEFT_PINS = ["D0", "D1", "D2", "D3", "D4", "D5", "D6", "D7"];
const MCU_RIGHT_PINS = ["D8", "D9", "D10", "D11", "D12", "D13", "A0", "A1", "A2", "A3", "A4", "A5"];
const MCU_BOTTOM_PINS = ["VCC", "GND", "AREF"];
const MCU_PWM_PINS = new Set(["D3", "D5", "D6", "D9", "D10", "D11"]);

const MCU_WIDTH = 160;
const MCU_HEADER_H = 36;
const MCU_PIN_START_Y = 50;
const MCU_PIN_SPACING = 18;
const MCU_HEIGHT = MCU_PIN_START_Y + Math.max(MCU_LEFT_PINS.length, MCU_RIGHT_PINS.length) * MCU_PIN_SPACING + 14;

function MCUComponent({
  component,
  isSelected,
  onMouseDown,
}: {
  component: Component;
  isSelected: boolean;
  onMouseDown: (e: React.MouseEvent) => void;
}) {
  return (
    <g
      transform={`translate(${component.position.x}, ${component.position.y})`}
      onMouseDown={onMouseDown}
      className="cursor-move"
    >
      {/* Main body */}
      <rect
        x={0}
        y={0}
        width={MCU_WIDTH}
        height={MCU_HEIGHT}
        rx={6}
        fill="#1e293b"
        stroke={isSelected ? "#22c55e" : "#475569"}
        strokeWidth={isSelected ? 2 : 1}
      />

      {/* Header bar */}
      <rect x={0} y={0} width={MCU_WIDTH} height={MCU_HEADER_H} rx={6} fill="#334155" />
      <rect x={0} y={MCU_HEADER_H - 6} width={MCU_WIDTH} height={6} fill="#334155" />
      <text
        x={MCU_WIDTH / 2}
        y={16}
        textAnchor="middle"
        fill="#f1f5f9"
        fontSize={11}
        fontWeight={600}
        className="select-none pointer-events-none"
      >
        ATmega328P
      </text>
      <text
        x={MCU_WIDTH / 2}
        y={30}
        textAnchor="middle"
        fill="#94a3b8"
        fontSize={9}
        className="select-none pointer-events-none"
      >
        Arduino Uno
      </text>

      {/* Left pins (D0-D7) */}
      {MCU_LEFT_PINS.map((name, i) => (
        <g key={name} transform={`translate(0, ${MCU_PIN_START_Y + i * MCU_PIN_SPACING})`}>
          <line x1={-10} y1={0} x2={0} y2={0} stroke="#64748b" strokeWidth={1} />
          <circle cx={-10} cy={0} r={3.5} fill="#e2e8f0" stroke="#475569" strokeWidth={0.5} />
          <text
            x={8}
            y={3.5}
            fill="#cbd5e1"
            fontSize={9}
            className="select-none pointer-events-none"
          >
            {name}
            {MCU_PWM_PINS.has(name) && <tspan fill="#a78bfa" fontSize={7}> ~</tspan>}
          </text>
        </g>
      ))}

      {/* Right pins (D8-D13, A0-A5) */}
      {MCU_RIGHT_PINS.map((name, i) => (
        <g key={name} transform={`translate(${MCU_WIDTH}, ${MCU_PIN_START_Y + i * MCU_PIN_SPACING})`}>
          <line x1={0} y1={0} x2={10} y2={0} stroke="#64748b" strokeWidth={1} />
          <circle cx={10} cy={0} r={3.5} fill="#e2e8f0" stroke="#475569" strokeWidth={0.5} />
          <text
            x={-8}
            y={3.5}
            fill="#cbd5e1"
            fontSize={9}
            textAnchor="end"
            className="select-none pointer-events-none"
          >
            {MCU_PWM_PINS.has(name) && <tspan fill="#a78bfa" fontSize={7}>~ </tspan>}
            {name}
          </text>
        </g>
      ))}

      {/* Bottom pins (VCC, GND, AREF) */}
      {MCU_BOTTOM_PINS.map((name, i) => {
        const pinX = 30 + i * 50;
        const pinFill = name === "VCC" ? "#ef4444" : name === "GND" ? "#1e1e1e" : "#e2e8f0";
        const pinStroke = name === "GND" ? "#e2e8f0" : "#475569";
        return (
          <g key={name} transform={`translate(${pinX}, ${MCU_HEIGHT})`}>
            <line x1={0} y1={0} x2={0} y2={10} stroke="#64748b" strokeWidth={1} />
            <circle cx={0} cy={10} r={3.5} fill={pinFill} stroke={pinStroke} strokeWidth={0.5} />
            <text
              x={0}
              y={22}
              fill="#94a3b8"
              fontSize={8}
              textAnchor="middle"
              className="select-none pointer-events-none"
            >
              {name}
            </text>
          </g>
        );
      })}

      {/* Label */}
      {component.label && (
        <text
          x={MCU_WIDTH / 2}
          y={-8}
          textAnchor="middle"
          fill="#94a3b8"
          fontSize={10}
          className="select-none pointer-events-none"
        >
          {component.label}
        </text>
      )}
    </g>
  );
}
