// Pure TypeScript Invoice Generator for THE TSS COMPUTER STORE
// Generates downloadable .pdf (PDF 1.4) and .docx (OOXML Word) invoices with zero external dependencies.

export interface InvoiceItem {
  title: string;
  price: string | number;
  quantity?: number;
}

export interface InvoiceOrderData {
  orderId?: string;
  id?: string;
  _id?: string;
  customerName?: string;
  customer?: string;
  customerEmail?: string;
  email?: string;
  customerPhone?: string;
  shippingAddress?: string;
  createdAt?: string;
  date?: string;
  status?: string;
  paymentId?: string;
  paymentStatus?: string;
  totalAmount?: number;
  total?: number;
  items?: InvoiceItem[];
  item?: string;
}

const STORE_INFO = {
  name: 'THE TSS COMPUTER STORE',
  tagline: 'Performance Hardware, Enterprise IT & Certified Support',
  address: 'Shivpuri Road, Sangam Vihar, Jhansi, Uttar Pradesh, India',
  helpline: '+91 97955-35285',
  salesPhone: '+91 94541-84285',
  website: 'https://tsscomputers.in',
  jurisdiction: 'Subject to Jhansi Jurisdiction. Saturday Weekly Off.',
};

function parseNumericPrice(price: string | number | undefined): number {
  if (typeof price === 'number') return Number.isFinite(price) ? price : 0;
  if (!price) return 0;
  const cleaned = String(price).replace(/[^0-9.]/g, '');
  const parsed = parseFloat(cleaned);
  return Number.isFinite(parsed) ? parsed : 0;
}

