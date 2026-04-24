import { z } from "zod";
import { config } from "../config";
import { anthropic, MODEL } from "./client";
import {
  DeviationKind,
  RecommendationKind,
  ReasoningOutputSchema,
  type ReasoningOutput,
} from "@ontrack/shared";

export type { ReasoningOutput };

const RawDeviation = z.object({
  kind: z.string(),
  magnitude: z.unknown(),
  explanation: z.unknown(),
  detectedAt: z.unknown(),
});

const RawRecommendation = z.object({
  kind: z.string(),
  title: z.unknown(),
  detail: z.unknown(),
  confidence: z.unknown(),
});

const RawReasoning = z.object({
  narrative: z.unknown(),
  deviations: z.array(RawDeviation).optional(),
  recommendations: z.array(RawRecommendation).optional(),
});

function asString(v: unknown, fallback: string): string {
  if (typeof v === "string" && v.length > 0) return v;
  if (typeof v === "number" && Number.isFinite(v)) return String(v);
  return fallback;
}

function normalizeReasoning(raw: z.infer<typeof RawReasoning>): ReasoningOutput {
  const narrative = asString(raw.narrative, "Execution state could not be summarised.");

  const deviations = (raw.deviations ?? []).map((d) => {
    const kindParsed = DeviationKind.safeParse(d.kind);
    const kind = kindParsed.success ? kindParsed.data : "blocker";
    return {
      kind,
      magnitude: asString(d.magnitude, "n/a"),
      explanation: asString(d.explanation, ""),
      detectedAt: (() => {
        const s = asString(d.detectedAt, "");
        if (!s) return new Date().toISOString();
        if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return `${s}T12:00:00.000Z`;
        return s;
      })(),
    };
  });

  const recommendations = (raw.recommendations ?? []).map((r) => {
    const kindParsed = RecommendationKind.safeParse(r.kind);
    const kind = kindParsed.success ? kindParsed.data : "investigate_blocker";
    let confidence = 0.5;
    if (typeof r.confidence === "number" && Number.isFinite(r.confidence)) {
      confidence = Math.min(1, Math.max(0, r.confidence));
    } else if (typeof r.confidence === "string") {
      const n = Number.parseFloat(r.confidence);
      if (!Number.isNaN(n)) confidence = Math.min(1, Math.max(0, n));
    }
    return {
      kind,
      title: asString(r.title, "Review plan"),
      detail: asString(r.detail, ""),
      confidence,
    };
  });

  return ReasoningOutputSchema.parse({
    narrative,
    deviations,
    recommendations,
  });
}

function mockReasoning(input: ReasoningInput): ReasoningOutput {
  const { metrics, project } = input;
  const now = new Date().toISOString();
  const slip = metrics.daysOffPlan;
  const narrative =
    `Mock AI (set MOCK_AI=false + ANTHROPIC_API_KEY for real Claude): "${project.name}" is at ` +
    `${metrics.completedTasks}/${metrics.totalTasks} tasks complete with velocity ` +
    `${metrics.velocityTasksPerDay} tasks/day. Scope delta vs baseline: ` +
    `${metrics.scopeDelta >= 0 ? "+" : ""}${metrics.scopeDelta}. ` +
    (slip <= 0.5
      ? `Forecast is on plan (${slip <= 0 ? "ahead by " + Math.abs(slip).toFixed(1) : "within " + slip.toFixed(1)} day(s)).`
      : `Forecast is about ${slip.toFixed(1)} day(s) after the planned end date.`);

  const deviations: ReasoningOutput["deviations"] = [];
  if (metrics.scopeDelta > 0) {
    deviations.push({
      kind: "scope_increase",
      magnitude: `+${metrics.scopeDelta} tasks`,
      explanation: "Task count is above the 5-task demo baseline.",
      detectedAt: now,
    });
  }
  if (slip > 0.5) {
    deviations.push({
      kind: "velocity_drop",
      magnitude: `${slip.toFixed(1)} days`,
      explanation: "Predicted end is later than planned given current completion rate.",
      detectedAt: now,
    });
  }

  const recommendations: ReasoningOutput["recommendations"] = [];
  if (slip > 1) {
    recommendations.push({
      kind: "extend_timeline",
      title: "Extend the delivery date",
      detail: `Slip is ~${slip.toFixed(1)} days; align stakeholders on a new target or cut scope.`,
      confidence: 0.78,
    });
  }
  if (metrics.scopeDelta > 0) {
    recommendations.push({
      kind: "reduce_scope",
      title: "Defer lowest-priority tasks",
      detail: "Reducing scope brings the forecast back toward the original window.",
      confidence: 0.66,
    });
  }
  if (recommendations.length === 0) {
    recommendations.push({
      kind: "parallelize",
      title: "Keep steady execution",
      detail: "Metrics look acceptable for the demo; continue shipping remaining tasks.",
      confidence: 0.55,
    });
  }

  return ReasoningOutputSchema.parse({ narrative, deviations, recommendations });
}

function extractJsonObject(text: string): unknown {
  const trimmed = text.trim();
  const fence = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = (fence?.[1] ?? trimmed).trim();
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start === -1 || end <= start) {
    throw new Error("Model did not return a JSON object");
  }
  return JSON.parse(candidate.slice(start, end + 1));
}

const SYSTEM = `You are OnTrack AI's execution reasoning engine.

Given:
- A project plan (planned tasks, planned end date)
- Computed metrics (current velocity, scope delta, days off plan)
- Recent activity summary

Return ONE JSON object only (no markdown, no code fences, no commentary) with this exact shape:
{
  "narrative": "1-3 sentence explanation of current execution state",
  "deviations": [
    {
      "kind": "scope_increase|scope_decrease|velocity_drop|velocity_gain|blocker|downtime",
      "magnitude": "human-readable, e.g. '+30%' or '2 days'",
      "explanation": "why this happened",
      "detectedAt": "ISO-8601 datetime preferred; date-only is ok"
    }
  ],
  "recommendations": [
    {
      "kind": "extend_timeline|reduce_scope|reallocate_resources|parallelize|investigate_blocker",
      "title": "short imperative",
      "detail": "1-2 sentences",
      "confidence": 0.0
    }
  ]
}

Rules:
- Use only the listed enum strings for "kind" fields.
- If on track, use empty arrays for deviations and recommendations.
- Be specific; cite numbers from the metrics.`;

export interface ReasoningInput {
  project: { name: string; plannedEndDate: string; plannedStartDate: string };
  metrics: {
    velocityTasksPerDay: number;
    scopeDelta: number;
    daysOffPlan: number;
    predictedEndDate: string;
    completedTasks: number;
    totalTasks: number;
  };
  activitySummary: string;
}

export async function reasonAboutExecution(input: ReasoningInput): Promise<ReasoningOutput> {
  if (config.MOCK_AI) {
    return mockReasoning(input);
  }

  const response = await anthropic.messages.create({
    model: MODEL,
    max_tokens: 1500,
    system: SYSTEM,
    messages: [{ role: "user", content: JSON.stringify(input, null, 2) }],
  });

  const text = response.content
    .filter((b): b is Extract<typeof b, { type: "text" }> => b.type === "text")
    .map((b) => b.text)
    .join("")
    .trim();

  if (!text) {
    throw new Error("Empty response from reasoning model");
  }

  const json = extractJsonObject(text);
  const raw = RawReasoning.parse(json);
  return normalizeReasoning(raw);
}
