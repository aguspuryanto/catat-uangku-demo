/** Unduh data sebagai CSV (dengan BOM agar terbaca benar di Excel). */
export const downloadCSV = (filename: string, headers: string[], rows: (string | number)[][]) => {
  const escape = (v: string | number) => {
    const s = String(v ?? '');
    return /[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const content = [headers, ...rows].map((r) => r.map(escape).join(',')).join('\n');
  downloadBlob(filename, new Blob(['﻿' + content], { type: 'text/csv;charset=utf-8;' }));
};

export const downloadJSON = (filename: string, data: unknown) =>
  downloadBlob(filename, new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));

const downloadBlob = (filename: string, blob: Blob) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
