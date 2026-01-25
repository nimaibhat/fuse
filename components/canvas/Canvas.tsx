"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSchematicStore } from "@/stores/schematicStore";
import { useSimulationStore } from "@/stores/simulationStore";
import type { Component, Wire, Position, ComponentDefinition } from "@/types";

type Tool = "select" | "wire" | "text" | "box_select";

interface PinDef {
  id: string;
  offset: Position;
}

const COMPONENT_PINS: Record<string, PinDef[]> = {
  resistor: [
    { id: "1", offset: { x: -30, y: 0 } },
    { id: "2", offset: { x: 30, y: 0 } },
  ],
  capacitor: [
    { id: "1", offset: { x: -30, y: 0 } },
    { id: "2", offset: { x: 30, y: 0 } },
  ],
  inductor: [
    { id: "1", offset: { x: -30, y: 0 } },
    { id: "2", offset: { x: 30, y: 0 } },
  ],
  potentiometer: [
    { id: "1", offset: { x: -30, y: 0 } },
    { id: "2", offset: { x: 30, y: 0 } },
  ],
  voltage_source: [
    { id: "+", offset: { x: 0, y: -25 } },
    { id: "-", offset: { x: 0, y: 25 } },
  ],
  current_source: [
    { id: "+", offset: { x: 0, y: -25 } },
    { id: "-", offset: { x: 0, y: 25 } },
  ],
  ac_source: [
    { id: "+", offset: { x: 0, y: -25 } },
    { id: "-", offset: { x: 0, y: 25 } },
  ],
  battery: [
    { id: "+", offset: { x: 0, y: -25 } },
    { id: "-", offset: { x: 0, y: 25 } },
  ],
  diode: [
    { id: "anode", offset: { x: -30, y: 0 } },
    { id: "cathode", offset: { x: 30, y: 0 } },
  ],
  led: [
    { id: "anode", offset: { x: -30, y: 0 } },
    { id: "cathode", offset: { x: 30, y: 0 } },
  ],
  zener: [
    { id: "anode", offset: { x: -30, y: 0 } },
    { id: "cathode", offset: { x: 30, y: 0 } },
  ],
  schottky: [
    { id: "anode", offset: { x: -30, y: 0 } },
    { id: "cathode", offset: { x: 30, y: 0 } },
  ],
  npn: [
    { id: "base", offset: { x: -30, y: 0 } },
    { id: "collector", offset: { x: 15, y: -25 } },
    { id: "emitter", offset: { x: 15, y: 25 } },
  ],
  pnp: [
    { id: "base", offset: { x: -30, y: 0 } },
    { id: "collector", offset: { x: 15, y: 25 } },
    { id: "emitter", offset: { x: 15, y: -25 } },
  ],
  mosfet_n: [
    { id: "gate", offset: { x: -30, y: 0 } },
    { id: "drain", offset: { x: 15, y: -25 } },
    { id: "source", offset: { x: 15, y: 25 } },
  ],
  mosfet_p: [
    { id: "gate", offset: { x: -30, y: 0 } },
    { id: "drain", offset: { x: 15, y: 25 } },
    { id: "source", offset: { x: 15, y: -25 } },
  ],
  opamp: [
    { id: "in+", offset: { x: -30, y: -15 } },
    { id: "in-", offset: { x: -30, y: 15 } },
    { id: "out", offset: { x: 30, y: 0 } },
  ],
  switch: [
    { id: "1", offset: { x: -30, y: 0 } },
    { id: "2", offset: { x: 30, y: 0 } },
  ],
  push_button: [
    { id: "1", offset: { x: -30, y: 0 } },
    { id: "2", offset: { x: 30, y: 0 } },
  ],
  ground: [{ id: "1", offset: { x: 0, y: -20 } }],
  text_annotation: [],
  atmega328p: [
    // Left pins D0-D7
    ...["D0","D1","D2","D3","D4","D5","D6","D7"].map((id, i) => ({ id, offset: { x: -10, y: 50 + i * 18 } })),
    // Right pins D8-D13, A0-A5
    ...["D8","D9","D10","D11","D12","D13","A0","A1","A2","A3","A4","A5"].map((id, i) => ({ id, offset: { x: 170, y: 50 + i * 18 } })),
    // Bottom pins
    { id: "VCC", offset: { x: 30, y: 290 } },
    { id: "GND", offset: { x: 80, y: 290 } },
    { id: "AREF", offset: { x: 130, y: 290 } },
  ],
};

const DEFAULT_PINS: PinDef[] = [
  { id: "1", offset: { x: -30, y: 0 } },
  { id: "2", offset: { x: 30, y: 0 } },
];

function getPins(type: string): PinDef[] {
  return COMPONENT_PINS[type] || DEFAULT_PINS;
}

