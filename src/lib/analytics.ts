import type {
  AssessmentScore,
  RiskLevel,
  StudentInsight,
  StudentSubjectStat,
  SubjectInsight,
  Thresholds,
  WeeklyPoint,
} from "./types";

export interface RawAttendance {
  studentId: number;
  subjectId: number;
  week: number;
  classesHeld: number;
  classesAttended: number;
}

export interface RawMarks {
  studentId: number;
  subjectId: number;
  assessment: string;
  marksObtained: number;
  maxMarks: number;
}

export interface RawStudent {
  id: number;
  rollNo: string;
  name: string;
  email: string | null;
  program: string;
  section: string;
  year: number;
}

export interface RawSubject {
  id: number;
  code: string;
  name: string;
  faculty: string | null;
  credits: number;
  semester: number;
}

export const pctOf = (part: number, whole: number): number | null =>
  whole > 0 ? (part / whole) * 100 : null;

export const round1 = (value: number): number => Math.round(value * 10) / 10;

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));

const RISK_ORDER: Record<RiskLevel, number> = {
  critical: 0,
  "at-risk": 1,
  watch: 2,
  "on-track": 3,
};

export const riskRank = (risk: RiskLevel): number => RISK_ORDER[risk];

export function classifyRisk(
  attendancePct: number | null,
  marksPct: number | null,
  thresholds: Thresholds,
): RiskLevel {
  const attCritical = attendancePct !== null && attendancePct < thresholds.criticalAttendance;
  const marksCritical = marksPct !== null && marksPct < thresholds.criticalMarks;
  if (attCritical || marksCritical) return "critical";

  const attLow = attendancePct !== null && attendancePct < thresholds.attendanceThreshold;
  const marksLow = marksPct !== null && marksPct < thresholds.marksThreshold;
  if (attLow || marksLow) return "at-risk";

  const attWatch = attendancePct !== null && attendancePct < thresholds.attendanceThreshold + 8;
  const marksWatch = marksPct !== null && marksPct < thresholds.marksThreshold + 10;
  if (attWatch || marksWatch) return "watch";

  return "on-track";
}

export function attentionScore(
  attendancePct: number | null,
  marksPct: number | null,
  subjectRiskRatio: number,
  thresholds: Thresholds,
): number {
  const attGap =
    attendancePct === null
      ? 0
      : clamp01((thresholds.attendanceThreshold - attendancePct) / thresholds.attendanceThreshold);
  const marksGap =
    marksPct === null
      ? 0
      : clamp01((thresholds.marksThreshold - marksPct) / thresholds.marksThreshold);
  const score = 100 * (0.45 * attGap + 0.35 * marksGap + 0.2 * subjectRiskRatio);
  return Math.round(Math.min(100, Math.max(0, score)));
}

function buildFlags(
  attendancePct: number | null,
  marksPct: number | null,
  lowAttendanceSubjects: number,
  lowMarksSubjects: number,
  trendDelta: number | null,
  thresholds: Thresholds,
): string[] {
  const flags: string[] = [];
  if (attendancePct === null) flags.push("No attendance uploaded");
  else if (attendancePct < thresholds.criticalAttendance) flags.push("Critical attendance");
  else if (attendancePct < thresholds.attendanceThreshold) flags.push("Attendance below requirement");

  if (marksPct === null) flags.push("No marks uploaded");
  else if (marksPct < thresholds.criticalMarks) flags.push("Critical internal marks");
  else if (marksPct < thresholds.marksThreshold) flags.push("Failing internal marks");

  if (trendDelta !== null && trendDelta <= -8) flags.push("Attendance trending down");
  if (lowAttendanceSubjects > 0 && lowMarksSubjects > 0) flags.push("Struggling in multiple subjects");
  else if (lowMarksSubjects >= 2) flags.push(`${lowMarksSubjects} subjects below pass mark`);
  else if (lowAttendanceSubjects >= 2) flags.push(`Detained risk in ${lowAttendanceSubjects} subjects`);
  return flags;
}

function recommendationFor(flags: string[], risk: RiskLevel): string {
  if (risk === "on-track") return "Maintain current rhythm. Eligible for peer-mentor duty.";
  if (flags.includes("Critical attendance") && (flags.includes("Critical internal marks") || flags.includes("Failing internal marks"))) {
    return "Escalate to faculty mentor + guardian call; build a two-week catch-up plan for attendance and internals.";
  }
  if (flags.includes("Critical attendance")) return "Immediate attendance counselling; check for leave/medical documentation.";
  if (flags.includes("Attendance below requirement")) return "Set a daily check-in with class representative and monitor next two weeks.";
  if (flags.includes("Critical internal marks") || flags.includes("Failing internal marks")) {
    return "Schedule remedial classes and a re-test window for weak units.";
  }
  if (flags.includes("Attendance trending down")) return "Early nudge: ask about recent absences before the trend hardens.";
  return "Keep on watch list; recheck after the next assessment cycle.";
}

