import { useMemo, useState } from 'react';
import { ChevronDown, Search, X } from 'lucide-react';
import { CurrencyUnit, NormalizedFiling, YearlyFinancialPoint } from '../types/filing';
import { formatIsoDate, formatMoney } from '../lib/format';

interface TimelineSectionProps {
  years: YearlyFinancialPoint[];
  unit: CurrencyUnit;
  expandedYears: Set<string>;
  onToggleYear: (fy: string) => void;
  onExpandAll: (fys: string[]) => void;
  onCollapseAll: () => void;
}

const INITIAL_YEARS_LIMIT = 8;

function formColorClass(form: string): string {
  if (form.startsWith('AOC-4')) return 'text-[#1D4ED8]';
  if (form.startsWith('MGT-7')) return 'text-[#047857]';
  if (form.startsWith('CHG-')) return 'text-[#B45309]';
  if (form === 'DIR-12') return 'text-[#6D28D9]';
  if (form === 'PAS-3' || form === 'SH-7' || form === 'INC-20A') return 'text-[#0F766E]';
  return 'text-[#3E4C63]';
}

function FilingRow({
  filing,
  unit,
  expandedNote,
  onToggleNote,
}: {
  filing: NormalizedFiling;
  unit: CurrencyUnit;
  expandedNote: boolean;
  onToggleNote: () => void;
}) {
  const isMuted = filing.isDuplicate || filing.isSuperseded;
  const notePreview =
    filing.notesTruncated && !expandedNote
      ? `${filing.notes.slice(0, 220)}…`
      : filing.notes;

  return (
    <li
      className={`border-t border-[#EFF2F8] py-3.5 first:border-t-0 ${
        isMuted ? 'opacity-70' : ''
      }`}
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-sm">
            <span className={`font-mono text-xs font-semibold ${formColorClass(filing.form)}`}>
              {filing.form}
            </span>
            <span
              className={`font-semibold ${
                isMuted ? 'line-through text-[#64748B]' : 'text-[#0F172A]'
              }`}
            >
              {filing.formTitle}
            </span>
            {filing.isDuplicate && (
              <span className="text-xs font-semibold text-[#B45309]">· Duplicate removed</span>
            )}
            {filing.isSuperseded && (
              <span className="text-xs font-semibold text-[#B45309]">
                · Superseded by {filing.supersededBySrn}
              </span>
            )}
            {filing.isRevised && !filing.isDuplicate && (
              <span className="text-xs font-semibold text-[#2563EB]">· Revised filing</span>
            )}
            {filing.hasDateAnomaly && (
              <span className="text-xs font-semibold text-[#DC2626]">· Date before FY end</span>
            )}
            {filing.unitNormalizedFrom && (
              <span className="text-xs font-semibold text-[#059669]">
                · Converted from {filing.unitNormalizedFrom}
              </span>
            )}
          </div>

          <p className="mt-1 max-w-[68ch] text-[13px] leading-relaxed text-[#3E4C63]">
            {filing.summary}
          </p>

          {(filing.revenueLakhs !== null ||
            filing.chargeAmountLakhs !== null ||
            (filing.shareCapitalRaisedLakhs !== null && filing.shareCapitalRaisedLakhs > 0) ||
            filing.director) && (
            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs text-[#3E4C63] tabular-nums">
              {filing.revenueLakhs !== null && (
                <span>
                  Rev {formatMoney(filing.revenueLakhs, unit)}
                  {filing.profitLakhs !== null
                    ? ` · PAT ${formatMoney(filing.profitLakhs, unit)}`
                    : ' · PAT not reported'}
                </span>
              )}
              {filing.chargeAmountLakhs !== null && (
                <span className="text-[#B45309]">
                  Charge {formatMoney(filing.chargeAmountLakhs, unit)}
                  {filing.chargeHolder ? ` (${filing.chargeHolder})` : ''}
                </span>
              )}
              {filing.shareCapitalRaisedLakhs !== null && filing.shareCapitalRaisedLakhs > 0 && (
                <span className="text-[#0F766E]">
                  Equity allotted {formatMoney(filing.shareCapitalRaisedLakhs, unit)}
                </span>
              )}
              {filing.director && (
                <span className="font-sans text-xs text-[#5B21B6]">
                  {filing.director.canonicalName} ({filing.director.action}) ·{' '}
                  <span className="font-mono tabular-nums">DIN {filing.director.din}</span>
                  {filing.director.rawName !== filing.director.canonicalName && (
                    <span className="text-[#64748B]">
                      {' '}
                      · raw: &ldquo;{filing.director.rawName}&rdquo;
                    </span>
                  )}
                </span>
              )}
            </div>
          )}

          {filing.notes && (
            <div className="mt-2 rounded-md bg-[#F7F8FC] px-3 py-2 text-xs leading-relaxed text-[#3E4C63]">
              <span className="font-semibold text-[#0F172A]">Note: </span>
              <span>{notePreview}</span>
              {filing.notesTruncated && (
                <button
                  type="button"
                  onClick={onToggleNote}
                  className="ml-1.5 font-semibold text-[#2563EB] underline underline-offset-2 hover:text-[#102048]"
                >
                  {expandedNote ? 'Show less' : `Read full note (${filing.notes.length} chars)`}
                </button>
              )}
            </div>
          )}
        </div>

        <div className="flex shrink-0 flex-row items-center gap-3 font-mono text-xs text-[#64748B] tabular-nums sm:flex-col sm:items-end sm:gap-0.5 sm:text-right">
          <span className={filing.hasDateAnomaly ? 'font-semibold text-[#DC2626]' : 'font-medium text-[#0F172A]'}>
            {formatIsoDate(filing.filingDateIso)}
          </span>
          <span>SRN {filing.srn}</span>
          {filing.rawFilingDate !== filing.filingDateIso && (
            <span className="text-[11px] text-[#64748B]">raw: {filing.rawFilingDate}</span>
          )}
        </div>
      </div>
    </li>
  );
}

export function TimelineSection({
  years,
  unit,
  expandedYears,
  onToggleYear,
  onExpandAll,
  onCollapseAll,
}: TimelineSectionProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [formFilter, setFormFilter] = useState<string>('ALL');
  const [hideSuperseded, setHideSuperseded] = useState(false);
  const [visibleLimit, setVisibleLimit] = useState(INITIAL_YEARS_LIMIT);
  const [expandedNotes, setExpandedNotes] = useState<Set<string>>(new Set());

  const availableForms = useMemo(() => {
    const counts = new Map<string, number>();
    years.forEach((y) =>
      y.filings.forEach((f) => {
        counts.set(f.form, (counts.get(f.form) ?? 0) + 1);
      })
    );
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([form]) => form);
  }, [years]);

  const filteredYears = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...years]
      .reverse()
      .map((year) => {
        const matchingFilings = year.filings.filter((f) => {
          if (hideSuperseded && (f.isDuplicate || f.isSuperseded)) return false;
          if (formFilter !== 'ALL' && f.form !== formFilter) return false;
          if (!q) return true;
          const haystack = [
            f.form,
            f.formTitle,
            f.srn,
            f.summary,
            f.notes,
            f.chargeHolder || '',
            f.director?.canonicalName || '',
            f.director?.rawName || '',
            f.financialYear,
          ]
            .join(' ')
            .toLowerCase();
          return haystack.includes(q);
        });
        return {
          ...year,
          filteredFilings: matchingFilings,
        };
      })
      .filter((y) => {
        if (!searchQuery.trim() && formFilter === 'ALL') return true;
        return y.filteredFilings.length > 0;
      });
  }, [years, searchQuery, formFilter, hideSuperseded]);

  const displayedYears = filteredYears.slice(0, visibleLimit);
  const remainingCount = filteredYears.length - displayedYears.length;
  const allDisplayedExpanded =
    displayedYears.length > 0 &&
    displayedYears.every((y) => expandedYears.has(y.financialYear));

  const toggleNote = (id: string) => {
    setExpandedNotes((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <section id="timeline" className="scroll-mt-20 border-b border-[#E2E7F0] bg-[#F7F8FC] py-12 sm:py-16">
      <div className="mx-auto max-w-[1180px] px-4 sm:px-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-editorial text-2xl font-medium tracking-tight text-[#0F172A] sm:text-[32px]">
              Year-by-year story
            </h2>
            <p className="mt-1.5 max-w-xl text-sm text-[#3E4C63]">
              Most recent year first. Expand any year to inspect every color-coded MCA form filed.
            </p>
          </div>

          <div className="flex items-center gap-3 text-xs font-medium">
            <button
              type="button"
              onClick={() =>
                allDisplayedExpanded
                  ? onCollapseAll()
                  : onExpandAll(displayedYears.map((y) => y.financialYear))
              }
              className="min-h-[36px] text-[#2563EB] underline decoration-[#2563EB]/40 underline-offset-2 hover:text-[#102048] whitespace-nowrap shrink-0"
            >
              {allDisplayedExpanded ? 'Collapse all' : 'Expand all visible'}
            </button>
            <span aria-hidden="true" className="text-[#CBD3E1]">|</span>
            <label className="inline-flex cursor-pointer items-center gap-2 text-[#3E4C63] whitespace-nowrap shrink-0">
              <input
                type="checkbox"
                checked={hideSuperseded}
                onChange={(e) => setHideSuperseded(e.target.checked)}
                className="h-3.5 w-3.5 accent-[#2563EB]"
              />
              <span>Hide duplicates/superseded</span>
            </label>
          </div>
        </div>

        {/* Search + form filter toolbar */}
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-xs">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#64748B]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setVisibleLimit(INITIAL_YEARS_LIMIT);
              }}
              placeholder="Search form, SRN, director, lender…"
              aria-label="Search filings"
              className="min-h-[40px] w-full rounded-md border border-[#CBD3E1] bg-white py-2 pr-9 pl-9 text-[13px] text-[#0F172A] placeholder:text-[#64748B] focus:border-[#2563EB] focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearchQuery('')}
                className="absolute top-1/2 right-2.5 -translate-y-1/2 p-1 text-[#64748B] hover:text-[#0F172A]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div
            role="group"
            aria-label="Filter by MCA form"
            className="flex flex-wrap items-center gap-1 rounded-md border border-[#CBD3E1] bg-white p-0.5"
          >
            <button
              type="button"
              onClick={() => setFormFilter('ALL')}
              className={`min-h-[32px] rounded-[4px] px-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                formFilter === 'ALL'
                  ? 'bg-[#102048] text-white'
                  : 'text-[#3E4C63] hover:text-[#0F172A]'
              }`}
            >
              All forms
            </button>
            {availableForms.map((form) => (
              <button
                key={form}
                type="button"
                onClick={() => setFormFilter(form)}
                className={`min-h-[32px] rounded-[4px] px-2.5 font-mono text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  formFilter === form
                    ? 'bg-[#2563EB] text-white'
                    : 'text-[#3E4C63] hover:text-[#0F172A]'
                }`}
              >
                {form}
              </button>
            ))}
          </div>
        </div>

        {displayedYears.length === 0 ? (
          <div className="mt-8 rounded-lg border border-[#E2E7F0] bg-white px-6 py-10 text-center">
            <p className="text-sm font-semibold text-[#0F172A]">No filings match your filter.</p>
            <p className="mt-1 text-xs text-[#64748B]">
              Try clearing the search query or selecting &ldquo;All forms&rdquo;.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setFormFilter('ALL');
              }}
              className="mt-4 min-h-[38px] rounded-md border border-[#CBD3E1] bg-[#F7F8FC] px-4 text-xs font-semibold text-[#0F172A] hover:bg-[#EFF2F8]"
            >
              Reset filters
            </button>
          </div>
        ) : (
          <ol className="mt-7 space-y-3">
            {displayedYears.map((year) => {
              const isOpen = expandedYears.has(year.financialYear);
              const topAccent =
                year.hasDateAnomaly
                  ? 'border-t-[#DC2626]'
                  : year.missingForms.length > 0
                  ? 'border-t-[#D97706]'
                  : year.profitLakhs !== null && year.profitLakhs < 0
                  ? 'border-t-[#DC2626]'
                  : year.hasFinancialRevision
                  ? 'border-t-[#2563EB]'
                  : 'border-t-[#102048]';

              return (
                <li
                  key={year.financialYear}
                  id={`fy-${year.financialYear.replace(/\s+/g, '-')}`}
                  className={`scroll-mt-24 overflow-hidden rounded-lg border border-[#E2E7F0] border-t-[3px] bg-white ${topAccent}`}
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => onToggleYear(year.financialYear)}
                    className="group flex w-full flex-col gap-3 p-4 text-left transition-colors hover:bg-[#F7F8FC]/80 sm:flex-row sm:items-start sm:justify-between sm:gap-6 sm:p-5"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                        <span className="font-mono text-sm font-semibold text-[#2563EB] tabular-nums">
                          {year.financialYear}
                        </span>
                        <span className="text-base font-semibold text-[#0F172A] sm:text-[17px]">
                          {year.headline}
                        </span>
                      </div>

                      <p className="mt-1.5 max-w-[68ch] text-sm leading-relaxed text-[#3E4C63]">
                        {year.narrative}
                      </p>

                      <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#64748B]">
                        <span>
                          {year.filteredFilings.length}{' '}
                          {year.filteredFilings.length === 1 ? 'record' : 'records'}
                        </span>
                        {year.keyEvents.slice(0, 2).map((evt, idx) => (
                          <span key={idx} className="inline-flex items-center gap-2.5">
                            <span aria-hidden="true">·</span>
                            <span>{evt}</span>
                          </span>
                        ))}
                        {year.missingForms.length > 0 && (
                          <span className="inline-flex items-center gap-2.5 font-semibold text-[#B45309]">
                            <span aria-hidden="true">·</span>
                            <span>Missing {year.missingForms.join(', ')}</span>
                          </span>
                        )}
                        {year.hasDateAnomaly && (
                          <span className="inline-flex items-center gap-2.5 font-semibold text-[#DC2626]">
                            <span aria-hidden="true">·</span>
                            <span>Date needs check</span>
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center justify-between gap-5 sm:flex-col sm:items-end sm:gap-1">
                      <div className="flex items-baseline gap-4 font-mono text-[13px] tabular-nums sm:flex-col sm:items-end sm:gap-0.5">
                        {year.revenueLakhs !== null ? (
                          <span className="font-semibold text-[#0F172A]">
                            {formatMoney(year.revenueLakhs, unit)}
                          </span>
                        ) : (
                          <span className="text-xs text-[#64748B]">No revenue</span>
                        )}
                        {year.profitLakhs !== null ? (
                          <span
                            className={`text-xs font-medium ${
                              year.profitLakhs < 0 ? 'text-[#DC2626]' : 'text-[#059669]'
                            }`}
                          >
                            PAT {formatMoney(year.profitLakhs, unit)}
                          </span>
                        ) : year.revenueLakhs !== null ? (
                          <span className="text-xs text-[#64748B]">PAT not reported</span>
                        ) : null}
                      </div>

                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] group-hover:text-[#102048]">
                        <span>{isOpen ? 'Hide' : 'Details'}</span>
                        <ChevronDown
                          className={`h-4 w-4 transition-transform duration-150 ${
                            isOpen ? 'rotate-180' : ''
                          }`}
                          aria-hidden="true"
                        />
                      </span>
                    </div>
                  </button>

                  {isOpen && (
                    <div className="border-t border-[#E2E7F0] bg-[#FAFBFD] px-4 py-2 sm:px-6">
                      <ul className="divide-y divide-[#EFF2F8]">
                        {year.filteredFilings.map((filing) => (
                          <FilingRow
                            key={filing.id}
                            filing={filing}
                            unit={unit}
                            expandedNote={expandedNotes.has(filing.id)}
                            onToggleNote={() => toggleNote(filing.id)}
                          />
                        ))}
                      </ul>
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
        )}

        {remainingCount > 0 && (
          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-[#E2E7F0] pt-4 text-xs text-[#64748B]">
            <span>
              Showing {displayedYears.length} of {filteredYears.length} financial years
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setVisibleLimit((prev) => prev + 8)}
                className="min-h-[38px] rounded-md border border-[#CBD3E1] bg-white px-4 font-semibold text-[#0F172A] transition-colors hover:bg-[#EFF2F8]"
              >
                Show {Math.min(8, remainingCount)} more years
              </button>
              <button
                type="button"
                onClick={() => setVisibleLimit(filteredYears.length)}
                className="min-h-[38px] px-3 font-semibold text-[#2563EB] underline underline-offset-2 hover:text-[#102048]"
              >
                Show all {filteredYears.length}
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
