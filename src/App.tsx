import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  FileDown,
  FilePlus2,
  FileSpreadsheet,
  Loader2,
  Printer,
  Save,
  Sparkles,
} from 'lucide-react';
import { A4DocumentBundle, resolveBundleEntries } from './components/A4DocumentBundle';
import { CompanySettingsPanel } from './components/CompanySettingsPanel';
import { DeviceDraftsPanel } from './components/DeviceDraftsPanel';
import { DocumentEditorForm } from './components/DocumentEditorForm';
import { ScaledA4Preview } from './components/ScaledA4Preview';
import type { CompanyProfile, CompanySlotId, DocumentData, SavedDraft } from './types/document';
import { exportCombinedA4Pdf, exportToExcel } from './utils/exportReports';
import {
  createNewDocument,
  createSampleDocument,
  deleteDraftFromDevice,
  getCompanyById,
  loadActiveDocument,
  loadCompanies,
  loadSavedDrafts,
  loadSavedUnits,
  normalizeLineItems,
  saveActiveDocument,
  saveCompanies,
  saveDraftToDevice,
  saveSavedUnits,
} from './utils/storage';
import { generateDocNumbers, getTodayIsoDate } from './utils/thaiFormat';

type WorkspaceView = 'editor' | 'preview' | 'company' | 'drafts';

