import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { z } from "zod";

/** Default true: demo works without Anthropic (corporate TLS, keys, etc.). Set MOCK_AI=false to use real API. */
const mockAi = z
  .string()
  .optional()
  .transform((v) => {
    if (v === undefined || v === "") return true;
    const s = v.toLowerCase();
    if (s === "0" || s === "false" || s === "no") return false;
    return s === "1" || s === "true" || s === "yes";
  });

const truthy = z
  .string()
  .optional()
  .transform((v) => v === "1" || v?.toLowerCase() === "true" || v?.toLowerCase() === "yes");

const ConfigSchema = z
  .object({
    MOCK_AI: mockAi,
    ANTHROPIC_API_KEY: z.string().optional().default(""),
    /** Prefer a dated model id from https://docs.anthropic.com/en/docs/about-claude/models */
    ANTHROPIC_MODEL: z.string().default("claude-sonnet-4-5-20250929"),
    /**
     * Dev-only when MOCK_AI=false: TLS escape hatch (`UNABLE_TO_GET_ISSUER_CERT_LOCALLY`).
     * Prefer NODE_EXTRA_CA_CERTS with your org root CA PEM.
     */
    ANTHROPIC_TLS_INSECURE_DEV: truthy.default("false"),
    API_PORT: z.coerce.number().int().positive().default(3001),
    API_HOST: z.string().default("127.0.0.1"),
    DATABASE_URL: z.string().default("file:./data/ontrack.db"),
    WEB_ORIGIN: z.string().default("http://localhost:5173"),
  })
  .superRefine((data, ctx) => {
    if (!data.MOCK_AI && !data.ANTHROPIC_API_KEY?.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "ANTHROPIC_API_KEY is required when MOCK_AI is false",
        path: ["ANTHROPIC_API_KEY"],
      });
    }
  });

export const config = ConfigSchema.parse(process.env);

/** Absolute path to the SQLite file (no `file:` prefix). */
const databasePathRelative = config.DATABASE_URL.replace(/^file:/, "");
export const databaseFilePath = resolve(process.cwd(), databasePathRelative);

/** `file:///...` URL for libSQL / Turso local file driver. */
export const libsqlUrl = pathToFileURL(databaseFilePath).href;
