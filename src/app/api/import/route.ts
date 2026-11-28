import { importParsedFile, previewParsedFile } from "@/lib/importer";
import { parseWorkbook, type ImportKind } from "@/lib/parser";
import { getImportHistory } from "@/lib/queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BYTES = 8 * 1024 * 1024;
const EXTENSIONS = ["csv", "xlsx", "xls", "txt", "tsv"];

export async function GET() {
  try {
    const batches = await getImportHistory(25);
    return Response.json({
      ok: true,
      data: batches.map((batch) => ({
        ...batch,
        createdAt: batch.createdAt.toISOString(),
      })),
    });
  } catch (error) {
    return Response.json({ ok: false, error: (error as Error).message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return Response.json({ ok: false, error: "Expected multipart/form-data." }, { status: 400 });
  }

  const file = form.get("file");
  const kindRaw = String(form.get("kind") ?? "attendance");
  const dryRun = String(form.get("dryRun") ?? "false") === "true";

  if (!(file instanceof File)) {
    return Response.json({ ok: false, error: "Attach a CSV or Excel file in the 'file' field." }, { status: 400 });
  }
  if (kindRaw !== "attendance" && kindRaw !== "marks") {
    return Response.json({ ok: false, error: "kind must be 'attendance' or 'marks'." }, { status: 400 });
  }
  if (file.size === 0) {
    return Response.json({ ok: false, error: "The uploaded file is empty." }, { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return Response.json({ ok: false, error: "File is larger than 8 MB." }, { status: 400 });
  }

  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (!EXTENSIONS.includes(extension)) {
    return Response.json(
      { ok: false, error: `Unsupported file type .${extension}. Use CSV, XLSX or XLS.` },
      { status: 400 },
    );
  }

  let parsed;
  try {
    const buffer = await file.arrayBuffer();
    parsed = parseWorkbook(buffer, kindRaw as ImportKind, file.name);
  } catch (error) {
    return Response.json(
      { ok: false, error: `Could not read the file: ${(error as Error).message}` },
      { status: 400 },
    );
  }

  try {
    const summary = dryRun ? await previewParsedFile(parsed) : await importParsedFile(parsed);
    return Response.json({ ok: summary.ok, data: summary });
  } catch (error) {
    return Response.json(
      { ok: false, error: `Import failed: ${(error as Error).message}` },
      { status: 500 },
    );
  }
}
