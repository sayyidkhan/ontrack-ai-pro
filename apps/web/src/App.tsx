import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { api } from "./lib/api";
import { ProjectDashboard } from "./components/ProjectDashboard";
import { cn } from "./lib/cn";

const STORAGE_KEY = "ontrack:sidebar-collapsed";

function readCollapsed(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

export function App() {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(readCollapsed);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, sidebarCollapsed ? "1" : "0");
    } catch {
      /* ignore */
    }
  }, [sidebarCollapsed]);

  const projectsQuery = useQuery({
    queryKey: ["projects"],
    queryFn: api.listProjects,
  });

  const projects = projectsQuery.data ?? [];
  const activeId = selectedId ?? projects[0]?.id ?? null;

  return (
    <div className="flex min-h-screen">
      <aside
        className={cn(
          "shrink-0 border-r border-zinc-800 bg-zinc-900/50 transition-[width,padding] duration-200 ease-out",
          sidebarCollapsed ? "w-14 p-2" : "w-64 p-4"
        )}
      >
        <div
          className={cn(
            "flex items-start gap-2",
            sidebarCollapsed ? "justify-center" : "justify-between"
          )}
        >
          {!sidebarCollapsed && (
            <div className="mb-6 min-w-0 flex-1">
              <h1 className="text-lg font-semibold tracking-tight">OnTrack AI</h1>
              <p className="mt-1 text-xs text-zinc-500">Execution intelligence</p>
            </div>
          )}
          <button
            type="button"
            onClick={() => setSidebarCollapsed((c) => !c)}
            className="shrink-0 rounded-md border border-zinc-700 bg-zinc-800/50 p-1.5 text-zinc-400 transition hover:bg-zinc-800 hover:text-zinc-100"
            aria-expanded={!sidebarCollapsed}
            aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            <span className="block text-sm leading-none" aria-hidden>
              {sidebarCollapsed ? "⟩" : "⟨"}
            </span>
          </button>
        </div>

        {sidebarCollapsed ? (
          <nav className="mt-4 flex flex-col items-center gap-1">
            {projectsQuery.isLoading && (
              <span className="text-xs text-zinc-500" title="Loading">
                …
              </span>
            )}
            {projectsQuery.isError && (
              <span className="text-red-400" title={(projectsQuery.error as Error).message}>
                !
              </span>
            )}
            {projects.map((p) => {
              const initial = (p.name.trim()[0] ?? "?").toUpperCase();
              const active = activeId === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedId(p.id)}
                  title={p.name}
                  className={cn(
                    "flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-xs font-semibold transition",
                    active
                      ? "bg-blue-600 text-white"
                      : "bg-zinc-800 text-zinc-300 hover:bg-zinc-700 hover:text-zinc-100"
                  )}
                >
                  {initial}
                </button>
              );
            })}
          </nav>
        ) : (
          <nav className="space-y-1">
            <div className="mb-2 text-xs font-medium uppercase tracking-wider text-zinc-500">
              Projects
            </div>
            {projectsQuery.isLoading && (
              <div className="text-sm text-zinc-500">Loading…</div>
            )}
            {projectsQuery.isError && (
              <div className="text-sm text-red-400">
                {(projectsQuery.error as Error).message}
              </div>
            )}
            {projects.length === 0 && !projectsQuery.isLoading && (
              <div className="text-sm text-zinc-500">
                No projects yet.
                <br />
                Run <code className="text-amber-400">npm run db:seed</code> in apps/api.
              </div>
            )}
            {projects.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelectedId(p.id)}
                className={cn(
                  "block w-full rounded-md px-3 py-2 text-left text-sm transition",
                  activeId === p.id
                    ? "bg-zinc-800 text-zinc-100"
                    : "text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-100"
                )}
              >
                {p.name}
              </button>
            ))}
          </nav>
        )}
      </aside>

      <main className="min-w-0 flex-1 overflow-y-auto p-8">
        {activeId ? (
          <ProjectDashboard projectId={activeId} />
        ) : (
          <div className="text-zinc-500">Select a project to begin.</div>
        )}
      </main>
    </div>
  );
}
