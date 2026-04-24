import type { ProjectStatus } from "@ontrack/shared";
import { cn } from "../lib/cn";

const STYLES: Record<ProjectStatus, string> = {
  on_track: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  at_risk: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  off_track: "bg-red-500/15 text-red-300 border-red-500/30",
};

const LABELS: Record<ProjectStatus, string> = {
  on_track: "On track",
  at_risk: "At risk",
  off_track: "Off track",
};

export function StatusBadge({
  status,
  highlight,
}: {
  status: ProjectStatus;
  /** Brief emphasis when status or forecast just refreshed */
  highlight?: boolean;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium border transition-shadow duration-300",
        STYLES[status],
        highlight && "ring-2 ring-blue-400/50 ring-offset-2 ring-offset-zinc-950 shadow-[0_0_20px_-4px_rgba(96,165,250,0.5)]"
      )}
    >
      {LABELS[status]}
    </span>
  );
}
