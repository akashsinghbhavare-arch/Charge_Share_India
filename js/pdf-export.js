/**
 * ChargeShare India - Zero-Dependency Valid PDF Document Generator
 * Produces a genuine %PDF-1.4 file (never raw JSON) for driver account, vehicle & booking summaries.
 */
(function(globalScope) {
  function pdfEscape(str) {
    return String(str ?? '')
      .replace(/[^\x20-\x7E]/g, ' ')
      .replace(/\\/g, '\\\\')
      .replace(/\(/g, '\\(')
      .replace(/\)/g, '\\)');
  }

  function wrapLine(text, maxLen = 84) {
    const clean = String(text ?? '').replace(/\s+/g, ' ').trim();
    if (!clean) return [''];
    const words = clean.split(' ');
    const lines = [];
    let current = '';
    for (const w of words) {
      if ((current + (current ? ' ' : '') + w).length > maxLen) {
        if (current) lines.push(current);
        current = w;
      } else {
        current = current ? `${current} ${w}` : w;
      }
    }
    if (current) lines.push(current);
    return lines;
  }

  function buildChargeSharePdfBytes(payload = {}) {
    const profile = payload.profile || {};
    const vehicles = Array.isArray(payload.vehicles) ? payload.vehicles : [];
    const bookings = Array.isArray(payload.bookings) ? payload.bookings : [];
    const exportedAt = payload.exportedAt ? new Date(payload.exportedAt).toLocaleString('en-IN') : new Date().toLocaleString('en-IN');

    // Build structured document lines: { text, bold, size, gap }
    const docLines = [
      { text: 'CHARGESHARE INDIA - CHARGING & ACCOUNT DETAILS', bold: true, size: 14, gap: 22 },
      { text: `Generated: ${exportedAt}`, bold: false, size: 9, gap: 18 },
      { text: '------------------------------------------------------------------------------------', bold: false, size: 9, gap: 14 },

      { text: '1. DRIVER PROFILE', bold: true, size: 11, gap: 16 },
      { text: `Full Name : ${profile.fullName || 'EV Driver'}`, bold: false, size: 10, gap: 14 },
      { text: `Email     : ${profile.email || 'N/A'}`, bold: false, size: 10, gap: 14 },
      { text: `Phone     : ${profile.phone || 'Not provided'}`, bold: false, size: 10, gap: 14 },
      { text: `Account ID: ${profile.uid || 'N/A'}`, bold: false, size: 10, gap: 18 },

      { text: '2. REGISTERED ELECTRIC VEHICLES', bold: true, size: 11, gap: 16 }
    ];

    if (vehicles.length === 0) {
      docLines.push({ text: 'No electric vehicles registered yet.', bold: false, size: 10, gap: 16 });
    } else {
      vehicles.forEach((v, idx) => {
        const name = `${v.make || ''} ${v.model || ''}`.trim() || 'Electric Vehicle';
        const variant = v.variant ? ` (${v.variant})` : '';
        const cap = v.batteryKWh ? `${v.batteryKWh} kWh` : 'N/A';
        const port = v.connectorType || 'Type 2 AC';
        const plate = v.licensePlate || 'No Plate';
        const pref = v.isPreferred ? ' [Primary]' : '';
        for (const l of wrapLine(`${idx + 1}. ${name}${variant}${pref} | Plate: ${plate} | Battery: ${cap} | Port: ${port}`)) {
          docLines.push({ text: l, bold: false, size: 9.5, gap: 13 });
        }
      });
      docLines.push({ text: '', bold: false, size: 9, gap: 8 });
    }

    docLines.push({ text: '3. CHARGING BOOKINGS & SESSION SUMMARY', bold: true, size: 11, gap: 16 });

    if (bookings.length === 0) {
      docLines.push({ text: 'No charging bookings recorded yet.', bold: false, size: 10, gap: 14 });
    } else {
      bookings.slice(0, 35).forEach((b, idx) => {
        const st = (b.status || 'pending').toUpperCase();
        const amt = b.totalAmount !== undefined ? `INR ${Number(b.totalAmount).toFixed(2)}` : 'INR 0.00';
        const energy = b.actualEnergyKWh !== undefined ? `${b.actualEnergyKWh} kWh` : `${b.estimatedUnits || 0} kWh est.`;
        const line = `${idx + 1}. [${b.id || 'BK'}] ${b.chargerTitle || b.chargerName || 'Charging Station'} | ${b.date || ''} ${b.slot || ''} | ${energy} | ${amt} | ${st}`;
        for (const l of wrapLine(line)) {
          docLines.push({ text: l, bold: false, size: 9, gap: 12 });
        }
      });
    }

    // Paginate lines across A4 pages (595 x 842 pt)
    const pages = [];
    let currentOps = [];
    let y = 795;

    const pushLineOp = (item) => {
      if (y < 55) {
        pages.push(currentOps.join('\n'));
        currentOps = [];
        y = 795;
      }
      if (item.text) {
        const fontRef = item.bold ? '/F2' : '/F1';
        currentOps.push(`BT ${fontRef} ${item.size} Tf 45 ${y} Td (${pdfEscape(item.text)}) Tj ET`);
      }
      y -= item.gap;
    };

    docLines.forEach(pushLineOp);
    if (currentOps.length > 0 || pages.length === 0) {
      pages.push(currentOps.join('\n'));
    }

    // Assemble PDF objects
    const objects = [];
    const addObj = (body) => {
      objects.push(body);
      return objects.length;
    };

    const catalogId = addObj(''); // 1
    const pagesId = addObj('');   // 2
    const fontRegularId = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'); // 3
    const fontBoldId = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>'); // 4

    const pageObjIds = [];
    for (const streamBody of pages) {
      const contentId = addObj(`<< /Length ${streamBody.length} >>\nstream\n${streamBody}\nendstream`);
      const pageId = addObj(
        `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 ${fontRegularId} 0 R /F2 ${fontBoldId} 0 R >> >> /Contents ${contentId} 0 R >>`
      );
      pageObjIds.push(pageId);
    }

    objects[catalogId - 1] = `<< /Type /Catalog /Pages ${pagesId} 0 R >>`;
    objects[pagesId - 1] = `<< /Type /Pages /Kids [${pageObjIds.map(id => `${id} 0 R`).join(' ')}] /Count ${pageObjIds.length} >>`;

    let pdf = '%PDF-1.4\n';
    const offsets = [0];
    for (let i = 0; i < objects.length; i++) {
      offsets.push(pdf.length);
      pdf += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
    }

    const xrefStart = pdf.length;
    pdf += `xref\n0 ${objects.length + 1}\n`;
    pdf += '0000000000 65535 f \n';
    for (let i = 1; i <= objects.length; i++) {
      pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
    }
    pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;

    const bytes = new Uint8Array(pdf.length);
    for (let i = 0; i < pdf.length; i++) {
      bytes[i] = pdf.charCodeAt(i) & 0xff;
    }
    return bytes;
  }

  function downloadChargeSharePdf(payload, filename = 'ChargeShare_Charging_Details.pdf') {
    const bytes = buildChargeSharePdfBytes(payload);
    const blob = new Blob([bytes], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const api = {
    buildChargeSharePdfBytes,
    downloadChargeSharePdf
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (globalScope) {
    globalScope.ChargeSharePdfExport = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
