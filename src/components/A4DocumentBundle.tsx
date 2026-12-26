import React from 'react';
import type { CompanyProfile, DocumentData, LineItem } from '../types/document';
import {
  buildMarketComparisonDoc,
  formatCompanyPhones,
  getCompanyById,
  getCompanyMonogram,
  MAX_LINE_ITEMS,
} from '../utils/storage';
import {
  calculateDocumentTotals,
  formatCurrency,
  formatThaiDate,
  getLineDisplayVatIncluded,
  parseNumericInput,
} from '../utils/thaiFormat';

export interface BundleEntry {
  key: string;
  label: string;
  company: CompanyProfile;
  doc: DocumentData;
  kind: 'quotation' | 'delivery';
}

export const ITEMS_PER_PAGE = MAX_LINE_ITEMS;

export function hasLineItemContent(item: LineItem): boolean {
  return (
    item.description.trim() !== '' ||
    item.brand.trim() !== '' ||
    item.tis.trim() !== '' ||
    parseNumericInput(item.amount) > 0
  );
}

export function chunkItems(items: LineItem[], perPage = ITEMS_PER_PAGE): LineItem[][] {
  const active = items.filter(hasLineItemContent);
  const source = active.length > 0 ? active : items.slice(0, 1);
  const pages: LineItem[][] = [];
  for (let i = 0; i < source.length; i += perPage) {
    pages.push(source.slice(i, i + perPage));
  }
  return pages.length > 0 ? pages : [source];
}

export function resolveBundleEntries(
  doc: DocumentData,
  companies: CompanyProfile[]
): BundleEntry[] {
  const owner = getCompanyById(companies, 'owner');
  const market1 = getCompanyById(companies, 'market_1');
  const market2 = getCompanyById(companies, 'market_2');
  const active = getCompanyById(companies, doc.issuerId || 'owner');

  const market1Doc = buildMarketComparisonDoc(doc, market1, doc.market1Override);
  const market2Doc = buildMarketComparisonDoc(doc, market2, doc.market2Override);

  if (doc.bundleMode === 'market_1_2') {
    return [
      {
        key: 'market_1_qt',
        label: `ใบเสนอราคา (${market1.slotLabel})`,
        company: market1,
        doc: market1Doc,
        kind: 'quotation',
      },
      {
        key: 'market_2_qt',
        label: `ใบเสนอราคา (${market2.slotLabel})`,
        company: market2,
        doc: market2Doc,
        kind: 'quotation',
      },
    ];
  }

  if (doc.bundleMode === 'owner_plus_market_1_2') {
    return [
      {
        key: 'owner_qt',
        label: 'ใบเสนอราคา (เจ้าของธุรกิจ)',
        company: owner,
        doc,
        kind: 'quotation',
      },
      {
        key: 'owner_dn',
        label: 'ใบส่งสินค้า (เจ้าของธุรกิจ)',
        company: owner,
        doc,
        kind: 'delivery',
      },
      {
        key: 'market_1_qt',
        label: `ใบเสนอราคา (${market1.slotLabel})`,
        company: market1,
        doc: market1Doc,
        kind: 'quotation',
      },
      {
        key: 'market_2_qt',
        label: `ใบเสนอราคา (${market2.slotLabel})`,
        company: market2,
        doc: market2Doc,
        kind: 'quotation',
      },
    ];
  }

  if (active.role === 'owner') {
    return [
      {
        key: 'owner_qt',
        label: 'ใบเสนอราคา (เจ้าของธุรกิจ)',
        company: active,
        doc,
        kind: 'quotation',
      },
      {
        key: 'owner_dn',
        label: 'ใบส่งสินค้า (เจ้าของธุรกิจ)',
        company: active,
        doc,
        kind: 'delivery',
      },
    ];
  }

  return [
    {
      key: `${active.id}_qt`,
      label: `ใบเสนอราคา (${active.slotLabel})`,
      company: active,
      doc,
      kind: 'quotation',
    },
  ];
}

interface CompanyLogoProps {
  company: CompanyProfile;
  accentColor: string;
  size?: number;
  maxWidth?: number;
  rounded?: number;
}

const CompanyLogo: React.FC<CompanyLogoProps> = ({
  company,
  accentColor,
  size = 44,
  maxWidth = 104,
  rounded = 6,
}) => {
  if (company.logoDataUrl) {
    return (
      <img
        src={company.logoDataUrl}
        alt={company.nameTh || company.slotLabel}
        referrerPolicy="no-referrer"
        style={{
          maxHeight: `${size}px`,
          maxWidth: `${maxWidth}px`,
          width: 'auto',
          height: 'auto',
          objectFit: 'contain',
          display: 'block',
          flexShrink: 0,
        }}
      />
    );
  }

  if (!company.showMonogramFallback) {
    return null;
  }

  const monogram = getCompanyMonogram(company);
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 44 44"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      style={{ flexShrink: 0, display: 'block' }}
      aria-hidden="true"
    >
      <rect width="44" height="44" rx={rounded} fill={accentColor} />
      <rect
        x="4"
        y="4"
        width="36"
        height="36"
        rx={Math.max(2, rounded - 2)}
        stroke="#FFFFFF"
        strokeOpacity="0.28"
        strokeWidth="1"
      />
      <text
        x="22"
        y="27"
        textAnchor="middle"
        fill="#FFFFFF"
        fontSize={monogram.length > 2 ? '13' : '15'}
        fontWeight="700"
        fontFamily={`"${company.fontFamily}", Sarabun, sans-serif`}
        letterSpacing="0.8"
      >
        {monogram}
      </text>
    </svg>
  );
};

interface TableTheme {
  tableBorder?: string;
  headerBg: string;
  headerColor: string;
  headerBorderTop?: string;
  headerBorderBottom?: string;
  headerCellBorderRight?: string;
  bodyCellBorderRight?: string;
  rowBorderBottom: string;
  zebraBg?: string;
  fillerRowBorderBottom: string;
  minVisibleRows: number;
}

