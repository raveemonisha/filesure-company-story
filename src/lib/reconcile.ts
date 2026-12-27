import {
  CanonicalDirector,
  CompanyStoryResult,
  DataIssue,
  NormalizedFiling,
  RawDataset,
  RawFiling,
  YearlyFinancialPoint,
} from '../types/filing';
import { formatIsoDate, formatMoney, formatPct, formatShortFy } from './format';

const MONTH_MAP: Record<string, number> = {
  jan: 1,
  feb: 2,
  mar: 3,
  apr: 4,
  may: 5,
  jun: 6,
  jul: 7,
  aug: 8,
  sep: 9,
  sept: 9,
  oct: 10,
  nov: 11,
  dec: 12,
};

const LONG_NOTE_THRESHOLD = 260;

function parseDateFlexible(raw: string | null | undefined): {
  iso: string | null;
  wasNonIso: boolean;
  originalFormat: string;
} {
  if (!raw || typeof raw !== 'string') {
    return { iso: null, wasNonIso: false, originalFormat: 'missing' };
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return { iso: null, wasNonIso: false, originalFormat: 'missing' };
  }

  // ISO: YYYY-MM-DD
  const isoMatch = trimmed.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (isoMatch) {
    const [, y, m, d] = isoMatch;
    return {
      iso: `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`,
      wasNonIso: false,
      originalFormat: 'YYYY-MM-DD',
    };
  }

  // YYYY/MM/DD
  const slashYmd = trimmed.match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})$/);
  if (slashYmd) {
    const [, y, m, d] = slashYmd;
    return {
      iso: `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`,
      wasNonIso: true,
      originalFormat: 'YYYY/MM/DD',
    };
  }

  // Indian DD/MM/YYYY or DD-MM-YYYY
  const dmy = trimmed.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmy) {
    const [, d, m, y] = dmy;
    return {
      iso: `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`,
      wasNonIso: true,
      originalFormat: trimmed.includes('/') ? 'DD/MM/YYYY' : 'DD-MM-YYYY',
    };
  }

  // DD-MMM-YYYY or DD MMM YYYY
  const dMonY = trimmed.match(/^(\d{1,2})[-\s]([A-Za-z]{3,4})[-\s](\d{4})$/);
  if (dMonY) {
    const [, d, mon, y] = dMonY;
    const mNum = MONTH_MAP[mon.toLowerCase()];
    if (mNum) {
      return {
        iso: `${y}-${String(mNum).padStart(2, '0')}-${d.padStart(2, '0')}`,
        wasNonIso: true,
        originalFormat: 'DD-MMM-YYYY',
      };
    }
  }

  return { iso: null, wasNonIso: true, originalFormat: 'unrecognized' };
}

function parseNumericFlexible(raw: number | string | null | undefined): {
  value: number | null;
  wasString: boolean;
  detectedUnit: 'INR' | 'INR_LAKHS' | 'INR_CRORES' | null;
  rawDisplay: string | null;
} {
  if (raw === null || raw === undefined || raw === '') {
    return { value: null, wasString: false, detectedUnit: null, rawDisplay: null };
  }
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw)) {
      return { value: null, wasString: false, detectedUnit: null, rawDisplay: String(raw) };
    }
    return { value: raw, wasString: false, detectedUnit: null, rawDisplay: String(raw) };
  }
  const str = String(raw).trim();
  if (!str || str === '-' || str === '—' || str.toLowerCase() === 'n/a' || str.toLowerCase() === 'null') {
    return { value: null, wasString: true, detectedUnit: null, rawDisplay: str };
  }

  let detectedUnit: 'INR' | 'INR_LAKHS' | 'INR_CRORES' | null = null;
  if (/cr(ore)?s?/i.test(str)) detectedUnit = 'INR_CRORES';
  else if (/lakh|lac|\bL\b/i.test(str)) detectedUnit = 'INR_LAKHS';

  const isAccountingNegative = /^\(.*\)$/.test(str);
  const cleaned = str
    .replace(/[₹$,]/g, '')
    .replace(/−/g, '-')
    .replace(/rs\.?/gi, '')
    .replace(/inr/gi, '')
    .replace(/crores?|cr\.?|lakhs?|lacs?|\bL\b/gi, '')
    .replace(/[()]/g, '')
    .trim();

  const num = Number(cleaned);
  if (!Number.isFinite(num)) {
    return { value: null, wasString: true, detectedUnit, rawDisplay: str };
  }
  return {
    value: isAccountingNegative ? -Math.abs(num) : num,
    wasString: true,
    detectedUnit,
    rawDisplay: str,
  };
}

function getFyEndIso(fy: string): string | null {
  const m = fy.match(/(\d{4})\s*[-–]\s*(\d{2,4})/);
  if (!m) return null;
  const startYear = Number(m[1]);
  const endYear = m[2].length === 2 ? Math.floor(startYear / 100) * 100 + Number(m[2]) : Number(m[2]);
  if (!endYear || endYear < 1900) return null;
  return `${endYear}-03-31`;
}

function getFySortKey(fy: string): number {
  const m = fy.match(/(\d{4})/);
  return m ? Number(m[1]) : 0;
}

function pickCanonicalName(variants: string[]): string {
  // Prefer mixed-case, longest clean spelling without excessive initials
  const scored = [...new Set(variants.map((v) => v.trim()).filter(Boolean))].map((name) => {
    const isAllCaps = name === name.toUpperCase() && /[A-Z]/.test(name);
    const hasInitialOnly = /\b[A-Z]\.\s*[A-Z]\./.test(name);
    let score = name.length;
    if (!isAllCaps) score += 20;
    if (!hasInitialOnly) score += 10;
    return { name, score };
  });
  scored.sort((a, b) => b.score - a.score);
  return scored[0]?.name || '';
}

