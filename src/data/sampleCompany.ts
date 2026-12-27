import { RawDataset, RawFiling } from '../types/filing';

/**
 * Illustrative made-up Indian private limited company dataset for demonstration.
 * Intentionally embeds real-world MCA filing data anomalies so the reconciliation
 * engine can detect, explain, and handle them transparently:
 *   1. Duplicate filing entry (FY 2021-22 AOC-4, same SRN R88210443)
 *   2. Mixed currency units (FY 2020-21 AOC-4 recorded in raw ₹ Rupees instead of Lakhs)
 *   3. Revised return superseding original (FY 2022-23 AOC-4 restated for warranty provision)
 *   4. Inconsistent date formats (YYYY-MM-DD, DD/MM/YYYY, DD-MMM-YYYY, YYYY/MM/DD)
 *   5. Chronologically impossible filing date (FY 2023-24 MGT-7 dated 18/02/2023)
 *   6. String-formatted numbers with currency symbols (FY 2024-25 "₹1,142.80 Lakh")
 *   7. Missing profit value (FY 2018-19 AOC-4 has profit: null)
 *   8. Director name variants (Rameshwar V. Kulkarni / R. V. Kulkarni / RAMESHWAR KULKARNI)
 *   9. Missing annual return filing (FY 2019-20 has no MGT-7)
 *  10. Overly long legal collateral note (FY 2021-22 CHG-1)
 */
