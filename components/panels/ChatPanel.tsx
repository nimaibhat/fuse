"use client";

import { useRef, useEffect, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { useChatStore } from "@/stores/chatStore";
import type { ToolCall } from "@/types";

const TOOL_LABELS: Record<string, (args: Record<string, unknown>) => string> = {
  add_component: (args) =>
    `Added ${(args.label as string) || (args.type as string) || "component"}`,
  update_component: (args) =>
    `Updated ${(args.id as string) || "component"}`,
  remove_component: (args) =>
    `Removed ${(args.id as string) || "component"}`,
  connect: (args) =>
    `Connected ${args.from_component || ""}:${args.from_pin || ""} → ${args.to_component || ""}:${args.to_pin || ""}`,
  remove_wire: (args) =>
    `Removed wire${args.id ? ` ${args.id}` : ""}`,
  run_simulation: () => "Running simulation...",
  measure: (args) =>
    `Measuring ${(args.measurement as string) || "signal"}`,
  clear_schematic: () => "Cleared schematic",
};

function formatToolCall(tc: ToolCall): string {
  const formatter = TOOL_LABELS[tc.name];
  if (formatter) {
    return formatter(tc.arguments);
  }
  return `${tc.name}(${Object.keys(tc.arguments).join(", ")})`;
}

export function ChatPanel() {
  const messages = useChatStore((s) => s.messages);
  const isLoading = useChatStore((s) => s.isLoading);
  const error = useChatStore((s) => s.error);
  const sendMessage = useChatStore((s) => s.sendMessage);

  const [input, setInput] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Auto-scroll on new messages or content updates
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isLoading) return;
    setInput("");
    sendMessage(trimmed);
  };

  return (
    <div className="flex h-full flex-col border-l bg-muted/30">
      {/* Header */}
      <div className="border-b px-4 py-3">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          AI Assistant
        </h2>
      </div>

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-3">
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full gap-2 text-center">
            <p className="text-sm text-muted-foreground">
              Describe a circuit to get started.
            </p>
            <div className="space-y-1">
              <ExamplePrompt text="Blink an LED at 1Hz using an ATmega328P" />
              <ExamplePrompt text="Build a Sallen-Key active low-pass filter with a 1kHz cutoff" />
              <ExamplePrompt text="Design a 5V regulated supply using a Zener diode" />
              <ExamplePrompt text="Create a MOSFET H-bridge motor driver" />
            </div>
          </div>
        )}

        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
          >
            <div
              className={`max-w-[90%] rounded-lg px-3 py-2 text-sm ${
                msg.role === "user"
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted"
              }`}
            >
              {/* Streaming cursor when empty */}
              {msg.isStreaming && msg.blocks.length === 0 && (
                <span className="inline-flex gap-0.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-current animate-bounce [animation-delay:0ms]" />
                  <span className="h-1.5 w-1.5 rounded-full bg-current animate-bounce [animation-delay:150ms]" />
                  <span className="h-1.5 w-1.5 rounded-full bg-current animate-bounce [animation-delay:300ms]" />
                </span>
              )}

              {/* Render blocks in order */}
              {msg.blocks.map((block, i) =>
                block.type === "text" ? (
                  <div key={i} className="break-words">
                    {msg.role === "assistant" ? (
                      <div className="prose prose-sm prose-invert max-w-none prose-p:my-1 prose-pre:my-1.5 prose-ul:my-1 prose-ol:my-1 prose-li:my-0 prose-headings:my-1.5 prose-code:text-[11px] prose-pre:text-[11px] prose-code:bg-background/50 prose-pre:bg-background/50 prose-code:rounded prose-code:px-1 prose-code:py-0.5">
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>
                          {block.text}
                        </ReactMarkdown>
                      </div>
                    ) : (
                      <p className="whitespace-pre-wrap">{block.text}</p>
                    )}
                    {msg.isStreaming && i === msg.blocks.length - 1 && (
                      <span className="inline-block ml-1 w-1.5 h-3.5 bg-current animate-pulse" />
                    )}
                  </div>
                ) : (
                  <div key={i} className="my-1">
                    <ToolCallBadge toolCall={block.toolCall} />
                  </div>
                )
              )}
            </div>
          </div>
        ))}

        {error && (
          <div className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {error}
          </div>
        )}
      </div>

      {/* Input */}
      <form onSubmit={handleSubmit} className="border-t p-3">
        <div className="flex gap-2">
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={isLoading ? "Waiting for response..." : "Describe your circuit..."}
            disabled={isLoading}
            className="flex-1 rounded-md border bg-background px-3 py-2 text-sm placeholder:text-muted-foreground disabled:opacity-50 focus:outline-none focus:ring-1 focus:ring-ring"
          />
          <button
            type="submit"
            disabled={isLoading || !input.trim()}
            className="rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50 hover:bg-primary/90 transition-colors"
          >
            Send
          </button>
        </div>
      </form>
    </div>
  );
}

