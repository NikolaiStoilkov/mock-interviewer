import { CRITERION_IDS, type RubricGrade } from "@/core/domain/rubric";

export const gradeWith = (score: number): RubricGrade => ({
  scores: CRITERION_IDS.map((criterion) => ({ criterion, score, evidence: "because" })),
  strengths: ["clear"],
  improvements: ["add examples"],
  idealAnswerOutline: ["point a", "point b", "point c"],
});
