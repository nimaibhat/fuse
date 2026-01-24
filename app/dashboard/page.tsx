"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Panel,
  Group as PanelGroup,
  Separator as PanelResizeHandle,
} from "react-resizable-panels";

import { supabase } from "@/lib/supabase";
import { useSchematicStore } from "@/stores/schematicStore";
import { useSimulationStore } from "@/stores/simulationStore";
import { useFirmwareStore } from "@/stores/firmwareStore";
import { useChatStore } from "@/stores/chatStore";
import { useProjects, useProject, useAutoSave } from "@/hooks/useProject";
import type { Project, Component, Wire } from "@/types";

import { ComponentsPanel } from "@/components/panels/ComponentsPanel";
import { Canvas } from "@/components/canvas/Canvas";
import { ChatPanel } from "@/components/panels/ChatPanel";
import { WaveformPanel } from "@/components/panels/WaveformPanel";
import { CodeEditorPanel } from "@/components/designer/CodeEditorPanel";
import { ExportMenu } from "@/components/designer/ExportMenu";
import { CommandPalette } from "@/components/designer/CommandPalette";
import BreadboardCanvas from "@/components/breadboard/BreadboardCanvas";
import { generateBreadboard } from "@/lib/api";
import type { BreadboardLayout } from "@/types";

type Tab = "studio" | "projects" | "breadboard";

export default function DashboardPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<Tab>("studio");
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      setUserEmail(data.user?.email ?? null);
    });
  }, []);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push("/");
  };

  const handleSelectProject = (id: string) => {
    setActiveProjectId(id);
    setActiveTab("studio");
  };

  const handleNewProject = (id: string) => {
    setActiveProjectId(id);
    setActiveTab("studio");
  };

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-background">
      {/* Top nav */}
      <header className="relative flex h-11 items-center border-b px-4">
        <span className="text-sm font-semibold">Fuse</span>

        <div className="absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center gap-1">
          <TabButton
            active={activeTab === "studio"}
            onClick={() => setActiveTab("studio")}
          >
            Studio
          </TabButton>
          <TabButton
            active={activeTab === "projects"}
            onClick={() => setActiveTab("projects")}
          >
            Projects
          </TabButton>
          {activeProjectId && (
            <TabButton
              active={activeTab === "breadboard"}
              onClick={() => setActiveTab("breadboard")}
            >
              Breadboard
            </TabButton>
          )}
        </div>

        <div className="ml-auto flex items-center gap-3">
          {activeTab === "studio" && activeProjectId && (
            <StudioActions projectId={activeProjectId} />
          )}

          {activeTab === "studio" && activeProjectId && (
            <span className="text-[11px] text-muted-foreground">
              {isSaving ? "Saving..." : "Saved"}
            </span>
          )}

          {/* User menu */}
          <div className="relative">
            <button
              onClick={() => setShowUserMenu(!showUserMenu)}
              className="flex h-7 w-7 items-center justify-center rounded-full bg-primary text-primary-foreground text-xs font-medium hover:opacity-80 transition-opacity"
              title={userEmail || "User"}
            >
              {userEmail ? userEmail[0].toUpperCase() : "?"}
            </button>

            {showUserMenu && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setShowUserMenu(false)} />
                <div className="absolute right-0 top-full mt-1 z-50 w-48 rounded-lg border bg-background p-1 shadow-lg">
                  {userEmail && (
                    <div className="px-2 py-1.5 text-xs text-muted-foreground truncate">
                      {userEmail}
                    </div>
                  )}
                  <button
                    onClick={handleLogout}
                    className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm text-foreground hover:bg-accent transition-colors"
                  >
                    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" className="h-3.5 w-3.5">
                      <path d="M6 2H3.5A1.5 1.5 0 002 3.5v9A1.5 1.5 0 003.5 14H6M10 11.5L13.5 8 10 4.5M5.5 8h8" />
                    </svg>
                    Log out
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Content */}
      <div className="flex-1 overflow-hidden">
        {activeTab === "projects" && (
          <ProjectsView
            onSelect={handleSelectProject}
            onNew={handleNewProject}
            activeProjectId={activeProjectId}
          />
        )}
        {activeTab === "studio" && activeProjectId && (
          <StudioView projectId={activeProjectId} onSavingChange={setIsSaving} />
        )}
        {activeTab === "studio" && !activeProjectId && (
          <div className="flex h-full items-center justify-center">
            <div className="text-center">
              <p className="text-sm text-muted-foreground">No project selected</p>
              <button
                onClick={() => setActiveTab("projects")}
                className="mt-2 text-sm text-primary hover:underline"
              >
                Open a project
              </button>
            </div>
          </div>
        )}
        {activeTab === "breadboard" && activeProjectId && (
          <BreadboardView projectId={activeProjectId} />
        )}
      </div>
    </div>
  );
}