function getPinWorldPos(comp: Component, pin: PinDef): Position {
  return {
    x: comp.position.x + pin.offset.x,
    y: comp.position.y + pin.offset.y,
  };
}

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
  const updateComponent = useSchematicStore((s) => s.updateComponent);
  const addWire = useSchematicStore((s) => s.addWire);

  const simStatus = useSimulationStore((s) => s.status);
  const runSimulation = useSimulationStore((s) => s.runSimulation);

  const containerRef = useRef<HTMLDivElement>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [activeTool, setActiveTool] = useState<Tool>("select");
  const [wireStart, setWireStart] = useState<{
    componentId: string;
    pinId: string;
    pos: Position;
  } | null>(null);
  const [wirePreview, setWirePreview] = useState<Position | null>(null);
  const [boxSelectStart, setBoxSelectStart] = useState<Position | null>(null);
  const [boxSelectEnd, setBoxSelectEnd] = useState<Position | null>(null);
  const [textInput, setTextInput] = useState<{
    screenPos: Position;
    canvasPos: Position;
  } | null>(null);
  const [textValue, setTextValue] = useState("");
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const resizeRef = useRef<{
    id: string;
    handle: string;
    startMouse: Position;
    startPos: Position;
    startWidth: number;
    startHeight: number;
  } | null>(null);

  const svgRef = useRef<SVGSVGElement>(null);
  const dragRef = useRef<{
    type: "component" | "canvas";
    id?: string;
    startMouse: Position;
    startPos: Position;
  } | null>(null);

  const toggleFullscreen = useCallback(() => {
    if (!containerRef.current) return;
    if (document.fullscreenElement) {
      document.exitFullscreen();
    } else {
      containerRef.current.requestFullscreen();
    }
  }, []);

  useEffect(() => {
    const handler = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener("fullscreenchange", handler);
    return () => document.removeEventListener("fullscreenchange", handler);
  }, []);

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

  // Find the closest pin within a snap radius
  const findPinAt = useCallback(
    (canvasPos: Position): { componentId: string; pinId: string; pos: Position } | null => {
      const snapRadius = 12;
      let closest: { componentId: string; pinId: string; pos: Position; dist: number } | null = null;

      for (const comp of components) {
        const pins = getPins(comp.type);
        for (const pin of pins) {
          const pinPos = getPinWorldPos(comp, pin);
          const dx = canvasPos.x - pinPos.x;
          const dy = canvasPos.y - pinPos.y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < snapRadius && (!closest || dist < closest.dist)) {
            closest = { componentId: comp.id, pinId: pin.id, pos: pinPos, dist };
          }
        }
      }

      return closest ? { componentId: closest.componentId, pinId: closest.pinId, pos: closest.pos } : null;
    },
    [components]
  );

  const handleMouseDown = (e: React.MouseEvent) => {
    if (activeTool === "wire" || activeTool === "text") return;

    const isCanvasBg = e.target === svgRef.current || (e.target as SVGElement).tagName === "rect" && (e.target as SVGElement).getAttribute("fill") === "url(#grid)";

    if (activeTool === "box_select" && isCanvasBg) {
      const canvasPos = screenToCanvas(e.clientX, e.clientY);
      setBoxSelectStart(canvasPos);
      setBoxSelectEnd(canvasPos);
      clearSelection();
      return;
    }

    if (isCanvasBg) {
      clearSelection();
      setEditingTextId(null);
      dragRef.current = {
        type: "canvas",
        startMouse: { x: e.clientX, y: e.clientY },
        startPos: canvasOffset,
      };
    }
  };

  const commitTextInput = () => {
    if (textInput && textValue.trim()) {
      const comp: Component = {
        id: crypto.randomUUID(),
        type: "text_annotation",
        position: textInput.canvasPos,
        rotation: 0,
        properties: { text: textValue.trim(), width: 150, height: 36, fontSize: 12 },
        label: "",
      };
      addComponent(comp);
    }
    setTextInput(null);
    setTextValue("");
  };

  const handleCanvasClick = (e: React.MouseEvent) => {
    if (activeTool === "text") {
      if (textInput) {
        commitTextInput();
        return;
      }
      const rect = svgRef.current?.getBoundingClientRect();
      if (!rect) return;
      const screenPos = { x: e.clientX - rect.left, y: e.clientY - rect.top };
      const canvasPos = screenToCanvas(e.clientX, e.clientY);
      setTextInput({ screenPos, canvasPos });
      setTextValue("");
      return;
    }

    if (activeTool !== "wire") return;

    const canvasPos = screenToCanvas(e.clientX, e.clientY);
    const pinHit = findPinAt(canvasPos);

    if (!wireStart) {
      if (pinHit) {
        setWireStart(pinHit);
      }
    } else {
      if (pinHit && pinHit.componentId !== wireStart.componentId) {
        const fromComp = components.find((c) => c.id === wireStart.componentId);
        const toComp = components.find((c) => c.id === pinHit.componentId);

        const wire: Wire = {
          id: crypto.randomUUID(),
          points: [wireStart.pos, pinHit.pos],
          fromComponent: fromComp?.label || wireStart.componentId,
          fromPin: wireStart.pinId,
          toComponent: toComp?.label || pinHit.componentId,
          toPin: pinHit.pinId,
        };
        addWire(wire);
      }
      setWireStart(null);
      setWirePreview(null);
    }
  };

  const handleComponentMouseDown = (e: React.MouseEvent, id: string) => {
    if (activeTool === "wire") return;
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
    // Resize text box
    if (resizeRef.current) {
      const dx = (e.clientX - resizeRef.current.startMouse.x) / zoomLevel;
      const dy = (e.clientY - resizeRef.current.startMouse.y) / zoomLevel;
      const { handle, startPos, startWidth, startHeight, id } = resizeRef.current;

      let newX = startPos.x;
      let newY = startPos.y;
      let newW = startWidth;
      let newH = startHeight;

      if (handle.includes("e")) { newW = Math.max(60, startWidth + dx); }
      if (handle.includes("w")) { newW = Math.max(60, startWidth - dx); newX = startPos.x + (startWidth - newW); }
      if (handle.includes("s")) { newH = Math.max(24, startHeight + dy); }
      if (handle.includes("n")) { newH = Math.max(24, startHeight - dy); newY = startPos.y + (startHeight - newH); }

      moveComponent(id, { x: newX, y: newY });
      updateComponent(id, { properties: { text: components.find(c => c.id === id)?.properties.text || "", width: newW, height: newH } });
      return;
    }

    // Box select preview
    if (activeTool === "box_select" && boxSelectStart) {
      setBoxSelectEnd(screenToCanvas(e.clientX, e.clientY));
      return;
    }

    // Wire preview
    if (activeTool === "wire" && wireStart) {
      setWirePreview(screenToCanvas(e.clientX, e.clientY));
      return;
    }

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
    resizeRef.current = null;

    // Finalize box selection
    if (activeTool === "box_select" && boxSelectStart && boxSelectEnd) {
      const x1 = Math.min(boxSelectStart.x, boxSelectEnd.x);
      const y1 = Math.min(boxSelectStart.y, boxSelectEnd.y);
      const x2 = Math.max(boxSelectStart.x, boxSelectEnd.x);
      const y2 = Math.max(boxSelectStart.y, boxSelectEnd.y);

      const ids = components
        .filter((c) => c.position.x >= x1 && c.position.x <= x2 && c.position.y >= y1 && c.position.y <= y2)
        .map((c) => c.id);

      if (ids.length > 0) select(ids);
      setBoxSelectStart(null);
      setBoxSelectEnd(null);
    }

    dragRef.current = null;
  };

  // Attach wheel handler as a non-passive native listener so preventDefault works.
  // React's onWheel uses passive listeners by default, which prevents preventDefault
  // from blocking the browser's native page zoom (Ctrl+Wheel).
  useEffect(() => {
    const svgEl = svgRef.current;
    if (!svgEl) return;

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = svgEl.getBoundingClientRect();

      const delta = e.deltaY > 0 ? 0.9 : 1.1;
      const newZoom = Math.min(3, Math.max(0.25, zoomLevel * delta));

      // Mouse position relative to SVG element
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;

      // Adjust offset so the point under the cursor stays fixed
      const newOffsetX = mouseX - ((mouseX - canvasOffset.x) / zoomLevel) * newZoom;
      const newOffsetY = mouseY - ((mouseY - canvasOffset.y) / zoomLevel) * newZoom;

      setCanvasOffset({ x: newOffsetX, y: newOffsetY });
      setZoomLevel(newZoom);
    };

    svgEl.addEventListener("wheel", handleWheel, { passive: false });
    return () => svgEl.removeEventListener("wheel", handleWheel);
  }, [zoomLevel, canvasOffset, setCanvasOffset, setZoomLevel]);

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

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      if (isFullscreen) {
        document.exitFullscreen();
        return;
      }
      if (wireStart) {
        setWireStart(null);
        setWirePreview(null);
      } else if (boxSelectStart) {
        setBoxSelectStart(null);
        setBoxSelectEnd(null);
      } else {
        setActiveTool("select");
        clearSelection();
      }
    }
    if (e.key === "w" && !e.metaKey && !e.ctrlKey) {
      setActiveTool(activeTool === "wire" ? "select" : "wire");
    }
    if (e.key === "t" && !e.metaKey && !e.ctrlKey) {
      setActiveTool(activeTool === "text" ? "select" : "text");
    }
    if (e.key === "b" && !e.metaKey && !e.ctrlKey) {
      setActiveTool(activeTool === "box_select" ? "select" : "box_select");
    }
    if (e.key === "Delete" || e.key === "Backspace") {
      const state = useSchematicStore.getState();
      for (const id of selectedIds) {
        state.removeComponent(id);
        state.removeWire(id);
      }
    }
    if ((e.metaKey || e.ctrlKey) && e.key === "z") {
      e.preventDefault();
      if (e.shiftKey) {
        useSchematicStore.getState().redo();
      } else {
        useSchematicStore.getState().undo();
      }
    }
  };

  const handleSimulate = () => {
    runSimulation();
  };

  return (
    <div
      ref={containerRef}
      className="relative h-full w-full overflow-hidden bg-background"
      style={{ touchAction: "none" }}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
      onKeyDown={handleKeyDown}
      tabIndex={0}
    >
      {/* Fullscreen toggle */}
      <button
        onClick={toggleFullscreen}
        className="absolute right-3 top-3 z-10 rounded-lg border bg-background/90 p-1.5 text-muted-foreground hover:text-foreground hover:bg-accent shadow-sm backdrop-blur transition-colors"
        title={isFullscreen ? "Exit fullscreen (Esc)" : "Fullscreen"}
      >
        {isFullscreen ? (
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" className="h-4 w-4">
            <path d="M6 2v4H2M10 2v4h4M6 14v-4H2M10 14v-4h4" />
          </svg>
        ) : (
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" className="h-4 w-4">
            <path d="M2 6V2h4M14 6V2h-4M2 10v4h4M14 10v4h-4" />
          </svg>
        )}
      </button>

      {/* Wire mode hint */}
      {wireStart && (
        <div className="absolute left-1/2 top-3 z-10 -translate-x-1/2 rounded-lg border bg-primary/10 px-3 py-1.5 text-xs text-primary backdrop-blur">
          Click a pin to complete wire &middot; Esc to cancel
        </div>
      )}

      {/* SVG Canvas */}
      <svg
        ref={svgRef}
        className={`h-full w-full ${activeTool === "wire" ? "cursor-crosshair" : activeTool === "text" ? "cursor-text" : activeTool === "box_select" ? "cursor-crosshair" : "cursor-default"}`}
        onMouseDown={handleMouseDown}
        onClick={handleCanvasClick}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
      >
        {/* Grid pattern */}
        <defs>
          <pattern
            id="grid"
            width={20 * zoomLevel}
            height={20 * zoomLevel}
            patternUnits="userSpaceOnUse"
            x={canvasOffset.x % (20 * zoomLevel)}
            y={canvasOffset.y % (20 * zoomLevel)}
          >
            <circle cx={1} cy={1} r={0.5} className="fill-muted-foreground/20" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#grid)" />

        <g transform={`translate(${canvasOffset.x}, ${canvasOffset.y}) scale(${zoomLevel})`}>
          {/* Wires */}
          {wires.map((wire) => (
            <WireElement
              key={wire.id}
              wire={wire}
              components={components}
              isSelected={selectedIds.includes(wire.id)}
              onMouseDown={(e) => {
                if (activeTool === "select") {
                  e.stopPropagation();
                  select([wire.id]);
                }
              }}
            />
          ))}

          {/* Wire preview while drawing */}
          {wireStart && wirePreview && (
            <line
              x1={wireStart.pos.x}
              y1={wireStart.pos.y}
              x2={wirePreview.x}
              y2={wirePreview.y}
              className="stroke-primary/60"
              strokeWidth={2}
              strokeDasharray="4 2"
            />
          )}

          {/* Components */}
          {components.map((comp) => (
            <ComponentElement
              key={comp.id}
              component={comp}
              isSelected={selectedIds.includes(comp.id)}
              showPins={activeTool === "wire"}
              onMouseDown={(e) => handleComponentMouseDown(e, comp.id)}
              isEditing={editingTextId === comp.id}
              onEditStart={() => { select([comp.id]); setEditingTextId(comp.id); }}
              onEditEnd={(newText) => {
                updateComponent(comp.id, { properties: { ...comp.properties, text: newText } });
                setEditingTextId(null);
              }}
              onResizeStart={(handle, e) => {
                e.stopPropagation();
                const w = Number(comp.properties.width) || 150;
                const h = Number(comp.properties.height) || 36;
                resizeRef.current = {
                  id: comp.id,
                  handle,
                  startMouse: { x: e.clientX, y: e.clientY },
                  startPos: { ...comp.position },
                  startWidth: w,
                  startHeight: h,
                };
              }}
              onFontSizeChange={(delta) => {
                const current = Number(comp.properties.fontSize) || 12;
                const next = Math.min(48, Math.max(8, current + delta));
                updateComponent(comp.id, { properties: { ...comp.properties, fontSize: next } });
              }}
              zoomLevel={zoomLevel}
            />
          ))}

          {/* Box select rectangle */}
          {boxSelectStart && boxSelectEnd && (
            <rect
              x={Math.min(boxSelectStart.x, boxSelectEnd.x)}
              y={Math.min(boxSelectStart.y, boxSelectEnd.y)}
              width={Math.abs(boxSelectEnd.x - boxSelectStart.x)}
              height={Math.abs(boxSelectEnd.y - boxSelectStart.y)}
              className="fill-primary/5 stroke-primary"
              strokeWidth={1 / zoomLevel}
              strokeDasharray={`${4 / zoomLevel}`}
            />
          )}
        </g>
      </svg>

      {/* Inline text input */}
      {textInput && (
        <div
          className="absolute z-20"
          style={{ left: textInput.screenPos.x, top: textInput.screenPos.y }}
        >
          <input
            autoFocus
            type="text"
            value={textValue}
            onChange={(e) => setTextValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                commitTextInput();
              } else if (e.key === "Escape") {
                setTextInput(null);
                setTextValue("");
              }
              e.stopPropagation();
            }}
            onBlur={commitTextInput}
            placeholder="Type here..."
            className="min-w-[120px] rounded border bg-background px-2 py-1 text-sm shadow-lg focus:outline-none focus:ring-1 focus:ring-primary"
          />
        </div>
      )}

      {/* Bottom toolbar */}
      <div className="absolute bottom-5 left-1/2 z-10 -translate-x-1/2">
        <div className="flex items-center gap-1.5 rounded-xl border bg-background/95 px-3 py-2 shadow-lg backdrop-blur">
          {/* Tools */}
          <ToolIconButton
            active={activeTool === "select"}
            onClick={() => { setActiveTool("select"); setWireStart(null); setWirePreview(null); }}
            title="Select (V)"
          >
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" className="h-4 w-4">
              <path d="M3 2l2 12 3-4 5-1L3 2z" />
            </svg>
          </ToolIconButton>
          <ToolIconButton
            active={activeTool === "box_select"}
            onClick={() => { setActiveTool("box_select"); setWireStart(null); setWirePreview(null); }}
            title="Box Select (B)"
          >
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" className="h-4 w-4">
              <path d="M3 3h3M10 3h3M13 3v3M13 10v3M13 13h-3M6 13H3M3 13v-3M3 6V3" strokeLinecap="round" />
            </svg>
          </ToolIconButton>
          <ToolIconButton
            active={activeTool === "text"}
            onClick={() => setActiveTool("text")}
            title="Text (T)"
          >
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" className="h-4 w-4">
              <path d="M3 4h10M8 4v9M5.5 4v1M10.5 4v1" />
            </svg>
          </ToolIconButton>

          <div className="mx-2 h-6 w-px bg-border" />

          {/* Zoom */}
          <ToolIconButton
            active={false}
            onClick={() => setZoomLevel(Math.max(0.25, zoomLevel - 0.25))}
            title="Zoom out"
          >
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" className="h-4 w-4">
              <circle cx="7" cy="7" r="4.5" />
              <path d="M5 7h4M10.5 10.5L14 14" />
            </svg>
          </ToolIconButton>
          <span className="min-w-[40px] text-center text-xs text-muted-foreground tabular-nums">
            {Math.round(zoomLevel * 100)}%
          </span>
          <ToolIconButton
            active={false}
            onClick={() => setZoomLevel(Math.min(4, zoomLevel + 0.25))}
            title="Zoom in"
          >
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" className="h-4 w-4">
              <circle cx="7" cy="7" r="4.5" />
              <path d="M5 7h4M7 5v4M10.5 10.5L14 14" />
            </svg>
          </ToolIconButton>

          <div className="mx-2 h-6 w-px bg-border" />

          {/* Simulate */}
          <button
            onClick={handleSimulate}
            disabled={simStatus === "running" || components.length === 0}
            className="rounded-lg px-3 py-2 text-sm font-medium bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            title="Run simulation"
          >
            {simStatus === "running" ? "Running..." : "Simulate"}
          </button>

          <div className="mx-2 h-6 w-px bg-border" />

          {/* Command palette hint */}
          <div className="flex items-center gap-1.5 px-1 text-xs text-muted-foreground">
            <kbd className="rounded border bg-muted px-1.5 py-0.5 text-[11px] font-mono">{navigator?.platform?.includes("Mac") ? "\u2318" : "Ctrl"}</kbd>
            <kbd className="rounded border bg-muted px-1.5 py-0.5 text-[11px] font-mono">K</kbd>
          </div>
        </div>
      </div>
    </div>
  );
}

