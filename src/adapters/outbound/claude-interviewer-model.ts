import Anthropic, { CredentialsError } from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { ModelError } from "@/core/domain/errors";
import type { InterviewConfig, Turn } from "@/core/domain/interview";
import { RubricGradeSchema, type ScoredGrade } from "@/core/domain/rubric";
import type { InterviewerModel } from "@/core/ports/outbound";
import {
  coachUserMessage,
  COACH_SYSTEM,
  GRADER_SYSTEM,
  graderUserMessage,
  interviewerMessages,
  interviewerSystem,
} from "./interviewer-prompts";

/** Server-side fallback: if the model declines on policy grounds, the API retries on its default fallback model. */
const FALLBACK = () => ({ betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const });

export class ClaudeInterviewerModel implements InterviewerModel {
  private readonly client: Anthropic;

  constructor(
    private readonly model = "claude-opus-5-5",
    client?: Anthropic,
  ) {
    this.client = client ?? new Anthropic();
  }

  streamQuestion(config: InterviewConfig, previousTurns: Turn[]): AsyncIterable<string> {
    return this.streamText({
      system: interviewerSystem(config),
      messages: interviewerMessages(previousTurns),
      effort: "medium",
    });
  }

  async gradeAnswer(config: InterviewConfig, turn: { question: string; answer: string }): Promise<unknown> {
    try {
      const response = await this.client.beta.messages.parse({
        model: this.model,
        max_tokens: 16000,
        ...FALLBACK(),
        output_config: { effort: "medium", format: betaZodOutputFormat(RubricGradeSchema) },
        system: [{ type: "text", text: GRADER_SYSTEM, cache_control: { type: "ephemeral" } }],
        messages: [{ role: "user", content: graderUserMessage(config, turn.question, turn.answer) }],
      });
      if (response.stop_reason === "refusal") throw new ModelError("The grader declined to grade this answer.", false);
      return response.parsed_output;
    } catch (error) {
      throw mapError(error);
    }
  }

  streamFeedback(_config: InterviewConfig, turn: { question: string; answer: string }, grade: ScoredGrade): AsyncIterable<string> {
    return this.streamText({
      system: COACH_SYSTEM,
      messages: [{ role: "user", content: coachUserMessage(turn.question, turn.answer, grade) }],
      effort: "low",
    });
  }

  /** Streams text deltas; thinking blocks are not forwarded to the UI. */
  private async *streamText(args: {
    system: string;
    messages: Anthropic.Beta.BetaMessageParam[];
    effort: "low" | "medium";
  }): AsyncGenerator<string> {
    try {
      const stream = this.client.beta.messages.stream({
        model: this.model,
        max_tokens: 64000,
        ...FALLBACK(),
        output_config: { effort: args.effort },
        system: [{ type: "text", text: args.system, cache_control: { type: "ephemeral" } }],
        messages: args.messages,
      });
      for await (const event of stream) {
        if (event.type === "content_block_delta" && event.delta.type === "text_delta") yield event.delta.text;
      }
      const final = await stream.finalMessage();
      if (final.stop_reason === "refusal") throw new ModelError("The model declined to continue.", false);
    } catch (error) {
      throw mapError(error);
    }
  }
}

function mapError(error: unknown): Error {
  if (error instanceof ModelError) return error;
  console.error("[ClaudeInterviewerModel]", error);
  if (error instanceof CredentialsError) return new ModelError("No Claude credentials found. Run `ant auth login` or set ANTHROPIC_API_KEY, then restart the server.", false);
  if (error instanceof Anthropic.AuthenticationError) return new ModelError("Claude credentials are missing or invalid.", false);
  if (error instanceof Anthropic.RateLimitError) return new ModelError("Rate limited — wait a moment and retry.");
  if (error instanceof Anthropic.APIError) return new ModelError(`Model provider error (${error.status ?? "network"}).`);
  return error as Error;
}
