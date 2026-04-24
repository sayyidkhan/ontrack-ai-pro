#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { getCurrentBranch, getRecentCommits, getStatus } from "./git";

const repoPath = process.env.MCP_WATCH_REPO ?? process.cwd();

const server = new McpServer({
  name: "ontrack-mcp",
  version: "0.0.1",
});

server.registerTool(
  "git_recent_commits",
  {
    title: "Get recent git commits",
    description:
      "Returns commits from the watched repository. Use this to capture passive developer activity.",
    inputSchema: {
      since: z
        .string()
        .default("24 hours ago")
        .describe("Git --since argument, e.g. '24 hours ago', '7 days ago', '2026-04-20'"),
    },
  },
  async ({ since }) => {
    const commits = await getRecentCommits(repoPath, since);
    return {
      content: [{ type: "text", text: JSON.stringify(commits, null, 2) }],
      structuredContent: { commits, count: commits.length, repoPath },
    };
  }
);

server.registerTool(
  "git_branch",
  {
    title: "Get current git branch",
    description: "Returns the currently checked-out branch name.",
    inputSchema: {},
  },
  async () => {
    const branch = await getCurrentBranch(repoPath);
    return {
      content: [{ type: "text", text: branch }],
      structuredContent: { branch, repoPath },
    };
  }
);

server.registerTool(
  "git_status",
  {
    title: "Get working tree status",
    description: "Returns short-format `git status` for the watched repo.",
    inputSchema: {},
  },
  async () => {
    const status = await getStatus(repoPath);
    return {
      content: [{ type: "text", text: status || "(clean)" }],
      structuredContent: { status, clean: status.length === 0, repoPath },
    };
  }
);

const transport = new StdioServerTransport();
await server.connect(transport);
console.error(`[ontrack-mcp] connected. watching: ${repoPath}`);
