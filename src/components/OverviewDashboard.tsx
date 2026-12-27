import { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Coins,
  Landmark,
  ShieldCheck,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { CompanyStoryResult, CurrencyUnit, YearlyFinancialPoint } from '../types/filing';
import { formatMoney, formatPct } from '../lib/format';
import { WorkspaceTab } from './Sidebar';

interface OverviewDashboardProps {
  result: CompanyStoryResult;
  unit: CurrencyUnit;
  focusedFy: string;
  onSelectYear: (fy: string) => void;
  onOpenYearTimeline: (fy: string) => void;
  onNavigateTab: (tab: WorkspaceTab) => void;
}

const DONUT_COLORS = ['#0D8A8C', '#2563EB', '#E59A1A', '#6D28D9', '#059669', '#0891B2'];

function buildSmoothPath(pts: Array<{ x: number; y: number }>): string {
  if (pts.length === 0) return '';
  if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`;
  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 1; i < pts.length; i++) {
    const prev = pts[i - 1];
    const curr = pts[i];
    const cpx = (prev.x + curr.x) / 2;
    d += ` C ${cpx.toFixed(1)} ${prev.y.toFixed(1)}, ${cpx.toFixed(1)} ${curr.y.toFixed(1)}, ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}`;
  }
  return d;
}

function MiniSparkline({
  values,
  color,
  id,
}: {
  values: number[];
  color: string;
  id: string;
}) {
  if (values.length < 2) return null;
  const w = 96;
  const h = 36;
  const pad = 4;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const pts = values.map((v, i) => ({
    x: pad + (i / (values.length - 1)) * (w - pad * 2),
    y: pad + ((max - v) / span) * (h - pad * 2),
  }));
  const line = buildSmoothPath(pts);
  const area = `${line} L ${pts[pts.length - 1].x} ${h} L ${pts[0].x} ${h} Z`;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-9 w-24 shrink-0 overflow-visible" aria-hidden="true">
      <defs>
        <linearGradient id={`sp-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.22" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#sp-${id})`} />
      <path d={line} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" />
      <circle
        cx={pts[pts.length - 1].x}
        cy={pts[pts.length - 1].y}
        r="2.8"
        fill="#FFFFFF"
        stroke={color}
        strokeWidth="2"
      />
    </svg>
  );
}

