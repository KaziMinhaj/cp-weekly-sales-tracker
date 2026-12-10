import { describe, it, expect } from "vitest";
import { matchEmployee, normalizeName, resolveName, suggestPeople, type Emp } from "@/lib/names";

const emp = (id: string, en: string, bn: string, role = "ASM", extra: Partial<Emp> = {}): Emp => ({
  employeeId: id, nameEnglish: en, nameBengali: bn, alias: "", role, status: "Active", region: "CENTRAL", area: "", territory: "", ...extra,
});
const list: Emp[] = [
  emp("1", "Md. Abdus Salam", "আব্দুস সালাম", "TSO", { alias: "Salam Vai, আঃ সালাম" }),
  emp("2", "Rezaul Karim", "রেজাউল করিম"),
  emp("3", "Rezaul Islam", "রেজাউল ইসলাম"),
  emp("4", "Nazmul Hossain", "নাজমুল হোসেন", "RSI"),
];

describe("name matching", () => {
  it("normalizes honorifics and punctuation", () => {
    expect(normalizeName("Md. Abdus-Salam")).toBe("abdus salam");
    expect(normalizeName("মোঃ নাজমুল হোসেন")).toBe("নাজমুল হোসেন");
    expect(normalizeName("জনাব  রেজাউল   করিম,")).toBe("রেজাউল করিম");
  });
  it("matches English, Bengali and aliases", () => {
    expect(matchEmployee("abdus salam", list)).toMatchObject({ status: "matched" });
    expect(matchEmployee("আব্দুস সালাম", list)).toMatchObject({ status: "matched" });
    expect(matchEmployee("আঃ সালাম", list)).toMatchObject({ status: "matched" });
  });
  it("short name only if unique", () => {
    const r = matchEmployee("Salam", list);
    expect(r.status).toBe("matched");
    expect(matchEmployee("Rezaul", list).status).toBe("ambiguous");
    expect(matchEmployee("রেজাউল", list).status).toBe("ambiguous");
    expect(matchEmployee("Nobody", list).status).toBe("none");
  });
  it("resolveName returns the Bengali name", () => {
    expect(resolveName("Nazmul Hossain", list)).toMatchObject({ name: "নাজমুল হোসেন", matched: true });
    expect(resolveName("Rezaul", list)).toMatchObject({ name: "Rezaul", matched: false });
    expect(resolveName("অজানা", list).matched).toBe(false);
  });
  it("suggestions: inactive last, role preferred", () => {
    const l = [emp("a", "A", "এ", "TSO"), emp("b", "B", "বি", "ASM", { status: "Inactive" }), emp("c", "C", "সি", "ASM")];
    expect(suggestPeople(l, "ASM", null, "").map((e) => e.employeeId)).toEqual(["c", "a", "b"]);
  });
});
