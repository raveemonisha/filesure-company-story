import { useMemo, useState } from 'react';
import {
  buildLongDataset,
  EMPTY_DATASET,
  MALFORMED_JSON_STRING,
  SAMPLE_COMPANY_DATASET,
  WRONG_SCHEMA_JSON_STRING,
} from './data/sampleCompany';
import { reconcileJsonString } from './lib/reconcile';
import { downloadJson } from './lib/download';
import { CurrencyUnit, DataMode } from './types/filing';
import { Sidebar, WorkspaceTab } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { OverviewDashboard } from './components/OverviewDashboard';
import { FinancialsSection } from './components/FinancialsSection';
import { ComplianceMatrix } from './components/ComplianceMatrix';
import { TimelineSection } from './components/TimelineSection';
import { DataQualitySection } from './components/DataQualitySection';
import { DataInputSection, PresetKey } from './components/DataInputSection';
import { EmptyStateView, ErrorStateView } from './components/StateViews';

const SAMPLE_JSON = JSON.stringify(SAMPLE_COMPANY_DATASET, null, 2);

function getPresetJson(preset: PresetKey): string {
  switch (preset) {
    case 'sample':
      return SAMPLE_JSON;
    case 'empty':
      return JSON.stringify(EMPTY_DATASET, null, 2);
    case 'malformed':
      return MALFORMED_JSON_STRING;
    case 'wrong_schema':
      return WRONG_SCHEMA_JSON_STRING;
    case 'long':
      return JSON.stringify(buildLongDataset(), null, 2);
    default:
      return SAMPLE_JSON;
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [preset, setPreset] = useState<PresetKey>('sample');
  const [rawText, setRawText] = useState<string>(SAMPLE_JSON);
  const [unit, setUnit] = useState<CurrencyUnit>('lakhs');
  const [dataMode, setDataMode] = useState<DataMode>('reconciled');
  const [focusedFy, setFocusedFy] = useState<string>('ALL');
  const [expandedYears, setExpandedYears] = useState<Set<string>>(() => new Set(['FY 2024-25']));
  const [notice, setNotice] = useState<string | null>(null);

  const result = useMemo(() => reconcileJsonString(rawText), [rawText]);
  const hasData = result.valid && !result.isEmpty;

  const showNotice = (message: string) => {
    setNotice(message);
    window.setTimeout(() => {
      setNotice((curr) => (curr === message ? null : curr));
    }, 3000);
  };

  const navigateTab = (tab: WorkspaceTab) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectPreset = (next: PresetKey) => {
    const nextJson = getPresetJson(next);
    setPreset(next);
    setRawText(nextJson);
    setDataMode('reconciled');
    setFocusedFy('ALL');
    const parsed = reconcileJsonString(nextJson);
    const latest = parsed.years[parsed.years.length - 1]?.financialYear;
    setExpandedYears(latest ? new Set([latest]) : new Set());
    setActiveTab('overview');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleApplyCustomJson = (text: string) => {
    setPreset('custom');
    setRawText(text);
    setDataMode('reconciled');
    setFocusedFy('ALL');
    const parsed = reconcileJsonString(text);
    const latest = parsed.years[parsed.years.length - 1]?.financialYear;
    setExpandedYears(latest ? new Set([latest]) : new Set());
    setActiveTab('overview');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToggleYear = (fy: string) => {
    setExpandedYears((prev) => {
      const next = new Set(prev);
      if (next.has(fy)) next.delete(fy);
      else next.add(fy);
      return next;
    });
  };

  const handleOpenYearTimeline = (fy: string) => {
    setFocusedFy(fy);
    setExpandedYears((prev) => new Set(prev).add(fy));
    setActiveTab('timeline');
    window.setTimeout(() => {
      const el = document.getElementById(`fy-${fy.replace(/\s+/g, '-')}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }, 80);
  };

  const safeSlug =
    result.company.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'company';

  const handleDownloadCleaned = () => {
    downloadJson(
      {
        exportedAt: new Date().toISOString(),
        currencyScale: 'INR_LAKHS',
        company: result.company,
        directors: result.directors,
        summaryStats: result.summaryStats,
        yearlyFinancials: result.years.map((y) => ({
          financialYear: y.financialYear,
          revenueLakhs: y.revenueLakhs,
          profitLakhs: y.profitLakhs,
          marginPct: y.marginPct,
          netWorthLakhs: y.netWorthLakhs,
          borrowingsLakhs: y.borrowingsLakhs,
          yoyRevenuePct: y.yoyRevenuePct,
          missingForms: y.missingForms,
        })),
        filings: result.allFilings,
        dataIssues: result.issues,
      },
      `${safeSlug}-reconciled-filings.json`
    );
    showNotice('Downloaded reconciled filings JSON.');
  };

  const handleDownloadRaw = () => {
    try {
      downloadJson(JSON.parse(rawText), `${safeSlug}-raw-source.json`);
    } catch {
      const blob = new Blob([rawText], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${safeSlug}-raw-source.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
    showNotice('Downloaded raw source JSON.');
  };

  const handleDownloadAudit = () => {
    downloadJson(
      {
        exportedAt: new Date().toISOString(),
        company: result.company.name,
        cin: result.company.cin,
        rawRecordCount: result.summaryStats.rawRecordCount,
        activeFilingCount: result.summaryStats.activeFilingCount,
        issuesFixed: result.summaryStats.issuesFixed,
        issuesToVerify: result.summaryStats.issuesReview,
        issues: result.issues,
      },
      `${safeSlug}-data-audit.json`
    );
    showNotice('Downloaded data audit report JSON.');
  };

  const renderMainContent = () => {
    // Allow Load / Test JSON tab to always be reachable directly
    if (activeTab === 'input') {
      return (
        <div className="rounded-xl border border-[#E3E9F0] bg-white">
          <DataInputSection
            activePreset={preset}
            rawText={rawText}
            onSelectPreset={handleSelectPreset}
            onApplyJson={handleApplyCustomJson}
          />
        </div>
      );
    }

    if (!result.valid && result.parseError) {
      return (
        <div className="space-y-5">
          <div className="overflow-hidden rounded-xl border border-[#E3E9F0] bg-white">
            <ErrorStateView
              title={result.parseError.title}
              message={result.parseError.message}
              detail={result.parseError.detail}
              suggestion={result.parseError.suggestion}
              onRestoreSample={() => handleSelectPreset('sample')}
              onJumpToEditor={() => navigateTab('input')}
            />
          </div>
        </div>
      );
    }

    if (result.isEmpty) {
      return (
        <div className="overflow-hidden rounded-xl border border-[#E3E9F0] bg-white">
          <EmptyStateView
            companyName={result.company.name}
            onRestoreSample={() => handleSelectPreset('sample')}
            onJumpToEditor={() => navigateTab('input')}
          />
        </div>
      );
    }

    switch (activeTab) {
      case 'overview':
        return (
          <OverviewDashboard
            result={result}
            unit={unit}
            focusedFy={focusedFy}
            onSelectYear={(fy) => setFocusedFy(fy)}
            onOpenYearTimeline={handleOpenYearTimeline}
            onNavigateTab={navigateTab}
          />
        );
      case 'financials':
        return (
          <div className="overflow-hidden rounded-xl border border-[#E3E9F0] bg-white">
            <FinancialsSection
              years={result.years}
              unit={unit}
              mode={dataMode}
              onModeChange={setDataMode}
              selectedFy={focusedFy === 'ALL' ? null : focusedFy}
              onSelectFy={(fy) => setFocusedFy(fy)}
              onJumpToYear={handleOpenYearTimeline}
            />
          </div>
        );
      case 'compliance':
        return (
          <div className="overflow-hidden rounded-xl border border-[#E3E9F0] bg-white">
            <ComplianceMatrix years={result.years} onSelectCell={handleOpenYearTimeline} />
          </div>
        );
      case 'timeline':
        return (
          <div className="overflow-hidden rounded-xl border border-[#E3E9F0] bg-white">
            <TimelineSection
              years={result.years}
              unit={unit}
              expandedYears={expandedYears}
              onToggleYear={handleToggleYear}
              onExpandAll={(fys) => setExpandedYears(new Set(fys))}
              onCollapseAll={() => setExpandedYears(new Set())}
            />
          </div>
        );
      case 'audit':
        return (
          <div className="overflow-hidden rounded-xl border border-[#E3E9F0] bg-white">
            <DataQualitySection
              issues={result.issues}
              rawRecordCount={result.summaryStats.rawRecordCount}
              activeFilingCount={result.summaryStats.activeFilingCount}
              duplicateCount={result.summaryStats.duplicateCount}
              supersededCount={result.summaryStats.supersededCount}
            />
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-[#F3F6FA] text-[#0F1C2E]">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={navigateTab}
        companyName={result.company.name}
        cin={result.company.cin}
        issueCount={result.summaryStats.totalIssues}
        reviewCount={result.summaryStats.issuesReview}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex min-h-screen flex-col lg:pl-[236px]">
        <TopBar
          activeTab={activeTab}
          companyName={result.company.name}
          companyStatus={result.company.status}
          roc={result.company.roc}
          availableYears={result.years.map((y) => y.financialYear)}
          selectedFy={focusedFy}
          onSelectFy={(fy) => setFocusedFy(fy)}
          unit={unit}
          onUnitChange={setUnit}
          hasData={hasData}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onDownloadCleaned={handleDownloadCleaned}
          onDownloadRaw={handleDownloadRaw}
          onDownloadAudit={handleDownloadAudit}
        />

        <main className="mx-auto w-full max-w-[1360px] flex-1 px-4 py-5 sm:px-6 sm:py-6">
          {renderMainContent()}
        </main>

        <footer className="border-t border-[#E3E9F0] bg-white px-4 py-4 text-xs text-[#6B7C93] sm:px-6">
          <div className="mx-auto flex max-w-[1360px] flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p>
              Sample filings shown here belong to an illustrative made-up Indian company, not a live
              MCA entity.
            </p>
            <div className="flex flex-wrap items-center gap-4 font-medium text-[#425469]">
              <button
                type="button"
                onClick={() => navigateTab('audit')}
                className="hover:text-[#0D8A8C]"
              >
                Data audit
              </button>
              <button
                type="button"
                onClick={() => navigateTab('input')}
                className="hover:text-[#0D8A8C]"
              >
                Test edge cases
              </button>
            </div>
          </div>
        </footer>
      </div>

      {notice && (
        <div
          role="status"
          aria-live="polite"
          className="fixed right-4 bottom-4 z-50 rounded-lg border border-white/15 bg-[#061E34] px-4 py-2.5 text-xs font-semibold text-white shadow-lg"
        >
          {notice}
        </div>
      )}
    </div>
  );
}
