import type {
  Project,
  Task,
  TaskStatus,
  Activity,
  TimelineSnapshot,
} from "@ontrack/shared";

const BASE = "/api";

async function http<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
    ...init,
  });
  if (!res.ok) {
    const text = await res.text();
    let detail = text;
    try {
      const j = JSON.parse(text) as { message?: string; error?: string };
      if (typeof j.message === "string" && j.message.length > 0) {
        detail = j.message;
      }
    } catch {
      /* keep raw body */
    }
    throw new Error(`${res.status} ${res.statusText}: ${detail}`);
  }
  return (await res.json()) as T;
}

export interface ProjectDetail {
  project: Project;
  tasks: Task[];
  snapshot: TimelineSnapshot | null;
}

export const api = {
  listProjects: () => http<Project[]>("/projects"),
  getProject: (id: string) => http<ProjectDetail>(`/projects/${id}`),
  recompute: (id: string) =>
    http<TimelineSnapshot>(`/projects/${id}/recompute`, { method: "POST" }),
  listSnapshots: (id: string) => http<TimelineSnapshot[]>(`/projects/${id}/snapshots`),
  listActivities: (projectId: string, limit = 50) =>
    http<Activity[]>(`/activities?projectId=${projectId}&limit=${limit}`),
  updateTask: (id: string, patch: { status?: TaskStatus }) =>
    http<{ ok: boolean }>(`/tasks/${id}`, {
      method: "PATCH",
      body: JSON.stringify(patch),
    }),
};
