import { AlertTriangle, Check, History, Minus } from 'lucide-react';
import { YearlyFinancialPoint } from '../types/filing';

interface ComplianceMatrixProps {
  years: YearlyFinancialPoint[];
  onSelectCell: (fy: string) => void;
}

const TRACKED_FORMS = [
  { key: 'AOC-4', label: 'AOC-4', subtitle: 'Financials' },
  { key: 'MGT-7', label: 'MGT-7', subtitle: 'Annual return' },
  { key: 'DIR-12', label: 'DIR-12', subtitle: 'Directors' },
  { key: 'CHG', label: 'CHG-1 / 4', subtitle: 'Loans & charges' },
  { key: 'CAPITAL', label: 'PAS-3 / SH-7', subtitle: 'Share capital' },
  { key: 'ADT-1', label: 'ADT-1', subtitle: 'Auditor' },
];

type CellState = 'filed' | 'revised' | 'missing' | 'anomaly' | 'na';

function getCellState(
  year: YearlyFinancialPoint,
  formKey: string
): { state: CellState; count: number; title: string } {
  const matchForm = (form: string) => {
    if (formKey === 'CHG') return form.startsWith('CHG-');
    if (formKey === 'CAPITAL') return form === 'PAS-3' || form === 'SH-7' || form === 'INC-20A';
    return form.startsWith(formKey);
  };

  if (year.missingForms.some((m) => m.startsWith(formKey))) {
    return {
      state: 'missing',
      count: 0,
      title: `${formKey} missing in ${year.financialYear} — verify filing status`,
    };
  }

  const matched = year.filings.filter((f) => !f.isDuplicate && matchForm(f.form));
  if (matched.length === 0) {
    return {
      state: 'na',
      count: 0,
      title: `No ${formKey} filing in ${year.financialYear}`,
    };
  }

  if (matched.some((f) => f.hasDateAnomaly)) {
    return {
      state: 'anomaly',
      count: matched.length,
      title: `${formKey} in ${year.financialYear} has an impossible filing date`,
    };
  }

  if (matched.some((f) => f.isRevised || f.isSuperseded)) {
    return {
      state: 'revised',
      count: matched.filter((f) => !f.isSuperseded).length,
      title: `${formKey} in ${year.financialYear} was revised/restated`,
    };
  }

  const activeCount = matched.filter((f) => !f.isSuperseded).length;
  return {
    state: 'filed',
    count: activeCount,
    title: `${activeCount} ${formKey} ${activeCount === 1 ? 'filing' : 'filings'} in ${year.financialYear}`,
  };
}

export function ComplianceMatrix({ years, onSelectCell }: ComplianceMatrixProps) {
  if (years.length === 0) return null;

  return (
    <section
      id="compliance"
      className="scroll-mt-20 border-b border-[#E2E7F0] bg-[#F7F8FC] py-12 sm:py-16"
    >
      <div className="mx-auto max-w-[1180px] px-4 sm:px-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-editorial text-2xl font-medium tracking-tight text-[#0F172A] sm:text-[30px]">
              Filing compliance matrix
            </h2>
            <p className="mt-1.5 max-w-2xl text-sm text-[#3E4C63]">
              Scan every financial year at once for statutory completeness, revisions, and date
              anomalies. Select any square to inspect that year&apos;s filings.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#3E4C63]">
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-flex h-4 w-4 items-center justify-center rounded-[3px] bg-[#059669] text-white">
                <Check className="h-2.5 w-2.5" aria-hidden="true" />
              </span>
              <span>Filed</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-flex h-4 w-4 items-center justify-center rounded-[3px] bg-[#2563EB] text-white">
                <History className="h-2.5 w-2.5" aria-hidden="true" />
              </span>
              <span>Revised</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-flex h-4 w-4 items-center justify-center rounded-[3px] bg-[#D97706] text-white">
                <AlertTriangle className="h-2.5 w-2.5" aria-hidden="true" />
              </span>
              <span>Missing</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-flex h-4 w-4 items-center justify-center rounded-[3px] bg-[#DC2626] text-[9px] font-bold text-white">
                !
              </span>
              <span>Date error</span>
            </span>
          </div>
        </div>

        <div className="mt-6 overflow-x-auto rounded-lg border border-[#E2E7F0] bg-white p-4 sm:p-5">
          <table className="w-full min-w-[640px] border-collapse">
            <thead>
              <tr>
                <th className="w-40 pb-3 pr-4 text-left text-xs font-semibold text-[#64748B]">
                  Form family
                </th>
                {years.map((y) => (
                  <th
                    key={y.financialYear}
                    className="px-1.5 pb-3 text-center font-mono text-[11px] font-medium text-[#3E4C63] tabular-nums whitespace-nowrap"
                  >
                    {y.yearShort}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFF2F8]">
              {TRACKED_FORMS.map((row) => (
                <tr key={row.key}>
                  <td className="py-2.5 pr-4">
                    <span className="block font-mono text-xs font-semibold text-[#0F172A]">
                      {row.label}
                    </span>
                    <span className="block text-[11px] text-[#64748B]">{row.subtitle}</span>
                  </td>
                  {years.map((y) => {
                    const cell = getCellState(y, row.key);
                    const cellClasses: Record<CellState, string> = {
                      filed:
                        'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0] hover:bg-[#D1FAE5]',
                      revised:
                        'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE] hover:bg-[#DBEAFE]',
                      missing:
                        'bg-[#FEF3C7] text-[#92400E] border-[#FCD34D] hover:bg-[#FDE68A]',
                      anomaly:
                        'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA] hover:bg-[#FEE2E2]',
                      na: 'bg-[#F8FAFC] text-[#94A3B8] border-[#E2E7F0] hover:bg-[#EFF2F8]',
                    };
                    return (
                      <td key={y.financialYear} className="px-1 py-2 text-center">
                        <button
                          type="button"
                          onClick={() => onSelectCell(y.financialYear)}
                          title={cell.title}
                          aria-label={cell.title}
                          className={`mx-auto inline-flex h-9 w-full min-w-[42px] max-w-[84px] items-center justify-center gap-1 rounded-[5px] border text-[11px] font-semibold transition-colors ${cellClasses[cell.state]}`}
                        >
                          {cell.state === 'filed' && (
                            <>
                              <Check className="h-3.5 w-3.5" aria-hidden="true" />
                              {cell.count > 1 && <span className="font-mono">{cell.count}</span>}
                            </>
                          )}
                          {cell.state === 'revised' && (
                            <>
                              <History className="h-3 w-3" aria-hidden="true" />
                              <span>Rev</span>
                            </>
                          )}
                          {cell.state === 'missing' && <span>Gap</span>}
                          {cell.state === 'anomaly' && <span>Date!</span>}
                          {cell.state === 'na' && <Minus className="h-3 w-3" aria-hidden="true" />}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
