import { useMemo, useState } from 'react';
import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import { CurrencyUnit, DataMode, YearlyFinancialPoint } from '../types/filing';
import { formatMoney, formatMoneyPlain, formatPct } from '../lib/format';

interface FinancialsSectionProps {
  years: YearlyFinancialPoint[];
  unit: CurrencyUnit;
  mode: DataMode;
  onModeChange: (mode: DataMode) => void;
  selectedFy: string | null;
  onSelectFy: (fy: string) => void;
  onJumpToYear: (fy: string) => void;
}

type ChartLens = 'pl' | 'margins' | 'balance';

function niceMax(value: number): number {
  if (value <= 0) return 100;
  const pow = Math.pow(10, Math.floor(Math.log10(value)));
  const frac = value / pow;
  if (frac <= 1.2) return 1.2 * pow;
  if (frac <= 1.5) return 1.5 * pow;
  if (frac <= 2) return 2 * pow;
  if (frac <= 2.5) return 2.5 * pow;
  if (frac <= 4) return 4 * pow;
  if (frac <= 5) return 5 * pow;
  if (frac <= 7.5) return 7.5 * pow;
  return 10 * pow;
}

export function FinancialsSection({
  years,
  unit,
  mode,
  onModeChange,
  selectedFy,
  onSelectFy,
  onJumpToYear,
}: FinancialsSectionProps) {
  const [lens, setLens] = useState<ChartLens>('pl');

  const chartYears = useMemo(
    () =>
      years.filter((y) =>
        mode === 'reconciled'
          ? y.revenueLakhs !== null || y.profitLakhs !== null
          : y.rawRevenueNaive !== null || y.rawProfitNaive !== null
      ),
    [years, mode]
  );

  const activePoint =
    chartYears.find((y) => y.financialYear === selectedFy) ||
    chartYears[chartYears.length - 1] ||
    null;

  const hasRawDistortion = useMemo(() => {
    return years.some((y) => {
      const rDiff =
        y.revenueLakhs !== null && y.rawRevenueNaive !== null
          ? Math.abs(y.rawRevenueNaive - y.revenueLakhs) > 0.5
          : false;
      const pDiff =
        y.profitLakhs !== null && y.rawProfitNaive !== null
          ? Math.abs(y.rawProfitNaive - y.profitLakhs) > 0.5
          : false;
      return rDiff || pDiff;
    });
  }, [years]);

  // SVG dimensions
  const svgHeight = 300;
  const padTop = 28;
  const padBottom = 46;
  const padLeft = 60;
  const padRight = 22;
  const minSlotWidth = chartYears.length > 9 ? 64 : 80;
  const svgWidth = Math.max(580, padLeft + padRight + chartYears.length * minSlotWidth);
  const plotW = svgWidth - padLeft - padRight;
  const plotH = svgHeight - padTop - padBottom;

  const effectiveMode: DataMode = lens === 'pl' ? mode : 'reconciled';

  const { maxVal, minVal, ticks } = useMemo(() => {
    let maxV = 0;
    let minV = 0;
    if (lens === 'margins') {
      chartYears.forEach((y) => {
        if (y.marginPct !== null) {
          maxV = Math.max(maxV, y.marginPct);
          minV = Math.min(minV, y.marginPct);
        }
        if (y.yoyRevenuePct !== null) {
          maxV = Math.max(maxV, y.yoyRevenuePct);
          minV = Math.min(minV, y.yoyRevenuePct);
        }
      });
      const top = Math.max(20, Math.ceil((maxV + 8) / 10) * 10);
      const bot = minV < 0 ? Math.floor((minV - 8) / 10) * 10 : 0;
      const t: number[] = [];
      const steps = 4;
      for (let i = 0; i <= steps; i++) {
        t.push(bot + ((top - bot) / steps) * i);
      }
      return { maxVal: top, minVal: bot, ticks: t };
    }

    chartYears.forEach((y) => {
      if (lens === 'balance') {
        if (y.netWorthLakhs !== null) maxV = Math.max(maxV, y.netWorthLakhs);
        if (y.borrowingsLakhs !== null) maxV = Math.max(maxV, y.borrowingsLakhs);
      } else {
        const r = effectiveMode === 'reconciled' ? y.revenueLakhs : y.rawRevenueNaive;
        const p = effectiveMode === 'reconciled' ? y.profitLakhs : y.rawProfitNaive;
        if (r !== null && r > maxV) maxV = r;
        if (p !== null && p > maxV) maxV = p;
        if (p !== null && p < minV) minV = p;
        if (r !== null && r < minV) minV = r;
      }
    });
    const top = niceMax(maxV || 100);
    const bot = minV < 0 ? -Math.max(top * 0.16, niceMax(Math.abs(minV))) : 0;
    const t: number[] = [];
    const step = top / 4;
    for (let i = 0; i <= 4; i++) {
      t.push(step * i);
    }
    if (bot < 0) t.unshift(bot);
    return { maxVal: top, minVal: bot, ticks: t };
  }, [chartYears, lens, effectiveMode]);

  const span = maxVal - minVal || 1;
  const yToPx = (val: number) => padTop + ((maxVal - val) / span) * plotH;
  const zeroY = yToPx(0);

  const formatAxisTick = (val: number): string => {
    if (lens === 'margins') {
      return `${Math.round(val)}%`;
    }
    if (Math.abs(val) < 0.001) return '0';
    const abs = Math.abs(val);
    const sign = val < 0 ? '−' : '';
    if (effectiveMode === 'raw' && abs >= 100000) {
      return `${sign}${(abs / 10000000).toFixed(1)}Cr`;
    }
    if (unit === 'crores') {
      return `${sign}${(abs / 100).toFixed(1)}Cr`;
    }
    if (abs >= 1000) {
      return `${sign}${(abs / 100).toFixed(1)}Cr`;
    }
    return `${sign}${Math.round(abs)}L`;
  };

  if (chartYears.length === 0) return null;

  // Build SVG polyline paths for margin/growth lens
  const slotW = plotW / chartYears.length;
  const marginPoints = chartYears
    .map((pt, i) => ({
      x: padLeft + slotW * i + slotW / 2,
      y: pt.marginPct !== null ? yToPx(pt.marginPct) : null,
      val: pt.marginPct,
      fy: pt.financialYear,
    }))
    .filter((p) => p.y !== null) as Array<{ x: number; y: number; val: number; fy: string }>;

  const growthPoints = chartYears
    .map((pt, i) => ({
      x: padLeft + slotW * i + slotW / 2,
      y: pt.yoyRevenuePct !== null ? yToPx(pt.yoyRevenuePct) : null,
      val: pt.yoyRevenuePct,
      fy: pt.financialYear,
    }))
    .filter((p) => p.y !== null) as Array<{ x: number; y: number; val: number; fy: string }>;

  const toPath = (pts: Array<{ x: number; y: number }>) =>
    pts.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');

  return (
    <section id="financials" className="scroll-mt-20 border-b border-[#E2E7F0] bg-white py-12 sm:py-16">
      <div className="mx-auto max-w-[1180px] px-4 sm:px-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h2 className="font-editorial text-2xl font-medium tracking-tight text-[#0F172A] sm:text-[32px]">
              Financial trajectory
            </h2>
            <p className="mt-1.5 max-w-xl text-sm text-[#3E4C63]">
              Switch analytical views to examine top-line growth, profitability margins, and debt
              coverage. Select any year for details.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* 3-lens chart switcher */}
            <div
              role="group"
              aria-label="Chart view"
              className="inline-flex rounded-md border border-[#CBD3E1] bg-[#F7F8FC] p-0.5"
            >
              <button
                type="button"
                onClick={() => setLens('pl')}
                className={`min-h-[36px] rounded-[4px] px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  lens === 'pl'
                    ? 'bg-[#2563EB] text-white shadow-xs'
                    : 'text-[#3E4C63] hover:text-[#0F172A]'
                }`}
              >
                Revenue & profit
              </button>
              <button
                type="button"
                onClick={() => setLens('margins')}
                className={`min-h-[36px] rounded-[4px] px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  lens === 'margins'
                    ? 'bg-[#059669] text-white shadow-xs'
                    : 'text-[#3E4C63] hover:text-[#0F172A]'
                }`}
              >
                Margin & growth
              </button>
              <button
                type="button"
                onClick={() => setLens('balance')}
                className={`min-h-[36px] rounded-[4px] px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  lens === 'balance'
                    ? 'bg-[#6D28D9] text-white shadow-xs'
                    : 'text-[#3E4C63] hover:text-[#0F172A]'
                }`}
              >
                Net worth & debt
              </button>
            </div>

            {lens === 'pl' && hasRawDistortion && (
              <div
                role="group"
                aria-label="Data cleaning view"
                className="inline-flex rounded-md border border-[#CBD3E1] bg-[#F7F8FC] p-0.5"
              >
                <button
                  type="button"
                  onClick={() => onModeChange('reconciled')}
                  className={`min-h-[36px] rounded-[4px] px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    mode === 'reconciled'
                      ? 'bg-[#102048] text-white'
                      : 'text-[#3E4C63] hover:text-[#0F172A]'
                  }`}
                >
                  Reconciled
                </button>
                <button
                  type="button"
                  onClick={() => onModeChange('raw')}
                  className={`min-h-[36px] rounded-[4px] px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    mode === 'raw'
                      ? 'bg-[#DC2626] text-white'
                      : 'text-[#3E4C63] hover:text-[#0F172A]'
                  }`}
                >
                  Raw uncleaned
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Warning strip when viewing uncleaned raw input */}
        {lens === 'pl' && mode === 'raw' && (
          <div className="mt-5 rounded-md border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-[13px] leading-relaxed text-[#991B1B]">
            <strong className="font-semibold">Uncleaned comparison:</strong> Raw input sums duplicate and
            superseded filings and plots raw Rupee entries directly alongside ₹ Lakhs.{' '}
            <button
              type="button"
              onClick={() => onModeChange('reconciled')}
              className="font-semibold underline underline-offset-2 hover:text-[#0F172A]"
            >
              Return to reconciled view
            </button>
          </div>
        )}

        {/* Chart + Selected Year Detail Panel */}
        <div className="mt-8 grid grid-cols-1 gap-7 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-8">
            {/* Inline color legend matching active lens */}
            <div className="mb-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-[#3E4C63]">
              {lens === 'pl' && (
                <>
                  <span className="inline-flex items-center gap-2 font-medium">
                    <span className="inline-block h-2.5 w-2.5 rounded-[2px] bg-[#2563EB]" aria-hidden="true" />
                    <span>Revenue</span>
                  </span>
                  <span className="inline-flex items-center gap-2 font-medium">
                    <span className="inline-block h-2.5 w-2.5 rounded-[2px] bg-[#059669]" aria-hidden="true" />
                    <span>Net profit</span>
                  </span>
                  <span className="inline-flex items-center gap-2 font-medium">
                    <span className="inline-block h-2.5 w-2.5 rounded-[2px] bg-[#DC2626]" aria-hidden="true" />
                    <span>Net loss</span>
                  </span>
                </>
              )}
              {lens === 'margins' && (
                <>
                  <span className="inline-flex items-center gap-2 font-medium">
                    <span className="inline-block h-2.5 w-4 rounded-full bg-[#2563EB]" aria-hidden="true" />
                    <span>YoY revenue growth (%)</span>
                  </span>
                  <span className="inline-flex items-center gap-2 font-medium">
                    <span className="inline-block h-2.5 w-4 rounded-full bg-[#059669]" aria-hidden="true" />
                    <span>Net profit margin (%)</span>
                  </span>
                </>
              )}
              {lens === 'balance' && (
                <>
                  <span className="inline-flex items-center gap-2 font-medium">
                    <span className="inline-block h-2.5 w-2.5 rounded-[2px] bg-[#6D28D9]" aria-hidden="true" />
                    <span>Net worth</span>
                  </span>
                  <span className="inline-flex items-center gap-2 font-medium">
                    <span className="inline-block h-2.5 w-2.5 rounded-[2px] bg-[#D97706]" aria-hidden="true" />
                    <span>Total borrowings</span>
                  </span>
                </>
              )}
              <span className="ml-auto text-[11px] text-[#64748B]">
                {lens === 'margins'
                  ? 'Percentages (%)'
                  : effectiveMode === 'raw'
                  ? 'Raw numeric units'
                  : unit === 'crores'
                  ? '₹ Crores'
                  : '₹ Lakhs'}
              </span>
            </div>

            <div className="overflow-x-auto rounded-lg border border-[#E2E7F0] bg-[#F7F8FC] p-2.5 sm:p-4">
              <svg
                viewBox={`0 0 ${svgWidth} ${svgHeight}`}
                className="block h-auto w-full min-w-[540px]"
                role="img"
                aria-label="Interactive company financial chart"
              >
                {/* Horizontal gridlines */}
                {ticks.map((tick) => {
                  const y = yToPx(tick);
                  const isZero = Math.abs(tick) < 0.001;
                  return (
                    <g key={tick}>
                      <line
                        x1={padLeft}
                        x2={svgWidth - padRight}
                        y1={y}
                        y2={y}
                        stroke={isZero ? '#94A3B8' : '#E2E7F0'}
                        strokeWidth={isZero ? 1.4 : 1}
                        strokeDasharray={isZero ? undefined : '3 3'}
                      />
                      <text
                        x={padLeft - 9}
                        y={y + 4}
                        textAnchor="end"
                        className="fill-[#64748B] font-mono text-[10.5px]"
                      >
                        {formatAxisTick(tick)}
                      </text>
                    </g>
                  );
                })}

                {/* Column click/highlight zones */}
                {chartYears.map((pt, i) => {
                  const cx = padLeft + slotW * i + slotW / 2;
                  const isSelected = activePoint?.financialYear === pt.financialYear;
                  return (
                    <g
                      key={`zone-${pt.financialYear}`}
                      role="button"
                      tabIndex={0}
                      aria-label={`Select ${pt.financialYear}`}
                      onClick={() => onSelectFy(pt.financialYear)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onSelectFy(pt.financialYear);
                        }
                      }}
                      className="cursor-pointer focus:outline-none"
                    >
                      <rect
                        x={padLeft + slotW * i + 2}
                        y={padTop - 10}
                        width={slotW - 4}
                        height={plotH + 46}
                        rx={6}
                        fill={isSelected ? '#2563EB' : 'transparent'}
                        fillOpacity={isSelected ? 0.08 : 0}
                      />

                      {pt.hasFinancialRevision && lens === 'pl' && effectiveMode === 'reconciled' && (
                        <text
                          x={cx}
                          y={svgHeight - 8}
                          textAnchor="middle"
                          className="fill-[#D97706] text-[9.5px] font-semibold"
                        >
                          revised
                        </text>
                      )}

                      <text
                        x={cx}
                        y={svgHeight - 23}
                        textAnchor="middle"
                        className={`font-mono text-[10.5px] ${
                          isSelected ? 'fill-[#102048] font-semibold' : 'fill-[#3E4C63]'
                        }`}
                      >
                        {pt.yearShort}
                      </text>
                    </g>
                  );
                })}

                {/* BAR CHARTS: Revenue & Profit OR Net Worth & Debt */}
                {lens !== 'margins' &&
                  chartYears.map((pt, i) => {
                    const cx = padLeft + slotW * i + slotW / 2;
                    const barW = Math.min(22, Math.max(10, slotW * 0.29));
                    const gap = 4;
                    const isSelected = activePoint?.financialYear === pt.financialYear;

                    const v1 =
                      lens === 'balance'
                        ? pt.netWorthLakhs
                        : effectiveMode === 'reconciled'
                        ? pt.revenueLakhs
                        : pt.rawRevenueNaive;
                    const v2 =
                      lens === 'balance'
                        ? pt.borrowingsLakhs
                        : effectiveMode === 'reconciled'
                        ? pt.profitLakhs
                        : pt.rawProfitNaive;

                    const top1 = v1 !== null ? Math.min(zeroY, yToPx(v1)) : zeroY;
                    const h1 = v1 !== null ? Math.max(2, Math.abs(yToPx(v1) - zeroY)) : 0;

                    const top2 = v2 !== null ? Math.min(zeroY, yToPx(v2)) : zeroY;
                    const h2 = v2 !== null ? Math.max(2, Math.abs(yToPx(v2) - zeroY)) : 0;

                    const color1 = lens === 'balance' ? '#6D28D9' : '#2563EB';
                    const color2 =
                      lens === 'balance'
                        ? '#D97706'
                        : v2 !== null && v2 < 0
                        ? '#DC2626'
                        : '#059669';

                    return (
                      <g key={`bars-${pt.financialYear}`} className="pointer-events-none">
                        {v1 !== null && (
                          <rect
                            x={cx - barW - gap / 2}
                            y={top1}
                            width={barW}
                            height={h1}
                            rx={2.5}
                            fill={color1}
                            fillOpacity={isSelected ? 1 : 0.84}
                          />
                        )}
                        {v2 !== null ? (
                          <rect
                            x={cx + gap / 2}
                            y={top2}
                            width={barW}
                            height={h2}
                            rx={2.5}
                            fill={color2}
                            fillOpacity={isSelected ? 1 : 0.88}
                          />
                        ) : (
                          lens === 'pl' && (
                            <text
                              x={cx + gap / 2 + barW / 2}
                              y={zeroY - 6}
                              textAnchor="middle"
                              className="fill-[#64748B] font-mono text-[9.5px]"
                            >
                              n/r
                            </text>
                          )
                        )}
                        {/* Selected year direct top label */}
                        {isSelected && v1 !== null && (
                          <text
                            x={cx - barW / 2 - gap / 2}
                            y={Math.max(13, top1 - 6)}
                            textAnchor="middle"
                            className="fill-[#102048] font-mono text-[10px] font-semibold"
                          >
                            {effectiveMode === 'raw' && Math.abs(v1) >= 100000
                              ? `${(v1 / 10000000).toFixed(1)}Cr`
                              : unit === 'crores'
                              ? `${(v1 / 100).toFixed(1)}Cr`
                              : `${Math.round(v1)}L`}
                          </text>
                        )}
                      </g>
                    );
                  })}

                {/* LINE CHART: Margins & YoY Growth */}
                {lens === 'margins' && (
                  <g className="pointer-events-none">
                    {growthPoints.length > 1 && (
                      <path
                        d={toPath(growthPoints)}
                        fill="none"
                        stroke="#2563EB"
                        strokeWidth={2.5}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    )}
                    {marginPoints.length > 1 && (
                      <path
                        d={toPath(marginPoints)}
                        fill="none"
                        stroke="#059669"
                        strokeWidth={2.5}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    )}
                    {growthPoints.map((p) => {
                      const isSel = activePoint?.financialYear === p.fy;
                      return (
                        <g key={`gp-${p.fy}`}>
                          <circle
                            cx={p.x}
                            cy={p.y}
                            r={isSel ? 5.5 : 3.5}
                            fill="#FFFFFF"
                            stroke="#2563EB"
                            strokeWidth={isSel ? 3 : 2}
                          />
                          {isSel && (
                            <text
                              x={p.x}
                              y={Math.max(13, p.y - 10)}
                              textAnchor="middle"
                              className="fill-[#1D4ED8] font-mono text-[10px] font-semibold"
                            >
                              {formatPct(p.val, true)}
                            </text>
                          )}
                        </g>
                      );
                    })}
                    {marginPoints.map((p) => {
                      const isSel = activePoint?.financialYear === p.fy;
                      return (
                        <g key={`mp-${p.fy}`}>
                          <circle
                            cx={p.x}
                            cy={p.y}
                            r={isSel ? 5.5 : 3.5}
                            fill="#FFFFFF"
                            stroke="#059669"
                            strokeWidth={isSel ? 3 : 2}
                          />
                          {isSel && (
                            <text
                              x={p.x}
                              y={Math.min(padTop + plotH + 4, p.y + 16)}
                              textAnchor="middle"
                              className="fill-[#047857] font-mono text-[10px] font-semibold"
                            >
                              {formatPct(p.val)}
                            </text>
                          )}
                        </g>
                      );
                    })}
                  </g>
                )}
              </svg>
            </div>
          </div>

          {/* Right detail panel for selected year */}
          {activePoint && (
            <aside className="rounded-lg border border-[#E2E7F0] border-t-[3px] border-t-[#102048] bg-[#F7F8FC] p-5 lg:col-span-4">
              <div className="flex items-baseline justify-between gap-2 border-b border-[#E2E7F0] pb-3">
                <div>
                  <p className="font-mono text-[11px] font-medium text-[#2563EB]">
                    Selected financial year
                  </p>
                  <h3 className="font-editorial text-[22px] font-medium text-[#0F172A]">
                    {activePoint.financialYear}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => onJumpToYear(activePoint.financialYear)}
                  className="text-xs font-semibold text-[#2563EB] underline decoration-[#2563EB]/40 underline-offset-2 hover:text-[#102048] whitespace-nowrap shrink-0"
                >
                  Open filings
                </button>
              </div>

              <dl className="mt-4 divide-y divide-[#E2E7F0] text-sm">
                <div className="flex items-baseline justify-between gap-4 py-2.5">
                  <dt className="text-[#3E4C63]">Revenue</dt>
                  <dd className="text-right font-mono font-medium text-[#0F172A] tabular-nums">
                    {effectiveMode === 'raw' && activePoint.rawRevenueNaive !== null
                      ? activePoint.rawRevenueNaive.toLocaleString('en-IN')
                      : formatMoney(activePoint.revenueLakhs, unit)}
                    {effectiveMode === 'reconciled' && activePoint.yoyRevenuePct !== null && (
                      <span
                        className={`ml-2 inline-flex items-center text-[11px] font-semibold ${
                          activePoint.yoyRevenuePct >= 0 ? 'text-[#059669]' : 'text-[#DC2626]'
                        }`}
                      >
                        {activePoint.yoyRevenuePct >= 0 ? (
                          <ArrowUpRight className="mr-0.5 h-3 w-3" aria-hidden="true" />
                        ) : (
                          <ArrowDownRight className="mr-0.5 h-3 w-3" aria-hidden="true" />
                        )}
                        {formatPct(activePoint.yoyRevenuePct, true)}
                      </span>
                    )}
                  </dd>
                </div>

                <div className="flex items-baseline justify-between gap-4 py-2.5">
                  <dt className="text-[#3E4C63]">Net profit (PAT)</dt>
                  <dd
                    className={`text-right font-mono font-medium tabular-nums ${
                      (effectiveMode === 'raw' ? activePoint.rawProfitNaive : activePoint.profitLakhs) !== null &&
                      ((effectiveMode === 'raw' ? activePoint.rawProfitNaive : activePoint.profitLakhs) as number) < 0
                        ? 'text-[#DC2626]'
                        : 'text-[#059669]'
                    }`}
                  >
                    {effectiveMode === 'raw' && activePoint.rawProfitNaive !== null
                      ? activePoint.rawProfitNaive.toLocaleString('en-IN')
                      : formatMoney(activePoint.profitLakhs, unit)}
                  </dd>
                </div>

                <div className="flex items-baseline justify-between gap-4 py-2.5">
                  <dt className="text-[#3E4C63]">Net margin</dt>
                  <dd className="font-mono font-medium text-[#0F172A] tabular-nums">
                    {effectiveMode === 'reconciled' ? formatPct(activePoint.marginPct) : '—'}
                  </dd>
                </div>

                <div className="flex items-baseline justify-between gap-4 py-2.5">
                  <dt className="text-[#3E4C63]">Net worth</dt>
                  <dd className="font-mono font-medium text-[#6D28D9] tabular-nums">
                    {formatMoney(activePoint.netWorthLakhs, unit)}
                  </dd>
                </div>

                <div className="flex items-baseline justify-between gap-4 py-2.5">
                  <dt className="text-[#3E4C63]">Total borrowings</dt>
                  <dd className="font-mono font-medium text-[#D97706] tabular-nums">
                    {formatMoney(activePoint.borrowingsLakhs, unit)}
                  </dd>
                </div>
              </dl>

              <p className="mt-4 border-t border-[#E2E7F0] pt-3 text-xs leading-relaxed text-[#3E4C63]">
                {activePoint.narrative}
              </p>

              {activePoint.revisionDelta && effectiveMode === 'reconciled' && (
                <p className="mt-3 rounded-md border border-[#FCD34D] bg-[#FEF3C7]/70 px-3 py-2 text-[11.5px] leading-relaxed text-[#92400E]">
                  Restated return used: {formatMoney(activePoint.revisionDelta.originalRevenueLakhs, unit)} →{' '}
                  {formatMoney(activePoint.revisionDelta.revisedRevenueLakhs, unit)} revenue.
                </p>
              )}
            </aside>
          )}
        </div>

        {/* Clean tabular financial ledger */}
        <div className="mt-10 overflow-x-auto rounded-lg border border-[#E2E7F0]">
          <table className="w-full min-w-[640px] border-collapse text-left text-[13px]">
            <thead className="bg-[#F7F8FC]">
              <tr className="border-b border-[#E2E7F0] text-xs font-semibold text-[#64748B]">
                <th className="py-3 pl-4 pr-4">Financial year</th>
                <th className="px-3 py-3 text-right">Revenue</th>
                <th className="px-3 py-3 text-right">YoY</th>
                <th className="px-3 py-3 text-right">Net profit</th>
                <th className="px-3 py-3 text-right">Margin</th>
                <th className="px-3 py-3 text-right">Net worth</th>
                <th className="py-3 pl-3 pr-4 text-right">Borrowings</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFF2F8]">
              {chartYears.map((pt) => {
                const isSelected = activePoint?.financialYear === pt.financialYear;
                return (
                  <tr
                    key={pt.financialYear}
                    onClick={() => onSelectFy(pt.financialYear)}
                    className={`cursor-pointer transition-colors ${
                      isSelected ? 'bg-[#EFF6FF]' : 'hover:bg-[#F7F8FC]'
                    }`}
                  >
                    <td className="py-2.5 pl-4 pr-4 font-semibold text-[#0F172A] whitespace-nowrap">
                      <span>{pt.financialYear}</span>
                      {pt.hasFinancialRevision && (
                        <span className="ml-2 text-[11px] font-medium text-[#D97706]">revised</span>
                      )}
                      {pt.profitLakhs === null && (
                        <span className="ml-2 text-[11px] font-normal text-[#64748B]">PAT missing</span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono font-medium text-[#0F172A] tabular-nums whitespace-nowrap">
                      {formatMoneyPlain(pt.revenueLakhs, unit)}
                    </td>
                    <td
                      className={`px-3 py-2.5 text-right font-mono font-medium tabular-nums whitespace-nowrap ${
                        pt.yoyRevenuePct === null
                          ? 'text-[#64748B]'
                          : pt.yoyRevenuePct >= 0
                          ? 'text-[#059669]'
                          : 'text-[#DC2626]'
                      }`}
                    >
                      {formatPct(pt.yoyRevenuePct, true)}
                    </td>
                    <td
                      className={`px-3 py-2.5 text-right font-mono font-medium tabular-nums whitespace-nowrap ${
                        pt.profitLakhs === null
                          ? 'text-[#64748B]'
                          : pt.profitLakhs < 0
                          ? 'text-[#DC2626]'
                          : 'text-[#059669]'
                      }`}
                    >
                      {formatMoneyPlain(pt.profitLakhs, unit)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-[#3E4C63] tabular-nums whitespace-nowrap">
                      {formatPct(pt.marginPct)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-[#6D28D9] tabular-nums whitespace-nowrap">
                      {formatMoneyPlain(pt.netWorthLakhs, unit)}
                    </td>
                    <td className="py-2.5 pl-3 pr-4 text-right font-mono text-[#B45309] tabular-nums whitespace-nowrap">
                      {formatMoneyPlain(pt.borrowingsLakhs, unit)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
