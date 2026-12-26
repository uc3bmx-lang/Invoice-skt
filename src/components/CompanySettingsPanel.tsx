import React, { useRef, useState } from 'react';
import { ArrowRight, ImagePlus, RotateCcw, Trash2 } from 'lucide-react';
import type {
  CompanyProfile,
  CompanySlotId,
  DocumentFontFamily,
  DocumentTemplateId,
} from '../types/document';
import {
  DEFAULT_COMPANIES,
  FONT_OPTIONS,
  getCompanyMonogram,
  TEMPLATE_METADATA,
} from '../utils/storage';

interface CompanySettingsPanelProps {
  companies: CompanyProfile[];
  activeIssuerId: CompanySlotId;
  onChangeCompanies: (next: CompanyProfile[]) => void;
  onUseForDocument: (companyId: CompanySlotId) => void;
  onNotify: (message: string, tone?: 'success' | 'error') => void;
}

/**
 * Resizes an uploaded logo image onto a canvas (preserving PNG transparency)
 * so all 5 company logos stay crisp on A4 while fitting comfortably in localStorage.
 */
function processLogoFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('ไม่สามารถอ่านไฟล์รูปภาพได้'));
    reader.onload = () => {
      const src = typeof reader.result === 'string' ? reader.result : '';
      if (!src) {
        reject(new Error('ไฟล์รูปภาพไม่ถูกต้อง'));
        return;
      }

      const img = new Image();
      img.onerror = () => reject(new Error('ไฟล์นี้ไม่ใช่รูปภาพที่รองรับ'));
      img.onload = () => {
        const maxW = 360;
        const maxH = 220;
        let width = img.naturalWidth || img.width;
        let height = img.naturalHeight || img.height;

        if (width > maxW || height > maxH) {
          const ratio = Math.min(maxW / width, maxH / height);
          width = Math.max(1, Math.round(width * ratio));
          height = Math.max(1, Math.round(height * ratio));
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(src);
          return;
        }
        ctx.clearRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/png'));
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
}

export const CompanySettingsPanel: React.FC<CompanySettingsPanelProps> = ({
  companies,
  activeIssuerId,
  onChangeCompanies,
  onUseForDocument,
  onNotify,
}) => {
  const [selectedId, setSelectedId] = useState<CompanySlotId>(activeIssuerId);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const selected = companies.find((c) => c.id === selectedId) || companies[0];
  const isOwner = selected.role === 'owner';
  const templateMeta = TEMPLATE_METADATA[selected.templateId];

  const updateSelected = (patch: Partial<CompanyProfile>) => {
    const next = companies.map((c) => (c.id === selected.id ? { ...c, ...patch } : c));
    onChangeCompanies(next);
  };

  const updatePhone = (index: 0 | 1 | 2, value: string) => {
    const nextPhones: [string, string, string] = [...selected.phones];
    nextPhones[index] = value;
    updateSelected({ phones: nextPhones });
  };

  const handleLogoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      onNotify('กรุณาเลือกไฟล์รูปภาพ เช่น PNG, JPG หรือ WEBP', 'error');
      return;
    }

    try {
      const dataUrl = await processLogoFile(file);
      updateSelected({ logoDataUrl: dataUrl });
      onNotify(`อัปโหลดโลโก้สำหรับ ${selected.slotLabel} เรียบร้อยแล้ว`);
    } catch {
      onNotify('ไม่สามารถประมวลผลไฟล์โลโก้ได้ กรุณาลองเลือกไฟล์อื่น', 'error');
    }
  };

  const handleRemoveLogo = () => {
    updateSelected({ logoDataUrl: '' });
    onNotify('ลบโลโก้ออกจากช่องนี้เรียบร้อยแล้ว');
  };

  const handleResetSlot = () => {
    const def = DEFAULT_COMPANIES.find((c) => c.id === selected.id);
    if (!def) return;
    const next = companies.map((c) => (c.id === selected.id ? { ...def } : c));
    onChangeCompanies(next);
    onNotify(`คืนค่าเริ่มต้นของ ${selected.slotLabel} เรียบร้อยแล้ว`);
  };

  const inputBase =
    'w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-[#1B365D] focus:outline-none focus:ring-2 focus:ring-[#1B365D]/15 min-h-[42px]';
  const labelBase = 'block text-xs font-semibold text-slate-700 mb-1.5';

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header & Summary */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-slate-900">
            จัดการข้อมูลบริษัท (1 เจ้าของธุรกิจ + 4 บริษัทในตลาดเดียวกัน)
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            เจ้าของธุรกิจออกใบเสนอราคาและใบส่งของ ส่วนบริษัทในตลาดเดียวกันทั้ง 4 แห่งออกเฉพาะใบเสนอราคา โดยมีรูปแบบหัวกระดาษและฟอนต์ไม่ซ้ำกัน
          </p>
        </div>
      </div>

      {/* 5-Company Slot Selector */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {companies.map((comp) => {
          const isSelected = comp.id === selected.id;
          const meta = TEMPLATE_METADATA[comp.templateId];
          const monogram = getCompanyMonogram(comp);
          const hasName = comp.nameTh.trim().length > 0;

          return (
            <button
              key={comp.id}
              type="button"
              onClick={() => setSelectedId(comp.id)}
              className={`text-left rounded-xl border p-3.5 transition-colors cursor-pointer ${
                isSelected
                  ? 'border-[#1B365D] bg-white ring-2 ring-[#1B365D]/15'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <div className="flex items-center gap-2.5">
                {comp.logoDataUrl ? (
                  <img
                    src={comp.logoDataUrl}
                    alt={comp.nameTh || comp.slotLabel}
                    referrerPolicy="no-referrer"
                    className="h-9 w-9 rounded-md object-contain border border-slate-200 bg-white p-0.5 shrink-0"
                  />
                ) : (
                  <div
                    className="h-9 w-9 rounded-md flex items-center justify-center text-xs font-bold text-white shrink-0"
                    style={{ backgroundColor: meta.accent }}
                  >
                    {monogram}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-slate-900 truncate">{comp.slotLabel}</div>
                  <div className="text-[11px] text-slate-500 truncate">
                    {comp.role === 'owner' ? 'ใบเสนอราคา + ใบส่งของ' : 'ใบเสนอราคาเท่านั้น'}
                  </div>
                </div>
              </div>

              <div className="mt-2.5 pt-2 border-t border-slate-100">
                <div
                  className={`text-xs font-medium truncate ${
                    hasName ? 'text-slate-800' : 'text-slate-400'
                  }`}
                >
                  {hasName ? comp.nameTh : 'ยังไม่กรอกชื่อบริษัท'}
                </div>
                <div className="mt-1 text-[11px] text-slate-500 truncate">
                  ฟอนต์ {comp.fontFamily}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected Company Form */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base sm:text-lg font-bold text-slate-900">
                {selected.slotLabel}
              </h2>
              <span className="text-xs text-slate-400" aria-hidden="true">
                ·
              </span>
              <span className="text-xs font-semibold text-[#1B365D]">
                {isOwner ? 'ออกใบเสนอราคา + ใบส่งสินค้า' : 'ออกใบเสนอราคาเท่านั้น (ไม่ออกใบส่งของ)'}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              บันทึกอัตโนมัติในอุปกรณ์นี้ทันทีที่แก้ไข
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onUseForDocument(selected.id)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1B365D] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#152B4A] transition-colors whitespace-nowrap min-h-[38px] cursor-pointer"
            >
              ใช้บริษัทนี้ออกเอกสาร
              <ArrowRight className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={handleResetSlot}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors whitespace-nowrap min-h-[38px] cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              คืนค่าเริ่มต้น
            </button>
          </div>
        </div>

        {/* Logo Upload + Template & Font Row */}
        <div className="mt-5 grid grid-cols-1 lg:grid-cols-12 gap-5 pb-6 border-b border-slate-100">
          {/* Logo Uploader */}
          <div className="lg:col-span-5">
            <label className={labelBase}>โลโก้หัวกระดาษ (PNG / JPG / WEBP)</label>
            <div className="flex items-start gap-4">
              <div className="h-24 w-28 rounded-lg border border-slate-200 bg-slate-50 flex items-center justify-center overflow-hidden p-2 shrink-0">
                {selected.logoDataUrl ? (
                  <img
                    src={selected.logoDataUrl}
                    alt="ตัวอย่างโลโก้หัวกระดาษ"
                    referrerPolicy="no-referrer"
                    className="max-h-full max-w-full object-contain"
                  />
                ) : selected.showMonogramFallback ? (
                  <div
                    className="h-12 w-12 rounded-md flex items-center justify-center text-sm font-bold text-white"
                    style={{ backgroundColor: templateMeta.accent }}
                  >
                    {getCompanyMonogram(selected)}
                  </div>
                ) : (
                  <span className="text-[11px] text-slate-400 text-center">ไม่แสดงโลโก้</span>
                )}
              </div>

              <div className="flex-1 min-w-0 space-y-2.5">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  onChange={handleLogoFileChange}
                  className="hidden"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors min-h-[38px] cursor-pointer"
                  >
                    <ImagePlus className="h-4 w-4" />
                    {selected.logoDataUrl ? 'เปลี่ยนไฟล์โลโก้' : 'เลือกไฟล์โลโก้'}
                  </button>
                  {selected.logoDataUrl && (
                    <button
                      type="button"
                      onClick={handleRemoveLogo}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-2 text-xs font-medium text-red-600 hover:bg-red-50 transition-colors min-h-[38px] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      ลบโลโก้
                    </button>
                  )}
                </div>

                {!selected.logoDataUrl && (
                  <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={selected.showMonogramFallback}
                      onChange={(e) => updateSelected({ showMonogramFallback: e.target.checked })}
                      className="h-4 w-4 rounded border-slate-300 text-[#1B365D] focus:ring-[#1B365D]"
                    />
                    แสดงอักษรย่อแทนเมื่อยังไม่ได้อัปโหลดโลโก้
                  </label>
                )}

                <p className="text-[11px] text-slate-500">
                  แนะนำไฟล์ PNG พื้นหลังโปร่งใส โลโก้จะถูกบันทึกเก็บไว้เฉพาะบนอุปกรณ์นี้
                </p>
              </div>
            </div>
          </div>

          {/* Template & Font Selection */}
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="companyTemplate" className={labelBase}>
                รูปแบบหัวกระดาษและตาราง A4
              </label>
              <select
                id="companyTemplate"
                value={selected.templateId}
                onChange={(e) =>
                  updateSelected({ templateId: e.target.value as DocumentTemplateId })
                }
                className={inputBase}
              >
                {(Object.keys(TEMPLATE_METADATA) as DocumentTemplateId[]).map((tplId) => (
                  <option key={tplId} value={tplId}>
                    {TEMPLATE_METADATA[tplId].name}
                  </option>
                ))}
              </select>
              <p className="mt-1.5 text-[11px] text-slate-500">{templateMeta.description}</p>
            </div>

            <div>
              <label htmlFor="companyFont" className={labelBase}>
                แบบอักษร (Font) ของเอกสาร
              </label>
              <select
                id="companyFont"
                value={selected.fontFamily}
                onChange={(e) =>
                  updateSelected({ fontFamily: e.target.value as DocumentFontFamily })
                }
                className={inputBase}
              >
                {FONT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <div
                className="mt-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-800 truncate"
                style={{ fontFamily: `"${selected.fontFamily}", sans-serif` }}
              >
                ตัวอย่างฟอนต์: {selected.nameTh || 'ใบเสนอราคา ห้างหุ้นส่วนจำกัด 0123456789'}
              </div>
            </div>
          </div>
        </div>

        {/* Core Required Company Fields */}
        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label htmlFor="companyNameTh" className={labelBase}>
              ชื่อบริษัท (ภาษาไทย)
            </label>
            <input
              id="companyNameTh"
              type="text"
              value={selected.nameTh}
              onChange={(e) => updateSelected({ nameTh: e.target.value })}
              placeholder={
                isOwner
                  ? 'ห้างหุ้นส่วนจำกัด เอส.ที.เอส.อินเตอร์เนชั่นแนล'
                  : 'เช่น บริษัท เอ บี ซี ซัพพลาย จำกัด'
              }
              className={`${inputBase} font-semibold`}
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="companyNameEn" className={labelBase}>
              ชื่อบริษัท (ภาษาอังกฤษ)
            </label>
            <input
              id="companyNameEn"
              type="text"
              value={selected.nameEn}
              onChange={(e) => updateSelected({ nameEn: e.target.value })}
              placeholder={
                isOwner ? 'S.T.S.INTERNATIONAL LTD., PART' : 'e.g. ABC SUPPLY CO., LTD.'
              }
              className={inputBase}
            />
          </div>

          <div>
            <label htmlFor="companyTaxId" className={labelBase}>
              เลขประจำตัวผู้เสียภาษี
            </label>
            <input
              id="companyTaxId"
              type="text"
              inputMode="numeric"
              value={selected.taxId}
              onChange={(e) => updateSelected({ taxId: e.target.value })}
              placeholder="เลข 13 หลัก เช่น 0103554051844"
              className={`${inputBase} font-mono`}
            />
          </div>

          <div>
            <label htmlFor="companyBranch" className={labelBase}>
              สาขา
            </label>
            <input
              id="companyBranch"
              type="text"
              value={selected.branch}
              onChange={(e) => updateSelected({ branch: e.target.value })}
              placeholder="สำนักงานใหญ่"
              className={inputBase}
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="companyAddress" className={labelBase}>
              ที่อยู่
            </label>
            <textarea
              id="companyAddress"
              rows={2}
              value={selected.address}
              onChange={(e) => updateSelected({ address: e.target.value })}
              placeholder="เลขที่ อาคาร ซอย ถนน แขวง/ตำบล เขต/อำเภอ จังหวัด รหัสไปรษณีย์"
              className={`${inputBase} min-h-[72px]`}
            />
          </div>

          {/* 3 Dedicated Phone Fields */}
          <div className="sm:col-span-2">
            <span className={labelBase}>หมายเลขโทรศัพท์ (กรอกได้สูงสุด 3 ช่อง)</span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="companyPhone1" className="block text-[11px] text-slate-500 mb-1">
                  โทรศัพท์ ช่องที่ 1
                </label>
                <input
                  id="companyPhone1"
                  type="tel"
                  value={selected.phones[0]}
                  onChange={(e) => updatePhone(0, e.target.value)}
                  placeholder="เช่น 02-972-7696"
                  className={`${inputBase} font-mono`}
                />
              </div>
              <div>
                <label htmlFor="companyPhone2" className="block text-[11px] text-slate-500 mb-1">
                  โทรศัพท์ ช่องที่ 2
                </label>
                <input
                  id="companyPhone2"
                  type="tel"
                  value={selected.phones[1]}
                  onChange={(e) => updatePhone(1, e.target.value)}
                  placeholder="เช่น 099-794-2891"
                  className={`${inputBase} font-mono`}
                />
              </div>
              <div>
                <label htmlFor="companyPhone3" className="block text-[11px] text-slate-500 mb-1">
                  โทรศัพท์ ช่องที่ 3
                </label>
                <input
                  id="companyPhone3"
                  type="tel"
                  value={selected.phones[2]}
                  onChange={(e) => updatePhone(2, e.target.value)}
                  placeholder="เบอร์สำรอง / แฟกซ์ (ไม่บังคับ)"
                  className={`${inputBase} font-mono`}
                />
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="companyEmail" className={labelBase}>
              อีเมล / เว็บไซต์ (ไม่บังคับ)
            </label>
            <input
              id="companyEmail"
              type="text"
              value={selected.email}
              onChange={(e) => updateSelected({ email: e.target.value })}
              placeholder="sales@company.co.th"
              className={inputBase}
            />
          </div>

          <div>
            <label htmlFor="companyBankInfo" className={labelBase}>
              ข้อมูลบัญชีธนาคารท้ายใบเสนอราคา (ไม่บังคับ)
            </label>
            <input
              id="companyBankInfo"
              type="text"
              value={selected.bankInfo}
              onChange={(e) => updateSelected({ bankInfo: e.target.value })}
              placeholder="ชื่อธนาคาร เลขที่บัญชี ชื่อบัญชี"
              className={inputBase}
            />
          </div>
        </div>

        {/* Default Signatories */}
        <div className="mt-6 pt-5 border-t border-slate-100">
          <h3 className="text-sm font-bold text-slate-900 mb-3">
            ชื่อผู้ลงนามเริ่มต้นของ {selected.slotLabel}
          </h3>
          <div
            className={`grid grid-cols-1 gap-4 ${
              isOwner ? 'sm:grid-cols-3' : 'sm:grid-cols-2'
            }`}
          >
            <div>
              <label htmlFor="defaultQuoterName" className={labelBase}>
                ผู้เสนอราคา
              </label>
              <input
                id="defaultQuoterName"
                type="text"
                value={selected.defaultQuoterName}
                onChange={(e) => updateSelected({ defaultQuoterName: e.target.value })}
                placeholder="ชื่อผู้เสนอราคา"
                className={inputBase}
              />
            </div>
            <div>
              <label htmlFor="defaultApproverName" className={labelBase}>
                {isOwner ? 'ผู้อนุมัติ / ผู้ตรวจสอบ' : 'ผู้อนุมัติ'}
              </label>
              <input
                id="defaultApproverName"
                type="text"
                value={selected.defaultApproverName}
                onChange={(e) => updateSelected({ defaultApproverName: e.target.value })}
                placeholder="ชื่อผู้อนุมัติ"
                className={inputBase}
              />
            </div>
            {isOwner && (
              <div>
                <label htmlFor="defaultDelivererName" className={labelBase}>
                  ผู้ส่งสินค้า (สำหรับใบส่งของ)
                </label>
                <input
                  id="defaultDelivererName"
                  type="text"
                  value={selected.defaultDelivererName}
                  onChange={(e) => updateSelected({ defaultDelivererName: e.target.value })}
                  placeholder="ชื่อผู้ส่งสินค้า"
                  className={inputBase}
                />
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