export default function App() {
  const [companies, setCompanies] = useState<CompanyProfile[]>(() => loadCompanies());
  const [doc, setDoc] = useState<DocumentData>(() => loadActiveDocument(loadCompanies()));
  const [drafts, setDrafts] = useState<SavedDraft[]>(() => loadSavedDrafts());
  const [savedUnits, setSavedUnits] = useState<string[]>(() => loadSavedUnits());

  const [view, setView] = useState<WorkspaceView>('editor');
  const [settingsInitialId, setSettingsInitialId] = useState<CompanySlotId>('owner');
  const [previewEntryKey, setPreviewEntryKey] = useState<string>('all');
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [notice, setNotice] = useState<{ text: string; tone: 'success' | 'error' } | null>(null);

  const captureRef = useRef<HTMLDivElement>(null);
  const noticeTimerRef = useRef<number | null>(null);

  const ownerCompany = getCompanyById(companies, 'owner');
  const activeCompany = getCompanyById(companies, doc.issuerId || 'owner');

  const bundleEntries = useMemo(() => resolveBundleEntries(doc, companies), [doc, companies]);

  const previewEntries = useMemo(() => {
    if (previewEntryKey === 'all') return bundleEntries;
    const matched = bundleEntries.filter((e) => e.key === previewEntryKey);
    return matched.length > 0 ? matched : bundleEntries;
  }, [bundleEntries, previewEntryKey]);

  // Reset preview sub-filter whenever bundle contents change and key no longer exists
  useEffect(() => {
    if (previewEntryKey !== 'all' && !bundleEntries.some((e) => e.key === previewEntryKey)) {
      setPreviewEntryKey('all');
    }
  }, [bundleEntries, previewEntryKey]);

  // Auto-save 5 companies & active document locally on this device
  useEffect(() => {
    saveCompanies(companies);
  }, [companies]);

  useEffect(() => {
    saveActiveDocument(doc);
  }, [doc]);

  useEffect(() => {
    saveSavedUnits(savedUnits);
  }, [savedUnits]);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current) {
        window.clearTimeout(noticeTimerRef.current);
      }
    };
  }, []);

  const showNotice = (text: string, tone: 'success' | 'error' = 'success') => {
    setNotice({ text, tone });
    if (noticeTimerRef.current) {
      window.clearTimeout(noticeTimerRef.current);
    }
    noticeTimerRef.current = window.setTimeout(() => {
      setNotice(null);
    }, 4200);
  };

  const handleSelectIssuer = (companyId: CompanySlotId) => {
    const nextComp = getCompanyById(companies, companyId);
    setDoc((prev) => ({
      ...prev,
      issuerId: companyId,
      quoterName: nextComp.defaultQuoterName || prev.quoterName,
      approverName: nextComp.defaultApproverName || prev.approverName,
      delivererName:
        nextComp.role === 'owner'
          ? nextComp.defaultDelivererName || prev.delivererName
          : prev.delivererName,
      updatedAt: new Date().toISOString(),
    }));
  };

  const handleOpenCompanySettings = (companyId: CompanySlotId) => {
    setSettingsInitialId(companyId);
    setView('company');
  };

  const handleUseCompanyForDoc = (companyId: CompanySlotId) => {
    handleSelectIssuer(companyId);
    setDoc((prev) => ({
      ...prev,
      issuerId: companyId,
      bundleMode: companyId === 'market_1' || companyId === 'market_2' ? prev.bundleMode : 'single',
      updatedAt: new Date().toISOString(),
    }));
    setView('editor');
    const comp = getCompanyById(companies, companyId);
    showNotice(`เลือกใช้งาน ${comp.nameTh.trim() || comp.slotLabel} เรียบร้อย`);
  };

  const handleExportPdf = async () => {
    if (!captureRef.current || isExportingPdf) return;
    setIsExportingPdf(true);
    try {
      await exportCombinedA4Pdf(captureRef.current, doc, bundleEntries);
      showNotice(
        `สร้างและดาวน์โหลดไฟล์ PDF ขนาด A4 รวม ${bundleEntries.length} เอกสารเรียงในไฟล์เดียวเรียบร้อยแล้ว`
      );
    } catch {
      showNotice('ไม่สามารถสร้างไฟล์ PDF ได้ กรุณาลองใหม่อีกครั้งหรือใช้ปุ่มพิมพ์', 'error');
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleExportExcel = () => {
    try {
      exportToExcel(doc, bundleEntries);
      showNotice(`ส่งออกไฟล์ Excel (.xlsx) รวม ${bundleEntries.length} แผ่นงานเรียบร้อยแล้ว`);
    } catch {
      showNotice('ไม่สามารถส่งออกไฟล์ Excel ได้ กรุณาลองใหม่อีกครั้ง', 'error');
    }
  };

  // Sends the full A5-formatted bundle directly to the OS/browser default printer
  const handlePrintA5 = () => {
    window.print();
  };

  const handleSaveDraft = () => {
    const updated = saveDraftToDevice(doc);
    setDrafts(updated);
    showNotice('บันทึกเอกสารลงในอุปกรณ์เครื่องนี้เรียบร้อยแล้ว');
  };

  const handleCreateNew = () => {
    if (!confirmClear) {
      setConfirmClear(true);
      window.setTimeout(() => setConfirmClear(false), 4500);
      return;
    }
    const nextSeq = drafts.length + 1;
    setDoc(createNewDocument(activeCompany, nextSeq, doc.bundleMode));
    setConfirmClear(false);
    setView('editor');
    showNotice('ล้างฟอร์มและเริ่มเอกสารฉบับใหม่เรียบร้อย');
  };

  const handleFillSample = () => {
    setDoc(createSampleDocument(activeCompany, doc.bundleMode));
    showNotice('เติมข้อมูลตัวอย่างเรียบร้อย สามารถแก้ไขหรือทดสอบออกรายงาน PDF / พิมพ์ / Excel ได้ทันที');
  };

  const handleAddSavedUnit = (unit: string) => {
    const cleaned = unit.trim();
    if (!cleaned) return;
    setSavedUnits((prev) => (prev.includes(cleaned) ? prev : [cleaned, ...prev]));
  };

  const handleRemoveSavedUnit = (unit: string) => {
    setSavedUnits((prev) => prev.filter((u) => u !== unit));
  };

  const handleLoadDraft = (draft: SavedDraft) => {
    const issuerId: CompanySlotId = draft.data.issuerId || 'owner';
    const base = createNewDocument(getCompanyById(companies, issuerId));
    setDoc({
      ...base,
      ...draft.data,
      issuerId,
      bundleMode: draft.data.bundleMode || base.bundleMode,
      items: normalizeLineItems(draft.data.items),
      market1Override: { ...base.market1Override, ...(draft.data.market1Override || {}) },
      market2Override: { ...base.market2Override, ...(draft.data.market2Override || {}) },
    });
    setPreviewEntryKey('all');
    setView('editor');
    showNotice(`เปิดเอกสาร ${draft.data.quotationNo} เรียบร้อย`);
  };

  const handleDuplicateDraft = (draft: SavedDraft) => {
    const today = getTodayIsoDate();
    const { quotationNo, deliveryNo } = generateDocNumbers(today, drafts.length + 1);
    const issuerId: CompanySlotId = draft.data.issuerId || 'owner';
    const base = createNewDocument(getCompanyById(companies, issuerId), drafts.length + 1);
    const cloned: DocumentData = {
      ...base,
      ...draft.data,
      id: `doc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      issuerId,
      bundleMode: draft.data.bundleMode || base.bundleMode,
      items: normalizeLineItems(draft.data.items),
      market1Override: { ...base.market1Override, ...(draft.data.market1Override || {}) },
      market2Override: { ...base.market2Override, ...(draft.data.market2Override || {}) },
      quotationNo,
      deliveryNo,
      quotationDate: today,
      deliveryDate: today,
      syncDeliveryDate: true,
      updatedAt: new Date().toISOString(),
    };
    setDoc(cloned);
    setView('editor');
    showNotice(`คัดลอกเป็นเอกสารใหม่เลขที่ ${quotationNo} เรียบร้อย`);
  };

  const handleDeleteDraft = (id: string) => {
    const next = deleteDraftFromDevice(id);
    setDrafts(next);
    showNotice('ลบเอกสารออกจากอุปกรณ์นี้เรียบร้อย');
  };

  const navItems: { id: WorkspaceView; label: string }[] = [
    { id: 'editor', label: 'แก้ไขเอกสาร' },
    { id: 'preview', label: 'ตัวอย่างเอกสาร' },
    { id: 'company', label: 'ข้อมูลบริษัท (5)' },
    { id: 'drafts', label: `บันทึกในเครื่อง (${drafts.length})` },
  ];

  const bundleSummaryTitle =
    doc.bundleMode === 'market_1_2'
      ? 'ใบเสนอราคา บริษัทในตลาด 1 + บริษัทในตลาด 2 (ไฟล์เดียวกัน)'
      : doc.bundleMode === 'owner_plus_market_1_2'
        ? 'ชุดเอกสารรวม: เจ้าของธุรกิจ + บริษัทในตลาด 1 และ 2 (ไฟล์เดียวกัน)'
        : activeCompany.role === 'owner'
          ? 'ใบเสนอราคาและใบส่งสินค้า (เจ้าของธุรกิจ)'
          : `ใบเสนอราคาเฉพาะบริษัท — ${activeCompany.nameTh.trim() || activeCompany.slotLabel}`;

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F8FA] text-[#0F172A]">
      {/* Top Bar: Strict 3-Zone Contract */}
      <header className="no-print sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 h-15 flex items-center justify-between gap-4 sm:gap-8">
          {/* Zone 1: Single-line Brand Title */}
          <button
            type="button"
            onClick={() => setView('editor')}
            className="text-left text-sm sm:text-base font-bold tracking-tight text-[#1B365D] whitespace-nowrap truncate max-w-[205px] sm:max-w-none shrink-0 cursor-pointer"
          >
            {ownerCompany.nameTh || 'ห้างหุ้นส่วนจำกัด เอส.ที.เอส.อินเตอร์เนชั่นแนล'}
          </button>

          {/* Zone 2: Clean Single-line Nav Links (Desktop) */}
          <nav
            aria-label="เมนูหลัก"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
          >
            {navItems.map((item) => {
              const active = view === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (item.id === 'company') {
                      setSettingsInitialId(activeCompany.id);
                    }
                    setView(item.id);
                  }}
                  className={`relative py-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active ? 'text-[#1B365D] font-semibold' : 'hover:text-slate-900'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span className="absolute inset-x-0 -bottom-[11px] h-[2px] bg-[#1B365D]" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single Primary Action CTA */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={handleExportPdf}
              disabled={isExportingPdf}
              className="inline-flex items-center gap-2 rounded-lg bg-[#1B365D] px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-[#152B4A] disabled:opacity-65 transition-colors whitespace-nowrap shrink-0 min-h-[40px] cursor-pointer"
            >
              {isExportingPdf ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <FileDown className="h-4 w-4" />
              )}
              <span>{isExportingPdf ? 'กำลังสร้าง PDF...' : 'ออกรายงาน A4 PDF'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="no-print flex-1 mx-auto w-full max-w-[1440px] px-4 sm:px-6 py-4 sm:py-6">
        {/* Mobile Navigation Strip */}
        <div className="md:hidden mb-4 flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 overflow-x-auto">
          {navItems.map((item) => {
            const active = view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id === 'company') {
                    setSettingsInitialId(activeCompany.id);
                  }
                  setView(item.id);
                }}
                className={`flex-1 px-3 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap min-h-[40px] cursor-pointer ${
                  active
                    ? 'bg-[#1B365D] text-white'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Inline Toast Feedback Banner */}
        {notice && (
          <div
            role="status"
            aria-live="polite"
            className={`mb-4 flex items-center gap-2.5 rounded-lg border px-4 py-3 text-sm font-medium ${
              notice.tone === 'error'
                ? 'border-red-200 bg-red-50 text-red-800'
                : 'border-emerald-200 bg-emerald-50 text-emerald-900'
            }`}
          >
            <Check className="h-4 w-4 shrink-0" />
            <span>{notice.text}</span>
          </div>
        )}

        {/* Workspace Action Toolbar */}
        {(view === 'editor' || view === 'preview') && (
          <div className="mb-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 pb-4 border-b border-slate-200">
            <div>
              <h1 className="text-lg sm:text-xl font-bold text-slate-900">{bundleSummaryTitle}</h1>
              <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                ลำดับเอกสารในไฟล์: {bundleEntries.map((e) => e.label).join(' → ')}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handlePrintA5}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#1B365D] bg-white px-3.5 py-2 text-xs sm:text-sm font-semibold text-[#1B365D] hover:bg-[#1B365D]/5 transition-colors whitespace-nowrap min-h-[40px] cursor-pointer"
              >
                <Printer className="h-4 w-4" />
                พิมพ์
              </button>

              <button
                type="button"
                onClick={handleExportExcel}
                className="inline-flex items-center gap-2 rounded-lg bg-[#0F766E] px-3.5 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-[#0D625B] transition-colors whitespace-nowrap min-h-[40px] cursor-pointer"
              >
                <FileSpreadsheet className="h-4 w-4" />
                ส่งออก Excel
              </button>

              <button
                type="button"
                onClick={handleSaveDraft}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap min-h-[40px] cursor-pointer"
              >
                <Save className="h-4 w-4" />
                บันทึกในเครื่อง
              </button>

              <button
                type="button"
                onClick={handleFillSample}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-100/80 px-3 py-2 text-xs sm:text-sm font-medium text-slate-700 hover:bg-slate-200/70 transition-colors whitespace-nowrap min-h-[40px] cursor-pointer"
              >
                <Sparkles className="h-4 w-4" />
                ใส่ข้อมูลตัวอย่าง
              </button>

              <button
                type="button"
                onClick={handleCreateNew}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap min-h-[40px] cursor-pointer ${
                  confirmClear
                    ? 'border-red-300 bg-red-600 text-white hover:bg-red-700'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-red-200 hover:text-red-600'
                }`}
              >
                <FilePlus2 className="h-4 w-4" />
                {confirmClear ? 'กดอีกครั้งเพื่อล้างฟอร์ม' : 'เอกสารใหม่'}
              </button>
            </div>
          </div>
        )}

        {/* View 1: Editor */}
        {view === 'editor' && (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            <div className="xl:col-span-7">
              <DocumentEditorForm
                doc={doc}
                companies={companies}
                activeCompany={activeCompany}
                savedUnits={savedUnits}
                onChange={setDoc}
                onSelectIssuer={handleSelectIssuer}
                onOpenCompanySettings={handleOpenCompanySettings}
                onAddSavedUnit={handleAddSavedUnit}
                onRemoveSavedUnit={handleRemoveSavedUnit}
              />

              {/* Mobile / Tablet Bottom Export Strip inside form flow */}
              <div className="xl:hidden mt-6 rounded-xl border border-slate-200 bg-white p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <div className="text-xs text-slate-600">
                  พร้อมออกรายงานรวม {bundleEntries.length} ฉบับในไฟล์เดียว หรือสั่งพิมพ์ได้ทันที
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setView('preview')}
                    className="flex-1 sm:flex-none inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 min-h-[44px] cursor-pointer"
                  >
                    ดูตัวอย่าง
                  </button>
                  <button
                    type="button"
                    onClick={handlePrintA5}
                    className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#1B365D] bg-white px-3.5 py-2.5 text-sm font-semibold text-[#1B365D] hover:bg-[#1B365D]/5 min-h-[44px] cursor-pointer"
                  >
                    <Printer className="h-4 w-4" />
                    พิมพ์
                  </button>
                  <button
                    type="button"
                    onClick={handleExportPdf}
                    disabled={isExportingPdf}
                    className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 rounded-lg bg-[#1B365D] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#152B4A] min-h-[44px] cursor-pointer"
                  >
                    <FileDown className="h-4 w-4" />
                    {isExportingPdf ? 'กำลังสร้าง...' : 'PDF A4'}
                  </button>
                </div>
              </div>
            </div>

            {/* Live Scaled Preview Column on Wide Desktop */}
            <aside className="hidden xl:block xl:col-span-5 xl:sticky xl:top-20">
              <div className="rounded-xl border border-slate-200 bg-slate-100/80 p-4">
                <div className="flex flex-col gap-2.5 mb-3">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-sm font-bold text-slate-900">
                      ตัวอย่างเอกสาร ({bundleEntries.length} ฉบับในไฟล์)
                    </h2>
                    <span className="text-xs text-slate-500">อัปเดตอัตโนมัติ</span>
                  </div>

                  {bundleEntries.length > 1 && (
                    <div className="flex flex-wrap items-center gap-1 rounded-lg bg-white p-1 border border-slate-200">
                      <button
                        type="button"
                        onClick={() => setPreviewEntryKey('all')}
                        className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                          previewEntryKey === 'all'
                            ? 'bg-[#1B365D] text-white'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        ทั้งหมด ({bundleEntries.length})
                      </button>
                      {bundleEntries.map((entry) => (
                        <button
                          key={entry.key}
                          type="button"
                          onClick={() => setPreviewEntryKey(entry.key)}
                          className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                            previewEntryKey === entry.key
                              ? 'bg-[#1B365D] text-white'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {entry.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="max-h-[calc(100vh-215px)] overflow-y-auto pr-1">
                  <ScaledA4Preview entries={previewEntries} />
                </div>
              </div>
            </aside>
          </div>
        )}

        {/* View 2: Full-Screen Preview */}
        {view === 'preview' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1 rounded-lg bg-white p-1 border border-slate-200">
                <button
                  type="button"
                  onClick={() => setPreviewEntryKey('all')}
                  className={`px-3 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    previewEntryKey === 'all'
                      ? 'bg-[#1B365D] text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  แสดงเรียงต่อกันทั้งหมด ({bundleEntries.length} ฉบับ)
                </button>
                {bundleEntries.map((entry) => (
                  <button
                    key={entry.key}
                    type="button"
                    onClick={() => setPreviewEntryKey(entry.key)}
                    className={`px-3 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      previewEntryKey === entry.key
                        ? 'bg-[#1B365D] text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {entry.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setView('editor')}
                className="text-sm font-semibold text-[#1B365D] hover:underline cursor-pointer"
              >
                กลับไปแก้ไขข้อมูล
              </button>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-200/60 p-3 sm:p-6">
              <div className="max-w-[820px] mx-auto">
                <ScaledA4Preview entries={previewEntries} />
              </div>
            </div>
          </div>
        )}

        {/* View 3: 5-Company Settings */}
        {view === 'company' && (
          <CompanySettingsPanel
            key={settingsInitialId}
            companies={companies}
            activeIssuerId={settingsInitialId}
            onChangeCompanies={setCompanies}
            onUseForDocument={handleUseCompanyForDoc}
            onNotify={showNotice}
          />
        )}

        {/* View 4: Saved Local Drafts on Device */}
        {view === 'drafts' && (
          <DeviceDraftsPanel
            drafts={drafts}
            companies={companies}
            activeDocId={doc.id}
            onSaveCurrent={handleSaveDraft}
            onLoadDraft={handleLoadDraft}
            onDuplicateDraft={handleDuplicateDraft}
            onDeleteDraft={handleDeleteDraft}
          />
        )}
      </main>

      {/* Quiet Footer */}
      <footer className="no-print border-t border-slate-200 bg-white mt-8">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <span>{ownerCompany.nameTh || 'ห้างหุ้นส่วนจำกัด เอส.ที.เอส.อินเตอร์เนชั่นแนล'}</span>
          <span>ข้อมูลทั้งหมดจัดเก็บเฉพาะบนอุปกรณ์นี้ รองรับทั้งมือถือ แท็บเล็ต และคอมพิวเตอร์</span>
        </div>
      </footer>

      {/* Offscreen Full-Resolution Capture Stage (A4 PDF) & Direct Default Printer Root (A5 Print) */}
      <div
        ref={captureRef}
        className="pdf-capture-stage print-only-root"
        aria-hidden="true"
      >
        <A4DocumentBundle entries={bundleEntries} />
      </div>
    </div>
  );
}
