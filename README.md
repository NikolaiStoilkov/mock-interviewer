# Mock Interviewer

Pick a role and level; the AI interviewer asks questions one at a time, **grades every answer
against a weighted rubric**, and **streams feedback word by word** into the React UI.
Ends with a scorecard and a hire / no-hire verdict.

Built with Next.js (App Router), React 19, TypeScript, Tailwind and the Claude API.

| Concept | Where |
| --- | --- |
| **Streaming** | Claude `messages.stream` → async generator of domain events → NDJSON `ReadableStream` → `fetch` reader → React reducer |
| **System prompts** | three roles with separate prompts: interviewer, grader, coach (`adapters/outbound/interviewer-prompts.ts`) |
| **Multi-turn state** | the interview is sent as real alternating messages (interviewer = assistant, candidate = user) so follow-ups can build on earlier answers; sessions live behind a `SessionRepository` port |
| **Rubric-based eval** | 4 weighted criteria with level descriptors; the model returns per-criterion scores + evidence via structured output; the **domain** validates coverage and computes the 0–100 score and verdict |
| **Robustness** | invalid grades are retried once; refusals / provider errors become a terminal `error` event; prompt-injection guard in the grader |

## Stream protocol

`POST /api/interviews` and `POST /api/interviews/:id/answers` return `application/x-ndjson`:

```
{"type":"session", ...}
{"type":"question_start","index":0}
{"type":"question_delta","text":"How would "}
...
{"type":"grade","index":0,"grade":{"overall":62,"scores":[...]}}
{"type":"feedback_delta","text":"Good start — "}
...
{"type":"feedback_end","index":0}
{"type":"completed","scorecard":{"averageScore":64,"verdict":"lean_no_hire", ...}}
```

## Architecture (hexagonal)

```
src/
├── core/
│   ├── domain/        interview.ts (session state machine, scorecard), rubric.ts, events.ts, errors
│   ├── ports/         inbound (StartInterview, SubmitAnswer, GetInterview), outbound (InterviewerModel, SessionRepository)
│   └── application/   use cases as async generators of InterviewEvents
├── adapters/
│   ├── inbound/http   NDJSON streaming response
│   └── outbound       ClaudeInterviewerModel, ScriptedInterviewerModel (offline), InMemorySessionRepository
├── composition/       wiring (survives dev hot reload)
├── app/               page + thin route handlers
└── components/ ui/    React components, stream reader, reducer hook
```

## Offline mode (no API credits needed)

```bash
npm run dev:offline   # http://localhost:3001
```

The scripted interviewer streams canned questions and feedback word by word and grades answers by
length, so the whole flow (streaming, rubric cards, scorecard) works without calling Claude.

## Run

```bash
npm install
cp .env.example .env.local
ant auth login   # or set ANTHROPIC_API_KEY in .env.local
npm run dev
```

Offline demo with canned questions:

```bash
INTERVIEWER_MODEL=scripted npm run dev
```

## Tests

```bash
npm test          # domain, streaming use cases, Claude adapter (mocked stream), NDJSON adapter
npm run typecheck && npm run lint
```
