/**
 * One code base, two apps:
 *  - "region" (default build): Region VI consolidation, made of the Regional Office and the
 *    Schools Division Offices.
 *  - "funds" (`vite build --mode funds`): the Regional Office's own consolidation, made of its
 *    funds (Regular, Provident, RELC, Trust, and any fund added in Settings).
 * The two apps are built and installed separately and keep separate saved data.
 */
export const IS_FUNDS_APP = import.meta.env.MODE === 'funds';

type Words = {
  /** what one reporting unit is called: office / fund */
  unit: string;
  Unit: string;
  units: string;
  Units: string;
  singleReport: string;
  singleReportHint: string;
  consolidated: string;
  consolidatedHint: string;
  /** "Region VI" / "Regional Office VI": shown before the fiscal year on whole-group pages */
  groupName: string;
  compare: string;
  compareHint: string;
  statusHint: string;
  brandTitle: string;
  brandSubtitle: string;
  appName: string;
  /** what a consolidated report covers, in a sentence */
  consolidatedCovers: string;
};

export const W: Words = IS_FUNDS_APP
  ? {
      unit: 'fund',
      Unit: 'Fund',
      units: 'funds',
      Units: 'Funds',
      singleReport: 'Single Fund Report',
      singleReportHint: "One fund's statements",
      consolidated: 'Regional Office Consolidated',
      consolidatedHint: 'All funds added together',
      groupName: 'Regional Office VI',
      compare: 'Compare Funds Table',
      compareHint: 'See every fund side by side',
      statusHint: 'Which funds are done',
      brandTitle: 'DepEd RO VI',
      brandSubtitle: 'RO Consolidation',
      appName: 'DepEd Regional Office (RO) Consolidation App',
      consolidatedCovers: 'every fund of Regional Office VI',
    }
  : {
      unit: 'office',
      Unit: 'Office',
      units: 'offices',
      Units: 'Offices',
      singleReport: 'Single Office Report',
      singleReportHint: "One office's statements",
      consolidated: 'Region VI Consolidated',
      consolidatedHint: 'All offices added together',
      groupName: 'Region VI',
      compare: 'Compare Offices Table',
      compareHint: 'See every office side by side',
      statusHint: 'Which offices are done',
      brandTitle: 'DepEd Region VI',
      brandSubtitle: 'Regional Consolidation',
      appName: 'DepEd Regional Consolidation App',
      consolidatedCovers: 'every office (Regional Office VI and all Schools Division Offices)',
    };

/**
 * Wording helper for screen text written for the region app ("office", "division",
 * "Region VI"). In the funds app it says "fund" instead; in the region app the text is
 * returned unchanged.
 */
const FUND_WORDING: [RegExp, string][] = [
  [/Regional Office VI and (?:all|every) Schools Division Offices?/g, 'all funds of Regional Office VI'],
  [/Regional Office VI and every Schools Division Office/g, 'all funds of Regional Office VI'],
  [/All Region VI Offices/g, 'All Funds'],
  [/Region VI Consolidated/g, 'Regional Office Consolidated'],
  [/Consolidated Region VI/g, 'Regional Office VI'],
  [/the whole region/g, 'all funds'],
  [/the region's/g, "the Regional Office's"],
  [/Region VI/g, 'Regional Office VI'],
  [/Schools Division Offices?/g, 'Funds'],
  [/(?<!Regional )\bOffices\b/g, 'Funds'],
  [/(?<!Regional )\boffices\b/g, 'funds'],
  [/(?<!Regional )\bOffice\b/g, 'Fund'],
  [/(?<!Regional )\boffice\b/g, 'fund'],
  [/\bDivisions\b/g, 'Funds'],
  [/\bdivisions\b/g, 'funds'],
  [/\bDivision\b/g, 'Fund'],
  [/\bdivision\b/g, 'fund'],
];

export function tw(text: string): string {
  if (!IS_FUNDS_APP) return text;
  let out = text;
  for (const [re, to] of FUND_WORDING) out = out.replace(re, to);
  return out;
}