export const SAMPLE_COMPANY_DATASET: RawDataset = {
  company: {
    name: 'Sahyadri Precision Components Private Limited',
    cin: 'U29299MH2018PTC314820',
    status: 'Active',
    incorporatedOn: '2018-04-12',
    roc: 'RoC Pune',
    category: 'Company limited by shares · Non-government',
    registeredOffice: 'Plot B-14, Chakan Industrial Area, Phase II, Pune, Maharashtra 410501',
    paidUpCapitalLakhs: 120,
    authorizedCapitalLakhs: 200,
    principalActivity: 'Manufacture of CNC-machined automotive valves and hydraulic fittings',
  },
  filings: [
    // --- FY 2018-19 ---
    {
      srn: 'G82914011',
      form: 'INC-20A',
      formTitle: 'Declaration for commencement of business',
      financialYear: 'FY 2018-19',
      filingDate: '2018-06-08',
      status: 'Approved',
      shareCapitalRaised: 25,
      summary: 'Initial promoter subscription deposited into current account; plant lease executed at Chakan.',
    },
    {
      srn: 'G91032480',
      form: 'DIR-12',
      formTitle: 'Particulars of appointment of directors',
      financialYear: 'FY 2018-19',
      filingDate: '12/04/2018',
      status: 'Approved',
      director: {
        din: '07428190',
        name: 'Rameshwar V. Kulkarni',
        designation: 'Managing Director',
        action: 'appointed',
      },
      summary: 'Founding managing director appointed upon incorporation.',
    },
    {
      srn: 'G91032481',
      form: 'DIR-12',
      formTitle: 'Particulars of appointment of directors',
      financialYear: 'FY 2018-19',
      filingDate: '12/04/2018',
      status: 'Approved',
      director: {
        din: '07428204',
        name: 'Meera Deshmukh',
        designation: 'Director',
        action: 'appointed',
      },
      summary: 'Co-founder overseeing finance and quality certification.',
    },
    {
      srn: 'H04512900',
      form: 'ADT-1',
      formTitle: 'Appointment of statutory auditor',
      financialYear: 'FY 2018-19',
      filingDate: '04-May-2018',
      status: 'Approved',
      summary: 'Appointed Joshi & Patwardhan LLP, Chartered Accountants, for a five-year term.',
    },
    {
      srn: 'H92104412',
      form: 'AOC-4',
      formTitle: 'Annual financial statements',
      financialYear: 'FY 2018-19',
      filingDate: '24/10/2019',
      status: 'Approved',
      currencyUnit: 'INR_LAKHS',
      revenue: 184.5,
      profit: null,
      netWorth: 36.2,
      borrowings: 14.0,
      summary: 'First full operating year supplying trial batches to two Pune Tier-1 OEMs.',
      notes: 'Profit after tax cell blank in scanned XBRL extract; verify against signed PDF balance sheet.',
    },
    {
      srn: 'H93881014',
      form: 'MGT-7',
      formTitle: 'Annual return',
      financialYear: 'FY 2018-19',
      filingDate: '2019-11-26',
      status: 'Approved',
      summary: 'Shareholding confirmed: 60% Rameshwar V. Kulkarni, 40% Meera Deshmukh. 14 employees.',
    },

    // --- FY 2019-20 ---
    {
      srn: 'R11904422',
      form: 'CHG-1',
      formTitle: 'Creation of charge',
      financialYear: 'FY 2019-20',
      filingDate: '19/08/2019',
      status: 'Approved',
      chargeAmount: 85,
      chargeHolder: 'State Bank of India',
      summary: 'Term loan secured for two 5-axis CNC turning centers.',
    },
    {
      srn: 'R34091218',
      form: 'PAS-3',
      formTitle: 'Return of allotment',
      financialYear: 'FY 2019-20',
      filingDate: '2020-01-14',
      status: 'Approved',
      shareCapitalRaised: 25,
      summary: 'Rights issue raised paid-up equity from ₹25 L to ₹50 L to fund tooling expansion.',
    },
    {
      srn: 'R64810923',
      form: 'AOC-4',
      formTitle: 'Annual financial statements',
      financialYear: 'FY 2019-20',
      filingDate: '28-Nov-2020',
      status: 'Approved',
      currencyUnit: 'INR_LAKHS',
      revenue: 468.2,
      profit: 34.6,
      netWorth: 95.8,
      borrowings: 82.5,
      summary: 'Commercial production ramped up across hydraulic valve lines; revenue more than doubled.',
    },
    // NOTE: Deliberately missing MGT-7 for FY 2019-20!

    // --- FY 2020-21 (Pandemic downturn + mixed INR unit trap) ---
    {
      srn: 'R74129804',
      form: 'DIR-12',
      formTitle: 'Particulars of change in director',
      financialYear: 'FY 2020-21',
      filingDate: '2020/09/22',
      status: 'Approved',
      director: {
        din: '07428190',
        name: 'R. V. Kulkarni',
        designation: 'Managing Director',
        action: 'redesignated',
      },
      summary: 'Re-appointed as Managing Director for a three-year term.',
    },
    {
      srn: 'T51290418',
      form: 'AOC-4',
      formTitle: 'Annual financial statements',
      financialYear: 'FY 2020-21',
      filingDate: '2021-10-29',
      status: 'Approved',
      currencyUnit: 'INR',
      // Deliberate unit mismatch: reported in raw Rupees instead of Lakhs!
      revenue: 41200000,
      profit: -1840000,
      netWorth: 77.4,
      borrowings: 96.0,
      summary: 'Lockdown halts reduced factory utilization to 58%; company posted its sole annual net loss.',
      notes: 'Source extract reported P&L line items in absolute INR instead of INR Lakhs.',
    },
    {
      srn: 'T53011482',
      form: 'MGT-7',
      formTitle: 'Annual return',
      financialYear: 'FY 2020-21',
      filingDate: '27/11/2021',
      status: 'Approved',
      summary: 'No changes in shareholding. Headcount held steady at 28 despite COVID disruptions.',
    },

    // --- FY 2021-22 (Recovery + duplicate SRN + very long legal note) ---
    {
      srn: 'T66210910',
      form: 'CHG-1',
      formTitle: 'Modification of charge',
      financialYear: 'FY 2021-22',
      filingDate: '2021-07-16',
      status: 'Approved',
      chargeAmount: 140,
      chargeHolder: 'HDFC Bank Limited',
      summary: 'Refinanced machinery term loan and added working capital limit for raw steel inventory.',
      notes:
        'First and exclusive hypothecation charge over all present and future movable plant and machinery, CNC machining centers, precision metrology instruments, coordinate measuring machines, electrical switchgear, backup diesel generators, raw material inventory comprising alloy steel rods, stainless steel billets, brass forgings, work-in-progress assemblies, finished automotive valves, book debts, trade receivables, and insurance proceeds arising therefrom located at Plot B-14, Chakan Industrial Area, Phase II, Pune, Maharashtra 410501, together with equitable mortgage over leasehold industrial land rights as recorded in Deed of Modification No. PN-CHK-2021-44918 registered with the Sub-Registrar Office, Khed, subject to customary negative lien covenants prohibiting disposal of core production assets exceeding ₹10,00,000 in aggregate per financial year without prior written consent of the secured lender.',
    },
    {
      srn: 'T71094452',
      form: 'DIR-12',
      formTitle: 'Particulars of appointment of directors',
      financialYear: 'FY 2021-22',
      filingDate: '15-Jan-2022',
      status: 'Approved',
      director: {
        din: '08914320',
        name: 'Vikramaditya Nair',
        designation: 'Whole-time Director',
        action: 'appointed',
      },
      summary: 'Former plant head inducted to board to lead export quality compliance (ISO/TS 16949).',
    },
    {
      srn: 'R88210443',
      form: 'AOC-4',
      formTitle: 'Annual financial statements',
      financialYear: 'FY 2021-22',
      filingDate: '2022-10-19',
      status: 'Approved',
      currencyUnit: 'INR_LAKHS',
      revenue: 564.8,
      profit: 49.2,
      netWorth: 126.6,
      borrowings: 132.0,
      summary: 'Auto demand rebounded sharply; company returned to profitability with 8.7% net margin.',
    },
    // Deliberate duplicate entry with identical SRN!
    {
      srn: 'R88210443',
      form: 'AOC-4',
      formTitle: 'Annual financial statements',
      financialYear: 'FY 2021-22',
      filingDate: '19/10/2022',
      status: 'Approved',
      currencyUnit: 'INR_LAKHS',
      revenue: 564.8,
      profit: 49.2,
      netWorth: 126.6,
      borrowings: 132.0,
      summary: 'Auto demand rebounded sharply; company returned to profitability with 8.7% net margin.',
      notes: 'Duplicate row from portal retry.',
    },
    {
      srn: 'R89401290',
      form: 'MGT-7',
      formTitle: 'Annual return',
      financialYear: 'FY 2021-22',
      filingDate: '22/11/2022',
      status: 'Approved',
      summary: 'Workforce grew to 41 full-time staff. Export orders contributed 12% of turnover.',
    },

    // --- FY 2022-23 (Equity infusion + revised AOC-4 override) ---
    {
      srn: 'F41289012',
      form: 'SH-7',
      formTitle: 'Alteration of share capital',
      financialYear: 'FY 2022-23',
      filingDate: '2022-06-30',
      status: 'Approved',
      shareCapitalRaised: 0,
      summary: 'Authorized share capital increased from ₹75 L to ₹200 L ahead of institutional angel round.',
    },
    {
      srn: 'F44901283',
      form: 'PAS-3',
      formTitle: 'Return of allotment',
      financialYear: 'FY 2022-23',
      filingDate: '2022-08-24',
      status: 'Approved',
      shareCapitalRaised: 70,
      summary: 'Allotted equity shares to angel syndicate and promoters; paid-up capital reached ₹120 L.',
    },
    {
      srn: 'F71029384',
      form: 'AOC-4',
      formTitle: 'Annual financial statements',
      financialYear: 'FY 2022-23',
      filingDate: '2023-10-18',
      status: 'Approved',
      revised: false,
      currencyUnit: 'INR_LAKHS',
      revenue: 685.0,
      profit: 74.2,
      netWorth: 270.8,
      borrowings: 118.4,
      summary: 'Initial FY 2022-23 filing prior to warranty provision restatement.',
    },
    // Deliberate revised filing superseding F71029384!
    {
      srn: 'F82940119',
      form: 'AOC-4',
      formTitle: 'Annual financial statements (Revised)',
      financialYear: 'FY 2022-23',
      filingDate: '2024-01-12',
      status: 'Approved',
      revised: true,
      supersedesSrn: 'F71029384',
      currencyUnit: 'INR_LAKHS',
      revenue: 662.4,
      profit: 61.8,
      netWorth: 258.4,
      borrowings: 118.4,
      summary: 'Restated accounts after statutory auditor adjusted revenue cut-off and product warranty reserve.',
      notes: 'Supersedes original SRN F71029384. Net delta: −₹22.6 L revenue, −₹12.4 L profit.',
    },
    {
      srn: 'F74920188',
      form: 'MGT-7',
      formTitle: 'Annual return',
      financialYear: 'FY 2022-23',
      filingDate: '2023/11/28',
      status: 'Approved',
      summary: 'New shareholder register updated following angel round; 54 employees.',
    },

    // --- FY 2023-24 (Auditor renewal + date anomaly + director variant) ---
    {
      srn: 'N12980412',
      form: 'ADT-1',
      formTitle: 'Re-appointment of statutory auditor',
      financialYear: 'FY 2023-24',
      filingDate: '2023-09-29',
      status: 'Approved',
      summary: 'Re-appointed Joshi & Patwardhan LLP for a second five-year audit cycle.',
    },
    {
      srn: 'N29018411',
      form: 'DIR-12',
      formTitle: 'Particulars of director cessation',
      financialYear: 'FY 2023-24',
      filingDate: '2023-12-05',
      status: 'Approved',
      director: {
        din: '08914320',
        name: 'Vikramaditya Nair',
        designation: 'Whole-time Director',
        action: 'resigned',
      },
      summary: 'Resigned due to personal relocation; operations transitioned to internal plant head.',
    },
    {
      srn: 'N41209831',
      form: 'DIR-12',
      formTitle: 'Particulars of change in director',
      financialYear: 'FY 2023-24',
      filingDate: '2024-02-14',
      status: 'Approved',
      director: {
        din: '07428190',
        name: 'RAMESHWAR KULKARNI',
        designation: 'Managing Director',
        action: 'redesignated',
      },
      summary: 'Extended Managing Director term through March 2028.',
    },
    {
      srn: 'N61294001',
      form: 'CHG-4',
      formTitle: 'Satisfaction of charge',
      financialYear: 'FY 2023-24',
      filingDate: '2024-03-19',
      status: 'Approved',
      chargeAmount: 85,
      chargeHolder: 'State Bank of India',
      summary: 'Earlier SBI term loan of ₹85 L repaid in full ahead of maturity.',
    },
    {
      srn: 'N82910422',
      form: 'AOC-4',
      formTitle: 'Annual financial statements',
      financialYear: 'FY 2023-24',
      filingDate: '2024-10-22',
      status: 'Approved',
      currencyUnit: 'INR_LAKHS',
      revenue: 894.6,
      profit: 92.4,
      netWorth: 350.8,
      borrowings: 92.0,
      summary: 'Secured long-term European Tier-2 supply contract; operating leverage pushed margin past 10%.',
    },
    // Deliberate chronologically impossible filing date (2023 instead of 2024)!
    {
      srn: 'N84012910',
      form: 'MGT-7',
      formTitle: 'Annual return',
      financialYear: 'FY 2023-24',
      filingDate: '18/02/2023',
      status: 'Approved',
      summary: 'Export share reached 24%. 68 employees across two machining shifts.',
      notes: 'Date entered as 18/02/2023 — precedes FY 2023-24 end date (31 Mar 2024).',
    },

    // --- FY 2024-25 (String currency numbers trap) ---
    {
      srn: 'AB1029481',
      form: 'DIR-12',
      formTitle: 'Particulars of appointment of directors',
      financialYear: 'FY 2024-25',
      filingDate: '2024-06-11',
      status: 'Approved',
      director: {
        din: '09412877',
        name: 'Ananya Gokhale',
        designation: 'Independent Director',
        action: 'appointed',
      },
      summary: 'Added independent non-executive director with automotive export governance experience.',
    },
    {
      srn: 'AB4910283',
      form: 'AOC-4',
      formTitle: 'Annual financial statements',
      financialYear: 'FY 2024-25',
      filingDate: '2025-10-16',
      status: 'Approved',
      currencyUnit: 'INR_LAKHS',
      // Deliberate string-formatted values with currency symbol and commas
      revenue: '₹1,142.80 Lakh',
      profit: '128.45',
      netWorth: '₹479.25',
      borrowings: 74.5,
      summary: 'Crossed ₹11 Cr annual revenue for the first time while trimming bank debt to ₹74.5 L.',
    },
    {
      srn: 'AB5019284',
      form: 'MGT-7',
      formTitle: 'Annual return',
      financialYear: 'FY 2024-25',
      filingDate: '2025-11-24',
      status: 'Approved',
      summary: 'Steady shareholding, 81 employees, zero statutory compliance defaults reported.',
    },
  ],
};

