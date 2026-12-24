// Without a BOM, Excel on Japanese Windows reads the file as Shift-JIS. Characters
// such as "₂" or "—" then swallow the following comma, quote or newline, which
// shifts columns and merges rows.
const UTF8_BOM = "\uFEFF";

export function csvEscape(value: string) {
  // Tabs usually come from names pasted out of a spreadsheet.
  const text = value.replace(/\t/g, " ");
  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function toCsv(rows: string[][]) {
  return UTF8_BOM + rows.map((r) => r.map(csvEscape).join(",")).join("\r\n");
}
