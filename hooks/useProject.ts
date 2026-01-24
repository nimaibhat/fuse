"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import * as db from "@/lib/db";
import type { Project, SchematicData } from "@/types";

function useUser() {
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      setUserId(data.user?.id ?? null);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        setUserId(session?.user?.id ?? null);
      }
    );

    return () => subscription.unsubscribe();
  }, []);

  return userId;
}

export function useProjects() {
  const userId = useUser();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetch = useCallback(async () => {
    if (!userId) return;
    try {
      setLoading(true);
      const data = await db.getProjects(userId);
      setProjects(data);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to fetch projects");
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    fetch();
  }, [fetch]);

  const create = useCallback(
    async (name: string) => {
      if (!userId) return;
      const project = await db.createProject(userId, name);
      setProjects((prev) => [project, ...prev]);
      return project;
    },
    [userId]
  );

  const remove = useCallback(async (id: string) => {
    await db.deleteProject(id);
    setProjects((prev) => prev.filter((p) => p.id !== id));
  }, []);

  return { projects, loading, error, refresh: fetch, create, remove };
}

export function useProject(id: string) {
  const [project, setProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        setLoading(true);
        const data = await db.getProject(id);
        if (!cancelled) {
          setProject(data);
          setError(null);
        }
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : "Failed to load project");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [id]);

  const update = useCallback(
    async (data: Partial<Pick<Project, "name" | "description" | "schematic_data">>) => {
      const updated = await db.updateProject(id, data);
      setProject(updated);
      return updated;
    },
    [id]
  );

  return { project, loading, error, update };
}

export function useAutoSave(projectId: string, schematicData: SchematicData) {
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [saving, setSaving] = useState(false);
  const lastSavedRef = useRef<string>("");

  useEffect(() => {
    const serialized = JSON.stringify(schematicData);

    if (serialized === lastSavedRef.current) return;

    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }

    timeoutRef.current = setTimeout(async () => {
      try {
        setSaving(true);
        await db.updateProject(projectId, { schematic_data: schematicData });
        lastSavedRef.current = serialized;
      } catch (e) {
        console.error("Auto-save failed:", e);
      } finally {
        setSaving(false);
      }
    }, 1500);

    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, [schematicData, projectId]);

  return { saving };
}
