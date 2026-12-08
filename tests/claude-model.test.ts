import type Anthropic from "@anthropic-ai/sdk";
import { describe, expect, it, vi } from "vitest";
import { ClaudeInterviewerModel } from "@/adapters/outbound/claude-interviewer-model";
import { interviewerMessages } from "@/adapters/outbound/interviewer-prompts";
import { ModelError } from "@/core/domain/errors";

const config = { role: "Frontend Engineer" as const, seniority: "Senior" as const, totalQuestions: 3 };

function streamOf(deltas: string[], stop_reason = "end_turn") {
  return {
    async *[Symbol.asyncIterator]() {
      for (const text of deltas) yield { type: "content_block_delta", delta: { type: "text_delta", text } };
      yield { type: "content_block_delta", delta: { type: "thinking_delta", thinking: "" } };
    },
    finalMessage: async () => ({ stop_reason }),
  };
}

describe("ClaudeInterviewerModel", () => {
  it("streams only text deltas, sending the interview as multi-turn messages", async () => {
    const stream = vi.fn().mockReturnValue(streamOf(["What ", "is ", "React?"]));
    const client = { beta: { messages: { stream } } } as unknown as Anthropic;
    const out: string[] = [];
    for await (const d of new ClaudeInterviewerModel("claude-opus-5-5", client).streamQuestion(config, [
      { index: 0, question: "Q1", answer: "A1" },
    ]))
      out.push(d);

    expect(out.join("")).toBe("What is React?");
    const params = stream.mock.calls[0]![0];
    expect(params.messages.map((m: { role: string }) => m.role)).toEqual(["user", "assistant", "user"]);
    expect(params.system[0].text).toContain("Senior Frontend Engineer");
  });

  it("raises ModelError on a refusal at the end of the stream", async () => {
    const client = { beta: { messages: { stream: () => streamOf(["x"], "refusal") } } } as unknown as Anthropic;
    const iterate = async () => {
      for await (const _ of new ClaudeInterviewerModel("m", client).streamQuestion(config, [])) void _;
    };
    await expect(iterate()).rejects.toBeInstanceOf(ModelError);
  });

  it("builds alternating messages that always end with the candidate", () => {
    expect(interviewerMessages([]).map((m) => m.role)).toEqual(["user"]);
    const msgs = interviewerMessages([{ index: 0, question: "Q", answer: "A" }]);
    expect(msgs.at(-1)).toMatchObject({ role: "user" });
    expect(msgs.at(-1)!.content).toMatch(/Next question/);
  });
});
