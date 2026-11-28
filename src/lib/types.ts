export type RiskLevel = "critical" | "at-risk" | "watch" | "on-track";

export interface Thresholds {
  attendanceThreshold: number;
  marksThreshold: number;
  criticalAttendance: number;
  criticalMarks: number;
}

export interface AppConfig extends Thresholds {
  institutionName: string;
  termLabel: string;
}

export interface AssessmentScore {
  assessment: string;
  obtained: number;
  max: number;
  pct: number;
}

export interface StudentSubjectStat {
  subjectId: number;
  code: string;
  name: string;
  faculty: string | null;
  classesHeld: number;
  classesAttended: number;
  attendancePct: number | null;
  marksObtained: number;
  marksMax: number;
  marksPct: number | null;
  assessments: AssessmentScore[];
  lowAttendance: boolean;
  lowMarks: boolean;
  risk: RiskLevel;
}

export interface WeeklyPoint {
  week: number;
  attendancePct: number | null;
  classesHeld: number;
  classesAttended: number;
}

export interface StudentInsight {
  id: number;
  rollNo: string;
  name: string;
  email: string | null;
  program: string;
  section: string;
  year: number;
  classesHeld: number;
  classesAttended: number;
  attendancePct: number | null;
  marksObtained: number;
  marksMax: number;
  marksPct: number | null;
  subjectCount: number;
  assessmentCount: number;
  lowAttendanceSubjects: number;
  lowMarksSubjects: number;
  riskScore: number;
  risk: RiskLevel;
  flags: string[];
  weekly: WeeklyPoint[];
  subjectStats: StudentSubjectStat[];
  trendDelta: number | null;
  recommendation: string;
}

export interface SubjectInsight {
  id: number;
  code: string;
  name: string;
  faculty: string | null;
  credits: number;
  semester: number;
  studentCount: number;
  classesHeld: number;
  classesAttended: number;
  avgAttendance: number | null;
  avgMarks: number | null;
  atRiskCount: number;
  criticalCount: number;
  weekly: WeeklyPoint[];
  distribution: { label: string; count: number }[];
  topPerformers: { rollNo: string; name: string; marksPct: number | null }[];
}

export interface DashboardPayload {
  config: AppConfig;
  generatedAt: string;
  totals: {
    students: number;
    subjects: number;
    attendanceRecords: number;
    marksRecords: number;
    cohortAttendance: number | null;
    cohortMarks: number | null;
    atRisk: number;
    critical: number;
    watch: number;
    onTrack: number;
    belowThresholdSubjects: number;
  };
  weekly: WeeklyPoint[];
  subjectPerformance: {
    code: string;
    name: string;
    attendancePct: number | null;
    marksPct: number | null;
    students: number;
  }[];
  attendanceBuckets: { label: string; count: number }[];
  attention: {
    rollNo: string;
    name: string;
    section: string;
    attendancePct: number | null;
    marksPct: number | null;
    risk: RiskLevel;
    riskScore: number;
    flags: string[];
    recommendation: string;
  }[];
  imports: {
    id: number;
    kind: string;
    fileName: string;
    status: string;
    totalRows: number;
    insertedRows: number;
    updatedRows: number;
    skippedRows: number;
    createdAt: string;
  }[];
}
