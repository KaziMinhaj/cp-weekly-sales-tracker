export interface Emp {
  employeeId: string;
  nameEnglish: string;
  nameBengali: string;
  alias: string;
  role: string;
  status: string;
  region: string;
  area: string;
  territory: string;
}


export function normalizeName(s: string): string {
  let t = (s ?? "").normalize("NFC").toLowerCase();
  t = t.replace(/\u09AF\u09BC/g, "\u09DF");
  t = t.replace(/[.,]/g, " "); // "Md.Rabiul" -> "Md Rabiul"
  t = t.replace(/(^|\s)(md|মোঃ|মো:|মো|জনাব)(?=\s|$)/giu, " ").replace(/(^|\s)(md|মোঃ|মো:|মো|জনাব)(?=\s|$)/giu, " ");
  t = t.replace(/[^\p{L}\p{M}\p{N}\s]/gu, " "); // punctuation -> space
  return t.replace(/\s+/g, " ").trim();
}

function variants(e: Emp): string[] {
  const list = [e.nameEnglish, e.nameBengali, ...(e.alias ? e.alias.split(/[,;|،]/) : [])];
  return list.map(normalizeName).filter(Boolean);
}

export type MatchResult =
  | { status: "matched"; employee: Emp }
  | { status: "ambiguous"; candidates: Emp[] }
  | { status: "none" };

/**
 * Exact (normalized) match against English / Bengali / alias first.
 * Otherwise a partial name matches only if every typed word appears in exactly ONE person's name.
 */
export function matchEmployee(input: string, emps: Emp[]): MatchResult {
  const q = normalizeName(input);
  if (!q) return { status: "none" };
  const indexed = emps.map((e) => ({ e, v: variants(e) }));

  const exact = indexed.filter((x) => x.v.includes(q)).map((x) => x.e);
  const pick = (list: Emp[]): MatchResult | null => {
    if (list.length === 1) return { status: "matched", employee: list[0] };
    if (list.length > 1) {
      const active = list.filter((e) => e.status.toLowerCase() === "active");
      if (active.length === 1) return { status: "matched", employee: active[0] };
      return { status: "ambiguous", candidates: list };
    }
    return null;
  };
  const r1 = pick(exact);
  if (r1) return r1;

  const qt = q.split(" ");
  const partial = indexed
    .filter((x) => x.v.some((v) => { const vt = v.split(" "); return qt.every((t) => vt.includes(t)); }))
    .map((x) => x.e);
  return pick(partial) ?? { status: "none" };
}

export interface Resolved { name: string; matched: boolean; employee?: Emp }

/** Replace a typed name with the Bengali name when it identifies exactly one person. */
export function resolveName(input: string, emps: Emp[]): Resolved {
  const trimmed = (input ?? "").trim();
  if (!trimmed) return { name: "", matched: false };
  const r = matchEmployee(trimmed, emps);
  if (r.status === "matched") {
    const e = r.employee;
    return { name: e.nameBengali || e.nameEnglish, matched: true, employee: e };
  }
  return { name: trimmed, matched: false };
}

const ASM_ROLES = ["ASM", "RSI", "AMM"];
export function suggestPeople(emps: Emp[], kind: "ASM" | "TSO", region: string | null, query: string): Emp[] {
  const q = normalizeName(query);
  const rolePref = (e: Emp) => (kind === "TSO" ? (e.role === "TSO" ? 0 : 1) : ASM_ROLES.includes(e.role) ? 0 : 1);
  const filtered = emps.filter((e) => {
    if (!q) return true;
    return variants(e).some((v) => v.includes(q));
  });
  return filtered
    .map((e) => ({ e, key: [e.status.toLowerCase() === "active" ? 0 : 1, rolePref(e), region && e.region.toUpperCase() === region ? 0 : 1] }))
    .sort((a, b) => a.key[0] - b.key[0] || a.key[1] - b.key[1] || a.key[2] - b.key[2] || (a.e.nameBengali || a.e.nameEnglish).localeCompare(b.e.nameBengali || b.e.nameEnglish))
    .map((x) => x.e);
}
