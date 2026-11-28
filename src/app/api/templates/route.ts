import { TEMPLATES, type ImportKind } from "@/lib/parser";

export const dynamic = "force-dynamic";

const escape = (value: string): string =>
  /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;

export async function GET(request: Request) {
  const url = new URL(request.url);
  const kindRaw = url.searchParams.get("kind") ?? "attendance";
  const kind: ImportKind = kindRaw === "marks" ? "marks" : "attendance";
  const template = TEMPLATES[kind];
  const csv = [template.headers, ...template.sample]
    .map((row) => row.map((cell) => escape(String(cell))).join(","))
    .join("\n");

  return new Response(`${csv}\n`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${kind}_template.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