function formatINR(amount: number): string {
  return `Rs. ${amount.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function sanitizeFilePart(value: string): string {
  return value.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 60) || 'ORDER';
}

function normalizeOrder(order: InvoiceOrderData) {
  const orderCode = order.orderId || order.id || order._id || `TSS-${Date.now().toString(36).toUpperCase()}`;
  const customerName = order.customerName || order.customer || 'Valued Customer';
  const customerEmail = order.customerEmail || order.email || 'N/A';
  const customerPhone = order.customerPhone || 'N/A';
  const shippingAddress = order.shippingAddress || 'In-Store Pickup / Standard Delivery';
  const status = order.status || 'Processing';
  const paymentStatus = order.paymentStatus || 'Paid';
  const paymentId = order.paymentId || 'N/A';

  let dateStr = new Date().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const rawDate = order.createdAt || order.date;
  if (rawDate) {
    const d = new Date(rawDate);
    if (!Number.isNaN(d.getTime())) {
      dateStr = d.toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
    } else {
      dateStr = String(rawDate);
    }
  }

  const rawItems: InvoiceItem[] =
    Array.isArray(order.items) && order.items.length > 0
      ? order.items
      : order.item
      ? [{ title: order.item, price: order.totalAmount ?? order.total ?? 0, quantity: 1 }]
      : [{ title: 'TSS Hardware Order', price: order.totalAmount ?? order.total ?? 0, quantity: 1 }];

  const items = rawItems.map((it) => {
    const qty = Math.max(1, Number(it.quantity) || 1);
    const unitPrice = parseNumericPrice(it.price);
    return {
      title: String(it.title || 'Item'),
      qty,
      unitPrice,
      lineTotal: unitPrice * qty,
    };
  });

  const computedSum = items.reduce((acc, it) => acc + it.lineTotal, 0);
  const grandTotal = Number(order.totalAmount ?? order.total ?? computedSum) || computedSum;
  // Back-calculate 18% GST inclusive breakdown for Indian retail tax invoice clarity
  const taxableSubtotal = grandTotal / 1.18;
  const gstAmount = grandTotal - taxableSubtotal;

  return {
    orderCode,
    customerName,
    customerEmail,
    customerPhone,
    shippingAddress,
    status,
    paymentStatus,
    paymentId,
    dateStr,
    items,
    taxableSubtotal,
    gstAmount,
    grandTotal,
  };
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

// ============================================================================
// 1. PURE TYPESCRIPT PDF 1.4 GENERATOR
// ============================================================================

function escapePdfText(input: string): string {
  // Strip non-ASCII chars unsupported by standard Helvetica WinAnsi encoding
  const ascii = input
    .replace(/₹/g, 'Rs. ')
    .replace(/•/g, '-')
    .replace(/[^\x20-\x7E]/g, ' ');
  return ascii.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

function wrapText(text: string, maxChars: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    if ((current + ' ' + word).trim().length <= maxChars) {
      current = (current + ' ' + word).trim();
    } else {
      if (current) lines.push(current);
      current = word.slice(0, maxChars);
    }
  }
  if (current) lines.push(current);
  return lines.length ? lines : [''];
}

export function downloadInvoicePDF(order: InvoiceOrderData): void {
  const inv = normalizeOrder(order);
  const ops: string[] = [];

  const drawText = (
    text: string,
    x: number,
    y: number,
    size = 10,
    font: 'F1' | 'F2' = 'F1',
    rgb: [number, number, number] = [0.08, 0.1, 0.16]
  ) => {
    ops.push(
      `BT /${font} ${size} Tf ${rgb[0]} ${rgb[1]} ${rgb[2]} rg 1 0 0 1 ${x.toFixed(1)} ${y.toFixed(1)} Tm (${escapePdfText(text)}) Tj ET`
    );
  };

  const drawRect = (
    x: number,
    y: number,
    w: number,
    h: number,
    fillRgb?: [number, number, number],
    strokeRgb?: [number, number, number]
  ) => {
    if (fillRgb) ops.push(`${fillRgb[0]} ${fillRgb[1]} ${fillRgb[2]} rg`);
    if (strokeRgb) ops.push(`${strokeRgb[0]} ${strokeRgb[1]} ${strokeRgb[2]} RG 0.7 w`);
    ops.push(`${x.toFixed(1)} ${y.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)} re ${fillRgb && strokeRgb ? 'B' : fillRgb ? 'f' : 'S'}`);
  };

  const drawLine = (x1: number, y1: number, x2: number, y2: number, rgb: [number, number, number] = [0.82, 0.85, 0.9]) => {
    ops.push(`${rgb[0]} ${rgb[1]} ${rgb[2]} RG 0.7 w ${x1.toFixed(1)} ${y1.toFixed(1)} m ${x2.toFixed(1)} ${y2.toFixed(1)} l S`);
  };

  // Page size: A4 (595 x 842 pt)
  // Top dark header banner
  drawRect(0, 742, 595, 100, [0.05, 0.07, 0.12]);
  drawRect(0, 738, 595, 4, [0, 0.8, 1]); // TSS cyan accent bar

  drawText(STORE_INFO.name, 42, 804, 18, 'F2', [1, 1, 1]);
  drawText(STORE_INFO.tagline, 42, 786, 9, 'F1', [0.75, 0.82, 0.9]);
  drawText(`${STORE_INFO.address}`, 42, 768, 8.5, 'F1', [0.7, 0.75, 0.82]);
  drawText(`Helpline: ${STORE_INFO.helpline}  |  Sales & AMC: ${STORE_INFO.salesPhone}  |  ${STORE_INFO.website}`, 42, 754, 8.5, 'F1', [0, 0.82, 1]);

  drawText('TAX INVOICE', 448, 800, 16, 'F2', [0, 0.85, 1]);
  drawText(`#${inv.orderCode}`, 448, 782, 9.5, 'F2', [1, 1, 1]);
  drawText(`Date: ${inv.dateStr}`, 448, 766, 9, 'F1', [0.8, 0.85, 0.9]);

  // Customer & Order Meta Boxes
  drawRect(42, 622, 250, 96, [0.97, 0.98, 0.99], [0.86, 0.89, 0.93]);
  drawText('BILL TO / SHIP TO', 54, 702, 8.5, 'F2', [0, 0.55, 0.75]);
  drawText(inv.customerName, 54, 686, 11, 'F2');
  drawText(`Email: ${inv.customerEmail}`, 54, 671, 8.5, 'F1', [0.3, 0.35, 0.42]);
  drawText(`Phone: ${inv.customerPhone}`, 54, 658, 8.5, 'F1', [0.3, 0.35, 0.42]);
  const addrLines = wrapText(inv.shippingAddress, 42).slice(0, 2);
  addrLines.forEach((line, i) => {
    drawText(line, 54, 644 - i * 11, 8.5, 'F1', [0.3, 0.35, 0.42]);
  });

  drawRect(306, 622, 247, 96, [0.97, 0.98, 0.99], [0.86, 0.89, 0.93]);
  drawText('ORDER & PAYMENT DETAILS', 318, 702, 8.5, 'F2', [0, 0.55, 0.75]);
  drawText(`Order ID: ${inv.orderCode}`, 318, 684, 9, 'F2');
  drawText(`Order Status: ${inv.status}`, 318, 669, 9, 'F1', [0.25, 0.3, 0.38]);
  drawText(`Payment Status: ${inv.paymentStatus}`, 318, 654, 9, 'F1', [0.05, 0.55, 0.3]);
  drawText(`Payment Ref: ${inv.paymentId.slice(0, 30)}`, 318, 639, 8.5, 'F1', [0.3, 0.35, 0.42]);

  // Itemized Table Header
  let y = 590;
  drawRect(42, y - 6, 511, 24, [0.08, 0.11, 0.17]);
  drawText('#', 52, y + 2, 9, 'F2', [1, 1, 1]);
  drawText('ITEM DESCRIPTION', 78, y + 2, 9, 'F2', [1, 1, 1]);
  drawText('QTY', 345, y + 2, 9, 'F2', [1, 1, 1]);
  drawText('UNIT PRICE', 392, y + 2, 9, 'F2', [1, 1, 1]);
  drawText('AMOUNT', 480, y + 2, 9, 'F2', [1, 1, 1]);

  y -= 28;
  inv.items.slice(0, 14).forEach((item, idx) => {
    if (idx % 2 === 1) {
      drawRect(42, y - 6, 511, 22, [0.97, 0.98, 0.99]);
    }
    const titleShort = item.title.length > 44 ? item.title.slice(0, 41) + '...' : item.title;
    drawText(String(idx + 1), 52, y + 2, 9, 'F1');
    drawText(titleShort, 78, y + 2, 9, 'F2');
    drawText(String(item.qty), 350, y + 2, 9, 'F1');
    drawText(formatINR(item.unitPrice), 392, y + 2, 9, 'F1');
    drawText(formatINR(item.lineTotal), 475, y + 2, 9, 'F2');
    drawLine(42, y - 6, 553, y - 6, [0.9, 0.92, 0.95]);
    y -= 24;
  });

  // Totals Summary Box
  const summaryTop = Math.max(y - 16, 170);
  drawRect(330, summaryTop - 74, 223, 84, [0.97, 0.98, 0.99], [0.85, 0.88, 0.92]);
  drawText('Taxable Subtotal:', 344, summaryTop - 10, 9.5, 'F1', [0.3, 0.35, 0.42]);
  drawText(formatINR(inv.taxableSubtotal), 458, summaryTop - 10, 9.5, 'F1');
  drawText('GST (18% Incl.):', 344, summaryTop - 28, 9.5, 'F1', [0.3, 0.35, 0.42]);
  drawText(formatINR(inv.gstAmount), 458, summaryTop - 28, 9.5, 'F1');
  drawLine(342, summaryTop - 40, 542, summaryTop - 40, [0.8, 0.84, 0.9]);
  drawText('GRAND TOTAL:', 344, summaryTop - 58, 11, 'F2', [0, 0.5, 0.72]);
  drawText(formatINR(inv.grandTotal), 446, summaryTop - 58, 11, 'F2', [0.05, 0.08, 0.14]);

  // Footer Notes
  drawLine(42, 92, 553, 92, [0.85, 0.88, 0.92]);
  drawText('Thank you for shopping with THE TSS COMPUTER STORE!', 42, 74, 9.5, 'F2');
  drawText(STORE_INFO.jurisdiction, 42, 59, 8.5, 'F1', [0.4, 0.45, 0.52]);
  drawText('This is a computer-generated invoice and does not require a physical signature.', 42, 45, 8, 'F1', [0.45, 0.5, 0.56]);

  const stream = ops.join('\n');

  // Assemble valid PDF 1.4 objects
  const objects: string[] = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>\nendobj\n',
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n',
    `6 0 obj\n<< /Length ${stream.length} >>\nstream\n${stream}\nendstream\nendobj\n`,
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj;
  }

  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;

  const blob = new Blob([pdf], { type: 'application/pdf' });
  triggerDownload(blob, `TSS-Invoice-${sanitizeFilePart(inv.orderCode)}.pdf`);
}

