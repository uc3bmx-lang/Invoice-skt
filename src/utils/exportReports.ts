import html2canvas from 'html2canvas-pro';
import { jsPDF } from 'jspdf';
import * as XLSX from 'xlsx';
import { hasLineItemContent, type BundleEntry } from '../components/A4DocumentBundle';
import type { DocumentData } from '../types/document';
import { formatCompanyPhones } from './storage';
import {
  calculateDocumentTotals,
  formatThaiDate,
  getLineDisplayVatIncluded,
  sanitizeFilename,
} from './thaiFormat';

export async function exportCombinedA4Pdf(
  captureContainer: HTMLElement,
  doc: DocumentData,
  entries: BundleEntry[]
): Promise<void> {
  if (document.fonts) {
    const uniqueFonts = Array.from(new Set(entries.map((e) => e.company.fontFamily)));
    try {
      await Promise.all([
        ...uniqueFonts.flatMap((font) => [
          document.fonts.load(`400 16px "${font}"`),
          document.fonts.load(`700 16px "${font}"`),
        ]),
        document.fonts.ready,
      ]);
    } catch {
      await document.fonts.ready;
    }
  }

  const pageNodes = Array.from(captureContainer.querySelectorAll<HTMLElement>('.a4-page'));
  if (pageNodes.length === 0) {
    throw new Error('ไม่พบหน้าเอกสาร A4 สำหรับสร้างไฟล์ PDF');
  }

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const a4WidthMm = 210;
  const a4HeightMm = 297;

  for (let i = 0; i < pageNodes.length; i++) {
    const node = pageNodes[i];
    const canvas = await html2canvas(node, {
      scale: 2,
      useCORS: true,
      backgroundColor: '#ffffff',
      logging: false,
      width: 794,
      height: 1123,
      windowWidth: 794,
      windowHeight: 1123,
    });

    const imgData = canvas.toDataURL('image/png');
    if (i > 0) {
      pdf.addPage('a4', 'portrait');
    }
    pdf.addImage(imgData, 'PNG', 0, 0, a4WidthMm, a4HeightMm, undefined, 'FAST');
  }

  const filename = buildExportFilename(doc, entries, 'pdf');
  pdf.save(filename);
}

function buildExportFilename(doc: DocumentData, entries: BundleEntry[], ext: 'pdf' | 'xlsx'): string {
  const docNo = sanitizeFilename(doc.quotationNo);
  if (doc.bundleMode === 'market_1_2') {
    return `ใบเสนอราคา_บริษัทในตลาด1และ2_${docNo}.${ext}`;
  }
  if (doc.bundleMode === 'owner_plus_market_1_2') {
    return `STS_ชุดเอกสารรวม_เจ้าของธุรกิจและตลาด1-2_${docNo}.${ext}`;
  }
  const first = entries[0];
  if (!first || first.company.role === 'owner') {
    return `STS_ใบเสนอราคาและใบส่งสินค้า_${docNo}.${ext}`;
  }
  return `${sanitizeFilename(first.company.nameTh.trim() || first.company.slotLabel)}_ใบเสนอราคา_${docNo}.${ext}`;
}