// --- Tab Button ---

function TabButton({
  active,
  onClick,
  disabled,
  children,
}: {
  active: boolean;
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
        active
          ? "bg-accent text-foreground"
          : "text-muted-foreground hover:text-foreground hover:bg-accent/50"
      } disabled:opacity-40 disabled:cursor-not-allowed`}
    >
      {children}
    </button>
  );
}

// --- Studio Actions (header right side) ---

function StudioActions({ projectId }: { projectId: string }) {
  const { project } = useProject(projectId);

  if (!project) return null;

  return (
    <div className="flex items-center gap-2">
      <span className="text-xs text-muted-foreground truncate max-w-[200px]">
        {project.name}
      </span>
      <ExportMenu projectName={project.name} />
    </div>
  );
}

// --- Studio View ---

function StudioView({ projectId, onSavingChange }: { projectId: string; onSavingChange?: (saving: boolean) => void }) {
  const { project, loading, error } = useProject(projectId);
  const [bottomOpen, setBottomOpen] = useState(false);
  const [bottomTab, setBottomTab] = useState<"waveform" | "firmware">("waveform");

  const fromJSON = useSchematicStore((s) => s.fromJSON);
  const components = useSchematicStore((s) => s.components);
  const wires = useSchematicStore((s) => s.wires);
  const canvasOffset = useSchematicStore((s) => s.canvasOffset);
  const zoomLevel = useSchematicStore((s) => s.zoomLevel);
  const simStatus = useSimulationStore((s) => s.status);

  const hasMCU = useMemo(
    () => components.some((c) => c.type === "atmega328p"),
    [components]
  );

  const schematicData = useMemo(
    () => ({ components, wires, metadata: { canvasOffset, zoomLevel } }),
    [components, wires, canvasOffset, zoomLevel]
  );

  const { saving } = useAutoSave(projectId, schematicData);

  useEffect(() => {
    onSavingChange?.(saving);
  }, [saving, onSavingChange]);

  useEffect(() => {
    if (!project) return;
    fromJSON(project.schematic_data);
    useChatStore.getState().setProjectId(project.id);
  }, [project, fromJSON]);

  useEffect(() => {
    if (simStatus === "completed") {
      setBottomOpen(true);
      setBottomTab("waveform");
    }
  }, [simStatus]);

  useEffect(() => {
    if (hasMCU) {
      setBottomOpen(true);
      setBottomTab("firmware");
    }
  }, [hasMCU]);

  const handleFirmwareSimulate = useCallback(async () => {
    const data = useSchematicStore.getState().toJSON();
    await useFirmwareStore.getState().simulate(data);
  }, []);

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="text-sm text-muted-foreground">Loading project...</div>
      </div>
    );
  }

  if (error || !project) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="text-sm text-destructive">{error || "Project not found"}</div>
      </div>
    );
  }

  return (
    <div className="relative flex h-full flex-col">
      <CommandPalette
        onToggleWaveform={() => setBottomOpen((v) => !v)}
        projectName={project.name}
      />

      {/* Top: horizontal panels */}
      <div className="flex-1 min-h-0">
        <PanelGroup orientation="horizontal">
          <Panel id="components" defaultSize="15%" minSize="10%" maxSize="25%">
            <ComponentsPanel />
          </Panel>

          <PanelResizeHandle className="w-1 bg-border hover:bg-primary/20 transition-colors" />

          <Panel id="canvas" defaultSize="60%" minSize="30%">
            <Canvas />
          </Panel>

          <PanelResizeHandle className="w-1 bg-border hover:bg-primary/20 transition-colors" />

          <Panel id="chat" defaultSize="25%" minSize="15%" maxSize="40%">
            <ChatPanel />
          </Panel>
        </PanelGroup>
      </div>

      {/* Bottom panel */}
      {bottomOpen && (
        <div className="flex h-72 flex-none flex-col border-t">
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
                onClick={() => setBottomOpen(false)}
                className="text-xs text-muted-foreground hover:text-foreground"
              >
                Close
              </button>
            </div>
          </div>
          <div className="flex-1 overflow-hidden">
            {bottomTab === "waveform" && (
              <WaveformPanel onClose={() => setBottomOpen(false)} />
            )}
            {bottomTab === "firmware" && hasMCU && (
              <CodeEditorPanel onSimulate={handleFirmwareSimulate} />
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// --- Projects View ---

function ProjectsView({
  onSelect,
  onNew,
  activeProjectId,
}: {
  onSelect: (id: string) => void;
  onNew: (id: string) => void;
  activeProjectId: string | null;
}) {
  const { projects, loading, error, create, remove } = useProjects();
  const [showCreate, setShowCreate] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Project | null>(null);

  const handleCreate = async (name: string) => {
    const project = await create(name);
    if (project) onNew(project.id);
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    await remove(deleteTarget.id);
    setDeleteTarget(null);
  };

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-5xl px-6 py-8">
        <div className="mb-6 flex items-center justify-between">
          <h2 className="text-sm font-medium text-muted-foreground">Your Projects</h2>
          <button
            onClick={() => setShowCreate(true)}
            className="rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
          >
            New Project
          </button>
        </div>

        {loading && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-32 animate-pulse rounded-lg border bg-muted/30" />
            ))}
          </div>
        )}

        {error && (
          <div className="rounded-lg border border-destructive/50 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            {error}
          </div>
        )}

        {!loading && !error && projects.length === 0 && (
          <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-16">
            <p className="text-sm text-muted-foreground">No projects yet</p>
            <button
              onClick={() => setShowCreate(true)}
              className="mt-3 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
            >
              Create your first project
            </button>
          </div>
        )}

        {!loading && projects.length > 0 && (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-2">
            {projects.map((project) => (
              <ProjectCard
                key={project.id}
                project={project}
                isActive={project.id === activeProjectId}
                onClick={() => onSelect(project.id)}
                onDelete={() => setDeleteTarget(project)}
              />
            ))}
          </div>
        )}
      </div>

      {showCreate && (
        <CreateDialog onClose={() => setShowCreate(false)} onCreate={handleCreate} />
      )}
      {deleteTarget && (
        <DeleteDialog
          project={deleteTarget}
          onClose={() => setDeleteTarget(null)}
          onConfirm={handleDelete}
        />
      )}
    </div>
  );
}

// --- Project Card ---

// --- Schematic Preview ---

const PREVIEW_PINS: Record<string, { id: string; offset: { x: number; y: number } }[]> = {
  resistor: [{ id: "1", offset: { x: -30, y: 0 } }, { id: "2", offset: { x: 30, y: 0 } }],
  capacitor: [{ id: "1", offset: { x: -30, y: 0 } }, { id: "2", offset: { x: 30, y: 0 } }],
  inductor: [{ id: "1", offset: { x: -30, y: 0 } }, { id: "2", offset: { x: 30, y: 0 } }],
  potentiometer: [{ id: "1", offset: { x: -30, y: 0 } }, { id: "2", offset: { x: 30, y: 0 } }],
  voltage_source: [{ id: "+", offset: { x: 0, y: -25 } }, { id: "-", offset: { x: 0, y: 25 } }],
  current_source: [{ id: "+", offset: { x: 0, y: -25 } }, { id: "-", offset: { x: 0, y: 25 } }],
  ac_source: [{ id: "+", offset: { x: 0, y: -25 } }, { id: "-", offset: { x: 0, y: 25 } }],
  battery: [{ id: "+", offset: { x: 0, y: -25 } }, { id: "-", offset: { x: 0, y: 25 } }],
  diode: [{ id: "anode", offset: { x: -30, y: 0 } }, { id: "cathode", offset: { x: 30, y: 0 } }],
  led: [{ id: "anode", offset: { x: -30, y: 0 } }, { id: "cathode", offset: { x: 30, y: 0 } }],
  zener: [{ id: "anode", offset: { x: -30, y: 0 } }, { id: "cathode", offset: { x: 30, y: 0 } }],
  schottky: [{ id: "anode", offset: { x: -30, y: 0 } }, { id: "cathode", offset: { x: 30, y: 0 } }],
  npn: [{ id: "base", offset: { x: -30, y: 0 } }, { id: "collector", offset: { x: 15, y: -25 } }, { id: "emitter", offset: { x: 15, y: 25 } }],
  pnp: [{ id: "base", offset: { x: -30, y: 0 } }, { id: "collector", offset: { x: 15, y: 25 } }, { id: "emitter", offset: { x: 15, y: -25 } }],
  mosfet_n: [{ id: "gate", offset: { x: -30, y: 0 } }, { id: "drain", offset: { x: 15, y: -25 } }, { id: "source", offset: { x: 15, y: 25 } }],
  mosfet_p: [{ id: "gate", offset: { x: -30, y: 0 } }, { id: "drain", offset: { x: 15, y: 25 } }, { id: "source", offset: { x: 15, y: -25 } }],
  opamp: [{ id: "in+", offset: { x: -30, y: -15 } }, { id: "in-", offset: { x: -30, y: 15 } }, { id: "out", offset: { x: 30, y: 0 } }],
  switch: [{ id: "1", offset: { x: -30, y: 0 } }, { id: "2", offset: { x: 30, y: 0 } }],
  push_button: [{ id: "1", offset: { x: -30, y: 0 } }, { id: "2", offset: { x: 30, y: 0 } }],
  ground: [{ id: "1", offset: { x: 0, y: -20 } }],
  atmega328p: [
    ...["D0","D1","D2","D3","D4","D5","D6","D7"].map((id, i) => ({ id, offset: { x: -10, y: 50 + i * 18 } })),
    ...["D8","D9","D10","D11","D12","D13","A0","A1","A2","A3","A4","A5"].map((id, i) => ({ id, offset: { x: 170, y: 50 + i * 18 } })),
    { id: "VCC", offset: { x: 30, y: 290 } },
    { id: "GND", offset: { x: 80, y: 290 } },
    { id: "AREF", offset: { x: 130, y: 290 } },
  ],
};

const PREVIEW_CATEGORY: Record<string, string> = {
  voltage_source: "sources", ac_source: "sources", current_source: "sources", battery: "sources",
  resistor: "passive", capacitor: "passive", inductor: "passive", potentiometer: "passive",
  diode: "semiconductors", led: "semiconductors", zener: "semiconductors", schottky: "semiconductors",
  npn: "semiconductors", pnp: "semiconductors", mosfet_n: "semiconductors", mosfet_p: "semiconductors", opamp: "semiconductors",
  ground: "connections", switch: "connections", push_button: "connections",
  atmega328p: "microcontrollers",
};

const PREVIEW_STROKE: Record<string, string> = {
  sources: "#f87171", passive: "#c084fc", semiconductors: "#60a5fa",
  connections: "#9ca3af", microcontrollers: "#4ade80",
};

function PreviewSymbol({ type }: { type: string }) {
  const category = PREVIEW_CATEGORY[type] || "connections";
  const stroke = PREVIEW_STROKE[category] || "#9ca3af";
  const sw = 1.5;

  switch (type) {
    case "resistor":
    case "potentiometer":
      return <path d="M-30,0 L-20,0 L-17,-8 L-11,8 L-5,-8 L1,8 L7,-8 L13,8 L17,-8 L20,0 L30,0" stroke={stroke} fill="none" strokeWidth={sw} strokeLinejoin="round" />;
    case "capacitor":
      return (<g><line x1={-30} y1={0} x2={-3} y2={0} stroke={stroke} strokeWidth={sw} /><line x1={-3} y1={-12} x2={-3} y2={12} stroke={stroke} strokeWidth={sw + 0.5} strokeLinecap="round" /><line x1={3} y1={-12} x2={3} y2={12} stroke={stroke} strokeWidth={sw + 0.5} strokeLinecap="round" /><line x1={3} y1={0} x2={30} y2={0} stroke={stroke} strokeWidth={sw} /></g>);
    case "inductor":
      return <path d="M-30,0 L-20,0 A5,5 0 0,1 -10,0 A5,5 0 0,1 0,0 A5,5 0 0,1 10,0 A5,5 0 0,1 20,0 L30,0" stroke={stroke} fill="none" strokeWidth={sw} />;
    case "voltage_source":
    case "battery":
    case "ac_source":
    case "current_source":
      return (<g><circle cx={0} cy={0} r={18} stroke={stroke} fill="none" strokeWidth={sw} /><line x1={0} y1={-25} x2={0} y2={-18} stroke={stroke} strokeWidth={sw} /><line x1={0} y1={18} x2={0} y2={25} stroke={stroke} strokeWidth={sw} /></g>);
    case "diode":
    case "led":
    case "zener":
    case "schottky":
      return (<g><line x1={-30} y1={0} x2={-7} y2={0} stroke={stroke} strokeWidth={sw} /><polygon points="-7,-10 -7,10 9,0" stroke={stroke} fill="none" strokeWidth={sw} strokeLinejoin="round" /><line x1={9} y1={-10} x2={9} y2={10} stroke={stroke} strokeWidth={sw + 0.3} strokeLinecap="round" /><line x1={9} y1={0} x2={30} y2={0} stroke={stroke} strokeWidth={sw} /></g>);
    case "npn":
    case "pnp":
      return (<g><line x1={-30} y1={0} x2={0} y2={0} stroke={stroke} strokeWidth={sw} /><line x1={0} y1={-12} x2={0} y2={12} stroke={stroke} strokeWidth={sw + 1} strokeLinecap="round" /><line x1={0} y1={-7} x2={15} y2={-25} stroke={stroke} strokeWidth={sw} /><line x1={0} y1={7} x2={15} y2={25} stroke={stroke} strokeWidth={sw} /></g>);
    case "mosfet_n":
    case "mosfet_p":
      return (<g><line x1={-30} y1={0} x2={-10} y2={0} stroke={stroke} strokeWidth={sw} /><line x1={-10} y1={-16} x2={-10} y2={16} stroke={stroke} strokeWidth={sw + 0.5} strokeLinecap="round" /><line x1={-6} y1={-16} x2={-6} y2={-7} stroke={stroke} strokeWidth={sw + 0.5} strokeLinecap="round" /><line x1={-6} y1={-3} x2={-6} y2={3} stroke={stroke} strokeWidth={sw + 0.5} strokeLinecap="round" /><line x1={-6} y1={7} x2={-6} y2={16} stroke={stroke} strokeWidth={sw + 0.5} strokeLinecap="round" /><line x1={-6} y1={-12} x2={15} y2={-12} stroke={stroke} strokeWidth={sw} /><line x1={15} y1={-12} x2={15} y2={-25} stroke={stroke} strokeWidth={sw} /><line x1={-6} y1={12} x2={15} y2={12} stroke={stroke} strokeWidth={sw} /><line x1={15} y1={12} x2={15} y2={25} stroke={stroke} strokeWidth={sw} /><line x1={15} y1={-12} x2={15} y2={12} stroke={stroke} strokeWidth={sw} /></g>);
    case "opamp":
      return (<g><polygon points="-25,-25 -25,25 25,0" stroke={stroke} fill="none" strokeWidth={sw} strokeLinejoin="round" /><line x1={-30} y1={-15} x2={-25} y2={-15} stroke={stroke} strokeWidth={sw} /><line x1={-30} y1={15} x2={-25} y2={15} stroke={stroke} strokeWidth={sw} /><line x1={25} y1={0} x2={30} y2={0} stroke={stroke} strokeWidth={sw} /></g>);
    case "switch":
      return (<g><line x1={-30} y1={0} x2={-10} y2={0} stroke={stroke} strokeWidth={sw} /><circle cx={-10} cy={0} r={3} stroke={stroke} fill="none" strokeWidth={sw} /><circle cx={10} cy={0} r={3} stroke={stroke} fill="none" strokeWidth={sw} /><line x1={10} y1={0} x2={30} y2={0} stroke={stroke} strokeWidth={sw} /><line x1={-7} y1={0} x2={7} y2={0} stroke={stroke} strokeWidth={sw} /></g>);
    case "push_button":
      return (<g><line x1={-30} y1={0} x2={-10} y2={0} stroke={stroke} strokeWidth={sw} /><circle cx={-10} cy={0} r={3} stroke={stroke} fill="none" strokeWidth={sw} /><circle cx={10} cy={0} r={3} stroke={stroke} fill="none" strokeWidth={sw} /><line x1={10} y1={0} x2={30} y2={0} stroke={stroke} strokeWidth={sw} /><line x1={-7} y1={-1} x2={9} y2={-8} stroke={stroke} strokeWidth={sw} /></g>);
    case "ground":
      return (<g><line x1={0} y1={-20} x2={0} y2={0} stroke={stroke} strokeWidth={sw} /><line x1={-14} y1={0} x2={14} y2={0} stroke={stroke} strokeWidth={sw + 0.3} strokeLinecap="round" /><line x1={-9} y1={5} x2={9} y2={5} stroke={stroke} strokeWidth={sw + 0.3} strokeLinecap="round" /><line x1={-4} y1={10} x2={4} y2={10} stroke={stroke} strokeWidth={sw + 0.3} strokeLinecap="round" /></g>);
    case "atmega328p":
      return <rect x={-10} y={0} width={180} height={290} rx={4} stroke={stroke} fill="none" strokeWidth={sw} />;
    default:
      return <rect x={-25} y={-18} width={50} height={36} rx={3} stroke={stroke} fill="none" strokeWidth={sw} />;
  }
}

function SchematicPreview({ components, wires, projectId }: { components: Component[]; wires: Wire[]; projectId: string }) {
  if (!components || components.length === 0) {
    return (
      <svg viewBox="0 0 200 120" className="h-full w-full" preserveAspectRatio="xMidYMid meet">
        <defs>
          <pattern id={`preview-grid-empty-${projectId}`} width={20} height={20} patternUnits="userSpaceOnUse">
            <circle cx={10} cy={10} r={0.8} fill="currentColor" opacity="0.15" />
          </pattern>
        </defs>
        <rect width={200} height={120} fill={`url(#preview-grid-empty-${projectId})`} />
        <text x={100} y={64} textAnchor="middle" fill="currentColor" opacity="0.3" fontSize="12">Empty</text>
      </svg>
    );
  }

  // Compute bounding box
  const padding = 40;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const comp of components) {
    const pins = PREVIEW_PINS[comp.type] || [{ id: "1", offset: { x: -30, y: 0 } }, { id: "2", offset: { x: 30, y: 0 } }];
    for (const pin of pins) {
      const px = comp.position.x + pin.offset.x;
      const py = comp.position.y + pin.offset.y;
      if (px < minX) minX = px;
      if (py < minY) minY = py;
      if (px > maxX) maxX = px;
      if (py > maxY) maxY = py;
    }
    // Also account for the component center
    if (comp.position.x - 30 < minX) minX = comp.position.x - 30;
    if (comp.position.y - 25 < minY) minY = comp.position.y - 25;
    if (comp.position.x + 30 > maxX) maxX = comp.position.x + 30;
    if (comp.position.y + 25 > maxY) maxY = comp.position.y + 25;
  }

  const vbX = minX - padding;
  const vbY = minY - padding;
  const vbW = Math.max(maxX - minX + padding * 2, 100);
  const vbH = Math.max(maxY - minY + padding * 2, 60);

  // Generate wire paths
  const wirePaths: { path: string; key: string }[] = [];
  for (const wire of wires) {
    const fromComp = components.find(c => c.id === wire.fromComponent || c.label === wire.fromComponent);
    const toComp = components.find(c => c.id === wire.toComponent || c.label === wire.toComponent);
    if (!fromComp || !toComp) continue;
    const fromPins = PREVIEW_PINS[fromComp.type] || [{ id: "1", offset: { x: -30, y: 0 } }, { id: "2", offset: { x: 30, y: 0 } }];
    const toPins = PREVIEW_PINS[toComp.type] || [{ id: "1", offset: { x: -30, y: 0 } }, { id: "2", offset: { x: 30, y: 0 } }];
    const fp = fromPins.find(p => p.id === wire.fromPin) || fromPins[0];
    const tp = toPins.find(p => p.id === wire.toPin) || toPins[0];
    const sx = fromComp.position.x + fp.offset.x;
    const sy = fromComp.position.y + fp.offset.y;
    const ex = toComp.position.x + tp.offset.x;
    const ey = toComp.position.y + tp.offset.y;
    // Simple L-shaped wire
    const path = Math.abs(ex - sx) > Math.abs(ey - sy)
      ? `M${sx},${sy} L${ex},${sy} L${ex},${ey}`
      : `M${sx},${sy} L${sx},${ey} L${ex},${ey}`;
    wirePaths.push({ path, key: wire.id });
  }

  const gridSpacing = Math.max(20, Math.min(vbW, vbH) / 15);

  return (
    <svg
      viewBox={`${vbX} ${vbY} ${vbW} ${vbH}`}
      className="h-full w-full"
      preserveAspectRatio="xMidYMid meet"
    >
      <defs>
        <pattern id={`preview-grid-${projectId}`} width={gridSpacing} height={gridSpacing} patternUnits="userSpaceOnUse">
          <circle cx={gridSpacing / 2} cy={gridSpacing / 2} r={0.8} fill="currentColor" opacity="0.15" />
        </pattern>
      </defs>
      <rect x={vbX} y={vbY} width={vbW} height={vbH} fill={`url(#preview-grid-${projectId})`} />
      {wirePaths.map(w => (
        <path key={w.key} d={w.path} fill="none" stroke="#6b7280" strokeWidth={1} />
      ))}
      {components.filter(c => c.type !== "text_annotation").map(comp => (
        <g key={comp.id} transform={`translate(${comp.position.x}, ${comp.position.y}) rotate(${comp.rotation || 0})`}>
          <PreviewSymbol type={comp.type} />
        </g>
      ))}
    </svg>
  );
}

