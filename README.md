# AttendInsight — Student Attendance & Performance Insights Dashboard

**Track:** Software · **Domain:** EdTech / Data & Databases · **Code:** SW-12

Faculty track attendance and internal marks in scattered spreadsheets, so students who are falling
behind are noticed only when it is too late to help them. AttendInsight imports those CSV / Excel
files into PostgreSQL, computes attendance % and average marks, and highlights every student who
needs attention — with the reason and the next action.

---

## 1. Stack & dependencies

| Layer     | Choice                                     |
| --------- | ------------------------------------------ |
| Framework | Next.js 16 (App Router, React 19)          |
| Language  | TypeScript                                 |
| Styling   | Tailwind CSS v4 (`@tailwindcss/postcss`)   |
| Database  | PostgreSQL                                 |
| ORM       | Drizzle ORM + `drizzle-kit`                |
| Parsing   | SheetJS `xlsx` (handles CSV **and** XLSX)  |
| Charts    | Hand-rolled responsive SVG/CSS charts      |

`package.json` dependencies used by the app:

```json
{
  "dependencies": {
    "dotenv": "17.3.1",
    "drizzle-orm": "0.45.2",
    "next": "16.4.2",
    "pg": "8.20.0",
    "react": "19.2.6",
    "react-dom": "19.2.6",
    "xlsx": "^0.18.5"
  },
  "devDependencies": {
    "@tailwindcss/postcss": "4.1.17",
    "@types/node": "22.19.15",
    "@types/pg": "8.18.0",
    "@types/react": "19.2.14",
    "@types/react-dom": "19.2.3",
    "drizzle-kit": "0.31.10",
    "eslint": "9.39.4",
    "eslint-config-next": "16.4.2",
    "postcss": "8.5.24",
    "tailwindcss": "4.1.17",
    "typescript": "5.9.3"
  }
}
```

Install everything with:

```bash
npm install
```

## 2. Environment

`.env`

```dotenv
DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5432/app_db
```

## 3. Database setup (step 2)

```bash
# create the schema in PostgreSQL (students, subjects, attendance, marks, batches, settings)
npx drizzle-kit push --config drizzle.config.ts

# run the app — the demo cohort is auto-seeded on the first request
npm run dev          # or: npm run build && npm run start
```

Open <http://localhost:3000>. On a fresh database the app creates the demo cohort (42 students,
6 subjects, 12 weeks of attendance, 4 assessments per subject) so every view has data immediately.
Use **Thresholds → Reload demo dataset** to rebuild it at any time.

## 4. How data flows (step by step)

1. **Upload** — `/import` accepts CSV, XLSX or XLS (max 8 MB, first sheet).
2. **Parse** — `src/lib/parser.ts` normalises headers (case, spaces, underscores, common aliases
   such as `roll no`, `name`, `marks`, `score`, `total classes`) and returns normalized rows plus
   row-level errors.
3. **Validate** — required columns, numeric ranges, `classes_attended ≤ classes_held`,
   `marks_obtained ≤ max_marks`, week in 1–52. Invalid rows are reported but do not block valid ones.
4. **Resolve** — roll numbers and subject codes are matched; unknown students/subjects are created
   automatically (counts reported in the import summary).
5. **Upsert** — unique keys make uploads idempotent:
   - `attendance_records (student_id, subject_id, week)`
   - `marks_records (student_id, subject_id, assessment)`
6. **Audit** — every upload writes an `import_batches` row with row counts and errors.
7. **Analyse** — `src/lib/analytics.ts` aggregates attendance %, marks %, weekly trends, risk bands
   and an attention score. Every page/API reads through `src/lib/queries.ts`.

### Accepted columns

**Attendance** (`roll_no, subject_code, week, classes_held, classes_attended` required in bold)

`**roll_no**`, `student_name`, `**subject_code**` *(or subject_name)*, `subject_name`, `week`,
`**classes_held**`, `**classes_attended**`

**Marks**

`**roll_no**`, `student_name`, `**subject_code**` *(or subject_name)*, `subject_name`,
`**assessment**`, `**marks_obtained**`, `max_marks`

Download ready-made templates from `/api/templates?kind=attendance` and
`/api/templates?kind=marks`.

## 5. Risk engine