function buildWorksheetForEntry(entry: BundleEntry): XLSX.WorkSheet {
  const { kind, doc, company } = entry;
  const isQuotation = kind === 'quotation';
  const titleTh = isQuotation ? 'ใบเสนอราคา (QUOTATION)' : 'ใบส่งสินค้า (DELIVERY NOTE)';
  const docNo = isQuotation ? doc.quotationNo : doc.deliveryNo;
  const docDate = formatThaiDate(isQuotation ? doc.quotationDate : doc.deliveryDate);
  const totals = calculateDocumentTotals(doc.items, doc.priceMode);
  const phonesText = formatCompanyPhones(company.phones);

  const validItems = doc.items.filter(hasLineItemContent);
  const rowsToWrite = validItems.length > 0 ? validItems : doc.items.slice(0, 1);

  const companyContactParts = [
    phonesText ? `โทร.${phonesText}` : '',
    company.taxId ? `เลขประจำตัวผู้เสียภาษี ${company.taxId}` : '',
    company.branch ? company.branch : '',
    company.email ? `อีเมล ${company.email}` : '',
  ].filter(Boolean);

  const aoa: (string | number)[][] = [
    [company.nameTh.trim() || company.slotLabel, '', '', '', '', '', ''],
    [company.nameEn || '', '', '', '', '', '', ''],
    [company.address || '', '', '', '', '', '', ''],
    [companyContactParts.join('  '), '', '', '', '', '', ''],
    ['', '', '', '', '', '', ''],
    [titleTh, '', '', '', '', '', ''],
    ['', '', '', '', '', '', ''],
    ['เรียน:', doc.customerName || '-', '', '', '', 'เลขที่เอกสาร:', docNo || '-'],
    ['', '', '', '', '', 'วันที่เอกสาร:', docDate],
    ['', '', '', '', '', '', ''],
    ['ลำดับ', 'รายการ', 'ยี่ห้อ', 'มอก.', 'จำนวน', 'หน่วย', 'จำนวนเงิน'],
  ];

  const firstItemRow1Based = aoa.length + 1;

  rowsToWrite.forEach((item, index) => {
    const qtyNum = Number.parseFloat(item.quantity);
    const qtyValue: string | number =
      item.quantity.trim() !== '' && Number.isFinite(qtyNum) ? qtyNum : item.quantity;
    const vatIncluded = getLineDisplayVatIncluded(item, doc.priceMode);

    aoa.push([
      index + 1,
      item.description || '-',
      item.brand || '-',
      item.tis || '-',
      qtyValue,
      item.unit || '-',
      vatIncluded,
    ]);
  });

  const lastItemRow1Based = aoa.length;
  const subtotalRow1Based = lastItemRow1Based + 2;
  const vatRow1Based = subtotalRow1Based + 1;
  const grandTotalRow1Based = subtotalRow1Based + 2;

  aoa.push(['', '', '', '', '', '', '']);
  aoa.push(['', '', '', '', '', 'ราคาสินค้า', totals.subtotalBeforeVat]);
  aoa.push(['', '', '', '', '', 'ภาษีมูลค่าเพิ่ม 7%', totals.vatAmount]);
  aoa.push([`ตัวอักษร: (${totals.bahtText})`, '', '', '', '', 'ราคารวมภาษี', totals.grandTotal]);
  aoa.push(['', '', '', '', '', '', '']);
  aoa.push(['หมายเหตุ:', doc.notes || '-', '', '', '', '', '']);

  if (isQuotation && company.bankInfo.trim()) {
    aoa.push(['ข้อมูลการชำระเงิน:', company.bankInfo, '', '', '', '', '']);
  }

  aoa.push(['', '', '', '', '', '', '']);
  if (isQuotation) {
    aoa.push(['ผู้เสนอราคา', '', '', 'ผู้อนุมัติ', '', 'ผู้อนุมัติสั่งซื้อ (ลูกค้า)', '']);
    aoa.push([
      `(${doc.quoterName || '........................................'})`,
      '',
      '',
      `(${doc.approverName || '........................................'})`,
      '',
      '(........................................)',
      '',
    ]);
    aoa.push([
      'วันที่ ......../......../........',
      '',
      '',
      'วันที่ ......../......../........',
      '',
      'วันที่ ......../......../........',
      '',
    ]);
  } else {
    aoa.push(['ผู้ส่งสินค้า', '', '', 'ผู้ตรวจสอบ', '', 'ผู้รับสินค้า', '']);
    aoa.push([
      `(${doc.delivererName || '........................................'})`,
      '',
      '',
      `(${doc.approverName || '........................................'})`,
      '',
      `(${doc.receiverName || '........................................'})`,
      '',
    ]);
    aoa.push([
      'วันที่ ......../......../........',
      '',
      '',
      'วันที่ ......../......../........',
      '',
      'วันที่ ......../......../........',
      '',
    ]);
  }

  const ws = XLSX.utils.aoa_to_sheet(aoa);

  const grandTotalCellRef = `G${grandTotalRow1Based}`;
  const subtotalCellRef = `G${subtotalRow1Based}`;
  const vatCellRef = `G${vatRow1Based}`;

  ws[grandTotalCellRef] = {
    t: 'n',
    v: totals.grandTotal,
    f: `SUM(G${firstItemRow1Based}:G${lastItemRow1Based})`,
    z: '#,##0.00',
  };
  ws[subtotalCellRef] = {
    t: 'n',
    v: totals.subtotalBeforeVat,
    f: `ROUND(${grandTotalCellRef}/1.07,2)`,
    z: '#,##0.00',
  };
  ws[vatCellRef] = {
    t: 'n',
    v: totals.vatAmount,
    f: `${grandTotalCellRef}-${subtotalCellRef}`,
    z: '#,##0.00',
  };

  for (let r = firstItemRow1Based; r <= lastItemRow1Based; r++) {
    const cell = ws[`G${r}`];
    if (cell && cell.t === 'n') {
      cell.z = '#,##0.00';
    }
  }

  ws['!cols'] = [
    { wch: 8 },  // ลำดับ
    { wch: 38 }, // รายการ
    { wch: 16 }, // ยี่ห้อ
    { wch: 16 }, // มอก.
    { wch: 10 }, // จำนวน
    { wch: 16 }, // หน่วย / summary labels
    { wch: 18 }, // จำนวนเงิน
  ];

  ws['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: 6 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: 6 } },
    { s: { r: 2, c: 0 }, e: { r: 2, c: 6 } },
    { s: { r: 3, c: 0 }, e: { r: 3, c: 6 } },
    { s: { r: 5, c: 0 }, e: { r: 5, c: 6 } },
    { s: { r: 7, c: 1 }, e: { r: 7, c: 4 } },
    { s: { r: grandTotalRow1Based - 1, c: 0 }, e: { r: grandTotalRow1Based - 1, c: 4 } },
  ];

  return ws;
}

function makeUniqueSheetName(entry: BundleEntry, used: Set<string>): string {
  let base =
    entry.kind === 'delivery'
      ? 'ใบส่งสินค้า'
      : entry.company.role === 'owner'
        ? 'ใบเสนอราคา_เจ้าของ'
        : `ใบเสนอราคา_${entry.company.slotLabel.replace(/\s+/g, '')}`;

  base = base.replace(/[\\/?*[\]:]/g, '').slice(0, 28);
  let candidate = base;
  let counter = 2;
  while (used.has(candidate)) {
    candidate = `${base.slice(0, 26)}_${counter}`;
    counter++;
  }
  used.add(candidate);
  return candidate;
}

export function exportToExcel(doc: DocumentData, entries: BundleEntry[]): void {
  const wb = XLSX.utils.book_new();
  const usedNames = new Set<string>();

  entries.forEach((entry) => {
    const ws = buildWorksheetForEntry(entry);
    const sheetName = makeUniqueSheetName(entry, usedNames);
    XLSX.utils.book_append_sheet(wb, ws, sheetName);
  });

  const filename = buildExportFilename(doc, entries, 'xlsx');
  XLSX.writeFile(wb, filename);
}
