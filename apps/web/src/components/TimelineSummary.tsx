import type { Project, TimelineSnapshot } from "@ontrack/shared";
import { useEffect, useRef, useState } from "react";
import { calendarDaysBetween, formatDateRange, formatDateShort } from "../lib/formatDate";
import { cn } from "../lib/cn";

type RowBaseline = {
  completedTasks: number;
  totalTasks: number;
  predictedEnd: string | null;
  daysOff: number | null;
  velocity: number | null;
  status: TimelineSnapshot["status"] | null;
};

export function TimelineSummary({
  project,
  snapshot,
  completedTasks,
  totalTasks,
  syncGeneration = 0,
}: {
  project: Project;
  snapshot: TimelineSnapshot | null;
  completedTasks: number;
  totalTasks: number;
  /** Increment after timeline data has been refetched so changed rows can flash. */
  syncGeneration?: number;
}) {
  const nowIso = new Date().toISOString();
  const planDays = calendarDaysBetween(project.plannedStartDate, project.plannedEndDate);
  const elapsedDays = calendarDaysBetween(project.plannedStartDate, nowIso);

  const predictedEnd = snapshot?.predictedEndDate;
  const predictedRange =
    predictedEnd != null
      ? formatDateRange(project.plannedStartDate, predictedEnd)
      : null;
  const predictedHint =
    snapshot != null
      ? snapshot.daysOffPlan > 0.05
        ? `${snapshot.daysOffPlan.toFixed(1)} calendar days after planned end`
        : snapshot.daysOffPlan < -0.05
          ? `${Math.abs(snapshot.daysOffPlan).toFixed(1)} calendar days before planned end`
          : "Aligned with planned end"
      : "Run Recompute timeline to generate a forecast";

  const baselineRef = useRef<RowBaseline | null>(null);
  const lastProcessedGenRef = useRef(0);
  const [rowUpdated, setRowUpdated] = useState({ actual: false, predicted: false });
  const [panelFlash, setPanelFlash] = useState(false);
  const [showRowChangeHint, setShowRowChangeHint] = useState(false);

  useEffect(() => {
    const next: RowBaseline = {
      completedTasks,
      totalTasks,
      predictedEnd: snapshot?.predictedEndDate ?? null,
      daysOff: snapshot?.daysOffPlan ?? null,
      velocity: snapshot?.velocityTasksPerDay ?? null,
      status: snapshot?.status ?? null,
    };

    if (baselineRef.current === null) {
      baselineRef.current = next;
      lastProcessedGenRef.current = syncGeneration;
      return;
    }

    if (syncGeneration === lastProcessedGenRef.current) return;

    lastProcessedGenRef.current = syncGeneration;
    const prev = baselineRef.current;
    const actualChanged =
      prev.completedTasks !== next.completedTasks || prev.totalTasks !== next.totalTasks;
    const predictedChanged =
      prev.predictedEnd !== next.predictedEnd ||
      prev.status !== next.status ||
      prev.velocity !== next.velocity ||
      (prev.daysOff == null) !== (next.daysOff == null) ||
      (prev.daysOff != null &&
        next.daysOff != null &&
        Math.abs(prev.daysOff - next.daysOff) > 0.005);

    baselineRef.current = next;

    if (actualChanged || predictedChanged) {
      setRowUpdated({ actual: actualChanged, predicted: predictedChanged });
      setPanelFlash(true);
      setShowRowChangeHint(true);
      const t = window.setTimeout(() => {
        setRowUpdated({ actual: false, predicted: false });
        setPanelFlash(false);
        setShowRowChangeHint(false);
      }, 2300);
      return () => window.clearTimeout(t);
    }

    setRowUpdated({ actual: false, predicted: false });
    setShowRowChangeHint(false);
    setPanelFlash(true);
    const t2 = window.setTimeout(() => setPanelFlash(false), 1200);
    return () => window.clearTimeout(t2);
  }, [syncGeneration, completedTasks, totalTasks, snapshot]);

  return (
    <div
      className={cn(
        "rounded-xl border border-zinc-800 bg-zinc-900/40 p-4 transition-[border-color] duration-300",
        panelFlash && "ontrack-timeline-panel-flash"
      )}
    >
      <div className="mb-4 flex items-center justify-between gap-2">
        <div className="text-xs font-medium uppercase tracking-wider text-zinc-500">Timelines</div>
        {showRowChangeHint && (
          <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-emerald-400/90">
            Values changed
          </span>
        )}
      </div>
      <div className="space-y-0 divide-y divide-zinc-800/80">
        <div className="flex flex-col gap-1 py-3 first:pt-0 sm:flex-row sm:items-baseline sm:gap-8">
          <div className="shrink-0 text-xs font-medium uppercase tracking-wider text-zinc-400 sm:w-40">
            Plan timeline
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-sm font-medium text-zinc-100">
              {formatDateRange(project.plannedStartDate, project.plannedEndDate)}
            </div>
            <div className="mt-0.5 text-xs text-zinc-500">
              {planDays} day window · original commitment
            </div>
          </div>
        </div>

        <div
          className={cn(
            "flex flex-col gap-1 py-3 sm:flex-row sm:items-baseline sm:gap-8",
            rowUpdated.actual && "ontrack-row-updated -mx-1 px-1 sm:-mx-2 sm:px-2"
          )}
        >
          <div className="shrink-0 text-xs font-medium uppercase tracking-wider text-zinc-400 sm:w-40">
            Actual timeline
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-sm font-medium text-zinc-100">
              {formatDateShort(project.plannedStartDate)} → {formatDateShort(nowIso)} (today)
            </div>
            <div className="mt-0.5 text-xs text-zinc-500">
              {elapsedDays} days since plan start · {completedTasks} / {totalTasks} tasks done
            </div>
          </div>
        </div>

        <div
          className={cn(
            "flex flex-col gap-1 py-3 sm:flex-row sm:items-baseline sm:gap-8",
            rowUpdated.predicted && "ontrack-row-updated -mx-1 px-1 sm:-mx-2 sm:px-2"
          )}
        >
          <div className="shrink-0 text-xs font-medium uppercase tracking-wider text-zinc-400 sm:w-40">
            Predicted timeline
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-sm font-medium text-zinc-100">
              {predictedRange ?? "—"}
            </div>
            <div className="mt-0.5 text-xs text-zinc-500">{predictedHint}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
