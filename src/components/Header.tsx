import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Download, Menu, X } from 'lucide-react';

interface HeaderProps {
  onDownloadCleaned: () => void;
  onDownloadRaw: () => void;
  onDownloadAudit: () => void;
  hasData: boolean;
}

const NAV_LINKS = [
  { href: '#summary', label: 'Summary' },
  { href: '#financials', label: 'Financials' },
  { href: '#compliance', label: 'Matrix' },
  { href: '#timeline', label: 'Timeline' },
  { href: '#issues', label: 'Data issues' },
];

export function Header({
  onDownloadCleaned,
  onDownloadRaw,
  onDownloadAudit,
  hasData,
}: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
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
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#102048]/95 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-[1180px] items-center justify-between gap-4 px-4 sm:h-16 sm:gap-8 sm:px-6">
        {/* Zone 1: Single-line Brand Wordmark */}
        <a
          href="#summary"
          className="font-editorial text-[22px] font-semibold tracking-tight text-white whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F59E0B]"
        >
          FileSure
        </a>

        {/* Zone 2: Clean single-line navigation links */}
        <nav
          aria-label="Primary"
          className="hidden items-center gap-7 text-sm font-medium text-blue-100/85 md:flex"
        >
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="whitespace-nowrap shrink-0 border-b-2 border-transparent py-1 transition-colors duration-150 hover:border-[#F59E0B] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F59E0B]"
            >
              {link.label}
            </a>
          ))}
        </nav>

        {/* Zone 3: Single primary action button */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="relative" ref={dropdownRef}>
            <button
              type="button"
              disabled={!hasData}
              onClick={() => setDownloadOpen((prev) => !prev)}
              aria-expanded={downloadOpen}
              aria-haspopup="menu"
              className="inline-flex min-h-[40px] items-center gap-2 rounded-md bg-[#2563EB] px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition-colors duration-150 hover:bg-[#1D4ED8] disabled:cursor-not-allowed disabled:opacity-45 sm:px-4 sm:text-[13px] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F59E0B]"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Download JSON</span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform duration-150 ${downloadOpen ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
            </button>

            {downloadOpen && (
              <div
                role="menu"
                className="absolute right-0 mt-2 w-64 rounded-md border border-[#CBD3E1] bg-white py-1.5 shadow-lg"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setDownloadOpen(false);
                    onDownloadCleaned();
                  }}
                  className="flex w-full flex-col items-start px-4 py-2.5 text-left transition-colors hover:bg-[#EFF6FF] focus-visible:bg-[#EFF6FF] focus-visible:outline-none"
                >
                  <span className="text-[13px] font-semibold text-[#0F172A]">Reconciled filings</span>
                  <span className="text-xs text-[#64748B]">Normalized dates, ₹ Lakhs, deduped</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setDownloadOpen(false);
                    onDownloadRaw();
                  }}
                  className="flex w-full flex-col items-start px-4 py-2.5 text-left transition-colors hover:bg-[#EFF6FF] focus-visible:bg-[#EFF6FF] focus-visible:outline-none"
                >
                  <span className="text-[13px] font-semibold text-[#0F172A]">Raw source JSON</span>
                  <span className="text-xs text-[#64748B]">Original unmodified input payload</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setDownloadOpen(false);
                    onDownloadAudit();
                  }}
                  className="flex w-full flex-col items-start border-t border-[#E2E7F0] px-4 py-2.5 text-left transition-colors hover:bg-[#ECFDF5] focus-visible:bg-[#ECFDF5] focus-visible:outline-none"
                >
                  <span className="text-[13px] font-semibold text-[#0F172A]">Data audit report</span>
                  <span className="text-xs text-[#64748B]">All detected issues and resolutions</span>
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={menuOpen}
            className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-white/20 text-white transition-colors hover:bg-white/10 md:hidden"
          >
            {menuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile navigation drawer */}
      {menuOpen && (
        <nav
          aria-label="Mobile"
          className="border-t border-white/10 bg-[#102048] px-4 py-2 md:hidden"
        >
          <div className="flex flex-col divide-y divide-white/10">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setMenuOpen(false)}
                className="flex min-h-[44px] items-center text-sm font-medium text-blue-50 hover:text-[#F59E0B]"
              >
                {link.label}
              </a>
            ))}
          </div>
        </nav>
      )}
    </header>
  );
}