function ToolIconButton({
  active,
  onClick,
  title,
  children,
}: {
  active: boolean;
  onClick: () => void;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      title={title}
      className={`flex h-9 w-9 items-center justify-center rounded-lg transition-colors ${
        active
          ? "bg-accent text-foreground"
          : "text-muted-foreground hover:bg-accent/50 hover:text-foreground"
      }`}
    >
      {children}
    </button>
  );
}

// --- Wire routing helpers ---

const ROUTE_PAD = 20; // padding around components for wire clearance

// Component-specific bounding boxes (half-width, half-height)
const COMP_BOUNDS: Record<string, { hw: number; hh: number }> = {
  resistor: { hw: 35, hh: 12 },
  capacitor: { hw: 35, hh: 15 },
  inductor: { hw: 35, hh: 12 },
  potentiometer: { hw: 35, hh: 18 },
  voltage_source: { hw: 22, hh: 28 },
  current_source: { hw: 22, hh: 28 },
  ac_source: { hw: 22, hh: 28 },
  battery: { hw: 22, hh: 28 },
  diode: { hw: 35, hh: 14 },
  led: { hw: 35, hh: 22 },
  zener: { hw: 35, hh: 14 },
  schottky: { hw: 35, hh: 14 },
  npn: { hw: 20, hh: 30 },
  pnp: { hw: 20, hh: 30 },
  mosfet_n: { hw: 20, hh: 30 },
  mosfet_p: { hw: 20, hh: 30 },
  opamp: { hw: 35, hh: 28 },
  ground: { hw: 18, hh: 15 },
  switch: { hw: 35, hh: 8 },
  push_button: { hw: 35, hh: 12 },
  atmega328p: { hw: 95, hh: 150 },
};
const DEFAULT_BOUNDS = { hw: 30, hh: 22 };

