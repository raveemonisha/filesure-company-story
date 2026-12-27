export interface RawCompanyProfile {
  name?: string;
  cin?: string;
  status?: string;
  incorporatedOn?: string;
  roc?: string;
  category?: string;
  registeredOffice?: string;
  paidUpCapitalLakhs?: number | string;
  authorizedCapitalLakhs?: number | string;
  principalActivity?: string;
}

export interface RawDirectorRef {
  din?: string;
  name?: string;
  designation?: string;
  action?: 'appointed' | 'resigned' | 'redesignated' | string;
}

export interface RawFiling {
  srn?: string | null;
  form?: string | null;
  formTitle?: string | null;
  financialYear?: string | null;
  filingDate?: string | null;
  status?: string | null;
  revised?: boolean;
  supersedesSrn?: string | null;
  currencyUnit?: 'INR_LAKHS' | 'INR_CRORES' | 'INR' | string | null;
  revenue?: number | string | null;
  profit?: number | string | null;
  netWorth?: number | string | null;
  borrowings?: number | string | null;
  shareCapitalRaised?: number | string | null;
  chargeAmount?: number | string | null;
  chargeHolder?: string | null;
  director?: RawDirectorRef | null;
  summary?: string | null;
  notes?: string | null;
}

export interface RawDataset {
  company?: RawCompanyProfile;
  filings?: RawFiling[];
}

export type IssueSeverity = 'fixed' | 'review' | 'error';

export type IssueCategory =
  | 'duplicate'
  | 'unit_mismatch'
  | 'revision'
  | 'date_format'
  | 'date_anomaly'
  | 'string_number'
  | 'missing_value'
  | 'name_variant'
  | 'missing_filing'
  | 'long_text'
  | 'schema';

export interface DataIssue {
  id: string;
  category: IssueCategory;
  severity: IssueSeverity;
  title: string;
  financialYear: string;
  form?: string;
  srn?: string;
  rawValue: string;
  handledAs: string;
  explanation: string;
  impact: string;
}

export interface NormalizedFiling {
  id: string;
  srn: string;
  form: string;
  formTitle: string;
  financialYear: string;
  filingDateIso: string | null;
  rawFilingDate: string;
  status: string;
  isSuperseded: boolean;
  supersededBySrn?: string;
  isDuplicate: boolean;
  isRevised: boolean;
  hasDateAnomaly: boolean;
  unitNormalizedFrom?: string;
  revenueLakhs: number | null;
  profitLakhs: number | null;
  netWorthLakhs: number | null;
  borrowingsLakhs: number | null;
  rawRevenueDisplay: string | null;
  rawProfitDisplay: string | null;
  shareCapitalRaisedLakhs: number | null;
  chargeAmountLakhs: number | null;
  chargeHolder: string | null;
  director: {
    din: string;
    canonicalName: string;
    rawName: string;
    designation: string;
    action: string;
  } | null;
  summary: string;
  notes: string;
  notesTruncated: boolean;
  issueIds: string[];
}

export interface YearlyFinancialPoint {
  financialYear: string;
  yearShort: string;
  // Reconciled authoritative figures (in INR Lakhs)
  revenueLakhs: number | null;
  profitLakhs: number | null;
  netWorthLakhs: number | null;
  borrowingsLakhs: number | null;
  marginPct: number | null;
  yoyRevenuePct: number | null;
  yoyProfitPct: number | null;
  // Naive raw figures (uncorrected sums/units) to demonstrate impact
  rawRevenueNaive: number | null;
  rawProfitNaive: number | null;
  headline: string;
  narrative: string;
  keyEvents: string[];
  filings: NormalizedFiling[];
  activeFilingCount: number;
  supersededCount: number;
  duplicateCount: number;
  missingForms: string[];
  issueCount: number;
  hasDateAnomaly: boolean;
  hasFinancialRevision: boolean;
  revisionDelta?: {
    originalRevenueLakhs: number;
    revisedRevenueLakhs: number;
    originalProfitLakhs: number | null;
    revisedProfitLakhs: number | null;
  };
}

export interface CanonicalDirector {
  din: string;
  name: string;
  designation: string;
  status: 'Active' | 'Resigned';
  appointedDate: string | null;
  resignedDate: string | null;
  nameVariants: string[];
}

export interface CompanyStoryResult {
  valid: boolean;
  parseError?: {
    title: string;
    message: string;
    detail?: string;
    suggestion: string;
  };
  isEmpty: boolean;
  company: {
    name: string;
    cin: string;
    status: string;
    incorporatedOn: string;
    incorporatedDisplay: string;
    roc: string;
    category: string;
    registeredOffice: string;
    paidUpCapitalLakhs: number | null;
    authorizedCapitalLakhs: number | null;
    principalActivity: string;
  };
  years: YearlyFinancialPoint[];
  allFilings: NormalizedFiling[];
  issues: DataIssue[];
  directors: CanonicalDirector[];
  summaryStats: {
    rawRecordCount: number;
    activeFilingCount: number;
    duplicateCount: number;
    supersededCount: number;
    yearCount: number;
    latestYear: string | null;
    latestRevenueLakhs: number | null;
    latestProfitLakhs: number | null;
    latestMarginPct: number | null;
    firstRevenueLakhs: number | null;
    cagrPct: number | null;
    issuesFixed: number;
    issuesReview: number;
    totalIssues: number;
  };
  executiveNarrative: string[];
}

export type CurrencyUnit = 'lakhs' | 'crores';
export type DataMode = 'reconciled' | 'raw';
