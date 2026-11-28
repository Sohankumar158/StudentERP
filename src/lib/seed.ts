import { db } from "@/db";
import {
  appSettings,
  attendanceRecords,
  importBatches,
  marksRecords,
  students,
  subjects,
} from "@/db/schema";
import { sql } from "drizzle-orm";

const NAMES = [
  "Aarav Sharma",
  "Diya Patel",
  "Vivaan Reddy",
  "Ananya Nair",
  "Ishaan Gupta",
  "Meera Krishnan",
  "Aditya Verma",
  "Sanya Bhatt",
  "Kabir Malhotra",
  "Riya Deshmukh",
  "Arjun Iyer",
  "Neha Kulkarni",
  "Rohan Das",
  "Isha Joshi",
  "Dev Mehta",
  "Tara Pillai",
  "Yash Chauhan",
  "Sneha Rao",
  "Aryan Bansal",
  "Kavya Menon",
  "Nikhil Saxena",
  "Pooja Yadav",
  "Rahul Tiwari",
  "Aisha Khan",
  "Siddharth Jain",
  "Lakshmi Suresh",
  "Manav Kapoor",
  "Trisha Ghosh",
  "Harsh Vardhan",
  "Nikita Sinha",
  "Om Prakash",
  "Sara Fernandes",
  "Ved Agarwal",
  "Anjali Mishra",
  "Karan Shetty",
  "Divya Balan",
  "Aman George",
  "Ritika Bose",
  "Sahil Qureshi",
  "Nandini Hegde",
  "Varun Prasad",
  "Zoya Siddiqui",
];

const SUBJECT_SEED = [
  { code: "CS301", name: "Data Structures & Algorithms", faculty: "Dr. Meera Iyer", credits: 4, difficulty: 1.06 },
  { code: "CS302", name: "Database Management Systems", faculty: "Prof. Arjun Rao", credits: 4, difficulty: 0.98 },
  { code: "CS303", name: "Operating Systems", faculty: "Dr. Neha Kulkarni", credits: 4, difficulty: 1.02 },
  { code: "CS304", name: "Computer Networks", faculty: "Prof. Sameer Khan", credits: 3, difficulty: 0.94 },
  { code: "CS305", name: "Software Engineering", faculty: "Dr. Priya Menon", credits: 3, difficulty: 0.9 },
  { code: "MA301", name: "Discrete Mathematics", faculty: "Prof. Ritu Sharma", credits: 3, difficulty: 1.1 },
];

const ASSESSMENTS = [
  { name: "Internal 1", max: 25 },
  { name: "Internal 2", max: 25 },
  { name: "Mid Semester", max: 30 },
  { name: "Assignment", max: 20 },
];

const WEEKS = 12;

