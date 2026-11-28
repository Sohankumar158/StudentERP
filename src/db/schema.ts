import {
  integer,
  jsonb,
  pgTable,
  real,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

/**
 * students — one row per learner tracked by the dashboard.
 */
export const students = pgTable("students", {
  id: serial("id").primaryKey(),
  rollNo: text("roll_no").notNull().unique(),
  name: text("name").notNull(),
  email: text("email"),
  program: text("program").notNull().default("B.Tech CSE"),
  section: text("section").notNull().default("A"),
  year: integer("year").notNull().default(3),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * subjects — courses that attendance + marks are attached to.
 */
export const subjects = pgTable("subjects", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  faculty: text("faculty"),
  credits: integer("credits").notNull().default(3),
  semester: integer("semester").notNull().default(5),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * import_batches — audit trail for every CSV / Excel upload.
 */
export const importBatches = pgTable("import_batches", {
  id: serial("id").primaryKey(),
  kind: text("kind").notNull(), // attendance | marks
  fileName: text("file_name").notNull(),
  status: text("status").notNull().default("completed"), // completed | partial | failed | dry-run
  totalRows: integer("total_rows").notNull().default(0),
  insertedRows: integer("inserted_rows").notNull().default(0),
  updatedRows: integer("updated_rows").notNull().default(0),
  skippedRows: integer("skipped_rows").notNull().default(0),
  createdStudents: integer("created_students").notNull().default(0),
  createdSubjects: integer("created_subjects").notNull().default(0),
  errors: jsonb("errors")
    .$type<{ row: number; message: string }[]>()
    .notNull()
    .default([]),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * attendance_records — weekly aggregate per student + subject.
 * Unique(student, subject, week) makes repeat uploads idempotent (upsert).
 */
export const attendanceRecords = pgTable(
  "attendance_records",
  {
    id: serial("id").primaryKey(),
    studentId: integer("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    subjectId: integer("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "cascade" }),
    week: integer("week").notNull().default(1),
    classesHeld: integer("classes_held").notNull().default(0),
    classesAttended: integer("classes_attended").notNull().default(0),
    batchId: integer("batch_id").references(() => importBatches.id, {
      onDelete: "set null",
    }),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("attendance_student_subject_week_uq").on(
      table.studentId,
      table.subjectId,
      table.week,
    ),
  ],
);

/**
 * marks_records — one assessment score per student + subject + assessment name.
 */
export const marksRecords = pgTable(
  "marks_records",
  {
    id: serial("id").primaryKey(),
    studentId: integer("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    subjectId: integer("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "cascade" }),
    assessment: text("assessment").notNull().default("Internal 1"),
    marksObtained: real("marks_obtained").notNull().default(0),
    maxMarks: real("max_marks").notNull().default(100),
    batchId: integer("batch_id").references(() => importBatches.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("marks_student_subject_assessment_uq").on(
      table.studentId,
      table.subjectId,
      table.assessment,
    ),
  ],
);

/**
 * app_settings — single-row configuration for the risk engine.
 */
export const appSettings = pgTable("app_settings", {
  id: integer("id").primaryKey().default(1),
  institutionName: text("institution_name").notNull().default("Northfield Institute of Technology"),
  termLabel: text("term_label").notNull().default("Semester 5 · 2025-26"),
  attendanceThreshold: integer("attendance_threshold").notNull().default(75),
  marksThreshold: integer("marks_threshold").notNull().default(40),
  criticalAttendance: integer("critical_attendance").notNull().default(60),
  criticalMarks: integer("critical_marks").notNull().default(30),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Student = typeof students.$inferSelect;
export type Subject = typeof subjects.$inferSelect;
export type AttendanceRecord = typeof attendanceRecords.$inferSelect;
export type MarksRecord = typeof marksRecords.$inferSelect;
export type ImportBatch = typeof importBatches.$inferSelect;
export type AppSettings = typeof appSettings.$inferSelect;
