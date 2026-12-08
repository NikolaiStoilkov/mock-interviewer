import type { InterviewEvent } from "../domain/events";
import type { InterviewConfig, InterviewSession } from "../domain/interview";

export interface StartInterview {
  execute(config: Partial<InterviewConfig>): AsyncGenerator<InterviewEvent>;
}
export interface SubmitAnswer {
  execute(input: { sessionId: string; answer: string }): AsyncGenerator<InterviewEvent>;
}
export interface GetInterview {
  execute(sessionId: string): Promise<InterviewSession>;
}
