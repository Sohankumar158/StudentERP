import { getDashboard } from "@/lib/queries";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const payload = await getDashboard();
    return Response.json({ ok: true, data: payload });
  } catch (error) {
    return Response.json(
      { ok: false, error: (error as Error).message },
      { status: 500 },
    );
  }
}
