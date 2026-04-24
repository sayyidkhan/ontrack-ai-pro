import type { ActivityRow } from "../db/schema";
import { config } from "../config";
import { anthropic, MODEL } from "./client";

const SYSTEM = `You are OnTrack AI's activity summariser. You convert raw developer activity (commits, PRs, file edits, task changes) into a concise daily changelog.

Always output:
- One sentence per meaningful theme of work
- Mention which task it likely belongs to if obvious
- Surface emerging blockers if you detect them
- Plain text. No markdown headers. No emojis.`;

export async function summariseActivities(activities: ActivityRow[]): Promise<string> {
  if (activities.length === 0) {
    return config.MOCK_AI ? "No activity recorded (mock mode)." : "No activity recorded.";
  }

  if (config.MOCK_AI) {
    const kinds = [...new Set(activities.map((a) => a.kind))].join(", ");
    const latest = activities[0];
    return (
      `Mock summary: ${activities.length} event(s) [${kinds}]. ` +
      `Latest (${latest?.occurredAt ?? "?"}): ${latest?.summary ?? "n/a"}.`
    );
  }

  const compact = activities.map((a) => ({
    when: a.occurredAt,
    who: a.actor,
    kind: a.kind,
    ref: a.ref,
    summary: a.summary,
  }));

  const response = await anthropic.messages.create({
    model: MODEL,
    max_tokens: 800,
    system: SYSTEM,
    messages: [
      {
        role: "user",
        content: `Summarise this activity:\n\n${JSON.stringify(compact, null, 2)}`,
      },
    ],
  });

  const text = response.content
    .filter((b): b is Extract<typeof b, { type: "text" }> => b.type === "text")
    .map((b) => b.text)
    .join("\n")
    .trim();

  return text || "No activity recorded.";
}