function toLakhs(
  value: number | null,
  explicitUnit: string | null | undefined,
  parsedUnit: 'INR' | 'INR_LAKHS' | 'INR_CRORES' | null
): { lakhs: number | null; normalizedFrom?: string } {
  if (value === null) return { lakhs: null };
  const unit = (explicitUnit || parsedUnit || 'INR_LAKHS').toUpperCase();
  if (unit === 'INR' || unit === 'RUPEES' || unit === 'RS') {
    return { lakhs: Number((value / 100000).toFixed(2)), normalizedFrom: 'INR (Rupees)' };
  }
  if (unit === 'INR_CRORES' || unit === 'CRORES' || unit === 'CR') {
    return { lakhs: Number((value * 100).toFixed(2)), normalizedFrom: 'INR Crores' };
  }
  return { lakhs: Number(value.toFixed(2)) };
}

function median(values: number[]): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

function normalizeFyLabel(raw: string | null | undefined, filingDateIso: string | null): string {
  if (raw && raw.trim()) {
    const cleaned = raw.trim().replace(/–/g, '-');
    const m = cleaned.match(/(?:FY\s*)?(\d{4})\s*-\s*(\d{2,4})/i);
    if (m) {
      const y1 = m[1];
      const y2 = m[2].length === 4 ? m[2].slice(2) : m[2].padStart(2, '0');
      return `FY ${y1}-${y2}`;
    }
    return cleaned;
  }
  if (filingDateIso) {
    const y = Number(filingDateIso.slice(0, 4));
    const mo = Number(filingDateIso.slice(5, 7));
    const fyStart = mo <= 3 ? y - 1 : y;
    return `FY ${fyStart}-${String(fyStart + 1).slice(2)}`;
  }
  return 'Unknown FY';
}

function makeEmptyError(
  title: string,
  message: string,
  suggestion: string,
  detail?: string
): CompanyStoryResult {
  return {
    valid: false,
    isEmpty: true,
    parseError: { title, message, detail, suggestion },
    company: {
      name: 'No company loaded',
      cin: '—',
      status: '—',
      incorporatedOn: '',
      incorporatedDisplay: '—',
      roc: '—',
      category: '—',
      registeredOffice: '—',
      paidUpCapitalLakhs: null,
      authorizedCapitalLakhs: null,
      principalActivity: '',
    },
    years: [],
    allFilings: [],
    issues: [],
    directors: [],
    summaryStats: {
      rawRecordCount: 0,
      activeFilingCount: 0,
      duplicateCount: 0,
      supersededCount: 0,
      yearCount: 0,
      latestYear: null,
      latestRevenueLakhs: null,
      latestProfitLakhs: null,
      latestMarginPct: null,
      firstRevenueLakhs: null,
      cagrPct: null,
      issuesFixed: 0,
      issuesReview: 0,
      totalIssues: 0,
    },
    executiveNarrative: [],
  };
}

export function reconcileJsonString(rawJson: string): CompanyStoryResult {
  const trimmed = rawJson.trim();
  if (!trimmed) {
    return makeEmptyError(
      'Input is empty',
      'No JSON content was provided to analyze.',
      'Paste a company filings JSON object, upload a .json file, or load the sample company dataset.'
    );
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch (err) {
    return makeEmptyError(
      'Malformed JSON syntax',
      'The input could not be parsed as valid JSON. Common causes include trailing commas, missing quotes, or truncated brackets.',
      'Check the line and character position noted below, fix the syntax, and try again.',
      err instanceof Error ? err.message : String(err)
    );
  }

  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return makeEmptyError(
      'Unexpected data structure',
      'Expected a JSON object containing a "company" profile and a "filings" array.',
      'Wrap your filings list as { "company": { "name": "..." }, "filings": [ ... ] }.'
    );
  }

  const dataset = parsed as RawDataset;
  if (!Array.isArray(dataset.filings)) {
    const keys = Object.keys(dataset);
    return makeEmptyError(
      'Missing "filings" array',
      'This JSON parsed cleanly, but it does not contain a "filings" list in the format expected by FileSure.',
      'Provide a JSON object with a "filings" array of MCA filing records (form, financialYear, filingDate, srn).',
      keys.length ? `Found top-level keys: ${keys.slice(0, 6).join(', ')}` : 'Object has no keys.'
    );
  }

  return reconcileDataset(dataset);
}