function getCompBounds(comp: Component): { left: number; right: number; top: number; bottom: number } {
  const bounds = COMP_BOUNDS[comp.type] || DEFAULT_BOUNDS;
  // Swap width/height if rotated 90 or 270 degrees
  const isRotated = comp.rotation === 90 || comp.rotation === 270;
  const hw = isRotated ? bounds.hh : bounds.hw;
  const hh = isRotated ? bounds.hw : bounds.hh;
  return {
    left: comp.position.x - hw - ROUTE_PAD,
    right: comp.position.x + hw + ROUTE_PAD,
    top: comp.position.y - hh - ROUTE_PAD,
    bottom: comp.position.y + hh + ROUTE_PAD,
  };
}

function segmentHitsComponent(
  p1: Position,
  p2: Position,
  comp: Component
): boolean {
  const { left, right, top, bottom } = getCompBounds(comp);

  // Horizontal segment
  if (Math.abs(p1.y - p2.y) < 1) {
    const minX = Math.min(p1.x, p2.x);
    const maxX = Math.max(p1.x, p2.x);
    return p1.y >= top && p1.y <= bottom && maxX >= left && minX <= right;
  }

  // Vertical segment
  if (Math.abs(p1.x - p2.x) < 1) {
    const minY = Math.min(p1.y, p2.y);
    const maxY = Math.max(p1.y, p2.y);
    return p1.x >= left && p1.x <= right && maxY >= top && minY <= bottom;
  }

  return false;
}

function computeWirePath(
  start: Position,
  end: Position,
  fromComp: Component,
  toComp: Component,
  allComponents: Component[]
): string {
  const dx = end.x - start.x;
  const dy = end.y - start.y;

  // Straight horizontal line
  if (Math.abs(dy) < 1) {
    return `M${start.x},${start.y} L${end.x},${end.y}`;
  }

  // Straight vertical line
  if (Math.abs(dx) < 1) {
    return `M${start.x},${start.y} L${end.x},${end.y}`;
  }

  // Obstacles: all components except source and destination
  const obstacles = allComponents.filter(
    (c) => c.id !== fromComp.id && c.id !== toComp.id && c.type !== "text_annotation"
  );

  // Strategy 1: Horizontal-first L-shape
  const hFirstMid: Position = { x: end.x, y: start.y };
  const hFirstClear = !obstacles.some(
    (c) =>
      segmentHitsComponent(start, hFirstMid, c) ||
      segmentHitsComponent(hFirstMid, end, c)
  );
  if (hFirstClear) {
    return `M${start.x},${start.y} L${end.x},${start.y} L${end.x},${end.y}`;
  }

  // Strategy 2: Vertical-first L-shape
  const vFirstMid: Position = { x: start.x, y: end.y };
  const vFirstClear = !obstacles.some(
    (c) =>
      segmentHitsComponent(start, vFirstMid, c) ||
      segmentHitsComponent(vFirstMid, end, c)
  );
  if (vFirstClear) {
    return `M${start.x},${start.y} L${start.x},${end.y} L${end.x},${end.y}`;
  }

  // Strategy 3: Vertical Z-shape - find a clear vertical channel
  const midXBase = (start.x + end.x) / 2;
  const isVerticalZClear = (mx: number) =>
    !obstacles.some(
      (c) =>
        segmentHitsComponent(start, { x: mx, y: start.y }, c) ||
        segmentHitsComponent({ x: mx, y: start.y }, { x: mx, y: end.y }, c) ||
        segmentHitsComponent({ x: mx, y: end.y }, end, c)
    );

  if (isVerticalZClear(midXBase)) {
    return `M${start.x},${start.y} L${midXBase},${start.y} L${midXBase},${end.y} L${end.x},${end.y}`;
  }

  // Strategy 4: Horizontal Z-shape - find a clear horizontal channel
  const midYBase = (start.y + end.y) / 2;
  const isHorizontalZClear = (my: number) =>
    !obstacles.some(
      (c) =>
        segmentHitsComponent(start, { x: start.x, y: my }, c) ||
        segmentHitsComponent({ x: start.x, y: my }, { x: end.x, y: my }, c) ||
        segmentHitsComponent({ x: end.x, y: my }, end, c)
    );

  if (isHorizontalZClear(midYBase)) {
    return `M${start.x},${start.y} L${start.x},${midYBase} L${end.x},${midYBase} L${end.x},${end.y}`;
  }

  // Strategy 5: Search for clear vertical channel
  for (let offset = 20; offset < 400; offset += 20) {
    const leftX = midXBase - offset;
    if (isVerticalZClear(leftX)) {
      return `M${start.x},${start.y} L${leftX},${start.y} L${leftX},${end.y} L${end.x},${end.y}`;
    }
    const rightX = midXBase + offset;
    if (isVerticalZClear(rightX)) {
      return `M${start.x},${start.y} L${rightX},${start.y} L${rightX},${end.y} L${end.x},${end.y}`;
    }
  }

  // Strategy 6: Search for clear horizontal channel
  for (let offset = 20; offset < 400; offset += 20) {
    const topY = midYBase - offset;
    if (isHorizontalZClear(topY)) {
      return `M${start.x},${start.y} L${start.x},${topY} L${end.x},${topY} L${end.x},${end.y}`;
    }
    const bottomY = midYBase + offset;
    if (isHorizontalZClear(bottomY)) {
      return `M${start.x},${start.y} L${start.x},${bottomY} L${end.x},${bottomY} L${end.x},${end.y}`;
    }
  }

  // Strategy 7: U-shape routing (go around obstacles)
  const allBounds = obstacles.map(getCompBounds);
  const maxRight = Math.max(...allBounds.map(b => b.right), start.x, end.x) + 40;
  const maxBottom = Math.max(...allBounds.map(b => b.bottom), start.y, end.y) + 40;
  const minLeft = Math.min(...allBounds.map(b => b.left), start.x, end.x) - 40;
  const minTop = Math.min(...allBounds.map(b => b.top), start.y, end.y) - 40;

  // Try going around right
  if (isVerticalZClear(maxRight)) {
    return `M${start.x},${start.y} L${maxRight},${start.y} L${maxRight},${end.y} L${end.x},${end.y}`;
  }
  // Try going around left
  if (isVerticalZClear(minLeft)) {
    return `M${start.x},${start.y} L${minLeft},${start.y} L${minLeft},${end.y} L${end.x},${end.y}`;
  }
  // Try going around bottom
  if (isHorizontalZClear(maxBottom)) {
    return `M${start.x},${start.y} L${start.x},${maxBottom} L${end.x},${maxBottom} L${end.x},${end.y}`;
  }
  // Try going around top
  if (isHorizontalZClear(minTop)) {
    return `M${start.x},${start.y} L${start.x},${minTop} L${end.x},${minTop} L${end.x},${end.y}`;
  }

  // Fallback: use midpoint Z-shape (vertical)
  return `M${start.x},${start.y} L${midXBase},${start.y} L${midXBase},${end.y} L${end.x},${end.y}`;
}

