import { create } from "zustand";
import type { Component, Wire, Position, SchematicData } from "@/types";

interface HistoryEntry {
  components: Component[];
  wires: Wire[];
}

interface SchematicState {
  // State
  components: Component[];
  wires: Wire[];
  selectedIds: string[];
  canvasOffset: Position;
  zoomLevel: number;

  // History
  history: HistoryEntry[];
  historyIndex: number;

  // Component actions
  addComponent: (component: Component) => void;
  updateComponent: (id: string, updates: Partial<Component>) => void;
  removeComponent: (id: string) => void;
  moveComponent: (id: string, position: Position) => void;

  // Wire actions
  addWire: (wire: Wire) => void;
  removeWire: (id: string) => void;

  // Selection
  select: (ids: string[]) => void;
  clearSelection: () => void;

  // Canvas
  setCanvasOffset: (offset: Position) => void;
  setZoomLevel: (zoom: number) => void;

  // Bulk actions
  clear: () => void;
  batchUpdatePositions: (updates: Array<{ id: string; position: Position; rotation: number }>) => void;
  applySchematicUpdate: (update: { action: string; data: Record<string, unknown> }) => void;

  // Undo/Redo
  undo: () => void;
  redo: () => void;
  canUndo: () => boolean;
  canRedo: () => boolean;

  // Serialization
  toJSON: () => SchematicData;
  fromJSON: (data: SchematicData) => void;
}

const MAX_HISTORY = 50;

function pushHistory(state: SchematicState): Partial<SchematicState> {
  const entry: HistoryEntry = {
    components: structuredClone(state.components),
    wires: structuredClone(state.wires),
  };
  const newHistory = state.history.slice(0, state.historyIndex + 1);
  newHistory.push(entry);
  if (newHistory.length > MAX_HISTORY) {
    newHistory.shift();
  }
  return { history: newHistory, historyIndex: newHistory.length - 1 };
}

export const useSchematicStore = create<SchematicState>((set, get) => ({
  // Initial state
  components: [],
  wires: [],
  selectedIds: [],
  canvasOffset: { x: 0, y: 0 },
  zoomLevel: 1,
  history: [{ components: [], wires: [] }],
  historyIndex: 0,

  // Component actions
  addComponent: (component) =>
    set((state) => ({
      components: [...state.components, component],
      ...pushHistory(state),
    })),

  updateComponent: (id, updates) =>
    set((state) => ({
      components: state.components.map((c) =>
        c.id === id || c.label === id ? { ...c, ...updates } : c
      ),
      ...pushHistory(state),
    })),

  removeComponent: (id) =>
    set((state) => {
      const comp = state.components.find((c) => c.id === id || c.label === id);
      const identifier = comp?.label || comp?.id || id;
      return {
        components: state.components.filter(
          (c) => c.id !== id && c.label !== id
        ),
        wires: state.wires.filter(
          (w) =>
            w.fromComponent !== identifier &&
            w.toComponent !== identifier &&
            w.fromComponent !== id &&
            w.toComponent !== id
        ),
        selectedIds: state.selectedIds.filter((s) => s !== id),
        ...pushHistory(state),
      };
    }),

  moveComponent: (id, position) =>
    set((state) => ({
      components: state.components.map((c) =>
        c.id === id ? { ...c, position } : c
      ),
      ...pushHistory(state),
    })),

  // Wire actions
  addWire: (wire) =>
    set((state) => ({
      wires: [...state.wires, wire],
      ...pushHistory(state),
    })),

  removeWire: (id) =>
    set((state) => ({
      wires: state.wires.filter((w) => w.id !== id),
      selectedIds: state.selectedIds.filter((s) => s !== id),
      ...pushHistory(state),
    })),

  // Selection
  select: (ids) => set({ selectedIds: ids }),
  clearSelection: () => set({ selectedIds: [] }),

  // Canvas
  setCanvasOffset: (offset) => set({ canvasOffset: offset }),
  setZoomLevel: (zoom) => set({ zoomLevel: zoom }),

  // Bulk actions
  clear: () =>
    set((state) => ({
      components: [],
      wires: [],
      selectedIds: [],
      ...pushHistory(state),
    })),

  batchUpdatePositions: (updates) =>
    set((state) => ({
      components: state.components.map((c) => {
        const upd = updates.find((u) => u.id === c.id || u.id === c.label);
        return upd ? { ...c, position: upd.position, rotation: upd.rotation } : c;
      }),
      ...pushHistory(state),
    })),

  applySchematicUpdate: (update) => {
    const { action, data } = update;
    const state = get();

    if (action === "add_component") {
      const comp: Component = {
        id: (data.id as string) || crypto.randomUUID(),
        type: data.type as string,
        position: data.position as Position,
        rotation: (data.rotation as number) || 0,
        properties: (data.properties as Record<string, string | number>) || {},
        label: (data.label as string) || "",
      };
      state.addComponent(comp);
    } else if (action === "update_component") {
      const id = data.id as string;
      const updates: Partial<Component> = {};
      if (data.properties) updates.properties = data.properties as Record<string, string | number>;
      if (data.label) updates.label = data.label as string;
      if (data.position) updates.position = data.position as Position;
      if (data.rotation !== undefined) updates.rotation = data.rotation as number;
      state.updateComponent(id, updates);
    } else if (action === "remove_component") {
      state.removeComponent(data.id as string);
    } else if (action === "add_wire") {
      const wire: Wire = {
        id: (data.id as string) || crypto.randomUUID(),
        points: (data.points as Position[]) || [],
        fromComponent: (data.fromComponent as string) || "",
        fromPin: (data.fromPin as string) || "",
        toComponent: (data.toComponent as string) || "",
        toPin: (data.toPin as string) || "",
      };
      state.addWire(wire);
    } else if (action === "remove_wire") {
      state.removeWire(data.id as string);
    } else if (action === "batch_update_positions") {
      const updates = (data.updates as Array<{ id: string; position: Position; rotation: number }>) || [];
      state.batchUpdatePositions(updates);
    } else if (action === "clear") {
      state.clear();
    }
  },

  // Undo/Redo
  undo: () =>
    set((state) => {
      if (state.historyIndex <= 0) return state;
      const newIndex = state.historyIndex - 1;
      const entry = state.history[newIndex];
      return {
        components: structuredClone(entry.components),
        wires: structuredClone(entry.wires),
        historyIndex: newIndex,
        selectedIds: [],
      };
    }),

  redo: () =>
    set((state) => {
      if (state.historyIndex >= state.history.length - 1) return state;
      const newIndex = state.historyIndex + 1;
      const entry = state.history[newIndex];
      return {
        components: structuredClone(entry.components),
        wires: structuredClone(entry.wires),
        historyIndex: newIndex,
        selectedIds: [],
      };
    }),

  canUndo: () => get().historyIndex > 0,
  canRedo: () => get().historyIndex < get().history.length - 1,

  // Serialization
  toJSON: () => {
    const state = get();
    return {
      components: state.components.map((c) => ({
        ...c,
        rotation: c.rotation ?? 0,
      })),
      wires: state.wires,
      metadata: {
        canvasOffset: state.canvasOffset,
        zoomLevel: state.zoomLevel,
      },
    };
  },

  fromJSON: (data) =>
    set((state) => ({
      components: (data.components || []).map((c) => ({ ...c, rotation: c.rotation ?? 0 })),
      wires: data.wires || [],
      canvasOffset: data.metadata?.canvasOffset || { x: 0, y: 0 },
      zoomLevel: data.metadata?.zoomLevel || 1,
      selectedIds: [],
      ...pushHistory(state),
    })),
}));
