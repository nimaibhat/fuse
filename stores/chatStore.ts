import { create } from "zustand";
import type { ChatMessage, ChatRole, ToolCall } from "@/types";
import { streamChat, type ChatResponseChunk } from "@/lib/api";
import { useSchematicStore } from "./schematicStore";
import { useSimulationStore } from "./simulationStore";
import { addChatMessage } from "@/lib/db";

interface TextBlock {
  type: "text";
  text: string;
}

interface ToolCallBlock {
  type: "tool_call";
  toolCall: ToolCall;
}

type MessageBlock = TextBlock | ToolCallBlock;

interface LocalMessage {
  id: string;
  role: ChatRole;
  blocks: MessageBlock[];
  isStreaming: boolean;
}

// Helper accessors for backward compat
function getContent(msg: LocalMessage): string {
  return msg.blocks
    .filter((b): b is TextBlock => b.type === "text")
    .map((b) => b.text)
    .join("");
}

function getToolCalls(msg: LocalMessage): ToolCall[] {
  return msg.blocks
    .filter((b): b is ToolCallBlock => b.type === "tool_call")
    .map((b) => b.toolCall);
}

interface ChatState {
  messages: LocalMessage[];
  isLoading: boolean;
  error: string | null;
  projectId: string | null;

  setProjectId: (id: string) => void;
  loadHistory: (messages: ChatMessage[]) => void;
  sendMessage: (content: string) => Promise<void>;
  clear: () => void;
}

export const useChatStore = create<ChatState>((set, get) => ({
  messages: [],
  isLoading: false,
  error: null,
  projectId: null,

  setProjectId: (id) => set({ projectId: id }),

  loadHistory: (messages) =>
    set({
      messages: messages.map((m) => {
        const blocks: MessageBlock[] = [];
        if (m.content) blocks.push({ type: "text", text: m.content });
        if (m.tool_calls) {
          for (const tc of m.tool_calls) {
            blocks.push({ type: "tool_call", toolCall: tc });
          }
        }
        return { id: m.id, role: m.role, blocks, isStreaming: false };
      }),
    }),

  sendMessage: async (content) => {
    const state = get();
    if (state.isLoading) return;

    const userMessage: LocalMessage = {
      id: crypto.randomUUID(),
      role: "user",
      blocks: [{ type: "text", text: content }],
      isStreaming: false,
    };

    const assistantMessage: LocalMessage = {
      id: crypto.randomUUID(),
      role: "assistant",
      blocks: [],
      isStreaming: true,
    };

    set({
      messages: [...state.messages, userMessage, assistantMessage],
      isLoading: true,
      error: null,
    });

    // Build history for API (exclude the new messages)
    const history = state.messages
      .filter((m) => !m.isStreaming)
      .map((m) => {
        const tcs = getToolCalls(m);
        return {
          id: m.id,
          project_id: state.projectId || "",
          role: m.role,
          content: getContent(m),
          tool_calls: tcs.length > 0 ? tcs : null,
          created_at: "",
        };
      });

    const schematic = useSchematicStore.getState().toJSON();

    try {
      for await (const chunk of streamChat({
        message: content,
        schematic,
        history,
      })) {
        processChunk(chunk, assistantMessage.id);
      }
    } catch (e) {
      set({ error: e instanceof Error ? e.message : "Chat request failed" });
    } finally {
      // Mark streaming complete
      set((s) => ({
        isLoading: false,
        messages: s.messages.map((m) =>
          m.id === assistantMessage.id ? { ...m, isStreaming: false } : m
        ),
      }));

      // Save to Supabase
      const finalState = get();
      if (finalState.projectId) {
        const assistant = finalState.messages.find(
          (m) => m.id === assistantMessage.id
        );
        saveMessages(finalState.projectId, userMessage, assistant || null);
      }
    }
  },

  clear: () => set({ messages: [], error: null }),
}));

function processChunk(chunk: ChatResponseChunk, assistantId: string) {
  const { type } = chunk;

  if (type === "content" && chunk.content) {
    useChatStore.setState((state) => ({
      messages: state.messages.map((m) => {
        if (m.id !== assistantId) return m;
        const blocks = [...m.blocks];
        const last = blocks[blocks.length - 1];
        if (last && last.type === "text") {
          blocks[blocks.length - 1] = { type: "text", text: last.text + chunk.content };
        } else {
          blocks.push({ type: "text", text: chunk.content! });
        }
        return { ...m, blocks };
      }),
    }));
  } else if (type === "tool_call" && chunk.tool_call) {
    const toolCall: ToolCall = {
      name: chunk.tool_call.name,
      arguments: chunk.tool_call.arguments,
      result: chunk.tool_call.result,
    };
    useChatStore.setState((state) => ({
      messages: state.messages.map((m) =>
        m.id === assistantId
          ? { ...m, blocks: [...m.blocks, { type: "tool_call" as const, toolCall }] }
          : m
      ),
    }));
  } else if (type === "schematic_update" && chunk.schematic_update) {
    useSchematicStore.getState().applySchematicUpdate(chunk.schematic_update);
  } else if (type === "simulation_result" && chunk.simulation_result) {
    useSimulationStore.getState().setResults(chunk.simulation_result);
  } else if (type === "error" && chunk.error) {
    useChatStore.setState({ error: chunk.error });
  }
}

async function saveMessages(
  projectId: string,
  userMsg: LocalMessage,
  assistantMsg: LocalMessage | null
) {
  try {
    await addChatMessage(projectId, "user", getContent(userMsg));
    if (assistantMsg) {
      const content = getContent(assistantMsg);
      const tcs = getToolCalls(assistantMsg);
      if (content || tcs.length > 0) {
        await addChatMessage(
          projectId,
          "assistant",
          content,
          tcs.length > 0 ? tcs : undefined
        );
      }
    }
  } catch (e) {
    console.error("Failed to save chat messages:", e);
  }
}
