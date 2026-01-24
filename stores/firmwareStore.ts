import { create } from "zustand";
import type { SchematicData, CoSimResults } from "@/types";
import { compileArduino, simulateFirmware } from "@/lib/api";
import { useSimulationStore } from "./simulationStore";

type CompileStatus = "idle" | "compiling" | "success" | "error";
type SimStatus = "idle" | "running" | "completed" | "error";

interface FirmwareState {
  code: string;
  compileStatus: CompileStatus;
  compileErrors: string[];
  compileWarnings: string[];
  elfPath: string | null;
  simStatus: SimStatus;
  simProgress: number;
  simError: string | null;
  pinTraces: Record<string, number[]>;
  analogTraces: Record<string, number[]>;
  measurements: Record<string, number>;

  setCode: (code: string) => void;
  compile: () => Promise<boolean>;
  simulate: (schematic: SchematicData, durationMs?: number) => Promise<void>;
  reset: () => void;
}

const DEFAULT_CODE = `void setup() {
  pinMode(13, OUTPUT);
}

void loop() {
  digitalWrite(13, HIGH);
  delay(500);
  digitalWrite(13, LOW);
  delay(500);
}`;

export const useFirmwareStore = create<FirmwareState>((set, get) => ({
  code: DEFAULT_CODE,
  compileStatus: "idle",
  compileErrors: [],
  compileWarnings: [],
  elfPath: null,
  simStatus: "idle",
  simProgress: 0,
  simError: null,
  pinTraces: {},
  analogTraces: {},
  measurements: {},

  setCode: (code) => set({ code, compileStatus: "idle" }),

  compile: async () => {
    set({ compileStatus: "compiling", compileErrors: [], compileWarnings: [] });

    try {
      const result = await compileArduino(get().code, "atmega328p");

      if (result.status === "success") {
        set({
          compileStatus: "success",
          elfPath: result.elf_path || null,
          compileWarnings: result.warnings || [],
        });
        return true;
      } else {
        set({
          compileStatus: "error",
          compileErrors: result.errors || ["Unknown compilation error"],
          compileWarnings: result.warnings || [],
        });
        return false;
      }
    } catch (e) {
      set({
        compileStatus: "error",
        compileErrors: [e instanceof Error ? e.message : String(e)],
      });
      return false;
    }
  },

  simulate: async (schematic, durationMs = 1000) => {
    const { code } = get();

    set({
      simStatus: "running",
      simProgress: 0,
      simError: null,
      pinTraces: {},
      analogTraces: {},
      measurements: {},
    });

    try {
      const response = await simulateFirmware({
        code,
        schematic,
        mcu_type: "atmega328p",
        duration_ms: durationMs,
        timestep_us: 1,
      });

      if (response.status === "completed" && response.results) {
        const results: CoSimResults = response.results;

        set({
          simStatus: "completed",
          simProgress: 100,
          compileStatus: response.compile_output.status === "success" ? "success" : "error",
          compileErrors: response.compile_output.errors || [],
          compileWarnings: response.compile_output.warnings || [],
          elfPath: response.compile_output.elf_path || null,
          pinTraces: results.pin_states,
          analogTraces: results.analog_signals,
          measurements: results.measurements,
        });

        // Push merged results into the simulation store for waveform display
        useSimulationStore.getState().setResults({
          status: "completed",
          netlist: response.netlist,
          results: {
            time: results.time,
            signals: { ...results.pin_states, ...results.analog_signals },
            measurements: results.measurements,
          },
          measurements: results.measurements,
        });
      } else {
        set({
          simStatus: "error",
          simError: response.error || "Simulation failed",
          compileStatus: response.compile_output.status === "success" ? "success" : "error",
          compileErrors: response.compile_output.errors || [],
          compileWarnings: response.compile_output.warnings || [],
        });
      }
    } catch (e) {
      set({
        simStatus: "error",
        simError: e instanceof Error ? e.message : String(e),
      });
    }
  },

  reset: () =>
    set({
      compileStatus: "idle",
      compileErrors: [],
      compileWarnings: [],
      elfPath: null,
      simStatus: "idle",
      simProgress: 0,
      simError: null,
      pinTraces: {},
      analogTraces: {},
      measurements: {},
    }),
}));
