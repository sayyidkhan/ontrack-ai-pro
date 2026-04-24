import type { DragEvent, ReactNode } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import type { Task, TaskStatus } from "@ontrack/shared";
import { api } from "../lib/api";
import { cn } from "../lib/cn";

const PROGRESSING: TaskStatus[] = ["in_progress", "blocked", "in_review"];

const STATUS_LABEL: Record<TaskStatus, string> = {
  backlog: "Backlog",
  in_progress: "In progress",
  blocked: "Blocked",
  in_review: "In review",
  done: "Done",
  cancelled: "Cancelled",
};

type BoardColumnId = "backlog" | "progressing" | "done";

function targetStatusForColumn(col: BoardColumnId): TaskStatus {
  switch (col) {
    case "backlog":
      return "backlog";
    case "progressing":
      return "in_progress";
    case "done":
      return "done";
  }
}

function groupTasks(tasks: Task[]) {
  const backlog = tasks.filter((t) => t.status === "backlog" || t.status === "cancelled");
  const progressing = tasks.filter((t) => PROGRESSING.includes(t.status));
  const done = tasks.filter((t) => t.status === "done");
  return { backlog, progressing, done };
}

const DND_MIME = "application/x-ontrack-task-id";

function TaskCard({
  task,
  projectId,
  compactStatus,
  highlighted,
  onDragEnd,
  onTimelineSynced,
}: {
  task: Task;
  projectId: string;
  compactStatus?: boolean;
  highlighted?: boolean;
  onDragEnd: () => void;
  onTimelineSynced?: (payload: { taskId: string }) => void;
}) {
  const dragHandleRef = useRef<HTMLDivElement>(null);
  const qc = useQueryClient();
  const update = useMutation({
    mutationFn: async (status: TaskStatus) => {
      await api.updateTask(task.id, { status });
      await api.recompute(projectId);
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["project", projectId] });
      await qc.invalidateQueries({ queryKey: ["snapshots", projectId] });
      onTimelineSynced?.({ taskId: task.id });
    },
    onError: () => {
      qc.invalidateQueries({ queryKey: ["project", projectId] });
      qc.invalidateQueries({ queryKey: ["snapshots", projectId] });
    },
  });

  return (
    <div
      className={cn(
        "rounded-lg border border-zinc-800 bg-zinc-950/80 p-3 text-sm shadow-sm transition-[box-shadow,border-color] duration-300",
        task.status === "cancelled" && "opacity-60",
        highlighted &&
          "border-emerald-500/55 shadow-[0_0_0_1px_rgba(16,185,129,0.35),0_0_24px_-6px_rgba(16,185,129,0.45)]"
      )}
    >
      <div
        ref={dragHandleRef}
        draggable={!update.isPending}
        onDragStart={(e: DragEvent) => {
          e.dataTransfer.effectAllowed = "move";
          e.dataTransfer.setData("text/plain", task.id);
          e.dataTransfer.setData(DND_MIME, task.id);
          dragHandleRef.current?.classList.add("opacity-50");
        }}
        onDragEnd={() => {
          dragHandleRef.current?.classList.remove("opacity-50");
          onDragEnd();
        }}
        className="-m-0.5 cursor-grab rounded-md p-0.5 hover:bg-zinc-800/40 active:cursor-grabbing"
        title="Drag to another column"
      >
        <div className="font-medium leading-snug text-zinc-100">{task.title}</div>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-zinc-500">
          {task.assignee && <span>@{task.assignee}</span>}
          {task.estimateHours != null && <span>{task.estimateHours}h est.</span>}
          {compactStatus && (
            <span className="rounded bg-zinc-800 px-1.5 py-0.5 text-zinc-400">
              {STATUS_LABEL[task.status]}
            </span>
          )}
        </div>
      </div>
      <label className="mt-3 block">
        <span className="sr-only">Change status</span>
        <select
          value={task.status}
          disabled={update.isPending}
          draggable={false}
          onChange={(e) => update.mutate(e.target.value as TaskStatus)}
          className="w-full cursor-pointer rounded-md border border-zinc-700 bg-zinc-900 px-2 py-1.5 text-xs text-zinc-200 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
        >
          {(Object.keys(STATUS_LABEL) as TaskStatus[]).map((s) => (
            <option key={s} value={s}>
              {STATUS_LABEL[s]}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}

function Column({
  title,
  hint,
  count,
  isDropTarget,
  onDragOverBody,
  onDragLeaveBody,
  onDropBody,
  children,
}: {
  title: string;
  hint: string;
  count: number;
  isDropTarget: boolean;
  onDragOverBody: (e: DragEvent) => void;
  onDragLeaveBody: (e: DragEvent) => void;
  onDropBody: (e: DragEvent) => void;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-[280px] min-w-0 flex-1 flex-col rounded-xl border border-zinc-800 bg-zinc-900/30">
      <div className="border-b border-zinc-800 px-3 py-2.5">
        <div className="flex items-center justify-between gap-2">
          <h4 className="text-sm font-semibold text-zinc-200">{title}</h4>
          <span className="rounded-full bg-zinc-800 px-2 py-0.5 text-xs tabular-nums text-zinc-400">
            {count}
          </span>
        </div>
        <p className="mt-0.5 text-[11px] text-zinc-500">{hint}</p>
      </div>
      <div
        className={cn(
          "flex min-h-[200px] flex-1 flex-col gap-2 p-3 transition-colors",
          isDropTarget && "rounded-b-xl bg-blue-500/10 ring-2 ring-blue-500/50 ring-inset"
        )}
        onDragOver={onDragOverBody}
        onDragLeave={onDragLeaveBody}
        onDrop={onDropBody}
      >
        {children}
      </div>
    </div>
  );
}

export function TaskBoard({
  tasks,
  projectId,
  highlightedTaskId,
  onTimelineSynced,
}: {
  tasks: Task[];
  projectId: string;
  highlightedTaskId?: string | null;
  onTimelineSynced?: (payload: { taskId: string }) => void;
}) {
  const qc = useQueryClient();
  const [dropTarget, setDropTarget] = useState<BoardColumnId | null>(null);

  const moveTask = useMutation({
    mutationFn: async ({ taskId, status }: { taskId: string; status: TaskStatus }) => {
      await api.updateTask(taskId, { status });
      await api.recompute(projectId);
    },
    onSuccess: async (_data, { taskId }) => {
      await qc.invalidateQueries({ queryKey: ["project", projectId] });
      await qc.invalidateQueries({ queryKey: ["snapshots", projectId] });
      onTimelineSynced?.({ taskId });
    },
    onError: () => {
      qc.invalidateQueries({ queryKey: ["project", projectId] });
      qc.invalidateQueries({ queryKey: ["snapshots", projectId] });
    },
  });

  const { backlog, progressing, done } = groupTasks(tasks);

  const clearDropTarget = () => setDropTarget(null);

  const handleDragOver = (col: BoardColumnId) => (e: DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    setDropTarget(col);
  };

  const handleDragLeave = (e: DragEvent) => {
    const next = e.relatedTarget as Node | null;
    if (next && e.currentTarget.contains(next)) return;
    setDropTarget(null);
  };

  const handleDrop = (col: BoardColumnId) => (e: DragEvent) => {
    e.preventDefault();
    setDropTarget(null);
    const taskId = e.dataTransfer.getData(DND_MIME) || e.dataTransfer.getData("text/plain");
    if (!taskId) return;
    const task = tasks.find((t) => t.id === taskId);
    if (!task) return;
    const next = targetStatusForColumn(col);
    if (task.status === next) return;
    moveTask.mutate({ taskId, status: next });
  };

  return (
    <section className="w-full">
      <div className="mb-3 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h3 className="text-sm font-medium text-zinc-300">Work board</h3>
          <p className="text-xs text-zinc-500">
            Drag cards between columns or use the status menu. Each change is logged and the timeline
            recomputes automatically. Use <span className="text-zinc-400">Recompute timeline</span>{" "}
            above if you want a manual refresh.
          </p>
        </div>
      </div>
      {moveTask.isError && (
        <p className="mb-2 text-xs text-red-400">{(moveTask.error as Error).message}</p>
      )}
      <div className="grid w-full min-w-0 grid-cols-3 gap-2 sm:gap-3 md:gap-4">
        <Column
          title="Backlog"
          hint="Not started yet"
          count={backlog.length}
          isDropTarget={dropTarget === "backlog"}
          onDragOverBody={handleDragOver("backlog")}
          onDragLeaveBody={handleDragLeave}
          onDropBody={handleDrop("backlog")}
        >
          {backlog.length === 0 ? (
            <p className="pointer-events-none text-xs text-zinc-600">Nothing in backlog. Drop a card here.</p>
          ) : (
            backlog.map((t) => (
              <TaskCard
                key={t.id}
                task={t}
                projectId={projectId}
                highlighted={highlightedTaskId === t.id}
                onDragEnd={clearDropTarget}
                onTimelineSynced={onTimelineSynced}
              />
            ))
          )}
        </Column>
        <Column
          title="In progress"
          hint="Active, blocked, or in review"
          count={progressing.length}
          isDropTarget={dropTarget === "progressing"}
          onDragOverBody={handleDragOver("progressing")}
          onDragLeaveBody={handleDragLeave}
          onDropBody={handleDrop("progressing")}
        >
          {progressing.length === 0 ? (
            <p className="pointer-events-none text-xs text-zinc-600">Drop tasks here to start.</p>
          ) : (
            progressing.map((t) => (
              <TaskCard
                key={t.id}
                task={t}
                projectId={projectId}
                compactStatus
                highlighted={highlightedTaskId === t.id}
                onDragEnd={clearDropTarget}
                onTimelineSynced={onTimelineSynced}
              />
            ))
          )}
        </Column>
        <Column
          title="Done"
          hint="Completed"
          count={done.length}
          isDropTarget={dropTarget === "done"}
          onDragOverBody={handleDragOver("done")}
          onDragLeaveBody={handleDragLeave}
          onDropBody={handleDrop("done")}
        >
          {done.length === 0 ? (
            <p className="pointer-events-none text-xs text-zinc-600">Drop completed work here.</p>
          ) : (
            done.map((t) => (
              <TaskCard
                key={t.id}
                task={t}
                projectId={projectId}
                highlighted={highlightedTaskId === t.id}
                onDragEnd={clearDropTarget}
                onTimelineSynced={onTimelineSynced}
              />
            ))
          )}
        </Column>
      </div>
    </section>
  );
}
