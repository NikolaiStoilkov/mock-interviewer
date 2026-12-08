import { InvalidInputError, InvalidStateError } from "./errors";
import { verdictFor, type ScoredGrade, type Verdict } from "./rubric";

export const ROLES = [
  "Frontend Engineer",
  "Backend Engineer",
  "Full-Stack Engineer",
  "DevOps / SRE",
  "Data Engineer",
  "Mobile Engineer",
  "QA Automation Engineer",
] as const;
export const SENIORITIES = ["Junior", "Mid", "Senior", "Staff"] as const;

export type Role = (typeof ROLES)[number];
export type Seniority = (typeof SENIORITIES)[number];

export interface InterviewConfig {
  role: Role;
  seniority: Seniority;
  totalQuestions: number;
  /** Optional technologies to focus on, e.g. "React, TypeScript". */
  focus?: string;
}

export interface Turn {
  index: number;
  question: string;
  answer?: string;
  grade?: ScoredGrade;
  feedback?: string;
}

export interface InterviewSession {
  id: string;
  config: InterviewConfig;
  turns: Turn[];
  status: "asking" | "awaiting_answer" | "evaluating" | "completed";
  createdAt: string;
}

export const MIN_QUESTIONS = 1;
export const MAX_QUESTIONS = 8;
export const MAX_ANSWER_CHARS = 6000;

export function validateConfig(input: Partial<InterviewConfig>): InterviewConfig {
  if (!ROLES.includes(input.role as Role)) throw new InvalidInputError("Pick a role from the list.");
  if (!SENIORITIES.includes(input.seniority as Seniority)) throw new InvalidInputError("Pick a seniority level.");
  const total = input.totalQuestions ?? 4;
  if (!Number.isInteger(total) || total < MIN_QUESTIONS || total > MAX_QUESTIONS) {
    throw new InvalidInputError(`Choose between ${MIN_QUESTIONS} and ${MAX_QUESTIONS} questions.`);
  }
  const focus = input.focus?.trim().slice(0, 200) || undefined;
  return { role: input.role as Role, seniority: input.seniority as Seniority, totalQuestions: total, focus };
}

export const currentTurn = (s: InterviewSession): Turn | undefined => s.turns.at(-1);
export const isLastQuestion = (s: InterviewSession) => s.turns.length >= s.config.totalQuestions;

export function addQuestion(s: InterviewSession, question: string): InterviewSession {
  if (isLastQuestion(s)) throw new InvalidStateError("All questions have been asked.");
  return { ...s, status: "awaiting_answer", turns: [...s.turns, { index: s.turns.length, question: question.trim() }] };
}

export function addAnswer(s: InterviewSession, answer: string): InterviewSession {
  if (s.status !== "awaiting_answer") throw new InvalidStateError("Not waiting for an answer right now.");
  const text = answer.trim();
  if (!text) throw new InvalidInputError("Write an answer first (or say you don't know).");
  if (text.length > MAX_ANSWER_CHARS) throw new InvalidInputError(`Answers are limited to ${MAX_ANSWER_CHARS} characters.`);
  return { ...s, status: "evaluating", turns: s.turns.map((t, i, all) => (i === all.length - 1 ? { ...t, answer: text } : t)) };
}

export function addEvaluation(s: InterviewSession, grade: ScoredGrade, feedback: string): InterviewSession {
  const turns = s.turns.map((t, i, all) => (i === all.length - 1 ? { ...t, grade, feedback } : t));
  return { ...s, turns, status: isLastQuestion(s) ? "completed" : "asking" };
}

export interface Scorecard {
  averageScore: number;
  verdict: Verdict;
  perCriterion: Record<string, number>;
  answered: number;
}

export function scorecard(s: InterviewSession): Scorecard {
  const graded = s.turns.filter((t) => t.grade);
  const avg = graded.length ? graded.reduce((sum, t) => sum + t.grade!.overall, 0) / graded.length : 0;
  const perCriterion: Record<string, number> = {};
  for (const t of graded) {
    for (const sc of t.grade!.scores) perCriterion[sc.criterion] = (perCriterion[sc.criterion] ?? 0) + sc.score / graded.length;
  }
  for (const k of Object.keys(perCriterion)) perCriterion[k] = Math.round(perCriterion[k]! * 10) / 10;
  return { averageScore: Math.round(avg), verdict: verdictFor(avg), perCriterion, answered: graded.length };
}