// ============================================================================
// 2. PURE TYPESCRIPT OOXML (.DOCX) GENERATOR (Standard ZIP Store + Word XML)
// ============================================================================

function escapeXml(str: string): string {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function buildZipStore(files: Array<{ name: string; content: string }>): Blob {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const file of files) {
    const nameBytes = encoder.encode(file.name);
    const dataBytes = encoder.encode(file.content);
    const checksum = crc32(dataBytes);

    // Local file header (30 bytes + name)
    const localHeader = new ArrayBuffer(30 + nameBytes.length);
    const lv = new DataView(localHeader);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0, true);
    lv.setUint16(8, 0, true); // store (no compression)
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0, true);
    lv.setUint32(14, checksum, true);
    lv.setUint32(18, dataBytes.length, true);
    lv.setUint32(22, dataBytes.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    new Uint8Array(localHeader, 30).set(nameBytes);

    localParts.push(new Uint8Array(localHeader), dataBytes);

    // Central directory header (46 bytes + name)
    const centralHeader = new ArrayBuffer(46 + nameBytes.length);
    const cv = new DataView(centralHeader);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0, true);
    cv.setUint32(16, checksum, true);
    cv.setUint32(20, dataBytes.length, true);
    cv.setUint32(24, dataBytes.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    new Uint8Array(centralHeader, 46).set(nameBytes);

    centralParts.push(new Uint8Array(centralHeader));
    offset += 30 + nameBytes.length + dataBytes.length;
  }

  const centralSize = centralParts.reduce((sum, p) => sum + p.length, 0);
  const eocd = new ArrayBuffer(22);
  const ev = new DataView(eocd);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const blobParts: BlobPart[] = [
    ...localParts.map((p) => p.buffer as ArrayBuffer),
    ...centralParts.map((p) => p.buffer as ArrayBuffer),
    eocd,
  ];

  return new Blob(blobParts, {
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });
}

