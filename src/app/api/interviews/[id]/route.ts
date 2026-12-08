import { container } from "@/composition/container";
import { DomainError } from "@/core/domain/errors";

export async function GET(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  try {
    return Response.json(await container().getInterview.execute(id));
  } catch (error) {
    if (error instanceof DomainError) return Response.json({ error: { code: error.code, message: error.message } }, { status: 404 });
    throw error;
  }
}
