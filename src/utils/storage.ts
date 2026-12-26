import type {
  CompanyProfile,
  CompanySlotId,
  DocumentData,
  DocumentFontFamily,
  DocumentTemplateId,
  ExportBundleMode,
  LineItem,
  MarketQuoteOverride,
  SavedDraft,
} from '../types/document';
import { generateDocNumbers, getTodayIsoDate, parseNumericInput } from './thaiFormat';

const LEGACY_COMPANY_V2_KEY = 'sts_intl_company_profile_v2';
const COMPANIES_STORAGE_KEY = 'sts_intl_companies_v3';
const LEGACY_ACTIVE_DOC_V1_KEY = 'sts_intl_active_document_v1';
const ACTIVE_DOC_STORAGE_KEY = 'sts_intl_active_document_v2';
const DRAFTS_STORAGE_KEY = 'sts_intl_saved_drafts_v1';
const SAVED_UNITS_STORAGE_KEY = 'sts_intl_saved_units_v1';

export const MAX_LINE_ITEMS = 23;

export const DEFAULT_SAVED_UNITS: string[] = [
  'ชิ้น',
  'อัน',
  'ชุด',
  'ลูก',
  'เส้น',
  'คู่',
  'ใบ',
  'ขวด',
  'แกลลอน',
  'ลิตร',
  'กระป๋อง',
  'กล่อง',
  'ถัง',
  'เครื่อง',
  'เมตร',
  'งาน',
];

export const DEFAULT_RECIPIENT_TEXT =
  'ฝ่ายซ่อมบำรุงยานพาหนะ สำนักงานเลขานุการ สำนักงานป้องกันและบรรเทาสาธารณภัย';

export const DEFAULT_NOTES_TEXT = `- ราคาที่เสนอมานี้ยืนอยู่ได้ภายในกำหนด 90 วัน
- กำหนดส่งของไม่เกิน 15 วันทำการ นับถัดจากวันลงนามในใบสั่งซื้อ
- รับประกัน 6 เดือน`;

export const TEMPLATE_METADATA: Record<
  DocumentTemplateId,
  { name: string; description: string; accent: string }
> = {
  'classic-navy': {
    name: 'แบบทางการคลาสสิก (น้ำเงินเข้ม)',
    description: 'หัวกระดาษชิดซ้ายพร้อมกรอบเลขที่เอกสารด้านขวา เหมาะกับเจ้าของธุรกิจ',
    accent: '#1B365D',
  },
  'centered-formal': {
    name: 'แบบสมมาตรกึ่งกลาง (เทาเข้ม)',
    description: 'โลโก้และชื่อบริษัทจัดกึ่งกลางด้านบน คั่นด้วยเส้นคู่แบบมาตรฐาน',
    accent: '#1E293B',
  },
  'emerald-band': {
    name: 'แบบแถบหัวกระดาษสี (เขียวเข้ม)',
    description: 'แถบหัวกระดาษโปร่งสะอาดตา ตารางเส้นแนวนอนทันสมัย',
    accent: '#065F46',
  },
  'editorial-burgundy': {
    name: 'แบบเอกสารหัวเรื่องซ้าย-ขวา (แดงเลือดหมู)',
    description: 'ชื่อเอกสารเด่นด้านซ้าย ชื่อบริษัทชิดขวา พร้อมกรอบตารางเส้นบาง',
    accent: '#881337',
  },
  'modern-royal': {
    name: 'แบบโมเดิร์นเส้นนำสายตา (น้ำเงินรอยัล)',
    description: 'ข้อมูลผู้รับแบบแถบแนวนอนเต็มความกว้าง สลับแถวตารางอ่านง่าย',
    accent: '#1D4ED8',
  },
};

export const FONT_OPTIONS: { value: DocumentFontFamily; label: string }[] = [
  { value: 'Sarabun', label: 'Sarabun (สารบรรณ ทางการ)' },
  { value: 'Prompt', label: 'Prompt (พร้อมต์ เรขาคณิต)' },
  { value: 'Kanit', label: 'Kanit (คณิต ทันสมัย)' },
  { value: 'Noto Serif Thai', label: 'Noto Serif Thai (มีหัว คลาสสิก)' },
  { value: 'K2D', label: 'K2D (เคทูดี โครงสร้างคมชัด)' },
];

