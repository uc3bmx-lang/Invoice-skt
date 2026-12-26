import React, { useState } from 'react';
import { ArrowDown, ArrowUp, ListPlus, Plus, RefreshCw, Settings2, Trash2, X } from 'lucide-react';
import type {
  CompanyProfile,
  CompanySlotId,
  DocumentData,
  ExportBundleMode,
  LineItem,
  MarketQuoteOverride,
  PriceMode,
} from '../types/document';
import {
  createEmptyLineItem,
  getCompanyById,
  getCompanyMonogram,
  MAX_LINE_ITEMS,
  TEMPLATE_METADATA,
} from '../utils/storage';
import {
  calculateDocumentTotals,
  formatCurrency,
  formatThaiDate,
  generateDocNumbers,
  getLineDisplayVatIncluded,
} from '../utils/thaiFormat';
import { UnitPicker } from './UnitPicker';

interface DocumentEditorFormProps {
  doc: DocumentData;
  companies: CompanyProfile[];
  activeCompany: CompanyProfile;
  savedUnits: string[];
  onChange: (next: DocumentData) => void;
  onSelectIssuer: (companyId: CompanySlotId) => void;
  onOpenCompanySettings: (companyId: CompanySlotId) => void;
  onAddSavedUnit: (unit: string) => void;
  onRemoveSavedUnit: (unit: string) => void;
}