export const EMPTY_DATASET: RawDataset = {
  company: {
    name: 'Unnamed Entity',
    cin: 'Pending',
    status: 'No filings uploaded',
  },
  filings: [],
};

export const MALFORMED_JSON_STRING = `{
  "company": {
    "name": "Broken Export Private Limited",
    "cin": "U72900KA2021PTC140022"
  },
  "filings": [
    {
      "srn": "AB100293",
      "form": "AOC-4",
      "revenue": 310.5,
    }
  ]
`;

export const WRONG_SCHEMA_JSON_STRING = JSON.stringify(
  {
    reportTitle: 'Quarterly marketing metrics',
    generatedAt: '2026-03-01',
    metrics: [
      { channel: 'Email', clicks: 4120 },
      { channel: 'Search', clicks: 9810 },
    ],
  },
  null,
  2
);

export function buildLongDataset(): RawDataset {
  const filings: RawFiling[] = [];
  const startYear = 2010;
  const numYears = 15;
  let revenue = 95;
  let netWorth = 22;
  let borrowings = 30;
  let srnCounter = 100001;

  for (let i = 0; i < numYears; i++) {
    const y1 = startYear + i;
    const y2Short = String(y1 + 1).slice(2);
    const fy = `FY ${y1}-${y2Short}`;
    const isDip = y1 === 2015 || y1 === 2020;
    revenue = isDip ? revenue * 0.88 : revenue * (1.14 + (i % 3) * 0.04);
    const margin = isDip ? -0.03 : 0.075 + (i % 4) * 0.012;
    const profit = Number((revenue * margin).toFixed(2));
    const revRounded = Number(revenue.toFixed(2));
    netWorth = Number((netWorth + profit).toFixed(2));
    borrowings = Number(Math.max(12, borrowings + (i % 2 === 0 ? 18 : -9)).toFixed(2));

    // Standard annual forms
    filings.push({
      srn: `L${srnCounter++}`,
      form: 'AOC-4',
      formTitle: 'Annual financial statements',
      financialYear: fy,
      filingDate: `${y1 + 1}-10-${String(12 + (i % 15)).padStart(2, '0')}`,
      status: 'Approved',
      currencyUnit: 'INR_LAKHS',
      revenue: revRounded,
      profit,
      netWorth,
      borrowings,
      summary: `Audited financial statements for ${fy}. Revenue ${isDip ? 'contracted during cyclical slowdown' : 'expanded with new industrial customers'}.`,
    });

    if (y1 !== 2016) {
      filings.push({
        srn: `L${srnCounter++}`,
        form: 'MGT-7',
        formTitle: 'Annual return',
        financialYear: fy,
        filingDate: `${y1 + 1}-11-${String(14 + (i % 12)).padStart(2, '0')}`,
        status: 'Approved',
        summary: `Annual return filed covering shareholding register and ${18 + i * 7} employees.`,
      });
    }

    // Multiple operational filings per year to create ~160 rows
    const extraForms = [
      { form: 'DIR-12', title: 'Particulars of director change', summary: 'Routine board rotation / term renewal logged at RoC.' },
      { form: 'ADT-1', title: 'Appointment of statutory auditor', summary: 'Auditor engagement and consent notice confirmed.' },
      { form: 'CHG-1', title: 'Charge creation / modification', summary: 'Bank credit facility or machinery hypothecation updated.' },
      { form: 'DPT-3', title: 'Return of deposits', summary: 'Annual declaration of exempted borrowings and advances.' },
      { form: 'MSME-1', title: 'Half-yearly vendor payment return', summary: 'Disclosure of micro and small enterprise vendor dues.' },
      { form: 'PAS-3', title: 'Return of allotment', summary: 'Share allotment confirmation recorded with registrar.' },
      { form: 'SH-7', title: 'Notice of alteration of share capital', summary: 'Capital band adjustment approved by shareholders.' },
      { form: 'CHG-4', title: 'Satisfaction of charge', summary: 'Closure filing after full repayment of facility.' },
    ];

    for (let j = 0; j < 8 + (i % 3); j++) {
      const pick = extraForms[(i + j) % extraForms.length];
      const month = String(1 + ((j * 2 + i) % 12)).padStart(2, '0');
      const day = String(3 + ((j * 5 + i) % 24)).padStart(2, '0');
      filings.push({
        srn: `L${srnCounter++}`,
        form: pick.form,
        formTitle: pick.title,
        financialYear: fy,
        filingDate: `${y1}-${month}-${day}`,
        status: 'Approved',
        summary: `${pick.summary} Reference cycle ${fy} entry #${j + 1}.`,
        notes:
          j === 2 && i % 4 === 0
            ? 'Extended compliance note: ' +
              'Verified against board resolution minutes, statutory registers maintained at registered office, and corresponding challan acknowledgements archived for audit inspection. '.repeat(
                5
              )
            : undefined,
      });
    }
  }

  return {
    company: {
      name: 'Deccan Industrial Assemblies Private Limited',
      cin: 'U28990PN2010PTC136402',
      status: 'Active',
      incorporatedOn: '2010-03-19',
      roc: 'RoC Pune',
      category: 'Company limited by shares · Non-government',
      registeredOffice: 'MIDC Bhosari, Sector 7, Pune, Maharashtra 411026',
      paidUpCapitalLakhs: 450,
      authorizedCapitalLakhs: 600,
      principalActivity: 'Precision sheet metal stamping and industrial enclosures (stress-test dataset)',
    },
    filings,
  };
}
