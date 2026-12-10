import { describe, expect, it } from "vitest";
import { zipSync, strToU8 } from "fflate";
import { analyzeImportRows, normalizePhone, readStudentFile, suggestColumnMapping } from "@/lib/csv-import";
import { attendanceKey, calculateFeeTotals, isInInstitution, requireInstitutionId, upsertAttendanceRecord } from "@/lib/domain";
import { DEMO_WORKSPACE } from "@/lib/demo-data";

describe("CSV student import", () => {
  it("suggests familiar column headers", () => {
    const mapping = suggestColumnMapping(["Student Name", "Roll No", "Class", "Parent Phone"]);
    expect(mapping).toEqual({ name: 0, admissionNo: 1, grade: 2, guardianPhone: 3 });
  });

  it("validates rows and flags existing duplicates without importing them", () => {
    const headers = ["Student Name", "Admission No", "Grade", "Parent Name", "Parent Phone"];
    const mapping = suggestColumnMapping(headers);
    const rows = [
      ["New Learner", "NEW-21", "Grade 8", "Parent One", "+91 98765 10000"],
      [DEMO_WORKSPACE.students[0].name, DEMO_WORKSPACE.students[0].admissionNo, "Grade 10", "Sonal Mehta", DEMO_WORKSPACE.students[0].guardianPhone],
      ["", "", "", "", ""],
    ];
    const result = analyzeImportRows(headers, rows, mapping, DEMO_WORKSPACE.students, DEMO_WORKSPACE.batches);
    expect(result).toHaveLength(2);
    expect(result[0].input?.name).toBe("New Learner");
    expect(result[1].duplicate).toBe(true);
    expect(result[1].input).toBeUndefined();
  });

  it("normalizes Indian mobile numbers for duplicate checks", () => {
    expect(normalizePhone("+91 98765-43210")).toBe("9876543210");
  });
});

describe("XLSX student import", () => {
  it("reads shared strings and sparse worksheet columns from an Excel file", async () => {
    const file = xlsxFile();
    const rows = await readStudentFile(file);
    expect(rows[0]).toEqual(["Student name", "Admission number", "Grade", "Parent / guardian", "Parent phone"]);
    expect(rows[1]).toEqual(["Aarav Mehta", "CP2601", "Grade 9", "Sonal Mehta", "+91 98765 43210"]);
  });

  it("rejects workbook parts whose declared decompressed size exceeds the safety limit", async () => {
    const bytes = xlsxBytes();
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let patched = false;
    for (let offset = 0; offset < bytes.length - 46; offset += 1) {
      if (view.getUint32(offset, true) !== 0x02014b50) continue;
      const nameLength = view.getUint16(offset + 28, true);
      const name = new TextDecoder().decode(bytes.subarray(offset + 46, offset + 46 + nameLength));
      if (name !== "xl/workbook.xml") continue;
      view.setUint32(offset + 24, 10 * 1024 * 1024 + 1, true);
      patched = true;
      break;
    }
    expect(patched).toBe(true);
    await expect(readStudentFile(asFile(bytes))).rejects.toThrow("larger than the 10 MB safety limit");
  });
});

describe("tenant scope helpers", () => {
  it("matches records only for the active institution and fails closed without one", () => {
    expect(isInInstitution({ institution_id: "tenant-a" }, "tenant-a")).toBe(true);
    expect(isInInstitution({ institution_id: "tenant-b" }, "tenant-a")).toBe(false);
    expect(() => requireInstitutionId(null)).toThrow("An active institution is required");
  });
});

function xlsxBytes(): Uint8Array {
  const packageRelationships = `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="office" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`;
  const workbook = `<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Students" sheetId="1" r:id="sheet1"/></sheets></workbook>`;
  const workbookRelationships = `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="sheet1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="strings" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/sharedStrings" Target="sharedStrings.xml"/></Relationships>`;
  const sharedStrings = `<?xml version="1.0" encoding="UTF-8"?><sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><si><t>Student name</t></si><si><t>Admission number</t></si><si><t>Grade</t></si><si><t>Parent / guardian</t></si><si><t>Parent phone</t></si><si><t>Aarav Mehta</t></si><si><t>CP2601</t></si><si><t>Grade 9</t></si><si><t>Sonal Mehta</t></si><si><t>+91 98765 43210</t></si></sst>`;
  const worksheet = `<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="C1" t="s"><v>2</v></c><c r="D1" t="s"><v>3</v></c><c r="E1" t="s"><v>4</v></c></row><row r="2"><c r="A2" t="s"><v>5</v></c><c r="B2" t="s"><v>6</v></c><c r="C2" t="s"><v>7</v></c><c r="D2" t="s"><v>8</v></c><c r="E2" t="s"><v>9</v></c></row></sheetData></worksheet>`;
  const archive = zipSync({
    "_rels/.rels": strToU8(packageRelationships),
    "xl/workbook.xml": strToU8(workbook),
    "xl/_rels/workbook.xml.rels": strToU8(workbookRelationships),
    "xl/sharedStrings.xml": strToU8(sharedStrings),
    "xl/worksheets/sheet1.xml": strToU8(worksheet),
  });
  return archive;
}

function xlsxFile(): File {
  return asFile(xlsxBytes());
}

function asFile(bytes: Uint8Array): File {
  const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  return {
    name: "students.xlsx",
    size: bytes.byteLength,
    arrayBuffer: async () => buffer,
    text: async () => new TextDecoder().decode(bytes),
  } as File;
}

describe("fee and attendance domain logic", () => {
  it("calculates billed, collected and outstanding balances in integer minor units", () => {
    expect(calculateFeeTotals([{ id: "f1", studentId: "s1", installment: "Term 1", dueDate: "2026-12-10", amountMinor: 10000, paidMinor: 4000, status: "partial" }])).toEqual({ billedMinor: 10000, collectedMinor: 4000, outstandingMinor: 6000 });
  });

  it("uses one uniqueness key per institution batch, student and date and replaces duplicates", () => {
    const first = { id: "a", studentId: "s1", batchId: "b1", date: "2026-12-10", status: "present" as const, markedAt: "2026-12-10T09:00:00Z" };
    const second = { ...first, id: "b", status: "late" as const };
    expect(attendanceKey(first)).toBe("b1:s1:2026-12-10");
    expect(upsertAttendanceRecord([first], second)).toEqual([second]);
  });
});
