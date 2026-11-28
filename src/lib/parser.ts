import * as XLSX from "xlsx";

export type ImportKind = "attendance" | "marks";

export interface RowError {
  row: number;
  message: string;
}

export interface AttendanceRow {
  row: number;
  rollNo: string;
  studentName: string | null;
  subjectCode: string;
  subjectName: string | null;
  week: number;
  classesHeld: number;
  classesAttended: number;
}

export interface MarksRow {
  row: number;
  rollNo: string;
  studentName: string | null;
  subjectCode: string;
  subjectName: string | null;
  assessment: string;
  marksObtained: number;
  maxMarks: number;
}

export interface ParseResult {
  kind: ImportKind;
  fileName: string;
  sheetName: string;
  totalRows: number;
  columns: string[];
  mappedColumns: string[];
  attendanceRows: AttendanceRow[];
  marksRows: MarksRow[];
  errors: RowError[];
  preview: Record<string, string | number>[];
}

const FIELD_ALIASES: Record<string, string[]> = {
  rollNo: ["roll no", "rollno", "roll", "roll number", "roll num", "student roll no", "student id", "student code", "enrollment no", "enrollment number", "reg no", "registration no"],
  studentName: ["student name", "name", "student", "full name", "candidate name"],
  subjectCode: ["subject code", "subjectcode", "subject cd", "course code", "coursecode", "sub code", "code"],
  subjectName: ["subject name", "subject", "course", "course name", "subject title"],
  week: ["week", "week no", "week number", "week no.", "wk"],
  classesHeld: ["classes held", "class held", "total classes", "classes conducted", "total lectures", "lectures held", "held", "total periods"],
  classesAttended: ["classes attended", "class attended", "attended", "present", "lectures attended", "periods attended", "total attended"],
  assessment: ["assessment", "assessment name", "exam", "exam type", "exam name", "test", "component", "evaluation"],
  marksObtained: ["marks obtained", "mark obtained", "marks", "mark", "score", "obtained", "obtained marks", "scored", "secured marks"],
  maxMarks: ["max marks", "maximum marks", "max", "total marks", "out of", "outoff", "max score"],
};

const REQUIRED_FIELDS: Record<ImportKind, string[]> = {
  attendance: ["rollNo", "classesHeld", "classesAttended"],
  marks: ["rollNo", "marksObtained"],
};

const normalizeKey = (value: unknown): string =>
  String(value ?? "")
    .replace(/^\uFEFF/, "")
    .toLowerCase()
    .replace(/[_\-/.]+/g, " ")
    .replace(/[^a-z0-9 ]/g, "")
    .replace(/\s+/g, " ")
    .trim();

function buildColumnMap(headers: unknown[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const header of headers) {
    const normalized = normalizeKey(header);
    if (!normalized) continue;
    for (const [field, aliases] of Object.entries(FIELD_ALIASES)) {
      if (map.has(field)) continue;
      if (normalized === normalizeKey(field) || aliases.includes(normalized)) {
        map.set(field, String(header));
        break;
      }
    }
  }
  return map;
}

function textValue(value: unknown): string {
  if (value === null || value === undefined) return "";
  return String(value).trim();
}

function numberValue(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  const cleaned = String(value).replace(/%/g, "").replace(/,/g, "").trim();
  if (!cleaned) return null;
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : null;
}

function toSubjectCode(value: string): string {
  const cleaned = value.trim();
  if (!cleaned) return "";
  if (/^[A-Za-z0-9 .-]{2,14}$/.test(cleaned)) {
    return cleaned.toUpperCase().replace(/\s+/g, "");
  }
  const initials = cleaned
    .split(/\s+/)
    .filter((word) => /[A-Za-z]/.test(word[0] ?? ""))
    .map((word) => word[0]?.toUpperCase() ?? "")
    .join("");
  return (initials || cleaned.slice(0, 8)).toUpperCase();
}