// --- End wire routing helpers ---

function WireElement({
  wire,
  components,
  isSelected,
  onMouseDown,
}: {
  wire: Wire;
  components: Component[];
  isSelected: boolean;
  onMouseDown: (e: React.MouseEvent) => void;
}) {
  const fromComp = components.find(
    (c) => c.id === wire.fromComponent || c.label === wire.fromComponent
  );
  const toComp = components.find(
    (c) => c.id === wire.toComponent || c.label === wire.toComponent
  );

  if (!fromComp || !toComp) return null;

  // Use pin offsets to get actual endpoints
  const fromPins = getPins(fromComp.type);
  const toPins = getPins(toComp.type);
  const fromPin = fromPins.find((p) => p.id === wire.fromPin) || fromPins[0];
  const toPin = toPins.find((p) => p.id === wire.toPin) || toPins[0];

  const startPos = fromPin
    ? getPinWorldPos(fromComp, fromPin)
    : fromComp.position;
  const endPos = toPin
    ? getPinWorldPos(toComp, toPin)
    : toComp.position;

  // Compute obstacle-aware orthogonal wire path
  const path = computeWirePath(startPos, endPos, fromComp, toComp, components);

  return (
    <g onMouseDown={onMouseDown} className="cursor-pointer">
      {/* Hit area */}
      <path
        d={path}
        fill="none"
        stroke="transparent"
        strokeWidth={10}
      />
      {/* Visible wire */}
      <path
        d={path}
        fill="none"
        className={isSelected ? "stroke-primary" : "stroke-foreground"}
        strokeWidth={isSelected ? 2.5 : 2}
      />
      {/* Junction dots at endpoints */}
      <circle cx={startPos.x} cy={startPos.y} r={2.5} className="fill-foreground" />
      <circle cx={endPos.x} cy={endPos.y} r={2.5} className="fill-foreground" />
    </g>
  );
}

function ComponentElement({
  component,
  isSelected,
  showPins,
  onMouseDown,
  isEditing,
  onEditStart,
  onEditEnd,
  onResizeStart,
  onFontSizeChange,
  zoomLevel,
}: {
  component: Component;
  isSelected: boolean;
  showPins: boolean;
  onMouseDown: (e: React.MouseEvent) => void;
  isEditing?: boolean;
  onEditStart?: () => void;
  onEditEnd?: (text: string) => void;
  onResizeStart?: (handle: string, e: React.MouseEvent) => void;
  onFontSizeChange?: (delta: number) => void;
  zoomLevel?: number;
}) {
  const pins = getPins(component.type);

  if (component.type === "text_annotation") {
    const w = Number(component.properties.width) || 150;
    const h = Number(component.properties.height) || 36;
    const fontSize = Number(component.properties.fontSize) || 12;
    const text = String(component.properties.text || "");
    const handleSize = 6;
    const half = handleSize / 2;

    const handles = [
      { id: "nw", x: -half, y: -half },
      { id: "n", x: w / 2 - half, y: -half },
      { id: "ne", x: w - half, y: -half },
      { id: "e", x: w - half, y: h / 2 - half },
      { id: "se", x: w - half, y: h - half },
      { id: "s", x: w / 2 - half, y: h - half },
      { id: "sw", x: -half, y: h - half },
      { id: "w", x: -half, y: h / 2 - half },
    ];

    const cursorMap: Record<string, string> = {
      nw: "nwse-resize", se: "nwse-resize",
      ne: "nesw-resize", sw: "nesw-resize",
      n: "ns-resize", s: "ns-resize",
      e: "ew-resize", w: "ew-resize",
    };

    return (
      <g
        transform={`translate(${component.position.x}, ${component.position.y})`}
        onMouseDown={onMouseDown}
        onDoubleClick={(e) => { e.stopPropagation(); onEditStart?.(); }}
        className="cursor-move"
      >
        {/* Box background */}
        <rect
          width={w}
          height={h}
          rx={2}
          className={isSelected ? "fill-primary/5 stroke-primary" : "fill-transparent stroke-transparent hover:stroke-border"}
          strokeWidth={1}
        />

        {/* Text content */}
        <foreignObject width={w} height={h}>
          {isEditing ? (
            <textarea
              autoFocus
              defaultValue={text}
              onBlur={(e) => onEditEnd?.(e.currentTarget.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") onEditEnd?.(e.currentTarget.value);
                e.stopPropagation();
              }}
              style={{ width: w, height: h, resize: "none", fontSize }}
              className="bg-transparent text-foreground leading-tight p-1.5 focus:outline-none"
            />
          ) : (
            <div
              style={{ width: w, height: h, fontSize }}
              className="text-foreground leading-tight p-1.5 whitespace-pre-wrap break-words overflow-hidden select-none"
            >
              {text}
            </div>
          )}
        </foreignObject>

        {/* Font size controls */}
        {isSelected && !isEditing && (
          <foreignObject x={0} y={-28} width={w} height={24}>
            <div className="flex items-center gap-1" style={{ height: 24 }}>
              <button
                onMouseDown={(e) => { e.stopPropagation(); onFontSizeChange?.(-2); }}
                className="flex h-5 w-5 items-center justify-center rounded bg-background border text-[10px] text-muted-foreground hover:text-foreground"
              >
                A&#x2212;
              </button>
              <span className="text-[10px] text-muted-foreground tabular-nums">{fontSize}px</span>
              <button
                onMouseDown={(e) => { e.stopPropagation(); onFontSizeChange?.(2); }}
                className="flex h-5 w-5 items-center justify-center rounded bg-background border text-[10px] text-muted-foreground hover:text-foreground"
              >
                A+
              </button>
            </div>
          </foreignObject>
        )}

        {/* Resize handles */}
        {isSelected && !isEditing && handles.map((handle) => (
          <rect
            key={handle.id}
            x={handle.x}
            y={handle.y}
            width={handleSize}
            height={handleSize}
            className="fill-primary stroke-background"
            strokeWidth={1}
            style={{ cursor: cursorMap[handle.id] }}
            onMouseDown={(e) => onResizeStart?.(handle.id, e)}
          />
        ))}
      </g>
    );
  }

  // ATmega328P: custom DIP-package rendering with all pins
  if (component.type === "atmega328p") {
    return (
      <MCUElement
        component={component}
        isSelected={isSelected}
        showPins={showPins}
        onMouseDown={onMouseDown}
      />
    );
  }

  return (
    <g
      transform={`translate(${component.position.x}, ${component.position.y}) rotate(${component.rotation})`}
      onMouseDown={onMouseDown}
      className="cursor-move"
    >
      {/* Component symbol */}
      <ComponentSymbol type={component.type} isSelected={isSelected} />

      {/* Label */}
      <text
        y={-28}
        textAnchor="middle"
        className="fill-muted-foreground text-[9px] select-none pointer-events-none"
      >
        {component.label}
      </text>

      {/* Value */}
      {component.properties.value && (
        <text
          y={36}
          textAnchor="middle"
          className="fill-muted-foreground text-[9px] select-none pointer-events-none"
        >
          {String(component.properties.value)}
        </text>
      )}

      {/* Pins (shown in wire mode) */}
      {showPins &&
        pins.map((pin) => (
          <circle
            key={pin.id}
            cx={pin.offset.x}
            cy={pin.offset.y}
            r={4}
            className="fill-primary/30 stroke-primary stroke-1 hover:fill-primary/60"
          />
        ))}
    </g>
  );
}

