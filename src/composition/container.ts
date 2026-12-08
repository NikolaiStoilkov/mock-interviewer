import { ClaudeInterviewerModel } from "@/adapters/outbound/claude-interviewer-model";
import { InMemorySessionRepository } from "@/adapters/outbound/in-memory-session-repository";
import { ScriptedInterviewerModel } from "@/adapters/outbound/scripted-interviewer-model";
import {
  GetInterviewUseCase,
  StartInterviewUseCase,
  SubmitAnswerUseCase,
} from "@/core/application/interview-use-cases";
import type { InterviewerModel } from "@/core/ports/outbound";

function build() {
  const model: InterviewerModel =
    process.env.INTERVIEWER_MODEL === "scripted"
      ? new ScriptedInterviewerModel()
      : new ClaudeInterviewerModel(process.env.CLAUDE_MODEL || undefined);
  const sessions = new InMemorySessionRepository();
  const deps = { model, sessions };
  return {
    startInterview: new StartInterviewUseCase(deps),
    submitAnswer: new SubmitAnswerUseCase(deps),
    getInterview: new GetInterviewUseCase(sessions),
  };
}

// Survive Next.js dev hot reloads so in-memory sessions are not lost on every edit.
const g = globalThis as unknown as { __interviewContainer?: ReturnType<typeof build> };
export const container = () => (g.__interviewContainer ??= build());