// --- Project Card ---

function ProjectCard({
  project,
  isActive,
  onClick,
  onDelete,
}: {
  project: Project;
  isActive: boolean;
  onClick: () => void;
  onDelete: () => void;
}) {
  return (
    <div
      onClick={onClick}
      className={`group relative flex cursor-pointer flex-col rounded-xl border p-6 transition-colors hover:border-primary/50 hover:bg-accent/30 ${
        isActive ? "border-primary/50 bg-accent/20" : "bg-card"
      }`}
    >
      <div className="mb-4 flex h-56 items-center justify-center rounded-lg bg-muted/30 border border-border/50 overflow-hidden p-4">
        <SchematicPreview
          projectId={project.id}
          components={project.schematic_data?.components ?? []}
          wires={project.schematic_data?.wires ?? []}
        />
      </div>

      <h3 className="truncate text-base font-medium">{project.name}</h3>
      {project.description && (
        <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{project.description}</p>
      )}

      <span className="mt-2 text-[10px] text-muted-foreground">
        {formatRelativeTime(project.updated_at)}
      </span>

      <button
        onClick={(e) => { e.stopPropagation(); onDelete(); }}
        className="absolute right-2 top-2 rounded-md p-1 text-muted-foreground opacity-0 transition-opacity hover:bg-destructive/10 hover:text-destructive group-hover:opacity-100"
      >
        <svg width="12" height="12" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.5">
          <path d="M2.5 4h9M5 4V2.5h4V4M3.5 4l.5 7.5h6l.5-7.5" />
        </svg>
      </button>
    </div>
  );
}

