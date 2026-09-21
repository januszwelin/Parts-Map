import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { desc, eq, sql } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/db";
import { maps } from "@/db/schema";
import { parseMapJson } from "@/lib/persistence";
import { readCappedText } from "./read-body";

/** Same cap the client seam enforces before it ever sends the request —
 *  belt and suspenders, since the server is the actual authority. */
const MAX_BODY_BYTES = 1_000_000;

/* Titles alone are disclosive — people name maps after what they're working
   on. Same no-store reasoning as the single-map route. */
const NO_STORE = { "Cache-Control": "private, no-store" } as const;

/** List this user's maps — title/updatedAt only, never the doc itself
 *  (a "My maps" list has no reason to pull every map's full JSON). */
export async function GET() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const rows = await db
    .select({
      id: maps.id,
      title: maps.title,
      updatedAt: maps.updatedAt,
      // Count parts from the jsonb doc without pulling it over the wire.
      // Guarded by a typeof check so a malformed row can never error the
      // whole list (parseMapJson always stores parts as an array, but the
      // list endpoint stays defensive since it's read-only and cheap).
      partCount: sql<number>`
        case when jsonb_typeof(${maps.doc} -> 'parts') = 'array'
             then jsonb_array_length(${maps.doc} -> 'parts')
             else 0 end
      `.mapWith(Number),
    })
    .from(maps)
    .where(eq(maps.userId, session.user.id))
    .orderBy(desc(maps.updatedAt));
  return NextResponse.json(rows, { headers: NO_STORE });
}

/** Save the current map as a new cloud map. */
export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const text = await readCappedText(request, MAX_BODY_BYTES);
  if (text === null) {
    return NextResponse.json({ error: "Map is too large" }, { status: 413 });
  }
  let body: { title?: unknown; doc?: unknown };
  try {
    body = JSON.parse(text);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const title =
    typeof body.title === "string" && body.title.trim()
      ? body.title.trim().slice(0, 200)
      : "Untitled map";
  let doc;
  try {
    // Re-run the exact same validate/heal pass a file import gets — a
    // malformed or hand-edited doc never reaches the database as-is.
    doc = parseMapJson(JSON.stringify(body.doc));
  } catch {
    return NextResponse.json({ error: "Invalid map" }, { status: 400 });
  }
  const [row] = await db
    .insert(maps)
    .values({ userId: session.user.id, title, doc })
    .returning({ id: maps.id, title: maps.title, updatedAt: maps.updatedAt });
  return NextResponse.json(row, { status: 201 });
}
