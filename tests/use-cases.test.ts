import { describe, expect, it } from "vitest";
import { InMemorySessionRepository } from "@/adapters/outbound/in-memory-session-repository";
import { StartInterviewUseCase, SubmitAnswerUseCase } from "@/core/application/interview-use-cases";
import type { InterviewEvent } from "@/core/domain/events";
import type { InterviewerModel } from "@/core/ports/outbound";
import { gradeWith } from "./fixtures";

async function collect(gen: AsyncGenerator<InterviewEvent>) {
  const events: InterviewEvent[] = [];
  for await (const e of gen) events.push(e);
  return events;
}

async function* words(text: string) {
  for (const w of text.split(/(?<= )/)) yield w;
}

function model(grades: unknown[] = [gradeWith(4), gradeWith(2)]): InterviewerModel & { questionCalls: number } {
  return {
    questionCalls: 0,
    streamQuestion(_c, prev) {
      this.questionCalls++;
      return words(`Question ${prev.length + 1}: explain indexes?`);
    },
    async gradeAnswer() {
      return grades.shift();
    },
    streamFeedback: () => words("Solid answer, add an example."),
  };
}

function setup(m = model()) {
  const sessions = new InMemorySessionRepository();
  const deps = { model: m, sessions, newId: () => "s1" };
  return { start: new StartInterviewUseCase(deps), submit: new SubmitAnswerUseCase(deps), sessions, m };
}

const config = { role: "Backend Engineer" as const, seniority: "Mid" as const, totalQuestions: 2 };

describe("interview use cases", () => {
  it("streams the first question token by token", async () => {
    const { start, sessions } = setup();
    const events = await collect(start.execute(config));
    const text = events.flatMap((e) => (e.type === "question_delta" ? [e.text] : [])).join("");
    expect(text).toBe("Question 1: explain indexes?");
    expect((await sessions.get("s1"))?.status).toBe("awaiting_answer");
  });

  it("grades, streams feedback, then asks the next question", async () => {
    const { start, submit } = setup();
    await collect(start.execute(config));
    const types = (await collect(submit.execute({ sessionId: "s1", answer: "B-trees..." }))).map((e) => e.type);
    expect(types[0]).toBe("grade");
    expect(types).toContain("feedback_delta");
    expect(types.indexOf("feedback_end")).toBeLessThan(types.indexOf("question_start"));
  });

  it("emits the scorecard after the last answer", async () => {
    const { start, submit } = setup();
    await collect(start.execute(config));
    await collect(submit.execute({ sessionId: "s1", answer: "one" }));
    const events = await collect(submit.execute({ sessionId: "s1", answer: "two" }));
    const done = events.find((e) => e.type === "completed");
    expect(done).toMatchObject({ scorecard: { averageScore: 50, answered: 2 } });
  });

  it("retries an invalid grade once, then reports an error event", async () => {
    const { start, submit } = setup(model([{ bad: 1 }, { worse: 2 }]));
    await collect(start.execute(config));
    const events = await collect(submit.execute({ sessionId: "s1", answer: "x" }));
    expect(events.at(-1)).toMatchObject({ type: "error", code: "MODEL_ERROR" });
  });

  it("returns an error event for unknown sessions and invalid config", async () => {
    const { submit, start } = setup();
    expect((await collect(submit.execute({ sessionId: "nope", answer: "x" })))[0]).toMatchObject({ code: "SESSION_NOT_FOUND" });
    expect((await collect(start.execute({ role: "Chef" as never })))[0]).toMatchObject({ code: "INVALID_INPUT" });
  });
});
