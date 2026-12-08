import type { InterviewSession, Scorecard } from "./interview";
import type { ScoredGrade } from "./rubric";

/** Everything the server streams to the browser, one JSON object per line. */
export type InterviewEvent =
  | { type: "session"; session: InterviewSession }
  | { type: "question_start"; index: number }
  | { type: "question_delta"; text: string }
  | { type: "question_end"; index: number }
  | { type: "grade"; index: number; grade: ScoredGrade }
  | { type: "feedback_delta"; text: string }
  | { type: "feedback_end"; index: number }
  | { type: "completed"; scorecard: Scorecard }
  | { type: "error"; code: string; message: string; retryable: boolean };
