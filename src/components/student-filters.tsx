"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { IconClose, IconFilter, IconSearch } from "./icons";
import { RISK_META } from "@/lib/format";
import type { RiskLevel } from "@/lib/types";

const RISKS: { value: string; label: string }[] = [
  { value: "all", label: "All students" },
  { value: "critical", label: "Needs intervention" },
  { value: "at-risk", label: "At risk" },
  { value: "watch", label: "Watch" },
  { value: "on-track", label: "On track" },
];

export function StudentFilters({
  sections,
  subjects,
}: {
  sections: string[];
  subjects: { code: string; name: string }[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const [search, setSearch] = useState(params.get("q") ?? "");
  const initialRender = useRef(true);

  const risk = params.get("risk") ?? "all";
  const section = params.get("section") ?? "all";
  const subject = params.get("subject") ?? "all";
  const sort = params.get("sort") ?? "attention";

  const push = (updates: Record<string, string>) => {
    const next = new URLSearchParams(params.toString());
    for (const [key, value] of Object.entries(updates)) {
      if (!value || value === "all") next.delete(key);
      else next.set(key, value);
    }
    const query = next.toString();
    startTransition(() => router.push(query ? `${pathname}?${query}` : pathname));
  };

  useEffect(() => {
    if (initialRender.current) {
      initialRender.current = false;
      return;
    }
    const timeout = setTimeout(() => {
      push({ q: search });
    }, 350);
    return () => clearTimeout(timeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const hasFilters = Boolean(params.toString());

  return (
    <div className="card p-3.5 sm:p-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <IconSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by name, roll number or email…"
            className="field pl-9"
            aria-label="Search students"
          />
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          <select
            value={section}
            onChange={(event) => push({ section: event.target.value })}
            className="field"
            aria-label="Filter by section"
          >
            <option value="all">All sections</option>
            {sections.map((item) => (
              <option key={item} value={item}>
                Section {item}
              </option>
            ))}
          </select>
          <select
            value={subject}
            onChange={(event) => push({ subject: event.target.value })}
            className="field"
            aria-label="Filter by subject"
          >
            <option value="all">All subjects</option>
            {subjects.map((item) => (
              <option key={item.code} value={item.code}>
                {item.code} · {item.name}
              </option>
            ))}
          </select>
          <select
            value={sort}
            onChange={(event) => push({ sort: event.target.value })}
            className="field"
            aria-label="Sort students"
          >
            <option value="attention">Sort: attention</option>
            <option value="name">Sort: name</option>
            <option value="attendance">Sort: attendance</option>
            <option value="marks">Sort: marks</option>
          </select>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        <span className="mr-1 inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400">
          <IconFilter className="h-3.5 w-3.5" /> Risk
        </span>
        {RISKS.map((item) => {
          const active = risk === item.value;
          const dot =
            item.value === "all" ? "bg-slate-300" : RISK_META[item.value as RiskLevel].dot;
          return (
            <button
              key={item.value}
              type="button"
              onClick={() => push({ risk: item.value })}
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                active
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${active ? "bg-white" : dot}`} />
              {item.label}
            </button>
          );
        })}
        {hasFilters ? (
          <button
            type="button"
            onClick={() => {
              setSearch("");
              startTransition(() => router.push(pathname));
            }}
            className="ml-auto inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-semibold text-slate-500 hover:bg-slate-100"
          >
            <IconClose className="h-3 w-3" /> Clear filters
          </button>
        ) : null}
        {isPending ? (
          <span className="ml-2 inline-flex items-center gap-1 text-[11px] font-medium text-indigo-500">
            <span className="h-1.5 w-1.5 animate-ping rounded-full bg-indigo-500" /> updating
          </span>
        ) : null}
      </div>
    </div>
  );
}