export function OverviewDashboard({
  result,
  unit,
  focusedFy,
  onSelectYear,
  onOpenYearTimeline,
  onNavigateTab,
}: OverviewDashboardProps) {
  const { years, summaryStats, issues, allFilings, executiveNarrative } = result;

  const validFinYears = useMemo(
    () => years.filter((y) => y.revenueLakhs !== null || y.profitLakhs !== null),
    [years]
  );

  // Target year for KPI display: user-selected year or latest with revenue
  const kpiYear: YearlyFinancialPoint | null = useMemo(() => {
    if (focusedFy !== 'ALL') {
      const found = years.find((y) => y.financialYear === focusedFy);
      if (found) return found;
    }
    return validFinYears[validFinYears.length - 1] ?? years[years.length - 1] ?? null;
  }, [focusedFy, years, validFinYears]);

  const prevYear: YearlyFinancialPoint | null = useMemo(() => {
    if (!kpiYear) return null;
    const idx = years.findIndex((y) => y.financialYear === kpiYear.financialYear);
    return idx > 0 ? years[idx - 1] : null;
  }, [kpiYear, years]);

  const nwYoy =
    kpiYear?.netWorthLakhs != null && prevYear?.netWorthLakhs != null && prevYear.netWorthLakhs > 0
      ? ((kpiYear.netWorthLakhs - prevYear.netWorthLakhs) / prevYear.netWorthLakhs) * 100
      : null;

  const debtToEquity =
    kpiYear?.borrowingsLakhs != null && kpiYear?.netWorthLakhs != null && kpiYear.netWorthLakhs > 0
      ? kpiYear.borrowingsLakhs / kpiYear.netWorthLakhs
      : null;

  // Filing distribution for Donut Chart
  const donutData = useMemo(() => {
    const active = allFilings.filter((f) => !f.isDuplicate && !f.isSuperseded);
    const buckets = new Map<string, number>();
    active.forEach((f) => {
      let key = 'Other';
      if (f.form.startsWith('AOC-4')) key = 'AOC-4 (Financials)';
      else if (f.form.startsWith('MGT-7')) key = 'MGT-7 (Returns)';
      else if (f.form === 'DIR-12') key = 'DIR-12 (Directors)';
      else if (f.form.startsWith('CHG-')) key = 'CHG-1/4 (Charges)';
      else if (f.form === 'PAS-3' || f.form === 'SH-7' || f.form === 'INC-20A')
        key = 'Capital & Equity';
      else if (f.form === 'ADT-1') key = 'ADT-1 (Auditor)';
      buckets.set(key, (buckets.get(key) ?? 0) + 1);
    });
    const sorted = [...buckets.entries()].sort((a, b) => b[1] - a[1]);
    const total = active.length || 1;
    let accum = 0;
    return {
      total: active.length,
      slices: sorted.map(([label, count], idx) => {
        const pct = (count / total) * 100;
        const offset = accum;
        accum += pct;
        return {
          label,
          count,
          pct,
          offset,
          color: DONUT_COLORS[idx % DONUT_COLORS.length],
        };
      }),
    };
  }, [allFilings]);

  // 4 signature Story Chapter Sparkline Cards
  const storyCards = useMemo(() => {
    if (years.length === 0) return [];
    const pick: Array<{ year: YearlyFinancialPoint; badge: string; color: string; bg: string }> = [];
    const seen = new Set<string>();
    const add = (y: YearlyFinancialPoint | undefined, badge: string, color: string, bg: string) => {
      if (!y || seen.has(y.financialYear)) return;
      seen.add(y.financialYear);
      pick.push({ year: y, badge, color, bg });
    };

    add(years[0], 'Chapter 01 · Founding', '#0D8A8C', '#CCFBF1');
    const lossY = years.find((y) => y.profitLakhs !== null && y.profitLakhs < 0);
    add(lossY, 'Turning point · Loss year', '#DC2626', '#FEE2E2');
    const revY = years.find((y) => y.hasFinancialRevision);
    add(revY, 'Restated & Equity reset', '#D97706', '#FEF3C7');
    add(years[years.length - 1], 'Latest fiscal year', '#2563EB', '#DBEAFE');

    // Fill to 4 if dataset doesn't have loss/revision
    if (pick.length < 4 && years.length >= 4) {
      for (const y of years) {
        if (pick.length >= 4) break;
        add(y, 'Growth milestone', '#6D28D9', '#EDE9FE');
      }
    }

    return pick.map((p, idx) => {
      const yIdx = years.findIndex((y) => y.financialYear === p.year.financialYear);
      const windowVals = years
        .slice(Math.max(0, yIdx - 3), yIdx + 1)
        .map((w) => w.revenueLakhs ?? 0);
      return {
        ...p,
        spark: windowVals.length >= 2 ? windowVals : [0, p.year.revenueLakhs ?? 1],
        id: `ch-${idx}`,
      };
    });
  }, [years]);

  // Margin Benchmark Stats (Average & Best Year)
  const marginStats = useMemo(() => {
    const withMargin = validFinYears.filter((y) => y.marginPct !== null);
    if (withMargin.length === 0) return { rows: [], avg: 0, best: 0, min: 0, max: 15 };
    const avg =
      withMargin.reduce((acc, y) => acc + (y.marginPct as number), 0) / withMargin.length;
    const best = Math.max(...withMargin.map((y) => y.marginPct as number));
    const min = Math.min(0, ...withMargin.map((y) => y.marginPct as number));
    const max = Math.max(12, Math.ceil((best + 3) / 5) * 5);
    return { rows: [...withMargin].reverse(), avg, best, min, max };
  }, [validFinYears]);

  // --- SVG Chart 1: Multi-line P&L Trend (Revenue + Net Worth + Net Profit) ---
  const plW = 360;
  const plH = 205;
  const plPadL = 44;
  const plPadR = 14;
  const plPadT = 16;
  const plPadB = 28;
  const plMax = useMemo(() => {
    let m = 0;
    validFinYears.forEach((y) => {
      if (y.revenueLakhs !== null) m = Math.max(m, y.revenueLakhs);
      if (y.netWorthLakhs !== null) m = Math.max(m, y.netWorthLakhs);
      if (y.profitLakhs !== null) m = Math.max(m, y.profitLakhs);
    });
    return Math.max(100, Math.ceil((m * 1.12) / 100) * 100);
  }, [validFinYears]);

  const plMin = useMemo(() => {
    let m = 0;
    validFinYears.forEach((y) => {
      if (y.profitLakhs !== null && y.profitLakhs < m) m = y.profitLakhs;
    });
    return m < 0 ? Math.floor((m * 1.3) / 50) * 50 : 0;
  }, [validFinYears]);

  const plX = (i: number) =>
    validFinYears.length <= 1
      ? (plPadL + plW - plPadR) / 2
      : plPadL + (i / (validFinYears.length - 1)) * (plW - plPadL - plPadR);
  const plY = (v: number) =>
    plPadT + ((plMax - v) / (plMax - plMin || 1)) * (plH - plPadT - plPadB);

  const revPts = validFinYears
    .map((y, i) => (y.revenueLakhs !== null ? { x: plX(i), y: plY(y.revenueLakhs), fy: y.financialYear } : null))
    .filter(Boolean) as Array<{ x: number; y: number; fy: string }>;
  const nwPts = validFinYears
    .map((y, i) => (y.netWorthLakhs !== null ? { x: plX(i), y: plY(y.netWorthLakhs), fy: y.financialYear } : null))
    .filter(Boolean) as Array<{ x: number; y: number; fy: string }>;
  const patPts = validFinYears
    .map((y, i) => (y.profitLakhs !== null ? { x: plX(i), y: plY(y.profitLakhs), fy: y.financialYear } : null))
    .filter(Boolean) as Array<{ x: number; y: number; fy: string }>;

  const revLine = buildSmoothPath(revPts);
  const revArea =
    revPts.length > 1
      ? `${revLine} L ${revPts[revPts.length - 1].x} ${plY(0)} L ${revPts[0].x} ${plY(0)} Z`
      : '';

  // --- SVG Chart 2: Combo Profit Bars + Margin % Spline ---
  const cW = 360;
  const cH = 205;
  const cPadL = 40;
  const cPadR = 34;
  const cPadT = 16;
  const cPadB = 28;
  const profMax = useMemo(() => {
    const vals = validFinYears.map((y) => y.profitLakhs ?? 0);
    return Math.max(40, Math.ceil((Math.max(...vals, 0) * 1.18) / 20) * 20);
  }, [validFinYears]);
  const profMin = useMemo(() => {
    const vals = validFinYears.map((y) => y.profitLakhs ?? 0);
    const min = Math.min(...vals, 0);
    return min < 0 ? Math.floor((min * 1.25) / 20) * 20 : 0;
  }, [validFinYears]);
  const cSlotW = (cW - cPadL - cPadR) / Math.max(1, validFinYears.length);
  const cYProf = (v: number) =>
    cPadT + ((profMax - v) / (profMax - profMin || 1)) * (cH - cPadT - cPadB);
  const cZero = cYProf(0);
  const mMax = Math.max(15, Math.ceil((Math.max(...validFinYears.map((y) => y.marginPct ?? 0), 10) + 4) / 5) * 5);
  const mMin = Math.min(0, Math.floor((Math.min(...validFinYears.map((y) => y.marginPct ?? 0), 0) - 2) / 5) * 5);
  const cYMargin = (v: number) =>
    cPadT + ((mMax - v) / (mMax - mMin || 1)) * (cH - cPadT - cPadB);
  const marginLinePts = validFinYears
    .map((y, i) =>
      y.marginPct !== null
        ? { x: cPadL + cSlotW * i + cSlotW / 2, y: cYMargin(y.marginPct) }
        : null
    )
    .filter(Boolean) as Array<{ x: number; y: number }>;

  const axisShort = (val: number) => {
    if (Math.abs(val) < 0.01) return '0';
    const abs = Math.abs(val);
    const s = val < 0 ? '−' : '';
    if (unit === 'crores' || abs >= 1000) return `${s}${(abs / 100).toFixed(1)}Cr`;
    return `${s}${Math.round(abs)}L`;
  };

  // Cleaning progress proportions
  const totalRaw = Math.max(1, summaryStats.rawRecordCount);
  const cleanShare = (summaryStats.activeFilingCount / totalRaw) * 100;
  const dupShare = (summaryStats.duplicateCount / totalRaw) * 100;
  const supShare = (summaryStats.supersededCount / totalRaw) * 100;

  return (
    <div className="space-y-5">
      {/* Compact 1-minute plain-English story strip */}
      <div className="card-exec flex flex-col gap-3 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold text-[#0D8A8C]">One-minute executive summary</p>
          <p className="mt-1 max-w-4xl text-[13.5px] leading-relaxed text-[#425469]">
            {executiveNarrative[0]}{' '}
            {executiveNarrative[1] && <span>{executiveNarrative[1]}</span>}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigateTab('timeline')}
          className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 self-start rounded-lg bg-[#061E34] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#0D8A8C] lg:self-center whitespace-nowrap"
        >
          <span>Read full story</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Row 1: 5 Crisp KPI Cards with Tinted Circular Icon Medallions */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-5">
        {/* Revenue */}
        <div className="card-exec flex items-center gap-3.5 p-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#0D8A8C] text-white">
            <TrendingUp className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs text-[#6B7C93]">
              Revenue · {kpiYear?.yearShort || 'Latest'}
            </p>
            <p className="mt-0.5 truncate font-mono text-[20px] font-semibold tracking-tight text-[#0F1C2E] tabular-nums">
              {formatMoney(kpiYear?.revenueLakhs, unit)}
            </p>
            <p className="mt-0.5 flex items-center gap-1 text-[11px] font-semibold">
              {kpiYear?.yoyRevenuePct != null ? (
                <span
                  className={`inline-flex items-center ${
                    kpiYear.yoyRevenuePct >= 0 ? 'text-[#059669]' : 'text-[#DC2626]'
                  }`}
                >
                  {kpiYear.yoyRevenuePct >= 0 ? (
                    <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                  ) : (
                    <ArrowDownRight className="h-3 w-3" aria-hidden="true" />
                  )}
                  {formatPct(kpiYear.yoyRevenuePct, true)} YoY
                </span>
              ) : summaryStats.cagrPct !== null ? (
                <span className="text-[#0D8A8C]">{formatPct(summaryStats.cagrPct)} CAGR</span>
              ) : (
                <span className="font-normal text-[#6B7C93]">First year</span>
              )}
            </p>
          </div>
        </div>

        {/* Net Profit */}
        <div className="card-exec flex items-center gap-3.5 p-4">
          <div
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white ${
              kpiYear?.profitLakhs != null && kpiYear.profitLakhs < 0
                ? 'bg-[#DC2626]'
                : 'bg-[#E59A1A]'
            }`}
          >
            <Coins className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs text-[#6B7C93]">
              Net profit · {kpiYear?.yearShort || 'Latest'}
            </p>
            <p
              className={`mt-0.5 truncate font-mono text-[20px] font-semibold tracking-tight tabular-nums ${
                kpiYear?.profitLakhs != null && kpiYear.profitLakhs < 0
                  ? 'text-[#DC2626]'
                  : 'text-[#0F1C2E]'
              }`}
            >
              {formatMoney(kpiYear?.profitLakhs, unit)}
            </p>
            <p className="mt-0.5 text-[11px] font-semibold text-[#059669]">
              {kpiYear?.marginPct != null
                ? `${formatPct(kpiYear.marginPct)} net margin`
                : 'PAT not reported'}
            </p>
          </div>
        </div>

        {/* Net Worth */}
        <div className="card-exec flex items-center gap-3.5 p-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#2563EB] text-white">
            <Wallet className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs text-[#6B7C93]">Net worth</p>
            <p className="mt-0.5 truncate font-mono text-[20px] font-semibold tracking-tight text-[#0F1C2E] tabular-nums">
              {formatMoney(kpiYear?.netWorthLakhs, unit)}
            </p>
            <p className="mt-0.5 text-[11px] font-semibold">
              {nwYoy !== null ? (
                <span className={nwYoy >= 0 ? 'text-[#059669]' : 'text-[#DC2626]'}>
                  {formatPct(nwYoy, true)} vs prior yr
                </span>
              ) : (
                <span className="font-normal text-[#6B7C93]">Shareholder equity</span>
              )}
            </p>
          </div>
        </div>

        {/* Borrowings */}
        <div className="card-exec flex items-center gap-3.5 p-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#0891B2] text-white">
            <Landmark className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs text-[#6B7C93]">Borrowings</p>
            <p className="mt-0.5 truncate font-mono text-[20px] font-semibold tracking-tight text-[#0F1C2E] tabular-nums">
              {formatMoney(kpiYear?.borrowingsLakhs, unit)}
            </p>
            <p className="mt-0.5 text-[11px] font-medium text-[#425469]">
              {debtToEquity !== null
                ? `${debtToEquity.toFixed(2)}× debt / equity`
                : 'Balance sheet debt'}
            </p>
          </div>
        </div>

        {/* Data Health / Filings */}
        <button
          type="button"
          onClick={() => onNavigateTab('audit')}
          className="card-exec flex items-center gap-3.5 p-4 text-left transition-colors hover:border-[#6D28D9]/50 hover:bg-[#FAF8FF]"
        >
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#6D28D9] text-white">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs text-[#6B7C93]">Audit findings</p>
            <p className="mt-0.5 truncate font-mono text-[20px] font-semibold tracking-tight text-[#0F1C2E] tabular-nums">
              {summaryStats.totalIssues} found
            </p>
            <p className="mt-0.5 truncate text-[11px] font-semibold text-[#D97706]">
              {summaryStats.issuesFixed} fixed · {summaryStats.issuesReview} verify
            </p>
          </div>
        </button>
      </div>

      {/* Row 2: 3-Column Visual Chart Suite */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* Chart 1: Smooth Multi-Line P&L Trend */}
        <div className="card-exec p-5 xl:col-span-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="font-sans text-[15px] font-bold text-[#0F1C2E]">P&amp;L Trend</h2>
              <p className="text-[11px] text-[#6B7C93]">Reconciled multi-year trajectory</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('financials')}
              className="text-[11px] font-semibold text-[#0D8A8C] hover:underline whitespace-nowrap"
            >
              Full view
            </button>
          </div>

          <div className="mt-2.5 flex flex-wrap items-center gap-3.5 text-[11px] text-[#425469]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-3 rounded-full bg-[#0D8A8C]" aria-hidden="true" />
              Revenue
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-3 rounded-full bg-[#0F2942]" aria-hidden="true" />
              Net worth
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-3 rounded-full bg-[#E59A1A]" aria-hidden="true" />
              Net profit
            </span>
          </div>

          <svg
            viewBox={`0 0 ${plW} ${plH}`}
            className="mt-3 block h-auto w-full"
            role="img"
            aria-label="Multi-line P&L trend chart"
          >
            <defs>
              <linearGradient id="pl-rev-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#0D8A8C" stopOpacity="0.2" />
                <stop offset="100%" stopColor="#0D8A8C" stopOpacity="0.01" />
              </linearGradient>
            </defs>
            {[0, 0.33, 0.66, 1].map((t) => {
              const v = plMin + (plMax - plMin) * t;
              const y = plY(v);
              return (
                <g key={t}>
                  <line x1={plPadL} x2={plW - plPadR} y1={y} y2={y} stroke="#E9EEF4" strokeWidth="1" />
                  <text x={plPadL - 6} y={y + 3.5} textAnchor="end" className="fill-[#6B7C93] font-mono text-[9.5px]">
                    {axisShort(v)}
                  </text>
                </g>
              );
            })}
            {revArea && <path d={revArea} fill="url(#pl-rev-fill)" />}
            {revPts.length > 1 && (
              <path d={revLine} fill="none" stroke="#0D8A8C" strokeWidth="2.4" strokeLinecap="round" />
            )}
            {nwPts.length > 1 && (
              <path d={buildSmoothPath(nwPts)} fill="none" stroke="#0F2942" strokeWidth="2" strokeLinecap="round" />
            )}
            {patPts.length > 1 && (
              <path d={buildSmoothPath(patPts)} fill="none" stroke="#E59A1A" strokeWidth="2" strokeLinecap="round" />
            )}
            {revPts.map((p) => (
              <circle
                key={p.fy}
                cx={p.x}
                cy={p.y}
                r={kpiYear?.financialYear === p.fy ? 4.5 : 3}
                fill="#FFFFFF"
                stroke="#0D8A8C"
                strokeWidth="2"
                className="cursor-pointer"
                onClick={() => onSelectYear(p.fy)}
              />
            ))}
            {validFinYears.map((y, i) => {
              // Avoid label crowding on long 15-year datasets
              if (validFinYears.length > 9 && i % 2 !== 0 && i !== validFinYears.length - 1) return null;
              return (
                <text
                  key={y.financialYear}
                  x={plX(i)}
                  y={plH - 8}
                  textAnchor="middle"
                  className="fill-[#6B7C93] font-mono text-[9px]"
                >
                  {y.yearShort.replace('FY', '')}
                </text>
              );
            })}
          </svg>
        </div>

        {/* Chart 2: Combo Profit Bars + Margin % Line (Dual Axis) */}
        <div className="card-exec p-5 xl:col-span-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="font-sans text-[15px] font-bold text-[#0F1C2E]">Profit &amp; Margin</h2>
              <p className="text-[11px] text-[#6B7C93]">Net profit bars with margin % trend</p>
            </div>
            <span className="font-mono text-[10px] text-[#6B7C93]">dual axis</span>
          </div>

          <div className="mt-2.5 flex flex-wrap items-center gap-3.5 text-[11px] text-[#425469]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-[2px] bg-[#2563EB]" aria-hidden="true" />
              Profit
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-[2px] bg-[#DC2626]" aria-hidden="true" />
              Loss
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-3 rounded-full bg-[#059669]" aria-hidden="true" />
              Margin %
            </span>
          </div>

          <svg
            viewBox={`0 0 ${cW} ${cH}`}
            className="mt-3 block h-auto w-full"
            role="img"
            aria-label="Profit bars and net margin combo chart"
          >
            {[0, 0.5, 1].map((t) => {
              const v = profMin + (profMax - profMin) * t;
              const y = cYProf(v);
              return (
                <g key={t}>
                  <line x1={cPadL} x2={cW - cPadR} y1={y} y2={y} stroke="#E9EEF4" strokeWidth="1" />
                  <text x={cPadL - 5} y={y + 3.5} textAnchor="end" className="fill-[#6B7C93] font-mono text-[9.5px]">
                    {axisShort(v)}
                  </text>
                </g>
              );
            })}
            <line x1={cPadL} x2={cW - cPadR} y1={cZero} y2={cZero} stroke="#94A3B8" strokeWidth="1.2" />
            {[mMin, Math.round((mMax + mMin) / 2), mMax].map((mv, idx) => (
              <text
                key={idx}
                x={cW - cPadR + 5}
                y={cYMargin(mv) + 3.5}
                className="fill-[#059669] font-mono text-[9px]"
              >
                {mv}%
              </text>
            ))}

            {validFinYears.map((y, i) => {
              const cx = cPadL + cSlotW * i + cSlotW / 2;
              const bw = Math.min(20, Math.max(8, cSlotW * 0.54));
              const pv = y.profitLakhs;
              const isSelected = kpiYear?.financialYear === y.financialYear;
              return (
                <g
                  key={y.financialYear}
                  className="cursor-pointer"
                  onClick={() => onSelectYear(y.financialYear)}
                >
                  {pv !== null && (
                    <rect
                      x={cx - bw / 2}
                      y={Math.min(cZero, cYProf(pv))}
                      width={bw}
                      height={Math.max(2, Math.abs(cYProf(pv) - cZero))}
                      rx="2"
                      fill={pv < 0 ? '#DC2626' : '#2563EB'}
                      fillOpacity={isSelected ? 1 : 0.85}
                    />
                  )}
                  {(validFinYears.length <= 9 || i % 2 === 0 || i === validFinYears.length - 1) && (
                    <text
                      x={cx}
                      y={cH - 8}
                      textAnchor="middle"
                      className="fill-[#6B7C93] font-mono text-[9px]"
                    >
                      {y.yearShort.replace('FY', '')}
                    </text>
                  )}
                </g>
              );
            })}

            {marginLinePts.length > 1 && (
              <path
                d={buildSmoothPath(marginLinePts)}
                fill="none"
                stroke="#059669"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
            )}
            {marginLinePts.map((p, i) => (
              <circle key={i} cx={p.x} cy={p.y} r="3" fill="#FFFFFF" stroke="#059669" strokeWidth="2" />
            ))}
          </svg>
        </div>

        {/* Chart 3: Filings by Form Type Donut */}
        <div className="card-exec p-5 xl:col-span-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="font-sans text-[15px] font-bold text-[#0F1C2E]">Filings by Category</h2>
              <p className="text-[11px] text-[#6B7C93]">Authoritative MCA records only</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('compliance')}
              className="text-[11px] font-semibold text-[#0D8A8C] hover:underline whitespace-nowrap"
            >
              Matrix
            </button>
          </div>

          <div className="mt-5 flex flex-col items-center gap-5 sm:flex-row">
            <div className="relative h-[148px] w-[148px] shrink-0">
              <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90" role="img" aria-label="Filing category donut chart">
                {donutData.slices.map((slice) => {
                  const r = 46;
                  const circ = 2 * Math.PI * r;
                  const dash = (slice.pct / 100) * circ;
                  const offset = -((slice.offset / 100) * circ);
                  return (
                    <circle
                      key={slice.label}
                      cx="60"
                      cy="60"
                      r={r}
                      fill="none"
                      stroke={slice.color}
                      strokeWidth="18"
                      strokeDasharray={`${Math.max(1, dash - 1.2)} ${circ}`}
                      strokeDashoffset={offset}
                    />
                  );
                })}
              </svg>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="font-mono text-2xl font-bold text-[#0F1C2E] tabular-nums">
                  {donutData.total}
                </span>
                <span className="text-[10px] font-medium text-[#6B7C93]">clean filings</span>
              </div>
            </div>

            <ul className="w-full space-y-2 text-xs">
              {donutData.slices.map((slice) => (
                <li key={slice.label} className="flex items-center justify-between gap-2">
                  <span className="flex min-w-0 items-center gap-2 text-[#425469]">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: slice.color }}
                      aria-hidden="true"
                    />
                    <span className="truncate">{slice.label}</span>
                  </span>
                  <span className="shrink-0 font-mono font-semibold text-[#0F1C2E] tabular-nums">
                    {slice.pct.toFixed(0)}%{' '}
                    <span className="font-normal text-[#6B7C93]">({slice.count})</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Row 3: Signature Unique FileSure "Company Life in Chapters" Sparkline Cards */}
      <div className="card-exec p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="font-sans text-[15px] font-bold text-[#0F1C2E]">
              Company Story Milestones
            </h2>
            <p className="text-xs text-[#6B7C93]">
              Key turning points extracted directly from MCA filings. Select any chapter to open its forms.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('timeline')}
            className="text-xs font-semibold text-[#0D8A8C] hover:underline whitespace-nowrap"
          >
            All {years.length} years →
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
          {storyCards.map((card) => (
            <button
              key={card.id}
              type="button"
              onClick={() => onOpenYearTimeline(card.year.financialYear)}
              className="group flex flex-col justify-between rounded-xl border border-[#E3E9F0] bg-[#FAFBFD] p-4 text-left transition-colors hover:border-[#0D8A8C]/60 hover:bg-white"
            >
              <div>
                <div className="flex items-center gap-2.5">
                  <span
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-mono text-[11px] font-bold"
                    style={{ backgroundColor: card.bg, color: card.color }}
                  >
                    {card.year.yearShort.replace('FY', '').slice(0, 2)}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-[11px] font-semibold" style={{ color: card.color }}>
                      {card.badge}
                    </p>
                    <p className="font-mono text-xs font-semibold text-[#0F1C2E] tabular-nums">
                      {card.year.financialYear}
                    </p>
                  </div>
                </div>
                <p className="mt-2.5 line-clamp-2 text-[12px] leading-relaxed text-[#425469]">
                  {card.year.headline}. {card.year.narrative}
                </p>
              </div>

              <div className="mt-3.5 flex items-end justify-between gap-2 border-t border-[#E9EEF4] pt-3">
                <div>
                  <p className="text-[10.5px] text-[#6B7C93]">Revenue</p>
                  <p className="font-mono text-[15px] font-semibold text-[#0F1C2E] tabular-nums">
                    {formatMoney(card.year.revenueLakhs, unit)}
                  </p>
                  <p
                    className={`font-mono text-[11px] font-semibold ${
                      card.year.profitLakhs !== null && card.year.profitLakhs < 0
                        ? 'text-[#DC2626]'
                        : 'text-[#059669]'
                    }`}
                  >
                    {card.year.profitLakhs !== null
                      ? `PAT ${formatMoney(card.year.profitLakhs, unit)}`
                      : 'PAT not reported'}
                  </p>
                </div>
                <MiniSparkline values={card.spark} color={card.color} id={card.id} />
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Row 4: Horizontal Margin Benchmark (inspired by Screenshot 3) + Recent Data Alerts (Screenshot 2) */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* Horizontal Margin vs Avg & Best */}
        <div className="card-exec p-5 xl:col-span-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2 className="font-sans text-[15px] font-bold text-[#0F1C2E]">
                Net Margin vs Benchmarks
              </h2>
              <p className="text-xs text-[#6B7C93]">
                Each fiscal year compared against average ({formatPct(marginStats.avg)}) and best (
                {formatPct(marginStats.best)})
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-medium">
              <span className="inline-flex items-center gap-1.5 text-[#2563EB]">
                <span className="inline-block w-3 border-t-2 border-dashed border-[#2563EB]" />
                Avg
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#059669]">
                <span className="inline-block w-3 border-t-2 border-dashed border-[#059669]" />
                Best
              </span>
            </div>
          </div>

          <div className="relative mt-5 space-y-2.5">
            {marginStats.rows.slice(0, 8).map((y) => {
              const span = marginStats.max - marginStats.min || 1;
              const zeroPos = ((0 - marginStats.min) / span) * 100;
              const val = y.marginPct ?? 0;
              const valPos = ((val - marginStats.min) / span) * 100;
              const leftPct = Math.min(zeroPos, valPos);
              const widthPct = Math.max(1.5, Math.abs(valPos - zeroPos));
              const avgPos = ((marginStats.avg - marginStats.min) / span) * 100;
              const bestPos = ((marginStats.best - marginStats.min) / span) * 100;
              return (
                <div
                  key={y.financialYear}
                  onClick={() => onSelectYear(y.financialYear)}
                  className="grid cursor-pointer grid-cols-[62px_1fr_50px] items-center gap-3 text-xs"
                >
                  <span className="font-mono font-medium text-[#425469] tabular-nums">
                    {y.yearShort}
                  </span>
                  <div className="relative h-6 rounded-[4px] bg-[#F3F6FA]">
                    {/* Vertical Average & Best benchmark reference lines */}
                    <div
                      className="pointer-events-none absolute inset-y-0 z-10 border-l-2 border-dashed border-[#2563EB]/70"
                      style={{ left: `${avgPos}%` }}
                      aria-hidden="true"
                    />
                    <div
                      className="pointer-events-none absolute inset-y-0 z-10 border-l-2 border-dashed border-[#059669]/80"
                      style={{ left: `${bestPos}%` }}
                      aria-hidden="true"
                    />
                    {/* Actual bar */}
                    <div
                      className="absolute top-1 bottom-1 rounded-[3px] transition-all"
                      style={{
                        left: `${leftPct}%`,
                        width: `${widthPct}%`,
                        backgroundColor:
                          val < 0 ? '#DC2626' : val >= marginStats.avg ? '#0D8A8C' : '#64748B',
                      }}
                    />
                  </div>
                  <span
                    className={`text-right font-mono font-semibold tabular-nums ${
                      val < 0 ? 'text-[#DC2626]' : 'text-[#0F1C2E]'
                    }`}
                  >
                    {formatPct(val)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Recent Alerts & Cleaning Funnel (inspired by Screenshot 2) */}
        <div className="card-exec flex flex-col justify-between p-5 xl:col-span-6">
          <div>
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-sans text-[15px] font-bold text-[#0F1C2E]">
                  Recent Alerts &amp; Data Fixes
                </h2>
                <p className="text-xs text-[#6B7C93]">
                  Problems detected automatically before generating charts
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab('audit')}
                className="text-xs font-semibold text-[#2563EB] hover:underline whitespace-nowrap"
              >
                View all ({issues.length}) →
              </button>
            </div>

            {/* Proportional cleaning bar */}
            <div className="mt-4">
              <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-[#E3E9F0]" aria-hidden="true">
                <div className="bg-[#059669]" style={{ width: `${cleanShare}%` }} />
                {summaryStats.supersededCount > 0 && (
                  <div className="bg-[#2563EB]" style={{ width: `${Math.max(supShare, 3)}%` }} />
                )}
                {summaryStats.duplicateCount > 0 && (
                  <div className="bg-[#E59A1A]" style={{ width: `${Math.max(dupShare, 3)}%` }} />
                )}
              </div>
              <p className="mt-1.5 text-[11px] text-[#6B7C93]">
                {summaryStats.rawRecordCount} raw records →{' '}
                <strong className="font-semibold text-[#059669]">
                  {summaryStats.activeFilingCount} authoritative
                </strong>
                {summaryStats.duplicateCount > 0 && ` · ${summaryStats.duplicateCount} duplicate removed`}
                {summaryStats.supersededCount > 0 && ` · ${summaryStats.supersededCount} revised override`}
              </p>
            </div>

            <ul className="mt-4 divide-y divide-[#EEF2F6]">
              {issues.slice(0, 5).map((iss) => {
                const isReview = iss.severity === 'review' || iss.severity === 'error';
                return (
                  <li key={iss.id} className="flex items-start justify-between gap-3 py-2.5">
                    <div className="flex min-w-0 items-start gap-2.5">
                      {isReview ? (
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#D97706]" aria-hidden="true" />
                      ) : (
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#059669]" aria-hidden="true" />
                      )}
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-semibold text-[#0F1C2E]">
                          {iss.title}
                        </p>
                        <p className="truncate text-[11.5px] text-[#6B7C93]">{iss.handledAs}</p>
                      </div>
                    </div>
                    <span className="shrink-0 font-mono text-[11px] text-[#6B7C93] tabular-nums">
                      {iss.financialYear.replace('Multiple years', 'Multi-FY').replace('Across timeline', 'All FY')}
                    </span>
                  </li>
                );
              })}
              {issues.length === 0 && (
                <li className="py-6 text-center text-sm text-[#059669]">
                  No anomalies detected in this dataset.
                </li>
              )}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
