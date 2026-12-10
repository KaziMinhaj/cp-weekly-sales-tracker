import { describe, it, expect } from "vitest";
import { bestOfDay, computeWeek, joinBest, missingReports, type EntryLite } from "@/lib/week";
import { missingMessage, winnersMessage, weeklyCsv } from "@/lib/reports";

const e = (date: string, region: string, sup: number, col: number, asm = "", asmS = 0, tso = "", tsoS = 0): EntryLite => ({
  date, region, supplementSales: sup, collegeSales: col, bestAsmName: asm, bestAsmSales: asmS, bestTsoName: tso, bestTsoSales: tsoS,
});
const START = "2026-12-05";

describe("missing reports", () => {
  const entries = [e("2026-12-05", "CENTRAL", 1, 1), e("2026-12-06", "CENTRAL", 1, 1), e("2026-12-07", "CENTRAL", 1, 1), e("2026-12-08", "NORTH", 1, 1)];
  it("lists only past, non-holiday, entry-less dates", () => {
    const m = missingReports(START, entries, ["2026-12-07"], "2026-12-10");
    expect(m.CENTRAL).toEqual(["2026-12-08", "2026-12-09"]);
    expect(m.NORTH).toEqual(["2026-12-05", "2026-12-06", "2026-12-09"]);
    expect(m.EAST).toEqual(["2026-12-05", "2026-12-06", "2026-12-08", "2026-12-09"]);
  });
  it("today and future are not missing, Friday never is", () => {
    const m = missingReports(START, [], [], "2026-12-06");
    expect(m.EAST).toEqual(["2026-12-05"]);
    expect(missingReports(START, [], [], "2026-12-20").EAST).not.toContain("2026-12-11");
  });
  it("message format", () => {
    const msg = missingMessage({ CENTRAL: ["2026-12-08", "2026-12-09"], EAST: [], NORTH: ["2026-12-09"], SOUTH: [] });
    expect(msg).toBe(
      "আসসালামু-আলাইকুম\n\nনিম্নোক্ত রিজিওনগুলোর দৈনিক রিপোর্ট এখনো জমা হয়নি:\n\n* সেন্ট্রাল রিজিয়ন: ০৮/১২/২০২৬, ০৯/১২/২০২৬\n* নর্থ রিজিয়ন: ০৯/১২/২০২৬\n\nসংশ্লিষ্ট দায়িত্বপ্রাপ্তদের অনতিবিলম্বে বকেয়া রিপোর্ট জমা দেওয়ার জন্য অনুরোধ করা হচ্ছে।",
    );
    expect(missingMessage({ CENTRAL: [], EAST: [], NORTH: [], SOUTH: [] })).toBe("আসসালামু-আলাইকুম\n\nসকল রিজিওনের দৈনিক রিপোর্ট জমা হয়েছে। ধন্যবাদ।");
  });
});

describe("best ASM/TSO", () => {
  it("highest wins, ties joined with ও", () => {
    expect(joinBest(bestOfDay([e("d", "EAST", 0, 0, "A", 10), e("d", "NORTH", 0, 0, "B", 20)], "asm"))).toBe("B");
    expect(joinBest(bestOfDay([e("d", "EAST", 0, 0, "A", 20), e("d", "NORTH", 0, 0, "B", 20)], "asm"))).toBe("A ও B");
  });
  it("weekly best = most days won", () => {
    const entries = [
      e("2026-12-05", "EAST", 5, 5, "X", 50, "T1", 9), e("2026-12-05", "NORTH", 5, 5, "Y", 10, "T2", 30),
      e("2026-12-06", "EAST", 5, 5, "X", 40, "T1", 9), e("2026-12-06", "NORTH", 5, 5, "Y", 10, "T2", 30),
      e("2026-12-07", "EAST", 5, 5, "Y", 99, "T1", 9), e("2026-12-07", "NORTH", 5, 5, "X", 10, "T2", 30),
    ];
    const w = computeWeek(START, entries, [], "2026-12-10");
    expect(w.topAsm?.name).toBe("X");
    expect(w.topTso?.name).toBe("T2");
  });
});

describe("week summary", () => {
  const entries = [e("2026-12-05", "CENTRAL", 10, 20), e("2026-12-05", "EAST", 5, 5), e("2026-12-08", "SOUTH", 1, 2), e("2026-12-11", "NORTH", 4, 4)];
  const w = computeWeek(START, entries, ["2026-12-06"], "2026-12-10");
  it("totals, holidays, friday only with data", () => {
    expect(w.total).toBe(30 + 10 + 3 + 8);
    expect(w.days.length).toBe(7); // Sat-Thu + Friday (has data)
    expect(w.days[1].isHoliday).toBe(true);
    expect(w.holidayCount).toBe(1);
    expect(w.bestRegion).toBe("CENTRAL");
    expect(computeWeek(START, [], [], "2026-12-10").days.length).toBe(6);
  });
  it("csv excludes holidays", () => {
    const csv = weeklyCsv(w);
    expect(csv).not.toContain("06/12/2026");
    expect(csv).toContain("05/12/2026");
  });
});

describe("winners message", () => {
  it("exact format with জনাব added", () => {
    expect(winnersMessage("2026-10-31", "2026-11-05", { tso: "আব্দুস সালাম", territory: "সাভার", asm: "জনাব রেজাউল করিম", area: "সাভার", region: "সেন্ট্রাল" })).toBe(
      "৩১/১০/২০২৬ থেকে ০৫/১১/২০২৬ তারিখের সাপ্তাহিক সেরা পারফর্মারস 🏆\n\nসেরা টিএসও: জনাব আব্দুস সালাম\nটেরিটোরি: সাভার\n\nসেরা এরিয়া ম্যানেজার: জনাব রেজাউল করিম\nএরিয়া: সাভার\n\nসেরা রিজিওন: সেন্ট্রাল\n\nসবাইকে ক্যাপটেন পাবলিশার্সের পক্ষ থেকে শুভেচ্ছা।",
    );
  });
});
