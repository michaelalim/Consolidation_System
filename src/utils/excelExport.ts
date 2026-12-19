import * as XLSX from 'xlsx';
import { announceDownload } from '../components/DownloadNotice';

export type ExcelHorizontalAlign = 'left' | 'center' | 'right' | 'centerContinuous';
export type ExcelOrientation = 'portrait' | 'landscape';

export interface ExcelCellSpec {
  value: string | number;
  /** Excel formula without the leading "="; value is kept as the shown (cached) result. */
  formula?: string;
  isNumber?: boolean;
  numFmt?: string;
  bold?: boolean;
  italic?: boolean;
  fontSize?: number;
  align?: ExcelHorizontalAlign;
  vertical?: 'top' | 'center' | 'bottom';
  wrapText?: boolean;
  indent?: number;
  topBorder?: 'thin';
  bottomBorder?: 'thin' | 'double';
  allThinBorders?: boolean;
  fillGray?: boolean;
}

export interface ExcelColumnSpec {
  wch: number;
}

export interface ExcelMergeSpec {
  startRow: number;
  startCol: number;
  endRow: number;
  endCol: number;
}

export interface ExcelFreezeSpec {
  /** Number of top rows to freeze (1-based count, i.e., row index + 1) */
  row: number;
  /** Number of left columns to freeze (1-based count, e.g. 1 freezes Column A) */
  col: number;
}

export interface ExcelMarginsSpec {
  left?: number;
  right?: number;
  top?: number;
  bottom?: number;
  header?: number;
  footer?: number;
}

export interface ExportA4SheetSpec {
  sheetName: string;
  rows: (ExcelCellSpec | string | number | null | undefined)[][];
  columns: ExcelColumnSpec[];
  rowHeights?: (number | undefined)[];
  merges?: ExcelMergeSpec[];
  orientation?: ExcelOrientation;
  defaultRowHeight?: number;
  fitToWidth?: number;
  fitToHeight?: number;
  margins?: ExcelMarginsSpec;
  showGridLines?: boolean;
  freeze?: ExcelFreezeSpec;
}

export interface ExportA4ExcelOptions extends ExportA4SheetSpec {
  fileName: string;
  fontFamily?: 'Times New Roman' | 'Calibri';
}

export interface ExportA4MultiSheetOptions {
  fileName: string;
  fontFamily?: 'Times New Roman' | 'Calibri';
  sheets: ExportA4SheetSpec[];
}

const ACCOUNTING_NUM_FMT = '#,##0.00;(#,##0.00);"-"';

const escapeXml = (str: string): string =>
  str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

/** Times New Roman advance widths (thousandths of an em) for common characters. */
const TIMES_WIDTHS: Record<string, number> = (() => {
  const w: Record<string, number> = { ' ': 250 };
  const set = (chars: string, width: number) => chars.split('').forEach((c) => (w[c] = width));
  set('abdghknopquvxy0123456789', 500);
  set('cez', 444);
  set('fr-()', 333);
  set('ijlt/;:', 278);
  set('s', 389);
  set('m&', 778);
  set('w', 722);
  set(',.', 250);
  set('ACDGHKNOQUVXY', 722);
  set('BR', 667);
  set('EL TZ'.replace(' ', ''), 611);
  set('FPS', 556);
  set('IJ', 333);
  set('M', 889);
  set('W', 944);
  return w;
})();

/** Width of a piece of text in "0"-digit units (a digit is 500/1000 em). */
const textUnits = (text: string): number => {
  let total = 0;
  for (const ch of text) total += TIMES_WIDTHS[ch] ?? 500;
  return total / 500;
};

/** How many lines a label takes when wrapped word by word into the given width. */
const countWrappedLines = (text: string, widthUnits: number): number => {
  if (!text) return 1;
  const space = textUnits(' ');
  let lines = 1;
  let lineWidth = 0;
  text.split(/\s+/).forEach((word) => {
    const w = textUnits(word);
    if (lineWidth === 0) {
      // A word longer than the whole line breaks across lines.
      lines += Math.max(0, Math.ceil(w / widthUnits) - 1);
      lineWidth = w > widthUnits ? w % widthUnits : w;
    } else if (lineWidth + space + w <= widthUnits) {
      lineWidth += space + w;
    } else {
      lines += 1;
      lineWidth = w;
    }
  });
  return lines;
};

