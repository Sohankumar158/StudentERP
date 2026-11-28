import { cache } from "react";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  appSettings,
  attendanceRecords,
  importBatches,
  marksRecords,
  students,
  subjects,
} from "@/db/schema";
import { ensureSeeded } from "./seed";
import {
  attendanceBucketLabel,
  buildStudentInsights,
  buildSubjectInsights,
  cohortWeekly,
  pctOf,
  riskCounts,
  sortByAttention,
} from "./analytics";
import type {
  AppConfig,
  DashboardPayload,
  StudentInsight,
  SubjectInsight,
  Thresholds,
} from "./types";

export const getConfig = cache(async (): Promise<AppConfig> => {
  await ensureSeeded();
  const [row] = await db.select().from(appSettings).where(eq(appSettings.id, 1)).limit(1);
  if (!row) {
    return {
      institutionName: "Northfield Institute of Technology",
      termLabel: "Semester 5 · 2025-26",
      attendanceThreshold: 75,
      marksThreshold: 40,
      criticalAttendance: 60,
      criticalMarks: 30,
    };
  }
  return {
    institutionName: row.institutionName,
    termLabel: row.termLabel,
    attendanceThreshold: row.attendanceThreshold,
    marksThreshold: row.marksThreshold,
    criticalAttendance: row.criticalAttendance,
    criticalMarks: row.criticalMarks,
  };
});

export const thresholdsOf = (config: AppConfig): Thresholds => ({
  attendanceThreshold: config.attendanceThreshold,
  marksThreshold: config.marksThreshold,
  criticalAttendance: config.criticalAttendance,
  criticalMarks: config.criticalMarks,
});

export const loadDataset = cache(async () => {
  await ensureSeeded();
  const [config, studentRows, subjectRows, attendanceRows, marksRows, batchRows] =
    await Promise.all([
      getConfig(),
      db.select().from(students).orderBy(students.rollNo),
      db.select().from(subjects).orderBy(subjects.code),
      db
        .select({
          studentId: attendanceRecords.studentId,
          subjectId: attendanceRecords.subjectId,
          week: attendanceRecords.week,
          classesHeld: attendanceRecords.classesHeld,
          classesAttended: attendanceRecords.classesAttended,
        })
        .from(attendanceRecords),
      db
        .select({
          studentId: marksRecords.studentId,
          subjectId: marksRecords.subjectId,
          assessment: marksRecords.assessment,
          marksObtained: marksRecords.marksObtained,
          maxMarks: marksRecords.maxMarks,
        })
        .from(marksRecords),
      db.select().from(importBatches).orderBy(desc(importBatches.createdAt)).limit(25),
    ]);

  const thresholds = thresholdsOf(config);
  const studentInsights = buildStudentInsights(
    studentRows,
    subjectRows,
    attendanceRows,
    marksRows,
    thresholds,
  ).sort((a, b) => a.rollNo.localeCompare(b.rollNo));
  const subjectInsights = buildSubjectInsights(
    subjectRows,
    studentInsights,
    attendanceRows,
    thresholds,
  );

  return {
    config,
    thresholds,
    students: studentRows,
    subjects: subjectRows,
    attendance: attendanceRows,
    marks: marksRows,
    batches: batchRows,
    studentInsights,
    subjectInsights,
  };
});

export async function getStudentInsights(): Promise<StudentInsight[]> {
  const dataset = await loadDataset();
  return dataset.studentInsights;
}

export async function getSubjectInsights(): Promise<SubjectInsight[]> {
  const dataset = await loadDataset();
  return dataset.subjectInsights;
}

export async function getStudentByRoll(rollNo: string): Promise<StudentInsight | null> {
  const dataset = await loadDataset();
  return (
    dataset.studentInsights.find(
      (student) => student.rollNo.toLowerCase() === rollNo.toLowerCase(),
    ) ?? null
  );
}

export async function getSubjectByCode(code: string): Promise<SubjectInsight | null> {
  const dataset = await loadDataset();
  return (
    dataset.subjectInsights.find(
      (subject) => subject.code.toLowerCase() === code.toLowerCase(),
    ) ?? null
  );
}

export async function getImportHistory(limit = 12) {
  const batches = await db
    .select()
    .from(importBatches)
    .orderBy(desc(importBatches.createdAt))
    .limit(limit);
  return batches;
}

export async function getDashboard(): Promise<DashboardPayload> {
  const dataset = await loadDataset();
  const counts = riskCounts(dataset.studentInsights);
  const totalHeld = dataset.attendance.reduce((sum, row) => sum + row.classesHeld, 0);
  const totalAttended = dataset.attendance.reduce((sum, row) => sum + row.classesAttended, 0);
  const totalObtained = dataset.marks.reduce((sum, row) => sum + row.marksObtained, 0);
  const totalMax = dataset.marks.reduce((sum, row) => sum + row.maxMarks, 0);

  const bucketMap = new Map<string, number>([
    ["< 40%", 0],
    ["40-50%", 0],
    ["50-60%", 0],
    ["60-75%", 0],
    ["75-90%", 0],
    ["90-100%", 0],
  ]);
  for (const student of dataset.studentInsights) {
    if (student.attendancePct === null) continue;
    const label = attendanceBucketLabel(student.attendancePct);
    bucketMap.set(label, (bucketMap.get(label) ?? 0) + 1);
  }

  const attention = [...dataset.studentInsights]
    .sort(sortByAttention)
    .slice(0, 8)
    .map((student) => ({
      rollNo: student.rollNo,
      name: student.name,
      section: student.section,
      attendancePct: student.attendancePct,
      marksPct: student.marksPct,
      risk: student.risk,
      riskScore: student.riskScore,
      flags: student.flags,
      recommendation: student.recommendation,
    }));

  return {
    config: dataset.config,
    generatedAt: new Date().toISOString(),
    totals: {
      students: dataset.students.length,
      subjects: dataset.subjects.length,
      attendanceRecords: dataset.attendance.length,
      marksRecords: dataset.marks.length,
      cohortAttendance: pctOf(totalAttended, totalHeld),
      cohortMarks: pctOf(totalObtained, totalMax),
      atRisk: counts.critical + counts["at-risk"],
      critical: counts.critical,
      watch: counts.watch,
      onTrack: counts["on-track"],
      belowThresholdSubjects: dataset.subjectInsights.filter(
        (subject) =>
          (subject.avgAttendance !== null &&
            subject.avgAttendance < dataset.thresholds.attendanceThreshold) ||
          (subject.avgMarks !== null && subject.avgMarks < dataset.thresholds.marksThreshold),
      ).length,
    },
    weekly: cohortWeekly(dataset.attendance),
    subjectPerformance: dataset.subjectInsights.map((subject) => ({
      code: subject.code,
      name: subject.name,
      attendancePct: subject.avgAttendance,
      marksPct: subject.avgMarks,
      students: subject.studentCount,
    })),
    attendanceBuckets: [...bucketMap.entries()].map(([label, count]) => ({ label, count })),
    attention,
    imports: dataset.batches.slice(0, 6).map((batch) => ({
      id: batch.id,
      kind: batch.kind,
      fileName: batch.fileName,
      status: batch.status,
      totalRows: batch.totalRows,
      insertedRows: batch.insertedRows,
      updatedRows: batch.updatedRows,
      skippedRows: batch.skippedRows,
      createdAt: batch.createdAt.toISOString(),
    })),
  };
}
