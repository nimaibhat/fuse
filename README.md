# Fuse

Fuse is a web-based circuit design tool with an AI assistant that can build, modify, and simulate circuits on your behalf. You describe what you want in natural language, and the agent places components, wires them together, runs SPICE simulations, and iterates on the design.

## How it works

The frontend is a Next.js app with a canvas-based schematic editor, a component library panel, and a chat panel. The backend is a FastAPI server that hosts the AI agent and runs ngspice simulations.

When you type a message in the chat panel, it's sent to the backend where a Claude-powered agent decides what to do. The agent has access to tools like `add_component`, `connect`, `run_simulation`, and `measure`. It calls these tools one by one, and each tool call is streamed back to the frontend as a server-sent event. The frontend applies each update to the schematic in real time, so you see components and wires appear on the canvas as the agent builds your circuit.

The simulation pipeline works by converting the schematic into a SPICE netlist (with model definitions for transistors, diodes, etc.), writing it to a temp file, running ngspice in batch mode, and parsing the binary .raw output into time-series data. The waveform panel then displays the results as interactive line charts.

For microcontroller circuits, there's a firmware co-simulation mode. You write Arduino C code in the built-in editor, which gets compiled with avr-gcc and emulated. The emulator records GPIO pin transitions and converts them to piecewise-linear voltage sources that feed into the ngspice simulation, so you can see how your firmware drives the analog circuit.

Projects are persisted in Supabase (Postgres + Auth). The schematic state auto-saves as you work.

## Stack

**Frontend:** Next.js, React, TypeScript, Tailwind CSS, Zustand (state), react-resizable-panels, Supabase client

**Backend:** Python, FastAPI, Anthropic SDK (Claude), ngspice, NumPy, C (simavr bridge for MCU emulation), avr-gcc (firmware compilation)

**Infrastructure:** Supabase (auth + database)

## Setup

### Prerequisites

- Node.js 18+
- Python 3.10+
- ngspice installed (`brew install ngspice` on macOS, `apt install ngspice` on Linux)
- avr-gcc toolchain (optional, for firmware co-simulation: `brew install avr-gcc` on macOS, `apt install gcc-avr avr-libc` on Linux)
- A Supabase project (for auth and project storage)
- An Anthropic API key

### Environment variables

Create `.env.local` in the project root:

```
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
```

Create `.env` in the `backend/` directory:

```
ANTHROPIC_API_KEY=sk-ant-...
NGSPICE_PATH=/usr/bin/ngspice
FRONTEND_URL=http://localhost:3000
```

### Frontend

```bash
npm install
npm run dev
```

Runs on `http://localhost:3000`.

### Backend

```bash
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Runs on `http://localhost:8000`.

## Supported components

All components in the library can be simulated:

| Category | Components |
|----------|-----------|
| Sources | DC source, AC source (SIN), current source, battery |
| Passive | Resistor, capacitor, inductor, potentiometer |
| Semiconductors | Diode, LED, Zener, Schottky, NPN, PNP, N-MOSFET, P-MOSFET, op-amp (ideal VCVS) |
| Microcontrollers | ATmega328P (Arduino Uno pinout, firmware co-simulation) |
| Connections | Ground, switch (closed, modeled as 1m ohm), switch (open, modeled as 1G ohm) |

The netlist generator automatically includes SPICE model definitions (with realistic parameters) for any semiconductor used in the circuit.

## Export

You can export your work in several formats from the Export menu or the command palette (Cmd+K):

- **PNG** — screenshot of the canvas
- **JSON** — full schematic data (components, wires, metadata)
- **SPICE Netlist** — `.cir` file for use with external simulators
- **Bill of Materials** — CSV with components grouped by type and value, with quantities and reference designators
