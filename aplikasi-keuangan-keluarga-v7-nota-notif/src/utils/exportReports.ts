import { getBatchReceiptSignedUrls } from './receiptStorage';
import { formatRupiah } from './format';

export interface ExportTransactionRow {
  id: string;
  date: string;
  type: 'Pemasukan' | 'Pengeluaran';
  categoryOrSource: string;
  description: string;
  amount: number;
  receipt_url?: string | null;
}

const escapeCsvCell = (value: string | number) => {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
};

const escapeHtml = (str: string) =>
  str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

export async function exportTransactionsToCsv(
  rows: ExportTransactionRow[],
  filename = `rekap-keuangan-${new Date().toISOString().slice(0, 10)}.csv`
) {
  const signedUrlMap = await getBatchReceiptSignedUrls(rows.map((r) => r.receipt_url));

  const headers = [
    'Tanggal',
    'Jenis',
    'Sumber / Pos Anggaran',
    'Keterangan',
    'Nominal (IDR)',
    'Status Nota',
    'Tautan Bukti Nota',
  ];

  const csvLines = [
    headers.join(','),
    ...rows.map((row) => {
      const signedUrl = row.receipt_url ? signedUrlMap[row.receipt_url] || '' : '';
      return [
        escapeCsvCell(row.date),
        escapeCsvCell(row.type),
        escapeCsvCell(row.categoryOrSource),
        escapeCsvCell(row.description || '-'),
        escapeCsvCell(row.amount),
        escapeCsvCell(row.receipt_url ? 'Ada Nota' : 'Tanpa Nota'),
        escapeCsvCell(signedUrl || '-'),
      ].join(',');
    }),
  ];

  const blob = new Blob(['\uFEFF' + csvLines.join('\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export async function exportTransactionsToPdfPrint(
  rows: ExportTransactionRow[],
  periodLabel: string
) {
  const signedUrlMap = await getBatchReceiptSignedUrls(rows.map((r) => r.receipt_url));

  const totalIncome = rows
    .filter((r) => r.type === 'Pemasukan')
    .reduce((acc, r) => acc + r.amount, 0);
  const totalExpense = rows
    .filter((r) => r.type === 'Pengeluaran')
    .reduce((acc, r) => acc + r.amount, 0);

  const tableRowsHtml = rows
    .map((row, idx) => {
      const signedUrl = row.receipt_url ? signedUrlMap[row.receipt_url] : null;
      const notaCell = signedUrl
        ? `<a href="${signedUrl}" target="_blank" rel="noopener noreferrer" style="color:#059669;font-weight:600;text-decoration:none;">Ada Nota (#${idx + 1}) ↗</a>`
        : `<span style="color:#94a3b8;">-</span>`;

      return `
        <tr>
          <td>${escapeHtml(row.date)}</td>
          <td>
            <span class="badge ${row.type === 'Pemasukan' ? 'badge-in' : 'badge-out'}">
              ${row.type}
            </span>
          </td>
          <td>${escapeHtml(row.categoryOrSource)}</td>
          <td>${escapeHtml(row.description || '-')}</td>
          <td style="text-align:right;font-weight:600;">${formatRupiah(row.amount)}</td>
          <td style="text-align:center;">${notaCell}</td>
        </tr>
      `;
    })
    .join('');

  const rowsWithPhotos = rows
    .map((row, idx) => ({
      row,
      idx: idx + 1,
      signedUrl: row.receipt_url ? signedUrlMap[row.receipt_url] : null,
    }))
    .filter((item) => Boolean(item.signedUrl));

  const receiptsGalleryHtml =
    rowsWithPhotos.length > 0
      ? `
      <div class="receipt-section">
        <h2>Lampiran Foto Bukti Nota</h2>
        <div class="receipt-grid">
          ${rowsWithPhotos
            .map(
              (item) => `
              <div class="receipt-card">
                <div class="receipt-meta">
                  <strong>#${item.idx} • ${escapeHtml(item.row.date)}</strong> (${item.row.type})<br/>
                  <span>${escapeHtml(item.row.categoryOrSource)} — ${formatRupiah(item.row.amount)}</span>
                </div>
                <img src="${item.signedUrl}" alt="Nota #${item.idx}" crossorigin="anonymous" />
              </div>
            `
            )
            .join('')}
        </div>
      </div>
    `
      : '';

  const printWindow = window.open('', '_blank', 'width=1024,height=768');
  if (!printWindow) {
    alert('Popup diblokir browser. Izinkan popup untuk mencetak laporan PDF.');
    return;
  }

  printWindow.document.write(`
    <!doctype html>
    <html lang="id">
    <head>
      <meta charset="utf-8" />
      <title>Rekap Keuangan Keluarga - ${escapeHtml(periodLabel)}</title>
      <style>
        body { font-family: system-ui, -apple-system, sans-serif; color: #1e293b; padding: 24px; font-size: 12px; }
        h1 { font-size: 18px; margin: 0 0 4px; }
        .subtitle { color: #64748b; margin-bottom: 16px; }
        .summary { display: flex; gap: 16px; margin-bottom: 20px; }
        .summary-box { border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px 14px; flex: 1; }
        .summary-box small { color: #64748b; display: block; }
        .summary-box strong { font-size: 15px; }
        table { width: 100%; border-collapse: collapse; margin-bottom: 24px; }
        th, td { border: 1px solid #e2e8f0; padding: 8px; text-align: left; }
        th { background: #f8fafc; font-weight: 600; }
        .badge { padding: 2px 6px; border-radius: 4px; font-size: 11px; font-weight: 600; }
        .badge-in { background: #d1fae5; color: #065f46; }
        .badge-out { background: #ffe4e6; color: #9f1239; }
        .receipt-section { page-break-before: always; margin-top: 24px; }
        .receipt-section h2 { font-size: 15px; margin-bottom: 12px; }
        .receipt-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 14px; }
        .receipt-card { border: 1px solid #cbd5e1; border-radius: 8px; padding: 10px; break-inside: avoid; }
        .receipt-meta { font-size: 11px; margin-bottom: 8px; color: #334155; }
        .receipt-card img { width: 100%; max-height: 260px; object-fit: contain; border-radius: 4px; background: #f8fafc; }
        @media print {
          body { padding: 0; }
          a { color: #059669 !important; }
        }
      </style>
    </head>
    <body>
      <h1>Laporan Keuangan Keluarga</h1>
      <div class="subtitle">Periode: ${escapeHtml(periodLabel)}</div>

      <div class="summary">
        <div class="summary-box">
          <small>Total Pemasukan</small>
          <strong style="color:#059669;">${formatRupiah(totalIncome)}</strong>
        </div>
        <div class="summary-box">
          <small>Total Pengeluaran</small>
          <strong style="color:#e11d48;">${formatRupiah(totalExpense)}</strong>
        </div>
        <div class="summary-box">
          <small>Selisih Bersih</small>
          <strong>${formatRupiah(totalIncome - totalExpense)}</strong>
        </div>
      </div>

      <table>
        <thead>
          <tr>
            <th>Tanggal</th>
            <th>Jenis</th>
            <th>Sumber / Pos</th>
            <th>Keterangan</th>
            <th style="text-align:right;">Nominal</th>
            <th style="text-align:center;">Bukti Nota</th>
          </tr>
        </thead>
        <tbody>
          ${tableRowsHtml}
        </tbody>
      </table>

      ${receiptsGalleryHtml}

      <script>
        window.onload = async function () {
          const images = Array.from(document.images);
          await Promise.all(
            images.map((img) =>
              img.complete
                ? Promise.resolve()
                : new Promise((resolve) => {
                    img.onload = resolve;
                    img.onerror = resolve;
                  })
            )
          );
          window.focus();
          window.print();
        };
      </script>
    </body>
    </html>
  `);
  printWindow.document.close();
}
