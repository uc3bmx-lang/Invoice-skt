import React, { useMemo, useState } from 'react';
import { Copy, FileText, FolderOpen, Save, Search, Trash2 } from 'lucide-react';
import type { CompanyProfile, SavedDraft } from '../types/document';
import { getCompanyById } from '../utils/storage';
import { calculateDocumentTotals, formatCurrency, formatThaiDateShort } from '../utils/thaiFormat';

interface DeviceDraftsPanelProps {
  drafts: SavedDraft[];
  companies: CompanyProfile[];
  activeDocId: string;
  onSaveCurrent: () => void;
  onLoadDraft: (draft: SavedDraft) => void;
  onDuplicateDraft: (draft: SavedDraft) => void;
  onDeleteDraft: (id: string) => void;
}

export const DeviceDraftsPanel: React.FC<DeviceDraftsPanelProps> = ({
  drafts,
  companies,
  activeDocId,
  onSaveCurrent,
  onLoadDraft,
  onDuplicateDraft,
  onDeleteDraft,
}) => {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return drafts;
    return drafts.filter((d) => {
      const comp = getCompanyById(companies, d.data.issuerId || 'owner');
      return (
        d.data.quotationNo.toLowerCase().includes(q) ||
        d.data.deliveryNo.toLowerCase().includes(q) ||
        d.data.customerName.toLowerCase().includes(q) ||
        comp.nameTh.toLowerCase().includes(q) ||
        comp.slotLabel.toLowerCase().includes(q)
      );
    });
  }, [drafts, companies, query]);

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-lg font-bold text-slate-900">เอกสารที่บันทึกไว้ในอุปกรณ์นี้</h2>
            <p className="text-xs text-slate-500 mt-1">
              จัดเก็บในหน่วยความจำของเบราว์เซอร์บนเครื่องนี้เท่านั้น ไม่มีการส่งข้อมูลขึ้นระบบกลาง
            </p>
          </div>
          <button
            type="button"
            onClick={onSaveCurrent}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#1B365D] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#152B4A] transition-colors whitespace-nowrap shrink-0 min-h-[42px] cursor-pointer"
          >
            <Save className="h-4 w-4" />
            บันทึกฉบับที่กำลังทำลงเครื่อง
          </button>
        </div>

        {drafts.length > 0 && (
          <div className="mt-4 relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ค้นหาตามเลขที่เอกสาร ชื่อลูกค้า หรือบริษัทที่ออกเอกสาร..."
              className="w-full rounded-lg border border-slate-300 bg-white pl-10 pr-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1B365D] focus:outline-none focus:ring-2 focus:ring-[#1B365D]/15 min-h-[42px]"
            />
          </div>
        )}

        {drafts.length === 0 ? (
          <div className="py-12 text-center">
            <FileText className="h-10 w-10 text-slate-300 mx-auto mb-3" />
            <h3 className="text-sm font-semibold text-slate-800">ยังไม่มีเอกสารที่บันทึกไว้ในอุปกรณ์</h3>
            <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
              เอกสารที่กำลังกรอกจะถูกจดจำอัตโนมัติในเครื่องอยู่แล้ว และคุณสามารถกดบันทึกเก็บไว้หลายฉบับเพื่อเรียกกลับมาแก้ไขหรือส่งออกซ้ำได้ทุกเมื่อ
            </p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-500">
            ไม่พบเอกสารที่ตรงกับคำค้นหา &ldquo;{query}&rdquo;
          </div>
        ) : (
          <div className="mt-4 divide-y divide-slate-200 border-t border-slate-200">
            {filtered.map((draft) => {
              const totals = calculateDocumentTotals(draft.data.items, draft.data.priceMode);
              const issuer = getCompanyById(companies, draft.data.issuerId || 'owner');
              const isCurrent = draft.id === activeDocId;

              return (
                <div
                  key={draft.id}
                  className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-sm text-slate-900 truncate">
                        {draft.data.customerName.trim() || 'ยังไม่ระบุชื่อลูกค้า'}
                      </span>
                      {isCurrent && (
                        <span className="text-xs font-semibold text-[#1B365D]">
                          · กำลังเปิดใช้งาน
                        </span>
                      )}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 tabular-nums">
                      <span className="font-medium text-slate-700">
                        {issuer.nameTh.trim() || issuer.slotLabel}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono text-slate-700">{draft.data.quotationNo || '-'}</span>
                      {issuer.role === 'owner' && (
                        <>
                          <span aria-hidden="true">/</span>
                          <span className="font-mono text-slate-700">{draft.data.deliveryNo || '-'}</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span>วันที่ {formatThaiDateShort(draft.data.quotationDate)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-slate-800">
                        {formatCurrency(totals.grandTotal)} บาท
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onLoadDraft(draft)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap min-h-[38px] cursor-pointer"
                    >
                      <FolderOpen className="h-3.5 w-3.5" />
                      เปิดแก้ไข
                    </button>
                    <button
                      type="button"
                      onClick={() => onDuplicateDraft(draft)}
                      title="คัดลอกเป็นฉบับใหม่"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors whitespace-nowrap min-h-[38px] cursor-pointer"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      ทำสำเนา
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteDraft(draft.id)}
                      title="ลบออกจากอุปกรณ์"
                      aria-label="ลบเอกสารออกจากอุปกรณ์"
                      className="inline-flex items-center justify-center rounded-lg border border-slate-200 p-2 text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-600 transition-colors min-h-[38px] min-w-[38px] cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
