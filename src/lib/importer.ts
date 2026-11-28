import { sql } from "drizzle-orm";
import { db } from "@/db";
import {
  attendanceRecords,
  importBatches,
  marksRecords,
  students,
  subjects,
} from "@/db/schema";
import type { AttendanceRow, ImportKind, MarksRow, ParseResult, RowError } from "./parser";

export interface ImportSummary {
  dryRun: boolean;
  ok: boolean;
  batchId: number | null;
  kind: ImportKind;
  fileName: string;
  sheetName: string;
  totalRows: number;
  validRows: number;
  insertedRows: number;
  updatedRows: number;
  skippedRows: number;
  createdStudents: number;
  createdSubjects: number;
  errors: RowError[];
  preview: Record<string, string | number>[];
  columns: string[];
  message: string;
}

const chunk = <T,>(items: T[], size: number): T[][] => {
  const out: T[][] = [];
  for (let index = 0; index < items.length; index += size) {
    out.push(items.slice(index, index + size));
  }
  return out;
};

interface Resolution {
  studentIdByRoll: Map<string, number>;
  subjectIdByCode: Map<string, number>;
  newStudents: number;
  newSubjects: number;
}

async function resolveEntities(
  attendanceRows: AttendanceRow[],
  marksRows: MarksRow[],
  dryRun: boolean,
): Promise<Resolution> {
  const rows = [...attendanceRows, ...marksRows];
  const studentMap = new Map<string, string | null>();
  const subjectMap = new Map<string, string | null>();
  for (const row of rows) {
    if (!studentMap.has(row.rollNo)) studentMap.set(row.rollNo, row.studentName);
    if (!subjectMap.has(row.subjectCode)) subjectMap.set(row.subjectCode, row.subjectName);
  }

  const [existingStudents, existingSubjects] = await Promise.all([
    db.select({ id: students.id, rollNo: students.rollNo }).from(students),
    db.select({ id: subjects.id, code: subjects.code }).from(subjects),
  ]);

  const studentIdByRoll = new Map(existingStudents.map((row) => [row.rollNo.toUpperCase(), row.id]));
  const subjectIdByCode = new Map(existingSubjects.map((row) => [row.code.toUpperCase(), row.id]));

  const missingStudents = [...studentMap.entries()]
    .filter(([rollNo]) => !studentIdByRoll.has(rollNo.toUpperCase()))
    .map(([rollNo, name]) => ({
      rollNo,
      name: name ?? rollNo,
      email: `${rollNo.toLowerCase()}@student.northfield.edu`,
      program: "B.Tech CSE",
      section: "A",
      year: 3,
    }));

  const missingSubjects = [...subjectMap.entries()]
    .filter(([code]) => !subjectIdByCode.has(code.toUpperCase()))
    .map(([code, name]) => ({
      code,
      name: name ?? code,
      faculty: null,
      credits: 3,
      semester: 5,
    }));

  if (dryRun) {
    return {
      studentIdByRoll,
      subjectIdByCode,
      newStudents: missingStudents.length,
      newSubjects: missingSubjects.length,
    };
  }

  if (missingStudents.length > 0) {
    const inserted = await db
      .insert(students)
      .values(missingStudents)
      .onConflictDoNothing({ target: students.rollNo })
      .returning({ id: students.id, rollNo: students.rollNo });
    for (const row of inserted) studentIdByRoll.set(row.rollNo.toUpperCase(), row.id);
  }

  if (missingSubjects.length > 0) {
    const inserted = await db
      .insert(subjects)
      .values(missingSubjects)
      .onConflictDoNothing({ target: subjects.code })
      .returning({ id: subjects.id, code: subjects.code });
    for (const row of inserted) subjectIdByCode.set(row.code.toUpperCase(), row.id);
  }

  // Anything still missing (created by a parallel request) is re-read.
  if (missingStudents.length > 0 || missingSubjects.length > 0) {
    const [studentRows, subjectRows] = await Promise.all([
      db.select({ id: students.id, rollNo: students.rollNo }).from(students),
      db.select({ id: subjects.id, code: subjects.code }).from(subjects),
    ]);
    for (const row of studentRows) studentIdByRoll.set(row.rollNo.toUpperCase(), row.id);
    for (const row of subjectRows) subjectIdByCode.set(row.code.toUpperCase(), row.id);
  }

  return {
    studentIdByRoll,
    subjectIdByCode,
    newStudents: missingStudents.length,
    newSubjects: missingSubjects.length,
  };
}