const ItemsTable: React.FC<{
  doc: DocumentData;
  pageItems: LineItem[];
  startIndex: number;
  theme: TableTheme;
}> = ({ doc, pageItems, startIndex, theme }) => {
  const fillerCount = Math.max(0, theme.minVisibleRows - pageItems.length);
  const totalVisibleRows = pageItems.length + fillerCount;
  // Compact row padding so all 23 rows fit comfortably on 1 sheet
  const isDense = totalVisibleRows >= 16;
  const cellPad = isDense ? '3px 5px' : '4.5px 6px';
  const fillerHeight = isDense ? '20px' : '23px';

  return (
    <table
      style={{
        width: '100%',
        borderCollapse: 'collapse',
        fontSize: isDense ? '10.5px' : '11.5px',
        lineHeight: 1.32,
        border: theme.tableBorder || 'none',
      }}
    >
      <thead>
        <tr
          style={{
            backgroundColor: theme.headerBg,
            color: theme.headerColor,
            borderTop: theme.headerBorderTop || 'none',
            borderBottom: theme.headerBorderBottom || 'none',
          }}
        >
          <th style={{ width: '36px', padding: '6px 4px', textAlign: 'center', fontWeight: 700, borderRight: theme.headerCellBorderRight }}>
            ลำดับ
          </th>
          <th style={{ padding: '6px 7px', textAlign: 'left', fontWeight: 700, borderRight: theme.headerCellBorderRight }}>
            รายการ
          </th>
          <th style={{ width: '88px', padding: '6px 5px', textAlign: 'center', fontWeight: 700, borderRight: theme.headerCellBorderRight }}>
            ยี่ห้อ
          </th>
          <th style={{ width: '82px', padding: '6px 5px', textAlign: 'center', fontWeight: 700, borderRight: theme.headerCellBorderRight }}>
            มอก.
          </th>
          <th style={{ width: '48px', padding: '6px 5px', textAlign: 'right', fontWeight: 700, borderRight: theme.headerCellBorderRight }}>
            จำนวน
          </th>
          <th style={{ width: '58px', padding: '6px 5px', textAlign: 'center', fontWeight: 700, borderRight: theme.headerCellBorderRight }}>
            หน่วย
          </th>
          <th style={{ width: '102px', padding: '6px 7px', textAlign: 'right', fontWeight: 700 }}>
            จำนวนเงิน
          </th>
        </tr>
      </thead>
      <tbody>
        {pageItems.map((item, idx) => {
          const hasContent = hasLineItemContent(item);
          const amount = getLineDisplayVatIncluded(item, doc.priceMode);
          return (
            <tr
              key={item.id}
              style={{
                backgroundColor: theme.zebraBg && idx % 2 === 1 ? theme.zebraBg : '#FFFFFF',
                borderBottom: theme.rowBorderBottom,
              }}
            >
              <td
                style={{
                  padding: cellPad,
                  textAlign: 'center',
                  verticalAlign: 'top',
                  borderRight: theme.bodyCellBorderRight,
                  color: '#334155',
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {hasContent ? startIndex + idx + 1 : ''}
              </td>
              <td
                style={{
                  padding: cellPad,
                  textAlign: 'left',
                  verticalAlign: 'top',
                  borderRight: theme.bodyCellBorderRight,
                  color: '#0F172A',
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word',
                }}
              >
                {item.description || (hasContent ? '-' : '')}
              </td>
              <td
                style={{
                  padding: cellPad,
                  textAlign: 'center',
                  verticalAlign: 'top',
                  borderRight: theme.bodyCellBorderRight,
                  color: '#1E293B',
                  wordBreak: 'break-word',
                }}
              >
                {hasContent ? item.brand || '-' : ''}
              </td>
              <td
                style={{
                  padding: cellPad,
                  textAlign: 'center',
                  verticalAlign: 'top',
                  borderRight: theme.bodyCellBorderRight,
                  color: '#334155',
                  wordBreak: 'break-word',
                }}
              >
                {hasContent ? item.tis || '-' : ''}
              </td>
              <td
                style={{
                  padding: cellPad,
                  textAlign: 'right',
                  verticalAlign: 'top',
                  borderRight: theme.bodyCellBorderRight,
                  color: '#0F172A',
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {hasContent ? item.quantity || '-' : ''}
              </td>
              <td
                style={{
                  padding: cellPad,
                  textAlign: 'center',
                  verticalAlign: 'top',
                  borderRight: theme.bodyCellBorderRight,
                  color: '#334155',
                }}
              >
                {hasContent ? item.unit || '-' : ''}
              </td>
              <td
                style={{
                  padding: cellPad,
                  textAlign: 'right',
                  verticalAlign: 'top',
                  color: '#0F172A',
                  fontWeight: 600,
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {hasContent ? formatCurrency(amount) : ''}
              </td>
            </tr>
          );
        })}

        {Array.from({ length: fillerCount }).map((_, idx) => (
          <tr
            key={`filler_${idx}`}
            style={{
              height: fillerHeight,
              borderBottom: theme.fillerRowBorderBottom,
              backgroundColor: '#FFFFFF',
            }}
          >
            <td style={{ borderRight: theme.bodyCellBorderRight }}>&nbsp;</td>
            <td style={{ borderRight: theme.bodyCellBorderRight }}>&nbsp;</td>
            <td style={{ borderRight: theme.bodyCellBorderRight }}>&nbsp;</td>
            <td style={{ borderRight: theme.bodyCellBorderRight }}>&nbsp;</td>
            <td style={{ borderRight: theme.bodyCellBorderRight }}>&nbsp;</td>
            <td style={{ borderRight: theme.bodyCellBorderRight }}>&nbsp;</td>
            <td>&nbsp;</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
};

interface SheetProps {
  kind: 'quotation' | 'delivery';
  doc: DocumentData;
  company: CompanyProfile;
  pageItems: LineItem[];
  startIndex: number;
  pageNumber: number;
  totalPages: number;
  isLastPage: boolean;
}

/* ============================================================================
 * TEMPLATE 1: classic-navy (Owner Default — Sarabun)
 * ============================================================================ */
const ClassicNavySheet: React.FC<SheetProps> = ({
  kind,
  doc,
  company,
  pageItems,
  startIndex,
  pageNumber,
  totalPages,
  isLastPage,
}) => {
  const isQuotation = kind === 'quotation';
  const accentColor = isQuotation ? '#1B365D' : '#0F4C5C';
  const accentSoftBg = isQuotation ? '#F1F5F9' : '#F0F7F8';
  const docNo = isQuotation ? doc.quotationNo : doc.deliveryNo;
  const docDate = isQuotation ? doc.quotationDate : doc.deliveryDate;
  const totals = calculateDocumentTotals(doc.items, doc.priceMode);
  const phonesText = formatCompanyPhones(company.phones);
  const companyDisplayName = company.nameTh.trim() || company.slotLabel;
  const fontStack = `"${company.fontFamily}", "Sarabun", sans-serif`;

  return (
    <section
      className="a4-page"
      style={{
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: '24px 36px 24px 36px',
        backgroundColor: '#FFFFFF',
        color: '#0F172A',
        fontFamily: fontStack,
      }}
    >
      <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '5px', backgroundColor: accentColor }} />

      <div>
        {/* Header */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            gap: '16px',
            paddingBottom: '10px',
            borderBottom: `1.5px solid ${accentColor}`,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', flex: 1 }}>
            <CompanyLogo company={company} accentColor={accentColor} size={44} maxWidth={96} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <h1 style={{ margin: 0, fontSize: '17.5px', lineHeight: 1.25, fontWeight: 700, color: '#0F172A' }}>
                {companyDisplayName}
              </h1>
              {company.nameEn && (
                <div style={{ fontSize: '10px', fontWeight: 600, letterSpacing: '0.04em', color: '#475569', marginTop: '1px' }}>
                  {company.nameEn}
                </div>
              )}
              {company.address && (
                <div style={{ fontSize: '11px', lineHeight: 1.4, color: '#334155', marginTop: '3px', whiteSpace: 'pre-line' }}>
                  {company.address}
                </div>
              )}
              <div style={{ fontSize: '10.5px', lineHeight: 1.4, color: '#475569', marginTop: '2px', display: 'flex', flexWrap: 'wrap', columnGap: '10px' }}>
                {phonesText && <span>โทร.{phonesText}</span>}
                {company.taxId && (
                  <span>
                    เลขประจำตัวผู้เสียภาษี <strong style={{ color: '#0F172A' }}>{company.taxId}</strong>
                    {company.branch ? ` ${company.branch}` : ''}
                  </span>
                )}
                {company.email && <span>อีเมล {company.email}</span>}
              </div>
            </div>
          </div>

          <div style={{ width: '205px', flexShrink: 0, textAlign: 'right' }}>
            <div style={{ fontSize: '20px', lineHeight: 1.1, fontWeight: 700, color: accentColor }}>
              {isQuotation ? 'ใบเสนอราคา' : 'ใบส่งสินค้า'}
            </div>
            <div style={{ fontSize: '9.5px', fontWeight: 700, letterSpacing: '0.12em', color: '#64748B', marginTop: '1px' }}>
              {isQuotation ? 'QUOTATION' : 'DELIVERY NOTE'}
            </div>
            <div
              style={{
                marginTop: '6px',
                padding: '5px 9px',
                backgroundColor: accentSoftBg,
                border: '1px solid #CBD5E1',
                borderRadius: '4px',
                textAlign: 'left',
                fontSize: '11px',
                lineHeight: 1.45,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                <span style={{ color: '#475569' }}>เลขที่:</span>
                <span style={{ fontWeight: 700, color: '#0F172A', fontVariantNumeric: 'tabular-nums' }}>{docNo || '-'}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                <span style={{ color: '#475569' }}>วันที่:</span>
                <span style={{ fontWeight: 600, color: '#0F172A' }}>{formatThaiDate(docDate)}</span>
              </div>
              {totalPages > 1 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                  <span style={{ color: '#475569' }}>หน้า:</span>
                  <span style={{ fontWeight: 600, color: '#0F172A' }}>{pageNumber} / {totalPages}</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Recipient */}
        <div
          style={{
            marginTop: '9px',
            border: '1px solid #CBD5E1',
            borderRadius: '4px',
            padding: '7px 12px',
            backgroundColor: '#FFFFFF',
            fontSize: '12px',
            lineHeight: 1.4,
            display: 'flex',
            alignItems: 'baseline',
            gap: '8px',
          }}
        >
          <span style={{ color: '#475569', fontWeight: 700, flexShrink: 0 }}>เรียน</span>
          <span style={{ fontWeight: 700, color: '#0F172A', flex: 1 }}>{doc.customerName || '-'}</span>
        </div>

        {/* Items Table (up to 23 rows on 1 page) */}
        <div style={{ marginTop: '9px' }}>
          <ItemsTable
            doc={doc}
            pageItems={pageItems}
            startIndex={startIndex}
            theme={{
              tableBorder: '1px solid #94A3B8',
              headerBg: accentColor,
              headerColor: '#FFFFFF',
              headerCellBorderRight: '1px solid rgba(255,255,255,0.2)',
              bodyCellBorderRight: '1px solid #CBD5E1',
              rowBorderBottom: '1px solid #E2E8F0',
              zebraBg: '#F8FAFC',
              fillerRowBorderBottom: '1px solid #F1F5F9',
              minVisibleRows: MAX_LINE_ITEMS,
            }}
          />
        </div>
      </div>

      {/* Footer */}
      <div style={{ marginTop: '10px' }}>
        {isLastPage ? (
          <>
            <div style={{ display: 'flex', gap: '12px', alignItems: 'stretch' }}>
              <div style={{ flex: 1.4, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '6px' }}>
                <div style={{ border: '1px solid #CBD5E1', backgroundColor: accentSoftBg, borderRadius: '4px', padding: '6px 10px', fontSize: '11.5px' }}>
                  <span style={{ color: '#475569', fontWeight: 600, marginRight: '6px' }}>จำนวนเงินตัวอักษร:</span>
                  <strong style={{ color: accentColor }}>({totals.bahtText})</strong>
                </div>
                <div style={{ flex: 1, border: '1px solid #CBD5E1', borderRadius: '4px', padding: '6px 10px', fontSize: '11px', lineHeight: 1.45, color: '#334155' }}>
                  <div style={{ fontWeight: 700, color: '#0F172A', marginBottom: '1px' }}>หมายเหตุ:</div>
                  <div style={{ whiteSpace: 'pre-line' }}>{doc.notes || '-'}</div>
                  {isQuotation && company.bankInfo.trim() && (
                    <div style={{ marginTop: '4px', paddingTop: '4px', borderTop: '1px dashed #CBD5E1', color: '#1E293B', whiteSpace: 'pre-line' }}>
                      <strong style={{ color: '#0F172A' }}>การชำระเงิน: </strong>
                      {company.bankInfo}
                    </div>
                  )}
                </div>
              </div>

              <div style={{ flex: 0.95, border: '1px solid #94A3B8', borderRadius: '4px', overflow: 'hidden', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', backgroundColor: '#FFFFFF' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '7px 11px', borderBottom: '1px solid #E2E8F0', fontSize: '12px' }}>
                  <span style={{ color: '#334155', fontWeight: 600 }}>ราคาสินค้า</span>
                  <span style={{ fontWeight: 600, color: '#0F172A', fontVariantNumeric: 'tabular-nums' }}>{formatCurrency(totals.subtotalBeforeVat)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '7px 11px', borderBottom: '1px solid #94A3B8', fontSize: '12px' }}>
                  <span style={{ color: '#334155', fontWeight: 600 }}>ภาษีมูลค่าเพิ่ม 7%</span>
                  <span style={{ fontWeight: 600, color: '#0F172A', fontVariantNumeric: 'tabular-nums' }}>{formatCurrency(totals.vatAmount)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 11px', backgroundColor: accentSoftBg, fontSize: '13.5px' }}>
                  <span style={{ color: accentColor, fontWeight: 700 }}>ราคารวมภาษี</span>
                  <span style={{ fontWeight: 700, color: accentColor, fontVariantNumeric: 'tabular-nums', fontSize: '14.5px' }}>{formatCurrency(totals.grandTotal)}</span>
                </div>
              </div>
            </div>

            {!isQuotation && (
              <div style={{ marginTop: '6px', fontSize: '11px', color: '#334155', textAlign: 'center' }}>
                ข้าพเจ้าได้รับสินค้าตามรายการข้างต้นไว้ในสภาพเรียบร้อยและถูกต้องครบถ้วนแล้ว
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px', marginTop: isQuotation ? '10px' : '6px' }}>
              {isQuotation ? (
                <>
                  <BoxedSignature title="ผู้เสนอราคา" subtitle={`ในนาม ${companyDisplayName}`} personName={doc.quoterName} />
                  <BoxedSignature title="ผู้อนุมัติ" subtitle={`ในนาม ${companyDisplayName}`} personName={doc.approverName} />
                  <BoxedSignature title="ผู้อนุมัติสั่งซื้อ" subtitle="ในนามลูกค้า / ผู้สั่งซื้อ" personName="" />
                </>
              ) : (
                <>
                  <BoxedSignature title="ผู้ส่งสินค้า" subtitle={`ในนาม ${companyDisplayName}`} personName={doc.delivererName} />
                  <BoxedSignature title="ผู้ตรวจสอบ" subtitle={`ในนาม ${companyDisplayName}`} personName={doc.approverName} />
                  <BoxedSignature title="ผู้รับสินค้า" subtitle="ในนามลูกค้า / ผู้รับมอบ" personName={doc.receiverName} />
                </>
              )}
            </div>
          </>
        ) : (
          <div style={{ textAlign: 'right', fontSize: '11.5px', color: '#475569', padding: '8px 0', borderTop: '1px solid #CBD5E1' }}>
            มีรายการต่อในหน้าถัดไป (หน้า {pageNumber + 1} / {totalPages})
          </div>
        )}
      </div>
    </section>
  );
};

/* ============================================================================
 * TEMPLATE 2: centered-formal (Market 1 Default — Prompt)
 * ============================================================================ */
const CenteredFormalSheet: React.FC<SheetProps> = ({
  kind,
  doc,
  company,
  pageItems,
  startIndex,
  pageNumber,
  totalPages,
  isLastPage,
}) => {
  const isQuotation = kind === 'quotation';
  const accent = '#1E293B';
  const docNo = isQuotation ? doc.quotationNo : doc.deliveryNo;
  const docDate = isQuotation ? doc.quotationDate : doc.deliveryDate;
  const totals = calculateDocumentTotals(doc.items, doc.priceMode);
  const phonesText = formatCompanyPhones(company.phones);
  const companyDisplayName = company.nameTh.trim() || company.slotLabel;
  const fontStack = `"${company.fontFamily}", "Prompt", sans-serif`;

  return (
    <section
      className="a4-page"
      style={{
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: '22px 38px 24px 38px',
        backgroundColor: '#FFFFFF',
        color: '#0F172A',
        fontFamily: fontStack,
      }}
    >
      <div>
        {/* Centered Header */}
        <div style={{ textAlign: 'center', paddingBottom: '8px' }}>
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '5px' }}>
            <CompanyLogo company={company} accentColor={accent} size={40} maxWidth={130} rounded={20} />
          </div>
          <h1 style={{ margin: 0, fontSize: '16.5px', fontWeight: 700, color: '#0F172A', lineHeight: 1.25 }}>
            {companyDisplayName}
          </h1>
          {company.nameEn && (
            <div style={{ fontSize: '9.5px', fontWeight: 600, letterSpacing: '0.06em', color: '#475569', marginTop: '1px' }}>
              {company.nameEn}
            </div>
          )}
          {company.address && (
            <div style={{ fontSize: '10.5px', color: '#334155', marginTop: '2px', lineHeight: 1.35 }}>
              {company.address}
            </div>
          )}
          <div style={{ fontSize: '10px', color: '#475569', marginTop: '1px' }}>
            {[
              phonesText ? `โทร. ${phonesText}` : '',
              company.taxId ? `เลขประจำตัวผู้เสียภาษี ${company.taxId}${company.branch ? ` (${company.branch})` : ''}` : '',
              company.email ? `อีเมล ${company.email}` : '',
            ]
              .filter(Boolean)
              .join('  |  ')}
          </div>
        </div>

        <div style={{ borderTop: '2.5px solid #1E293B', borderBottom: '1px solid #94A3B8', height: '3px', marginBottom: '8px' }} />

        {/* Title Bar */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            backgroundColor: '#F8FAFC',
            border: '1px solid #CBD5E1',
            padding: '6px 12px',
            marginBottom: '8px',
          }}
        >
          <div style={{ fontSize: '10.5px', color: '#334155', minWidth: '160px' }}>
            <span style={{ color: '#64748B' }}>เลขที่เอกสาร: </span>
            <strong style={{ color: '#0F172A', fontVariantNumeric: 'tabular-nums' }}>{docNo || '-'}</strong>
          </div>
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: '16px', fontWeight: 700, color: '#0F172A', lineHeight: 1.1 }}>
              {isQuotation ? 'ใบเสนอราคา' : 'ใบส่งสินค้า'}
            </div>
            <div style={{ fontSize: '8.5px', fontWeight: 600, letterSpacing: '0.16em', color: '#64748B' }}>
              {isQuotation ? 'QUOTATION' : 'DELIVERY NOTE'}
            </div>
          </div>
          <div style={{ fontSize: '10.5px', color: '#334155', textAlign: 'right', minWidth: '160px' }}>
            <span style={{ color: '#64748B' }}>วันที่: </span>
            <strong style={{ color: '#0F172A' }}>{formatThaiDate(docDate)}</strong>
            {totalPages > 1 ? ` · หน้า ${pageNumber}/${totalPages}` : ''}
          </div>
        </div>

        {/* Recipient */}
        <div style={{ border: '1px solid #94A3B8', fontSize: '11.5px', lineHeight: 1.4, display: 'flex', alignItems: 'baseline', gap: '8px', padding: '6px 10px', backgroundColor: '#FFFFFF' }}>
          <span style={{ fontWeight: 700, color: '#1E293B', flexShrink: 0 }}>เรียน</span>
          <span style={{ fontWeight: 600, color: '#0F172A' }}>{doc.customerName || '-'}</span>
        </div>

        {/* Table */}
        <div style={{ marginTop: '8px' }}>
          <ItemsTable
            doc={doc}
            pageItems={pageItems}
            startIndex={startIndex}
            theme={{
              tableBorder: '1px solid #64748B',
              headerBg: '#E2E8F0',
              headerColor: '#0F172A',
              headerBorderBottom: '1.5px solid #475569',
              headerCellBorderRight: '1px solid #94A3B8',
              bodyCellBorderRight: '1px solid #CBD5E1',
              rowBorderBottom: '1px solid #CBD5E1',
              fillerRowBorderBottom: '1px solid #E2E8F0',
              minVisibleRows: MAX_LINE_ITEMS,
            }}
          />
        </div>
      </div>

      {/* Footer */}
      <div style={{ marginTop: '8px' }}>
        {isLastPage ? (
          <>
            <div style={{ display: 'flex', border: '1px solid #64748B' }}>
              <div style={{ flex: 1.4, padding: '7px 10px', borderRight: '1px solid #94A3B8', fontSize: '10.5px', lineHeight: 1.45, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                <div>
                  <div style={{ color: '#475569', fontWeight: 700, marginBottom: '1px' }}>หมายเหตุ:</div>
                  <div style={{ color: '#1E293B', whiteSpace: 'pre-line' }}>{doc.notes || '-'}</div>
                  {company.bankInfo.trim() && (
                    <div style={{ marginTop: '4px', color: '#334155' }}>
                      <strong>บัญชีโอนเงิน:</strong> {company.bankInfo}
                    </div>
                  )}
                </div>
                <div style={{ marginTop: '6px', paddingTop: '5px', borderTop: '1px solid #E2E8F0', fontWeight: 700, color: '#0F172A' }}>
                  ตัวอักษร: ({totals.bahtText})
                </div>
              </div>

              <div style={{ flex: 0.95, fontSize: '11.5px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 10px', borderBottom: '1px solid #E2E8F0' }}>
                  <span>ราคาสินค้า</span>
                  <span style={{ fontVariantNumeric: 'tabular-nums', fontWeight: 600 }}>{formatCurrency(totals.subtotalBeforeVat)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 10px', borderBottom: '1px solid #94A3B8' }}>
                  <span>ภาษีมูลค่าเพิ่ม 7%</span>
                  <span style={{ fontVariantNumeric: 'tabular-nums', fontWeight: 600 }}>{formatCurrency(totals.vatAmount)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 10px', backgroundColor: '#1E293B', color: '#FFFFFF', fontWeight: 700, fontSize: '13px' }}>
                  <span>ราคารวมภาษี</span>
                  <span style={{ fontVariantNumeric: 'tabular-nums' }}>{formatCurrency(totals.grandTotal)}</span>
                </div>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '32px', marginTop: '14px', padding: '0 16px' }}>
              <OpenSignature
                title={`ในนาม ${companyDisplayName}`}
                roleLabel={isQuotation ? 'ผู้เสนอราคา / ผู้มีอำนาจลงนาม' : 'ผู้ส่งสินค้า'}
                personName={isQuotation ? doc.quoterName || doc.approverName : doc.delivererName}
              />
              <OpenSignature
                title="ในนามลูกค้า / ผู้สั่งซื้อ"
                roleLabel={isQuotation ? 'ผู้อนุมัติสั่งซื้อ' : 'ผู้รับสินค้า'}
                personName={isQuotation ? '' : doc.receiverName}
              />
            </div>
          </>
        ) : (
          <div style={{ textAlign: 'right', fontSize: '11px', color: '#475569' }}>
            มีรายการต่อในหน้าถัดไป (หน้า {pageNumber + 1} / {totalPages})
          </div>
        )}
      </div>
    </section>
  );
};

/* ============================================================================
 * TEMPLATE 3: emerald-band (Market 2 Default — Kanit)
 * ============================================================================ */
const EmeraldBandSheet: React.FC<SheetProps> = ({
  kind,
  doc,
  company,
  pageItems,
  startIndex,
  pageNumber,
  totalPages,
  isLastPage,
}) => {
  const isQuotation = kind === 'quotation';
  const accent = '#065F46';
  const softBg = '#ECFDF5';
  const docNo = isQuotation ? doc.quotationNo : doc.deliveryNo;
  const docDate = isQuotation ? doc.quotationDate : doc.deliveryDate;
  const totals = calculateDocumentTotals(doc.items, doc.priceMode);
  const phonesText = formatCompanyPhones(company.phones);
  const companyDisplayName = company.nameTh.trim() || company.slotLabel;
  const fontStack = `"${company.fontFamily}", "Kanit", sans-serif`;

  return (
    <section
      className="a4-page"
      style={{
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        backgroundColor: '#FFFFFF',
        color: '#0F172A',
        fontFamily: fontStack,
      }}
    >
      <div>
        {/* Soft emerald header band */}
        <div
          style={{
            backgroundColor: softBg,
            borderBottom: `2px solid ${accent}`,
            padding: '18px 36px 14px 36px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '16px',
          }}
        >
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <CompanyLogo company={company} accentColor={accent} size={42} maxWidth={96} rounded={10} />
              <div>
                <h1 style={{ margin: 0, fontSize: '17px', fontWeight: 700, color: '#064E3B', lineHeight: 1.2 }}>
                  {companyDisplayName}
                </h1>
                {company.nameEn && (
                  <div style={{ fontSize: '10px', fontWeight: 500, color: '#047857', letterSpacing: '0.03em' }}>
                    {company.nameEn}
                  </div>
                )}
              </div>
            </div>
            {company.address && (
              <div style={{ fontSize: '10.5px', color: '#334155', marginTop: '5px', lineHeight: 1.4 }}>
                {company.address}
              </div>
            )}
            <div style={{ fontSize: '10.5px', color: '#334155', marginTop: '1px', display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
              {phonesText && <span>โทร. {phonesText}</span>}
              {company.taxId && (
                <span>
                  เลขผู้เสียภาษี <strong>{company.taxId}</strong>
                  {company.branch ? ` (${company.branch})` : ''}
                </span>
              )}
              {company.email && <span>{company.email}</span>}
            </div>
          </div>

          <div style={{ textAlign: 'right', flexShrink: 0 }}>
            <div
              style={{
                display: 'inline-block',
                backgroundColor: accent,
                color: '#FFFFFF',
                padding: '5px 14px',
                borderRadius: '6px',
                fontSize: '18px',
                fontWeight: 700,
                lineHeight: 1.15,
              }}
            >
              {isQuotation ? 'ใบเสนอราคา' : 'ใบส่งสินค้า'}
            </div>
            <div style={{ fontSize: '9.5px', fontWeight: 600, letterSpacing: '0.14em', color: accent, marginTop: '4px' }}>
              {isQuotation ? 'QUOTATION' : 'DELIVERY NOTE'}
            </div>
          </div>
        </div>

        {/* Body Content */}
        <div style={{ padding: '12px 36px 0 36px' }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '16px',
              paddingBottom: '8px',
              borderBottom: '1px solid #D1FAE5',
            }}
          >
            <div style={{ flex: 1, fontSize: '12px', lineHeight: 1.4 }}>
              <span style={{ fontWeight: 600, color: accent, marginRight: '8px' }}>เรียน</span>
              <strong style={{ color: '#0F172A' }}>{doc.customerName || '-'}</strong>
            </div>
            <div style={{ textAlign: 'right', fontSize: '11px', flexShrink: 0, lineHeight: 1.45 }}>
              <div>
                <span style={{ color: '#64748B' }}>เลขที่: </span>
                <strong style={{ color: '#0F172A', fontVariantNumeric: 'tabular-nums' }}>{docNo || '-'}</strong>
              </div>
              <div>
                <span style={{ color: '#64748B' }}>วันที่: </span>
                <strong style={{ color: '#0F172A' }}>{formatThaiDate(docDate)}</strong>
                {totalPages > 1 ? ` (${pageNumber}/${totalPages})` : ''}
              </div>
            </div>
          </div>

          <div style={{ marginTop: '10px' }}>
            <ItemsTable
              doc={doc}
              pageItems={pageItems}
              startIndex={startIndex}
              theme={{
                headerBg: '#FFFFFF',
                headerColor: accent,
                headerBorderTop: `2px solid ${accent}`,
                headerBorderBottom: `1.5px solid ${accent}`,
                rowBorderBottom: '1px solid #E2E8F0',
                fillerRowBorderBottom: '1px solid #F1F5F9',
                minVisibleRows: MAX_LINE_ITEMS,
              }}
            />
          </div>
        </div>
      </div>

      {/* Footer */}
      <div style={{ padding: '0 36px 22px 36px', marginTop: '10px' }}>
        {isLastPage ? (
          <>
            <div style={{ display: 'flex', gap: '14px', alignItems: 'flex-start' }}>
              <div style={{ flex: 1.4, fontSize: '10.5px', lineHeight: 1.45, color: '#334155' }}>
                <div style={{ fontWeight: 700, color: accent, marginBottom: '1px' }}>หมายเหตุ:</div>
                <div style={{ whiteSpace: 'pre-line' }}>{doc.notes || '-'}</div>
                {company.bankInfo.trim() && (
                  <div style={{ marginTop: '4px', color: '#1E293B' }}>
                    <strong>ข้อมูลการชำระเงิน:</strong> {company.bankInfo}
                  </div>
                )}
                <div style={{ marginTop: '6px', padding: '5px 9px', backgroundColor: softBg, borderRadius: '6px', fontSize: '11px', fontWeight: 600, color: accent }}>
                  ({totals.bahtText})
                </div>
              </div>

              <div style={{ flex: 0.95, backgroundColor: '#F8FAFC', borderRadius: '8px', border: '1px solid #D1FAE5', overflow: 'hidden', fontSize: '11.5px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 12px', borderBottom: '1px solid #E2E8F0' }}>
                  <span style={{ color: '#475569' }}>ราคาสินค้า</span>
                  <span style={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{formatCurrency(totals.subtotalBeforeVat)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 12px', borderBottom: '1px solid #A7F3D0' }}>
                  <span style={{ color: '#475569' }}>ภาษีมูลค่าเพิ่ม 7%</span>
                  <span style={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{formatCurrency(totals.vatAmount)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 12px', backgroundColor: softBg, color: accent, fontWeight: 700, fontSize: '13.5px' }}>
                  <span>ราคารวมภาษี</span>
                  <span style={{ fontVariantNumeric: 'tabular-nums' }}>{formatCurrency(totals.grandTotal)}</span>
                </div>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '32px', marginTop: '14px', paddingTop: '10px', borderTop: '1px solid #E2E8F0' }}>
              <OpenSignature
                title={`ในนาม ${companyDisplayName}`}
                roleLabel={isQuotation ? 'ผู้เสนอราคา / ผู้อนุมัติ' : 'ผู้ส่งสินค้า'}
                personName={isQuotation ? doc.quoterName || doc.approverName : doc.delivererName}
              />
              <OpenSignature
                title="ยืนยันการสั่งซื้อ (ลูกค้า)"
                roleLabel={isQuotation ? 'ผู้อนุมัติสั่งซื้อ' : 'ผู้รับสินค้า'}
                personName={isQuotation ? '' : doc.receiverName}
              />
            </div>
          </>
        ) : (
          <div style={{ textAlign: 'right', fontSize: '11px', color: '#475569' }}>
            มีรายการต่อในหน้าถัดไป (หน้า {pageNumber + 1} / {totalPages})
          </div>
        )}
      </div>
    </section>
  );
};

/* ============================================================================
 * TEMPLATE 4: editorial-burgundy (Market 3 Default — Noto Serif Thai)
 * ============================================================================ */
const EditorialBurgundySheet: React.FC<SheetProps> = ({
  kind,
  doc,
  company,
  pageItems,
  startIndex,
  pageNumber,
  totalPages,
  isLastPage,
}) => {
  const isQuotation = kind === 'quotation';
  const accent = '#881337';
  const tintBg = '#FFF1F2';
  const docNo = isQuotation ? doc.quotationNo : doc.deliveryNo;
  const docDate = isQuotation ? doc.quotationDate : doc.deliveryDate;
  const totals = calculateDocumentTotals(doc.items, doc.priceMode);
  const phonesText = formatCompanyPhones(company.phones);
  const companyDisplayName = company.nameTh.trim() || company.slotLabel;
  const fontStack = `"${company.fontFamily}", "Noto Serif Thai", serif`;

  return (
    <section
      className="a4-page"
      style={{
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: '24px 38px 24px 38px',
        backgroundColor: '#FFFFFF',
        color: '#1C1917',
        fontFamily: fontStack,
      }}
    >
      <div>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            gap: '16px',
            paddingBottom: '12px',
            borderBottom: `2px solid ${accent}`,
          }}
        >
          <div style={{ width: '215px', flexShrink: 0 }}>
            <div style={{ fontSize: '21px', fontWeight: 700, color: accent, lineHeight: 1.15 }}>
              {isQuotation ? 'ใบเสนอราคา' : 'ใบส่งสินค้า'}
            </div>
            <div style={{ fontSize: '9.5px', fontWeight: 700, letterSpacing: '0.18em', color: '#78716C', marginTop: '1px' }}>
              {isQuotation ? 'QUOTATION' : 'DELIVERY NOTE'}
            </div>
            <div style={{ marginTop: '7px', fontSize: '11px', lineHeight: 1.5, color: '#292524' }}>
              <div>
                <span style={{ color: '#78716C' }}>เลขที่: </span>
                <strong style={{ fontVariantNumeric: 'tabular-nums' }}>{docNo || '-'}</strong>
              </div>
              <div>
                <span style={{ color: '#78716C' }}>วันที่: </span>
                <strong>{formatThaiDate(docDate)}</strong>
              </div>
              {totalPages > 1 && (
                <div>
                  <span style={{ color: '#78716C' }}>หน้า: </span>
                  <span>{pageNumber} / {totalPages}</span>
                </div>
              )}
            </div>
          </div>

          <div style={{ flex: 1, textAlign: 'right', display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
            <div style={{ marginBottom: '4px' }}>
              <CompanyLogo company={company} accentColor={accent} size={38} maxWidth={110} rounded={4} />
            </div>
            <h1 style={{ margin: 0, fontSize: '16px', fontWeight: 700, color: '#1C1917', lineHeight: 1.25 }}>
              {companyDisplayName}
            </h1>
            {company.nameEn && (
              <div style={{ fontSize: '9.5px', fontWeight: 600, color: '#57534E', letterSpacing: '0.05em', marginTop: '1px' }}>
                {company.nameEn}
              </div>
            )}
            {company.address && (
              <div style={{ fontSize: '10.5px', color: '#44403C', marginTop: '2px', lineHeight: 1.4, maxWidth: '420px' }}>
                {company.address}
              </div>
            )}
            <div style={{ fontSize: '10px', color: '#57534E', marginTop: '2px' }}>
              {[
                phonesText ? `โทร. ${phonesText}` : '',
                company.taxId ? `เลขผู้เสียภาษี ${company.taxId}${company.branch ? ` ${company.branch}` : ''}` : '',
                company.email || '',
              ]
                .filter(Boolean)
                .join('  ·  ')}
            </div>
          </div>
        </div>

        {/* Recipient */}
        <div style={{ marginTop: '10px', fontSize: '12px', lineHeight: 1.45, paddingBottom: '7px', borderBottom: '1px solid #E7E5E4' }}>
          <span style={{ fontWeight: 700, color: accent, marginRight: '8px' }}>เรียน</span>
          <strong style={{ color: '#1C1917' }}>{doc.customerName || '-'}</strong>
        </div>

        <div style={{ marginTop: '10px' }}>
          <ItemsTable
            doc={doc}
            pageItems={pageItems}
            startIndex={startIndex}
            theme={{
              headerBg: tintBg,
              headerColor: accent,
              headerBorderTop: `1.5px solid ${accent}`,
              headerBorderBottom: `1.5px solid ${accent}`,
              rowBorderBottom: '1px solid #E7E5E4',
              fillerRowBorderBottom: '1px solid #F5F5F4',
              minVisibleRows: MAX_LINE_ITEMS,
            }}
          />
        </div>
      </div>

      {/* Footer */}
      <div style={{ marginTop: '10px' }}>
        {isLastPage ? (
          <>
            <div style={{ backgroundColor: tintBg, borderTop: `1px solid ${accent}`, borderBottom: `1px solid ${accent}`, padding: '5px 10px', fontSize: '11px', textAlign: 'center', color: accent, fontWeight: 700 }}>
              จำนวนเงินตัวอักษร: ({totals.bahtText})
            </div>

            <div style={{ display: 'flex', gap: '16px', marginTop: '8px', alignItems: 'flex-start' }}>
              <div style={{ flex: 1.35, fontSize: '10.5px', lineHeight: 1.45, color: '#44403C' }}>
                <div style={{ fontWeight: 700, color: '#1C1917' }}>หมายเหตุ:</div>
                <div style={{ whiteSpace: 'pre-line', marginTop: '1px' }}>{doc.notes || '-'}</div>
                {company.bankInfo.trim() && (
                  <div style={{ marginTop: '4px' }}>
                    <strong>การโอนเงิน:</strong> {company.bankInfo}
                  </div>
                )}
              </div>

              <div style={{ flex: 0.95, fontSize: '11.5px', border: '1px solid #D6D3D1', borderRadius: '4px', overflow: 'hidden' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 10px', borderBottom: '1px solid #E7E5E4' }}>
                  <span>ราคาสินค้า</span>
                  <span style={{ fontVariantNumeric: 'tabular-nums', fontWeight: 600 }}>{formatCurrency(totals.subtotalBeforeVat)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 10px', borderBottom: `1px solid ${accent}` }}>
                  <span>ภาษีมูลค่าเพิ่ม 7%</span>
                  <span style={{ fontVariantNumeric: 'tabular-nums', fontWeight: 600 }}>{formatCurrency(totals.vatAmount)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 10px', backgroundColor: tintBg, color: accent, fontWeight: 700, fontSize: '13.5px' }}>
                  <span>ราคารวมภาษี</span>
                  <span style={{ fontVariantNumeric: 'tabular-nums' }}>{formatCurrency(totals.grandTotal)}</span>
                </div>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '14px', marginTop: '14px' }}>
              <OpenSignature title="ผู้เสนอราคา" roleLabel={companyDisplayName} personName={doc.quoterName} />
              <OpenSignature title="ผู้อนุมัติ" roleLabel={companyDisplayName} personName={doc.approverName} />
              <OpenSignature title="ผู้อนุมัติสั่งซื้อ" roleLabel="ในนามลูกค้า" personName="" />
            </div>
          </>
        ) : (
          <div style={{ textAlign: 'right', fontSize: '11px', color: '#57534E' }}>
            มีรายการต่อในหน้าถัดไป (หน้า {pageNumber + 1} / {totalPages})
          </div>
        )}
      </div>
    </section>
  );
};

/* ============================================================================
 * TEMPLATE 5: modern-royal (Market 4 Default — K2D)
 * ============================================================================ */
const ModernRoyalSheet: React.FC<SheetProps> = ({
  kind,
  doc,
  company,
  pageItems,
  startIndex,
  pageNumber,
  totalPages,
  isLastPage,
}) => {
  const isQuotation = kind === 'quotation';
  const accent = '#1D4ED8';
  const softBg = '#EFF6FF';
  const docNo = isQuotation ? doc.quotationNo : doc.deliveryNo;
  const docDate = isQuotation ? doc.quotationDate : doc.deliveryDate;
  const totals = calculateDocumentTotals(doc.items, doc.priceMode);
  const phonesText = formatCompanyPhones(company.phones);
  const companyDisplayName = company.nameTh.trim() || company.slotLabel;
  const fontStack = `"${company.fontFamily}", "K2D", sans-serif`;

  return (
    <section
      className="a4-page"
      style={{
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: '24px 36px 24px 36px',
        backgroundColor: '#FFFFFF',
        color: '#0F172A',
        fontFamily: fontStack,
      }}
    >
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '14px', paddingBottom: '10px', borderBottom: '1px solid #CBD5E1' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flex: 1 }}>
            <CompanyLogo company={company} accentColor={accent} size={44} maxWidth={100} rounded={8} />
            <div style={{ minWidth: 0 }}>
              <h1 style={{ margin: 0, fontSize: '17.5px', fontWeight: 700, color: '#0F172A', lineHeight: 1.2 }}>
                {companyDisplayName}
              </h1>
              {company.nameEn && (
                <div style={{ fontSize: '10px', fontWeight: 600, color: accent, letterSpacing: '0.03em' }}>
                  {company.nameEn}
                </div>
              )}
              {company.address && (
                <div style={{ fontSize: '10.5px', color: '#475569', marginTop: '2px', lineHeight: 1.35 }}>
                  {company.address}
                </div>
              )}
              <div style={{ fontSize: '10px', color: '#475569', marginTop: '1px' }}>
                {[
                  phonesText ? `โทร. ${phonesText}` : '',
                  company.taxId ? `เลขประจำตัวผู้เสียภาษี ${company.taxId}${company.branch ? ` (${company.branch})` : ''}` : '',
                  company.email || '',
                ]
                  .filter(Boolean)
                  .join('  /  ')}
              </div>
            </div>
          </div>

          <div
            style={{
              border: `2px solid ${accent}`,
              borderRadius: '8px',
              padding: '6px 14px',
              textAlign: 'center',
              flexShrink: 0,
              minWidth: '158px',
            }}
          >
            <div style={{ fontSize: '18px', fontWeight: 700, color: accent, lineHeight: 1.1 }}>
              {isQuotation ? 'ใบเสนอราคา' : 'ใบส่งสินค้า'}
            </div>
            <div style={{ fontSize: '9px', fontWeight: 700, letterSpacing: '0.16em', color: '#64748B', marginTop: '2px' }}>
              {isQuotation ? 'QUOTATION' : 'DELIVERY NOTE'}
            </div>
          </div>
        </div>

        {/* Recipient & Doc No/Date */}
        <div style={{ marginTop: '9px', border: '1px solid #CBD5E1', borderRadius: '6px', overflow: 'hidden', fontSize: '11.5px' }}>
          <div style={{ padding: '6px 12px', backgroundColor: '#F8FAFC', borderBottom: '1px solid #CBD5E1', display: 'flex', alignItems: 'baseline', gap: '8px' }}>
            <span style={{ fontWeight: 700, color: accent, flexShrink: 0 }}>เรียน</span>
            <strong style={{ color: '#0F172A' }}>{doc.customerName || '-'}</strong>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '5px 12px', backgroundColor: '#FFFFFF', fontSize: '11px' }}>
            <div>
              <span style={{ color: '#64748B' }}>เลขที่เอกสาร: </span>
              <strong style={{ color: accent, fontVariantNumeric: 'tabular-nums' }}>{docNo || '-'}</strong>
            </div>
            <div>
              <span style={{ color: '#64748B' }}>วันที่เอกสาร: </span>
              <strong style={{ color: '#0F172A' }}>{formatThaiDate(docDate)}</strong>
              {totalPages > 1 ? ` · หน้า ${pageNumber}/${totalPages}` : ''}
            </div>
          </div>
        </div>

        <div style={{ marginTop: '9px' }}>
          <ItemsTable
            doc={doc}
            pageItems={pageItems}
            startIndex={startIndex}
            theme={{
              tableBorder: '1px solid #CBD5E1',
              headerBg: softBg,
              headerColor: '#1E3A8A',
              headerBorderBottom: `2px solid ${accent}`,
              rowBorderBottom: '1px solid #E2E8F0',
              zebraBg: '#F8FAFC',
              fillerRowBorderBottom: '1px solid #F1F5F9',
              minVisibleRows: MAX_LINE_ITEMS,
            }}
          />
        </div>
      </div>

      {/* Footer */}
      <div style={{ marginTop: '9px' }}>
        {isLastPage ? (
          <>
            <div style={{ display: 'flex', gap: '12px', alignItems: 'stretch' }}>
              <div style={{ flex: 1.4, border: '1px solid #CBD5E1', borderRadius: '6px', padding: '7px 10px', fontSize: '10.5px', lineHeight: 1.45, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                <div>
                  <div style={{ fontWeight: 700, color: accent, marginBottom: '1px' }}>หมายเหตุ:</div>
                  <div style={{ color: '#334155', whiteSpace: 'pre-line' }}>{doc.notes || '-'}</div>
                  {company.bankInfo.trim() && (
                    <div style={{ marginTop: '4px', color: '#1E293B' }}>
                      <strong>ชำระเงินผ่านบัญชี:</strong> {company.bankInfo}
                    </div>
                  )}
                </div>
                <div style={{ marginTop: '6px', paddingTop: '5px', borderTop: '1px solid #E2E8F0', color: '#1E3A8A', fontWeight: 700 }}>
                  ตัวอักษร: ({totals.bahtText})
                </div>
              </div>

              <div style={{ flex: 0.95, borderRadius: '6px', border: '1px solid #CBD5E1', overflow: 'hidden', fontSize: '11.5px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 10px', borderBottom: '1px solid #E2E8F0' }}>
                  <span style={{ color: '#475569' }}>ราคาสินค้า</span>
                  <span style={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{formatCurrency(totals.subtotalBeforeVat)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 10px', borderBottom: '1px solid #CBD5E1' }}>
                  <span style={{ color: '#475569' }}>ภาษีมูลค่าเพิ่ม 7%</span>
                  <span style={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{formatCurrency(totals.vatAmount)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 10px', backgroundColor: accent, color: '#FFFFFF', fontWeight: 700, fontSize: '13.5px' }}>
                  <span>ราคารวมภาษี</span>
                  <span style={{ fontVariantNumeric: 'tabular-nums' }}>{formatCurrency(totals.grandTotal)}</span>
                </div>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginTop: '10px' }}>
              <BoxedSignature
                title="ผู้เสนอราคา / ผู้อนุมัติ"
                subtitle={`ในนาม ${companyDisplayName}`}
                personName={doc.quoterName || doc.approverName}
              />
              <BoxedSignature
                title="ผู้อนุมัติสั่งซื้อ"
                subtitle="ในนามลูกค้า / ประทับตราบริษัท (ถ้ามี)"
                personName=""
              />
            </div>
          </>
        ) : (
          <div style={{ textAlign: 'right', fontSize: '11px', color: '#475569' }}>
            มีรายการต่อในหน้าถัดไป (หน้า {pageNumber + 1} / {totalPages})
          </div>
        )}
      </div>
    </section>
  );
};

/* ============================================================================
 * Shared Signature Subcomponents (Compact so 23 full rows fit cleanly on 1 A4)
 * ============================================================================ */
const BoxedSignature: React.FC<{ title: string; subtitle: string; personName: string }> = ({
  title,
  subtitle,
  personName,
}) => (
  <div
    style={{
      border: '1px solid #CBD5E1',
      borderRadius: '4px',
      padding: '7px 8px 6px 8px',
      textAlign: 'center',
      fontSize: '11px',
      backgroundColor: '#FFFFFF',
    }}
  >
    <div style={{ fontWeight: 700, color: '#0F172A' }}>{title}</div>
    <div style={{ fontSize: '9.5px', color: '#64748B', marginTop: '1px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
      {subtitle}
    </div>
    <div style={{ marginTop: '24px', borderBottom: '1px dotted #64748B', width: '85%', marginLeft: 'auto', marginRight: 'auto' }} />
    <div style={{ marginTop: '4px', color: '#1E293B', fontSize: '10.5px' }}>
      ({personName?.trim() ? personName : '.........................................'})
    </div>
    <div style={{ marginTop: '2px', color: '#64748B', fontSize: '10px' }}>
      วันที่ ......... / ......... / .............
    </div>
  </div>
);

const OpenSignature: React.FC<{ title: string; roleLabel: string; personName: string }> = ({
  title,
  roleLabel,
  personName,
}) => (
  <div style={{ textAlign: 'center', fontSize: '11px' }}>
    <div style={{ fontWeight: 700, color: '#0F172A' }}>{title}</div>
    <div style={{ fontSize: '9.5px', color: '#64748B', marginTop: '1px' }}>{roleLabel}</div>
    <div style={{ marginTop: '24px', borderBottom: '1px solid #64748B', width: '84%', marginLeft: 'auto', marginRight: 'auto' }} />
    <div style={{ marginTop: '4px', color: '#1E293B', fontSize: '10.5px' }}>
      ({personName?.trim() ? personName : '.........................................'})
    </div>
    <div style={{ marginTop: '2px', color: '#64748B', fontSize: '9.5px' }}>
      วันที่ ......... / ......... / .............
    </div>
  </div>
);

function renderSheetByTemplate(props: SheetProps) {
  switch (props.company.templateId) {
    case 'centered-formal':
      return <CenteredFormalSheet {...props} />;
    case 'emerald-band':
      return <EmeraldBandSheet {...props} />;
    case 'editorial-burgundy':
      return <EditorialBurgundySheet {...props} />;
    case 'modern-royal':
      return <ModernRoyalSheet {...props} />;
    case 'classic-navy':
    default:
      return <ClassicNavySheet {...props} />;
  }
}

interface A4DocumentBundleProps {
  entries: BundleEntry[];
}

export const A4DocumentBundle: React.FC<A4DocumentBundleProps> = ({ entries }) => {
  return (
    <>
      {entries.map((entry) => {
        const itemPages = chunkItems(entry.doc.items, ITEMS_PER_PAGE);
        return itemPages.map((pageItems, idx) => (
          <div key={`${entry.key}_p${idx}`} className="a4-page-slot">
            {renderSheetByTemplate({
              kind: entry.kind,
              doc: entry.doc,
              company: entry.company,
              pageItems,
              startIndex: idx * ITEMS_PER_PAGE,
              pageNumber: idx + 1,
              totalPages: itemPages.length,
              isLastPage: idx === itemPages.length - 1,
            })}
          </div>
        ));
      })}
    </>
  );
};
