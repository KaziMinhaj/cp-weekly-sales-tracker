import {
  AlignmentType, BorderStyle, Document, HeadingLevel, Packer, Paragraph, ShadingType, Table, TableCell, TableRow, TextRun, WidthType,
} from "docx";
import { REGIONS, REGION_BN } from "./constants";
import { dayNameBn, fmtDateBn, toBengaliDigits, weekRangeBn } from "./dates";
import { bestCell, bn } from "./reports";
import { pct, regionTotal, type WeekSummary } from "./week";

const FONT = "Nirmala UI";
const LINE = { style: BorderStyle.SINGLE, size: 4, color: "000000" };
const BORDERS = { top: LINE, bottom: LINE, left: LINE, right: LINE };

const run = (text: string, o: { bold?: boolean; size?: number } = {}) =>
  new TextRun({ text, bold: o.bold, size: o.size ?? 22, font: { name: FONT, cs: FONT, ascii: FONT, hAnsi: FONT, eastAsia: FONT } as never, rightToLeft: false });

function cell(text: string, o: { header?: boolean; bold?: boolean; span?: number; center?: boolean; width?: number } = {}) {
  return new TableCell({
    borders: BORDERS,
    columnSpan: o.span,
    width: o.width ? { size: o.width, type: WidthType.PERCENTAGE } : undefined,
    shading: o.header ? { type: ShadingType.CLEAR, fill: "F2F2F2", color: "auto" } : undefined,
    margins: { top: 60, bottom: 60, left: 100, right: 100 },
    children: [
      new Paragraph({
        alignment: o.center || o.header ? AlignmentType.CENTER : AlignmentType.LEFT,
        children: [run(text, { bold: o.header || o.bold })],
      }),
    ],
  });
}

const table = (rows: TableRow[]) => new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows });
const heading = (t: string) =>
  new Paragraph({ heading: HeadingLevel.HEADING_2, spacing: { before: 280, after: 120 }, children: [run(t, { bold: true, size: 26 })] });

export async function buildWeeklyDocx(w: WeekSummary): Promise<Buffer> {
  const daily = table([
    new TableRow({ tableHeader: true, children: ["দিন", ...REGIONS.map((r) => REGION_BN[r]), "মোট"].map((t) => cell(t, { header: true })) }),
    ...w.days.map((d) => {
      const label = `${dayNameBn(d.date)} - ${fmtDateBn(d.date)}`;
      if (d.isHoliday) return new TableRow({ children: [cell(label), cell("ছুটি", { span: 5, center: true })] });
      return new TableRow({
        children: [
          cell(label),
          ...REGIONS.map((r) => cell(d.byRegion[r] ? bn(regionTotal(d.byRegion[r]!)) : "-", { center: true })),
          cell(bn(d.total), { center: true }),
        ],
      });
    }),
    new TableRow({
      children: [
        cell("মোট", { bold: true }),
        ...REGIONS.map((r) => cell(bn(w.regionTotals[r]), { bold: true, center: true })),
        cell(bn(w.total), { bold: true, center: true }),
      ],
    }),
  ]);

  const performers = table([
    new TableRow({ tableHeader: true, children: ["দিন", "সেরা এএসএম", "সেরা টিএসও"].map((t) => cell(t, { header: true })) }),
    ...w.days
      .filter((d) => !d.isHoliday)
      .map((d) => new TableRow({ children: [cell(`${dayNameBn(d.date)} - ${fmtDateBn(d.date)}`), cell(bestCell(d.bestAsm) || "-"), cell(bestCell(d.bestTso) || "-")] })),
  ]);

  const regions = table([
    new TableRow({ tableHeader: true, children: ["রিজিওন", "মোট সেলস", "শতাংশ"].map((t) => cell(t, { header: true })) }),
    ...REGIONS.map((r) => new TableRow({ children: [cell(REGION_BN[r]), cell(bn(w.regionTotals[r]), { center: true }), cell(`${toBengaliDigits(pct(w.regionShare[r]))}%`, { center: true })] })),
  ]);

  const doc = new Document({
    creator: "Captain Publishers",
    title: "সাপ্তাহিক সেলস রেজাল্ট",
    styles: { default: { document: { run: { font: FONT, size: 22 } } } },
    sections: [
      {
        properties: { page: { size: { width: 12240, height: 15840 }, margin: { top: 1440, bottom: 1440, left: 1440, right: 1440 } } },
        children: [
          new Paragraph({ spacing: { after: 80 }, children: [run("সাপ্তাহিক সেলস রেজাল্ট", { bold: true, size: 40 })] }),
          new Paragraph({ spacing: { after: 160 }, children: [run(weekRangeBn(w.start, w.end), { size: 24 })] }),
          new Paragraph({ spacing: { after: 120 }, children: [run(`মোট সাপ্তাহিক সেলস: ${bn(w.total)}`, { bold: true, size: 26 })] }),
          heading("দিনভিত্তিক সেলস"),
          daily,
          heading("দিনের সেরা পারফর্মার"),
          performers,
          heading("রিজিওন ভিত্তিক ফলাফল"),
          regions,
          new Paragraph({
            spacing: { before: 300 },
            children: [run(`সেরা টিএসও: ${w.topTso?.name ?? "-"}, সেরা এএসএম: ${w.topAsm?.name ?? "-"}, সেরা রিজিওন: ${w.bestRegion ? REGION_BN[w.bestRegion] : "-"}`, { bold: true })],
          }),
        ],
      },
    ],
  });
  return Packer.toBuffer(doc);
}

export function docxFileName(start: string, end: string): string {
  const f = (iso: string) => iso.slice(8, 10) + "." + iso.slice(5, 7) + "." + iso.slice(2, 4);
  return `Weekly_Sales_Result_${f(start)}_to_${f(end)}.docx`;
}
