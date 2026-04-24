import { defineConfig } from "drizzle-kit";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const raw = process.env.DATABASE_URL ?? "file:./data/ontrack.db";
const pathPart = raw.replace(/^file:/, "");
const url = pathToFileURL(resolve(process.cwd(), pathPart)).href;

export default defineConfig({
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dialect: "turso",
  dbCredentials: {
    url,
  },
});