| Rule                        | Default | Field                               |
| --------------------------- | ------- | ----------------------------------- |
| Minimum attendance          | 75%     | `attendance_threshold`              |
| Pass internal marks         | 40%     | `marks_threshold`                   |
| Critical attendance         | 60%     | `critical_attendance`               |
| Critical internal marks     | 30%     | `critical_marks`                    |

- **Needs intervention** — attendance or marks are below a *critical* value.
- **At risk** — below the attendance requirement or the marks pass mark.
- **Watch** — within 8 points of the attendance requirement / 10 points of the pass mark.
- **On track** — everything above.

**Attention score (0–100)** = 45% attendance shortfall + 35% marks shortfall + 20% share of
subjects already below the line. It drives the attention queue ordering. All thresholds are
editable in `/settings` and stored in the `app_settings` table.

## 6. Pages

| Route             | What it shows                                                                 |
| ----------------- | ----------------------------------------------------------------------------- |
| `/`               | Cohort KPIs, weekly attendance trend, subject performance, risk mix, top queue |
| `/students`       | Searchable / filterable roster with attendance, marks, risk and score         |
| `/students/[rollNo]` | Student profile: weekly trend, subject table, assessment log, action plan |
| `/subjects`       | Subject cards + comparison table (attendance, marks, risk counts)             |
| `/subjects/[code]` | Subject detail: trend, marks distribution, top performers, full roster       |
| `/insights`       | Attention queue grouped by risk band with recommended interventions + CSV     |
| `/import`         | Drag & drop uploader with dry-run validation, preview and import history      |
| `/settings`       | Thresholds, workspace identity, demo reset, live schema reference             |

## 7. Backend API

| Method | Endpoint                 | Purpose                                            |
| ------ | ------------------------ | -------------------------------------------------- |
| GET    | `/api/health`            | DB connectivity probe                              |
| GET    | `/api/dashboard`         | KPIs, weekly trend, subject performance, queue      |
| GET    | `/api/students`          | Filter with `q`, `risk`, `section`, `subject`, `sort` |
| GET    | `/api/students/[rollNo]` | Full student insight + subject breakdown           |
| GET    | `/api/subjects`          | Subject insight list                               |
| GET    | `/api/subjects/[code]`   | Subject detail + roster                            |
| POST   | `/api/import`            | multipart `file`, `kind=attendance\|marks`, `dryRun` |
| GET    | `/api/import`            | Import history (JSON)                              |
| GET    | `/api/templates?kind=`   | CSV template download                              |
| GET    | `/api/export?type=`      | CSV export: `students`, `attention`, `attendance`, `marks` |
| GET/PUT| `/api/settings`          | Read / update thresholds                           |
| POST   | `/api/demo`              | `{ "action": "reset" }` rebuilds the demo cohort    |

Example upload:

```bash
curl -X POST http://localhost:3000/api/import \
  -F kind=attendance -F dryRun=true -F file=@attendance_template.csv
```

## 8. Project structure

```text
src/
  app/
    page.tsx                 # dashboard
    students/                # roster + student detail
    subjects/                # subject list + detail
    insights/page.tsx        # attention queue
    import/page.tsx          # uploader + history
    settings/page.tsx        # thresholds & data controls
    api/...                  # REST endpoints
  components/                # shell, UI primitives, SVG charts, workbench
  db/
    schema.ts                # Drizzle tables
    index.ts                 # pg Pool + drizzle client
  lib/
    analytics.ts             # pure risk/aggregation logic
    queries.ts               # dataset loader + view models
    parser.ts                # CSV/Excel parsing & validation
    importer.ts              # entity resolution + upserts + audit
    seed.ts                  # deterministic demo cohort
    format.ts, types.ts      # formatting + shared contracts
```

## 9. Scripts

```bash
npm run dev        # local development
npm run build      # production build
npm run start      # production server
npm run typecheck  # tsc --noEmit
npm run lint       # eslint
npx drizzle-kit push --config drizzle.config.ts
```

## Deploying to Vercel

Create a PostgreSQL database using a provider such as Neon or Supabase. In Vercel, add its connection string as `DATABASE_URL` in **Project Settings → Environment Variables** and enable it for every environment you deploy to (Production, Preview, and/or Development). Redeploy after saving the variable.

Apply the schema to that database before using the app. Set `DATABASE_URL` locally to the same connection string and run:

```bash
npx drizzle-kit push --config drizzle.config.ts
```

Keep the connection string secret; do not commit it to the repository.