/**
 * Estimates the rendered row height in points (hpt) so wrapped multi-line labels
 * never get clipped inside fixed-width A4 Excel columns.
 */
export const estimateRowHeightPt = (
  row: (ExcelCellSpec | string | number | null | undefined)[],
  columns: ExcelColumnSpec[],
  merges: ExcelMergeSpec[] = [],
  rowIndex: number,
  basePt = 19
): number => {
  let maxLines = 1;
  let maxFontSize = 11;

  row.forEach((rawCell, colIdx) => {
    if (rawCell === null || rawCell === undefined) return;
    const spec: ExcelCellSpec =
      typeof rawCell === 'object' ? rawCell : { value: rawCell };
    if (spec.fontSize && spec.fontSize > maxFontSize) {
      maxFontSize = spec.fontSize;
    }
    if (typeof spec.value !== 'string' || !spec.value.trim()) return;

    // Determine effective column width including horizontal merges or centerContinuous spans
    let effectiveWch = columns[colIdx]?.wch ?? 18;
    const merge = merges.find(
      (m) =>
        rowIndex >= m.startRow &&
        rowIndex <= m.endRow &&
        colIdx === m.startCol &&
        m.endCol > m.startCol
    );
    if (merge) {
      effectiveWch = 0;
      for (let c = merge.startCol; c <= merge.endCol; c++) {
        effectiveWch += columns[c]?.wch ?? 14;
      }
    } else if (spec.align === 'centerContinuous') {
      effectiveWch = 0;
      for (let c = colIdx; c < columns.length; c++) {
        const peer = row[c];
        const peerAlign =
          peer && typeof peer === 'object' ? peer.align : undefined;
        if (c === colIdx || peerAlign === 'centerContinuous') {
          effectiveWch += columns[c]?.wch ?? 14;
        } else {
          break;
        }
      }
    }

    // Wrap the text word by word, the way Excel does, using Times New Roman letter widths.
    // Column widths are in "0"-digit units (half an em); an indent step is about 1.5 of them,
    // and Excel keeps roughly one unit of padding inside the cell.
    const indentUnits = (spec.indent ?? 0) * 1.5;
    // SheetJS writes a "wch" column about 1.25 times as wide in Excel's own width units.
    const usableUnits = Math.max(6, effectiveWch * 1.25 - indentUnits - 1);
    const boldFactor = spec.bold ? 1.07 : 1;

    let totalLinesForCell = 0;
    spec.value.split(/\r?\n/).forEach((segment) => {
      totalLinesForCell += countWrappedLines(segment.trim(), usableUnits / boldFactor);
    });
    // A cell merged down over several rows shares its lines among them.
    const tall = merges.find(
      (m) => m.startRow === rowIndex && m.startCol === colIdx && m.endRow > m.startRow
    );
    if (tall) totalLinesForCell = Math.ceil(totalLinesForCell / (tall.endRow - tall.startRow + 1));

    if (totalLinesForCell > maxLines) {
      maxLines = totalLinesForCell;
    }
  });

  const lineLeading = maxFontSize >= 12 ? 16 : 15;
  // One line = one ordinary row; extra padding only once a label wraps.
  const computed = Math.ceil(maxLines * lineLeading + (maxLines > 1 ? 4 : 0));
  return Math.max(basePt, computed);
};

interface StyleRegistry {
  fontKeyToId: Map<string, number>;
  fontsXml: string[];
  borderKeyToId: Map<string, number>;
  bordersXml: string[];
  xfKeyToId: Map<string, number>;
  xfsXml: string[];
}

const createStyleRegistry = (fontFamily: 'Times New Roman' | 'Calibri'): StyleRegistry => {
  const reg: StyleRegistry = {
    fontKeyToId: new Map(),
    fontsXml: [],
    borderKeyToId: new Map(),
    bordersXml: [],
    xfKeyToId: new Map(),
    xfsXml: [],
  };

  // Default font 0
  const defaultFontKey = `${fontFamily}|11|0|0`;
  reg.fontKeyToId.set(defaultFontKey, 0);
  reg.fontsXml.push(
    `<font><sz val="11"/><color theme="1"/><name val="${escapeXml(fontFamily)}"/></font>`
  );

  // Default border 0
  const defaultBorderKey = 'none';
  reg.borderKeyToId.set(defaultBorderKey, 0);
  reg.bordersXml.push('<border><left/><right/><top/><bottom/><diagonal/></border>');

  // Default xf 0
  reg.xfKeyToId.set('default', 0);
  reg.xfsXml.push('<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>');

  return reg;
};

