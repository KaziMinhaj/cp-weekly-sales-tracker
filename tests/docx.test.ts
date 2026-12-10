import { describe, it, expect } from "vitest";
import JSZip from "jszip";
import { buildWeeklyDocx, docxFileName } from "@/lib/docx";
import { computeWeek, type EntryLite } from "@/lib/week";
import { rowsToEmployees, buildPreview } from "@/lib/employees-import";

const e = (date: string, region: string, sup: number, col: number, asm: string, asmS: number, tso: string, tsoS: number): EntryLite => ({
  date, region, supplementSales: sup, collegeSales: col, bestAsmName: asm, bestAsmSales: asmS, bestTsoName: tso, bestTsoSales: tsoS,
});

describe("docx generation", () => {
  it("builds a valid editable docx with expected content", async () => {
    const entries = [e("2026-10-31", "CENTRAL", 100, 200, "রেজাউল করিম", 87, "আব্দুস সালাম", 40), e("2026-11-01", "EAST", 10, 11, "নাজমুল হোসেন", 30, "আলহাজ্ব উদ্দিন", 20)];
    const w = computeWeek("2026-10-31", entries, ["2026-11-02"], "2026-11-06");
    const buf = await buildWeeklyDocx(w);
    const zip = await JSZip.loadAsync(buf);
    const xml = await zip.file("word/document.xml")!.async("string");
    for (const s of ["সাপ্তাহিক সেলস রেজাল্ট", "৩১ অক্টোবর – ০৫ নভেম্বর ২০২৬", "মোট সাপ্তাহিক সেলস: ৩২১", "শনিবার - ৩১/১০/২০২৬", "ছুটি", "দিনের সেরা পারফর্মার", "রেজাউল করিম (৮৭)", "রিজিওন ভিত্তিক ফলাফল", "সেরা রিজিওন: সেন্ট্রাল", "Nirmala UI", 'w:w="12240"', 'w:fill="F2F2F2"']) {
      expect(xml).toContain(s);
    }
    expect(xml).toContain('w:gridSpan w:val="5"');
  });
  it("file name", () => {
    expect(docxFileName("2026-10-31", "2026-11-05")).toBe("Weekly_Sales_Result_31-10-2026_to_05-11-2026.docx");
  });
});

describe("employee import", () => {
  const rows = [
    ["Employee ID", "Employee Name", "Role", "Status", "Assigned Area", "Bengali Name", "Other spellings used in reports"],
    ["1", "Admin One", "Admin", "Active", "", "", ""],
    ["2", "Karim", "RTRSI", "Active", "Savar", "করিম", "Kareem"],
    ["3", "Rahim", "ASM", "Inactive", "Dhaka", "", ""],
    ["4", "NoRole", "", "Active", "", "", ""],
    ["5", "Sub", "Sub Admin", "Active", "", "", ""],
  ];
  it("filters admins, maps TSO roles, previews", () => {
    const list = rowsToEmployees(rows);
    expect(list.map((x) => x.employeeId)).toEqual(["2", "3"]);
    expect(list[0].role).toBe("TSO");
    expect(list[0].territory).toBe("Savar");
    expect(list[1].area).toBe("Dhaka");
    const p = buildPreview(list, [{ ...list[1], nameEnglish: "Old" }]);
    expect(p.added.length).toBe(1);
    expect(p.changed.length).toBe(1);
    expect(p.warnings.noBengali.length).toBe(0); // inactive without Bengali is not warned
  });
});

describe("real users sheet format", () => {
  const H = ["Sl", "Employee ID", "Employee Name", "Email", "Mobile No", "Roles", "Address", "Assigned Area", "Assigned Area Code", "Status", "Created At"];
  const rows = [
    H,
    [1, "MKT161", "Sumon Chandra Biswash", "a@x.com", "017", "TSO", "", "Sumon Chandra Biswash (Chapainawabganj)", "MKT161", "Active", ""],
    [3, "MKT159", "Md Shefayet Hosain", "b@x.com", "012", "TSO (RTRSI)", "", "Md Shefayet Hosain (Chandpur)", "MKT159", "Inactive", ""],
    [4, "MKT158", "Pronob Sarker", "c@x.com", "013", "RSI", "", "Pronob Sarker (Central)", "MKT158", "Active", ""],
    [5, "admin", "Admin", "d@x.com", "014", "Admin", "", "Bangladesh", 101, "Active", ""],
    [6, "mis", "MIS", "e@x.com", "014", "Sub Admin", "", "National", 102, "Active", ""],
    [7, "MKT003", "Md Rezaul Karim", "f@x.com", "015", "ASM", "", "Md Rezaul Karim (Central Savar)", "MKT003", "Active", ""],
    [8, "MKT131", "Md Arif Hossen", "g@x.com", "016", "TSO,TSO (RTRSI)", "", "Md Arif Hossen", "MKT131", "Active", ""],
    [9, "", "", "", "", "", "", "Bangladesh", "", "Active", ""],
  ];
  it("maps roles, places and regions", () => {
    const l = rowsToEmployees(rows);
    expect(l.map((x) => x.employeeId)).toEqual(["MKT161", "MKT159", "MKT158", "MKT003", "MKT131"]);
    expect(l[0]).toMatchObject({ role: "TSO", territory: "Chapainawabganj", status: "Active" });
    expect(l[1]).toMatchObject({ role: "TSO", status: "Inactive" });
    expect(l[2]).toMatchObject({ role: "RSI", region: "CENTRAL", area: "" });
    expect(l[3]).toMatchObject({ role: "ASM", region: "CENTRAL", area: "Savar" });
    expect(l[4]).toMatchObject({ role: "TSO", territory: "" });
  });
  it("keeps Bengali names and spellings typed in the app on re-import", async () => {
    const { keepLocalFields } = await import("@/lib/employees-import");
    const next = rowsToEmployees(rows);
    const cur = [{ ...next[3], nameBengali: "রেজাউল করিম", alias: "Rezaul" }];
    const merged = keepLocalFields(next, cur);
    expect(merged[3]).toMatchObject({ nameBengali: "রেজাউল করিম", alias: "Rezaul" });
    expect(merged[0].nameBengali).toBe("");
  });
});
