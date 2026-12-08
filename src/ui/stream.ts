import type { InterviewEvent } from "@/core/domain/events";

/** Reads an NDJSON response body and yields parsed events as they arrive. */
export async function* readEvents(response: Response): AsyncGenerator<InterviewEvent> {
  if (!response.body) throw new Error("No response body");
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += value;
    let newline: number;
    while ((newline = buffer.indexOf("\n")) >= 0) {
      const line = buffer.slice(0, newline).trim();
      buffer = buffer.slice(newline + 1);
      if (line) yield JSON.parse(line) as InterviewEvent;
    }
  }
  if (buffer.trim()) yield JSON.parse(buffer) as InterviewEvent;
}