const getFontId = (
  reg: StyleRegistry,
  fontFamily: 'Times New Roman' | 'Calibri',
  size: number,
  bold: boolean,
  italic: boolean
): number => {
  const key = `${fontFamily}|${size}|${bold ? 1 : 0}|${italic ? 1 : 0}`;
  const existing = reg.fontKeyToId.get(key);
  if (existing !== undefined) return existing;
  const id = reg.fontsXml.length;
  reg.fontKeyToId.set(key, id);
  reg.fontsXml.push(
    `<font>${bold ? '<b/>' : ''}${italic ? '<i/>' : ''}<sz val="${size}"/><color theme="1"/><name val="${escapeXml(
      fontFamily
    )}"/></font>`
  );
  return id;
};

const getBorderId = (
  reg: StyleRegistry,
  top?: 'thin',
  bottom?: 'thin' | 'double',
  allThin?: boolean
): number => {
  const key = allThin
    ? 'all-thin'
    : `${top || ''}|${bottom || ''}`;
  if (key === '|') return 0;
  const existing = reg.borderKeyToId.get(key);
  if (existing !== undefined) return existing;
  const id = reg.bordersXml.length;
  reg.borderKeyToId.set(key, id);

  if (allThin) {
    reg.bordersXml.push(
      '<border><left style="thin"><color auto="1"/></left><right style="thin"><color auto="1"/></right><top style="thin"><color auto="1"/></top><bottom style="thin"><color auto="1"/></bottom><diagonal/></border>'
    );
  } else {
    const topXml = top ? `<top style="${top}"><color auto="1"/></top>` : '<top/>';
    const bottomXml = bottom ? `<bottom style="${bottom}"><color auto="1"/></bottom>` : '<bottom/>';
    reg.bordersXml.push(`<border><left/><right/>${topXml}${bottomXml}<diagonal/></border>`);
  }
  return id;
};

const getStyleIndex = (
  reg: StyleRegistry,
  fontFamily: 'Times New Roman' | 'Calibri',
  spec: ExcelCellSpec
): number => {
  const fontSize = spec.fontSize ?? 11;
  const bold = Boolean(spec.bold);
  const italic = Boolean(spec.italic);
  const fontId = getFontId(reg, fontFamily, fontSize, bold, italic);
  const borderId = getBorderId(reg, spec.topBorder, spec.bottomBorder, spec.allThinBorders);
  const fillId = spec.fillGray ? 2 : 0;
  const numFmtId = spec.isNumber ? 164 : 0;
  const align = spec.align ?? (spec.isNumber ? 'right' : 'left');
  const vertical = spec.vertical ?? 'center';
  const wrapText = spec.wrapText !== false;
  const indent = spec.indent && spec.indent > 0 && align === 'left' ? spec.indent : 0;

  const xfKey = `${numFmtId}|${fontId}|${fillId}|${borderId}|${align}|${vertical}|${
    wrapText ? 1 : 0
  }|${indent}`;
  const existing = reg.xfKeyToId.get(xfKey);
  if (existing !== undefined) return existing;

  const id = reg.xfsXml.length;
  reg.xfKeyToId.set(xfKey, id);

  const alignAttrs = [
    `horizontal="${align}"`,
    `vertical="${vertical}"`,
    wrapText ? 'wrapText="1"' : '',
    indent > 0 ? `indent="${indent}"` : '',
  ]
    .filter(Boolean)
    .join(' ');

  reg.xfsXml.push(
    `<xf numFmtId="${numFmtId}" fontId="${fontId}" fillId="${fillId}" borderId="${borderId}" xfId="0"${
      numFmtId > 0 ? ' applyNumberFormat="1"' : ''
    }${fontId > 0 ? ' applyFont="1"' : ''}${fillId > 0 ? ' applyFill="1"' : ''}${
      borderId > 0 ? ' applyBorder="1"' : ''
    } applyAlignment="1"><alignment ${alignAttrs}/></xf>`
  );
  return id;
};

