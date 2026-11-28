import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-white px-6 py-14 text-center">
      <span className="grid h-12 w-12 place-items-center rounded-2xl bg-indigo-50 text-lg font-semibold text-indigo-600">
        404
      </span>
      <h1 className="text-lg font-semibold tracking-tight text-slate-900">Record not found</h1>
      <p className="text-xs leading-relaxed text-slate-500">
        The student or subject you opened is not in the database. It may have been cleared by a new
        import, or the roll number is mistyped.
      </p>
      <div className="mt-1 flex gap-2">
        <Link href="/" className="btn-primary">
          Back to overview
        </Link>
        <Link href="/students" className="btn-soft">
          Browse students
        </Link>
      </div>
    </div>
  );
}
