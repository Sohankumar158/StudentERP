import { db } from "@/db";
import { importBatches, marksRecords, students } from "@/db/schema";
import { seedDemoData } from "@/lib/seed";
import { sql } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as { action?: string };
    const action = body.action ?? "reset";

    if (action === "clear") {
      await db.delete(students);
      await db.delete(importBatches);
      await db.delete(marksRecords);
      return Response.json({ ok: true, data: { action, students: 0 } });
    }

    if (action !== "reset") {
      return Response.json({ ok: false, error: "Unknown action" }, { status: 400 });
    }

    const result = await seedDemoData();
    return Response.json({ ok: true, data: { action, ...result } });
  } catch (error) {
    return Response.json({ ok: false, error: (error as Error).message }, { status: 500 });
  }
}

export async function GET() {
  try {
    const [row] = await db.select({ count: sql<number>`count(*)::int` }).from(students);
    return Response.json({ ok: true, data: { students: row?.count ?? 0 } });
  } catch (error) {
    return Response.json({ ok: false, error: (error as Error).message }, { status: 500 });
  }
}