const buildStylesXml = (reg: StyleRegistry): string => {
  return (
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
    `<numFmts count="1"><numFmt numFmtId="164" formatCode="${escapeXml(ACCOUNTING_NUM_FMT)}"/></numFmts>` +
    `<fonts count="${reg.fontsXml.length}">${reg.fontsXml.join('')}</fonts>` +
    `<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF1F5F9"/><bgColor indexed="64"/></patternFill></fill></fills>` +
    `<borders count="${reg.bordersXml.length}">${reg.bordersXml.join('')}</borders>` +
    `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>` +
    `<cellXfs count="${reg.xfsXml.length}">${reg.xfsXml.join('')}</cellXfs>` +
    `<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>` +
    `</styleSheet>`
  );
};

const sanitizeUniqueSheetName = (rawName: string, usedNames: Set<string>): string => {
  const base =
    (rawName || 'Financial Statement')
      .replace(/[\\/?*[\]:]/g, ' ')
      .trim()
      .slice(0, 31) || 'Sheet';
  let candidate = base;
  let counter = 2;
  while (usedNames.has(candidate.toLowerCase())) {
    const suffix = ` (${counter})`;
    candidate = `${base.slice(0, 31 - suffix.length)}${suffix}`;
    counter++;
  }
  usedNames.add(candidate.toLowerCase());
  return candidate;
};

const buildSheetViewsXml = (
  sheetIdx: number,
  showGridLines: boolean,
  freeze?: ExcelFreezeSpec
): string => {
  const gridAttr = showGridLines ? '' : ' showGridLines="0"';
  const tabAttr = sheetIdx === 0 ? ' tabSelected="1"' : '';

  if (freeze && (freeze.row > 0 || freeze.col > 0)) {
    const xSplit = Math.max(0, freeze.col);
    const ySplit = Math.max(0, freeze.row);
    const topLeftCell = XLSX.utils.encode_cell({ r: ySplit, c: xSplit });
    const activePane =
      xSplit > 0 && ySplit > 0
        ? 'bottomRight'
        : ySplit > 0
        ? 'bottomLeft'
        : 'topRight';
    const paneAttrs = [
      xSplit > 0 ? `xSplit="${xSplit}"` : '',
      ySplit > 0 ? `ySplit="${ySplit}"` : '',
      `topLeftCell="${topLeftCell}"`,
      `activePane="${activePane}"`,
      'state="frozen"',
    ]
      .filter(Boolean)
      .join(' ');
    return `<sheetViews><sheetView${gridAttr}${tabAttr} workbookViewId="0"><pane ${paneAttrs}/><selection pane="${activePane}" activeCell="${topLeftCell}" sqref="${topLeftCell}"/></sheetView></sheetViews>`;
  }

  return `<sheetViews><sheetView${gridAttr}${tabAttr} workbookViewId="0"/></sheetViews>`;
};

/**
 * Generates and downloads a single- or multi-sheet .xlsx workbook with explicit column widths,
 * explicit row heights, accounting number formats, borders, no gridlines by default,
 * frozen header/line-item panes, and A4 paper print configuration (`paperSize="9"`).
 */