export function reconcileDataset(dataset: RawDataset): CompanyStoryResult {
  const rawCompany = dataset.company ?? {};
  const rawFilings = Array.isArray(dataset.filings) ? dataset.filings : [];
  const companyPaidUp = parseNumericFlexible(rawCompany.paidUpCapitalLakhs).value;
  const companyAuth = parseNumericFlexible(rawCompany.authorizedCapitalLakhs).value;
  const incParsed = parseDateFlexible(rawCompany.incorporatedOn);

  const company = {
    name: rawCompany.name?.trim() || 'Unnamed Company',
    cin: rawCompany.cin?.trim() || 'Not provided',
    status: rawCompany.status?.trim() || 'Unknown',
    incorporatedOn: incParsed.iso || rawCompany.incorporatedOn || '',
    incorporatedDisplay: incParsed.iso ? formatIsoDate(incParsed.iso) : rawCompany.incorporatedOn || 'Not provided',
    roc: rawCompany.roc?.trim() || 'Not provided',
    category: rawCompany.category?.trim() || 'Private company',
    registeredOffice: rawCompany.registeredOffice?.trim() || 'Not provided',
    paidUpCapitalLakhs: companyPaidUp,
    authorizedCapitalLakhs: companyAuth,
    principalActivity: rawCompany.principalActivity?.trim() || '',
  };

  if (rawFilings.length === 0) {
    return {
      valid: true,
      isEmpty: true,
      company,
      years: [],
      allFilings: [],
      issues: [],
      directors: [],
      summaryStats: {
        rawRecordCount: 0,
        activeFilingCount: 0,
        duplicateCount: 0,
        supersededCount: 0,
        yearCount: 0,
        latestYear: null,
        latestRevenueLakhs: null,
        latestProfitLakhs: null,
        latestMarginPct: null,
        firstRevenueLakhs: null,
        cagrPct: null,
        issuesFixed: 0,
        issuesReview: 0,
        totalIssues: 0,
      },
      executiveNarrative: [
        'This dataset contains no filing records yet. Load the sample company or upload a JSON file with MCA filings to generate a year-by-year story and financial audit.',
      ],
    };
  }

  const issues: DataIssue[] = [];
  let issueSeq = 1;
  const pushIssue = (issue: Omit<DataIssue, 'id'>): string => {
    const id = `ISS-${String(issueSeq++).padStart(2, '0')}`;
    issues.push({ ...issue, id });
    return id;
  };

  // Track director variants across the whole dataset
  const directorVariantsByDin = new Map<string, string[]>();
  rawFilings.forEach((f) => {
    const din = f.director?.din?.trim();
    const name = f.director?.name?.trim();
    if (din && name) {
      const list = directorVariantsByDin.get(din) ?? [];
      list.push(name);
      directorVariantsByDin.set(din, list);
    }
  });

  const canonicalNameByDin = new Map<string, string>();
  directorVariantsByDin.forEach((names, din) => {
    canonicalNameByDin.set(din, pickCanonicalName(names));
  });

  // Track non-ISO date format samples to emit one clean consolidated issue instead of noise
  const nonIsoDates: Array<{ format: string; raw: string; fy: string; srn: string; form: string }> = [];
  const stringFormattedEntries: Array<{ fy: string; form: string; srn: string; rawRev: string | null; rawProf: string | null }> = [];
  const rawRevenueNaiveByFy = new Map<string, number>();
  const rawProfitNaiveByFy = new Map<string, number>();

  // Step 1: Normalize individual records
  const normalized: NormalizedFiling[] = rawFilings.map((raw: RawFiling, idx: number) => {
    const srn = (raw.srn ?? `UNTRACKED-${idx + 1}`).toString().trim().toUpperCase();
    const form = (raw.form ?? 'UNKNOWN').toString().trim().toUpperCase();
    const formTitle = raw.formTitle?.trim() || form;
    const dateParsed = parseDateFlexible(raw.filingDate);
    const fy = normalizeFyLabel(raw.financialYear, dateParsed.iso);

    if (dateParsed.wasNonIso && raw.filingDate) {
      nonIsoDates.push({
        format: dateParsed.originalFormat,
        raw: raw.filingDate.trim(),
        fy,
        srn,
        form,
      });
    }

    const revParsed = parseNumericFlexible(raw.revenue);
    const profParsed = parseNumericFlexible(raw.profit);
    const nwParsed = parseNumericFlexible(raw.netWorth);
    const borParsed = parseNumericFlexible(raw.borrowings);
    const capParsed = parseNumericFlexible(raw.shareCapitalRaised);
    const chgParsed = parseNumericFlexible(raw.chargeAmount);

    // Track naive raw numbers (uncorrected sum/units) for the Raw vs Reconciled comparison
    if (form.startsWith('AOC-4')) {
      if (revParsed.value !== null) {
        rawRevenueNaiveByFy.set(fy, (rawRevenueNaiveByFy.get(fy) ?? 0) + revParsed.value);
      }
      if (profParsed.value !== null) {
        rawProfitNaiveByFy.set(fy, (rawProfitNaiveByFy.get(fy) ?? 0) + profParsed.value);
      }
    }

    if (revParsed.wasString || profParsed.wasString || nwParsed.wasString) {
      stringFormattedEntries.push({
        fy,
        form,
        srn,
        rawRev: revParsed.wasString ? revParsed.rawDisplay : null,
        rawProf: profParsed.wasString ? profParsed.rawDisplay : null,
      });
    }

    const revLakhsRes = toLakhs(revParsed.value, raw.currencyUnit, revParsed.detectedUnit);
    const profLakhsRes = toLakhs(profParsed.value, raw.currencyUnit, profParsed.detectedUnit);
    // Balance sheet items in real scraped extracts often stay in Lakhs even if P&L switched,
    // so only convert netWorth/borrowings when explicitly flagged as raw INR and magnitude matches.
    const nwLakhs =
      nwParsed.value !== null
        ? nwParsed.value > 100000 && raw.currencyUnit?.toUpperCase() === 'INR'
          ? Number((nwParsed.value / 100000).toFixed(2))
          : Number(nwParsed.value.toFixed(2))
        : null;
    const borLakhs =
      borParsed.value !== null
        ? borParsed.value > 100000 && raw.currencyUnit?.toUpperCase() === 'INR'
          ? Number((borParsed.value / 100000).toFixed(2))
          : Number(borParsed.value.toFixed(2))
        : null;

    const cleanNotes = (raw.notes ?? '').replace(/\s+/g, ' ').trim();
    const notesTruncated = cleanNotes.length > LONG_NOTE_THRESHOLD;

    const issueIds: string[] = [];

    if (revLakhsRes.normalizedFrom && form.startsWith('AOC-4')) {
      const id = pushIssue({
        category: 'unit_mismatch',
        severity: 'fixed',
        title: `Mixed currency unit (${revLakhsRes.normalizedFrom} → ₹ Lakhs)`,
        financialYear: fy,
        form,
        srn,
        rawValue: `Revenue ${revParsed.value?.toLocaleString('en-IN') ?? '—'}${
          profParsed.value !== null ? `, Profit ${profParsed.value.toLocaleString('en-IN')}` : ''
        }`,
        handledAs: `Revenue ${formatMoney(revLakhsRes.lakhs, 'lakhs')}${
          profLakhsRes.lakhs !== null ? `, Profit ${formatMoney(profLakhsRes.lakhs, 'lakhs')}` : ''
        }`,
        explanation:
          'This filing stored P&L figures in absolute Rupees rather than ₹ Lakhs used in other years. Without unit conversion, the revenue chart would show a misleading 100× spike.',
        impact: 'Normalized to ₹ Lakhs for chart comparison; raw source value preserved in download.',
      });
      issueIds.push(id);
    }

    // Missing profit figure on AOC-4
    if (form.startsWith('AOC-4') && revLakhsRes.lakhs !== null && raw.profit === null) {
      const id = pushIssue({
        category: 'missing_value',
        severity: 'review',
        title: 'Profit after tax missing from source extract',
        financialYear: fy,
        form,
        srn,
        rawValue: 'profit: null',
        handledAs: 'Displayed as "Not reported" (excluded from margin calculation)',
        explanation:
          'The profit field is explicitly blank in the raw filing extract. Treating a missing figure as ₹0 would distort profit trends and imply breakeven performance.',
        impact: `Verify signed PDF balance sheet for ${fy} profit after tax.`,
      });
      issueIds.push(id);
    }

    // Chronologically impossible filing date (filed before FY ended)
    const fyEndIso = getFyEndIso(fy);
    let hasDateAnomaly = false;
    if (
      dateParsed.iso &&
      fyEndIso &&
      (form.startsWith('AOC-4') || form.startsWith('MGT-7')) &&
      dateParsed.iso < fyEndIso
    ) {
      hasDateAnomaly = true;
      const id = pushIssue({
        category: 'date_anomaly',
        severity: 'review',
        title: 'Filing date precedes financial year end',
        financialYear: fy,
        form,
        srn,
        rawValue: `${raw.filingDate} (FY ends ${formatIsoDate(fyEndIso)})`,
        handledAs: `Kept original date with warning flag inside ${fy}`,
        explanation:
          `An annual ${form} filing cannot legally be submitted before its financial year closes on ${formatIsoDate(fyEndIso)}. This is likely a year typo in the source data (for example, 2023 instead of 2024).`,
        impact: 'Not silently altered. Confirm actual filing date on MCA challan.',
      });
      issueIds.push(id);
    }

    if (notesTruncated) {
      const id = pushIssue({
        category: 'long_text',
        severity: 'fixed',
        title: 'Oversized legal note truncated in timeline view',
        financialYear: fy,
        form,
        srn,
        rawValue: `${cleanNotes.length.toLocaleString('en-IN')} characters`,
        handledAs: 'Collapsed to preview with "Read full note" toggle',
        explanation:
          'A lengthy legal covenant clause was attached to this charge filing. Displaying it uncompressed pushes key facts off screen, especially on phones.',
        impact: 'Full text remains accessible inline and inside the JSON export.',
      });
      issueIds.push(id);
    }

    const dirDin = raw.director?.din?.trim() || '';
    const dirRawName = raw.director?.name?.trim() || '';
    const director = dirDin
      ? {
          din: dirDin,
          canonicalName: canonicalNameByDin.get(dirDin) || dirRawName,
          rawName: dirRawName,
          designation: raw.director?.designation?.trim() || 'Director',
          action: (raw.director?.action || 'appointed').toLowerCase(),
        }
      : null;

    return {
      id: `${srn}-${idx}`,
      srn,
      form,
      formTitle,
      financialYear: fy,
      filingDateIso: dateParsed.iso,
      rawFilingDate: raw.filingDate?.trim() || 'Missing',
      status: raw.status?.trim() || 'Approved',
      isSuperseded: false,
      isDuplicate: false,
      isRevised: Boolean(raw.revised),
      hasDateAnomaly,
      unitNormalizedFrom: revLakhsRes.normalizedFrom,
      revenueLakhs: revLakhsRes.lakhs,
      profitLakhs: profLakhsRes.lakhs,
      netWorthLakhs: nwLakhs,
      borrowingsLakhs: borLakhs,
      rawRevenueDisplay: revParsed.rawDisplay,
      rawProfitDisplay: profParsed.rawDisplay,
      shareCapitalRaisedLakhs: capParsed.value,
      chargeAmountLakhs: chgParsed.value,
      chargeHolder: raw.chargeHolder?.trim() || null,
      director,
      summary: (raw.summary ?? '').replace(/\s+/g, ' ').trim() || `${formTitle} filed for ${fy}.`,
      notes: cleanNotes,
      notesTruncated,
      issueIds,
    };
  });

  // Step 2: Heuristic unit mismatch catch when currencyUnit was omitted
  const positiveAocRevenues = normalized
    .filter((f) => f.form.startsWith('AOC-4') && f.revenueLakhs !== null && f.revenueLakhs > 0 && !f.unitNormalizedFrom)
    .map((f) => f.revenueLakhs as number);
  const peerMedian = median(positiveAocRevenues);
  if (peerMedian > 0 && positiveAocRevenues.length >= 3) {
    normalized.forEach((f) => {
      if (
        f.form.startsWith('AOC-4') &&
        f.revenueLakhs !== null &&
        !f.unitNormalizedFrom &&
        f.revenueLakhs > peerMedian * 40
      ) {
        const oldRev = f.revenueLakhs;
        f.revenueLakhs = Number((oldRev / 100000).toFixed(2));
        if (f.profitLakhs !== null && Math.abs(f.profitLakhs) > peerMedian * 2) {
          f.profitLakhs = Number((f.profitLakhs / 100000).toFixed(2));
        }
        f.unitNormalizedFrom = 'Inferred INR (Rupees)';
        const id = pushIssue({
          category: 'unit_mismatch',
          severity: 'fixed',
          title: 'Likely rupee-vs-lakh scale mismatch corrected',
          financialYear: f.financialYear,
          form: f.form,
          srn: f.srn,
          rawValue: String(oldRev),
          handledAs: formatMoney(f.revenueLakhs, 'lakhs'),
          explanation:
            'No unit label was attached to this filing, and revenue exceeded peer years by more than 40×. Divided by 100,000 to align with ₹ Lakhs.',
          impact: 'Verify original unit on signed balance sheet.',
        });
        f.issueIds.push(id);
      }
    });
  }

  // Step 3: Deduplicate exact/near-duplicate filings
  const seenSignatures = new Map<string, NormalizedFiling>();
  normalized.forEach((f) => {
    const sig = f.srn && !f.srn.startsWith('UNTRACKED-')
      ? `SRN:${f.srn}:${f.form}`
      : `SIG:${f.form}:${f.financialYear}:${f.filingDateIso}:${f.revenueLakhs}:${f.profitLakhs}`;
    const existing = seenSignatures.get(sig);
    if (existing) {
      f.isDuplicate = true;
      const id = pushIssue({
        category: 'duplicate',
        severity: 'fixed',
        title: `Duplicate ${f.form} filing removed`,
        financialYear: f.financialYear,
        form: f.form,
        srn: f.srn,
        rawValue: `2 rows with SRN ${f.srn} (${f.rawFilingDate})`,
        handledAs: 'Kept single authoritative record; duplicate excluded from counts and charts',
        explanation:
          'This exact service request number appeared twice in the raw export (common after portal retry scrapes). Counting both would double-report revenue and filing totals.',
        impact: 'Prevented double-counting in FY totals and compliance ledger.',
      });
      f.issueIds.push(id);
      existing.issueIds.push(id);
    } else {
      seenSignatures.set(sig, f);
    }
  });

  // Step 4: Resolve revised / amended financial filings
  const aocByFy = new Map<string, NormalizedFiling[]>();
  normalized
    .filter((f) => !f.isDuplicate && f.form.startsWith('AOC-4'))
    .forEach((f) => {
      const list = aocByFy.get(f.financialYear) ?? [];
      list.push(f);
      aocByFy.set(f.financialYear, list);
    });

  const revisionDeltaByFy = new Map<
    string,
    { originalRevenueLakhs: number; revisedRevenueLakhs: number; originalProfitLakhs: number | null; revisedProfitLakhs: number | null }
  >();

  aocByFy.forEach((list, fy) => {
    if (list.length <= 1) return;
    // Sort so revised or latest filingDate comes last (authoritative)
    const sorted = [...list].sort((a, b) => {
      if (a.isRevised !== b.isRevised) return a.isRevised ? 1 : -1;
      return (a.filingDateIso || '').localeCompare(b.filingDateIso || '');
    });
    const authoritative = sorted[sorted.length - 1];
    const superseded = sorted.slice(0, -1);

    superseded.forEach((orig) => {
      orig.isSuperseded = true;
      orig.supersededBySrn = authoritative.srn;
      const revDelta =
        authoritative.revenueLakhs !== null && orig.revenueLakhs !== null
          ? Number((authoritative.revenueLakhs - orig.revenueLakhs).toFixed(2))
          : null;
      const profDelta =
        authoritative.profitLakhs !== null && orig.profitLakhs !== null
          ? Number((authoritative.profitLakhs - orig.profitLakhs).toFixed(2))
          : null;

      if (orig.revenueLakhs !== null && authoritative.revenueLakhs !== null) {
        revisionDeltaByFy.set(fy, {
          originalRevenueLakhs: orig.revenueLakhs,
          revisedRevenueLakhs: authoritative.revenueLakhs,
          originalProfitLakhs: orig.profitLakhs,
          revisedProfitLakhs: authoritative.profitLakhs,
        });
      }

      const id = pushIssue({
        category: 'revision',
        severity: 'fixed',
        title: `Revised ${authoritative.form} superseded original return`,
        financialYear: fy,
        form: authoritative.form,
        srn: `${orig.srn} → ${authoritative.srn}`,
        rawValue: `Original: ${formatMoney(orig.revenueLakhs, 'lakhs')} rev · ${formatMoney(orig.profitLakhs, 'lakhs')} PAT`,
        handledAs: `Used revised: ${formatMoney(authoritative.revenueLakhs, 'lakhs')} rev · ${formatMoney(authoritative.profitLakhs, 'lakhs')} PAT`,
        explanation:
          revDelta !== null
            ? `A restated return was filed later (${formatIsoDate(authoritative.filingDateIso)}), adjusting revenue by ${formatMoney(revDelta, 'lakhs', { signed: true })}${
                profDelta !== null ? ` and profit by ${formatMoney(profDelta, 'lakhs', { signed: true })}` : ''
              }. Only the revised filing drives charts and KPIs.`
            : 'Multiple AOC-4 filings existed for this year; only the latest revised filing is counted.',
        impact: 'Original retained in timeline history as superseded; no double-counting.',
      });
      orig.issueIds.push(id);
      authoritative.issueIds.push(id);
    });
  });

  // Step 5: Emit consolidated issue for string-formatted numbers
  if (stringFormattedEntries.length > 0) {
    const sample = stringFormattedEntries[0];
    const extraCount = stringFormattedEntries.length - 1;
    pushIssue({
      category: 'string_number',
      severity: 'fixed',
      title: `Text-formatted currency strings converted to numbers (${stringFormattedEntries.length})`,
      financialYear: extraCount > 0 ? `${sample.fy} +${extraCount} more` : sample.fy,
      form: sample.form,
      srn: sample.srn,
      rawValue: [sample.rawRev ? `revenue: "${sample.rawRev}"` : null, sample.rawProf ? `profit: "${sample.rawProf}"` : null]
        .filter(Boolean)
        .join(', '),
      handledAs: 'Parsed into numeric ₹ Lakhs values',
      explanation:
        'Currency symbols (₹), commas, and unit words like "Lakh" prevent standard math and sorting. Stripped formatting while keeping original strings visible in audit notes.',
      impact: 'Safe chart plotting, growth rates, and numeric JSON export.',
    });
  }

  // Step 6: Emit consolidated issue for inconsistent date formats
  if (nonIsoDates.length > 0) {
    const formats = [...new Set(nonIsoDates.map((d) => d.format))];
    const example = nonIsoDates[0];
    pushIssue({
      category: 'date_format',
      severity: 'fixed',
      title: `Mixed date formats standardized (${nonIsoDates.length} filings)`,
      financialYear: 'Across timeline',
      rawValue: formats.join(', ') + ` (e.g. "${example.raw}")`,
      handledAs: 'Standardized to ISO YYYY-MM-DD (day-first Indian format)',
      explanation:
        'Raw exports mixed slash, hyphen, and month-name dates. Sorting raw strings directly places records in the wrong chronological order.',
      impact: 'Accurate chronological timeline and downloadable ISO dates.',
    });
  }

  // Step 7: Emit director name normalization issues
  directorVariantsByDin.forEach((rawNames, din) => {
    const uniqueVariants = [...new Set(rawNames.map((n) => n.trim()).filter(Boolean))];
    if (uniqueVariants.length > 1) {
      const canonical = canonicalNameByDin.get(din) || uniqueVariants[0];
      pushIssue({
        category: 'name_variant',
        severity: 'fixed',
        title: `Director name variants merged (DIN ${din})`,
        financialYear: 'Multiple years',
        form: 'DIR-12',
        srn: `DIN ${din}`,
        rawValue: uniqueVariants.join(' · '),
        handledAs: `Merged as "${canonical}"`,
        explanation:
          'The same Director Identification Number appeared under different initials and casing across filings. Grouping by DIN prevents showing one director as three separate people.',
        impact: 'Clean single board profile with all original spellings recorded.',
      });
    }
  });

  // Step 8: Build canonical director roster
  const directorMap = new Map<string, CanonicalDirector>();
  normalized
    .filter((f) => f.director && !f.isDuplicate)
    .sort((a, b) => (a.filingDateIso || '').localeCompare(b.filingDateIso || ''))
    .forEach((f) => {
      const d = f.director!;
      const existing = directorMap.get(d.din);
      if (!existing) {
        directorMap.set(d.din, {
          din: d.din,
          name: d.canonicalName,
          designation: d.designation,
          status: d.action.includes('resign') || d.action.includes('cessat') ? 'Resigned' : 'Active',
          appointedDate: d.action.includes('appoint') ? f.filingDateIso : null,
          resignedDate: d.action.includes('resign') || d.action.includes('cessat') ? f.filingDateIso : null,
          nameVariants: [d.rawName],
        });
      } else {
        if (!existing.nameVariants.includes(d.rawName)) existing.nameVariants.push(d.rawName);
        if (d.designation) existing.designation = d.designation;
        if (d.action.includes('resign') || d.action.includes('cessat')) {
          existing.status = 'Resigned';
          existing.resignedDate = f.filingDateIso;
        } else if (d.action.includes('appoint') && !existing.appointedDate) {
          existing.appointedDate = f.filingDateIso;
          existing.status = 'Active';
        }
      }
    });
  const directors = [...directorMap.values()];

  // Step 9: Group into Financial Years & detect missing annual returns
  const fyGroups = new Map<string, NormalizedFiling[]>();
  normalized.forEach((f) => {
    const list = fyGroups.get(f.financialYear) ?? [];
    list.push(f);
    fyGroups.set(f.financialYear, list);
  });

  const sortedFyKeys = [...fyGroups.keys()].sort((a, b) => getFySortKey(a) - getFySortKey(b));

  const years: YearlyFinancialPoint[] = sortedFyKeys.map((fy) => {
    const filingsInFy = (fyGroups.get(fy) ?? []).sort((a, b) =>
      (a.filingDateIso || '9999-12-31').localeCompare(b.filingDateIso || '9999-12-31')
    );
    const active = filingsInFy.filter((f) => !f.isDuplicate && !f.isSuperseded);
    const aocActive = active.find((f) => f.form.startsWith('AOC-4'));
    const hasMgt7 = active.some((f) => f.form.startsWith('MGT-7'));
    const missingForms: string[] = [];

    if (!aocActive && filingsInFy.length > 0 && fy !== 'Unknown FY') {
      missingForms.push('AOC-4');
    }
    if (!hasMgt7 && fy !== 'Unknown FY' && active.some((f) => f.form.startsWith('AOC-4'))) {
      missingForms.push('MGT-7');
      pushIssue({
        category: 'missing_filing',
        severity: 'review',
        title: `Missing MGT-7 annual return for ${fy}`,
        financialYear: fy,
        form: 'MGT-7',
        rawValue: 'No MGT-7 or MGT-7A row present',
        handledAs: 'Flagged as compliance gap (nothing fabricated)',
        explanation:
          `Financial statements (AOC-4) were filed for ${fy}, but no corresponding MGT-7 / MGT-7A annual return appears in this export.`,
        impact: 'Verify whether filed under MGT-7A, pending RoC upload, or omitted from scrape.',
      });
    }

    const rev = aocActive?.revenueLakhs ?? null;
    const prof = aocActive?.profitLakhs ?? null;
    const nw = aocActive?.netWorthLakhs ?? null;
    const bor = aocActive?.borrowingsLakhs ?? null;
    const marginPct = rev !== null && rev > 0 && prof !== null ? Number(((prof / rev) * 100).toFixed(1)) : null;

    // Sanity check: Profit > Revenue
    if (rev !== null && prof !== null && prof > rev && rev >= 0) {
      pushIssue({
        category: 'schema',
        severity: 'review',
        title: 'Profit exceeds reported revenue',
        financialYear: fy,
        form: aocActive?.form,
        srn: aocActive?.srn,
        rawValue: `Revenue ${formatMoney(rev, 'lakhs')}, Profit ${formatMoney(prof, 'lakhs')}`,
        handledAs: 'Flagged for manual verification',
        explanation:
          'Net profit is higher than revenue from operations. Unless significant exceptional or other income occurred, this usually indicates swapped columns.',
        impact: 'Confirm against Profit & Loss statement notes.',
      });
    }

    const keyEvents: string[] = [];
    active.forEach((f) => {
      if (f.form === 'INC-20A') keyEvents.push('Commenced business operations');
      if (f.form === 'PAS-3' && f.shareCapitalRaisedLakhs && f.shareCapitalRaisedLakhs > 0) {
        keyEvents.push(`Raised ${formatMoney(f.shareCapitalRaisedLakhs, 'lakhs')} equity`);
      }
      if (f.form === 'CHG-1' && f.chargeHolder) {
        keyEvents.push(
          `Secured ${f.chargeAmountLakhs ? formatMoney(f.chargeAmountLakhs, 'lakhs') + ' ' : ''}charge (${f.chargeHolder})`
        );
      }
      if (f.form === 'CHG-4' && f.chargeHolder) {
        keyEvents.push(`Closed charge with ${f.chargeHolder}`);
      }
      if (f.form === 'DIR-12' && f.director) {
        const act =
          f.director.action === 'resigned'
            ? 'stepped down'
            : f.director.action === 'redesignated'
            ? 'renewed / changed role'
            : 'joined board';
        keyEvents.push(`${f.director.canonicalName} ${act}`);
      }
      if (f.form === 'ADT-1') keyEvents.push('Statutory auditor filed');
      if (f.form === 'SH-7') keyEvents.push('Authorized capital altered');
    });

    const fyIssueCount = new Set(filingsInFy.flatMap((f) => f.issueIds)).size + missingForms.length;

    return {
      financialYear: fy,
      yearShort: formatShortFy(fy),
      revenueLakhs: rev,
      profitLakhs: prof,
      netWorthLakhs: nw,
      borrowingsLakhs: bor,
      marginPct,
      yoyRevenuePct: null,
      yoyProfitPct: null,
      rawRevenueNaive: rawRevenueNaiveByFy.get(fy) ?? null,
      rawProfitNaive: rawProfitNaiveByFy.get(fy) ?? null,
      headline: '',
      narrative: '',
      keyEvents: keyEvents.slice(0, 4),
      filings: filingsInFy,
      activeFilingCount: active.length,
      supersededCount: filingsInFy.filter((f) => f.isSuperseded).length,
      duplicateCount: filingsInFy.filter((f) => f.isDuplicate).length,
      missingForms,
      issueCount: fyIssueCount,
      hasDateAnomaly: filingsInFy.some((f) => f.hasDateAnomaly),
      hasFinancialRevision: revisionDeltaByFy.has(fy),
      revisionDelta: revisionDeltaByFy.get(fy),
    };
  });

  // Step 10: Compute YoY growth & write human-readable year headlines/narratives
  years.forEach((y, idx) => {
    const prev = idx > 0 ? years[idx - 1] : null;
    if (prev && prev.revenueLakhs !== null && prev.revenueLakhs > 0 && y.revenueLakhs !== null) {
      y.yoyRevenuePct = Number((((y.revenueLakhs - prev.revenueLakhs) / prev.revenueLakhs) * 100).toFixed(1));
    }
    if (
      prev &&
      prev.profitLakhs !== null &&
      prev.profitLakhs > 0 &&
      y.profitLakhs !== null
    ) {
      y.yoyProfitPct = Number((((y.profitLakhs - prev.profitLakhs) / prev.profitLakhs) * 100).toFixed(1));
    }

    // Build crisp, factual headline
    const aocActive = y.filings.find((f) => !f.isDuplicate && !f.isSuperseded && f.form.startsWith('AOC-4'));
    if (y.filings.some((f) => f.form === 'INC-20A')) {
      y.headline = 'Incorporation and first operating year';
    } else if (y.profitLakhs !== null && y.profitLakhs < 0) {
      y.headline = 'Revenue contracted; lone net loss posted';
    } else if (prev?.profitLakhs !== null && prev && prev.profitLakhs < 0 && y.profitLakhs !== null && y.profitLakhs > 0) {
      y.headline = 'Rebound to profitability';
    } else if (y.hasFinancialRevision) {
      y.headline = 'Equity raised; accounts restated';
    } else if (y.yoyRevenuePct !== null && y.yoyRevenuePct >= 50) {
      y.headline = 'Rapid production ramp-up';
    } else if (y.yoyRevenuePct !== null && y.yoyRevenuePct >= 20) {
      y.headline = 'Strong top-line expansion';
    } else if (y.yoyRevenuePct !== null && y.yoyRevenuePct < -5) {
      y.headline = 'Revenue pullback year';
    } else {
      y.headline = `${y.activeFilingCount} statutory filings recorded`;
    }

    // Narrative from actual filing facts
    const parts: string[] = [];
    if (aocActive?.summary) {
      parts.push(aocActive.summary);
    } else if (y.revenueLakhs !== null) {
      parts.push(`Revenue reached ${formatMoney(y.revenueLakhs, 'lakhs')}.`);
    }
    if (y.hasFinancialRevision && y.revisionDelta) {
      parts.push(
        `Figures reflect the revised return (${formatMoney(y.revisionDelta.revisedRevenueLakhs, 'lakhs')} revenue vs original ${formatMoney(y.revisionDelta.originalRevenueLakhs, 'lakhs')}).`
      );
    }
    if (y.missingForms.length > 0) {
      parts.push(`Compliance note: ${y.missingForms.join(', ')} not present in this export.`);
    }
    if (y.hasDateAnomaly) {
      parts.push('One filing date falls before this financial year closed and should be verified.');
    }
    y.narrative = parts.join(' ') || `Routine compliance year with ${y.activeFilingCount} filings.`;
  });

  // Sort issues: review items first? Or fixed/review clearly structured; let's put review first so CAs see action items immediately, then fixed.
  issues.sort((a, b) => {
    const order = { error: 0, review: 1, fixed: 2 };
    return order[a.severity] - order[b.severity];
  });

  const activeFilings = normalized.filter((f) => !f.isDuplicate && !f.isSuperseded);
  const revYears = years.filter((y) => y.revenueLakhs !== null && y.revenueLakhs > 0);
  const latestWithRev = revYears[revYears.length - 1] ?? null;
  const firstWithRev = revYears[0] ?? null;
  const latest = years[years.length - 1] ?? null;
  const spanYears =
    latestWithRev && firstWithRev
      ? Math.max(0, getFySortKey(latestWithRev.financialYear) - getFySortKey(firstWithRev.financialYear))
      : 0;
  const cagrPct =
    firstWithRev &&
    latestWithRev &&
    spanYears > 0 &&
    firstWithRev.revenueLakhs &&
    latestWithRev.revenueLakhs
      ? Number(((Math.pow(latestWithRev.revenueLakhs / firstWithRev.revenueLakhs, 1 / spanYears) - 1) * 100).toFixed(1))
      : null;

  const issuesFixed = issues.filter((i) => i.severity === 'fixed').length;
  const issuesReview = issues.filter((i) => i.severity === 'review' || i.severity === 'error').length;

  // Build plain-English executive narrative (readable in 30–60 seconds)
  const executiveNarrative: string[] = [];
  if (firstWithRev && latestWithRev && firstWithRev.financialYear !== latestWithRev.financialYear) {
    executiveNarrative.push(
      `Between ${firstWithRev.financialYear} and ${latestWithRev.financialYear}, ${company.name} grew revenue from ${formatMoney(
        firstWithRev.revenueLakhs,
        'lakhs'
      )} to ${formatMoney(latestWithRev.revenueLakhs, 'lakhs')}${
        cagrPct !== null ? ` (${formatPct(cagrPct)} compound annual growth)` : ''
      }.`
    );
  } else if (latestWithRev) {
    executiveNarrative.push(
      `In ${latestWithRev.financialYear}, ${company.name} reported revenue of ${formatMoney(latestWithRev.revenueLakhs, 'lakhs')}.`
    );
  }

  const lossYear = years.find((y) => y.profitLakhs !== null && y.profitLakhs < 0);
  if (latestWithRev && latestWithRev.profitLakhs !== null) {
    executiveNarrative.push(
      `Profit after tax stood at ${formatMoney(latestWithRev.profitLakhs, 'lakhs')} in ${latestWithRev.financialYear} (${formatPct(
        latestWithRev.marginPct
      )} net margin)${
        lossYear
          ? `, recovering from a single loss of ${formatMoney(Math.abs(lossYear.profitLakhs!), 'lakhs')} in ${lossYear.financialYear}.`
          : '.'
      }`
    );
  }

  if (issues.length > 0) {
    executiveNarrative.push(
      `Before showing these figures, our reconciliation checks cleaned ${issuesFixed} raw data ${
        issuesFixed === 1 ? 'issue' : 'issues'
      } and flagged ${issuesReview} ${issuesReview === 1 ? 'item' : 'items'} for human verification—detailed below alongside the original records.`
    );
  }

  return {
    valid: true,
    isEmpty: false,
    company,
    years,
    allFilings: normalized,
    issues,
    directors,
    summaryStats: {
      rawRecordCount: rawFilings.length,
      activeFilingCount: activeFilings.length,
      duplicateCount: normalized.filter((f) => f.isDuplicate).length,
      supersededCount: normalized.filter((f) => f.isSuperseded).length,
      yearCount: years.length,
      latestYear: latest?.financialYear ?? null,
      latestRevenueLakhs: latestWithRev?.revenueLakhs ?? null,
      latestProfitLakhs: latestWithRev?.profitLakhs ?? null,
      latestMarginPct: latestWithRev?.marginPct ?? null,
      firstRevenueLakhs: firstWithRev?.revenueLakhs ?? null,
      cagrPct,
      issuesFixed,
      issuesReview,
      totalIssues: issues.length,
    },
    executiveNarrative,
  };
}
