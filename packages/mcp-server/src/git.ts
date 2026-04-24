import { execFile } from "node:child_process";
import { promisify } from "node:util";

const exec = promisify(execFile);

export interface GitCommit {
  sha: string;
  author: string;
  email: string;
  date: string;
  subject: string;
  filesChanged: number;
  insertions: number;
  deletions: number;
}

const FORMAT = "%H%x1f%an%x1f%ae%x1f%aI%x1f%s";

export async function getRecentCommits(repoPath: string, since: string): Promise<GitCommit[]> {
  const { stdout } = await exec(
    "git",
    ["log", `--since=${since}`, `--pretty=format:${FORMAT}`, "--shortstat"],
    { cwd: repoPath, maxBuffer: 10 * 1024 * 1024 }
  );

  const commits: GitCommit[] = [];
  const blocks = stdout.split(/\n(?=[0-9a-f]{7,40}\x1f)/);

  for (const block of blocks) {
    const trimmed = block.trim();
    if (!trimmed) continue;

    const lines = trimmed.split("\n");
    const headerLine = lines[0];
    if (!headerLine) continue;
    const parts = headerLine.split("\x1f");
    if (parts.length < 5) continue;
    const [sha, author, email, date, subject] = parts as [string, string, string, string, string];

    let filesChanged = 0;
    let insertions = 0;
    let deletions = 0;

    const stat = lines.slice(1).join(" ");
    const fcMatch = stat.match(/(\d+) files? changed/);
    const inMatch = stat.match(/(\d+) insertions?\(\+\)/);
    const delMatch = stat.match(/(\d+) deletions?\(-\)/);
    if (fcMatch?.[1]) filesChanged = parseInt(fcMatch[1], 10);
    if (inMatch?.[1]) insertions = parseInt(inMatch[1], 10);
    if (delMatch?.[1]) deletions = parseInt(delMatch[1], 10);

    commits.push({ sha, author, email, date, subject, filesChanged, insertions, deletions });
  }

  return commits;
}

export async function getCurrentBranch(repoPath: string): Promise<string> {
  const { stdout } = await exec("git", ["rev-parse", "--abbrev-ref", "HEAD"], { cwd: repoPath });
  return stdout.trim();
}

export async function getStatus(repoPath: string): Promise<string> {
  const { stdout } = await exec("git", ["status", "--short"], { cwd: repoPath });
  return stdout.trim();
}
