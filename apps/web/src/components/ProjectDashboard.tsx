import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../lib/api";
import { StatusBadge } from "./StatusBadge";
import { TimelineChart } from "./TimelineChart";
import { TimelineSummary } from "./TimelineSummary";
import { TaskBoard } from "./TaskBoard";

export function ProjectDashboard({ projectId }: { projectId: string }) {
  const qc = useQueryClient();
  const [syncGeneration, setSyncGeneration] = useState(0);
  const [highlightTaskId, setHighlightTaskId] = useState<string | null>(null);
  const [syncBanner, setSyncBanner] = useState<string | null>(null);
  const [statusBadgeHighlight, setStatusBadgeHighlight] = useState(false);
  const prevSnapshotStatusRef = useRef<string | null>(null);

  const detailQuery = useQuery({
    queryKey: ["project", projectId],
    queryFn: () => api.getProject(projectId),
  });

  const snapshotsQuery = useQuery({
    queryKey: ["snapshots", projectId],
    queryFn: () => api.listSnapshots(projectId),
  });

  const bumpTimelineUi = useCallback((opts?: { taskId?: string | null; banner: string }) => {
    setSyncGeneration((g) => g + 1);
    if (opts?.taskId != null) setHighlightTaskId(opts.taskId);
    else setHighlightTaskId(null);
    setSyncBanner(opts?.banner ?? "Timeline updated");
    window.setTimeout(() => setSyncBanner(null), 4200);
    if (opts?.taskId != null) {
      window.setTimeout(() => setHighlightTaskId(null), 2800);
    }
  }, []);

  const recompute = useMutation({
    mutationFn: () => api.recompute(projectId),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["project", projectId] });
      await qc.invalidateQueries({ queryKey: ["snapshots", projectId] });
      bumpTimelineUi({ taskId: null, banner: "Timeline recomputed from latest data" });
    },
  });

  if (detailQuery.isLoading) return <div className="text-zinc-500">Loading…</div>;
  if (detailQuery.isError)
    return (
      <div className="text-red-400">
        {(detailQuery.error as Error).message}
      </div>
    );
  if (!detailQuery.data) return null;

  const { project, tasks, snapshot } = detailQuery.data;
  const completed = tasks.filter((t) => t.status === "done").length;

  useEffect(() => {
    const st = snapshot?.status ?? null;
    const prev = prevSnapshotStatusRef.current;
    if (prev !== null && st !== null && prev !== st) {
      setStatusBadgeHighlight(true);
      prevSnapshotStatusRef.current = st;
      const t = window.setTimeout(() => setStatusBadgeHighlight(false), 2200);
      return () => window.clearTimeout(t);
    }
    prevSnapshotStatusRef.current = st;
  }, [snapshot?.status]);

  return (
    <div className="max-w-7xl min-w-0 space-y-8">
      <header className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h2 className="text-2xl font-semibold tracking-tight">{project.name}</h2>
            {snapshot && (
              <StatusBadge status={snapshot.status} highlight={statusBadgeHighlight} />
            )}
          </div>
          {project.description && (
            <p className="text-sm text-zinc-400 mt-1">{project.description}</p>
          )}
        </div>
        <button
          onClick={() => recompute.mutate()}
          disabled={recompute.isPending}
          className="px-4 py-2 rounded-md bg-blue-600 hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed text-sm font-medium transition"
        >
          {recompute.isPending ? "Recomputing…" : "Recompute timeline"}
        </button>
      </header>

      {recompute.isError && (
        <div className="rounded-md border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">
          {(recompute.error as Error).message}
        </div>
      )}

      {syncBanner && (
        <div
          className="flex items-center gap-2 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-200/95"
          role="status"
        >
          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400 shadow-[0_0_8px_2px_rgba(52,211,153,0.45)]" />
          {syncBanner}
        </div>
      )}

      <TimelineSummary
        project={project}
        snapshot={snapshot ?? null}
        completedTasks={completed}
        totalTasks={tasks.length}
        syncGeneration={syncGeneration}
      />

      <TaskBoard
        tasks={tasks}
        projectId={projectId}
        highlightedTaskId={highlightTaskId}
        onTimelineSynced={({ taskId }) =>
          bumpTimelineUi({ taskId, banner: "Task updated — timeline and metrics refreshed" })
        }
      />

      {snapshot && (
        <section className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-5">
          <div className="text-xs uppercase tracking-wider text-zinc-500 mb-2">
            AI Narrative
          </div>
          <p className="text-sm text-zinc-200 leading-relaxed">{snapshot.narrative}</p>
        </section>
      )}

      <section>
        <h3 className="text-sm font-medium text-zinc-300 mb-3">Timeline evolution</h3>
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-4">
          <TimelineChart
            snapshots={snapshotsQuery.data ?? []}
            plannedEnd={project.plannedEndDate}
          />
        </div>
      </section>

      {snapshot && snapshot.deviations.length > 0 && (
        <section>
          <h3 className="text-sm font-medium text-zinc-300 mb-3">Deviations</h3>
          <ul className="space-y-2">
            {snapshot.deviations.map((d, i) => (
              <li
                key={i}
                className="rounded-lg border border-zinc-800 bg-zinc-900/40 p-3 text-sm"
              >
                <div className="flex items-center gap-2 mb-1">
                  <span className="font-medium text-zinc-100">{d.kind}</span>
                  <span className="text-amber-400 font-mono text-xs">{d.magnitude}</span>
                </div>
                <p className="text-zinc-400">{d.explanation}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {snapshot && snapshot.recommendations.length > 0 && (
        <section>
          <h3 className="text-sm font-medium text-zinc-300 mb-3">Recommendations</h3>
          <ul className="space-y-2">
            {snapshot.recommendations.map((r, i) => (
              <li
                key={i}
                className="rounded-lg border border-blue-500/20 bg-blue-500/5 p-3 text-sm"
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-medium text-zinc-100">{r.title}</span>
                  <span className="text-xs text-zinc-500">
                    {Math.round(r.confidence * 100)}% conf
                  </span>
                </div>
                <p className="text-zinc-400">{r.detail}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
