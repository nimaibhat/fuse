"use client";

import { useRef, useEffect, useState } from "react";
import { useChatStore } from "@/stores/chatStore";

export function ChatPanel() {
  const messages = useChatStore((s) => s.messages);
  const isLoading = useChatStore((s) => s.isLoading);
  const error = useChatStore((s) => s.error);
  const sendMessage = useChatStore((s) => s.sendMessage);

  const [input, setInput] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  // Auto-scroll on new messages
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
        <h2 className="text-xs font-semibold uppercase text-muted-foreground">
          AI Assistant
        </h2>
      </div>

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.length === 0 && (
          <p className="text-center text-sm text-muted-foreground">
            Describe a circuit to get started. Try: &quot;Build a voltage divider
            that outputs 3.3V from 5V&quot;
          </p>
        )}

        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
          >
            <div
              className={`max-w-[85%] rounded-lg px-3 py-2 text-sm ${
                msg.role === "user"
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted"
              }`}
            >
              {/* Streaming cursor when empty */}
              {msg.isStreaming && msg.blocks.length === 0 && (
                <span className="inline-block animate-pulse text-muted-foreground">
                  ...
                </span>
              )}

              {/* Render blocks in order */}
              {msg.blocks.map((block, i) =>
                block.type === "text" ? (
                  <p key={i} className="whitespace-pre-wrap">{block.text}</p>
                ) : (
                  <div
                    key={i}
                    className="my-1 rounded bg-background/50 px-2 py-1 text-xs font-mono"
                  >
                    {block.toolCall.name}({Object.keys(block.toolCall.arguments).join(", ")})
                  </div>
                )
              )}

              {/* Streaming indicator */}
              {msg.isStreaming && msg.blocks.length > 0 && (
                <span className="inline-block animate-pulse text-muted-foreground">
                  ...
                </span>
              )}
            </div>
          </div>
        ))}

        {error && (
          <div className="rounded bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {error}
          </div>
        )}
      </div>

      {/* Input */}
      <form onSubmit={handleSubmit} className="border-t p-3">
        <div className="flex gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Describe your circuit..."
            disabled={isLoading}
            className="flex-1 rounded border bg-background px-3 py-2 text-sm placeholder:text-muted-foreground disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={isLoading || !input.trim()}
            className="rounded bg-primary px-3 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50"
          >
            Send
          </button>
        </div>
      </form>
    </div>
  );
}
