import { useRef, useState } from 'react';
import { Check, Copy, Upload } from 'lucide-react';
import { copyToClipboard } from '../lib/download';

export type PresetKey = 'sample' | 'empty' | 'malformed' | 'wrong_schema' | 'long' | 'custom';

interface DataInputSectionProps {
  activePreset: PresetKey;
  rawText: string;
  onSelectPreset: (preset: PresetKey) => void;
  onApplyJson: (text: string) => void;
}

const PRESETS: Array<{ key: PresetKey; label: string; hint: string; accent: string }> = [
  { key: 'sample', label: 'Sample company', hint: '7 years, 10 data issues', accent: 'border-t-[#2563EB]' },
  { key: 'long', label: 'Very long (15 yrs)', hint: '~160 filings stress test', accent: 'border-t-[#6D28D9]' },
  { key: 'empty', label: 'Empty dataset', hint: '0 filings', accent: 'border-t-[#059669]' },
  { key: 'malformed', label: 'Malformed JSON', hint: 'Syntax error test', accent: 'border-t-[#DC2626]' },
  { key: 'wrong_schema', label: 'Wrong format', hint: 'Missing filings array', accent: 'border-t-[#D97706]' },
];

export function DataInputSection({
  activePreset,
  rawText,
  onSelectPreset,
  onApplyJson,
}: DataInputSectionProps) {
  const [draft, setDraft] = useState(rawText);
  const [lastSyncedText, setLastSyncedText] = useState(rawText);
  const [copied, setCopied] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (rawText !== lastSyncedText) {
    setDraft(rawText);
    setLastSyncedText(rawText);
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    if (file.size > 5 * 1024 * 1024) {
      setUploadError('File is larger than 5 MB. Please upload a smaller JSON extract.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result ?? '');
      setDraft(content);
      onApplyJson(content);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };
    reader.onerror = () => {
      setUploadError('Could not read the selected file. Please try again.');
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleCopy = async () => {
    const ok = await copyToClipboard(draft);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <section id="load-data" className="scroll-mt-20 bg-[#F7F8FC] py-12 sm:py-16">
      <div className="mx-auto max-w-[1180px] px-4 sm:px-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-editorial text-2xl font-medium tracking-tight text-[#0F172A] sm:text-[32px]">
              Inspect input or test edge cases
            </h2>
            <p className="mt-1.5 max-w-2xl text-sm text-[#3E4C63]">
              Switch between built-in test payloads to verify empty, broken, wrong-format, or very
              long datasets—or upload your own JSON file. Everything runs locally in your browser.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-md border border-[#CBD3E1] bg-white px-4 text-xs font-semibold text-[#0F172A] transition-colors hover:bg-[#EFF6FF] hover:border-[#2563EB] whitespace-nowrap shrink-0"
            >
              <Upload className="h-3.5 w-3.5 text-[#2563EB]" aria-hidden="true" />
              <span>Upload .json</span>
            </button>
          </div>
        </div>

        {uploadError && (
          <p className="mt-3 text-xs font-semibold text-[#DC2626]" role="alert">
            {uploadError}
          </p>
        )}

        <div className="mt-6 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
          {PRESETS.map((preset) => {
            const active = activePreset === preset.key;
            return (
              <button
                key={preset.key}
                type="button"
                onClick={() => onSelectPreset(preset.key)}
                className={`flex min-h-[64px] flex-col items-start justify-center rounded-md border border-t-[3px] px-3.5 py-2.5 text-left transition-colors ${
                  active
                    ? 'border-[#102048] border-t-[#F59E0B] bg-[#102048] text-white shadow-xs'
                    : `border-[#E2E7F0] ${preset.accent} bg-white text-[#0F172A] hover:bg-[#EFF6FF]`
                }`}
              >
                <span className="text-[13px] font-semibold leading-tight">{preset.label}</span>
                <span
                  className={`mt-1 text-[11px] leading-tight ${
                    active ? 'text-blue-100/80' : 'text-[#64748B]'
                  }`}
                >
                  {preset.hint}
                </span>
              </button>
            );
          })}
        </div>

        <div className="mt-5 overflow-hidden rounded-lg border border-[#CBD3E1] bg-white shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E7F0] bg-[#F8FAFC] px-4 py-2.5">
            <span className="font-mono text-xs text-[#64748B]">
              JSON input · {draft.length.toLocaleString('en-IN')} chars
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-md border border-[#CBD3E1] bg-white px-2.5 text-xs font-medium text-[#0F172A] hover:bg-[#EFF2F8]"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-[#059669]" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setDraft('');
                  onApplyJson('');
                }}
                className="inline-flex min-h-[34px] items-center rounded-md px-2.5 text-xs font-medium text-[#64748B] hover:text-[#0F172A]"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={() => {
                  onApplyJson(draft);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="inline-flex min-h-[34px] items-center rounded-md bg-[#2563EB] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#1D4ED8]"
              >
                Analyze JSON
              </button>
            </div>
          </div>

          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            spellCheck={false}
            aria-label="Raw filings JSON input"
            placeholder='{ "company": { "name": "..." }, "filings": [ ... ] }'
            className="h-64 w-full resize-y bg-white p-4 font-mono text-xs leading-relaxed text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none"
          />
        </div>
      </div>
    </section>
  );
}