function buildWeekly(
  rows: RawAttendance[],
  studentId?: number,
  subjectId?: number,
): WeeklyPoint[] {
  const buckets = new Map<number, { held: number; attended: number }>();
  for (const row of rows) {
    if (studentId !== undefined && row.studentId !== studentId) continue;
    if (subjectId !== undefined && row.subjectId !== subjectId) continue;
    const bucket = buckets.get(row.week) ?? { held: 0, attended: 0 };
    bucket.held += row.classesHeld;
    bucket.attended += row.classesAttended;
    buckets.set(row.week, bucket);
  }
  return [...buckets.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([week, value]) => ({
      week,
      classesHeld: value.held,
      classesAttended: value.attended,
      attendancePct: pctOf(value.attended, value.held),
    }));
}

function trendDeltaFrom(weekly: WeeklyPoint[]): number | null {
  const withData = weekly.filter((point) => point.attendancePct !== null);
  if (withData.length < 4) return null;
  const recent = withData.slice(-3);
  const earlier = withData.slice(0, Math.max(1, withData.length - 3));
  const avg = (points: WeeklyPoint[]) =>
    points.reduce((sum, point) => sum + (point.attendancePct ?? 0), 0) / points.length;
  const delta = avg(recent) - avg(earlier);
  return round1(delta);
}

export function buildStudentInsights(
  students: RawStudent[],
  subjects: RawSubject[],
  attendance: RawAttendance[],
  marks: RawMarks[],
  thresholds: Thresholds,
): StudentInsight[] {
  const subjectById = new Map(subjects.map((subject) => [subject.id, subject]));
  const attendanceByStudent = new Map<number, RawAttendance[]>();
  const marksByStudent = new Map<number, RawMarks[]>();

  for (const row of attendance) {
    const list = attendanceByStudent.get(row.studentId) ?? [];
    list.push(row);
    attendanceByStudent.set(row.studentId, list);
  }
  for (const row of marks) {
    const list = marksByStudent.get(row.studentId) ?? [];
    list.push(row);
    marksByStudent.set(row.studentId, list);
  }

  return students.map((student) => {
    const attRows = attendanceByStudent.get(student.id) ?? [];
    const markRows = marksByStudent.get(student.id) ?? [];

    const subjectAttendance = new Map<number, { held: number; attended: number }>();
    for (const row of attRows) {
      const bucket = subjectAttendance.get(row.subjectId) ?? { held: 0, attended: 0 };
      bucket.held += row.classesHeld;
      bucket.attended += row.classesAttended;
      subjectAttendance.set(row.subjectId, bucket);
    }

    const subjectMarks = new Map<
      number,
      { obtained: number; max: number; assessments: AssessmentScore[] }
    >();
    for (const row of markRows) {
      const bucket = subjectMarks.get(row.subjectId) ?? { obtained: 0, max: 0, assessments: [] };
      bucket.obtained += row.marksObtained;
      bucket.max += row.maxMarks;
      bucket.assessments.push({
        assessment: row.assessment,
        obtained: row.marksObtained,
        max: row.maxMarks,
        pct: round1(pctOf(row.marksObtained, row.maxMarks) ?? 0),
      });
      subjectMarks.set(row.subjectId, bucket);
    }

    const subjectIds = [...new Set([...subjectAttendance.keys(), ...subjectMarks.keys()])];
    const subjectStats: StudentSubjectStat[] = subjectIds
      .map((subjectId) => {
        const subject = subjectById.get(subjectId);
        const att = subjectAttendance.get(subjectId) ?? { held: 0, attended: 0 };
        const mk = subjectMarks.get(subjectId) ?? { obtained: 0, max: 0, assessments: [] };
        const attendancePct = pctOf(att.attended, att.held);
        const marksPct = pctOf(mk.obtained, mk.max);
        return {
          subjectId,
          code: subject?.code ?? "—",
          name: subject?.name ?? "Unknown subject",
          faculty: subject?.faculty ?? null,
          classesHeld: att.held,
          classesAttended: att.attended,
          attendancePct,
          marksObtained: mk.obtained,
          marksMax: mk.max,
          marksPct,
          assessments: mk.assessments.sort((a, b) => a.assessment.localeCompare(b.assessment)),
          lowAttendance: attendancePct !== null && attendancePct < thresholds.attendanceThreshold,
          lowMarks: marksPct !== null && marksPct < thresholds.marksThreshold,
          risk: classifyRisk(attendancePct, marksPct, thresholds),
        } satisfies StudentSubjectStat;
      })
      .sort((a, b) => a.code.localeCompare(b.code));

    const held = attRows.reduce((sum, row) => sum + row.classesHeld, 0);
    const attended = attRows.reduce((sum, row) => sum + row.classesAttended, 0);
    const obtained = markRows.reduce((sum, row) => sum + row.marksObtained, 0);
    const max = markRows.reduce((sum, row) => sum + row.maxMarks, 0);
    const attendancePct = pctOf(attended, held);
    const marksPct = pctOf(obtained, max);
    const lowAttendanceSubjects = subjectStats.filter((stat) => stat.lowAttendance).length;
    const lowMarksSubjects = subjectStats.filter((stat) => stat.lowMarks).length;
    const risk = classifyRisk(attendancePct, marksPct, thresholds);
    const weekly = buildWeekly(attRows);
    const trendDelta = trendDeltaFrom(weekly);
    const subjectRiskRatio =
      subjectStats.length === 0
        ? 0
        : subjectStats.filter((stat) => stat.risk === "critical" || stat.risk === "at-risk").length /
          subjectStats.length;
    const flags = buildFlags(
      attendancePct,
      marksPct,
      lowAttendanceSubjects,
      lowMarksSubjects,
      trendDelta,
      thresholds,
    );

    return {
      ...student,
      classesHeld: held,
      classesAttended: attended,
      attendancePct,
      marksObtained: round1(obtained),
      marksMax: max,
      marksPct,
      subjectCount: subjectStats.length,
      assessmentCount: markRows.length,
      lowAttendanceSubjects,
      lowMarksSubjects,
      riskScore: attentionScore(attendancePct, marksPct, subjectRiskRatio, thresholds),
      risk,
      flags,
      weekly,
      subjectStats,
      trendDelta,
      recommendation: recommendationFor(flags, risk),
    } satisfies StudentInsight;
  });
}

