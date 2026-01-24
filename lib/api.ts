import type {
  SimulateRequest,
  SimulateResponse,
  NetlistRequest,
  NetlistResponse,
  ChatRequest,
  ChatResponse,
  MeasureRequest,
  MeasureResponse,
  ComponentDefinition,
  SchematicData,
  CompileResponse,
  FirmwareSimRequest,
  FirmwareSimResponse,
  FirmwareSimEvent,
  BreadboardLayout,
  Project,
} from "@/types";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

// --- Helpers ---

async function post<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const error = await res.text();
    throw new Error(`API error ${res.status}: ${error}`);
  }
  return res.json();
}

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${API_URL}${path}`);
  if (!res.ok) {
    const error = await res.text();
    throw new Error(`API error ${res.status}: ${error}`);
  }
  return res.json();
}

// --- Simulation ---

export async function simulate(
  request: SimulateRequest
): Promise<SimulateResponse> {
  return post("/api/v1/simulate", request);
}

export async function simulateNetlist(netlist: string): Promise<SimulateResponse> {
  return post("/api/v1/simulate/netlist", { netlist });
}

export async function measure(
  request: MeasureRequest
): Promise<MeasureResponse> {
  return post("/api/v1/measure", request);
}

// --- Netlist ---

export async function generateNetlist(
  request: NetlistRequest
): Promise<NetlistResponse> {
  return post("/api/v1/netlist/generate", request);
}

// --- Components ---

export async function getComponents(): Promise<
  Record<string, ComponentDefinition[]>
> {
  return get("/api/v1/components");
}

export async function getComponent(type: string): Promise<ComponentDefinition> {
  return get(`/api/v1/components/${type}`);
}

// --- Chat (streaming) ---

export interface ChatResponseChunk {
  type: "content" | "tool_call" | "schematic_update" | "simulation_result" | "done" | "error";
  content?: string;
  tool_call?: { name: string; arguments: Record<string, unknown>; result?: unknown };
  schematic_update?: { action: string; data: Record<string, unknown> };
  simulation_result?: SimulateResponse;
  error?: string;
}

export async function* streamChat(
  request: ChatRequest
): AsyncGenerator<ChatResponseChunk> {
  const res = await fetch(`${API_URL}/api/v1/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(request),
  });

  if (!res.ok) {
    const error = await res.text();
    yield { type: "error", error: `API error ${res.status}: ${error}` };
    return;
  }

  const reader = res.body?.getReader();
  if (!reader) {
    yield { type: "error", error: "No response body" };
    return;
  }

  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    // Keep the last partial line in the buffer
    buffer = lines.pop() || "";

    let currentEvent = "";

    for (const line of lines) {
      if (line.startsWith("event: ")) {
        currentEvent = line.slice(7).trim();
      } else if (line.startsWith("data: ")) {
        const data = line.slice(6);
        if (data) {
          try {
            const chunk = JSON.parse(data) as ChatResponseChunk;
            // Use the SSE event type if the parsed chunk doesn't have one
            if (!chunk.type && currentEvent) {
              chunk.type = currentEvent as ChatResponseChunk["type"];
            }
            yield chunk;
          } catch {
            // Skip malformed JSON
          }
        }
        currentEvent = "";
      }
    }
  }

  // Process any remaining buffer
  if (buffer.startsWith("data: ")) {
    const data = buffer.slice(6);
    if (data) {
      try {
        yield JSON.parse(data) as ChatResponseChunk;
      } catch {
        // Skip malformed JSON
      }
    }
  }
}

// --- Chat (sync) ---

export interface ChatSyncResponse {
  content: string;
  tool_calls: { name: string; arguments: Record<string, unknown>; result?: unknown }[];
  schematic_updates: { action: string; data: Record<string, unknown> }[];
  error?: string;
}

export async function chatSync(
  request: ChatRequest
): Promise<ChatSyncResponse> {
  return post("/api/v1/chat/sync", request);
}

// --- Firmware ---

export async function compileArduino(
  code: string,
  mcuType: string = "atmega328p"
): Promise<CompileResponse> {
  return post("/api/v1/compile", { code, mcu_type: mcuType });
}

export async function simulateFirmware(
  request: FirmwareSimRequest
): Promise<FirmwareSimResponse> {
  return post("/api/v1/firmware/simulate", request);
}

export async function* streamFirmwareSimulation(
  request: FirmwareSimRequest
): AsyncGenerator<FirmwareSimEvent> {
  const res = await fetch(`${API_URL}/api/v1/firmware/simulate/stream`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(request),
  });

  if (!res.ok) {
    const error = await res.text();
    yield { event: "error", data: { message: `API error ${res.status}: ${error}` } };
    return;
  }

  const reader = res.body?.getReader();
  if (!reader) {
    yield { event: "error", data: { message: "No response body" } };
    return;
  }

  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() || "";

    for (const line of lines) {
      if (line.startsWith("data: ")) {
        try {
          yield JSON.parse(line.slice(6)) as FirmwareSimEvent;
        } catch {
          // Skip malformed JSON
        }
      }
    }
  }

  // Flush remaining buffer
  if (buffer.startsWith("data: ")) {
    try {
      yield JSON.parse(buffer.slice(6)) as FirmwareSimEvent;
    } catch {
      // Skip malformed JSON
    }
  }
}

// --- Projects ---

export async function getProject(id: string): Promise<Project> {
  return get(`/api/v1/projects/${id}`);
}

// --- Breadboard ---

export async function generateBreadboard(
  schematic: SchematicData
): Promise<BreadboardLayout> {
  return post("/api/v1/breadboard/generate", schematic);
}

// --- Health ---

export async function healthCheck(): Promise<{ status: string }> {
  return get("/health");
}
