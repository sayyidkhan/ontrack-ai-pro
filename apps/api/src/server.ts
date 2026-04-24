import { Hono } from "hono";
import { serve } from "@hono/node-server";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import { config } from "./config";
import { projectsRoute } from "./routes/projects";
import { activitiesRoute } from "./routes/activities";
import { tasksRoute } from "./routes/tasks";

const app = new Hono();

app.use("*", logger());
app.use(
  "*",
  cors({
    origin: (origin) => {
      if (!origin) return config.WEB_ORIGIN;
      if (origin === config.WEB_ORIGIN) return origin;
      try {
        const u = new URL(origin);
        if (u.hostname === "localhost" || u.hostname === "127.0.0.1") return origin;
      } catch {
        /* ignore */
      }
      return config.WEB_ORIGIN;
    },
    allowMethods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allowHeaders: ["Content-Type", "Authorization"],
  })
);

app.get("/health", (c) => c.json({ ok: true, ts: new Date().toISOString() }));

app.route("/api/projects", projectsRoute);
app.route("/api/activities", activitiesRoute);
app.route("/api/tasks", tasksRoute);

app.onError((err, c) => {
  console.error("[api] error:", err);
  return c.json({ error: err.message ?? "internal_error" }, 500);
});

if (config.MOCK_AI) {
  console.log("[api] MOCK_AI on — Anthropic disabled; timeline text is deterministic demo output.");
}

serve(
  {
    fetch: app.fetch,
    port: config.API_PORT,
    hostname: config.API_HOST,
  },
  (info) => {
    console.log(`[api] listening on http://${info.address}:${info.port}`);
  }
);

export type AppType = typeof app;
