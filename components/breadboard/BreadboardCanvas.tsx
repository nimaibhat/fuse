"use client";

import type { BreadboardLayout, BreadboardComponent, BreadboardWire, BreadboardHole } from "@/types";

interface BreadboardCanvasProps {
  layout: BreadboardLayout;
  zoom?: number;
}

const HOLE_SPACING = 12;
const HOLE_RADIUS = 2.5;
const BOARD_PADDING = 40;
const ROW_LABELS = ["a", "b", "c", "d", "e", "f", "g", "h", "i", "j"];
const NUM_COLS = 63;
const GAP_HEIGHT = 24;
const RAIL_GAP = 16;

function holeToPixel(hole: BreadboardHole): { x: number; y: number } {
  const x = BOARD_PADDING + (hole.col - 1) * HOLE_SPACING;
  let y = BOARD_PADDING;

  if (hole.row === "top+") {
    y = BOARD_PADDING;
  } else if (hole.row === "top-") {
    y = BOARD_PADDING + HOLE_SPACING;
  } else if (hole.row === "bot+") {
    y = BOARD_PADDING + HOLE_SPACING * 2 + RAIL_GAP + HOLE_SPACING * 5 + GAP_HEIGHT + HOLE_SPACING * 5 + RAIL_GAP;
  } else if (hole.row === "bot-") {
    y = BOARD_PADDING + HOLE_SPACING * 2 + RAIL_GAP + HOLE_SPACING * 5 + GAP_HEIGHT + HOLE_SPACING * 5 + RAIL_GAP + HOLE_SPACING;
  } else {
    const rowIndex = ROW_LABELS.indexOf(hole.row);
    if (rowIndex >= 0 && rowIndex < 5) {
      y = BOARD_PADDING + HOLE_SPACING * 2 + RAIL_GAP + rowIndex * HOLE_SPACING;
    } else if (rowIndex >= 5) {
      y = BOARD_PADDING + HOLE_SPACING * 2 + RAIL_GAP + 5 * HOLE_SPACING + GAP_HEIGHT + (rowIndex - 5) * HOLE_SPACING;
    }
  }

  return { x, y };
}

function BreadboardHoles() {
  const holes: JSX.Element[] = [];

  for (let col = 1; col <= NUM_COLS; col++) {
    const x = BOARD_PADDING + (col - 1) * HOLE_SPACING;

    holes.push(<circle key={`top+${col}`} cx={x} cy={BOARD_PADDING} r={HOLE_RADIUS} fill="#1a1a1a" />);
    holes.push(<circle key={`top-${col}`} cx={x} cy={BOARD_PADDING + HOLE_SPACING} r={HOLE_RADIUS} fill="#1a1a1a" />);

    for (let row = 0; row < 5; row++) {
      const y = BOARD_PADDING + HOLE_SPACING * 2 + RAIL_GAP + row * HOLE_SPACING;
      holes.push(<circle key={`${ROW_LABELS[row]}${col}`} cx={x} cy={y} r={HOLE_RADIUS} fill="#1a1a1a" />);
    }

    for (let row = 5; row < 10; row++) {
      const y = BOARD_PADDING + HOLE_SPACING * 2 + RAIL_GAP + 5 * HOLE_SPACING + GAP_HEIGHT + (row - 5) * HOLE_SPACING;
      holes.push(<circle key={`${ROW_LABELS[row]}${col}`} cx={x} cy={y} r={HOLE_RADIUS} fill="#1a1a1a" />);
    }

    const botRailY = BOARD_PADDING + HOLE_SPACING * 2 + RAIL_GAP + HOLE_SPACING * 5 + GAP_HEIGHT + HOLE_SPACING * 5 + RAIL_GAP;
    holes.push(<circle key={`bot+${col}`} cx={x} cy={botRailY} r={HOLE_RADIUS} fill="#1a1a1a" />);
    holes.push(<circle key={`bot-${col}`} cx={x} cy={botRailY + HOLE_SPACING} r={HOLE_RADIUS} fill="#1a1a1a" />);
  }

  return <>{holes}</>;
}

function WireComponent({ wire }: { wire: BreadboardWire }) {
  const start = holeToPixel(wire.start);
  const end = holeToPixel(wire.end);

  return (
    <g>
      <line
        x1={start.x}
        y1={start.y}
        x2={end.x}
        y2={end.y}
        stroke={wire.color}
        strokeWidth={2.5}
        strokeLinecap="round"
        opacity={0.9}
      />
      <circle cx={start.x} cy={start.y} r={3} fill={wire.color} />
      <circle cx={end.x} cy={end.y} r={3} fill={wire.color} />
    </g>
  );
}

