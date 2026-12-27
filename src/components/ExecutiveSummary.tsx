import { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { CompanyStoryResult, CurrencyUnit, YearlyFinancialPoint } from '../types/filing';
import { formatIsoDate, formatMoney, formatPct } from '../lib/format';

interface ExecutiveSummaryProps {
  result: CompanyStoryResult;
  unit: CurrencyUnit;
  onUnitChange: (unit: CurrencyUnit) => void;
  presetLabel: string;
  onFocusYear: (fy: string, jump?: boolean) => void;
}

const AVATAR_TONES = [
  'bg-[#DBEAFE] text-[#1E40AF]',
  'bg-[#D1FAE5] text-[#065F46]',
  'bg-[#EDE9FE] text-[#5B21B6]',
  'bg-[#FEF3C7] text-[#92400E]',
];

function initialsOf(name: string): string {
  const words = name
    .replace(/\./g, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return '?';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[words.length - 1][0]}`.toUpperCase();
}

interface StoryChapter {
  indexLabel: string;
  tag: string;
  accentHex: string;
  fy: string;
  title: string;
  body: string;
  metric: string;
}

function buildStoryChapters(years: YearlyFinancialPoint[], unit: CurrencyUnit): StoryChapter[] {
  if (years.length === 0) return [];
  const chosen: Array<{ year: YearlyFinancialPoint; tag: string; accent: string; title: string }> = [];
  const used = new Set<string>();

  const pushUnique = (year: YearlyFinancialPoint | undefined, tag: string, accent: string, title: string) => {
    if (!year || used.has(year.financialYear)) return;
    used.add(year.financialYear);
    chosen.push({ year, tag, accent, title });
  };

  pushUnique(years[0], 'Chapter 01 · Origin', '#60A5FA', 'Founded and first filings');

  const rampYear = years.find((y, i) => i > 0 && y.yoyRevenuePct !== null && y.yoyRevenuePct >= 40);
  pushUnique(rampYear, 'Chapter 02 · Traction', '#34D399', 'Momentum took hold');

  const lossYear = years.find((y) => y.profitLakhs !== null && y.profitLakhs < 0);
  pushUnique(lossYear, 'Chapter 03 · Turning point', '#F87171', 'Navigating the sole loss year');

  const revYear = years.find((y) => y.hasFinancialRevision);
  pushUnique(revYear, 'Chapter 04 · Governance', '#FBBF24', 'Equity raised & books restated');

  const latestYear = years[years.length - 1];
  pushUnique(latestYear, `Chapter 0${chosen.length + 1} · Today`, '#34D399', 'Where the company stands now');

  // If dataset has fewer distinct milestones, include middle year for balance
  if (chosen.length < 3 && years.length >= 3) {
    pushUnique(years[Math.floor(years.length / 2)], 'Mid-point', '#A78BFA', 'Mid-period performance');
  }

  return chosen.map((c, idx) => ({
    indexLabel: `${idx + 1} / ${chosen.length}`,
    tag: c.tag,
    accentHex: c.accent,
    fy: c.year.financialYear,
    title: c.title,
    body: c.year.narrative,
    metric:
      c.year.revenueLakhs !== null
        ? `${formatMoney(c.year.revenueLakhs, unit)} rev · ${
            c.year.profitLakhs !== null ? `${formatMoney(c.year.profitLakhs, unit)} PAT` : 'PAT n/r'
          }`
        : `${c.year.activeFilingCount} statutory filings`,
  }));
}

export function ExecutiveSummary({
  result,
  unit,
  onUnitChange,
  presetLabel,
  onFocusYear,
}: ExecutiveSummaryProps) {
  const { company, summaryStats, directors, executiveNarrative, years } = result;
  const activeDirectors = directors.filter((d) => d.status === 'Active');

  const chapters = useMemo(() => buildStoryChapters(years, unit), [years, unit]);
  const [chapterIdx, setChapterIdx] = useState(0);
  const safeIdx = chapterIdx < chapters.length ? chapterIdx : 0;
  const currentChapter = chapters[safeIdx] ?? null;

  const goChapter = (nextIdx: number) => {
    const wrapped = (nextIdx + chapters.length) % chapters.length;
    setChapterIdx(wrapped);
    if (chapters[wrapped]) {
      onFocusYear(chapters[wrapped].fy, false);
    }
  };

  return (
    <section id="summary" className="scroll-mt-20 bg-[#F7F8FC]">
      {/* Bold Deep Indigo Architectural Hero */}
      <div className="hero-ledger-pattern text-white">
        <div className="mx-auto max-w-[1180px] px-4 pt-9 pb-16 sm:px-6 sm:pt-12 sm:pb-20">
          {/* Quiet unboxed metadata line */}
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-blue-100/80">
            <span className="font-semibold text-[#34D399]">{company.status}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{company.cin}</span>
            <span aria-hidden="true">·</span>
            <span>{company.roc}</span>
            <span aria-hidden="true">·</span>
            <span>Incorporated {company.incorporatedDisplay}</span>
            {presetLabel && (
              <>
                <span aria-hidden="true">·</span>
                <span>{presetLabel}</span>
              </>
            )}
          </div>

          {/* 2-Column Hero Split: Narrative + Guided 60-Second Story Stepper */}
          <div className="mt-5 grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-stretch lg:gap-10">
            <div className="flex flex-col justify-between lg:col-span-7">
              <div>
                <h1
                  className="font-editorial text-[clamp(2rem,4vw,3.15rem)] font-medium leading-[1.1] tracking-tight text-white"
                  style={{ textWrap: 'balance' }}
                >
                  {company.name}
                </h1>
                {company.principalActivity && (
                  <p className="mt-2.5 text-sm font-medium text-[#FCD34D] sm:text-[15px]">
                    {company.principalActivity}
                  </p>
                )}

                <div className="mt-5 max-w-[64ch] space-y-2.5 text-[15px] leading-[1.65] text-blue-50/90 sm:text-base">
                  {executiveNarrative.map((line, i) => (
                    <p key={i}>{line}</p>
                  ))}
                </div>
              </div>

              {/* Currency switch + key legal metadata */}
              <div className="mt-7 flex flex-wrap items-end justify-between gap-5 border-t border-white/15 pt-5">
                <div>
                  <span className="block text-[11px] font-medium text-blue-100/75">
                    Display currency scale
                  </span>
                  <div
                    role="group"
                    aria-label="Currency scale"
                    className="mt-1.5 inline-flex rounded-md border border-white/20 bg-white/10 p-0.5"
                  >
                    <button
                      type="button"
                      onClick={() => onUnitChange('lakhs')}
                      className={`min-h-[34px] rounded-[4px] px-3.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        unit === 'lakhs'
                          ? 'bg-white text-[#102048]'
                          : 'text-blue-100 hover:text-white'
                      }`}
                    >
                      ₹ Lakhs
                    </button>
                    <button
                      type="button"
                      onClick={() => onUnitChange('crores')}
                      className={`min-h-[34px] rounded-[4px] px-3.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        unit === 'crores'
                          ? 'bg-white text-[#102048]'
                          : 'text-blue-100 hover:text-white'
                      }`}
                    >
                      ₹ Crores
                    </button>
                  </div>
                </div>

                <div className="text-xs leading-relaxed text-blue-100/80 sm:text-right">
                  <p>
                    Capital:{' '}
                    <span className="font-mono font-medium text-white tabular-nums">
                      {formatMoney(company.paidUpCapitalLakhs, unit)}
                    </span>{' '}
                    paid-up /{' '}
                    <span className="font-mono font-medium text-white tabular-nums">
                      {formatMoney(company.authorizedCapitalLakhs, unit)}
                    </span>{' '}
                    auth.
                  </p>
                  <p className="mt-0.5 max-w-sm truncate sm:ml-auto" title={company.registeredOffice}>
                    {company.registeredOffice}
                  </p>
                </div>
              </div>
            </div>

            {/* Interactive Guided 60-Second Story Card */}
            {currentChapter && (
              <div className="flex flex-col justify-between rounded-lg border border-white/15 bg-white/[0.08] p-5 backdrop-blur-sm sm:p-6 lg:col-span-5">
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span
                      className="font-semibold"
                      style={{ color: currentChapter.accentHex }}
                    >
                      {currentChapter.tag}
                    </span>
                    <span className="font-mono text-blue-100/75 tabular-nums">
                      {currentChapter.indexLabel}
                    </span>
                  </div>

                  {/* Step progress segments */}
                  <div className="mt-3 flex gap-1.5" aria-hidden="true">
                    {chapters.map((ch, idx) => (
                      <button
                        key={ch.fy}
                        type="button"
                        onClick={() => goChapter(idx)}
                        aria-label={`Jump to chapter ${idx + 1}: ${ch.fy}`}
                        className="h-1.5 flex-1 rounded-full transition-colors duration-150"
                        style={{
                          backgroundColor:
                            idx === safeIdx ? ch.accentHex : 'rgba(255,255,255,0.2)',
                        }}
                      />
                    ))}
                  </div>

                  <div className="mt-5 flex items-baseline justify-between gap-3">
                    <span className="font-mono text-sm font-medium text-blue-100 tabular-nums">
                      {currentChapter.fy}
                    </span>
                    <span className="font-mono text-xs font-medium text-white tabular-nums">
                      {currentChapter.metric}
                    </span>
                  </div>

                  <h2 className="mt-1.5 font-editorial text-2xl font-medium leading-snug text-white">
                    {currentChapter.title}
                  </h2>

                  <p className="mt-2.5 text-[13.5px] leading-relaxed text-blue-50/85">
                    {currentChapter.body}
                  </p>
                </div>

                <div className="mt-6 flex items-center justify-between gap-3 border-t border-white/15 pt-4">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => goChapter(safeIdx - 1)}
                      aria-label="Previous chapter"
                      className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-white/20 text-white transition-colors hover:bg-white/15"
                    >
                      <ArrowLeft className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => goChapter(safeIdx + 1)}
                      aria-label="Next chapter"
                      className="inline-flex h-9 items-center gap-1.5 rounded-md bg-white px-3.5 text-xs font-semibold text-[#102048] transition-colors hover:bg-blue-50"
                    >
                      <span>Next</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => onFocusYear(currentChapter.fy, true)}
                    className="text-xs font-semibold text-[#FCD34D] underline decoration-[#FCD34D]/50 underline-offset-2 hover:text-white whitespace-nowrap shrink-0"
                  >
                    Open {currentChapter.fy} filings
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Full-width overlapping 4-column KPI strip with crisp colored top rules */}
      <div className="mx-auto -mt-9 max-w-[1180px] px-4 pb-10 sm:px-6 sm:pb-12">
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-md border border-[#E2E7F0] border-t-[3px] border-t-[#2563EB] bg-white p-5 shadow-xs">
            <p className="text-xs font-medium text-[#64748B]">
              Revenue ({summaryStats.latestYear || 'Latest'})
            </p>
            <p className="mt-1.5 font-mono text-[26px] font-medium tracking-tight text-[#0F172A] tabular-nums">
              {formatMoney(summaryStats.latestRevenueLakhs, unit)}
            </p>
            <p className="mt-1 text-xs font-medium text-[#2563EB]">
              {summaryStats.cagrPct !== null
                ? `${formatPct(summaryStats.cagrPct)} CAGR across ${summaryStats.yearCount} yrs`
                : `${summaryStats.yearCount} financial ${summaryStats.yearCount === 1 ? 'year' : 'years'}`}
            </p>
          </div>

          <div
            className={`rounded-md border border-[#E2E7F0] border-t-[3px] bg-white p-5 shadow-xs ${
              summaryStats.latestProfitLakhs !== null && summaryStats.latestProfitLakhs < 0
                ? 'border-t-[#DC2626]'
                : 'border-t-[#059669]'
            }`}
          >
            <p className="text-xs font-medium text-[#64748B]">
              Net profit ({summaryStats.latestYear || 'Latest'})
            </p>
            <p
              className={`mt-1.5 font-mono text-[26px] font-medium tracking-tight tabular-nums ${
                summaryStats.latestProfitLakhs !== null && summaryStats.latestProfitLakhs < 0
                  ? 'text-[#DC2626]'
                  : 'text-[#059669]'
              }`}
            >
              {formatMoney(summaryStats.latestProfitLakhs, unit)}
            </p>
            <p className="mt-1 text-xs text-[#64748B]">
              {summaryStats.latestMarginPct !== null
                ? `${formatPct(summaryStats.latestMarginPct)} net profit margin`
                : 'Margin unavailable'}
            </p>
          </div>

          <div className="rounded-md border border-[#E2E7F0] border-t-[3px] border-t-[#6D28D9] bg-white p-5 shadow-xs">
            <p className="text-xs font-medium text-[#64748B]">Authoritative filings</p>
            <p className="mt-1.5 font-mono text-[26px] font-medium tracking-tight text-[#0F172A] tabular-nums">
              {summaryStats.activeFilingCount}
            </p>
            <p className="mt-1 text-xs text-[#64748B]">
              From {summaryStats.rawRecordCount} raw rows
              {summaryStats.duplicateCount > 0 ? ` · ${summaryStats.duplicateCount} dup.` : ''}
              {summaryStats.supersededCount > 0 ? ` · ${summaryStats.supersededCount} rev.` : ''}
            </p>
          </div>

          <div className="rounded-md border border-[#E2E7F0] border-t-[3px] border-t-[#D97706] bg-white p-5 shadow-xs">
            <p className="text-xs font-medium text-[#64748B]">Data quality audit</p>
            <p className="mt-1.5 font-mono text-[26px] font-medium tracking-tight text-[#0F172A] tabular-nums">
              {summaryStats.totalIssues} {summaryStats.totalIssues === 1 ? 'issue' : 'issues'}
            </p>
            <p className="mt-1 text-xs">
              <a
                href="#issues"
                className="font-semibold text-[#B45309] underline decoration-[#F59E0B]/60 underline-offset-2 transition-colors hover:text-[#102048]"
              >
                {summaryStats.issuesFixed} fixed · {summaryStats.issuesReview} to verify
              </a>
            </p>
          </div>
        </div>

        {/* Clean colorful Board Roster */}
        {directors.length > 0 && (
          <div className="mt-8 border-t border-[#E2E7F0] pt-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-sans text-xs font-semibold text-[#0F172A]">
                Board of directors ({activeDirectors.length} active
                {directors.length > activeDirectors.length
                  ? `, ${directors.length - activeDirectors.length} former`
                  : ''}
                )
              </h2>
              <span className="text-xs text-[#64748B]">Spellings unified by DIN</span>
            </div>
            <div className="mt-3.5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {directors.map((dir, i) => (
                <div
                  key={dir.din}
                  className="flex items-center gap-3 rounded-md border border-[#E2E7F0] bg-white p-3.5"
                >
                  <div
                    aria-hidden="true"
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-xs font-bold ${
                      dir.status === 'Resigned'
                        ? 'bg-[#F1F5F9] text-[#64748B]'
                        : AVATAR_TONES[i % AVATAR_TONES.length]
                    }`}
                  >
                    {initialsOf(dir.name)}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-semibold text-[#0F172A]">
                      {dir.name}
                      {dir.status === 'Resigned' && (
                        <span className="ml-1 font-normal text-[#64748B]">(former)</span>
                      )}
                    </p>
                    <p className="truncate text-xs text-[#64748B]">{dir.designation}</p>
                    <p className="font-mono text-[11px] text-[#64748B] tabular-nums">
                      DIN {dir.din}
                      {dir.appointedDate && !dir.resignedDate
                        ? ` · ${formatIsoDate(dir.appointedDate).slice(-4)}`
                        : ''}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
