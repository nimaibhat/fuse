// --- Database Models ---

export interface Project {
  id: string;
  user_id: string;
  name: string;
  description: string | null;
  schematic_data: SchematicData;
  created_at: string;
  updated_at: string;
}

export type SimulationStatus = "pending" | "running" | "completed" | "failed";

export interface Simulation {
  id: string;
  project_id: string;
  netlist: string;
  status: SimulationStatus;
  results: SimulationResults | null;
  error: string | null;
  created_at: string;
}

export type ChatRole = "user" | "assistant";

export interface ChatMessage {
  id: string;
  project_id: string;
  role: ChatRole;
  content: string;
  tool_calls: ToolCall[] | null;
  created_at: string;
}

export interface ToolCall {
  name: string;
  arguments: Record<string, unknown>;
  result?: unknown;
}

// --- Schematic Data ---

export interface Position {
  x: number;
  y: number;
}

export interface Component {
  id: string;
  type: string;
  position: Position;
  rotation: number;
  properties: Record<string, string | number>;
  label: string;
}

export interface Wire {
  id: string;
  points: Position[];
  fromComponent: string;
  fromPin: string;
  toComponent: string;
  toPin: string;
}

export interface SchematicMetadata {
  canvasOffset: Position;
  zoomLevel: number;
}

export interface SchematicData {
  components: Component[];
  wires: Wire[];
  metadata: SchematicMetadata;
}

// --- Simulation Results ---

export interface SimulationResults {
  time: number[];
  signals: Record<string, number[]>;
  measurements: Record<string, number>;
}

// --- Component Definition ---

export interface Pin {
  id: string;
  name: string;
  position: Position;
}

export interface ComponentDefinition {
  type: string;
  name: string;
  category: string;
  pins: Pin[];
  defaultProperties: Record<string, string | number>;
}

// --- API Request/Response Types ---

export interface SimulateRequest {
  schematic: SchematicData;
  analysis: string;
  params: Record<string, unknown>;
}

export interface SimulateResponse {
  status: "completed" | "error";
  netlist?: string;
  results?: SimulationResults;
  measurements?: Record<string, number>;
  error?: string;
}

export interface ChatRequest {
  message: string;
  schematic: SchematicData;
  history: ChatMessage[];
}

export interface SchematicUpdate {
  action: "add" | "remove" | "update";
  target: "component" | "wire";
  data: Partial<Component> | Partial<Wire>;
}

export interface ChatResponse {
  content: string;
  tool_calls?: ToolCall[];
  schematic_updates?: SchematicUpdate[];
}

export interface NetlistRequest {
  schematic: SchematicData;
}

export interface NetlistResponse {
  netlist: string;
}

export interface MeasureRequest {
  results: SimulationResults;
  measurements: string[];
  signal: string;
}

export interface MeasureResponse {
  measurements: Record<string, number>;
}
