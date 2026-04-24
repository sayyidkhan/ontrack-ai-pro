export function formatDateShort(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function formatDateRange(fromIso: string, toIso: string): string {
  return `${formatDateShort(fromIso)} → ${formatDateShort(toIso)}`;
}

/** Length in whole days between two ISO timestamps (inclusive-friendly). */
export function calendarDaysBetween(fromIso: string, toIso: string): number {
  const ms = new Date(toIso).getTime() - new Date(fromIso).getTime();
  return Math.max(0, Math.round(ms / (24 * 60 * 60 * 1000)));
}
