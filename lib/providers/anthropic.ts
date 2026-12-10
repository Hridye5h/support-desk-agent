/**
 * The real provider: Claude via the official Anthropic SDK.
 *
 * Uses structured outputs (`messages.parse` with a zod schema) rather than
 * asking for JSON in the prompt and hoping. The API constrains the response to
 * the schema, so there is no brittle JSON-from-a-prose-string parsing to debug.
 *
 * Only reached when LLM_PROVIDER=ANTHROPIC and ANTHROPIC_API_KEY is set; the
 * dynamic import in lib/llm.ts keeps the SDK out of the bundle otherwise.
 */
import Anthropic from "@anthropic-ai/sdk";
import { ANTHROPIC_DEFAULT_MODEL } from "../config";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import {
  classificationSchema,
  draftSchema,
  LlmError,
  type Classification,
  type ClassifyInput,
  type DraftInput,
  type DraftResult,
  type LlmProvider,
} from "../llm";
import {
  CLASSIFY_SYSTEM,
  DRAFT_SYSTEM,
  classifyUserPrompt,
  draftUserPrompt,
} from "../agent/prompts";

// Overridable so a cost-conscious deployment can drop to a cheaper model
// without touching code. Default is the current flagship.
const MODEL = process.env.ANTHROPIC_MODEL ?? ANTHROPIC_DEFAULT_MODEL;

export function anthropicProvider(): LlmProvider {
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new LlmError(
      "LLM_PROVIDER=ANTHROPIC but ANTHROPIC_API_KEY is not set. Set the key, or use LLM_PROVIDER=MOCK.",
      "transport",
    );
  }

  // Zero-arg constructor: the SDK resolves credentials from the environment.
  const client = new Anthropic();

  return {
    name: "ANTHROPIC",

    async classify(input: ClassifyInput): Promise<Classification> {
      const message = await client.messages.parse({
        model: MODEL,
        max_tokens: 1024,
        system: CLASSIFY_SYSTEM,
        messages: [{ role: "user", content: classifyUserPrompt(input) }],
        output_config: {
          // Triage is a short labelling task; low effort is the right spend.
          effort: "low",
          format: zodOutputFormat(classificationSchema),
        },
      });

      if (message.stop_reason === "refusal") {
        throw new LlmError(
          `The model declined to classify this message (${message.stop_details?.category ?? "no category"}).`,
          "refusal",
        );
      }
      if (!message.parsed_output) {
        throw new LlmError("The model returned no parseable classification.", "invalid_output");
      }
      return message.parsed_output;
    },

    async draft(input: DraftInput): Promise<DraftResult> {
      const message = await client.messages.parse({
        model: MODEL,
        max_tokens: 4096,
        system: DRAFT_SYSTEM,
        messages: [{ role: "user", content: draftUserPrompt(input) }],
        output_config: {
          effort: "medium",
          format: zodOutputFormat(draftSchema),
        },
      });

      if (message.stop_reason === "refusal") {
        throw new LlmError(
          `The model declined to draft a reply (${message.stop_details?.category ?? "no category"}).`,
          "refusal",
        );
      }
      if (!message.parsed_output) {
        throw new LlmError("The model returned no parseable draft.", "invalid_output");
      }

      // Guard against a cited id the model invented: a citation that points at
      // no real chunk would silently pass the grounding eval as "cited".
      const allowed = new Set(input.chunks.map((chunk) => chunk.id));
      const citedChunkIds = message.parsed_output.citedChunkIds.filter((id) =>
        allowed.has(id),
      );

      return draftSchema.parse({ ...message.parsed_output, citedChunkIds });
    },
  };
}
