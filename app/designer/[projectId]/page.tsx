"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import {
  Panel,
  Group as PanelGroup,
  Separator as PanelResizeHandle,
} from "react-resizable-panels";

import { useSchematicStore } from "@/stores/schematicStore";
import { useSimulationStore } from "@/stores/simulationStore";
import { useChatStore } from "@/stores/chatStore";
import { useProject, useAutoSave } from "@/hooks/useProject";

import { ComponentsPanel } from "@/components/panels/ComponentsPanel";
import { Canvas } from "@/components/canvas/Canvas";
import { ChatPanel } from "@/components/panels/ChatPanel";
import { WaveformPanel } from "@/components/panels/WaveformPanel";
import { ExportMenu } from "@/components/designer/ExportMenu";
import { CommandPalette } from "@/components/designer/CommandPalette";

export default function DesignerPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const { project, loading, error } = useProject(projectId);
  const [waveformOpen, setWaveformOpen] = useState(false);

  const fromJSON = useSchematicStore((s) => s.fromJSON);
  const components = useSchematicStore((s) => s.components);
  const wires = useSchematicStore((s) => s.wires);
  const canvasOffset = useSchematicStore((s) => s.canvasOffset);
  const zoomLevel = useSchematicStore((s) => s.zoomLevel);
  const simStatus = useSimulationStore((s) => s.status);

  const schematicData = useMemo(
    () => ({ components, wires, metadata: { canvasOffset, zoomLevel } }),
    [components, wires, canvasOffset, zoomLevel]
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
      setWaveformOpen(true);
    }
  }, [simStatus]);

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
      <header className="flex h-12 items-center justify-between border-b px-4">
        <div className="flex items-center gap-3">
          <h1 className="text-sm font-semibold">{project.name}</h1>
          {saving && (
            <span className="text-xs text-muted-foreground">Saving...</span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setWaveformOpen(!waveformOpen)}
            className="rounded-md border px-2.5 py-1 text-xs font-medium text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
          >
            {waveformOpen ? "Hide" : "Show"} Waveforms
          </button>
          <ExportMenu projectName={project.name} />
        </div>
      </header>

      <CommandPalette
        onToggleWaveform={() => setWaveformOpen((v) => !v)}
        projectName={project.name}
      />

      {/* Main content */}
      <div className="flex-1 overflow-hidden">
        <PanelGroup orientation="vertical">
          <Panel id="main" defaultSize={waveformOpen ? "70%" : "100%"} minSize="40%">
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
          </Panel>

          {/* Bottom - Waveform viewer */}
          {waveformOpen && (
            <>
              <PanelResizeHandle className="h-1 bg-border hover:bg-primary/20 transition-colors" />
              <Panel id="waveform" defaultSize="30%" minSize="15%" maxSize="50%">
                <WaveformPanel onClose={() => setWaveformOpen(false)} />
              </Panel>
            </>
          )}
        </PanelGroup>
      </div>
    </div>
  );
}