export function parseWorkbook(
  buffer: ArrayBuffer,
  kind: ImportKind,
  fileName: string,
): ParseResult {
  const workbook = XLSX.read(buffer, { type: "array", cellDates: false });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) {
    return {
      kind,
      fileName,
      sheetName: "",
      totalRows: 0,
      columns: [],
      mappedColumns: [],
      attendanceRows: [],
      marksRows: [],
      errors: [{ row: 0, message: "The file has no sheets." }],
      preview: [],
    };
  }

  const sheet = workbook.Sheets[sheetName];
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    blankrows: false,
    defval: "",
    raw: true,
  });

  if (matrix.length === 0) {
    return {
      kind,
      fileName,
      sheetName,
      totalRows: 0,
      columns: [],
      mappedColumns: [],
      attendanceRows: [],
      marksRows: [],
      errors: [{ row: 0, message: "The file is empty." }],
      preview: [],
    };
  }

  const headerRow = matrix[0] ?? [];
  const columnMap = buildColumnMap(headerRow);
  const columns = headerRow.map((header) => textValue(header)).filter(Boolean);
  const mappedColumns = [...columnMap.values()];
  const errors: RowError[] = [];

  for (const field of REQUIRED_FIELDS[kind]) {
    if (!columnMap.has(field)) {
      const label =
        field === "rollNo"
          ? "roll_no"
          : field === "classesHeld"
            ? "classes_held"
            : field === "classesAttended"
              ? "classes_attended"
              : "marks_obtained";
      errors.push({ row: 0, message: `Missing required column: ${label}` });
    }
  }
  if (!columnMap.has("subjectCode") && !columnMap.has("subjectName")) {
    errors.push({ row: 0, message: "Missing required column: subject_code (or subject_name)" });
  }
  if (kind === "marks" && !columnMap.has("assessment")) {
    errors.push({ row: 0, message: "Missing required column: assessment" });
  }

  if (errors.length > 0) {
    return {
      kind,
      fileName,
      sheetName,
      totalRows: Math.max(0, matrix.length - 1),
      columns,
      mappedColumns,
      attendanceRows: [],
      marksRows: [],
      errors,
      preview: [],
    };
  }

  const read = (row: unknown[], field: string): unknown => {
    const header = columnMap.get(field);
    if (!header) return "";
    const index = headerRow.findIndex((cell) => String(cell) === header);
    return index >= 0 ? row[index] : "";
  };

  const attendanceRows: AttendanceRow[] = [];
  const marksRows: MarksRow[] = [];
  const preview: Record<string, string | number>[] = [];

  for (let index = 1; index < matrix.length; index += 1) {
    const raw = matrix[index] ?? [];
    const rowNumber = index + 1;
    const rollNo = textValue(read(raw, "rollNo")).toUpperCase();
    const subjectCodeRaw = textValue(read(raw, "subjectCode"));
    const subjectNameRaw = textValue(read(raw, "subjectName"));
    const subjectCode = subjectCodeRaw
      ? toSubjectCode(subjectCodeRaw)
      : toSubjectCode(subjectNameRaw);
    const studentName = textValue(read(raw, "studentName")) || null;

    const rowIsBlank = raw.every((cell) => textValue(cell) === "");
    if (rowIsBlank) continue;

    if (!rollNo) {
      errors.push({ row: rowNumber, message: "roll_no is required" });
      continue;
    }
    if (!subjectCode) {
      errors.push({ row: rowNumber, message: "subject_code is required" });
      continue;
    }

    if (kind === "attendance") {
      const held = numberValue(read(raw, "classesHeld"));
      const attended = numberValue(read(raw, "classesAttended"));
      const weekRaw = numberValue(read(raw, "week"));
      const week = weekRaw === null ? 1 : Math.round(weekRaw);

      if (held === null || held < 0) {
        errors.push({ row: rowNumber, message: "classes_held must be a number ≥ 0" });
        continue;
      }
      if (attended === null || attended < 0) {
        errors.push({ row: rowNumber, message: "classes_attended must be a number ≥ 0" });
        continue;
      }
      if (attended > held) {
        errors.push({ row: rowNumber, message: "classes_attended is greater than classes_held" });
        continue;
      }
      if (!Number.isInteger(week) || week < 1 || week > 52) {
        errors.push({ row: rowNumber, message: "week must be a whole number between 1 and 52" });
        continue;
      }
      attendanceRows.push({
        row: rowNumber,
        rollNo,
        studentName,
        subjectCode,
        subjectName: subjectNameRaw || null,
        week,
        classesHeld: held,
        classesAttended: attended,
      });
      if (preview.length < 8) {
        preview.push({
          row: rowNumber,
          roll_no: rollNo,
          student_name: studentName ?? "—",
          subject_code: subjectCode,
          week,
          classes_held: held,
          classes_attended: attended,
        });
      }
    } else {
      const assessmentRaw = textValue(read(raw, "assessment")) || "Internal 1";
      const obtained = numberValue(read(raw, "marksObtained"));
      const maxRaw = numberValue(read(raw, "maxMarks"));
      const maxMarks = maxRaw === null || maxRaw <= 0 ? 100 : maxRaw;

      if (obtained === null || obtained < 0) {
        errors.push({ row: rowNumber, message: "marks_obtained must be a number ≥ 0" });
        continue;
      }
      if (obtained > maxMarks) {
        errors.push({ row: rowNumber, message: "marks_obtained is greater than max_marks" });
        continue;
      }
      marksRows.push({
        row: rowNumber,
        rollNo,
        studentName,
        subjectCode,
        subjectName: subjectNameRaw || null,
        assessment: assessmentRaw,
        marksObtained: Math.round(obtained * 100) / 100,
        maxMarks: Math.round(maxMarks * 100) / 100,
      });
      if (preview.length < 8) {
        preview.push({
          row: rowNumber,
          roll_no: rollNo,
          student_name: studentName ?? "—",
          subject_code: subjectCode,
          assessment: assessmentRaw,
          marks_obtained: obtained,
          max_marks: maxMarks,
        });
      }
    }
  }

  return {
    kind,
    fileName,
    sheetName,
    totalRows: Math.max(0, matrix.length - 1),
    columns,
    mappedColumns,
    attendanceRows,
    marksRows,
    errors,
    preview,
  };
}