// --- ATmega328P DIP-package rendering ---

const MCU_LEFT_PINS = ["D0", "D1", "D2", "D3", "D4", "D5", "D6", "D7"];
const MCU_RIGHT_PINS = ["D8", "D9", "D10", "D11", "D12", "D13", "A0", "A1", "A2", "A3", "A4", "A5"];
const MCU_BOTTOM_PINS = ["VCC", "GND", "AREF"];
const MCU_PWM_PINS = new Set(["D3", "D5", "D6", "D9", "D10", "D11"]);
const MCU_WIDTH = 160;
const MCU_PIN_START_Y = 50;
const MCU_PIN_SPACING = 18;
const MCU_HEIGHT = MCU_PIN_START_Y + Math.max(MCU_LEFT_PINS.length, MCU_RIGHT_PINS.length) * MCU_PIN_SPACING + 14;

function MCUElement({
  component,
  isSelected,
  showPins,
  onMouseDown,
}: {
  component: Component;
  isSelected: boolean;
  showPins: boolean;
  onMouseDown: (e: React.MouseEvent) => void;
}) {
  const pins = getPins("atmega328p");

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
      <rect x={0} y={0} width={MCU_WIDTH} height={36} rx={6} fill="#334155" />
      <rect x={0} y={30} width={MCU_WIDTH} height={6} fill="#334155" />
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
      {MCU_LEFT_PINS.map((name, i) => {
        const py = MCU_PIN_START_Y + i * MCU_PIN_SPACING;
        return (
          <g key={name} transform={`translate(0, ${py})`}>
            <line x1={-10} y1={0} x2={0} y2={0} stroke="#64748b" strokeWidth={1} />
            <circle cx={-10} cy={0} r={3.5} fill="#e2e8f0" stroke="#475569" strokeWidth={0.5} />
            <text x={8} y={3.5} fill="#cbd5e1" fontSize={9} className="select-none pointer-events-none">
              {name}
              {MCU_PWM_PINS.has(name) && <tspan fill="#a78bfa" fontSize={7}> ~</tspan>}
            </text>
          </g>
        );
      })}

      {/* Right pins (D8-D13, A0-A5) */}
      {MCU_RIGHT_PINS.map((name, i) => {
        const py = MCU_PIN_START_Y + i * MCU_PIN_SPACING;
        return (
          <g key={name} transform={`translate(${MCU_WIDTH}, ${py})`}>
            <line x1={0} y1={0} x2={10} y2={0} stroke="#64748b" strokeWidth={1} />
            <circle cx={10} cy={0} r={3.5} fill="#e2e8f0" stroke="#475569" strokeWidth={0.5} />
            <text x={-8} y={3.5} fill="#cbd5e1" fontSize={9} textAnchor="end" className="select-none pointer-events-none">
              {MCU_PWM_PINS.has(name) && <tspan fill="#a78bfa" fontSize={7}>~ </tspan>}
              {name}
            </text>
          </g>
        );
      })}

      {/* Bottom pins (VCC, GND, AREF) */}
      {MCU_BOTTOM_PINS.map((name, i) => {
        const px = 30 + i * 50;
        const pinFill = name === "VCC" ? "#ef4444" : name === "GND" ? "#1e1e1e" : "#e2e8f0";
        const pinStroke = name === "GND" ? "#e2e8f0" : "#475569";
        return (
          <g key={name} transform={`translate(${px}, ${MCU_HEIGHT})`}>
            <line x1={0} y1={0} x2={0} y2={10} stroke="#64748b" strokeWidth={1} />
            <circle cx={0} cy={10} r={3.5} fill={pinFill} stroke={pinStroke} strokeWidth={0.5} />
            <text x={0} y={22} fill="#94a3b8" fontSize={8} textAnchor="middle" className="select-none pointer-events-none">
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

      {/* Pin highlights in wire mode */}
      {showPins &&
        pins.map((pin) => (
          <circle
            key={pin.id}
            cx={pin.offset.x}
            cy={pin.offset.y}
            r={5}
            className="fill-primary/30 stroke-primary stroke-1 hover:fill-primary/60"
          />
        ))}
    </g>
  );
}

const COMPONENT_CATEGORY: Record<string, string> = {
  voltage_source: "sources",
  ac_source: "sources",
  current_source: "sources",
  battery: "sources",
  resistor: "passive",
  capacitor: "passive",
  inductor: "passive",
  potentiometer: "passive",
  diode: "semiconductors",
  led: "semiconductors",
  zener: "semiconductors",
  schottky: "semiconductors",
  npn: "semiconductors",
  pnp: "semiconductors",
  mosfet_n: "semiconductors",
  mosfet_p: "semiconductors",
  opamp: "semiconductors",
  ground: "connections",
  switch: "connections",
  push_button: "connections",
  atmega328p: "microcontrollers",
};

const CATEGORY_STROKE: Record<string, string> = {
  sources: "stroke-red-400",
  passive: "stroke-purple-400",
  semiconductors: "stroke-blue-400",
  connections: "stroke-gray-400",
  microcontrollers: "stroke-green-400",
};

const CATEGORY_FILL: Record<string, string> = {
  sources: "fill-red-400",
  passive: "fill-purple-400",
  semiconductors: "fill-blue-400",
  connections: "fill-gray-400",
  microcontrollers: "fill-green-400",
};

function ComponentSymbol({ type, isSelected }: { type: string; isSelected: boolean }) {
  const category = COMPONENT_CATEGORY[type] || "connections";
  const strokeClass = isSelected ? "stroke-primary" : (CATEGORY_STROKE[category] || "stroke-foreground");
  const fillClass = isSelected ? "fill-primary/10" : "fill-none";
  const textFill = isSelected ? "fill-primary" : (CATEGORY_FILL[category] || "fill-foreground");
  const sw = isSelected ? 2 : 1.5;

  switch (type) {
    case "resistor":
    case "potentiometer":
      return (
        <g>
          <path
            d="M-30,0 L-20,0 L-17,-8 L-11,8 L-5,-8 L1,8 L7,-8 L13,8 L17,-8 L20,0 L30,0"
            className={strokeClass}
            fill="none"
            strokeWidth={sw}
            strokeLinejoin="round"
          />
          {type === "potentiometer" && (
            <g>
              <line x1={0} y1={15} x2={0} y2={4} className={strokeClass} strokeWidth={sw} />
              <polygon points="0,4 -3,8 3,8" className={textFill} />
            </g>
          )}
        </g>
      );
    case "capacitor":
      return (
        <g>
          <line x1={-30} y1={0} x2={-3} y2={0} className={strokeClass} strokeWidth={sw} />
          <line x1={-3} y1={-12} x2={-3} y2={12} className={strokeClass} strokeWidth={sw + 0.5} strokeLinecap="round" />
          <line x1={3} y1={-12} x2={3} y2={12} className={strokeClass} strokeWidth={sw + 0.5} strokeLinecap="round" />
          <line x1={3} y1={0} x2={30} y2={0} className={strokeClass} strokeWidth={sw} />
        </g>
      );
    case "inductor":
      return (
        <g>
          <path
            d="M-30,0 L-20,0 A5,5 0 0,1 -10,0 A5,5 0 0,1 0,0 A5,5 0 0,1 10,0 A5,5 0 0,1 20,0 L30,0"
            className={strokeClass}
            fill="none"
            strokeWidth={sw}
          />
        </g>
      );
    case "voltage_source":
    case "battery":
      return (
        <g>
          <circle cx={0} cy={0} r={18} className={`${strokeClass} ${fillClass}`} strokeWidth={sw} />
          <line x1={0} y1={-25} x2={0} y2={-18} className={strokeClass} strokeWidth={sw} />
          <line x1={0} y1={18} x2={0} y2={25} className={strokeClass} strokeWidth={sw} />
          <line x1={-5} y1={-6} x2={5} y2={-6} className={strokeClass} strokeWidth={sw} strokeLinecap="round" />
          <line x1={0} y1={-11} x2={0} y2={-1} className={strokeClass} strokeWidth={sw} strokeLinecap="round" />
          <line x1={-5} y1={8} x2={5} y2={8} className={strokeClass} strokeWidth={sw} strokeLinecap="round" />
        </g>
      );
    case "ac_source":
      return (
        <g>
          <circle cx={0} cy={0} r={18} className={`${strokeClass} ${fillClass}`} strokeWidth={sw} />
          <line x1={0} y1={-25} x2={0} y2={-18} className={strokeClass} strokeWidth={sw} />
          <line x1={0} y1={18} x2={0} y2={25} className={strokeClass} strokeWidth={sw} />
          <path d="M-8,0 C-5,-8 -2,-8 0,0 C2,8 5,8 8,0" className={strokeClass} fill="none" strokeWidth={sw} strokeLinecap="round" />
        </g>
      );
    case "current_source":
      return (
        <g>
          <circle cx={0} cy={0} r={18} className={`${strokeClass} ${fillClass}`} strokeWidth={sw} />
          <line x1={0} y1={-25} x2={0} y2={-18} className={strokeClass} strokeWidth={sw} />
          <line x1={0} y1={18} x2={0} y2={25} className={strokeClass} strokeWidth={sw} />
          <line x1={0} y1={10} x2={0} y2={-10} className={strokeClass} strokeWidth={sw} />
          <polygon points="0,-10 -3.5,-4 3.5,-4" className={textFill} stroke="none" />
        </g>
      );
    case "diode":
      return (
        <g>
          <line x1={-30} y1={0} x2={-7} y2={0} className={strokeClass} strokeWidth={sw} />
          <polygon points="-7,-10 -7,10 9,0" className={`${strokeClass} ${fillClass}`} strokeWidth={sw} strokeLinejoin="round" />
          <line x1={9} y1={-10} x2={9} y2={10} className={strokeClass} strokeWidth={sw + 0.3} strokeLinecap="round" />
          <line x1={9} y1={0} x2={30} y2={0} className={strokeClass} strokeWidth={sw} />
        </g>
      );
    case "led":
      return (
        <g>
          <line x1={-30} y1={0} x2={-7} y2={0} className={strokeClass} strokeWidth={sw} />
          <polygon points="-7,-10 -7,10 9,0" className={`${strokeClass} ${fillClass}`} strokeWidth={sw} strokeLinejoin="round" />
          <line x1={9} y1={-10} x2={9} y2={10} className={strokeClass} strokeWidth={sw + 0.3} strokeLinecap="round" />
          <line x1={9} y1={0} x2={30} y2={0} className={strokeClass} strokeWidth={sw} />
          {/* Emission arrows */}
          <line x1={4} y1={-14} x2={10} y2={-20} className={strokeClass} strokeWidth={1.2} strokeLinecap="round" />
          <polygon points="10,-20 6,-17 8.5,-15" className={textFill} stroke="none" />
          <line x1={9} y1={-14} x2={15} y2={-20} className={strokeClass} strokeWidth={1.2} strokeLinecap="round" />
          <polygon points="15,-20 11,-17 13.5,-15" className={textFill} stroke="none" />
        </g>
      );
    case "zener":
      return (
        <g>
          <line x1={-30} y1={0} x2={-7} y2={0} className={strokeClass} strokeWidth={sw} />
          <polygon points="-7,-10 -7,10 9,0" className={`${strokeClass} ${fillClass}`} strokeWidth={sw} strokeLinejoin="round" />
          <path d="M5,-10 L9,-10 L9,10 L13,10" className={strokeClass} fill="none" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" />
          <line x1={9} y1={0} x2={30} y2={0} className={strokeClass} strokeWidth={sw} />
        </g>
      );
    case "schottky":
      return (
        <g>
          <line x1={-30} y1={0} x2={-7} y2={0} className={strokeClass} strokeWidth={sw} />
          <polygon points="-7,-10 -7,10 9,0" className={`${strokeClass} ${fillClass}`} strokeWidth={sw} strokeLinejoin="round" />
          <path d="M5.5,-10 L5.5,-7 M5.5,-10 L9,-10 L9,10 L12.5,10 M12.5,10 L12.5,7" className={strokeClass} fill="none" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" />
          <line x1={9} y1={0} x2={30} y2={0} className={strokeClass} strokeWidth={sw} />
        </g>
      );
    case "npn":
      return (
        <g>
          {/* Base lead */}
          <line x1={-30} y1={0} x2={0} y2={0} className={strokeClass} strokeWidth={sw} />
          {/* Base bar */}
          <line x1={0} y1={-12} x2={0} y2={12} className={strokeClass} strokeWidth={sw + 1} strokeLinecap="round" />
          {/* Collector */}
          <line x1={0} y1={-7} x2={15} y2={-25} className={strokeClass} strokeWidth={sw} />
          {/* Emitter */}
          <line x1={0} y1={7} x2={15} y2={25} className={strokeClass} strokeWidth={sw} />
          {/* Arrow on emitter pointing away from base */}
          <polygon points="15,25 9,20 12,16" className={textFill} stroke="none" />
        </g>
      );
    case "pnp":
      return (
        <g>
          {/* Base lead */}
          <line x1={-30} y1={0} x2={0} y2={0} className={strokeClass} strokeWidth={sw} />
          {/* Base bar */}
          <line x1={0} y1={-12} x2={0} y2={12} className={strokeClass} strokeWidth={sw + 1} strokeLinecap="round" />
          {/* Emitter */}
          <line x1={0} y1={-7} x2={15} y2={-25} className={strokeClass} strokeWidth={sw} />
          {/* Collector */}
          <line x1={0} y1={7} x2={15} y2={25} className={strokeClass} strokeWidth={sw} />
          {/* Arrow on emitter pointing toward base */}
          <polygon points="0,-7 6,-12 3,-5" className={textFill} stroke="none" />
        </g>
      );
    case "mosfet_n":
      return (
        <g>
          {/* Gate lead */}
          <line x1={-30} y1={0} x2={-10} y2={0} className={strokeClass} strokeWidth={sw} />
          {/* Gate plate */}
          <line x1={-10} y1={-16} x2={-10} y2={16} className={strokeClass} strokeWidth={sw + 0.5} strokeLinecap="round" />
          {/* Channel segments */}
          <line x1={-6} y1={-16} x2={-6} y2={-7} className={strokeClass} strokeWidth={sw + 0.5} strokeLinecap="round" />
          <line x1={-6} y1={-3} x2={-6} y2={3} className={strokeClass} strokeWidth={sw + 0.5} strokeLinecap="round" />
          <line x1={-6} y1={7} x2={-6} y2={16} className={strokeClass} strokeWidth={sw + 0.5} strokeLinecap="round" />
          {/* Drain */}
          <line x1={-6} y1={-12} x2={15} y2={-12} className={strokeClass} strokeWidth={sw} />
          <line x1={15} y1={-12} x2={15} y2={-25} className={strokeClass} strokeWidth={sw} />
          {/* Source */}
          <line x1={-6} y1={12} x2={15} y2={12} className={strokeClass} strokeWidth={sw} />
          <line x1={15} y1={12} x2={15} y2={25} className={strokeClass} strokeWidth={sw} />
          {/* Body connection */}
          <line x1={-6} y1={0} x2={15} y2={0} className={strokeClass} strokeWidth={sw} />
          <line x1={15} y1={-12} x2={15} y2={12} className={strokeClass} strokeWidth={sw} />
          {/* Arrow pointing into channel (N-type) */}
          <polygon points="-6,0 -1,-2.5 -1,2.5" className={textFill} stroke="none" />
        </g>
      );
    case "mosfet_p":
      return (
        <g>
          {/* Gate lead */}
          <line x1={-30} y1={0} x2={-10} y2={0} className={strokeClass} strokeWidth={sw} />
          {/* Gate plate */}
          <line x1={-10} y1={-16} x2={-10} y2={16} className={strokeClass} strokeWidth={sw + 0.5} strokeLinecap="round" />
          {/* Channel segments */}
          <line x1={-6} y1={-16} x2={-6} y2={-7} className={strokeClass} strokeWidth={sw + 0.5} strokeLinecap="round" />
          <line x1={-6} y1={-3} x2={-6} y2={3} className={strokeClass} strokeWidth={sw + 0.5} strokeLinecap="round" />
          <line x1={-6} y1={7} x2={-6} y2={16} className={strokeClass} strokeWidth={sw + 0.5} strokeLinecap="round" />
          {/* Drain */}
          <line x1={-6} y1={-12} x2={15} y2={-12} className={strokeClass} strokeWidth={sw} />
          <line x1={15} y1={-12} x2={15} y2={-25} className={strokeClass} strokeWidth={sw} />
          {/* Source */}
          <line x1={-6} y1={12} x2={15} y2={12} className={strokeClass} strokeWidth={sw} />
          <line x1={15} y1={12} x2={15} y2={25} className={strokeClass} strokeWidth={sw} />
          {/* Body connection */}
          <line x1={-6} y1={0} x2={15} y2={0} className={strokeClass} strokeWidth={sw} />
          <line x1={15} y1={-12} x2={15} y2={12} className={strokeClass} strokeWidth={sw} />
          {/* Arrow pointing out of channel (P-type) */}
          <polygon points="-1,0 -6,-2.5 -6,2.5" className={textFill} stroke="none" />
        </g>
      );
    case "opamp":
      return (
        <g>
          <polygon points="-25,-25 -25,25 25,0" className={`${strokeClass} ${fillClass}`} strokeWidth={sw} strokeLinejoin="round" />
          <line x1={-30} y1={-15} x2={-25} y2={-15} className={strokeClass} strokeWidth={sw} />
          <line x1={-30} y1={15} x2={-25} y2={15} className={strokeClass} strokeWidth={sw} />
          <line x1={25} y1={0} x2={30} y2={0} className={strokeClass} strokeWidth={sw} />
          {/* + input marker */}
          <line x1={-21} y1={-15} x2={-15} y2={-15} className={strokeClass} strokeWidth={sw} strokeLinecap="round" />
          <line x1={-18} y1={-18} x2={-18} y2={-12} className={strokeClass} strokeWidth={sw} strokeLinecap="round" />
          {/* - input marker */}
          <line x1={-21} y1={15} x2={-15} y2={15} className={strokeClass} strokeWidth={sw} strokeLinecap="round" />
        </g>
      );
    case "switch":
      return (
        <g>
          <line x1={-30} y1={0} x2={-10} y2={0} className={strokeClass} strokeWidth={sw} />
          <line x1={10} y1={0} x2={30} y2={0} className={strokeClass} strokeWidth={sw} />
          <circle cx={-10} cy={0} r={3} className={`${strokeClass} fill-none`} strokeWidth={sw} />
          <circle cx={10} cy={0} r={3} className={`${strokeClass} fill-none`} strokeWidth={sw} />
          <line x1={-7} y1={0} x2={7} y2={0} className={strokeClass} strokeWidth={sw} />
        </g>
      );
    case "push_button":
      return (
        <g>
          <line x1={-30} y1={0} x2={-10} y2={0} className={strokeClass} strokeWidth={sw} />
          <line x1={10} y1={0} x2={30} y2={0} className={strokeClass} strokeWidth={sw} />
          <circle cx={-10} cy={0} r={3} className={`${strokeClass} fill-none`} strokeWidth={sw} />
          <circle cx={10} cy={0} r={3} className={`${strokeClass} fill-none`} strokeWidth={sw} />
          <line x1={-7} y1={-1} x2={9} y2={-8} className={strokeClass} strokeWidth={sw} />
        </g>
      );
    case "ground":
      return (
        <g>
          <line x1={0} y1={-20} x2={0} y2={0} className={strokeClass} strokeWidth={sw} />
          <line x1={-14} y1={0} x2={14} y2={0} className={strokeClass} strokeWidth={sw + 0.3} strokeLinecap="round" />
          <line x1={-9} y1={5} x2={9} y2={5} className={strokeClass} strokeWidth={sw + 0.3} strokeLinecap="round" />
          <line x1={-4} y1={10} x2={4} y2={10} className={strokeClass} strokeWidth={sw + 0.3} strokeLinecap="round" />
        </g>
      );
    default:
      return (
        <g>
          <rect
            x={-25}
            y={-18}
            width={50}
            height={36}
            rx={3}
            className={`${strokeClass} ${fillClass}`}
            strokeWidth={sw}
          />
          <text
            textAnchor="middle"
            dominantBaseline="central"
            className={`${textFill} text-[10px] font-mono select-none pointer-events-none`}
          >
            {type.slice(0, 3).toUpperCase()}
          </text>
        </g>
      );
  }
}
