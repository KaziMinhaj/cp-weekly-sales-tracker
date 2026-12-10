import { describe, it, expect } from "vitest";
import { parseMessage } from "@/lib/parser";

const SAMPLE = `দৈনিক কাজের রিপোর্ট (রিজিওনাল টপশিট)
------------------------------------------
তারিখঃ ১৪/১১/২০২৬
রিজিওনের নামঃ ইস্ট
রিজিওনাল ইনচার্জের নামঃ নাজমুল হোসেন
এরিয়া সংখ্যাঃ ৩
ASM উপস্থিতিঃ ৩
মোট সাপ্লিমেন্ট সেলস: ১৮
মোট পাঠ্যকৃত কলেজের সেলস:  ৬৫
রিজিওনের মোট বিক্রয়: ৮৩, কপি।
রিজিওনের সেরা ASM ও মোট বিক্রয়:নাজমুল হোসেন, ৮১ কপি।
রিজিওনের সেরা TSO ও মোট বিক্রয়: আলহাজ্ব উদ্দিন  ,৪৬ কপি।
##কুমিল্লা এরিয়া রিপোর্ট দেয়না।`;

describe("message parser", () => {
  it("parses the full sample", () => {
    const p = parseMessage(SAMPLE);
    expect(p.date).toBe("2026-11-14");
    expect(p.region).toBe("EAST");
    expect(p.supplement).toBe(18);
    expect(p.college).toBe(65);
    expect(p.asmName).toBe("নাজমুল হোসেন");
    expect(p.asmSales).toBe(81);
    expect(p.tsoName).toBe("আলহাজ্ব উদ্দিন");
    expect(p.tsoSales).toBe(46);
    expect(p.reportedTotal).toBe(83);
    expect(p.notFound).toEqual([]);
  });
  it("accepts ':' and 'ঃ' and extra spaces", () => {
    const p = parseMessage("তারিখ :  ০১/১২/২৬\nরিজিওনের নাম ঃ   নর্থ\nমোট সাপ্লিমেন্ট সেলস ঃ ১০\nমোট কলেজ সেলস : 20\nসেরা ASM : রহিম , ৫ কপি");
    expect(p.date).toBe("2026-12-01");
    expect(p.region).toBe("NORTH");
    expect(p.supplement).toBe(10);
    expect(p.college).toBe(20);
    expect(p.asmName).toBe("রহিম");
    expect(p.asmSales).toBe(5);
    expect(p.notFound).toContain("Best TSO");
  });
  it("reports what was not found", () => {
    const p = parseMessage("hello");
    expect(p.found).toEqual([]);
    expect(p.notFound.length).toBe(6);
  });
  it("detects all regions", () => {
    for (const [bn, code] of [["সেন্ট্রাল", "CENTRAL"], ["ইস্ট", "EAST"], ["নর্থ", "NORTH"], ["সাউথ", "SOUTH"]]) {
      expect(parseMessage(`রিজিওনের নামঃ ${bn}`).region).toBe(code);
    }
  });
  it("rejects invalid dates", () => {
    expect(parseMessage("তারিখঃ ৩১/০২/২০২৬").date).toBeNull();
  });
});