function wPara(text: string, opts?: { bold?: boolean; size?: number; color?: string; align?: 'left' | 'right' | 'center'; spaceAfter?: number }) {
  const sz = (opts?.size ?? 10) * 2;
  const colorXml = opts?.color ? `<w:color w:val="${opts.color}"/>` : '';
  const boldXml = opts?.bold ? '<w:b/>' : '';
  const alignXml = opts?.align ? `<w:jc w:val="${opts.align}"/>` : '';
  const spacingXml = `<w:spacing w:after="${opts?.spaceAfter ?? 80}"/>`;
  return `<w:p><w:pPr>${alignXml}${spacingXml}</w:pPr><w:r><w:rPr>${boldXml}${colorXml}<w:sz w:val="${sz}"/><w:szCs w:val="${sz}"/></w:rPr><w:t xml:space="preserve">${escapeXml(text)}</w:t></w:r></w:p>`;
}

function wCell(text: string, width: number, opts?: { bold?: boolean; fill?: string; color?: string; align?: 'left' | 'right' | 'center' }) {
  const shd = opts?.fill ? `<w:shd w:val="clear" w:color="auto" w:fill="${opts.fill}"/>` : '';
  return `<w:tc><w:tcPr><w:tcW w:w="${width}" w:type="dxa"/>${shd}<w:tcMar><w:top w:w="90" w:type="dxa"/><w:bottom w:w="90" w:type="dxa"/><w:left w:w="120" w:type="dxa"/><w:right w:w="120" w:type="dxa"/></w:tcMar></w:tcPr>${wPara(text, { bold: opts?.bold, color: opts?.color, align: opts?.align, size: 9.5, spaceAfter: 0 })}</w:tc>`;
}

