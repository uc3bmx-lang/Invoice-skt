import type { CalculationSummary, LineItem, PriceMode } from '../types/document';

const THAI_MONTHS = [
  'มกราคม',
  'กุมภาพันธ์',
  'มีนาคม',
  'เมษายน',
  'พฤษภาคม',
  'มิถุนายน',
  'กรกฎาคม',
  'สิงหาคม',
  'กันยายน',
  'ตุลาคม',
  'พฤศจิกายน',
  'ธันวาคม',
];

const THAI_DIGITS = ['ศูนย์', 'หนึ่ง', 'สอง', 'สาม', 'สี่', 'ห้า', 'หก', 'เจ็ด', 'แปด', 'เก้า'];
const THAI_POSITIONS = ['', 'สิบ', 'ร้อย', 'พัน', 'หมื่น', 'แสน', 'ล้าน'];

export function parseNumericInput(raw: string): number {
  if (!raw) return 0;
  const cleaned = raw.replace(/,/g, '').trim();
  const parsed = Number.parseFloat(cleaned);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
}

export function formatCurrency(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return safe.toLocaleString('th-TH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function getLineDisplayVatIncluded(item: LineItem, priceMode: PriceMode): number {
  const raw = parseNumericInput(item.amount);
  if (priceMode === 'inclusive') {
    return Math.round(raw * 100) / 100;
  }
  return Math.round(raw * 1.07 * 100) / 100;
}

/**
 * Calculates ราคาสินค้า (before VAT), ภาษีมูลค่าเพิ่ม 7%, and ราคารวมภาษี
 * using exact integer satang math so subtotal + vat === grandTotal always.
 */
export function calculateDocumentTotals(
  items: LineItem[],
  priceMode: PriceMode
): CalculationSummary {
  const sumEnteredSatang = items.reduce((acc, item) => {
    const val = parseNumericInput(item.amount);
    return acc + Math.round(val * 100);
  }, 0);

  let subtotalSatang = 0;
  let vatSatang = 0;
  let grandTotalSatang = 0;

  if (priceMode === 'inclusive') {
    grandTotalSatang = sumEnteredSatang;
    subtotalSatang = Math.round(grandTotalSatang / 1.07);
    vatSatang = grandTotalSatang - subtotalSatang;
  } else {
    subtotalSatang = sumEnteredSatang;
    vatSatang = Math.round(subtotalSatang * 0.07);
    grandTotalSatang = subtotalSatang + vatSatang;
  }

  const subtotalBeforeVat = subtotalSatang / 100;
  const vatAmount = vatSatang / 100;
  const grandTotal = grandTotalSatang / 100;

  return {
    subtotalBeforeVat,
    vatAmount,
    grandTotal,
    bahtText: toThaiBahtText(grandTotal),
  };
}

function readThaiIntegerGroup(numStr: string): string {
  let result = '';
  const len = numStr.length;

  for (let i = 0; i < len; i++) {
    const digit = Number(numStr[i]);
    const pos = len - i - 1;

    if (digit === 0) continue;

    if (pos === 0 && digit === 1 && len > 1) {
      result += 'เอ็ด';
    } else if (pos === 1 && digit === 2) {
      result += 'ยี่สิบ';
    } else if (pos === 1 && digit === 1) {
      result += 'สิบ';
    } else {
      result += THAI_DIGITS[digit] + THAI_POSITIONS[pos];
    }
  }

  return result;
}

function readThaiInteger(num: number): string {
  if (num === 0) return 'ศูนย์';
  const str = Math.floor(num).toString();
  const chunks: string[] = [];

  for (let i = str.length; i > 0; i -= 6) {
    chunks.unshift(str.slice(Math.max(0, i - 6), i));
  }

  return chunks
    .map((chunk, idx) => {
      const n = Number(chunk);
      if (n === 0) return '';
      const text = readThaiIntegerGroup(n.toString());
      const millionCount = chunks.length - idx - 1;
      return text + 'ล้าน'.repeat(millionCount);
    })
    .join('');
}

export function toThaiBahtText(amount: number): string {
  const safe = Number.isFinite(amount) && amount > 0 ? amount : 0;
  const totalSatang = Math.round(safe * 100);
  const baht = Math.floor(totalSatang / 100);
  const satang = totalSatang % 100;

  if (baht === 0 && satang === 0) {
    return 'ศูนย์บาทถ้วน';
  }

  let output = '';
  if (baht > 0) {
    output += readThaiInteger(baht) + 'บาท';
  }
  if (satang === 0) {
    output += 'ถ้วน';
  } else {
    output += readThaiInteger(satang) + 'สตางค์';
  }

  return output;
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatThaiDate(isoDate: string): string {
  if (!isoDate) return '-';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const year = Number(parts[0]);
  const monthIdx = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  if (!year || monthIdx < 0 || monthIdx > 11 || !day) return isoDate;
  const beYear = year + 543;
  return `${day} ${THAI_MONTHS[monthIdx]} ${beYear}`;
}

export function formatThaiDateShort(isoDate: string): string {
  if (!isoDate) return '-';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const year = Number(parts[0]);
  const month = parts[1];
  const day = parts[2];
  if (!year) return isoDate;
  return `${day}/${month}/${year + 543}`;
}

export function generateDocNumbers(isoDate: string, seq = 1): { quotationNo: string; deliveryNo: string } {
  const parts = isoDate ? isoDate.split('-') : getTodayIsoDate().split('-');
  const beYear = Number(parts[0] || new Date().getFullYear()) + 543;
  const month = parts[1] || '01';
  const seqStr = String(seq).padStart(3, '0');
  return {
    quotationNo: `QT-${beYear}${month}-${seqStr}`,
    deliveryNo: `DN-${beYear}${month}-${seqStr}`,
  };
}

export function sanitizeFilename(value: string): string {
  return value.replace(/[^a-zA-Z0-9ก-๙_-]/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '') || 'document';
}
