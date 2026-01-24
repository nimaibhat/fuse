"use client";

import { useCallback, useState } from "react";
import dynamic from "next/dynamic";
import { Code, Cpu, Loader2, Play, ChevronDown } from "lucide-react";

const Editor = dynamic(() => import("@monaco-editor/react"), { ssr: false });

const EXAMPLES: Record<string, { label: string; code: string }> = {
  blink: {
    label: "Blink",
    code: `void setup() {
  pinMode(13, OUTPUT);
}

void loop() {
  digitalWrite(13, HIGH);
  delay(500);
  digitalWrite(13, LOW);
  delay(500);
}`,
  },
  button_led: {
    label: "Button + LED",
    code: `int button = 2;
int led = 13;

void setup() {
  pinMode(button, INPUT_PULLUP);
  pinMode(led, OUTPUT);
}

void loop() {
  if (digitalRead(button) == LOW) {
    digitalWrite(led, HIGH);
  } else {
    digitalWrite(led, LOW);
  }
}`,
  },
  pwm_fade: {
    label: "PWM Fade",
    code: `int led = 9;
int brightness = 0;
int fadeAmount = 5;

void setup() {
  pinMode(led, OUTPUT);
}

void loop() {
  analogWrite(led, brightness);
  brightness = brightness + fadeAmount;
  if (brightness <= 0 || brightness >= 255) {
    fadeAmount = -fadeAmount;
  }
  delay(30);
}`,
  },
  analog_read: {
    label: "Analog Read",
    code: `int sensor = A0;
int led = 9;

void setup() {
  pinMode(led, OUTPUT);
}

void loop() {
  int value = analogRead(sensor);
  int brightness = value / 4;
  analogWrite(led, brightness);
  delay(10);
}`,
  },
};

type Status = "ready" | "compiling" | "compiled" | "simulating" | "error";

