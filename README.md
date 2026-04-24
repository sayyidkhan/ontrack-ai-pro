# OnTrack AI

A self-updating execution intelligence system that captures developer activity passively (via MCP), reasons about it with Claude, and continuously recomputes project timelines.

See [`docs/project-vision.md`](docs/project-vision.md) for the full product vision.

## Stack

| Layer | Choice |
|---|---|
| Frontend | Vite + React 19 + TypeScript + Tailwind v4 + TanStack Query + Recharts |
| Backend | Hono on Node 20+ + Drizzle ORM + SQLite via [`@libsql/client`](https://github.com/tursodatabase/libsql-client-ts) (local `file:` DB, no `better-sqlite3`) |
| AI | Anthropic Claude (`@anthropic-ai/sdk`) — optional; **`MOCK_AI=true` (default)** uses deterministic demo text with no API calls |
| MCP | `@modelcontextprotocol/sdk` (TypeScript), exposes git activity tools |
| Shared | `zod` schemas in `packages/shared` |
| Monorepo | npm workspaces |

No Next.js. No SSR. SPA frontend talks to a thin Hono API; the API does the LLM + timeline computation.

## Layout

```
ontrack-ai-pro/
├── apps/
│   ├── api/                  # Hono backend
│   └── web/                  # Vite + React SPA
├── packages/
│   ├── shared/               # Zod schemas + shared TS types
│   └── mcp-server/           # MCP server (git activity tools)
├── docs/
│   └── project-vision.md
├── .env.example
└── package.json              # workspace root
```

## Setup

```bash
# 1. Install
npm install

# 2. Configure
cp .env.example .env
#   then edit .env and set ANTHROPIC_API_KEY=sk-ant-...

# 3. Initialise the database
npm run db:push

# 4. Seed a demo project
npm --workspace @ontrack/api run db:seed
```

## Run (dev)

Run everything in parallel:

```bash
npm run dev
```

Or individually:

```bash
npm run dev:api    # http://127.0.0.1:3001
npm run dev:web    # http://localhost:5173
npm run dev:mcp    # MCP server over stdio
```

The web dev server proxies `/api/*` to the API, so use whatever URL Vite prints (`http://localhost:5173`, or `5174` if 5173 is busy). The API allows CORS from any `localhost` / `127.0.0.1` port in dev.

## Hooking the MCP server into Cursor / Claude Desktop

After `npm install`, point your MCP client at the MCP server. Example for Cursor's `mcp.json`:

```json
{
  "mcpServers": {
    "ontrack": {
      "command": "node",
      "args": [
        "C:/Users/fl-sayyid.khan/Personal/fiftynine/ontrack-ai-pro/packages/mcp-server/dist/index.js"
      ],
      "env": {
        "MCP_WATCH_REPO": "C:/path/to/the/repo/you/want/to/track"
      }
    }
  }
}
```

Build first with `npm run build:mcp`, or use `tsx` directly during development.

The MCP server exposes:
- `git_recent_commits(since)` — recent commits with shortstat
- `git_branch()` — current branch
- `git_status()` — working tree status

The Claude/Cursor client calls these tools and POSTs results to `POST /api/activities` to populate the activity timeline.

## Demo flow

1. Seed the demo project (`db:seed`).
2. Open the web app and select **Hackathon Demo Project**.
3. Click **Recompute timeline** — Claude reasons about the (empty) state.
4. POST a few simulated activities and mark a couple of tasks `done`:
   ```bash
   curl -X POST http://127.0.0.1:3001/api/activities -H "Content-Type: application/json" -d '{
     "projectId": "<id from sidebar>",
     "kind": "git_commit",
     "actor": "demo-dev",
     "occurredAt": "2026-04-24T10:00:00Z",
     "ref": "abc123",
     "summary": "feat(auth): wire up JWT middleware",
     "payload": {},
     "taskId": null
   }'
   ```
5. Click **Recompute** again — see the narrative, deviations, and recommendations update.

## Useful scripts

| Script | What |
|---|---|
| `npm run dev` | Run api + web + mcp in parallel |
| `npm run build` | Build all workspaces |
| `npm run typecheck` | Typecheck everything |
| `npm run db:push` | Apply Drizzle schema to SQLite |
| `npm run db:studio` | Open Drizzle Studio |

## Troubleshooting

### Database / `npm run db:push` errors after pulling changes

The API uses **libSQL** with a normal SQLite file (`DATABASE_URL`, default `file:./data/ontrack.db` under `apps/api`). After dependency changes, run **`npm install`** at the repo root, then **`npm run db:push`** again. You should **not** need `npm rebuild` for SQLite anymore (the old `better-sqlite3` native addon was removed to avoid Windows file locks and Node ABI mismatches).

### `UNABLE_TO_GET_ISSUER_CERT_LOCALLY` / Anthropic `APIConnectionError` on recompute

This is **not** “the firewall blocked the port” in the usual sense. The request usually **reaches** the network, but **Node cannot verify the HTTPS certificate** for `api.anthropic.com`. Typical causes:

- **Corporate SSL inspection** (proxy decrypts TLS and re-signs with an internal CA). Fix: install your IT root CA and set **`NODE_EXTRA_CA_CERTS`** to that PEM file (see `.env.example`), then restart the API.
- **Antivirus HTTPS scanning** — same idea; trust the vendor CA or disable scanning for dev.

**Temporary dev-only workaround** (insecure): set **`ANTHROPIC_TLS_INSECURE_DEV=true`** in `.env`. The API logs a warning. Prefer `NODE_EXTRA_CA_CERTS` instead.

**Do not run `npm audit fix --force`** casually — it can **downgrade `drizzle-kit`** to `0.18.x`, where `drizzle-kit push` does not exist. This repo pins `drizzle-kit@0.31.10` in `apps/api/package.json`.

## Want to switch to Bun later?

Two changes:
1. Install Bun, then `bun install` at the root.
2. In `apps/api/src/server.ts`, swap `@hono/node-server`'s `serve` for `Bun.serve({ fetch: app.fetch, port })`.
3. Replace `tsx watch` with `bun --watch` in `package.json` scripts.

Hono code itself doesn't change.