function mulberry32(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Archetype = "strong" | "watch" | "attendance-risk" | "marks-risk" | "critical";

function archetypeFor(index: number): Archetype {
  const slot = index % 20;
  if (slot < 1) return "critical";
  if (slot < 4) return "attendance-risk";
  if (slot < 6) return "marks-risk";
  if (slot < 9) return "watch";
  return "strong";
}

const ATTENDANCE_BASE: Record<Archetype, number> = {
  strong: 0.93,
  watch: 0.81,
  "attendance-risk": 0.69,
  "marks-risk": 0.9,
  critical: 0.55,
};

const MARKS_BASE: Record<Archetype, number> = {
  strong: 0.82,
  watch: 0.54,
  "attendance-risk": 0.68,
  "marks-risk": 0.34,
  critical: 0.3,
};

export async function seedDemoData(): Promise<{ students: number; subjects: number }> {
  const random = mulberry32(20260214);

  await db.delete(importBatches);
  await db.delete(students);
  await db.delete(subjects);

  const subjectRows = await db
    .insert(subjects)
    .values(
      SUBJECT_SEED.map((subject) => ({
        code: subject.code,
        name: subject.name,
        faculty: subject.faculty,
        credits: subject.credits,
        semester: 5,
      })),
    )
    .returning({ id: subjects.id, code: subjects.code });

  const subjectIdByCode = new Map(subjectRows.map((row) => [row.code, row.id]));

  const studentRows = await db
    .insert(students)
    .values(
      NAMES.map((name, index) => ({
        rollNo: `22CSE${String(index + 1).padStart(3, "0")}`,
        name,
        email: `22cse${String(index + 1).padStart(3, "0")}@student.northfield.edu`,
        program: "B.Tech CSE",
        section: index % 3 === 0 ? "B" : "A",
        year: 3,
      })),
    )
    .returning({ id: students.id, rollNo: students.rollNo });

  const attendanceValues: (typeof attendanceRecords.$inferInsert)[] = [];
  const marksValues: (typeof marksRecords.$inferInsert)[] = [];

  studentRows.forEach((student, studentIndex) => {
    const archetype = archetypeFor(studentIndex);
    const attBase = ATTENDANCE_BASE[archetype];
    const marksBase = MARKS_BASE[archetype];

    SUBJECT_SEED.forEach((subject, subjectIndex) => {
      const subjectId = subjectIdByCode.get(subject.code);
      if (!subjectId) return;

      for (let week = 1; week <= WEEKS; week += 1) {
        const held = week % 3 === 0 ? 5 : 4;
        const drift =
          archetype === "attendance-risk" || archetype === "critical"
            ? -(week - 1) * 0.008
            : (random() - 0.5) * 0.02;
        const rate = Math.min(
          1,
          Math.max(0.18, attBase + drift + (random() - 0.5) * 0.14 - (subject.difficulty - 1) * 0.1),
        );
        const attended = Math.max(0, Math.min(held, Math.round(held * rate)));
        attendanceValues.push({
          studentId: student.id,
          subjectId,
          week,
          classesHeld: held,
          classesAttended: attended,
        });
      }

      ASSESSMENTS.forEach((assessment, assessmentIndex) => {
        const variance = (random() - 0.5) * 0.18;
        const scorePct = Math.min(
          0.98,
          Math.max(
            0.12,
            marksBase * subject.difficulty +
              variance +
              assessmentIndex * (archetype === "strong" ? 0.018 : -0.006) -
              (subjectIndex === 5 ? 0.03 : 0),
          ),
        );
        const obtained = Math.round(scorePct * assessment.max * 2) / 2;
        marksValues.push({
          studentId: student.id,
          subjectId,
          assessment: assessment.name,
          marksObtained: obtained,
          maxMarks: assessment.max,
        });
      });
    });
  });

  for (let index = 0; index < attendanceValues.length; index += 500) {
    await db.insert(attendanceRecords).values(attendanceValues.slice(index, index + 500));
  }
  for (let index = 0; index < marksValues.length; index += 500) {
    await db.insert(marksRecords).values(marksValues.slice(index, index + 500));
  }

  await db.insert(importBatches).values([
    {
      kind: "attendance",
      fileName: "attendance_weeks_1_6.csv",
      status: "completed",
      totalRows: studentRows.length * SUBJECT_SEED.length * 6,
      insertedRows: studentRows.length * SUBJECT_SEED.length * 6,
      updatedRows: 0,
      skippedRows: 0,
      createdStudents: studentRows.length,
      createdSubjects: SUBJECT_SEED.length,
      errors: [],
    },
    {
      kind: "marks",
      fileName: "internals_sem5.xlsx",
      status: "completed",
      totalRows: marksValues.length / 2,
      insertedRows: marksValues.length / 2,
      updatedRows: 0,
      skippedRows: 0,
      createdStudents: 0,
      createdSubjects: 0,
      errors: [],
    },
    {
      kind: "attendance",
      fileName: "attendance_weeks_7_12.csv",
      status: "partial",
      totalRows: studentRows.length * SUBJECT_SEED.length * 6,
      insertedRows: studentRows.length * SUBJECT_SEED.length * 6,
      updatedRows: 0,
      skippedRows: 3,
      createdStudents: 0,
      createdSubjects: 0,
      errors: [
        { row: 47, message: "classes_attended is greater than classes_held" },
        { row: 118, message: "week must be a number between 1 and 52" },
        { row: 266, message: "roll_no is required" },
      ],
    },
  ]);

  await ensureSettings();

  return {
    students: studentRows.length,
    subjects: subjectRows.length,
  };
}

export async function ensureSettings() {
  await db
    .insert(appSettings)
    .values({ id: 1 })
    .onConflictDoNothing({ target: appSettings.id });
}

let seedPromise: Promise<unknown> | null = null;

async function isEmpty(): Promise<boolean> {
  const [row] = await db.select({ count: sql<number>`count(*)::int` }).from(students);
  return (row?.count ?? 0) === 0;
}

/**
 * Lazy bootstrap so a freshly-created database still shows a populated dashboard.
 * Guarded so concurrent requests cannot double-seed.
 */
export async function ensureSeeded(): Promise<void> {
  if (seedPromise) {
    await seedPromise;
    return;
  }
  if (!(await isEmpty())) {
    await ensureSettings();
    return;
  }
  seedPromise = seedDemoData();
  try {
    await seedPromise;
  } finally {
    seedPromise = null;
  }
}