// --- Dialogs ---

function CreateDialog({ onClose, onCreate }: { onClose: () => void; onCreate: (name: string) => void }) {
  const [name, setName] = useState("");
  const [creating, setCreating] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setCreating(true);
    try { await onCreate(name.trim()); }
    finally { setCreating(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative w-full max-w-sm rounded-lg border bg-background p-6 shadow-lg">
        <h3 className="text-base font-semibold">New Project</h3>
        <p className="mt-1 text-sm text-muted-foreground">Give your circuit project a name.</p>
        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <input
            autoFocus
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="My Circuit"
            className="w-full rounded-md border bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring"
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={onClose} className="rounded-md border px-3 py-1.5 text-sm font-medium hover:bg-accent transition-colors">
              Cancel
            </button>
            <button type="submit" disabled={!name.trim() || creating} className="rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors">
              {creating ? "Creating..." : "Create"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function DeleteDialog({ project, onClose, onConfirm }: { project: Project; onClose: () => void; onConfirm: () => void }) {
  const [deleting, setDeleting] = useState(false);

  const handleConfirm = async () => {
    setDeleting(true);
    try { await onConfirm(); }
    finally { setDeleting(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative w-full max-w-sm rounded-lg border bg-background p-6 shadow-lg">
        <h3 className="text-base font-semibold">Delete Project</h3>
        <p className="mt-2 text-sm text-muted-foreground">
          Delete <span className="font-medium text-foreground">{project.name}</span>? This cannot be undone.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button onClick={onClose} className="rounded-md border px-3 py-1.5 text-sm font-medium hover:bg-accent transition-colors">
            Cancel
          </button>
          <button onClick={handleConfirm} disabled={deleting} className="rounded-md bg-destructive px-3 py-1.5 text-sm font-medium text-destructive-foreground hover:bg-destructive/90 disabled:opacity-50 transition-colors">
            {deleting ? "Deleting..." : "Delete"}
          </button>
        </div>
      </div>
    </div>
  );
}

// --- Breadboard View ---

function BreadboardView({ projectId }: { projectId: string }) {
  const { project, loading: projectLoading } = useProject(projectId);
  const [layout, setLayout] = useState<BreadboardLayout | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    if (!project) return;
    if (project.schematic_data.components.length === 0) {
      setError("No components in schematic. Add components in Studio first.");
      return;
    }
    setLoading(true);
    setError(null);
    generateBreadboard(project.schematic_data)
      .then(setLayout)
      .catch(() => setError("Failed to generate breadboard layout"))
      .finally(() => setLoading(false));
  }, [project]);

  if (projectLoading || loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="text-sm text-muted-foreground">Generating breadboard layout...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex h-full items-center justify-center">
        <p className="text-sm text-muted-foreground">{error}</p>
      </div>
    );
  }

  if (!layout) return null;

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2 border-b px-4 py-2">
        <button
          onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))}
          className="rounded-md border px-2 py-1 text-xs text-muted-foreground hover:bg-accent transition-colors"
        >
          −
        </button>
        <span className="text-xs text-muted-foreground w-12 text-center">{Math.round(zoom * 100)}%</span>
        <button
          onClick={() => setZoom((z) => Math.min(2, z + 0.25))}
          className="rounded-md border px-2 py-1 text-xs text-muted-foreground hover:bg-accent transition-colors"
        >
          +
        </button>
        <button
          onClick={() => {
            setLoading(true);
            generateBreadboard(project!.schematic_data)
              .then(setLayout)
              .catch(() => setError("Failed to regenerate"))
              .finally(() => setLoading(false));
          }}
          className="ml-2 rounded-md border px-2.5 py-1 text-xs text-muted-foreground hover:bg-accent transition-colors"
        >
          Regenerate
        </button>
      </div>
      <div className="flex-1 overflow-auto p-6 flex flex-col items-center gap-4">
        <BreadboardCanvas layout={layout} zoom={zoom} />
        {layout.notes && (
          <div className="rounded-lg border p-3 max-w-xl">
            <h4 className="text-xs font-medium mb-1">Assembly Notes</h4>
            <p className="text-xs text-muted-foreground">{layout.notes}</p>
          </div>
        )}
        {layout.components.length > 0 && (
          <div className="rounded-lg border p-3 max-w-xl w-full">
            <h4 className="text-xs font-medium mb-2">Parts List</h4>
            <div className="space-y-1">
              {layout.components.map((comp) => (
                <div key={comp.id} className="flex justify-between text-xs">
                  <span className="font-mono text-foreground">{comp.label}</span>
                  <span className="text-muted-foreground">{comp.value || comp.type}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// --- Helpers ---

function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const sec = Math.floor(diffMs / 1000);
  if (sec < 60) return "just now";
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const day = Math.floor(hr / 24);
  if (day < 7) return `${day}d ago`;
  return new Date(iso).toLocaleDateString();
}
