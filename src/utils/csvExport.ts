const FORMULA_PREFIX_REGEX = /^[\s]*[=+\-@\t\r]/;
const DIRECT_DANGEROUS_CHARS = new Set(['=', '+', '-', '@', '\t', '\r']);

export type CsvCellInput = string | number | boolean | null | undefined;

/**
 * Escapes potential spreadsheet formula injection payloads (`=`, `+`, `-`, `@`, tab, CR)
 * and safely formats values according to RFC 4180 CSV quoting rules.
 */
export function sanitizeCsvCell(value: CsvCellInput): string {
  if (value === null || value === undefined) {
    return '';
  }

  let text = String(value);

  if (text.length > 0 && (DIRECT_DANGEROUS_CHARS.has(text[0]) || FORMULA_PREFIX_REGEX.test(text))) {
    text = `'${text}`;
  }

  const needsQuoting =
    text.includes('"') || text.includes(',') || text.includes('\n') || text.includes('\r');

  if (!needsQuoting) {
    return text;
  }

  return `"${text.replaceAll('"', '""')}"`;
}

export function buildCsvContent(headers: string[], rows: CsvCellInput[][]): string {
  const lines: string[] = [];
  lines.push(headers.map((header) => sanitizeCsvCell(header)).join(','));

  for (const row of rows) {
    lines.push(row.map((cell) => sanitizeCsvCell(cell)).join(','));
  }

  return lines.join('\r\n');
}

export function sanitizeCsvFilename(rawName: string): string {
  const cleaned = rawName
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const withExt = cleaned.endsWith('.csv') ? cleaned : `${cleaned || 'report'}.csv`;
  return withExt;
}

/**
 * Triggers a UTF-8 BOM CSV file download without using window.open().
 */
export function downloadCsvFile(filename: string, csvContent: string): void {
  const safeFilename = sanitizeCsvFilename(filename);
  const blob = new Blob([`\uFEFF${csvContent}`], { type: 'text/csv;charset=utf-8;' });
  const objectUrl = URL.createObjectURL(blob);

  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.setAttribute('download', safeFilename);
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);

  window.setTimeout(() => {
    URL.revokeObjectURL(objectUrl);
  }, 1000);
}
