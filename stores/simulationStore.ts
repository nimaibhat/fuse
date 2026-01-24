import { create } from "zustand";
import type { SimulationResults, SimulateResponse } from "@/types";
import { simulate } from "@/lib/api";
import { useSchematicStore } from "./schematicStore";

type SimStatus = "idle" | "running" | "completed" | "error";

interface SimulationState {
  status: SimStatus;
  results: SimulationResults | null;
  netlist: string | null;
  measurements: Record<string, number> | null;
  error: string | null;

  runSimulation: (analysis?: string, params?: Record<string, unknown>) => Promise<void>;
  setResults: (response: SimulateResponse) => void;
  reset: () => void;
}

export const useSimulationStore = create<SimulationState>((set) => ({
  status: "idle",
  results: null,
  netlist: null,
  measurements: null,
  error: null,

  runSimulation: async (analysis = "transient", params = {}) => {
    set({ status: "running", error: null });

    const schematic = useSchematicStore.getState().toJSON();

    try {
      const response = await simulate({ schematic, analysis, params });

      if (response.status === "completed") {
        set({
          status: "completed",
          results: response.results || null,
          netlist: response.netlist || null,
          measurements: response.measurements || null,
          error: null,
        });
      } else {
        set({
          status: "error",
          error: response.error || "Simulation failed",
          netlist: response.netlist || null,
        });
      }
    } catch (e) {
      set({
        status: "error",
        error: e instanceof Error ? e.message : "Simulation request failed",
      });
    }
  },

  setResults: (response) => {
    if (response.status === "completed") {
      set({
        status: "completed",
        results: response.results || null,
        netlist: response.netlist || null,
        measurements: response.measurements || null,
        error: null,
      });
    } else {
      set({
        status: "error",
        error: response.error || "Simulation failed",
        netlist: response.netlist || null,
      });
    }
  },

  reset: () =>
    set({
      status: "idle",
      results: null,
      netlist: null,
      measurements: null,
      error: null,
    }),
}));
