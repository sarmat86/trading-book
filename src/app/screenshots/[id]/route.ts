import fs from "node:fs/promises";
import { eq } from "drizzle-orm";
import { connection } from "next/server";
import { getDb, uploadPath } from "@/db";
import { screenshots, thoughtImages } from "@/db/schema";

export async function GET(_req: Request, ctx: RouteContext<"/screenshots/[id]">) {
  await connection();
  const { id } = await ctx.params;
  const db = getDb();
  const shot =
    db.select().from(screenshots).where(eq(screenshots.id, id)).get() ??
    db.select().from(thoughtImages).where(eq(thoughtImages.id, id)).get();
  if (!shot) return new Response("Nie znaleziono", { status: 404 });
  try {
    const body = await fs.readFile(uploadPath(shot.fileName));
    return new Response(body, {
      headers: {
        "Content-Type": shot.mimeType,
        // Files never change: a new upload gets a new id.
        "Cache-Control": "private, max-age=31536000, immutable",
      },
    });
  } catch {
    return new Response("Brak pliku", { status: 404 });
  }
}
