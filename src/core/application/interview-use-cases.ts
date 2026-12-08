import { DomainError, ModelError, SessionNotFoundError } from "../domain/errors";
import type { InterviewEvent } from "../domain/events";
import {
  addAnswer,
  addEvaluation,
  addQuestion,
  scorecard,
  validateConfig,
  type InterviewConfig,
  type InterviewSession,
} from "../domain/interview";
import { scoreGrade, type ScoredGrade } from "../domain/rubric";
import type { GetInterview, StartInterview, SubmitAnswer } from "../ports/inbound";
import type { InterviewerModel, SessionRepository } from "../ports/outbound";

export interface Deps {
  model: InterviewerModel;
  sessions: SessionRepository;
  newId?: () => string;
  now?: () => Date;
}

/** Streams a new question and persists it. Shared by start and submit. */
async function* askNextQuestion(deps: Deps, session: InterviewSession): AsyncGenerator<InterviewEvent, InterviewSession> {
  const index = session.turns.length;
  yield { type: "question_start", index };
  let question = "";
  for await (const delta of deps.model.streamQuestion(session.config, session.turns)) {
    question += delta;
    yield { type: "question_delta", text: delta };
  }
  if (!question.trim()) throw new ModelError("The interviewer produced an empty question.");
  const next = addQuestion(session, question);
  await deps.sessions.save(next);
  yield { type: "question_end", index };
  return next;
}

/** Grades with one retry if the grade does not satisfy the rubric contract. */
async function gradeWithRetry(deps: Deps, config: InterviewConfig, turn: { question: string; answer: string }): Promise<ScoredGrade> {
  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      return scoreGrade(await deps.model.gradeAnswer(config, turn));
    } catch (error) {
      if (error instanceof DomainError) throw error; // provider errors: don't retry here
      lastError = error;
    }
  }
  throw new ModelError(`The grader returned an invalid rubric grade: ${(lastError as Error)?.message ?? "unknown"}`);
}

/** Converts thrown errors into a terminal error event so the stream always ends cleanly. */
async function* guarded(gen: AsyncGenerator<InterviewEvent>): AsyncGenerator<InterviewEvent> {
  try {
    yield* gen;
  } catch (error) {
    if (error instanceof DomainError) {
      yield { type: "error", code: error.code, message: error.message, retryable: error instanceof ModelError && error.retryable };
    } else {
      console.error(error);
      yield { type: "error", code: "INTERNAL", message: "Something went wrong.", retryable: true };
    }
  }
}

export class StartInterviewUseCase implements StartInterview {
  constructor(private readonly deps: Deps) {}

  execute(input: Partial<InterviewConfig>): AsyncGenerator<InterviewEvent> {
    const deps = this.deps;
    return guarded(
      (async function* () {
        const config = validateConfig(input);
        let session: InterviewSession = {
          id: (deps.newId ?? (() => crypto.randomUUID()))(),
          config,
          turns: [],
          status: "asking",
          createdAt: (deps.now?.() ?? new Date()).toISOString(),
        };
        await deps.sessions.save(session);
        yield { type: "session", session };
        session = yield* askNextQuestion(deps, session);
        yield { type: "session", session };
      })(),
    );
  }
}

export class SubmitAnswerUseCase implements SubmitAnswer {
  constructor(private readonly deps: Deps) {}

  execute({ sessionId, answer }: { sessionId: string; answer: string }): AsyncGenerator<InterviewEvent> {
    const deps = this.deps;
    return guarded(
      (async function* () {
        const existing = await deps.sessions.get(sessionId);
        if (!existing) throw new SessionNotFoundError("Interview not found or expired.");

        let session = addAnswer(existing, answer);
        await deps.sessions.save(session);
        const turn = session.turns.at(-1)!;
        const qa = { question: turn.question, answer: turn.answer! };

        // 1. Rubric grade (structured, validated in the domain)
        const grade = await gradeWithRetry(deps, session.config, qa);
        yield { type: "grade", index: turn.index, grade };

        // 2. Feedback, streamed word by word
        let feedback = "";
        for await (const delta of deps.model.streamFeedback(session.config, qa, grade)) {
          feedback += delta;
          yield { type: "feedback_delta", text: delta };
        }
        session = addEvaluation(session, grade, feedback);
        await deps.sessions.save(session);
        yield { type: "feedback_end", index: turn.index };

        // 3. Next question or final scorecard
        if (session.status === "completed") {
          yield { type: "session", session };
          yield { type: "completed", scorecard: scorecard(session) };
          return;
        }
        session = yield* askNextQuestion(deps, session);
        yield { type: "session", session };
      })(),
    );
  }
}

export class GetInterviewUseCase implements GetInterview {
  constructor(private readonly sessions: SessionRepository) {}
  async execute(sessionId: string) {
    const s = await this.sessions.get(sessionId);
    if (!s) throw new SessionNotFoundError("Interview not found or expired.");
    return s;
  }
}
