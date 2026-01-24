"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import {
  Panel,
  Group as PanelGroup,
  Separator as PanelResizeHandle,
} from "react-resizable-panels";

import { useSchematicStore } from "@/stores/schematicStore";
import { useSimulationStore } from "@/stores/simulationStore";
import { useFirmwareStore } from "@/stores/firmwareStore";
import { useChatStore } from "@/stores/chatStore";
import { useProject, useAutoSave } from "@/hooks/useProject";

import { ComponentsPanel } from "@/components/panels/ComponentsPanel";
import { Canvas } from "@/components/canvas/Canvas";
import { ChatPanel } from "@/components/panels/ChatPanel";
import { WaveformPanel } from "@/components/panels/WaveformPanel";
import { CodeEditorPanel } from "@/components/designer/CodeEditorPanel";
import { ExportMenu } from "@/components/designer/ExportMenu";
import { CommandPalette } from "@/components/designer/CommandPalette";
import { ProjectNav } from "@/components/project/ProjectNav";

export default function StudioPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const { project, loading, error } = useProject(projectId);
  const [bottomPanelOpen, setBottomPanelOpen] = useState(false);
  const [bottomTab, setBottomTab] = useState<"waveform" | "firmware">("waveform");

  const fromJSON = useSchematicStore((s) => s.fromJSON);
  const components = useSchematicStore((s) => s.components);
  const wires = useSchematicStore((s) => s.wires);
  const canvasOffset = useSchematicStore((s) => s.canvasOffset);
  const zoomLevel = useSchematicStore((s) => s.zoomLevel);
  const simStatus = useSimulationStore((s) => s.status);
  const firmwareSimStatus = useFirmwareStore((s) => s.simStatus);

  const schematicData = useMemo(
    () => ({ components, wires, metadata: { canvasOffset, zoomLevel } }),
    [components, wires, canvasOffset, zoomLevel]
  );

  const hasMCU = useMemo(
    () => components.some((c) => c.type === "atmega328p"),
    [components]
  );

  const { saving } = useAutoSave(projectId, schematicData);

  // Initialize stores when project loads
  useEffect(() => {
    if (!project) return;
    fromJSON(project.schematic_data);
    useChatStore.getState().setProjectId(project.id);
  }, [project, fromJSON]);

  // Open waveform panel when simulation completes
  useEffect(() => {
    if (simStatus === "completed") {
      setBottomPanelOpen(true);
      setBottomTab("waveform");
    }
  }, [simStatus]);

  // Open waveform panel when firmware sim completes
  useEffect(() => {
    if (firmwareSimStatus === "completed") {
      setBottomPanelOpen(true);
      setBottomTab("waveform");
    }
  }, [firmwareSimStatus]);

  // Auto-open firmware tab when MCU is added
  useEffect(() => {
    if (hasMCU) {
      setBottomPanelOpen(true);
      setBottomTab("firmware");
    }
  }, [hasMCU]);

  const handleFirmwareSimulate = useCallback(async () => {
    const data = useSchematicStore.getState().toJSON();
    await useFirmwareStore.getState().simulate(data);
  }, []);

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="text-muted-foreground">Loading project...</div>
      </div>
    );
  }

  if (error || !project) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="text-destructive">{error || "Project not found"}</div>
      </div>
    );
  }

  return (
    <div className="flex h-screen flex-col overflow-hidden">
      {/* Header */}
      <header className="flex h-14 items-center justify-between border-b px-5">
        <div className="flex items-center gap-3">
          <h1 className="text-base font-semibold">{project.name}</h1>
          <div className="h-5 w-px bg-border" />
          <ProjectNav projectId={projectId} />
          {saving && (
            <span className="text-sm text-muted-foreground">Saving...</span>
          )}
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setBottomPanelOpen(!bottomPanelOpen)}
            className="rounded-md border px-3 py-1.5 text-sm font-medium text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
          >
            {bottomPanelOpen ? "Hide" : "Show"} Panel
          </button>
          <ExportMenu projectName={project.name} />
        </div>
      </header>

      <CommandPalette
        onToggleWaveform={() => setBottomPanelOpen((v) => !v)}
        projectName={project.name}
      />

      {/* Main content */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Top: horizontal panels */}
        <div className="flex-1 min-h-0">
          <PanelGroup orientation="horizontal">
            {/* Left sidebar - Components */}
            <Panel id="components" defaultSize="15%" minSize="10%" maxSize="25%">
              <ComponentsPanel />
            </Panel>

            <PanelResizeHandle className="w-1 bg-border hover:bg-primary/20 transition-colors" />

            {/* Center - Canvas */}
            <Panel id="canvas" defaultSize="60%" minSize="30%">
              <Canvas />
            </Panel>

            <PanelResizeHandle className="w-1 bg-border hover:bg-primary/20 transition-colors" />

            {/* Right sidebar - Chat */}
            <Panel id="chat" defaultSize="25%" minSize="15%" maxSize="40%">
              <ChatPanel />
            </Panel>
          </PanelGroup>
        </div>

        {/* Bottom - Waveform / Firmware panel */}
        {bottomPanelOpen && (
          <div className="flex h-72 flex-none flex-col border-t">
            {/* Tab bar */}
            <div className="flex border-b">
              <button
                onClick={() => setBottomTab("waveform")}
                className={`px-4 py-1.5 text-xs font-medium transition-colors ${
                  bottomTab === "waveform"
                    ? "border-b-2 border-primary text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Waveform
              </button>
              {hasMCU && (
                <button
                  onClick={() => setBottomTab("firmware")}
                  className={`px-4 py-1.5 text-xs font-medium transition-colors ${
                    bottomTab === "firmware"
                      ? "border-b-2 border-primary text-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Firmware
                </button>
              )}
              <div className="ml-auto flex items-center pr-2">
                <button
                  onClick={() => setBottomPanelOpen(false)}
                  className="text-xs text-muted-foreground hover:text-foreground"
                >
                  Close
                </button>
              </div>
            </div>

            {/* Tab content */}
            <div className="flex-1 overflow-hidden">
              {bottomTab === "waveform" && (
                <WaveformPanel onClose={() => setBottomPanelOpen(false)} />
              )}
              {bottomTab === "firmware" && hasMCU && (
                <CodeEditorPanel onSimulate={handleFirmwareSimulate} />
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
