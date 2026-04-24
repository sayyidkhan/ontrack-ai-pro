import { z } from "zod";

export const ProjectStatus = z.enum(["on_track", "at_risk", "off_track"]);
export type ProjectStatus = z.infer<typeof ProjectStatus>;

export const DeviationKind = z.enum([
  "scope_increase",
  "scope_decrease",
  "velocity_drop",
  "velocity_gain",
  "blocker",
  "downtime",
]);
export type DeviationKind = z.infer<typeof DeviationKind>;

/** LLMs often return date-only; keep lenient and normalize in the API if needed. */
export const DeviationSchema = z.object({
  kind: DeviationKind,
  magnitude: z.string().describe("Human-readable magnitude, e.g. '+30%'"),
  explanation: z.string(),
  detectedAt: z.string().min(1),
});
export type Deviation = z.infer<typeof DeviationSchema>;

export const RecommendationKind = z.enum([
  "extend_timeline",
  "reduce_scope",
  "reallocate_resources",
  "parallelize",
  "investigate_blocker",
]);

const confidenceFromModel = z.union([z.number(), z.string()]).transform((v) => {
  const n = typeof v === "string" ? Number.parseFloat(v) : v;
  if (Number.isNaN(n)) return 0.5;
  return Math.min(1, Math.max(0, n));
});

export const RecommendationSchema = z.object({
  kind: RecommendationKind,
  title: z.string(),
  detail: z.string(),
  confidence: confidenceFromModel,
});
export type Recommendation = z.infer<typeof RecommendationSchema>;

/** LLM reasoning payload before persisting a timeline snapshot */
export const ReasoningOutputSchema = z.object({
  narrative: z.string(),
  deviations: z.array(DeviationSchema),
  recommendations: z.array(RecommendationSchema),
});
export type ReasoningOutput = z.infer<typeof ReasoningOutputSchema>;

export const TimelineSnapshotSchema = z.object({
  id: z.string(),
  projectId: z.string(),
  computedAt: z.string().datetime(),
  status: ProjectStatus,
  predictedEndDate: z.string().datetime(),
  daysOffPlan: z.number().describe("Negative = ahead, positive = behind"),
  velocityTasksPerDay: z.number(),
  scopeDelta: z.number().describe("Net tasks added since baseline"),
  deviations: z.array(DeviationSchema),
  recommendations: z.array(RecommendationSchema),
  narrative: z.string().describe("AI-generated explanation of current state"),
});
export type TimelineSnapshot = z.infer<typeof TimelineSnapshotSchema>;