export function downloadInvoiceDOCX(order: InvoiceOrderData): void {
  const inv = normalizeOrder(order);

  const itemRowsXml = inv.items
    .map((item, idx) => {
      const fill = idx % 2 === 1 ? 'F8FAFC' : undefined;
      return `<w:tr>${wCell(String(idx + 1), 650, { fill })}${wCell(item.title, 4650, { bold: true, fill })}${wCell(String(item.qty), 900, { align: 'center', fill })}${wCell(formatINR(item.unitPrice), 1600, { align: 'right', fill })}${wCell(formatINR(item.lineTotal), 1700, { bold: true, align: 'right', fill })}</w:tr>`;
    })
    .join('');

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    ${wPara(STORE_INFO.name, { bold: true, size: 18, color: '0F172A', spaceAfter: 40 })}
    ${wPara(`${STORE_INFO.tagline}`, { size: 9.5, color: '475569', spaceAfter: 40 })}
    ${wPara(`${STORE_INFO.address}  |  Helpline: ${STORE_INFO.helpline}  |  Sales & AMC: ${STORE_INFO.salesPhone}`, { size: 8.5, color: '64748B', spaceAfter: 200 })}
    ${wPara(`OFFICIAL TAX INVOICE  —  #${inv.orderCode}`, { bold: true, size: 13, color: '0284C7', spaceAfter: 160 })}

    <w:tbl>
      <w:tblPr>
        <w:tblW w:w="9500" w:type="dxa"/>
        <w:tblBorders>
          <w:top w:val="single" w:sz="4" w:color="CBD5E1"/>
          <w:bottom w:val="single" w:sz="4" w:color="CBD5E1"/>
          <w:left w:val="single" w:sz="4" w:color="CBD5E1"/>
          <w:right w:val="single" w:sz="4" w:color="CBD5E1"/>
          <w:insideH w:val="single" w:sz="4" w:color="E2E8F0"/>
          <w:insideV w:val="single" w:sz="4" w:color="E2E8F0"/>
        </w:tblBorders>
      </w:tblPr>
      <w:tr>
        ${wCell(`BILL TO / SHIP TO\n${inv.customerName}\nEmail: ${inv.customerEmail}\nPhone: ${inv.customerPhone}\nAddress: ${inv.shippingAddress}`, 4750, { fill: 'F8FAFC' })}
        ${wCell(`INVOICE DETAILS\nOrder ID: ${inv.orderCode}\nDate: ${inv.dateStr}\nOrder Status: ${inv.status}\nPayment: ${inv.paymentStatus} (${inv.paymentId})`, 4750, { fill: 'F8FAFC' })}
      </w:tr>
    </w:tbl>

    ${wPara('', { spaceAfter: 140 })}

    <w:tbl>
      <w:tblPr>
        <w:tblW w:w="9500" w:type="dxa"/>
        <w:tblBorders>
          <w:top w:val="single" w:sz="6" w:color="0F172A"/>
          <w:bottom w:val="single" w:sz="6" w:color="0F172A"/>
          <w:left w:val="single" w:sz="4" w:color="CBD5E1"/>
          <w:right w:val="single" w:sz="4" w:color="CBD5E1"/>
          <w:insideH w:val="single" w:sz="4" w:color="E2E8F0"/>
          <w:insideV w:val="single" w:sz="4" w:color="E2E8F0"/>
        </w:tblBorders>
      </w:tblPr>
      <w:tr>
        ${wCell('#', 650, { bold: true, fill: '0F172A', color: 'FFFFFF' })}
        ${wCell('ITEM DESCRIPTION', 4650, { bold: true, fill: '0F172A', color: 'FFFFFF' })}
        ${wCell('QTY', 900, { bold: true, fill: '0F172A', color: 'FFFFFF', align: 'center' })}
        ${wCell('UNIT PRICE', 1600, { bold: true, fill: '0F172A', color: 'FFFFFF', align: 'right' })}
        ${wCell('AMOUNT', 1700, { bold: true, fill: '0F172A', color: 'FFFFFF', align: 'right' })}
      </w:tr>
      ${itemRowsXml}
    </w:tbl>

    ${wPara('', { spaceAfter: 120 })}
    ${wPara(`Taxable Subtotal: ${formatINR(inv.taxableSubtotal)}`, { align: 'right', size: 10, color: '334155', spaceAfter: 40 })}
    ${wPara(`GST (18% Included): ${formatINR(inv.gstAmount)}`, { align: 'right', size: 10, color: '334155', spaceAfter: 60 })}
    ${wPara(`GRAND TOTAL: ${formatINR(inv.grandTotal)}`, { bold: true, align: 'right', size: 12.5, color: '0284C7', spaceAfter: 240 })}

    ${wPara('Thank you for shopping with THE TSS COMPUTER STORE!', { bold: true, size: 10, color: '0F172A', spaceAfter: 40 })}
    ${wPara(`${STORE_INFO.jurisdiction} | ${STORE_INFO.website}`, { size: 8.5, color: '64748B', spaceAfter: 40 })}
    ${wPara('This is a computer-generated invoice and does not require a physical signature.', { size: 8, color: '94A3B8', spaceAfter: 0 })}
    <w:sectPr>
      <w:pgSz w:w="11906" w:h="16838"/>
      <w:pgMar w:top="1000" w:right="1000" w:bottom="1000" w:left="1000"/>
    </w:sectPr>
  </w:body>
</w:document>`;

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`;

  const relsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

  const docRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"/>`;

  const blob = buildZipStore([
    { name: '[Content_Types].xml', content: contentTypesXml },
    { name: '_rels/.rels', content: relsXml },
    { name: 'word/_rels/document.xml.rels', content: docRelsXml },
    { name: 'word/document.xml', content: documentXml },
  ]);

  triggerDownload(blob, `TSS-Invoice-${sanitizeFilePart(inv.orderCode)}.docx`);
}
