import Anthropic from "@anthropic-ai/sdk";
import { Agent, fetch as undiciFetch } from "undici";
import { config } from "../config";

const insecureAgent = !config.MOCK_AI && config.ANTHROPIC_TLS_INSECURE_DEV
  ? new Agent({ connect: { rejectUnauthorized: false } })
  : null;

if (insecureAgent) {
  console.warn(
    "[api] ANTHROPIC_TLS_INSECURE_DEV is enabled — TLS certificate verification is disabled for Anthropic. " +
      "Use only on a trusted dev machine; prefer NODE_EXTRA_CA_CERTS with your corporate root CA."
  );
}

export const anthropic = new Anthropic({
  apiKey: config.MOCK_AI ? "sk-ant-mock-not-used" : config.ANTHROPIC_API_KEY,
  ...(insecureAgent
    ? {
        fetch: (url: Parameters<typeof fetch>[0], init?: Parameters<typeof fetch>[1]) =>
          undiciFetch(url as Parameters<typeof undiciFetch>[0], {
            ...(init as object),
            dispatcher: insecureAgent,
          }),
      }
    : {}),
});

export const MODEL = config.ANTHROPIC_MODEL;
