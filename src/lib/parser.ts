import { toAsciiDigits, parseDMY } from "./dates";
import type { Region } from "./constants";

export interface ParsedMessage {
  date: string | null;
  region: Region | null;
  supplement: number | null;
  college: number | null;
  asmName: string | null;
  asmSales: number | null;
  tsoName: string | null;
  tsoSales: number | null;
  reportedTotal: number | null;
  found: string[];
  notFound: string[];
}

const REGION_WORDS: [Region, RegExp][] = [
  ["CENTRAL", /সেন্ট্রাল|central/i],
  ["EAST", /ইস্ট|east/i],
  ["NORTH", /নর্থ|north/i],
  ["SOUTH", /সাউথ|south/i],
];

const SEP = "[:ঃ：]";
const YA = "(?:য়|\u09DF)"; // য় in both encodings

function normalizeText(raw: string): string {
  return toAsciiDigits(raw)
    .replace(/\u09AF\u09BC/g, "\u09DF") // য + ় => য়
    .replace(/\u09A1\u09BC/g, "\u09DC")
    .replace(/\u09A2\u09BC/g, "\u09DD")
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .replace(/\r/g, "");
}

const num = (s: string | undefined) => (s === undefined ? null : parseInt(s, 10));
const cleanName = (s: string) => s.replace(/[\s,،।.]+$/g, "").replace(/^[\s,،]+/g, "").replace(/\s+/g, " ").trim();

function bestPerson(text: string, roleRe: string): { name: string; sales: number } | null {
  // label ... SEP name , number
  const re = new RegExp(`সেরা\\s*(?:${roleRe})[^\\n:ঃ：]*${SEP}\\s*([^\\n]*)`, "i");
  const m = text.match(re);
  if (!m) return null;
  const rest = m[1];
  // name = everything before the last comma that is followed by a number
  const mm = rest.match(/^(.*?)\s*[,،]\s*(\d+)/);
  if (mm) return { name: cleanName(mm[1]), sales: parseInt(mm[2], 10) };
  // fallback: "name 81 কপি"
  const m2 = rest.match(/^(.*?)\s+(\d+)\s*(?:কপি)?/);
  if (m2) return { name: cleanName(m2[1]), sales: parseInt(m2[2], 10) };
  return null;
}

export function parseMessage(raw: string): ParsedMessage {
  const text = normalizeText(raw);
  const out: ParsedMessage = {
    date: null, region: null, supplement: null, college: null,
    asmName: null, asmSales: null, tsoName: null, tsoSales: null, reportedTotal: null,
    found: [], notFound: [],
  };

  const dm = text.match(new RegExp(`তারিখ\\s*${SEP}\\s*(\\d{1,2})\\s*[\\/\\-.]\\s*(\\d{1,2})\\s*[\\/\\-.]\\s*(\\d{2,4})`));
  if (dm) out.date = parseDMY(+dm[1], +dm[2], +dm[3]);

  const rm = text.match(new RegExp(`রিজি(?:ও|${YA})নের\\s*নাম\\s*${SEP}[ \\t]*([^\\n]*)`));
  if (rm) {
    for (const [code, re] of REGION_WORDS) if (re.test(rm[1])) { out.region = code; break; }
  }

  const sm = text.match(new RegExp(`মোট\\s*সাপ্লিমেন্ট[^\\n:ঃ：]*${SEP}\\s*(\\d+)`));
  out.supplement = num(sm?.[1]);
  const cm = text.match(new RegExp(`মোট[^\\n:ঃ：]*কলেজ[^\\n:ঃ：]*(?:সেলস|বিক্র${YA})[^\\n:ঃ：]*${SEP}\\s*(\\d+)`));
  out.college = num(cm?.[1]);

  const tm = text.match(new RegExp(`রিজি(?:ও|${YA})নের\\s*মোট\\s*বিক্র${YA}[^\\n:ঃ：]*${SEP}\\s*(\\d+)`));
  out.reportedTotal = num(tm?.[1]);

  const asm = bestPerson(text, "ASM|এএসএম|এ\\.?এস\\.?এম");
  if (asm) { out.asmName = asm.name; out.asmSales = asm.sales; }
  const tso = bestPerson(text, "TSO|টিএসও|টি\\.?এস\\.?ও");
  if (tso) { out.tsoName = tso.name; out.tsoSales = tso.sales; }

  const checks: [string, boolean][] = [
    ["Date", out.date !== null],
    ["Region", out.region !== null],
    ["Supplement sales", out.supplement !== null],
    ["College sales", out.college !== null],
    ["Best ASM", out.asmName !== null],
    ["Best TSO", out.tsoName !== null],
  ];
  for (const [label, ok] of checks) (ok ? out.found : out.notFound).push(label);
  return out;
}
