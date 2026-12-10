import { describe, it, expect } from "vitest";
import { parseDisplay, fmtFile, addDays, dayNameBn, fmtDate, todayDhaka, weekDays, weekFriday, weekLabel, weekRangeBn, weekStart } from "@/lib/dates";

describe("week calculation", () => {
  it("week starts on Saturday", () => {
    expect(weekStart("2026-12-10")).toBe("2026-12-05"); // Thursday
    expect(weekStart("2026-12-05")).toBe("2026-12-05"); // Saturday
    expect(weekStart("2026-12-11")).toBe("2026-12-05"); // Friday belongs to the same week
    expect(weekStart("2026-12-12")).toBe("2026-12-12"); // next Saturday
    expect(weekStart("2026-12-06")).toBe("2026-12-05"); // Sunday
  });
  it("Saturday..Thursday plus Friday separately", () => {
    const d = weekDays("2026-12-05");
    expect(d).toEqual(["2026-12-05", "2026-12-06", "2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10"]);
    expect(weekFriday("2026-12-05")).toBe("2026-12-11");
    expect(dayNameBn("2026-12-11")).toBe("শুক্রবার");
    expect(dayNameBn("2026-12-05")).toBe("শনিবার");
  });
  it("crosses month and year boundaries", () => {
    expect(weekStart("2026-01-02")).toBe("2025-12-27");
    expect(addDays("2026-02-28", 1)).toBe("2026-03-01");
  });
  it("formats", () => {
    expect(fmtDate("2026-12-10")).toBe("10/12/2026");
    expect(weekLabel("2026-12-05")).toBe("05/12/2026 – 10/12/2026");
    expect(weekRangeBn("2026-10-31", "2026-11-05")).toBe("৩১ অক্টোবর – ০৫ নভেম্বর ২০২৬");
  });
  it("parses typed DD/MM/YYYY", () => {
    expect(parseDisplay("09/12/2026")).toBe("2026-12-09");
    expect(parseDisplay("৯/১২/২০২৬")).toBe("2026-12-09");
    expect(parseDisplay("31/02/2026")).toBeNull();
    expect(parseDisplay("09/12")).toBeNull();
    expect(fmtFile("2026-12-09")).toBe("09-12-2026");
  });
  it("uses Asia/Dhaka, not UTC", () => {
    // 20:00 UTC on 9th is already 02:00 on the 10th in Dhaka (UTC+6)
    expect(todayDhaka(new Date("2026-12-09T20:00:00Z"))).toBe("2026-12-10");
    expect(todayDhaka(new Date("2026-12-09T17:59:00Z"))).toBe("2026-12-09");
  });
});