const BUCKET_LABELS = ["< 40%", "40-50%", "50-60%", "60-75%", "75-90%", "90-100%"];

export function attendanceBucketLabel(value: number | null): string {
  if (value === null) return "No data";
  if (value < 40) return BUCKET_LABELS[0];
  if (value < 50) return BUCKET_LABELS[1];
  if (value < 60) return BUCKET_LABELS[2];
  if (value < 75) return BUCKET_LABELS[3];
  if (value < 90) return BUCKET_LABELS[4];
  return BUCKET_LABELS[5];
}

export function buildSubjectInsights(
  subjects: RawSubject[],
  studentInsights: StudentInsight[],
  attendance: RawAttendance[],
  thresholds: Thresholds,
): SubjectInsight[] {
  return subjects.map((subject) => {
    const stats = studentInsights
      .map((student) => ({
        student,
        stat: student.subjectStats.find((item) => item.subjectId === subject.id),
      }))
      .filter((entry): entry is { student: StudentInsight; stat: StudentSubjectStat } =>
        Boolean(entry.stat),
      );

    const rows = attendance.filter((row) => row.subjectId === subject.id);
    const held = rows.reduce((sum, row) => sum + row.classesHeld, 0);
    const attended = rows.reduce((sum, row) => sum + row.classesAttended, 0);
    const marksAvailable = stats.filter((entry) => entry.stat.marksPct !== null);
    const avgMarks = marksAvailable.length
      ? round1(
          marksAvailable.reduce((sum, entry) => sum + (entry.stat.marksPct ?? 0), 0) /
            marksAvailable.length,
        )
      : null;

    const buckets = new Map<string, number>();
    for (const label of BUCKET_LABELS) buckets.set(label, 0);
    for (const entry of marksAvailable) {
      const value = entry.stat.marksPct ?? 0;
      const index = value < 40 ? 0 : value < 50 ? 1 : value < 60 ? 2 : value < 75 ? 3 : value < 90 ? 4 : 5;
      const label = BUCKET_LABELS[index];
      buckets.set(label, (buckets.get(label) ?? 0) + 1);
    }

    return {
      ...subject,
      studentCount: stats.length,
      classesHeld: held,
      classesAttended: attended,
      avgAttendance: pctOf(attended, held),
      avgMarks,
      atRiskCount: stats.filter((entry) => entry.stat.risk === "at-risk").length,
      criticalCount: stats.filter((entry) => entry.stat.risk === "critical").length,
      weekly: buildWeekly(rows),
      distribution: [...buckets.entries()].map(([label, count]) => ({ label, count })),
      topPerformers: [...marksAvailable]
        .sort((a, b) => (b.stat.marksPct ?? 0) - (a.stat.marksPct ?? 0))
        .slice(0, 5)
        .map((entry) => ({
          rollNo: entry.student.rollNo,
          name: entry.student.name,
          marksPct: entry.stat.marksPct,
        })),
    } satisfies SubjectInsight;
  });
}

export function cohortWeekly(attendance: RawAttendance[]): WeeklyPoint[] {
  return buildWeekly(attendance);
}

export function riskCounts(insights: StudentInsight[]) {
  return {
    critical: insights.filter((student) => student.risk === "critical").length,
    "at-risk": insights.filter((student) => student.risk === "at-risk").length,
    watch: insights.filter((student) => student.risk === "watch").length,
    "on-track": insights.filter((student) => student.risk === "on-track").length,
  };
}

export const sortByAttention = (a: StudentInsight, b: StudentInsight): number =>
  b.riskScore - a.riskScore || riskRank(a.risk) - riskRank(b.risk) || a.name.localeCompare(b.name);
