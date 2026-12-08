import { describe, expect, it } from "vitest";
import { addAnswer, addEvaluation, addQuestion, scorecard, validateConfig, type InterviewSession } from "@/core/domain/interview";
import { scoreGrade, verdictFor } from "@/core/domain/rubric";
import { gradeWith } from "./fixtures";

const session = (): InterviewSession => ({
  id: "s1",
  config: validateConfig({ role: "Backend Engineer", seniority: "Senior", totalQuestions: 2 }),
  turns: [],
  status: "asking",
  createdAt: "now",
});

describe("rubric", () => {
  it("computes a weighted 0-100 score", () => {
    expect(scoreGrade(gradeWith(5)).overall).toBe(100);
    expect(scoreGrade(gradeWith(1)).overall).toBe(0);
    expect(scoreGrade(gradeWith(3)).overall).toBe(50);
  });

  it("rejects grades that skip or duplicate a criterion", () => {
    const g = gradeWith(4);
    expect(() => scoreGrade({ ...g, scores: g.scores.slice(1) })).toThrow(/missing: technical_accuracy/);
    expect(() => scoreGrade({ ...g, scores: [...g.scores, g.scores[0]] })).toThrow();
  });

  it("maps averages to verdicts", () => {
    expect([90, 70, 50, 10].map(verdictFor)).toEqual(["strong_hire", "hire", "lean_no_hire", "no_hire"]);
  });
});

describe("interview session", () => {
  it("validates config", () => {
    expect(() => validateConfig({ role: "Wizard" as never, seniority: "Senior" })).toThrow(/role/);
    expect(() => validateConfig({ role: "Backend Engineer", seniority: "Senior", totalQuestions: 20 })).toThrow();
  });

  it("walks through question → answer → evaluation and completes", () => {
    let s = addQuestion(session(), "Q1?");
    expect(() => addAnswer(s, "  ")).toThrow();
    s = addEvaluation(addAnswer(s, "A1"), scoreGrade(gradeWith(4)), "good");
    expect(s.status).toBe("asking");
    s = addEvaluation(addAnswer(addQuestion(s, "Q2?"), "A2"), scoreGrade(gradeWith(2)), "meh");
    expect(s.status).toBe("completed");
    expect(() => addQuestion(s, "Q3?")).toThrow();

    const card = scorecard(s);
    expect(card).toMatchObject({ averageScore: 50, verdict: "lean_no_hire", answered: 2 });
    expect(card.perCriterion.depth).toBe(3);
  });
});