function ComponentRender({ component }: { component: BreadboardComponent }) {
  if (component.pins.length < 2) return null;

  const pin1 = holeToPixel(component.pins[0]);
  const pin2 = holeToPixel(component.pins[1]);

  if (component.type === "resistor") {
    const midX = (pin1.x + pin2.x) / 2;
    return (
      <g>
        <line x1={pin1.x} y1={pin1.y} x2={pin1.x + 10} y2={pin1.y} stroke="#aaa" strokeWidth={1.5} />
        <rect x={pin1.x + 10} y={pin1.y - 5} width={pin2.x - pin1.x - 20} height={10} fill="#8B6914" stroke="#5a4510" rx={2} />
        <line x1={pin2.x - 10} y1={pin2.y} x2={pin2.x} y2={pin2.y} stroke="#aaa" strokeWidth={1.5} />
        <text x={midX} y={pin1.y - 10} fontSize={9} fill="#fff" textAnchor="middle" fontFamily="monospace">{component.label}</text>
        <text x={midX} y={pin1.y + 20} fontSize={8} fill="#888" textAnchor="middle">{component.value}</text>
      </g>
    );
  }

  if (component.type === "led") {
    const ledColor = component.color || "red";
    const midY = (pin1.y + pin2.y) / 2;
    return (
      <g>
        {/* Glow */}
        <ellipse cx={pin1.x} cy={midY} rx={7} ry={10} fill={ledColor} opacity={0.2} />
        {/* LED body */}
        <ellipse cx={pin1.x} cy={midY} rx={5} ry={7} fill={ledColor} opacity={0.8} />
        {/* Flat edge (cathode indicator) */}
        <line x1={pin1.x - 5} y1={midY + 5} x2={pin1.x + 5} y2={midY + 5} stroke={ledColor} strokeWidth={1.5} opacity={0.9} />
        {/* Leads */}
        <line x1={pin1.x} y1={pin1.y} x2={pin1.x} y2={midY - 7} stroke="#aaa" strokeWidth={1.5} />
        <line x1={pin2.x} y1={pin2.y} x2={pin2.x} y2={midY + 7} stroke="#aaa" strokeWidth={1.5} />
        {/* Label */}
        <text x={pin1.x + 12} y={midY + 3} fontSize={9} fill="#fff" fontFamily="monospace">{component.label}</text>
      </g>
    );
  }

  if (component.type === "capacitor") {
    const midX = (pin1.x + pin2.x) / 2;
    return (
      <g>
        <line x1={pin1.x} y1={pin1.y} x2={midX - 3} y2={pin1.y} stroke="#aaa" strokeWidth={1.5} />
        <line x1={midX - 3} y1={pin1.y - 8} x2={midX - 3} y2={pin1.y + 8} stroke="#aaa" strokeWidth={2} />
        <path d={`M ${midX + 3} ${pin1.y - 8} Q ${midX + 6} ${pin1.y} ${midX + 3} ${pin1.y + 8}`} stroke="#aaa" strokeWidth={2} fill="none" />
        <line x1={midX + 3} y1={pin2.y} x2={pin2.x} y2={pin2.y} stroke="#aaa" strokeWidth={1.5} />
        <text x={midX} y={pin1.y - 12} fontSize={9} fill="#fff" textAnchor="middle" fontFamily="monospace">{component.label}</text>
        <text x={midX} y={pin1.y + 22} fontSize={8} fill="#888" textAnchor="middle">{component.value}</text>
      </g>
    );
  }

  if (component.type === "mcu" && component.pins.length >= 28) {
    const firstPin = holeToPixel(component.pins[0]);
    const lastTopPin = holeToPixel(component.pins[13]);
    const chipWidth = lastTopPin.x - firstPin.x + 20;
    const chipHeight = GAP_HEIGHT + HOLE_SPACING * 2;

    return (
      <g>
        <rect
          x={firstPin.x - 10}
          y={firstPin.y - 8}
          width={chipWidth}
          height={chipHeight}
          fill="#1a1a1a"
          stroke="#333"
          strokeWidth={1}
          rx={3}
        />
        <circle cx={firstPin.x} cy={firstPin.y + chipHeight / 2 - 4} r={4} fill="none" stroke="#444" strokeWidth={1} />
        <text x={firstPin.x + chipWidth / 2 - 10} y={firstPin.y + chipHeight / 2} fontSize={10} fill="#666" textAnchor="middle" fontFamily="monospace">ATmega328P</text>
        <text x={firstPin.x + chipWidth / 2 - 10} y={firstPin.y + chipHeight / 2 + 12} fontSize={8} fill="#444" textAnchor="middle">{component.label}</text>
      </g>
    );
  }

  if (component.type === "button" && component.pins.length >= 4) {
    const p1 = holeToPixel(component.pins[0]);
    const p3 = holeToPixel(component.pins[2]);
    const centerY = (p1.y + p3.y) / 2;

    return (
      <g>
        <rect x={p1.x - 8} y={p1.y - 8} width={HOLE_SPACING + 16} height={p3.y - p1.y + 16} fill="#222" stroke="#444" rx={3} />
        <circle cx={p1.x + HOLE_SPACING / 2} cy={centerY} r={8} fill="#333" stroke="#555" strokeWidth={1} />
        <circle cx={p1.x + HOLE_SPACING / 2} cy={centerY} r={5} fill="#444" />
        <text x={p1.x + HOLE_SPACING / 2} y={p1.y - 14} fontSize={9} fill="#fff" textAnchor="middle" fontFamily="monospace">{component.label}</text>
      </g>
    );
  }

  return null;
}