function ToolCallBadge({ toolCall }: { toolCall: ToolCall }) {
  const label = formatToolCall(toolCall);
  const isSimulation = toolCall.name === "run_simulation";
  const hasResult = toolCall.result !== undefined;

  return (
    <div className="flex items-center gap-1.5 text-xs">
      <span
        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium ${
          isSimulation
            ? "bg-amber-500/10 text-amber-700 dark:text-amber-400"
            : "bg-blue-500/10 text-blue-700 dark:text-blue-400"
        }`}
      >
        <ToolIcon name={toolCall.name} />
        {label}
      </span>
      {hasResult && (
        <span className="text-muted-foreground">
          {toolCall.result === "success" || toolCall.result === true ? "✓" : ""}
        </span>
      )}
    </div>
  );
}

function ToolIcon({ name }: { name: string }) {
  switch (name) {
    case "add_component":
      return <PlusIcon />;
    case "remove_component":
    case "remove_wire":
      return <MinusIcon />;
    case "update_component":
      return <EditIcon />;
    case "connect":
      return <WireIcon />;
    case "run_simulation":
      return <PlayIcon />;
    case "measure":
      return <MeasureIcon />;
    case "clear_schematic":
      return <TrashIcon />;
    default:
      return <GearIcon />;
  }
}

function ExamplePrompt({ text }: { text: string }) {
  const sendMessage = useChatStore((s) => s.sendMessage);
  return (
    <button
      onClick={() => sendMessage(text)}
      className="block w-full rounded-md border px-3 py-1.5 text-left text-xs text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
    >
      {text}
    </button>
  );
}

// Inline SVG icons (small, 12x12)
function PlusIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5">
      <path d="M6 2.5v7M2.5 6h7" />
    </svg>
  );
}

function MinusIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5">
      <path d="M2.5 6h7" />
    </svg>
  );
}

function EditIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5">
      <path d="M7 2.5l2.5 2.5M3 9l-.5 1.5L4 10l5.5-5.5-2.5-2.5L3 9z" />
    </svg>
  );
}

function WireIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5">
      <path d="M2 6h3l2-3h3" />
      <circle cx="2" cy="6" r="1" fill="currentColor" />
      <circle cx="10" cy="3" r="1" fill="currentColor" />
    </svg>
  );
}

function PlayIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor">
      <path d="M3.5 2.5l6 3.5-6 3.5V2.5z" />
    </svg>
  );
}

function MeasureIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5">
      <path d="M1.5 9.5L4 4l2 3 2-5.5 2.5 8" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5">
      <path d="M2.5 3.5h7M4.5 3.5V2.5h3v1M3.5 3.5l.5 6.5h4l.5-6.5" />
    </svg>
  );
}

function GearIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5">
      <circle cx="6" cy="6" r="2" />
      <path d="M6 1.5v1M6 9.5v1M1.5 6h1M9.5 6h1" />
    </svg>
  );
}
