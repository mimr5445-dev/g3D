import { db } from "@/db";
import { studioProjects } from "@/db/schema";
import { ensureStudio } from "@/lib/studio-db";
import { validateAndMigrateProjectJson } from "@/studio/validation";
import { desc, eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await ensureStudio();
    const rows = await db
      .select()
      .from(studioProjects)
      .orderBy(desc(studioProjects.updatedAt))
      .limit(50);

    const projects = rows.map((r) => r.projectData);
    return Response.json({ ok: true, projects });
  } catch {
    // Graceful fallback if table is not migrated yet during initial boot
    return Response.json({ ok: true, projects: [] });
  }
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { project?: unknown };
    const check = validateAndMigrateProjectJson(body.project);
    if (!check.valid || !check.project) {
      return Response.json(
        { ok: false, errors: check.errors },
        { status: 400 }
      );
    }

    const p = check.project;
    const now = new Date();

    const existing = await db
      .select({ id: studioProjects.id })
      .from(studioProjects)
      .where(eq(studioProjects.id, p.id))
      .limit(1);

    if (existing.length > 0) {
      await db
        .update(studioProjects)
        .set({
          name: p.name,
          description: p.description,
          studioMode: p.studioMode,
          schemaVersion: p.schemaVersion,
          duration: p.duration,
          fps: p.fps,
          aspectRatio: p.aspectRatio,
          resolution: p.resolution,
          projectData: p,
          updatedAt: now,
        })
        .where(eq(studioProjects.id, p.id));
    } else {
      await db.insert(studioProjects).values({
        id: p.id,
        name: p.name,
        description: p.description,
        studioMode: p.studioMode,
        schemaVersion: p.schemaVersion,
        duration: p.duration,
        fps: p.fps,
        aspectRatio: p.aspectRatio,
        resolution: p.resolution,
        projectData: p,
        createdAt: now,
        updatedAt: now,
      });
    }

    return Response.json({ ok: true, id: p.id });
  } catch (err) {
    return Response.json(
      { ok: false, error: err instanceof Error ? err.message : "Database error" },
      { status: 500 }
    );
  }
}
