import { describe, expect, it } from "vitest";
import { ndjsonResponse } from "@/adapters/inbound/http/ndjson";
import type { InterviewEvent } from "@/core/domain/events";

describe("ndjsonResponse", () => {
  it("writes one JSON event per line", async () => {
    async function* events(): AsyncGenerator<InterviewEvent> {
      yield { type: "question_start", index: 0 };
      yield { type: "question_delta", text: "Hi" };
    }
    const res = ndjsonResponse(events());
    expect(res.headers.get("content-type")).toContain("ndjson");
    const lines = (await res.text()).trim().split("\n").map((l) => JSON.parse(l));
    expect(lines).toEqual([{ type: "question_start", index: 0 }, { type: "question_delta", text: "Hi" }]);
  });
});
