/**
 * AB I visual-identity constants, measured from Hem's reference photos
 * R02 (front) and R03 (oblique). Single source of truth for the hero model
 * and its tests — if a photo shows it differently, change it here.
 */
export const AB1 = {
  /** Facade lettering on the portico fascia (R02/R03). NOT "Academic Block I". */
  facadeLettering: 'AMRITA VISHWA VIDYAPEETHAM',
  /** Map/directory label stays the building name. */
  mapLabel: 'Academic Block I',
  /** Dark bronze finials along the main ridge (R02: 3 left, apex, 3 right). */
  ridgeFinials: 7,
  /** Grouped dark portico columns, left + right clusters (R02). */
  porticoColumnsPerSide: 3,
  /** Tall white columns on each side bay (R02/R03). */
  sideBayColumnsPerSide: 2,
  /** Top-floor glazing grid, square panes (R02: ~14 across, 4 rows). */
  glazingCols: 14,
  glazingRows: 4,
  /** Brown-framed openings low in the middle of the glazing (R02). */
  glazingBrownOpenings: 4,
  /** Wing storeys visible in R03 (ground + 3). */
  wingStoreys: 4,
  colors: {
    roofTile: '#c8502e', // red-orange tile (R02/R03), brighter than v3
    roofTileDark: '#a83e22',
    centreWhite: '#faf7f0',
    wingCream: '#f6ead2',
    wingPeach: '#e8a87c',
    wingTrim: '#d98d63',
    columnDark: '#2e2c2c',
    finialBronze: '#3a2c20',
    statueWhite: '#f4f6f4',
    hedge: '#2c5a30',
    kerbBlack: '#232323',
    kerbWhite: '#e9e6da',
    wetAsphalt: '#33373a',
  },
} as const;

/** Serif lettering with larger initial capitals, as painted on the fascia. */
export function letteringRuns(text: string = AB1.facadeLettering): { text: string; initial: boolean }[] {
  return text.split(' ').flatMap((word, i) => [
    ...(i > 0 ? [{ text: '  ', initial: false }] : []),
    { text: word.charAt(0), initial: true },
    { text: word.slice(1), initial: false },
  ]);
}
