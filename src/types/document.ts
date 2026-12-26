export type PriceMode = 'inclusive' | 'exclusive';

export type CompanySlotId = 'owner' | 'market_1' | 'market_2' | 'market_3' | 'market_4';
export type CompanyRole = 'owner' | 'market';

export type ExportBundleMode = 'market_1_2' | 'owner_plus_market_1_2' | 'single';

export type DocumentTemplateId =
  | 'classic-navy'
  | 'centered-formal'
  | 'emerald-band'
  | 'editorial-burgundy'
  | 'modern-royal';

export type DocumentFontFamily =
  | 'Sarabun'
  | 'Prompt'
  | 'Kanit'
  | 'Noto Serif Thai'
  | 'K2D';

export interface CompanyProfile {
  id: CompanySlotId;
  role: CompanyRole;
  slotLabel: string;
  templateId: DocumentTemplateId;
  fontFamily: DocumentFontFamily;
  logoDataUrl: string;
  showMonogramFallback: boolean;
  nameTh: string;
  nameEn: string;
  address: string;
  taxId: string;
  branch: string;
  /** 3 dedicated phone number fields */
  phones: [string, string, string];
  email: string;
  bankInfo: string;
  defaultQuoterName: string;
  defaultApproverName: string;
  defaultDelivererName: string;
}

export interface LineItem {
  id: string;
  description: string;
  brand: string;
  tis: string;
  quantity: string;
  unit: string;
  /**
   * Raw user-entered numeric string so decimal/empty editing feels natural
   * without cursor jumps. Represents จำนวนเงิน (ราคารวมภาษี when priceMode === 'inclusive',
   * or ราคาสินค้าก่อนภาษี when priceMode === 'exclusive').
   */
  amount: string;
}

export interface MarketQuoteOverride {
  quotationNo: string;
  quotationDate: string;
  /** Optional % adjustment applied to base line prices for comparison quotes (e.g. 0, 3, 5) */
  priceAdjustPercent: string;
}

export interface DocumentData {
  id: string;
  issuerId: CompanySlotId;
  bundleMode: ExportBundleMode;
  quotationNo: string;
  quotationDate: string; // YYYY-MM-DD
  deliveryNo: string;
  deliveryDate: string; // YYYY-MM-DD
  syncDeliveryDate: boolean;
  /** Simplified recipient field: เรียน ... */
  customerName: string;
  notes: string;
  priceMode: PriceMode;
  items: LineItem[];
  market1Override: MarketQuoteOverride;
  market2Override: MarketQuoteOverride;
  quoterName: string;
  approverName: string;
  delivererName: string;
  receiverName: string;
  updatedAt: string;
}

export interface SavedDraft {
  id: string;
  savedAt: string;
  data: DocumentData;
}

export interface CalculationSummary {
  subtotalBeforeVat: number;
  vatAmount: number;
  grandTotal: number;
  bahtText: string;
}
