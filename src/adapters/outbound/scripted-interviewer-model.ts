import type { InterviewConfig, Turn } from "@/core/domain/interview";
import { CRITERION_IDS, type ScoredGrade } from "@/core/domain/rubric";
import type { InterviewerModel } from "@/core/ports/outbound";

const QUESTIONS = [
  "Walk me through what happens, end to end, when a user types a URL into the browser and presses Enter.",
  "How would you design rate limiting for a public API used by thousands of clients?",
  "Tell me about a production incident you debugged. How did you find the root cause?",
  "When would you choose a relational database over a document store, and why?",
  "How do you keep a large codebase maintainable as the team grows?",
  "Explain how you would roll out a risky change safely.",
  "What does good test coverage mean to you, and how do you decide what to test?",
  "How do you approach performance problems you can't reproduce locally?",
];

/** Offline model (INTERVIEWER_MODEL=scripted) that streams canned text with a typing delay. */
export class ScriptedInterviewerModel implements InterviewerModel {
  constructor(private readonly delayMs = 25) {}

  private async *type(text: string) {
    for (const word of text.split(/(?<= )/)) {
      if (this.delayMs) await new Promise((r) => setTimeout(r, this.delayMs));
      yield word;
    }
  }

  streamQuestion(_c: InterviewConfig, previous: Turn[]) {
    return this.type(QUESTIONS[previous.length % QUESTIONS.length]!);
  }

  async gradeAnswer(_c: InterviewConfig, turn: { answer: string }) {
    const words = turn.answer.split(/\s+/).length;
    const score = words > 120 ? 4 : words > 40 ? 3 : 2;
    return {
      scores: CRITERION_IDS.map((criterion) => ({ criterion, score, evidence: `Answer length: ${words} words.` })),
      strengths: ["You answered the question directly."],
      improvements: ["Add a concrete example from your own experience.", "Discuss trade-offs explicitly."],
      idealAnswerOutline: ["State the core idea", "Walk through the mechanics", "Discuss trade-offs", "Give a real example"],
    };
  }

  streamFeedback(_c: InterviewConfig, _t: unknown, grade: ScoredGrade) {
    return this.type(
      `${grade.overall >= 50 ? "Good, structured answer." : "A reasonable start, but it stays at the surface."} ` +
        "To make it stronger, ground it in a specific situation you handled, explain why you chose that approach over an alternative, " +
        "and close with what you would monitor or measure afterwards.",
    );
  }
}
