import { AlertCircle, FileJson } from 'lucide-react';

interface ErrorViewProps {
  title: string;
  message: string;
  detail?: string;
  suggestion: string;
  onRestoreSample: () => void;
  onJumpToEditor: () => void;
}

export function ErrorStateView({
  title,
  message,
  detail,
  suggestion,
  onRestoreSample,
  onJumpToEditor,
}: ErrorViewProps) {
  return (
    <section className="border-b border-[#E2E7F0] bg-white py-14 sm:py-20">
      <div className="mx-auto max-w-[780px] px-4 sm:px-6">
        <div className="rounded-lg border border-[#FECACA] border-t-4 border-t-[#DC2626] bg-[#FEF2F2] p-6 sm:p-8">
          <div className="flex items-start gap-3.5">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#DC2626]" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-[#DC2626]">Could not build company story</p>
              <h1 className="mt-1 font-editorial text-2xl font-medium text-[#0F172A] sm:text-[30px]">
                {title}
              </h1>
              <p className="mt-2.5 text-[15px] leading-relaxed text-[#3E4C63]">{message}</p>

              {detail && (
                <pre className="mt-4 overflow-x-auto rounded-md border border-[#FECACA] bg-white px-3.5 py-2.5 font-mono text-xs text-[#991B1B]">
                  {detail}
                </pre>
              )}

              <p className="mt-4 text-sm text-[#3E4C63]">
                <strong className="font-semibold text-[#0F172A]">Next step: </strong>
                {suggestion}
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={onRestoreSample}
                  className="min-h-[42px] rounded-md bg-[#2563EB] px-5 text-xs font-semibold text-white transition-colors hover:bg-[#1D4ED8]"
                >
                  Load sample company
                </button>
                <button
                  type="button"
                  onClick={onJumpToEditor}
                  className="min-h-[42px] rounded-md border border-[#CBD3E1] bg-white px-5 text-xs font-semibold text-[#0F172A] transition-colors hover:bg-[#EFF2F8]"
                >
                  Inspect JSON input
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

interface EmptyViewProps {
  companyName: string;
  onRestoreSample: () => void;
  onJumpToEditor: () => void;
}

export function EmptyStateView({
  companyName,
  onRestoreSample,
  onJumpToEditor,
}: EmptyViewProps) {
  return (
    <section className="border-b border-[#E2E7F0] bg-white py-14 sm:py-20">
      <div className="mx-auto max-w-[780px] px-4 sm:px-6">
        <div className="rounded-lg border border-[#E2E7F0] border-t-4 border-t-[#D97706] bg-[#FFFBEB] p-6 sm:p-8">
          <div className="flex items-start gap-3.5">
            <FileJson className="mt-0.5 h-5 w-5 shrink-0 text-[#B45309]" aria-hidden="true" />
            <div>
              <p className="text-xs font-semibold text-[#B45309]">Empty dataset · 0 filings</p>
              <h1 className="mt-1 font-editorial text-2xl font-medium text-[#0F172A] sm:text-[30px]">
                No filings recorded for {companyName}
              </h1>
              <p className="mt-2.5 max-w-xl text-[15px] leading-relaxed text-[#3E4C63]">
                The JSON loaded cleanly, but the <span className="font-mono text-sm">filings</span>{' '}
                list is empty. There is no revenue history, compliance matrix, or data audit to display yet.
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={onRestoreSample}
                  className="min-h-[42px] rounded-md bg-[#2563EB] px-5 text-xs font-semibold text-white transition-colors hover:bg-[#1D4ED8]"
                >
                  Load sample company
                </button>
                <button
                  type="button"
                  onClick={onJumpToEditor}
                  className="min-h-[42px] rounded-md border border-[#CBD3E1] bg-white px-5 text-xs font-semibold text-[#0F172A] transition-colors hover:bg-[#EFF2F8]"
                >
                  Upload or paste JSON
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
