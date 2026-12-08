import { z } from "zod";

export interface RubricCriterion {
  id: "technical_accuracy" | "depth" | "communication" | "practical_experience";
  name: string;
  weight: number;
  /** What a 1, 3 and 5 look like — shown to the grader and in the UI. */
  levels: { 1: string; 3: string; 5: string };
}

export const RUBRIC: readonly RubricCriterion[] = [
  {
    id: "technical_accuracy",
    name: "Technical accuracy",
    weight: 0.35,
    levels: {
      1: "Contains significant errors or misconceptions.",
      3: "Mostly correct with minor gaps or imprecise terms.",
      5: "Fully correct and precise, including edge cases.",
    },
  },
  {
    id: "depth",
    name: "Depth & trade-offs",
    weight: 0.25,
    levels: {
      1: "Surface-level; no reasoning about why.",
      3: "Explains the main idea and at least one trade-off.",
      5: "Compares alternatives, discusses trade-offs and when the answer would change.",
    },
  },
  {
    id: "communication",
    name: "Communication",
    weight: 0.2,
    levels: {
      1: "Hard to follow, rambling or off-topic.",
      3: "Understandable with some structure.",
      5: "Clear, structured, concise, answers the actual question first.",
    },
  },
  {
    id: "practical_experience",
    name: "Practical experience",
    weight: 0.2,
    levels: {
      1: "No concrete examples or practical grounding.",
      3: "Mentions a relevant example or tool.",
      5: "Grounds the answer in specific real-world experience, metrics or failure stories.",
    },
  },
] as const;

export const CRITERION_IDS = RUBRIC.map((c) => c.id) as [RubricCriterion["id"], ...RubricCriterion["id"][]];

/** What the grader model must return for one answer. */
export const RubricGradeSchema = z.object({
  scores: z.array(
    z.object({
      criterion: z.enum(CRITERION_IDS),
      score: z.number().int().min(1).max(5),
      evidence: z.string().describe("Short justification quoting or paraphrasing the candidate's answer"),
    }),
  ),
  strengths: z.array(z.string()),
  improvements: z.array(z.string()),
  idealAnswerOutline: z.array(z.string()).describe("3-6 bullet points a strong answer would cover"),
});

export type RubricGrade = z.infer<typeof RubricGradeSchema>;

export interface ScoredGrade extends RubricGrade {
  /** Weighted score 0–100, computed here, never by the model. */
  overall: number;
}

/** Validates the grade covers every criterion exactly once and computes the weighted score. */
export function scoreGrade(raw: unknown): ScoredGrade {
  const grade = RubricGradeSchema.parse(raw);
  const ids = grade.scores.map((s) => s.criterion);
  const missing = CRITERION_IDS.filter((id) => !ids.includes(id));
  if (missing.length || ids.length !== CRITERION_IDS.length) {
    throw new Error(`Grade must score each criterion exactly once (missing: ${missing.join(", ") || "none"}).`);
  }
  const weighted = RUBRIC.reduce((sum, c) => {
    const s = grade.scores.find((x) => x.criterion === c.id)!.score;
    return sum + c.weight * ((s - 1) / 4);
  }, 0);
  return { ...grade, overall: Math.round(weighted * 100) };
}

export type Verdict = "strong_hire" | "hire" | "lean_no_hire" | "no_hire";

export function verdictFor(average: number): Verdict {
  if (average >= 80) return "strong_hire";
  if (average >= 65) return "hire";
  if (average >= 45) return "lean_no_hire";
  return "no_hire";
}
