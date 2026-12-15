export function escapeCsvCell(value) {
  let cell = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@]/.test(cell)) cell = `'${cell}`;
  return `"${cell.replace(/"/g, '""')}"`;
}
