"use client";

import { useCallback, useReducer, useRef } from "react";
import type { InterviewEvent } from "@/core/domain/events";
import type { InterviewConfig, Scorecard } from "@/core/domain/interview";
import type { ScoredGrade } from "@/core/domain/rubric";
import { readEvents } from "./stream";

export interface UiTurn {
  index: number;
  question: string;
  answer?: string;
  grade?: ScoredGrade;
  feedback: string;
}

export interface UiState {
  sessionId?: string;
  config?: InterviewConfig;
  turns: UiTurn[];
  phase: "setup" | "streaming" | "awaiting_answer" | "completed";
  streamingPart?: "question" | "grading" | "feedback";
  scorecard?: Scorecard;
  error?: { message: string; retryable: boolean };
}

type Action = InterviewEvent | { type: "reset" } | { type: "answer_sent"; answer: string } | { type: "begin" };

const initial: UiState = { turns: [], phase: "setup" };

function updateLast(turns: UiTurn[], fn: (t: UiTurn) => UiTurn) {
  return turns.map((t, i) => (i === turns.length - 1 ? fn(t) : t));
}

function reducer(state: UiState, a: Action): UiState {
  switch (a.type) {
    case "reset":
      return initial;
    case "begin":
      return { ...state, phase: "streaming", error: undefined };
    case "answer_sent":
      return { ...state, phase: "streaming", streamingPart: "grading", error: undefined, turns: updateLast(state.turns, (t) => ({ ...t, answer: a.answer })) };
    case "session":
      return {
        ...state,
        sessionId: a.session.id,
        config: a.session.config,
        phase: a.session.status === "awaiting_answer" ? "awaiting_answer" : a.session.status === "completed" ? "completed" : state.phase,
        streamingPart: a.session.status === "awaiting_answer" || a.session.status === "completed" ? undefined : state.streamingPart,
      };
    case "question_start":
      return { ...state, streamingPart: "question", turns: [...state.turns, { index: a.index, question: "", feedback: "" }] };
    case "question_delta":
      return { ...state, turns: updateLast(state.turns, (t) => ({ ...t, question: t.question + a.text })) };
    case "question_end":
      return state;
    case "grade":
      return { ...state, streamingPart: "feedback", turns: updateLast(state.turns, (t) => ({ ...t, grade: a.grade })) };
    case "feedback_delta":
      return { ...state, turns: updateLast(state.turns, (t) => ({ ...t, feedback: t.feedback + a.text })) };
    case "feedback_end":
      return state;
    case "completed":
      return { ...state, phase: "completed", streamingPart: undefined, scorecard: a.scorecard };
    case "error":
      return {
        ...state,
        streamingPart: undefined,
        phase: state.sessionId ? "awaiting_answer" : "setup",
        error: { message: a.message, retryable: a.retryable },
      };
  }
}

export function useInterview() {
  const [state, dispatch] = useReducer(reducer, initial);
  const abortRef = useRef<AbortController | null>(null);

  const run = useCallback(async (url: string, body: unknown) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
      for await (const event of readEvents(res)) dispatch(event);
    } catch (error) {
      if ((error as Error).name === "AbortError") return;
      dispatch({ type: "error", code: "NETWORK", message: "Connection lost. Check your network and retry.", retryable: true });
    }
  }, []);

  const start = useCallback(
    (config: InterviewConfig) => {
      dispatch({ type: "reset" });
      dispatch({ type: "begin" });
      return run("/api/interviews", config);
    },
    [run],
  );

  const answer = useCallback(
    (text: string) => {
      if (!state.sessionId) return;
      dispatch({ type: "answer_sent", answer: text });
      return run(`/api/interviews/${state.sessionId}/answers`, { answer: text });
    },
    [run, state.sessionId],
  );

  const reset = useCallback(() => {
    abortRef.current?.abort();
    dispatch({ type: "reset" });
  }, []);

  return { state, start, answer, reset };
}
