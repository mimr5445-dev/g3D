import { db } from "@/db";
import { studioProjects } from "@/db/schema";
import { ensureStudio } from "@/lib/studio-db";
import { eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const rows = await db
      .select()
      .from(studioProjects)
      .where(eq(studioProjects.id, id))
      .limit(1);

    if (rows.length === 0) {
      return Response.json({ ok: false, error: "Not found" }, { status: 404 });
    }
    return Response.json({ ok: true, project: rows[0].projectData });
  } catch {
    return Response.json({ ok: false, error: "Server error" }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await ensureStudio();
    const { id } = await context.params;
    await db.delete(studioProjects).where(eq(studioProjects.id, id));
    return Response.json({ ok: true });
  } catch {
    return Response.json({ ok: false }, { status: 500 });
  }
}
