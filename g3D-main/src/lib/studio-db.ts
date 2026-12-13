import { sql } from "drizzle-orm";
import { db } from "@/db";
let pending: Promise<void> | null = null;
export function ensureStudio() {
  if (!pending)
    pending = db
      .transaction(async (tx) => {
        await tx.execute(sql`SELECT pg_advisory_xact_lock(842111)`);
        await tx.execute(
          sql`CREATE TABLE IF NOT EXISTS studio_scripts (id serial PRIMARY KEY, title text NOT NULL, script text NOT NULL, created_at timestamptz NOT NULL DEFAULT now())`,
        );
        await tx.execute(
          sql`CREATE TABLE IF NOT EXISTS studio_projects (id text PRIMARY KEY, name text NOT NULL, description text NOT NULL, studio_mode text NOT NULL, schema_version integer NOT NULL, duration double precision NOT NULL, fps integer NOT NULL, aspect_ratio text NOT NULL, resolution text NOT NULL, project_data jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now())`,
        );
        await tx.execute(
          sql`CREATE TABLE IF NOT EXISTS studio_presets (id text PRIMARY KEY, name text NOT NULL, preset_type text NOT NULL, config jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now())`,
        );
      })
      .catch((e) => {
        pending = null;
        throw e;
      });
  return pending;
}