function RowLabels() {
  const labels: JSX.Element[] = [];

  for (let i = 0; i < 5; i++) {
    const y = BOARD_PADDING + HOLE_SPACING * 2 + RAIL_GAP + i * HOLE_SPACING;
    labels.push(<text key={`left-${i}`} x={BOARD_PADDING - 20} y={y + 4} fontSize={10} fill="#666" textAnchor="middle">{ROW_LABELS[i]}</text>);
    labels.push(<text key={`right-${i}`} x={BOARD_PADDING + NUM_COLS * HOLE_SPACING + 10} y={y + 4} fontSize={10} fill="#666" textAnchor="middle">{ROW_LABELS[i]}</text>);
  }

  for (let i = 5; i < 10; i++) {
    const y = BOARD_PADDING + HOLE_SPACING * 2 + RAIL_GAP + 5 * HOLE_SPACING + GAP_HEIGHT + (i - 5) * HOLE_SPACING;
    labels.push(<text key={`left-${i}`} x={BOARD_PADDING - 20} y={y + 4} fontSize={10} fill="#666" textAnchor="middle">{ROW_LABELS[i]}</text>);
    labels.push(<text key={`right-${i}`} x={BOARD_PADDING + NUM_COLS * HOLE_SPACING + 10} y={y + 4} fontSize={10} fill="#666" textAnchor="middle">{ROW_LABELS[i]}</text>);
  }

  labels.push(<text key="top+" x={BOARD_PADDING - 25} y={BOARD_PADDING + 4} fontSize={9} fill="#dc2626">+</text>);
  labels.push(<text key="top-" x={BOARD_PADDING - 25} y={BOARD_PADDING + HOLE_SPACING + 4} fontSize={9} fill="#2563eb">&minus;</text>);

  const botY = BOARD_PADDING + HOLE_SPACING * 2 + RAIL_GAP + HOLE_SPACING * 5 + GAP_HEIGHT + HOLE_SPACING * 5 + RAIL_GAP;
  labels.push(<text key="bot+" x={BOARD_PADDING - 25} y={botY + 4} fontSize={9} fill="#dc2626">+</text>);
  labels.push(<text key="bot-" x={BOARD_PADDING - 25} y={botY + HOLE_SPACING + 4} fontSize={9} fill="#2563eb">&minus;</text>);

  return <>{labels}</>;
}

export default function BreadboardCanvas({ layout, zoom = 1 }: BreadboardCanvasProps) {
  const width = BOARD_PADDING * 2 + NUM_COLS * HOLE_SPACING;
  const height = BOARD_PADDING * 2 + HOLE_SPACING * 4 + RAIL_GAP * 2 + HOLE_SPACING * 10 + GAP_HEIGHT;

  return (
    <svg
      width={width * zoom}
      height={height * zoom}
      viewBox={`0 0 ${width} ${height}`}
      className="mx-auto"
    >
      {/* Board body */}
      <rect x={10} y={10} width={width - 20} height={height - 20} fill="#e8e0d5" rx={8} />

      {/* Top power rail highlights */}
      <rect x={BOARD_PADDING - 5} y={BOARD_PADDING - 5} width={NUM_COLS * HOLE_SPACING + 10} height={HOLE_SPACING + 10} fill="rgba(220,38,38,0.15)" rx={2} />
      <rect x={BOARD_PADDING - 5} y={BOARD_PADDING + HOLE_SPACING - 5} width={NUM_COLS * HOLE_SPACING + 10} height={HOLE_SPACING + 10} fill="rgba(37,99,235,0.15)" rx={2} />

      {/* Bottom power rail highlights */}
      {(() => {
        const botY = BOARD_PADDING + HOLE_SPACING * 2 + RAIL_GAP + HOLE_SPACING * 5 + GAP_HEIGHT + HOLE_SPACING * 5 + RAIL_GAP;
        return (
          <>
            <rect x={BOARD_PADDING - 5} y={botY - 5} width={NUM_COLS * HOLE_SPACING + 10} height={HOLE_SPACING + 10} fill="rgba(220,38,38,0.15)" rx={2} />
            <rect x={BOARD_PADDING - 5} y={botY + HOLE_SPACING - 5} width={NUM_COLS * HOLE_SPACING + 10} height={HOLE_SPACING + 10} fill="rgba(37,99,235,0.15)" rx={2} />
          </>
        );
      })()}

      <BreadboardHoles />
      <RowLabels />

      {layout.components.map((comp) => (
        <ComponentRender key={comp.id} component={comp} />
      ))}

      {layout.wires.map((wire) => (
        <WireComponent key={wire.id} wire={wire} />
      ))}
    </svg>
  );
}
