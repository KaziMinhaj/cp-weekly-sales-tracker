"use client";
import { REGIONS, REGION_EN, type Region } from "@/lib/constants";
import { fmtDate, dayNameBn } from "@/lib/dates";
import { pct, regionTotal, type WeekSummary } from "@/lib/week";

export const REGION_COLOR: Record<Region, string> = { CENTRAL: "#0f766e", EAST: "#d97706", NORTH: "#4f46e5", SOUTH: "#db2777" };

export function StackedBars({ w }: { w: WeekSummary }) {
  const days = w.days.filter((d) => !d.isHoliday);
  const max = Math.max(1, ...days.map((d) => d.total));
  const H = 180, BW = 36, GAP = 22, PAD = 28;
  const width = PAD * 2 + days.length * (BW + GAP);
  return (
    <div>
      <div className="overflow-x-auto">
        <svg viewBox={`0 0 ${Math.max(width, 280)} ${H + 52}`} className="h-auto w-full min-w-[300px]" role="img" aria-label="Daily sales by region, stacked">
          <line x1={PAD - 6} x2={width - PAD + 6} y1={H + 12} y2={H + 12} stroke="currentColor" opacity={0.25} />
          {days.map((d, i) => {
            const x = PAD + i * (BW + GAP);
            let y = H + 12;
            return (
              <g key={d.date}>
                {REGIONS.map((r) => {
                  const v = d.byRegion[r] ? regionTotal(d.byRegion[r]!) : 0;
                  const h = (v / max) * H;
                  y -= h;
                  return h > 0 ? <rect key={r} x={x} y={y} width={BW} height={h} fill={REGION_COLOR[r]}><title>{`${REGION_EN[r]}: ${v}`}</title></rect> : null;
                })}
                <text x={x + BW / 2} y={y - 4} textAnchor="middle" fontSize="10" fill="currentColor">{d.total}</text>
                <text x={x + BW / 2} y={H + 28} textAnchor="middle" fontSize="10" fill="currentColor">{dayNameBn(d.date).slice(0, 3)}</text>
                <text x={x + BW / 2} y={H + 41} textAnchor="middle" fontSize="9" fill="currentColor" opacity={0.6}>{fmtDate(d.date).slice(0, 5)}</text>
              </g>
            );
          })}
        </svg>
      </div>
      <div className="mt-1 flex flex-wrap gap-3 text-xs">
        {REGIONS.map((r) => (
          <span key={r} className="inline-flex items-center gap-1"><i className="inline-block h-3 w-3 rounded-sm" style={{ background: REGION_COLOR[r] }} />{REGION_EN[r]}</span>
        ))}
      </div>
    </div>
  );
}

export function RegionShare({ w }: { w: WeekSummary }) {
  return (
    <div className="space-y-3">
      {REGIONS.map((r) => (
        <div key={r}>
          <div className="mb-1 flex justify-between text-sm">
            <span className="font-medium">{REGION_EN[r]}</span>
            <span>{w.regionTotals[r].toLocaleString()} <span className="text-slate-500">({pct(w.regionShare[r])}%)</span></span>
          </div>
          <div className="h-3 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
            <div className="h-full rounded-full" style={{ width: `${w.regionShare[r] * 100}%`, background: REGION_COLOR[r] }} />
          </div>
        </div>
      ))}
    </div>
  );
}
