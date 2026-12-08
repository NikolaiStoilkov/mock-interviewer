import type { InterviewConfig, InterviewSession, Turn } from "../domain/interview";
import type { ScoredGrade } from "../domain/rubric";

/** The LLM side of the interview. Text methods stream token deltas. */
export interface InterviewerModel {
  /** Next question, given the conversation so far (multi-turn). */
  streamQuestion(config: InterviewConfig, previousTurns: Turn[]): AsyncIterable<string>;
  /** Rubric grade for one answer. Returned unvalidated; the core validates it. */
  gradeAnswer(config: InterviewConfig, turn: Required<Pick<Turn, "question" | "answer">>): Promise<unknown>;
  /** Coaching feedback explaining the grade. */
  streamFeedback(config: InterviewConfig, turn: Required<Pick<Turn, "question" | "answer">>, grade: ScoredGrade): AsyncIterable<string>;
}

export interface SessionRepository {
  get(id: string): Promise<InterviewSession | null>;
  save(session: InterviewSession): Promise<void>;
}
