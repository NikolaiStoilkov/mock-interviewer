import { ndjsonResponse, readJson } from "@/adapters/inbound/http/ndjson";
import { container } from "@/composition/container";

/** Start an interview: streams the session and the first question. */
export async function POST(request: Request) {
  const body = await readJson(request);
  const events = container().startInterview.execute({
    role: body.role as never,
    seniority: body.seniority as never,
    totalQuestions: typeof body.totalQuestions === "number" ? body.totalQuestions : undefined,
    focus: typeof body.focus === "string" ? body.focus : undefined,
  });
  return ndjsonResponse(events, request.signal);
}
