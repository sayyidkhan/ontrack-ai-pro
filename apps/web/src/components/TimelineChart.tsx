import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from "recharts";
import type { TimelineSnapshot } from "@ontrack/shared";

export function TimelineChart({
  snapshots,
  plannedEnd,
}: {
  snapshots: TimelineSnapshot[];
  plannedEnd: string;
}) {
  const data = [...snapshots]
    .sort((a, b) => +new Date(a.computedAt) - +new Date(b.computedAt))
    .map((s) => ({
      x: new Date(s.computedAt).toLocaleDateString(),
      predicted: +new Date(s.predictedEndDate),
      daysOff: s.daysOffPlan,
    }));

  if (data.length === 0) {
    return (
      <div className="text-sm text-zinc-500 py-8 text-center">
        No snapshots yet. Click <span className="text-zinc-300">Recompute</span> above.
      </div>
    );
  }

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer>
        <LineChart data={data} margin={{ top: 8, right: 8, left: 8, bottom: 8 }}>
          <XAxis dataKey="x" stroke="#71717a" fontSize={11} />
          <YAxis
            stroke="#71717a"
            fontSize={11}
            tickFormatter={(v) =>
              new Date(v).toLocaleDateString(undefined, { month: "short", day: "numeric" })
            }
          />
          <Tooltip
            contentStyle={{
              background: "#18181b",
              border: "1px solid #3f3f46",
              borderRadius: 8,
              fontSize: 12,
            }}
            labelStyle={{ color: "#a1a1aa" }}
            formatter={(v: number) => new Date(v).toLocaleDateString()}
          />
          <ReferenceLine
            y={+new Date(plannedEnd)}
            stroke="#a1a1aa"
            strokeDasharray="4 4"
            label={{ value: "Planned", fill: "#a1a1aa", fontSize: 11, position: "right" }}
          />
          <Line
            type="monotone"
            dataKey="predicted"
            stroke="#60a5fa"
            strokeWidth={2}
            dot={{ r: 3 }}
            name="Predicted end"
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