export const exportA4ExcelMultiSheetWorkbook = ({
  fileName,
  fontFamily = 'Times New Roman',
  sheets,
}: ExportA4MultiSheetOptions): void => {
  if (sheets.length === 0) return;

  const registry = createStyleRegistry(fontFamily);
  const wb = XLSX.utils.book_new();
  const usedNames = new Set<string>();
  const sheetStyleGrids: Record<string, number>[] = [];

  sheets.forEach((sheetSpec) => {
    const {
      sheetName,
      rows,
      columns,
      rowHeights,
      merges = [],
      defaultRowHeight = 19,
      margins,
    } = sheetSpec;

    const safeSheetName = sanitizeUniqueSheetName(sheetName, usedNames);
    const styleGrid: Record<string, number> = {};

    const aoa: (string | number | null)[][] = rows.map((row, rIdx) => {
      const outRow: (string | number | null)[] = new Array(columns.length).fill(null);
      row.forEach((rawCell, cIdx) => {
        if (rawCell === null || rawCell === undefined) return;
        const spec: ExcelCellSpec =
          typeof rawCell === 'object'
            ? rawCell
            : {
                value: rawCell,
                isNumber: typeof rawCell === 'number',
              };

        const isNumeric = spec.isNumber ?? typeof spec.value === 'number';
        const normalizedSpec: ExcelCellSpec = {
          ...spec,
          isNumber: isNumeric,
        };
        outRow[cIdx] = spec.value;
        const addr = XLSX.utils.encode_cell({ r: rIdx, c: cIdx });
        styleGrid[addr] = getStyleIndex(registry, fontFamily, normalizedSpec);
      });
      return outRow;
    });

    const ws = XLSX.utils.aoa_to_sheet(aoa);

    // Formulas (totals and links between sheets); the computed amount stays as the cached value.
    rows.forEach((row, rIdx) => {
      row.forEach((rawCell, cIdx) => {
        if (!rawCell || typeof rawCell !== 'object' || !rawCell.formula) return;
        const addr = XLSX.utils.encode_cell({ r: rIdx, c: cIdx });
        if (ws[addr]) ws[addr].f = rawCell.formula;
      });
    });

    // Explicit column widths (wch + wpx)
    ws['!cols'] = columns.map((col) => ({
      wch: col.wch,
      wpx: Math.round(col.wch * 7.5),
    }));

    // Explicit row heights (guarantee minimum height + auto-expand for wrapped lines)
    ws['!rows'] = rows.map((row, rIdx) => {
      const explicit = rowHeights?.[rIdx];
      const hpt =
        row.length === 0
          ? explicit ?? 11
          : Math.max(
              explicit ?? 0,
              estimateRowHeightPt(row, columns, merges, rIdx, defaultRowHeight)
            );
      // Points only: given pixels too, the writer stores the pixel number as points
      // and every row comes out a third taller than intended.
      return { hpt };
    });

    // Merges + style propagation across merged regions
    if (merges.length > 0) {
      ws['!merges'] = merges.map((m) => ({
        s: { r: m.startRow, c: m.startCol },
        e: { r: m.endRow, c: m.endCol },
      }));
      merges.forEach((m) => {
        const topLeftAddr = XLSX.utils.encode_cell({ r: m.startRow, c: m.startCol });
        const topLeftStyle = styleGrid[topLeftAddr];
        if (topLeftStyle !== undefined) {
          for (let r = m.startRow; r <= m.endRow; r++) {
            for (let c = m.startCol; c <= m.endCol; c++) {
              const addr = XLSX.utils.encode_cell({ r, c });
              if (styleGrid[addr] === undefined) {
                styleGrid[addr] = topLeftStyle;
                if (!ws[addr]) {
                  ws[addr] = { t: 's', v: '' };
                }
              }
            }
          }
        }
      });
    }

    // Default A4 margins (inches)
    ws['!margins'] = {
      left: margins?.left ?? 0.45,
      right: margins?.right ?? 0.45,
      top: margins?.top ?? 0.5,
      bottom: margins?.bottom ?? 0.5,
      header: margins?.header ?? 0.25,
      footer: margins?.footer ?? 0.25,
    };

    sheetStyleGrids.push(styleGrid);
    XLSX.utils.book_append_sheet(wb, ws, safeSheetName);
  });

  const rawBuffer = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
  const cfb = XLSX.CFB.read(new Uint8Array(rawBuffer), { type: 'array' });

  // Inject shared styles.xml
  const stylesEntry = XLSX.CFB.find(cfb, '/xl/styles.xml');
  if (stylesEntry) {
    const encodedStyles = new TextEncoder().encode(buildStylesXml(registry));
    stylesEntry.content = encodedStyles;
    stylesEntry.size = encodedStyles.length;
  }

  // Inject styles, sheetViews (no gridlines + freeze panes), fitToPage, and A4 pageSetup per sheet
  sheets.forEach((sheetSpec, idx) => {
    const sheetEntry = XLSX.CFB.find(cfb, `/xl/worksheets/sheet${idx + 1}.xml`);
    if (!sheetEntry) return;

    const styleGrid = sheetStyleGrids[idx];
    const orientation = sheetSpec.orientation ?? 'portrait';
    const fitToWidth = sheetSpec.fitToWidth ?? 1;
    const fitToHeight = sheetSpec.fitToHeight ?? 0;
    const showGridLines = sheetSpec.showGridLines ?? false;

    let sheetXml = new TextDecoder().decode(sheetEntry.content);

    // Apply cell style index s="..."
    sheetXml = sheetXml.replace(
      /<c r="([A-Z]+\d+)"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g,
      (fullMatch, addr: string, attrs: string, inner: string | undefined) => {
        const sIdx = styleGrid[addr];
        if (sIdx === undefined) return fullMatch;
        const cleanedAttrs = attrs.replace(/\s+s="\d+"/, '');
        const newAttrs = `${cleanedAttrs} s="${sIdx}"`;
        if (inner === undefined) {
          return `<c r="${addr}"${newAttrs}/>`;
        }
        return `<c r="${addr}"${newAttrs}>${inner}</c>`;
      }
    );

    // Enable fitToPage in sheetPr
    if (sheetXml.includes('<sheetPr')) {
      if (!sheetXml.includes('<pageSetUpPr')) {
        sheetXml = sheetXml.replace(
          /<sheetPr([^>]*)>/,
          '<sheetPr$1><pageSetUpPr fitToPage="1"/>'
        );
      }
    } else {
      sheetXml = sheetXml.replace(
        '<dimension ',
        '<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><dimension '
      );
    }

    // Configure sheetViews (showGridLines="0" by default + freeze panes)
    const sheetViewsXml = buildSheetViewsXml(idx, showGridLines, sheetSpec.freeze);
    if (/<sheetViews>[\s\S]*?<\/sheetViews>/.test(sheetXml)) {
      sheetXml = sheetXml.replace(/<sheetViews>[\s\S]*?<\/sheetViews>/, sheetViewsXml);
    } else if (sheetXml.includes('<sheetFormatPr')) {
      sheetXml = sheetXml.replace('<sheetFormatPr', `${sheetViewsXml}<sheetFormatPr`);
    } else if (sheetXml.includes('<cols')) {
      sheetXml = sheetXml.replace('<cols', `${sheetViewsXml}<cols`);
    } else {
      sheetXml = sheetXml.replace('<sheetData', `${sheetViewsXml}<sheetData`);
    }

    // Add printOptions (center horizontally on A4) and pageSetup (paperSize="9" = A4)
    const printAndPageSetupXml =
      `<printOptions horizontalCentered="1"/>` +
      `<pageSetup paperSize="9" orientation="${orientation}" fitToWidth="${fitToWidth}" fitToHeight="${fitToHeight}"/>`;

    if (/<pageMargins[^>]*\/>/.test(sheetXml)) {
      sheetXml = sheetXml.replace(
        /(<pageMargins[^>]*\/>)/,
        `<printOptions horizontalCentered="1"/>$1<pageSetup paperSize="9" orientation="${orientation}" fitToWidth="${fitToWidth}" fitToHeight="${fitToHeight}"/>`
      );
    } else if (sheetXml.includes('<ignoredErrors')) {
      sheetXml = sheetXml.replace('<ignoredErrors', `${printAndPageSetupXml}<ignoredErrors`);
    } else {
      sheetXml = sheetXml.replace('</worksheet>', `${printAndPageSetupXml}</worksheet>`);
    }

    const encodedSheet = new TextEncoder().encode(sheetXml);
    sheetEntry.content = encodedSheet;
    sheetEntry.size = encodedSheet.length;
  });

  const finalOut = XLSX.CFB.write(cfb, { type: 'array', fileType: 'zip' });
  const blob = new Blob([new Uint8Array(finalOut)], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName.endsWith('.xlsx') ? fileName : `${fileName}.xlsx`;
  document.body.appendChild(link);
  link.click();
  announceDownload(link.download);
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

/**
 * Single-sheet convenience wrapper preserving the original API.
 */
export const exportA4ExcelWorkbook = ({
  fileName,
  fontFamily = 'Times New Roman',
  ...sheetSpec
}: ExportA4ExcelOptions): void => {
  exportA4ExcelMultiSheetWorkbook({
    fileName,
    fontFamily,
    sheets: [sheetSpec],
  });
};
