import {
  AlertTriangle,
  BarChart3,
  Clock,
  FileJson2,
  Grid3X3,
  LayoutDashboard,
  X,
} from 'lucide-react';

export type WorkspaceTab =
  | 'overview'
  | 'financials'
  | 'compliance'
  | 'timeline'
  | 'audit'
  | 'input';

interface SidebarProps {
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  companyName: string;
  cin: string;
  issueCount: number;
  reviewCount: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{
  id: WorkspaceTab;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'financials', label: 'Financials', icon: BarChart3 },
  { id: 'compliance', label: 'Compliance', icon: Grid3X3 },
  { id: 'timeline', label: 'Story timeline', icon: Clock },
  { id: 'audit', label: 'Data audit', icon: AlertTriangle },
  { id: 'input', label: 'Load / Test JSON', icon: FileJson2 },
];

export function Sidebar({
  activeTab,
  onSelectTab,
  companyName,
  cin,
  issueCount,
  reviewCount,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const renderNav = (onAfterSelect?: () => void) => (
    <div className="flex h-full flex-col bg-[#061E34] text-white">
      {/* Brand mark */}
      <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
        <button
          type="button"
          onClick={() => {
            onSelectTab('overview');
            onAfterSelect?.();
          }}
          className="flex items-center gap-2.5 text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#14B8A6]"
        >
          <svg
            width="28"
            height="28"
            viewBox="0 0 28 28"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <circle cx="14" cy="14" r="11" stroke="#0EA5A8" strokeWidth="4.2" strokeDasharray="48 22" strokeLinecap="round" />
            <circle cx="14" cy="14" r="4" fill="#F59E0B" />
          </svg>
          <span className="font-editorial text-[21px] font-semibold tracking-tight text-white">
            FileSure
          </span>
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation"
          className="inline-flex h-9 w-9 items-center justify-center rounded-md text-slate-300 hover:bg-white/10 hover:text-white lg:hidden"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Navigation */}
      <nav aria-label="Workspace views" className="flex-1 space-y-1 px-3 py-4">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectTab(item.id);
                onAfterSelect?.();
              }}
              className={`flex min-h-[42px] w-full items-center justify-between gap-3 rounded-lg px-3.5 text-[13.5px] font-medium transition-colors ${
                isActive
                  ? 'bg-[#0D8A8C] text-white shadow-xs'
                  : 'text-[#B4C6D8] hover:bg-white/[0.07] hover:text-white'
              }`}
            >
              <span className="flex items-center gap-3 whitespace-nowrap">
                <Icon className="h-[17px] w-[17px] shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </span>
              {item.id === 'audit' && issueCount > 0 && (
                <span
                  className={`font-mono text-[11px] font-semibold tabular-nums ${
                    isActive
                      ? 'text-white/95'
                      : reviewCount > 0
                      ? 'text-[#FBBF24]'
                      : 'text-[#5EEAD4]'
                  }`}
                >
                  {issueCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Active company context card */}
      <div className="border-t border-white/10 p-4">
        <div className="rounded-lg bg-white/[0.06] p-3.5">
          <p className="text-[11px] font-medium text-[#8FA8C2]">Active entity</p>
          <p className="mt-1 line-clamp-2 text-[12.5px] font-semibold leading-snug text-white">
            {companyName}
          </p>
          <p className="mt-1 font-mono text-[10.5px] text-[#5EEAD4] tabular-nums truncate">
            {cin}
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent left sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[236px] shrink-0 lg:block">
        {renderNav()}
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation menu">
          <div
            className="fixed inset-0 bg-[#061E34]/60 backdrop-blur-[2px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 w-[264px] max-w-[82vw] shadow-xl">
            {renderNav(onCloseMobile)}
          </div>
        </div>
      )}
    </>
  );
}
