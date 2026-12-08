import { ndjsonResponse, readJson } from "@/adapters/inbound/http/ndjson";
import { container } from "@/composition/container";

/** Submit an answer: streams grade → feedback → next question (or scorecard). */
export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const body = await readJson(request);
  const events = container().submitAnswer.execute({ sessionId: id, answer: String(body.answer ?? "") });
  return ndjsonResponse(events, request.signal);
}