export function loadSavedUnits(): string[] {
  try {
    const raw = window.localStorage.getItem(SAVED_UNITS_STORAGE_KEY);
    if (!raw) return DEFAULT_SAVED_UNITS;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      const cleaned = parsed
        .map((u) => (typeof u === 'string' ? u.trim() : ''))
        .filter(Boolean);
      return cleaned.length > 0 ? Array.from(new Set(cleaned)) : DEFAULT_SAVED_UNITS;
    }
    return DEFAULT_SAVED_UNITS;
  } catch {
    return DEFAULT_SAVED_UNITS;
  }
}

export function saveSavedUnits(units: string[]): void {
  try {
    const cleaned = Array.from(new Set(units.map((u) => u.trim()).filter(Boolean)));
    window.localStorage.setItem(SAVED_UNITS_STORAGE_KEY, JSON.stringify(cleaned));
  } catch {
    // Ignore storage quota/private mode errors silently
  }
}

export function formatCompanyPhones(phones: [string, string, string] | string[] | undefined): string {
  if (!Array.isArray(phones)) return '';
  return phones
    .map((p) => (p || '').trim())
    .filter(Boolean)
    .join(', ');
}

export function getCompanyMonogram(company: CompanyProfile): string {
  const enWords = (company.nameEn || '')
    .replace(/[^A-Za-z\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 0 && !['LTD', 'PART', 'CO', 'INC', 'LIMITED'].includes(w.toUpperCase()));
  if (enWords.length >= 2) {
    return enWords
      .slice(0, 3)
      .map((w) => w[0].toUpperCase())
      .join('');
  }
  if (enWords.length === 1 && enWords[0].length >= 2) {
    return enWords[0].slice(0, 3).toUpperCase();
  }
  if (company.id === 'owner') return 'STS';
  const idx = company.id.replace('market_', '');
  return `M${idx}`;
}

export function createEmptyLineItem(): LineItem {
  return {
    id: `item_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    description: '',
    brand: '',
    tis: '',
    quantity: '',
    unit: '',
    amount: '',
  };
}

export function createDefaultLineItems(seedItems: LineItem[] = []): LineItem[] {
  const base = seedItems.slice(0, MAX_LINE_ITEMS);
  const missing = Math.max(0, MAX_LINE_ITEMS - base.length);
  const extras = Array.from({ length: missing }, () => createEmptyLineItem());
  return [...base, ...extras];
}

export function normalizeLineItems(rawItems: unknown): LineItem[] {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    return createDefaultLineItems();
  }
  const normalized = rawItems.slice(0, MAX_LINE_ITEMS).map((raw, idx) => {
    const item = (raw && typeof raw === 'object' ? raw : {}) as Partial<LineItem>;
    return {
      id: typeof item.id === 'string' && item.id ? item.id : `item_${Date.now()}_${idx}`,
      description: typeof item.description === 'string' ? item.description : '',
      brand: typeof item.brand === 'string' ? item.brand : '',
      tis: typeof item.tis === 'string' ? item.tis : '',
      quantity: typeof item.quantity === 'string' ? item.quantity : '',
      unit: typeof item.unit === 'string' ? item.unit : '',
      amount: typeof item.amount === 'string' ? item.amount : '',
    };
  });
  return createDefaultLineItems(normalized);
}

export const DEFAULT_COMPANIES: CompanyProfile[] = [
  {
    id: 'owner',
    role: 'owner',
    slotLabel: 'เจ้าของธุรกิจ',
    templateId: 'classic-navy',
    fontFamily: 'Sarabun',
    logoDataUrl: '',
    showMonogramFallback: true,
    nameTh: 'ห้างหุ้นส่วนจำกัด เอส.ที.เอส.อินเตอร์เนชั่นแนล',
    nameEn: 'S.T.S.INTERNATIONAL LTD., PART',
    address: '166/447 ซอยพหลโยธิน 52 แยก 11-1 แขวงคลองถนน เขตสายไหม กรุงเทพฯ 10220',
    taxId: '0103554051844',
    branch: 'สำนักงานใหญ่',
    phones: ['02-972-7696', '099-794-2891', ''],
    email: '',
    bankInfo: '',
    defaultQuoterName: '',
    defaultApproverName: '',
    defaultDelivererName: '',
  },
  {
    id: 'market_1',
    role: 'market',
    slotLabel: 'บริษัทในตลาด 1',
    templateId: 'centered-formal',
    fontFamily: 'Prompt',
    logoDataUrl: '',
    showMonogramFallback: true,
    nameTh: 'พงศ์เจริญอะไหล่',
    nameEn: '',
    address: '24/9 ถนนมหาไชย แขวงสำราญราษฎร์ เขตพระนคร จังหวัดกรุงเทพ 10200',
    taxId: '3101203514844',
    branch: '',
    phones: ['02-221-5393', '', ''],
    email: '',
    bankInfo: '',
    defaultQuoterName: 'นางวนิดา ไทยเจริญ',
    defaultApproverName: '',
    defaultDelivererName: '',
  },
  {
    id: 'market_2',
    role: 'market',
    slotLabel: 'บริษัทในตลาด 2',
    templateId: 'emerald-band',
    fontFamily: 'Kanit',
    logoDataUrl: '',
    showMonogramFallback: true,
    nameTh: 'บริษัท ฐานะเจริญกิจ (1999) จำกัด',
    nameEn: '',
    address: '33/56 ซอยอนามัยงามเจริญ 9 แขวงท่าข้าม เขตบางขุนเทียน จังหวัดกรุงเทพ 10150',
    taxId: '0103542021678',
    branch: 'สำนักงานใหญ่',
    phones: ['081-7354558', '', ''],
    email: '',
    bankInfo: '',
    defaultQuoterName: 'นายพรชัย ฐานะเจริญกิจ',
    defaultApproverName: '',
    defaultDelivererName: '',
  },
  {
    id: 'market_3',
    role: 'market',
    slotLabel: 'บริษัทในตลาด 3',
    templateId: 'editorial-burgundy',
    fontFamily: 'Noto Serif Thai',
    logoDataUrl: '',
    showMonogramFallback: true,
    nameTh: '',
    nameEn: '',
    address: '',
    taxId: '',
    branch: 'สำนักงานใหญ่',
    phones: ['', '', ''],
    email: '',
    bankInfo: '',
    defaultQuoterName: '',
    defaultApproverName: '',
    defaultDelivererName: '',
  },
  {
    id: 'market_4',
    role: 'market',
    slotLabel: 'บริษัทในตลาด 4',
    templateId: 'modern-royal',
    fontFamily: 'K2D',
    logoDataUrl: '',
    showMonogramFallback: true,
    nameTh: '',
    nameEn: '',
    address: '',
    taxId: '',
    branch: 'สำนักงานใหญ่',
    phones: ['', '', ''],
    email: '',
    bankInfo: '',
    defaultQuoterName: '',
    defaultApproverName: '',
    defaultDelivererName: '',
  },
];

export function getCompanyById(companies: CompanyProfile[], id: CompanySlotId): CompanyProfile {
  return companies.find((c) => c.id === id) || companies[0] || DEFAULT_COMPANIES[0];
}

function normalizePhones(raw: unknown, fallback: [string, string, string]): [string, string, string] {
  if (Array.isArray(raw)) {
    return [
      typeof raw[0] === 'string' ? raw[0] : '',
      typeof raw[1] === 'string' ? raw[1] : '',
      typeof raw[2] === 'string' ? raw[2] : '',
    ];
  }
  if (typeof raw === 'string' && raw.trim()) {
    const parts = raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    return [parts[0] || '', parts[1] || '', parts[2] || ''];
  }
  return fallback;
}

export function loadCompanies(): CompanyProfile[] {
  try {
    const rawV3 = window.localStorage.getItem(COMPANIES_STORAGE_KEY);
    if (rawV3) {
      const parsed = JSON.parse(rawV3) as Partial<CompanyProfile>[];
      if (Array.isArray(parsed)) {
        return DEFAULT_COMPANIES.map((def) => {
          const match = parsed.find((p) => p && p.id === def.id);
          if (!match) return def;

          // If a default-seeded market slot was previously saved completely blank, hydrate its new defaults
          const savedPhones = normalizePhones(match.phones, ['', '', '']);
          const isBlankMarketWithDefaults =
            def.role === 'market' &&
            Boolean(def.nameTh.trim()) &&
            !match.nameTh?.trim() &&
            !match.taxId?.trim() &&
            !match.address?.trim() &&
            !formatCompanyPhones(savedPhones) &&
            !match.defaultQuoterName?.trim();

          if (isBlankMarketWithDefaults) {
            return {
              ...def,
              logoDataUrl: typeof match.logoDataUrl === 'string' ? match.logoDataUrl : def.logoDataUrl,
              showMonogramFallback:
                typeof match.showMonogramFallback === 'boolean'
                  ? match.showMonogramFallback
                  : def.showMonogramFallback,
              templateId: match.templateId || def.templateId,
              fontFamily: match.fontFamily || def.fontFamily,
            };
          }

          return {
            ...def,
            ...match,
            id: def.id,
            role: def.role,
            slotLabel: def.slotLabel,
            phones: normalizePhones(match.phones, def.phones),
            nameTh:
              def.id === 'owner'
                ? match.nameTh?.trim()
                  ? match.nameTh
                  : def.nameTh
                : match.nameTh ?? '',
          };
        });
      }
    }

    const rawV2 = window.localStorage.getItem(LEGACY_COMPANY_V2_KEY);
    if (rawV2) {
      const legacy = JSON.parse(rawV2) as Record<string, unknown>;
      return DEFAULT_COMPANIES.map((def) => {
        if (def.id !== 'owner') return def;
        return {
          ...def,
          nameTh:
            typeof legacy.nameTh === 'string' && legacy.nameTh.trim()
              ? legacy.nameTh
              : def.nameTh,
          nameEn: typeof legacy.nameEn === 'string' ? legacy.nameEn : def.nameEn,
          address: typeof legacy.address === 'string' ? legacy.address : def.address,
          taxId: typeof legacy.taxId === 'string' ? legacy.taxId : def.taxId,
          branch: typeof legacy.branch === 'string' ? legacy.branch : def.branch,
          phones: normalizePhones(legacy.phone, def.phones),
          email: typeof legacy.email === 'string' ? legacy.email : def.email,
          bankInfo: typeof legacy.bankInfo === 'string' ? legacy.bankInfo : def.bankInfo,
          defaultQuoterName:
            typeof legacy.defaultQuoterName === 'string' ? legacy.defaultQuoterName : '',
          defaultApproverName:
            typeof legacy.defaultApproverName === 'string' ? legacy.defaultApproverName : '',
          defaultDelivererName:
            typeof legacy.defaultDelivererName === 'string' ? legacy.defaultDelivererName : '',
        };
      });
    }

    return DEFAULT_COMPANIES;
  } catch {
    return DEFAULT_COMPANIES;
  }
}

export function saveCompanies(companies: CompanyProfile[]): void {
  try {
    window.localStorage.setItem(COMPANIES_STORAGE_KEY, JSON.stringify(companies));
  } catch {
    // Ignore storage quota/private mode errors silently
  }
}

function makeDefaultMarketOverride(isoDate: string, prefix: string, seq: number): MarketQuoteOverride {
  const parts = isoDate ? isoDate.split('-') : getTodayIsoDate().split('-');
  const beYear = Number(parts[0] || new Date().getFullYear()) + 543;
  const month = parts[1] || '01';
  const seqStr = String(seq).padStart(3, '0');
  return {
    quotationNo: `${prefix}-${beYear}${month}-${seqStr}`,
    quotationDate: isoDate,
    priceAdjustPercent: '0',
  };
}

export function buildMarketComparisonDoc(
  baseDoc: DocumentData,
  marketCompany: CompanyProfile,
  override: MarketQuoteOverride
): DocumentData {
  const pct = Number.parseFloat((override.priceAdjustPercent || '0').replace(/,/g, ''));
  const multiplier = Number.isFinite(pct) && pct !== 0 ? 1 + pct / 100 : 1;

  const adjustedItems: LineItem[] = baseDoc.items.map((item) => {
    const raw = parseNumericInput(item.amount);
    if (raw <= 0 || multiplier === 1) return item;
    const adjusted = Math.round(raw * multiplier * 100) / 100;
    return {
      ...item,
      amount: adjusted.toFixed(2),
    };
  });

  return {
    ...baseDoc,
    issuerId: marketCompany.id,
    quotationNo: override.quotationNo?.trim() || baseDoc.quotationNo,
    quotationDate: override.quotationDate || baseDoc.quotationDate,
    items: adjustedItems,
    quoterName: marketCompany.defaultQuoterName || baseDoc.quoterName,
    approverName: marketCompany.defaultApproverName || baseDoc.approverName,
  };
}

export function createNewDocument(
  company: CompanyProfile,
  seq = 1,
  bundleMode: ExportBundleMode = 'owner_plus_market_1_2'
): DocumentData {
  const today = getTodayIsoDate();
  const { quotationNo, deliveryNo } = generateDocNumbers(today, seq);

  return {
    id: `doc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    issuerId: company.id,
    bundleMode,
    quotationNo,
    quotationDate: today,
    deliveryNo,
    deliveryDate: today,
    syncDeliveryDate: true,
    customerName: DEFAULT_RECIPIENT_TEXT,
    notes: DEFAULT_NOTES_TEXT,
    priceMode: 'inclusive',
    items: createDefaultLineItems(),
    market1Override: makeDefaultMarketOverride(today, 'Q1', seq),
    market2Override: makeDefaultMarketOverride(today, 'Q2', seq),
    quoterName: company.defaultQuoterName || '',
    approverName: company.defaultApproverName || '',
    delivererName: company.defaultDelivererName || '',
    receiverName: '',
    updatedAt: new Date().toISOString(),
  };
}

export function createSampleDocument(
  company: CompanyProfile,
  bundleMode: ExportBundleMode = 'owner_plus_market_1_2'
): DocumentData {
  const today = getTodayIsoDate();
  const { quotationNo, deliveryNo } = generateDocNumbers(today, 1);

  return {
    id: `doc_${Date.now()}`,
    issuerId: company.id,
    bundleMode,
    quotationNo,
    quotationDate: today,
    deliveryNo,
    deliveryDate: today,
    syncDeliveryDate: true,
    customerName: DEFAULT_RECIPIENT_TEXT,
    notes: DEFAULT_NOTES_TEXT,
    priceMode: 'inclusive',
    items: createDefaultLineItems([
      {
        id: 'sample_1',
        description: 'แบตเตอรี่รถยนต์บรรทุก 12V 120Ah แบบกึ่งแห้ง',
        brand: 'GS Battery',
        tis: 'มอก. 683-2530',
        quantity: '2',
        unit: 'ลูก',
        amount: '12840',
      },
      {
        id: 'sample_2',
        description: 'ชุดผ้าเบรกหน้า-หลัง รถบรรทุกน้ำดับเพลิง',
        brand: 'Bendix',
        tis: 'มอก. 97-2557',
        quantity: '1',
        unit: 'ชุด',
        amount: '9630',
      },
      {
        id: 'sample_3',
        description: 'น้ำมันเครื่องดีเซลสังเคราะห์แท้ 15W-40 (6 ลิตร)',
        brand: 'PTT Lubricants',
        tis: '-',
        quantity: '2',
        unit: 'แกลลอน',
        amount: '4815',
      },
    ]),
    market1Override: {
      ...makeDefaultMarketOverride(today, 'Q1', 1),
      priceAdjustPercent: '3',
    },
    market2Override: {
      ...makeDefaultMarketOverride(today, 'Q2', 1),
      priceAdjustPercent: '5',
    },
    quoterName: company.defaultQuoterName || 'ฝ่ายขาย',
    approverName: company.defaultApproverName || 'ผู้จัดการทั่วไป',
    delivererName: company.defaultDelivererName || 'เจ้าหน้าที่จัดส่ง',
    receiverName: '',
    updatedAt: new Date().toISOString(),
  };
}

export function loadActiveDocument(companies: CompanyProfile[]): DocumentData {
  const defaultOwner = companies[0] || DEFAULT_COMPANIES[0];
  try {
    const rawV2 = window.localStorage.getItem(ACTIVE_DOC_STORAGE_KEY);
    if (rawV2) {
      const parsed = JSON.parse(rawV2) as Partial<DocumentData>;
      const issuerId: CompanySlotId =
        parsed.issuerId && companies.some((c) => c.id === parsed.issuerId)
          ? parsed.issuerId
          : 'owner';
      const base = createNewDocument(getCompanyById(companies, issuerId));
      return {
        ...base,
        ...parsed,
        issuerId,
        bundleMode: parsed.bundleMode || base.bundleMode,
        customerName: parsed.customerName ?? DEFAULT_RECIPIENT_TEXT,
        notes: parsed.notes ?? DEFAULT_NOTES_TEXT,
        market1Override: { ...base.market1Override, ...(parsed.market1Override || {}) },
        market2Override: { ...base.market2Override, ...(parsed.market2Override || {}) },
        items: normalizeLineItems(parsed.items),
      };
    }

    const rawV1 = window.localStorage.getItem(LEGACY_ACTIVE_DOC_V1_KEY);
    if (rawV1) {
      const legacy = JSON.parse(rawV1) as Partial<DocumentData>;
      const base = createNewDocument(defaultOwner);
      return {
        ...base,
        quotationNo: legacy.quotationNo || base.quotationNo,
        quotationDate: legacy.quotationDate || base.quotationDate,
        deliveryNo: legacy.deliveryNo || base.deliveryNo,
        deliveryDate: legacy.deliveryDate || base.deliveryDate,
        syncDeliveryDate: legacy.syncDeliveryDate ?? true,
        customerName: DEFAULT_RECIPIENT_TEXT,
        notes: DEFAULT_NOTES_TEXT,
        priceMode: legacy.priceMode || 'inclusive',
        items: normalizeLineItems(legacy.items),
        quoterName: legacy.quoterName || base.quoterName,
        approverName: legacy.approverName || base.approverName,
        delivererName: legacy.delivererName || base.delivererName,
        receiverName: legacy.receiverName || base.receiverName,
      };
    }

    return createNewDocument(defaultOwner);
  } catch {
    return createNewDocument(defaultOwner);
  }
}

export function saveActiveDocument(doc: DocumentData): void {
  try {
    window.localStorage.setItem(ACTIVE_DOC_STORAGE_KEY, JSON.stringify(doc));
  } catch {
    // Ignore quota/private mode errors silently
  }
}

export function loadSavedDrafts(): SavedDraft[] {
  try {
    const raw = window.localStorage.getItem(DRAFTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveDraftToDevice(doc: DocumentData): SavedDraft[] {
  const existing = loadSavedDrafts();
  const entry: SavedDraft = {
    id: doc.id,
    savedAt: new Date().toISOString(),
    data: { ...doc, updatedAt: new Date().toISOString() },
  };
  const filtered = existing.filter((d) => d.id !== doc.id);
  const next = [entry, ...filtered].slice(0, 40);
  try {
    window.localStorage.setItem(DRAFTS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore quota errors
  }
  return next;
}

export function deleteDraftFromDevice(id: string): SavedDraft[] {
  const existing = loadSavedDrafts();
  const next = existing.filter((d) => d.id !== id);
  try {
    window.localStorage.setItem(DRAFTS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore quota errors
  }
  return next;
}