interface CodeEditorPanelProps {
  initialCode?: string;
  onCodeChange?: (code: string) => void;
  onCompile?: () => void;
  onSimulate?: () => void;
}

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export function CodeEditorPanel({
  initialCode,
  onCodeChange,
  onCompile,
  onSimulate,
}: CodeEditorPanelProps) {
  const [code, setCode] = useState(initialCode || EXAMPLES.blink.code);
  const [status, setStatus] = useState<Status>("ready");
  const [compileErrors, setCompileErrors] = useState<string[]>([]);
  const [compileWarnings, setCompileWarnings] = useState<string[]>([]);
  const [progress, setProgress] = useState(0);
  const [showExamples, setShowExamples] = useState(false);

  const handleCodeChange = useCallback(
    (value: string | undefined) => {
      const newCode = value || "";
      setCode(newCode);
      setStatus("ready");
      setCompileErrors([]);
      onCodeChange?.(newCode);
    },
    [onCodeChange]
  );

  const handleCompile = useCallback(async () => {
    setStatus("compiling");
    setCompileErrors([]);
    setCompileWarnings([]);

    try {
      const res = await fetch(`${API_URL}/api/v1/compile`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, mcu_type: "atmega328p" }),
      });

      const data = await res.json();

      if (data.status === "success") {
        setStatus("compiled");
        if (data.warnings) setCompileWarnings(data.warnings);
        onCompile?.();
      } else {
        setStatus("error");
        setCompileErrors(data.errors || ["Unknown compilation error"]);
      }
    } catch (err) {
      setStatus("error");
      setCompileErrors([err instanceof Error ? err.message : "Network error"]);
    }
  }, [code, onCompile]);

  const handleSimulate = useCallback(async () => {
    if (status !== "compiled") {
      await handleCompile();
    }

    setStatus("simulating");
    setProgress(0);

    try {
      const res = await fetch(`${API_URL}/api/v1/firmware/simulate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code,
          mcu_type: "atmega328p",
          duration_ms: 1000,
          timestep_us: 1,
          schematic: { components: [], wires: [], metadata: {} },
        }),
      });

      if (!res.ok) {
        throw new Error(`Simulation failed: ${res.status}`);
      }

      setStatus("compiled");
      setProgress(100);
      onSimulate?.();
    } catch (err) {
      setStatus("error");
      setCompileErrors([err instanceof Error ? err.message : "Simulation error"]);
    }
  }, [code, status, handleCompile, onSimulate]);

  const loadExample = useCallback(
    (key: string) => {
      const example = EXAMPLES[key];
      if (example) {
        setCode(example.code);
        setStatus("ready");
        setCompileErrors([]);
        setCompileWarnings([]);
        onCodeChange?.(example.code);
      }
      setShowExamples(false);
    },
    [onCodeChange]
  );

  return (
    <div className="flex h-full flex-col border-l bg-muted/30">
      {/* Header */}
      <div className="flex items-center justify-between border-b px-3 py-2">
        <div className="flex items-center gap-2">
          <Code className="h-3.5 w-3.5 text-muted-foreground" />
          <h2 className="text-xs font-semibold uppercase text-muted-foreground">
            Firmware
          </h2>
          <StatusBadge status={status} progress={progress} />
        </div>

        <div className="flex items-center gap-1.5">
          {/* Examples dropdown */}
          <div className="relative">
            <button
              onClick={() => setShowExamples(!showExamples)}
              className="flex items-center gap-1 rounded px-2 py-1 text-xs text-muted-foreground hover:bg-accent hover:text-foreground"
            >
              Examples
              <ChevronDown className="h-3 w-3" />
            </button>
            {showExamples && (
              <div className="absolute right-0 top-full z-10 mt-1 w-40 rounded border bg-popover py-1 shadow-md">
                {Object.entries(EXAMPLES).map(([key, { label }]) => (
                  <button
                    key={key}
                    onClick={() => loadExample(key)}
                    className="block w-full px-3 py-1.5 text-left text-xs hover:bg-accent"
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Compile */}
          <button
            onClick={handleCompile}
            disabled={status === "compiling" || status === "simulating"}
            className="flex items-center gap-1 rounded bg-secondary px-2 py-1 text-xs font-medium text-secondary-foreground disabled:opacity-50"
          >
            {status === "compiling" ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <Cpu className="h-3 w-3" />
            )}
            Compile
          </button>

          {/* Simulate */}
          <button
            onClick={handleSimulate}
            disabled={status === "compiling" || status === "simulating"}
            className="flex items-center gap-1 rounded bg-primary px-2 py-1 text-xs font-medium text-primary-foreground disabled:opacity-50"
          >
            {status === "simulating" ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <Play className="h-3 w-3" />
            )}
            Simulate
          </button>
        </div>
      </div>

      {/* Editor */}
      <div className="flex-1 overflow-hidden">
        <Editor
          height="100%"
          defaultLanguage="cpp"
          theme="vs-dark"
          value={code}
          onChange={handleCodeChange}
          options={{
            minimap: { enabled: false },
            fontSize: 13,
            lineNumbers: "on",
            scrollBeyondLastLine: false,
            automaticLayout: true,
            tabSize: 2,
            wordWrap: "on",
            padding: { top: 8 },
          }}
        />
      </div>

      {/* Errors / Warnings */}
      {compileErrors.length > 0 && (
        <div className="border-t bg-destructive/10 p-3">
          <div className="mb-1 text-xs font-medium text-destructive">
            Compilation Errors:
          </div>
          <div className="max-h-32 space-y-0.5 overflow-auto">
            {compileErrors.map((err, i) => (
              <div
                key={i}
                className="whitespace-pre-wrap font-mono text-[11px] text-destructive/90"
              >
                {err}
              </div>
            ))}
          </div>
        </div>
      )}

      {compileWarnings.length > 0 && compileErrors.length === 0 && (
        <div className="border-t bg-yellow-900/20 p-3">
          <div className="mb-1 text-xs font-medium text-yellow-400">
            Warnings:
          </div>
          <div className="max-h-24 space-y-0.5 overflow-auto">
            {compileWarnings.map((warn, i) => (
              <div
                key={i}
                className="whitespace-pre-wrap font-mono text-[11px] text-yellow-300/80"
              >
                {warn}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function StatusBadge({
  status,
  progress,
}: {
  status: Status;
  progress: number;
}) {
  switch (status) {
    case "ready":
      return null;
    case "compiling":
      return (
        <span className="animate-pulse text-[10px] text-muted-foreground">
          Compiling...
        </span>
      );
    case "compiled":
      return (
        <span className="text-[10px] text-green-400">Compiled</span>
      );
    case "simulating":
      return (
        <span className="animate-pulse text-[10px] text-blue-400">
          Simulating... {progress > 0 ? `(${progress}%)` : ""}
        </span>
      );
    case "error":
      return <span className="text-[10px] text-destructive">Error</span>;
  }
}
