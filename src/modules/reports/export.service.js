const PDFDocument = require('pdfkit');
const ExcelJS = require('exceljs');

const generateExcelBuffer = async ({ title, columns = [], rows = [] }) => {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'N.S.R Poultry Farms & Feeds ERP';
  workbook.created = new Date();

  const sheet = workbook.addWorksheet(title.slice(0, 31) || 'Report');

  sheet.addRow([title]);
  sheet.getRow(1).font = { bold: true, size: 14 };
  sheet.addRow([`Generated at: ${new Date().toISOString()}`]);
  sheet.addRow([]);

  const headerLabels = columns.map((c) => c.label);
  const headerRow = sheet.addRow(headerLabels);
  headerRow.font = { bold: true };

  for (const row of rows) {
    const values = columns.map((c) => {
      const v = row[c.key];
      if (v instanceof Date) return v.toISOString().slice(0, 10);
      if (v === null || v === undefined) return '';
      if (typeof v === 'object') return JSON.stringify(v);
      return v;
    });
    sheet.addRow(values);
  }

  columns.forEach((col, index) => {
    const column = sheet.getColumn(index + 1);
    column.width = Math.max(col.label.length + 5, 16);
  });

  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
};

const generatePdfBuffer = async ({ title, summary = {}, columns = [], rows = [] }) => {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 36, size: 'A4', layout: 'landscape' });
    const chunks = [];

    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    doc.fontSize(16).text('N.S.R POULTRY FARMS & FEEDS', { align: 'left' });
    doc.fontSize(13).text(title, { align: 'left' });
    doc.fontSize(9).fillColor('#555555').text(`Generated: ${new Date().toISOString()}`);
    doc.fillColor('#000000').moveDown(0.5);

    const summaryEntries = Object.entries(summary || {});
    if (summaryEntries.length > 0) {
      doc.fontSize(10).text('Summary:', { underline: true });
      summaryEntries.forEach(([k, v]) => {
        doc.fontSize(9).text(`• ${k}: ${typeof v === 'object' ? JSON.stringify(v) : v}`);
      });
      doc.moveDown(0.5);
    }

    if (columns.length > 0) {
      const usableWidth = doc.page.width - 72;
      const colWidth = usableWidth / columns.length;
      const startY = doc.y;

      doc.fontSize(9).font('Helvetica-Bold');
      columns.forEach((col, i) => {
        doc.text(col.label, 36 + i * colWidth, startY, { width: colWidth - 4, ellipsis: true });
      });
      doc.moveDown(0.5);
      doc.font('Helvetica');

      rows.slice(0, 500).forEach((row) => {
        if (doc.y > doc.page.height - 60) {
          doc.addPage();
        }
        const rowY = doc.y;
        columns.forEach((col, i) => {
          const val = row[col.key];
          const text =
            val instanceof Date
              ? val.toISOString().slice(0, 10)
              : val === null || val === undefined
              ? ''
              : typeof val === 'object'
              ? JSON.stringify(val)
              : String(val);
          doc.fontSize(8).text(text, 36 + i * colWidth, rowY, { width: colWidth - 4, ellipsis: true });
        });
        doc.moveDown(0.4);
      });
    }

    doc.end();
  });
};

module.exports = {
  generateExcelBuffer,
  generatePdfBuffer,
};
