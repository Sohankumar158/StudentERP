"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import {
  IconAlert,
  IconBook,
  IconCap,
  IconDatabase,
  IconGrid,
  IconMenu,
  IconSettings,
  IconUpload,
  IconUsers,
} from "./icons";

const NAV = [
  {
    group: "Workspace",
    items: [
      { href: "/", label: "Overview", icon: IconGrid, hint: "Cohort pulse" },
      { href: "/students", label: "Students", icon: IconUsers, hint: "Every learner" },
      { href: "/subjects", label: "Subjects", icon: IconBook, hint: "Course health" },
      { href: "/insights", label: "Attention queue", icon: IconAlert, hint: "Who needs help" },
    ],
  },
  {
    group: "Data",
    items: [
      { href: "/import", label: "Import data", icon: IconUpload, hint: "CSV / Excel" },
      { href: "/settings", label: "Thresholds", icon: IconSettings, hint: "Risk rules" },
    ],
  },
];

function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

function NavList({ pathname, compact = false }: { pathname: string; compact?: boolean }) {
  return (
    <nav className={compact ? "flex gap-2 overflow-x-auto scroll-thin pb-1" : "space-y-6"}>
      {NAV.map((section) => (
        <div key={section.group}>
          <p
            className={
              compact
                ? "hidden"
                : "mb-2 px-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-400"
            }
          >
            {section.group}
          </p>
          <div className={compact ? "flex gap-2" : "space-y-1"}>
            {section.items.map((item) => {
              const active = isActive(pathname, item.href);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={
                    compact
                      ? `flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-semibold transition ${
                          active
                            ? "border-indigo-200 bg-indigo-50 text-indigo-700"
                            : "border-slate-200 bg-white text-slate-600"
                        }`
                      : `group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                          active
                            ? "bg-indigo-50 text-indigo-700"
                            : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                        }`
                  }
                >
                  {active && !compact ? (
                    <span className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-indigo-600" />
                  ) : null}
                  <Icon
                    className={`h-[18px] w-[18px] ${active ? "text-indigo-600" : "text-slate-400 group-hover:text-slate-600"}`}
                  />
                  <span>{item.label}</span>
                  {!compact ? (
                    <span className="ml-auto text-[10px] font-medium text-slate-400 opacity-0 transition group-hover:opacity-100">
                      {item.hint}
                    </span>
                  ) : null}
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? "/";

  return (
    <div className="min-h-screen">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[256px] flex-col border-r border-slate-200/80 bg-white/85 px-4 py-5 backdrop-blur-xl lg:flex">
        <Link href="/" className="mb-7 flex items-center gap-3 px-2">
          <span className="grid h-10 w-10 place-items-center rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-500 text-white shadow-lg shadow-indigo-500/30">
            <IconCap className="h-5 w-5" />
          </span>
          <span className="leading-tight">
            <span className="block text-[15px] font-semibold tracking-tight text-slate-900">
              AttendInsight
            </span>
            <span className="block text-[11px] font-medium text-slate-500">
              Attendance & performance
            </span>
          </span>
        </Link>

        <NavList pathname={pathname} />

        <div className="mt-auto space-y-3 pt-6">
          <div className="rounded-2xl border border-slate-200 bg-gradient-to-br from-slate-50 to-white p-3.5">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">
              <IconDatabase className="h-4 w-4 text-indigo-500" />
              Data pipeline
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              PostgreSQL + Drizzle ORM. Uploads are validated, deduplicated and versioned by import
              batch.
            </p>
            <Link
              href="/import"
              className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
            >
              Upload a file
              <span aria-hidden>→</span>
            </Link>
          </div>
          <div className="flex items-center gap-2.5 rounded-2xl border border-slate-200 bg-white px-3 py-2.5">
            <span className="grid h-8 w-8 place-items-center rounded-full bg-slate-900 text-[11px] font-semibold text-white">
              FM
            </span>
            <span className="leading-tight">
              <span className="block text-xs font-semibold text-slate-800">Faculty mentor</span>
              <span className="block text-[10px] text-slate-500">CSE · Semester 5</span>
            </span>
          </div>
        </div>
      </aside>

      <div className="lg:pl-[256px]">
        <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/80 backdrop-blur-xl lg:hidden">
          <div className="flex items-center justify-between px-4 py-3">
            <Link href="/" className="flex items-center gap-2">
              <span className="grid h-8 w-8 place-items-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-500 text-white">
                <IconCap className="h-4 w-4" />
              </span>
              <span className="text-sm font-semibold tracking-tight text-slate-900">
                AttendInsight
              </span>
            </Link>
            <IconMenu className="h-5 w-5 text-slate-400" />
          </div>
          <div className="px-3 pb-3">
            <NavList pathname={pathname} compact />
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] px-4 pb-16 pt-6 sm:px-6 lg:px-8 lg:pt-8">
          {children}
        </main>
      </div>
    </div>
  );
}
