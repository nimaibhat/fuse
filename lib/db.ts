import { supabase } from "@/lib/supabase";
import type {
  Project,
  ChatMessage,
  ChatRole,
  ToolCall,
} from "@/types";

// --- Projects ---

export async function getProjects(userId: string): Promise<Project[]> {
  const { data, error } = await supabase
    .from("projects")
    .select("*")
    .eq("user_id", userId)
    .order("updated_at", { ascending: false });

  if (error) throw error;
  return data;
}

export async function getProject(id: string): Promise<Project> {
  const { data, error } = await supabase
    .from("projects")
    .select("*")
    .eq("id", id)
    .single();

  if (error) throw error;
  return data;
}

export async function createProject(
  userId: string,
  name: string
): Promise<Project> {
  const { data, error } = await supabase
    .from("projects")
    .insert({ user_id: userId, name })
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function updateProject(
  id: string,
  data: Partial<Pick<Project, "name" | "description" | "schematic_data">>
): Promise<Project> {
  const { data: updated, error } = await supabase
    .from("projects")
    .update(data)
    .eq("id", id)
    .select()
    .single();

  if (error) throw error;
  return updated;
}

export async function deleteProject(id: string): Promise<void> {
  const { error } = await supabase.from("projects").delete().eq("id", id);
  if (error) throw error;
}

// --- Chat Messages ---

export async function getProjectChatHistory(
  projectId: string
): Promise<ChatMessage[]> {
  const { data, error } = await supabase
    .from("chat_messages")
    .select("*")
    .eq("project_id", projectId)
    .order("created_at", { ascending: true });

  if (error) throw error;
  return data;
}

export async function addChatMessage(
  projectId: string,
  role: ChatRole,
  content: string,
  toolCalls?: ToolCall[]
): Promise<ChatMessage> {
  const { data, error } = await supabase
    .from("chat_messages")
    .insert({
      project_id: projectId,
      role,
      content,
      tool_calls: toolCalls ?? null,
    })
    .select()
    .single();

  if (error) throw error;
  return data;
}