export const DocumentEditorForm: React.FC<DocumentEditorFormProps> = ({
  doc,
  companies,
  activeCompany,
  savedUnits,
  onChange,
  onSelectIssuer,
  onOpenCompanySettings,
  onAddSavedUnit,
  onRemoveSavedUnit,
}) => {
  const [showUnitManager, setShowUnitManager] = useState(false);
  const [newUnitInput, setNewUnitInput] = useState('');

  const isOwnerBundle = doc.bundleMode === 'owner_plus_market_1_2';
  const isMarketPairOnly = doc.bundleMode === 'market_1_2';
  const isSingleMode = doc.bundleMode === 'single';
  const showOwnerFields = isOwnerBundle || (isSingleMode && activeCompany.role === 'owner');
  const showMarket12Overrides = isOwnerBundle || isMarketPairOnly;

  const market1 = getCompanyById(companies, 'market_1');
  const market2 = getCompanyById(companies, 'market_2');
  const totals = calculateDocumentTotals(doc.items, doc.priceMode);

  const updateField = <K extends keyof DocumentData>(key: K, value: DocumentData[K]) => {
    const next: DocumentData = {
      ...doc,
      [key]: value,
      updatedAt: new Date().toISOString(),
    };
    if (key === 'quotationDate' && doc.syncDeliveryDate) {
      next.deliveryDate = value as string;
    }
    onChange(next);
  };

  const updateMarketOverride = (
    slot: 'market1Override' | 'market2Override',
    patch: Partial<MarketQuoteOverride>
  ) => {
    onChange({
      ...doc,
      [slot]: {
        ...doc[slot],
        ...patch,
      },
      updatedAt: new Date().toISOString(),
    });
  };

  const handleBundleModeChange = (mode: ExportBundleMode) => {
    onChange({
      ...doc,
      bundleMode: mode,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleToggleSyncDate = (checked: boolean) => {
    onChange({
      ...doc,
      syncDeliveryDate: checked,
      deliveryDate: checked ? doc.quotationDate : doc.deliveryDate,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleAutoGenerateNumbers = () => {
    const randomSeq = Math.floor(Math.random() * 90) + 1;
    const { quotationNo, deliveryNo } = generateDocNumbers(doc.quotationDate, randomSeq);
    const parts = (doc.quotationDate || '').split('-');
    const beYear = Number(parts[0] || new Date().getFullYear()) + 543;
    const month = parts[1] || '01';
    const seqStr = String(randomSeq).padStart(3, '0');

    onChange({
      ...doc,
      quotationNo,
      deliveryNo,
      market1Override: {
        ...doc.market1Override,
        quotationNo: `Q1-${beYear}${month}-${seqStr}`,
      },
      market2Override: {
        ...doc.market2Override,
        quotationNo: `Q2-${beYear}${month}-${seqStr}`,
      },
      updatedAt: new Date().toISOString(),
    });
  };

  const handleItemChange = (id: string, field: keyof LineItem, value: string) => {
    const nextItems = doc.items.map((item) => (item.id === id ? { ...item, [field]: value } : item));
    onChange({
      ...doc,
      items: nextItems,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleAddItem = () => {
    if (doc.items.length >= MAX_LINE_ITEMS) return;
    onChange({
      ...doc,
      items: [...doc.items, createEmptyLineItem()],
      updatedAt: new Date().toISOString(),
    });
  };

  const handleExpandTo23Rows = () => {
    if (doc.items.length >= MAX_LINE_ITEMS) return;
    const needed = MAX_LINE_ITEMS - doc.items.length;
    const extras = Array.from({ length: needed }, () => createEmptyLineItem());
    onChange({
      ...doc,
      items: [...doc.items, ...extras],
      updatedAt: new Date().toISOString(),
    });
  };

  const handleRemoveItem = (id: string) => {
    const remaining = doc.items.filter((item) => item.id !== id);
    onChange({
      ...doc,
      items: remaining.length > 0 ? remaining : [createEmptyLineItem()],
      updatedAt: new Date().toISOString(),
    });
  };

  const handleMoveItem = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= doc.items.length) return;
    const copy = [...doc.items];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    onChange({
      ...doc,
      items: copy,
      updatedAt: new Date().toISOString(),
    });
  };

  const handlePriceModeChange = (mode: PriceMode) => {
    onChange({
      ...doc,
      priceMode: mode,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleCreateUnitFromManager = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newUnitInput.trim();
    if (!cleaned) return;
    onAddSavedUnit(cleaned);
    setNewUnitInput('');
  };

  const inputBase =
    'w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-[#1B365D] focus:outline-none focus:ring-2 focus:ring-[#1B365D]/15 min-h-[42px]';
  const cellInput =
    'w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1B365D] focus:outline-none focus:ring-2 focus:ring-[#1B365D]/15 min-h-[40px]';
  const labelBase = 'block text-xs font-semibold text-slate-700 mb-1.5';

  return (
    <div className="space-y-6">
      {/* Section 0: Export Bundle & Company Selector */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-base font-bold text-slate-900">รูปแบบชุดเอกสารที่ต้องการออกในไฟล์เดียว</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              สร้างใบเสนอราคาจากบริษัทในตลาด 1 และบริษัทในตลาด 2 เรียงอยู่ในไฟล์เดียวกัน หรือรวมกับเจ้าของธุรกิจได้ทันที
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenCompanySettings(isMarketPairOnly ? 'market_1' : activeCompany.id)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Settings2 className="h-3.5 w-3.5" />
            ตั้งค่าข้อมูล 5 บริษัท
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {(
            [
              {
                id: 'owner_plus_market_1_2' as const,
                title: 'ชุดครบ (เจ้าของ + ตลาด 1 + ตลาด 2)',
                desc: 'ใบเสนอราคา+ส่งของเจ้าของ ต่อด้วยใบเสนอราคาตลาด 1 และตลาด 2 ในไฟล์เดียว',
              },
              {
                id: 'market_1_2' as const,
                title: 'เฉพาะตลาด 1 + ตลาด 2 (ไฟล์เดียว)',
                desc: 'ใบเสนอราคาบริษัทในตลาด 1 ต่อด้วยบริษัทในตลาด 2 ในไฟล์เดียวกัน',
              },
              {
                id: 'single' as const,
                title: 'ออกเฉพาะบริษัทที่เลือก',
                desc: 'เลือกออกเอกสารทีละบริษัทจากทั้งหมด 5 บริษัท',
              },
            ]
          ).map((opt) => {
            const active = doc.bundleMode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleBundleModeChange(opt.id)}
                className={`text-left rounded-lg border p-3.5 transition-colors cursor-pointer ${
                  active
                    ? 'border-[#1B365D] bg-[#1B365D]/[0.04] ring-1 ring-[#1B365D]'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="text-xs font-bold text-slate-900">{opt.title}</div>
                <div className="mt-1 text-[11px] text-slate-500 leading-relaxed">{opt.desc}</div>
              </button>
            );
          })}
        </div>

        {isSingleMode && (
          <div className="mt-4 pt-4 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
            {companies.map((comp) => {
              const active = comp.id === activeCompany.id;
              const meta = TEMPLATE_METADATA[comp.templateId];
              return (
                <button
                  key={comp.id}
                  type="button"
                  onClick={() => onSelectIssuer(comp.id)}
                  className={`text-left rounded-lg border p-3 transition-colors cursor-pointer ${
                    active
                      ? 'border-[#1B365D] bg-[#1B365D]/[0.04] ring-1 ring-[#1B365D]'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    {comp.logoDataUrl ? (
                      <img
                        src={comp.logoDataUrl}
                        alt={comp.nameTh || comp.slotLabel}
                        referrerPolicy="no-referrer"
                        className="h-7 w-7 rounded object-contain border border-slate-200 bg-white p-0.5 shrink-0"
                      />
                    ) : (
                      <span
                        className="h-7 w-7 rounded flex items-center justify-center text-[10px] font-bold text-white shrink-0"
                        style={{ backgroundColor: meta.accent }}
                      >
                        {getCompanyMonogram(comp)}
                      </span>
                    )}
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 truncate">{comp.slotLabel}</div>
                      <div className="text-[11px] text-slate-500 truncate">
                        {comp.role === 'owner' ? 'เสนอราคา+ส่งของ' : 'เสนอราคาเท่านั้น'}
                      </div>
                    </div>
                  </div>
                  <div
                    className={`mt-2 text-[11px] truncate ${
                      comp.nameTh.trim() ? 'text-slate-700 font-medium' : 'text-slate-400'
                    }`}
                  >
                    {comp.nameTh.trim() || 'ยังไม่กรอกชื่อ'}
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {showMarket12Overrides && (!market1.nameTh.trim() || !market2.nameTh.trim()) && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-900">
            <span>
              กรุณากรอกข้อมูลชื่อบริษัท โลโก้ และที่อยู่ของ{' '}
              <strong>
                {[
                  !market1.nameTh.trim() ? 'บริษัทในตลาด 1' : '',
                  !market2.nameTh.trim() ? 'บริษัทในตลาด 2' : '',
                ]
                  .filter(Boolean)
                  .join(' และ ')}
              </strong>{' '}
              เพื่อให้แสดงบนหัวกระดาษ
            </span>
            <button
              type="button"
              onClick={() => onOpenCompanySettings(!market1.nameTh.trim() ? 'market_1' : 'market_2')}
              className="font-semibold underline hover:text-amber-950 cursor-pointer"
            >
              ไปกรอกข้อมูลบริษัท
            </button>
          </div>
        )}
      </section>

      {/* Section 1: Document Numbers & Dates */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-base font-bold text-slate-900">เลขที่และวันที่เอกสาร</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              แก้ไขเลขที่และวันที่ได้อิสระ พร้อมปรับราคาคู่เทียบของบริษัทในตลาด 1 และ 2 ได้
            </p>
          </div>
          <button
            type="button"
            onClick={handleAutoGenerateNumbers}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            สร้างเลขที่อัตโนมัติ
          </button>
        </div>

        {!isMarketPairOnly && (
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="quotationNo" className={labelBase}>
                เลขที่ใบเสนอราคา {isOwnerBundle ? '(เจ้าของธุรกิจ)' : ''}
              </label>
              <input
                id="quotationNo"
                type="text"
                value={doc.quotationNo}
                onChange={(e) => updateField('quotationNo', e.target.value)}
                placeholder="เช่น QT-256912-001"
                className={`${inputBase} font-mono`}
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="quotationDate" className="text-xs font-semibold text-slate-700">
                  วันที่ใบเสนอราคา
                </label>
                <span className="text-xs text-slate-500">{formatThaiDate(doc.quotationDate)}</span>
              </div>
              <input
                id="quotationDate"
                type="date"
                value={doc.quotationDate}
                onChange={(e) => updateField('quotationDate', e.target.value)}
                className={`${inputBase} tabular-nums`}
              />
            </div>

            {showOwnerFields && (
              <>
                <div>
                  <label htmlFor="deliveryNo" className={labelBase}>
                    เลขที่ใบส่งสินค้า (เจ้าของธุรกิจ)
                  </label>
                  <input
                    id="deliveryNo"
                    type="text"
                    value={doc.deliveryNo}
                    onChange={(e) => updateField('deliveryNo', e.target.value)}
                    placeholder="เช่น DN-256912-001"
                    className={`${inputBase} font-mono`}
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label htmlFor="deliveryDate" className="text-xs font-semibold text-slate-700">
                      วันที่ใบส่งสินค้า
                    </label>
                    <span className="text-xs text-slate-500">{formatThaiDate(doc.deliveryDate)}</span>
                  </div>
                  <input
                    id="deliveryDate"
                    type="date"
                    value={doc.deliveryDate}
                    disabled={doc.syncDeliveryDate}
                    onChange={(e) => updateField('deliveryDate', e.target.value)}
                    className={`${inputBase} tabular-nums ${
                      doc.syncDeliveryDate ? 'bg-slate-50 text-slate-500 cursor-not-allowed' : ''
                    }`}
                  />
                  <label className="mt-2 inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={doc.syncDeliveryDate}
                      onChange={(e) => handleToggleSyncDate(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-[#1B365D] focus:ring-[#1B365D]"
                    />
                    ใช้วันที่เดียวกับใบเสนอราคา
                  </label>
                </div>
              </>
            )}
          </div>
        )}

        {showMarket12Overrides && (
          <div className={`${!isMarketPairOnly ? 'mt-5 pt-5 border-t border-slate-100' : 'mt-4'} space-y-4`}>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900 truncate">
                    บริษัทในตลาด 1: {market1.nameTh.trim() || '(ยังไม่ตั้งชื่อ)'}
                  </span>
                  <span className="text-[11px] text-slate-500 shrink-0">ฟอนต์ {market1.fontFamily}</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">เลขที่ใบเสนอราคา</label>
                    <input
                      type="text"
                      value={doc.market1Override.quotationNo}
                      onChange={(e) => updateMarketOverride('market1Override', { quotationNo: e.target.value })}
                      className={`${inputBase} font-mono text-xs min-h-[38px] py-2`}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">วันที่เอกสาร</label>
                    <input
                      type="date"
                      value={doc.market1Override.quotationDate}
                      onChange={(e) => updateMarketOverride('market1Override', { quotationDate: e.target.value })}
                      className={`${inputBase} text-xs tabular-nums min-h-[38px] py-2`}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">ปรับราคา (%)</label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={doc.market1Override.priceAdjustPercent}
                      onChange={(e) =>
                        updateMarketOverride('market1Override', { priceAdjustPercent: e.target.value })
                      }
                      placeholder="0"
                      className={`${inputBase} text-right font-mono text-xs tabular-nums min-h-[38px] py-2`}
                    />
                  </div>
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900 truncate">
                    บริษัทในตลาด 2: {market2.nameTh.trim() || '(ยังไม่ตั้งชื่อ)'}
                  </span>
                  <span className="text-[11px] text-slate-500 shrink-0">ฟอนต์ {market2.fontFamily}</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">เลขที่ใบเสนอราคา</label>
                    <input
                      type="text"
                      value={doc.market2Override.quotationNo}
                      onChange={(e) => updateMarketOverride('market2Override', { quotationNo: e.target.value })}
                      className={`${inputBase} font-mono text-xs min-h-[38px] py-2`}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">วันที่เอกสาร</label>
                    <input
                      type="date"
                      value={doc.market2Override.quotationDate}
                      onChange={(e) => updateMarketOverride('market2Override', { quotationDate: e.target.value })}
                      className={`${inputBase} text-xs tabular-nums min-h-[38px] py-2`}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">ปรับราคา (%)</label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={doc.market2Override.priceAdjustPercent}
                      onChange={(e) =>
                        updateMarketOverride('market2Override', { priceAdjustPercent: e.target.value })
                      }
                      placeholder="0"
                      className={`${inputBase} text-right font-mono text-xs tabular-nums min-h-[38px] py-2`}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Section 2: Simplified Recipient */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="pb-3 border-b border-slate-100">
          <h2 className="text-base font-bold text-slate-900">ข้อมูลลูกค้า</h2>
        </div>

        <div className="mt-4">
          <label htmlFor="customerName" className={labelBase}>
            เรียน
          </label>
          <input
            id="customerName"
            type="text"
            value={doc.customerName}
            onChange={(e) => updateField('customerName', e.target.value)}
            placeholder="ฝ่ายซ่อมบำรุงยานพาหนะ สำนักงานเลขานุการ สำนักงานป้องกันและบรรเทาสาธารณภัย"
            className={inputBase}
          />
        </div>
      </section>

      {/* Section 3: Line Items (ลำดับ, รายการ, ยี่ห้อ, มอก., จำนวน, หน่วย, จำนวนเงิน — max 23 rows) */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-base font-bold text-slate-900">รายการสินค้า / บริการ</h2>
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
              ค่าเริ่มต้น {MAX_LINE_ITEMS} บรรทัดต่อหน้า (ปัจจุบัน {doc.items.length} / {MAX_LINE_ITEMS} บรรทัด) · หน่วยที่พิมพ์ใหม่จะบันทึกเก็บไว้ในเครื่องอัตโนมัติ
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowUnitManager((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors whitespace-nowrap cursor-pointer"
            >
              จัดการหน่วยที่บันทึก ({savedUnits.length})
            </button>

            <div className="inline-flex items-center rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => handlePriceModeChange('inclusive')}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  doc.priceMode === 'inclusive'
                    ? 'bg-white text-[#1B365D] shadow-xs font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                รวมภาษี 7%
              </button>
              <button
                type="button"
                onClick={() => handlePriceModeChange('exclusive')}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  doc.priceMode === 'exclusive'
                    ? 'bg-white text-[#1B365D] shadow-xs font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                ก่อนภาษี
              </button>
            </div>
          </div>
        </div>

        {/* Collapsible Saved Units Manager */}
        {showUnitManager && (
          <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-800">
                ตัวเลือกหน่วยที่เก็บไว้ในอุปกรณ์ (เพิ่มหรือลบได้)
              </span>
              <button
                type="button"
                onClick={() => setShowUnitManager(false)}
                className="text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                ปิด
              </button>
            </div>

            <form onSubmit={handleCreateUnitFromManager} className="flex items-center gap-2">
              <input
                type="text"
                value={newUnitInput}
                onChange={(e) => setNewUnitInput(e.target.value)}
                placeholder="พิมพ์ชื่อหน่วยใหม่ เช่น แผง, ตลับ, เส้น..."
                className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#1B365D] focus:outline-none min-h-[38px]"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-lg bg-[#1B365D] px-3 py-2 text-xs font-semibold text-white hover:bg-[#152B4A] min-h-[38px] whitespace-nowrap cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                เพิ่มหน่วย
              </button>
            </form>

            <div className="flex flex-wrap gap-1.5">
              {savedUnits.map((unit) => (
                <span
                  key={unit}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-700"
                >
                  <span>{unit}</span>
                  <button
                    type="button"
                    onClick={() => onRemoveSavedUnit(unit)}
                    aria-label={`ลบหน่วย ${unit}`}
                    className="text-slate-400 hover:text-red-600 cursor-pointer"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Desktop Table Layout */}
        <div className="hidden lg:block mt-4 overflow-x-auto pb-12 -mb-12">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs font-semibold text-slate-600">
                <th className="py-2 pr-1.5 w-9 text-center">ลำดับ</th>
                <th className="py-2 px-1.5 min-w-[180px]">รายการ</th>
                <th className="py-2 px-1.5 w-28">ยี่ห้อ</th>
                <th className="py-2 px-1.5 w-28">มอก.</th>
                <th className="py-2 px-1.5 w-16 text-right">จำนวน</th>
                <th className="py-2 px-1.5 w-28">หน่วย</th>
                <th className="py-2 px-1.5 w-32 text-right">จำนวนเงิน</th>
                <th className="py-2 pl-1.5 w-20 text-right">จัดการ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {doc.items.map((item, idx) => {
                const vatIncludedPreview = getLineDisplayVatIncluded(item, doc.priceMode);
                return (
                  <tr key={item.id} className="align-top">
                    <td className="py-2 pr-1.5 text-center font-mono text-xs font-semibold text-slate-500 pt-4 tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="py-2 px-1.5">
                      <input
                        type="text"
                        value={item.description}
                        onChange={(e) => handleItemChange(item.id, 'description', e.target.value)}
                        placeholder="รายละเอียดสินค้า / อะไหล่..."
                        className={cellInput}
                      />
                    </td>
                    <td className="py-2 px-1.5">
                      <input
                        type="text"
                        value={item.brand}
                        onChange={(e) => handleItemChange(item.id, 'brand', e.target.value)}
                        placeholder="ยี่ห้อ"
                        className={cellInput}
                      />
                    </td>
                    <td className="py-2 px-1.5">
                      <input
                        type="text"
                        value={item.tis}
                        onChange={(e) => handleItemChange(item.id, 'tis', e.target.value)}
                        placeholder="มอก."
                        className={cellInput}
                      />
                    </td>
                    <td className="py-2 px-1.5">
                      <input
                        type="text"
                        inputMode="decimal"
                        value={item.quantity}
                        onChange={(e) => handleItemChange(item.id, 'quantity', e.target.value)}
                        placeholder="1"
                        className={`${cellInput} text-right tabular-nums px-2`}
                      />
                    </td>
                    <td className="py-2 px-1.5">
                      <UnitPicker
                        value={item.unit}
                        savedUnits={savedUnits}
                        onChange={(val) => handleItemChange(item.id, 'unit', val)}
                        onSaveUnit={onAddSavedUnit}
                      />
                    </td>
                    <td className="py-2 px-1.5">
                      <input
                        type="text"
                        inputMode="decimal"
                        value={item.amount}
                        onChange={(e) => handleItemChange(item.id, 'amount', e.target.value)}
                        placeholder="0.00"
                        className={`${cellInput} text-right font-mono font-semibold tabular-nums`}
                      />
                      {doc.priceMode === 'exclusive' && vatIncludedPreview > 0 && (
                        <div className="mt-0.5 text-right text-[10px] text-slate-500 tabular-nums">
                          รวม VAT: {formatCurrency(vatIncludedPreview)}
                        </div>
                      )}
                    </td>
                    <td className="py-2 pl-1.5">
                      <div className="flex items-center justify-end gap-0.5 pt-1">
                        <button
                          type="button"
                          onClick={() => handleMoveItem(idx, -1)}
                          disabled={idx === 0}
                          title="เลื่อนขึ้น"
                          aria-label="เลื่อนรายการขึ้น"
                          className="p-1 rounded text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMoveItem(idx, 1)}
                          disabled={idx === doc.items.length - 1}
                          title="เลื่อนลง"
                          aria-label="เลื่อนรายการลง"
                          className="p-1 rounded text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveItem(item.id)}
                          title="ลบรายการ"
                          aria-label="ลบรายการ"
                          className="p-1 rounded text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Mobile / Tablet Stacked Item Rows */}
        <div className="lg:hidden mt-4 divide-y divide-slate-200">
          {doc.items.map((item, idx) => (
            <div key={item.id} className="py-4 first:pt-1 last:pb-1 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700 tabular-nums">
                  บรรทัดที่ {idx + 1} / {MAX_LINE_ITEMS}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleMoveItem(idx, -1)}
                    disabled={idx === 0}
                    aria-label="เลื่อนรายการขึ้น"
                    className="h-9 w-9 inline-flex items-center justify-center rounded-lg border border-slate-200 text-slate-600 disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowUp className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleMoveItem(idx, 1)}
                    disabled={idx === doc.items.length - 1}
                    aria-label="เลื่อนรายการลง"
                    className="h-9 w-9 inline-flex items-center justify-center rounded-lg border border-slate-200 text-slate-600 disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowDown className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemoveItem(item.id)}
                    aria-label="ลบรายการ"
                    className="h-9 w-9 inline-flex items-center justify-center rounded-lg border border-slate-200 text-red-600 hover:bg-red-50 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div>
                <label className={labelBase}>รายการ</label>
                <input
                  type="text"
                  value={item.description}
                  onChange={(e) => handleItemChange(item.id, 'description', e.target.value)}
                  placeholder="ระบุรายละเอียดสินค้า / อะไหล่..."
                  className={inputBase}
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className={labelBase}>ยี่ห้อ</label>
                  <input
                    type="text"
                    value={item.brand}
                    onChange={(e) => handleItemChange(item.id, 'brand', e.target.value)}
                    placeholder="ระบุยี่ห้อ"
                    className={inputBase}
                  />
                </div>
                <div>
                  <label className={labelBase}>มอก.</label>
                  <input
                    type="text"
                    value={item.tis}
                    onChange={(e) => handleItemChange(item.id, 'tis', e.target.value)}
                    placeholder="เลข มอก. หรือ -"
                    className={inputBase}
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className={labelBase}>จำนวน</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={item.quantity}
                    onChange={(e) => handleItemChange(item.id, 'quantity', e.target.value)}
                    placeholder="1"
                    className={`${inputBase} text-right tabular-nums`}
                  />
                </div>
                <div>
                  <label className={labelBase}>หน่วย</label>
                  <UnitPicker
                    value={item.unit}
                    savedUnits={savedUnits}
                    onChange={(val) => handleItemChange(item.id, 'unit', val)}
                    onSaveUnit={onAddSavedUnit}
                  />
                </div>
                <div>
                  <label className={labelBase}>จำนวนเงิน</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={item.amount}
                    onChange={(e) => handleItemChange(item.id, 'amount', e.target.value)}
                    placeholder="0.00"
                    className={`${inputBase} text-right font-mono font-semibold tabular-nums`}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Add Row / Expand to 23 Rows */}
        <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={handleAddItem}
              disabled={doc.items.length >= MAX_LINE_ITEMS}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 rounded-lg border border-dashed border-[#1B365D]/40 bg-[#1B365D]/[0.03] px-4 py-2.5 text-sm font-semibold text-[#1B365D] hover:bg-[#1B365D]/[0.08] disabled:opacity-45 disabled:pointer-events-none transition-colors min-h-[44px] cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              เพิ่มบรรทัด ({doc.items.length}/{MAX_LINE_ITEMS})
            </button>

            {doc.items.length < MAX_LINE_ITEMS && (
              <button
                type="button"
                onClick={handleExpandTo23Rows}
                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors min-h-[44px] whitespace-nowrap cursor-pointer"
              >
                <ListPlus className="h-4 w-4" />
                เปิดครบ 23 บรรทัด
              </button>
            )}
          </div>

          <span className="text-xs text-slate-500 tabular-nums">
            {doc.items.length >= MAX_LINE_ITEMS
              ? `ครบจำนวนสูงสุด ${MAX_LINE_ITEMS} บรรทัดแล้ว`
              : `เพิ่มได้อีก ${MAX_LINE_ITEMS - doc.items.length} บรรทัด`}
          </span>
        </div>

        {/* Notes & Financial Summary */}
        <div className="mt-5 pt-5 border-t border-slate-200 grid grid-cols-1 md:grid-cols-12 gap-5 items-end">
          <div className="md:col-span-7 space-y-3">
            <div>
              <label htmlFor="notes" className={labelBase}>
                หมายเหตุ
              </label>
              <textarea
                id="notes"
                rows={4}
                value={doc.notes}
                onChange={(e) => updateField('notes', e.target.value)}
                className={`${inputBase} min-h-[104px] leading-relaxed`}
              />
            </div>
            <div className="text-xs text-slate-600">
              <span className="font-semibold text-slate-700">จำนวนเงินตัวอักษร: </span>
              <span className="text-[#1B365D] font-medium">({totals.bahtText})</span>
            </div>
          </div>

          <div className="md:col-span-5 rounded-lg border border-slate-200 bg-slate-50/70 divide-y divide-slate-200">
            <div className="flex items-center justify-between px-4 py-2.5 text-sm">
              <span className="text-slate-600 font-medium">ราคาสินค้า</span>
              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                {formatCurrency(totals.subtotalBeforeVat)} บาท
              </span>
            </div>
            <div className="flex items-center justify-between px-4 py-2.5 text-sm">
              <span className="text-slate-600 font-medium">ภาษีมูลค่าเพิ่ม 7%</span>
              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                {formatCurrency(totals.vatAmount)} บาท
              </span>
            </div>
            <div className="flex items-center justify-between px-4 py-3 bg-[#1B365D]/[0.05]">
              <span className="text-sm font-bold text-[#1B365D]">ราคารวมภาษี</span>
              <span className="font-mono text-base font-bold text-[#1B365D] tabular-nums">
                {formatCurrency(totals.grandTotal)} บาท
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Section 4: Signatories */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="pb-4 border-b border-slate-100">
          <h2 className="text-base font-bold text-slate-900">รายชื่อผู้ลงนาม (ไม่บังคับ)</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            หากเว้นว่าง ระบบจะแสดงเส้นประสำหรับเขียนชื่อด้วยลายมือบนเอกสาร
          </p>
        </div>

        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="quoterName" className={labelBase}>
              ผู้เสนอราคา (ใบเสนอราคา)
            </label>
            <input
              id="quoterName"
              type="text"
              value={doc.quoterName}
              onChange={(e) => updateField('quoterName', e.target.value)}
              placeholder="ชื่อ-นามสกุล หรือตำแหน่ง"
              className={inputBase}
            />
          </div>
          <div>
            <label htmlFor="approverName" className={labelBase}>
              {showOwnerFields ? 'ผู้อนุมัติ / ผู้ตรวจสอบ' : 'ผู้อนุมัติ'}
            </label>
            <input
              id="approverName"
              type="text"
              value={doc.approverName}
              onChange={(e) => updateField('approverName', e.target.value)}
              placeholder="ชื่อ-นามสกุล หรือตำแหน่ง"
              className={inputBase}
            />
          </div>
          {showOwnerFields && (
            <>
              <div>
                <label htmlFor="delivererName" className={labelBase}>
                  ผู้ส่งสินค้า (ใบส่งสินค้า)
                </label>
                <input
                  id="delivererName"
                  type="text"
                  value={doc.delivererName}
                  onChange={(e) => updateField('delivererName', e.target.value)}
                  placeholder="ชื่อ-นามสกุล ผู้จัดส่ง"
                  className={inputBase}
                />
              </div>
              <div>
                <label htmlFor="receiverName" className={labelBase}>
                  ผู้รับสินค้า (ใบส่งสินค้า)
                </label>
                <input
                  id="receiverName"
                  type="text"
                  value={doc.receiverName}
                  onChange={(e) => updateField('receiverName', e.target.value)}
                  placeholder="เว้นว่างเพื่อให้ลูกค้าเซ็นรับได้"
                  className={inputBase}
                />
              </div>
            </>
          )}
        </div>
      </section>
    </div>
  );
};
