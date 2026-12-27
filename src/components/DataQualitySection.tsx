import { useState } from 'react';
import { DataIssue } from '../types/filing';

interface DataQualitySectionProps {
  issues: DataIssue[];
  rawRecordCount: number;
  activeFilingCount: number;
  duplicateCount: number;
  supersededCount: number;
}

type IssueFilter = 'all' | 'review' | 'fixed';

export function DataQualitySection({
  issues,
  rawRecordCount,
  activeFilingCount,
  duplicateCount,
  supersededCount,
}: DataQualitySectionProps) {
  const [filter, setFilter] = useState<IssueFilter>('all');

  const reviewCount = issues.filter((i) => i.severity === 'review' || i.severity === 'error').length;
  const fixedCount = issues.filter((i) => i.severity === 'fixed').length;

  const filtered = issues.filter((i) => {
    if (filter === 'all') return true;
    if (filter === 'review') return i.severity === 'review' || i.severity === 'error';
    return i.severity === 'fixed';
  });

  const denom = Math.max(1, rawRecordCount);
  const cleanPct = (activeFilingCount / denom) * 100;
  const dupPct = (duplicateCount / denom) * 100;
  const supPct = (supersededCount / denom) * 100;

  return (
    <section id="issues" className="scroll-mt-20 border-b border-[#E2E7F0] bg-white py-12 sm:py-16">
      <div className="mx-auto max-w-[1180px] px-4 sm:px-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-editorial text-2xl font-medium tracking-tight text-[#0F172A] sm:text-[32px]">
              Problems found in the data
            </h2>
            <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-[#3E4C63]">
              Every raw export contained inconsistencies. Rather than hiding them or silently guessing,
              this audit shows exactly how {rawRecordCount} raw records became {activeFilingCount}{' '}
              authoritative filings.
            </p>
          </div>

          <div
            role="group"
            aria-label="Filter data issues"
            className="inline-flex rounded-md border border-[#CBD3E1] bg-[#F7F8FC] p-0.5 self-start sm:self-auto"
          >
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`min-h-[36px] rounded-[4px] px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                filter === 'all'
                  ? 'bg-[#102048] text-white'
                  : 'text-[#3E4C63] hover:text-[#0F172A]'
              }`}
            >
              All ({issues.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter('review')}
              className={`min-h-[36px] rounded-[4px] px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                filter === 'review'
                  ? 'bg-[#D97706] text-white'
                  : 'text-[#3E4C63] hover:text-[#0F172A]'
              }`}
            >
              Verify ({reviewCount})
            </button>
            <button
              type="button"
              onClick={() => setFilter('fixed')}
              className={`min-h-[36px] rounded-[4px] px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                filter === 'fixed'
                  ? 'bg-[#059669] text-white'
                  : 'text-[#3E4C63] hover:text-[#0F172A]'
              }`}
            >
              Fixed ({fixedCount})
            </button>
          </div>
        </div>

        {/* Visual Proportional Data Cleaning Bar */}
        {rawRecordCount > 0 && (
          <div className="mt-7 rounded-lg border border-[#E2E7F0] bg-[#F7F8FC] p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
              <span className="font-semibold text-[#0F172A]">
                Reconciliation breakdown ({rawRecordCount} raw records)
              </span>
              <span className="font-mono text-[#64748B] tabular-nums">
                {fixedCount} auto-fixed · {reviewCount} flagged for verification
              </span>
            </div>

            <div className="mt-3 flex h-3.5 w-full overflow-hidden rounded-full bg-[#E2E7F0]" aria-hidden="true">
              <div
                className="bg-[#059669] transition-all"
                style={{ width: `${cleanPct}%` }}
                title={`${activeFilingCount} authoritative records`}
              />
              {supersededCount > 0 && (
                <div
                  className="bg-[#2563EB]"
                  style={{ width: `${Math.max(supPct, 2)}%` }}
                  title={`${supersededCount} superseded return`}
                />
              )}
              {duplicateCount > 0 && (
                <div
                  className="bg-[#D97706]"
                  style={{ width: `${Math.max(dupPct, 2)}%` }}
                  title={`${duplicateCount} duplicate removed`}
                />
              )}
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[#3E4C63]">
              <span className="inline-flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-[2px] bg-[#059669]" aria-hidden="true" />
                <span>
                  <strong className="font-mono font-semibold text-[#0F172A] tabular-nums">
                    {activeFilingCount}
                  </strong>{' '}
                  authoritative filings kept
                </span>
              </span>
              {supersededCount > 0 && (
                <span className="inline-flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-[2px] bg-[#2563EB]" aria-hidden="true" />
                  <span>
                    <strong className="font-mono font-semibold text-[#0F172A] tabular-nums">
                      {supersededCount}
                    </strong>{' '}
                    superseded by revised return
                  </span>
                </span>
              )}
              {duplicateCount > 0 && (
                <span className="inline-flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-[2px] bg-[#D97706]" aria-hidden="true" />
                  <span>
                    <strong className="font-mono font-semibold text-[#0F172A] tabular-nums">
                      {duplicateCount}
                    </strong>{' '}
                    duplicate removed
                  </span>
                </span>
              )}
            </div>
          </div>
        )}

        {issues.length === 0 ? (
          <div className="mt-8 rounded-lg border border-[#A7F3D0] bg-[#ECFDF5] px-6 py-8">
            <p className="text-sm font-semibold text-[#065F46]">No data quality problems detected</p>
            <p className="mt-1 text-sm text-[#047857]">
              All filings passed date parsing, duplicate checks, currency unit alignment, and annual
              return completeness checks.
            </p>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 gap-4">
            {filtered.map((issue) => {
              const isReview = issue.severity === 'review' || issue.severity === 'error';
              return (
                <article
                  key={issue.id}
                  className={`grid grid-cols-1 gap-4 rounded-lg border border-t-[3px] bg-white p-5 lg:grid-cols-12 lg:gap-7 ${
                    isReview
                      ? 'border-[#E2E7F0] border-t-[#D97706]'
                      : 'border-[#E2E7F0] border-t-[#059669]'
                  }`}
                >
                  {/* Column 1: status + title */}
                  <div className="lg:col-span-4">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                      <span
                        className={`font-semibold ${
                          isReview ? 'text-[#B45309]' : 'text-[#059669]'
                        }`}
                      >
                        {isReview ? 'Needs verification' : 'Fixed automatically'}
                      </span>
                      <span aria-hidden="true" className="text-[#CBD3E1]">·</span>
                      <span className="font-mono text-[#64748B] tabular-nums">{issue.financialYear}</span>
                      {issue.form && (
                        <>
                          <span aria-hidden="true" className="text-[#CBD3E1]">·</span>
                          <span className="font-mono font-medium text-[#2563EB]">{issue.form}</span>
                        </>
                      )}
                    </div>
                    <h3 className="mt-1.5 font-sans text-[15px] font-semibold leading-snug text-[#0F172A]">
                      {issue.title}
                    </h3>
                    {issue.srn && (
                      <p className="mt-1 font-mono text-[11px] text-[#64748B] tabular-nums">
                        Ref: {issue.srn}
                      </p>
                    )}
                  </div>

                  {/* Column 2: explanation */}
                  <div className="lg:col-span-4">
                    <p className="text-[13.5px] leading-relaxed text-[#3E4C63]">
                      {issue.explanation}
                    </p>
                    <p className="mt-2 text-xs text-[#64748B]">
                      <span className="font-semibold text-[#0F172A]">Impact: </span>
                      {issue.impact}
                    </p>
                  </div>

                  {/* Column 3: Before → After tinted comparison */}
                  <dl
                    className={`flex flex-col justify-center gap-2 rounded-md p-3.5 text-xs lg:col-span-4 ${
                      isReview ? 'bg-[#FFFBEB]' : 'bg-[#ECFDF5]/65'
                    }`}
                  >
                    <div>
                      <dt className="text-[11px] font-medium text-[#64748B]">Raw input</dt>
                      <dd className="mt-0.5 break-words font-mono text-[#0F172A]">{issue.rawValue}</dd>
                    </div>
                    <div className="border-t border-black/5 pt-2">
                      <dt className="text-[11px] font-medium text-[#64748B]">How handled</dt>
                      <dd
                        className={`mt-0.5 break-words font-semibold ${
                          isReview ? 'text-[#B45309]' : 'text-[#047857]'
                        }`}
                      >
                        {issue.handledAs}
                      </dd>
                    </div>
                  </dl>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