export const TEMPLATES: Record<ImportKind, { headers: string[]; sample: string[][] }> = {
  attendance: {
    headers: [
      "roll_no",
      "student_name",
      "subject_code",
      "subject_name",
      "week",
      "classes_held",
      "classes_attended",
    ],
    sample: [
      ["22CSE001", "Aarav Sharma", "CS301", "Data Structures & Algorithms", "1", "4", "4"],
      ["22CSE001", "Aarav Sharma", "CS302", "Database Management Systems", "1", "4", "3"],
      ["22CSE002", "Diya Patel", "CS301", "Data Structures & Algorithms", "1", "4", "2"],
      ["22CSE002", "Diya Patel", "CS303", "Operating Systems", "2", "5", "5"],
    ],
  },
  marks: {
    headers: [
      "roll_no",
      "student_name",
      "subject_code",
      "subject_name",
      "assessment",
      "marks_obtained",
      "max_marks",
    ],
    sample: [
      ["22CSE001", "Aarav Sharma", "CS301", "Data Structures & Algorithms", "Internal 1", "21", "25"],
      ["22CSE001", "Aarav Sharma", "CS302", "Database Management Systems", "Internal 1", "18", "25"],
      ["22CSE002", "Diya Patel", "CS301", "Data Structures & Algorithms", "Internal 1", "11", "25"],
      ["22CSE002", "Diya Patel", "CS303", "Operating Systems", "Mid Semester", "24", "30"],
    ],
  },
};
