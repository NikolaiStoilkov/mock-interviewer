import type { InterviewSession } from "@/core/domain/interview";
import type { SessionRepository } from "@/core/ports/outbound";

/**
 * Process-local session store with a TTL. Fine for a single instance;
 * swap for Redis/Postgres behind the same port to scale out.
 */
export class InMemorySessionRepository implements SessionRepository {
  private readonly store = new Map<string, { session: InterviewSession; expiresAt: number }>();

  constructor(private readonly ttlMs = 2 * 60 * 60 * 1000) {}

  async get(id: string) {
    const entry = this.store.get(id);
    if (!entry) return null;
    if (entry.expiresAt < Date.now()) {
      this.store.delete(id);
      return null;
    }
    return structuredClone(entry.session);
  }

  async save(session: InterviewSession) {
    this.store.set(session.id, { session: structuredClone(session), expiresAt: Date.now() + this.ttlMs });
  }
}
