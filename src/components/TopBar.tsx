import { useEffect, useRef, useState } from 'react';
import { Calendar, ChevronDown, Download, Menu } from 'lucide-react';
import { CurrencyUnit } from '../types/filing';
import { WorkspaceTab } from './Sidebar';

interface TopBarProps {
  activeTab: WorkspaceTab;
  companyName: string;
  companyStatus: string;
  roc: string;
  availableYears: string[];
  selectedFy: string;
  onSelectFy: (fy: string) => void;
  unit: CurrencyUnit;
  onUnitChange: (unit: CurrencyUnit) => void;
  hasData: boolean;
  onOpenMobileMenu: () => void;
  onDownloadCleaned: () => void;
  onDownloadRaw: () => void;
  onDownloadAudit: () => void;
}

const TAB_TITLES: Record<WorkspaceTab, string> = {
  overview: 'Company Story Dashboard',
  financials: 'Financial Analytics',
  compliance: 'Compliance Matrix',
  timeline: 'Year-by-Year Timeline',
  audit: 'Data Quality Audit',
  input: 'Inspect & Load JSON',
};

export function TopBar({
  activeTab,
  companyName,
  companyStatus,
  roc,
  availableYears,
  selectedFy,
  onSelectFy,
  unit,
  onUnitChange,
  hasData,
  onOpenMobileMenu,
  onDownloadCleaned,
  onDownloadRaw,
  onDownloadAudit,
}: TopBarProps) {
  const [downloadOpen, setDownloadOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDownloadOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  return (
    <header className="sticky top-0 z-20 border-b border-[#E3E9F0] bg-white/95 backdrop-blur-sm">
      <div className="flex min-h-[60px] flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6 lg:min-h-[68px]">
        {/* Left: Mobile toggle + page title */}
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#E3E9F0] bg-[#F8FAFC] text-[#0F1C2E] hover:bg-[#EFF3F8] lg:hidden"
          >
            <Menu className="h-4 w-4" />
          </button>

          <div className="min-w-0">
            <h1 className="truncate font-display text-[17px] font-bold tracking-tight text-[#0F1C2E] sm:text-[20px]">
              {TAB_TITLES[activeTab]}
            </h1>
            <p className="truncate text-xs text-[#6B7C93]">
              <span className="font-medium text-[#0F1C2E]">{companyName}</span>
              {hasData && (
                <>
                  <span aria-hidden="true"> · </span>
                  <span className="text-[#059669]">{companyStatus}</span>
                  <span aria-hidden="true"> · </span>
                  <span>{roc}</span>
                </>
              )}
            </p>
          </div>
        </div>

        {/* Right: FY selector + Unit switch + Download JSON */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {hasData && availableYears.length > 0 && (
            <label className="relative hidden items-center sm:inline-flex">
              <Calendar
                className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[#425469]"
                aria-hidden="true"
              />
              <select
                value={selectedFy}
                onChange={(e) => onSelectFy(e.target.value)}
                aria-label="Focus financial year"
                className="min-h-[38px] appearance-none rounded-lg border border-[#CBD5E1] bg-white py-1.5 pr-7 pl-8 text-xs font-semibold text-[#0F1C2E] transition-colors hover:border-[#0D8A8C] focus:border-[#0D8A8C] focus:outline-none"
              >
                <option value="ALL">All years ({availableYears.length})</option>
                {[...availableYears].reverse().map((fy) => (
                  <option key={fy} value={fy}>
                    {fy}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-2 h-3.5 w-3.5 text-[#6B7C93]"
                aria-hidden="true"
              />
            </label>
          )}

          {hasData && (
            <div
              role="group"
              aria-label="Currency scale"
              className="hidden rounded-lg border border-[#CBD5E1] bg-[#F3F6FA] p-0.5 md:inline-flex"
            >
              <button
                type="button"
                onClick={() => onUnitChange('lakhs')}
                className={`min-h-[32px] rounded-[6px] px-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  unit === 'lakhs'
                    ? 'bg-white text-[#0F1C2E] shadow-xs'
                    : 'text-[#425469] hover:text-[#0F1C2E]'
                }`}
              >
                ₹ Lakhs
              </button>
              <button
                type="button"
                onClick={() => onUnitChange('crores')}
                className={`min-h-[32px] rounded-[6px] px-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  unit === 'crores'
                    ? 'bg-white text-[#0F1C2E] shadow-xs'
                    : 'text-[#425469] hover:text-[#0F1C2E]'
                }`}
              >
                ₹ Crores
              </button>
            </div>
          )}

          <div className="relative" ref={dropdownRef}>
            <button
              type="button"
              disabled={!hasData}
              onClick={() => setDownloadOpen((prev) => !prev)}
              aria-expanded={downloadOpen}
              aria-haspopup="menu"
              className="inline-flex min-h-[38px] items-center gap-2 rounded-lg bg-[#0D8A8C] px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#0A7072] disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Download JSON</span>
              <span className="sm:hidden">JSON</span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform ${downloadOpen ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
            </button>

            {downloadOpen && (
              <div
                role="menu"
                className="absolute right-0 mt-2 w-64 rounded-lg border border-[#CBD5E1] bg-white py-1.5 shadow-lg"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setDownloadOpen(false);
                    onDownloadCleaned();
                  }}
                  className="flex w-full flex-col items-start px-4 py-2.5 text-left hover:bg-[#F0FDFA]"
                >
                  <span className="text-[13px] font-semibold text-[#0F1C2E]">Reconciled filings</span>
                  <span className="text-xs text-[#6B7C93]">Normalized dates, ₹ Lakhs, deduped</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setDownloadOpen(false);
                    onDownloadRaw();
                  }}
                  className="flex w-full flex-col items-start px-4 py-2.5 text-left hover:bg-[#EFF6FF]"
                >
                  <span className="text-[13px] font-semibold text-[#0F1C2E]">Raw source JSON</span>
                  <span className="text-xs text-[#6B7C93]">Original unmodified input payload</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setDownloadOpen(false);
                    onDownloadAudit();
                  }}
                  className="flex w-full flex-col items-start border-t border-[#E3E9F0] px-4 py-2.5 text-left hover:bg-[#FFFBEB]"
                >
                  <span className="text-[13px] font-semibold text-[#0F1C2E]">Data audit report</span>
                  <span className="text-xs text-[#6B7C93]">All detected issues &amp; resolutions</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