export async function importParsedFile(parsed: ParseResult): Promise<ImportSummary> {
  const errors = [...parsed.errors];
  const validRows =
    parsed.kind === "attendance" ? parsed.attendanceRows.length : parsed.marksRows.length;

  if (validRows === 0) {
    const [batch] = await db
      .insert(importBatches)
      .values({
        kind: parsed.kind,
        fileName: parsed.fileName,
        status: "failed",
        totalRows: parsed.totalRows,
        skippedRows: parsed.totalRows,
        errors: errors.slice(0, 50),
      })
      .returning({ id: importBatches.id });

    return {
      dryRun: false,
      ok: false,
      batchId: batch?.id ?? null,
      kind: parsed.kind,
      fileName: parsed.fileName,
      sheetName: parsed.sheetName,
      totalRows: parsed.totalRows,
      validRows: 0,
      insertedRows: 0,
      updatedRows: 0,
      skippedRows: parsed.totalRows,
      createdStudents: 0,
      createdSubjects: 0,
      errors: errors.slice(0, 50),
      preview: parsed.preview,
      columns: parsed.mappedColumns,
      message: errors[0]?.message ?? "No valid rows found in the file.",
    };
  }

  const resolution = await resolveEntities(parsed.attendanceRows, parsed.marksRows, false);
  const [batch] = await db
    .insert(importBatches)
    .values({
      kind: parsed.kind,
      fileName: parsed.fileName,
      status: "completed",
      totalRows: parsed.totalRows,
      createdStudents: resolution.newStudents,
      createdSubjects: resolution.newSubjects,
      errors: [],
    })
    .returning({ id: importBatches.id });
  const batchId = batch?.id ?? null;

  let insertedRows = 0;
  let updatedRows = 0;

  try {
    if (parsed.kind === "attendance") {
      const existing = await db
        .select({
          studentId: attendanceRecords.studentId,
          subjectId: attendanceRecords.subjectId,
          week: attendanceRecords.week,
        })
        .from(attendanceRecords);
      const existingKeys = new Set(
        existing.map((row) => `${row.studentId}:${row.subjectId}:${row.week}`),
      );
      const deduped = new Map<string, typeof attendanceRecords.$inferInsert>();
      for (const row of parsed.attendanceRows) {
        const studentId = resolution.studentIdByRoll.get(row.rollNo.toUpperCase());
        const subjectId = resolution.subjectIdByCode.get(row.subjectCode.toUpperCase());
        if (!studentId || !subjectId) {
          errors.push({ row: row.row, message: "Could not resolve student or subject." });
          continue;
        }
        const key = `${studentId}:${subjectId}:${row.week}`;
        deduped.set(key, {
          studentId,
          subjectId,
          week: row.week,
          classesHeld: row.classesHeld,
          classesAttended: row.classesAttended,
          batchId,
        });
      }
      const values = [...deduped.entries()];
      for (const [key] of values) {
        if (existingKeys.has(key)) updatedRows += 1;
        else insertedRows += 1;
      }
      for (const group of chunk(
        values.map(([, value]) => value),
        400,
      )) {
        await db
          .insert(attendanceRecords)
          .values(group)
          .onConflictDoUpdate({
            target: [
              attendanceRecords.studentId,
              attendanceRecords.subjectId,
              attendanceRecords.week,
            ],
            set: {
              classesHeld: sql`excluded.classes_held`,
              classesAttended: sql`excluded.classes_attended`,
              batchId: sql`excluded.batch_id`,
              updatedAt: new Date(),
            },
          });
      }
    } else {
      const existing = await db
        .select({
          studentId: marksRecords.studentId,
          subjectId: marksRecords.subjectId,
          assessment: marksRecords.assessment,
        })
        .from(marksRecords);
      const existingKeys = new Set(
        existing.map((row) => `${row.studentId}:${row.subjectId}:${row.assessment.toLowerCase()}`),
      );
      const deduped = new Map<string, typeof marksRecords.$inferInsert>();
      for (const row of parsed.marksRows) {
        const studentId = resolution.studentIdByRoll.get(row.rollNo.toUpperCase());
        const subjectId = resolution.subjectIdByCode.get(row.subjectCode.toUpperCase());
        if (!studentId || !subjectId) {
          errors.push({ row: row.row, message: "Could not resolve student or subject." });
          continue;
        }
        const key = `${studentId}:${subjectId}:${row.assessment.toLowerCase()}`;
        deduped.set(key, {
          studentId,
          subjectId,
          assessment: row.assessment,
          marksObtained: row.marksObtained,
          maxMarks: row.maxMarks,
          batchId,
        });
      }
      const values = [...deduped.entries()];
      for (const [key] of values) {
        if (existingKeys.has(key)) updatedRows += 1;
        else insertedRows += 1;
      }
      for (const group of chunk(
        values.map(([, value]) => value),
        400,
      )) {
        await db
          .insert(marksRecords)
          .values(group)
          .onConflictDoUpdate({
            target: [
              marksRecords.studentId,
              marksRecords.subjectId,
              marksRecords.assessment,
            ],
            set: {
              marksObtained: sql`excluded.marks_obtained`,
              maxMarks: sql`excluded.max_marks`,
              batchId: sql`excluded.batch_id`,
            },
          });
      }
    }

    await db
      .update(importBatches)
      .set({
        status: errors.length > 0 ? "partial" : "completed",
        insertedRows,
        updatedRows,
        skippedRows: Math.max(0, parsed.totalRows - validRows),
        errors: errors.slice(0, 50),
      })
      .where(sql`id = ${batchId}`);

    return {
      dryRun: false,
      ok: true,
      batchId,
      kind: parsed.kind,
      fileName: parsed.fileName,
      sheetName: parsed.sheetName,
      totalRows: parsed.totalRows,
      validRows,
      insertedRows,
      updatedRows,
      skippedRows: Math.max(0, parsed.totalRows - validRows),
      createdStudents: resolution.newStudents,
      createdSubjects: resolution.newSubjects,
      errors: errors.slice(0, 50),
      preview: parsed.preview,
      columns: parsed.mappedColumns,
      message:
        errors.length > 0
          ? `Imported with ${errors.length} skipped row${errors.length === 1 ? "" : "s"}.`
          : `Import complete — ${insertedRows} new and ${updatedRows} updated record${insertedRows + updatedRows === 1 ? "" : "s"}.`,
    };
  } catch (error) {
    if (batchId) {
      await db
        .update(importBatches)
        .set({
          status: "failed",
          errors: [{ row: 0, message: (error as Error).message }],
        })
        .where(sql`id = ${batchId}`);
    }
    throw error;
  }
}

export async function previewParsedFile(parsed: ParseResult): Promise<ImportSummary> {
  const resolution = await resolveEntities(parsed.attendanceRows, parsed.marksRows, true);
  const errors = [...parsed.errors];
  const validRows =
    parsed.kind === "attendance" ? parsed.attendanceRows.length : parsed.marksRows.length;

  return {
    dryRun: true,
    ok: errors.length === 0,
    batchId: null,
    kind: parsed.kind,
    fileName: parsed.fileName,
    sheetName: parsed.sheetName,
    totalRows: parsed.totalRows,
    validRows,
    insertedRows: 0,
    updatedRows: 0,
    skippedRows: Math.max(0, parsed.totalRows - validRows),
    createdStudents: resolution.newStudents,
    createdSubjects: resolution.newSubjects,
    errors: errors.slice(0, 50),
    preview: parsed.preview,
    columns: parsed.mappedColumns,
    message:
      errors.length > 0
        ? `Validation found ${errors.length} issue${errors.length === 1 ? "" : "s"} — fix them before importing.`
        : `Looks good — ${validRows} row${validRows === 1 ? "" : "s"} ready to import.`,
  };
}
