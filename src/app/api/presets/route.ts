import { db } from "@/db";
import { studioPresets } from "@/db/schema";
import { desc } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const rows = await db
      .select()
      .from(studioPresets)
      .orderBy(desc(studioPresets.createdAt))
      .limit(50);
    return Response.json({ ok: true, presets: rows });
  } catch {
    return Response.json({ ok: true, presets: [] });
  }
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      id?: string;
      name?: string;
      presetType?: string;
      colorGrading?: unknown;
      shotSnapshot?: unknown;
    };
    if (!body.id || !body.name || !body.presetType) {
      return Response.json({ ok: false }, { status: 400 });
    }
    await db
      .insert(studioPresets)
      .values({
        id: body.id,
        name: body.name,
        presetType: body.presetType,
        config: body,
      })
      .onConflictDoNothing();
    return Response.json({ ok: true });
  } catch {
    return Response.json({ ok: false }, { status: 500 });
  }
}
