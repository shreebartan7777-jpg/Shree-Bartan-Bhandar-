import html2canvas from 'html2canvas';
import {jsPDF} from 'jspdf';
import type {
  Customer,
  LedgerSummary,
  LedgerWindowMeta,
  ShopProfile,
  Transaction,
} from '../types/database';
import {
  formatHindiDate,
  formatINR,
  getStatusLabelHindi,
  getTransactionTypeHindi,
  groupLedgerTransactions,
} from './utils';

function escapeHtml(text: string | null | undefined): string {
  if (!text) return '';
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export async function downloadLedgerStatementPdf(params: {
  shopProfile: ShopProfile | null;
  customer: Customer;
  folderName: string | null;
  summary: LedgerSummary;
  transactions: Transaction[];
  ledgerMeta?: LedgerWindowMeta | null;
  filterLabel: string;
  lang?: 'hi' | 'en';
}): Promise<void> {
  const {
    shopProfile,
    customer,
    folderName,
    summary,
    transactions,
    ledgerMeta = null,
    filterLabel,
    lang = 'hi',
  } = params;
  const isEn = lang === 'en';
  const brandHex = '#6B1426';

  const shopName =
    shopProfile?.shop_name ||
    (isEn ? 'Shree Bartan Bhandar' : 'श्री बर्तन भंडार');
  const shopAddress =
    shopProfile?.address ||
    (isEn
      ? 'Bada Patthar, Ranjhi, Near JDA Market, Jabalpur (M.P.)'
      : 'बड़ा पत्थर, रांझी, जबलपुर (म.प्र.)');
  const shopPhone = shopProfile?.phone || '+91 78799 97777';
  const generatedOn = new Intl.DateTimeFormat(isEn ? 'en-IN' : 'hi-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date());

  const container = document.createElement('div');
  container.style.position = 'fixed';
  container.style.left = '-9999px';
  container.style.top = '0';
  container.style.width = '794px';
  container.style.backgroundColor = '#ffffff';
  container.style.color = '#0f172a';
  container.style.fontFamily =
    '"Noto Sans Devanagari", "Plus Jakarta Sans", sans-serif';
  container.style.padding = '36px';
  container.style.boxSizing = 'border-box';

  const groupedBills = groupLedgerTransactions(transactions);

  const rowsHtml = groupedBills
    .map((bill, idx) => {
      const isCredit =
        bill.type === 'PAYMENT_DEPOSIT' || bill.type === 'GOODS_RETURNED';
      const amountColor = isCredit ? '#047857' : '#0f172a';
      const rowBg = idx % 2 === 0 ? '#ffffff' : '#f8fafc';

      if (!bill.isMultiItem) {
        const tx = bill.items[0];
        const qtyText =
          tx.quantity != null
            ? `${tx.quantity} ${tx.unit_type || ''}`.trim()
            : '—';
        return `
          <tr style="background:${rowBg};border-bottom:1px solid #e2e8f0;">
            <td style="padding:10px 8px;font-size:12px;color:#334155;white-space:nowrap;">${escapeHtml(
              formatHindiDate(tx.date, lang)
            )}</td>
            <td style="padding:10px 8px;font-size:12px;color:#0f172a;font-weight:600;">${escapeHtml(
              getTransactionTypeHindi(tx.type, lang)
            )}</td>
            <td style="padding:10px 8px;font-size:12px;color:#334155;">
              ${escapeHtml(tx.item_description || '—')}
              ${
                tx.notes
                  ? `<div style="font-size:10px;color:#64748b;margin-top:2px;">${escapeHtml(
                      tx.notes
                    )}</div>`
                  : ''
              }
            </td>
            <td style="padding:10px 8px;font-size:12px;color:#475569;text-align:center;">${escapeHtml(
              qtyText
            )}</td>
            <td style="padding:10px 8px;font-size:13px;font-weight:700;text-align:right;color:${amountColor};white-space:nowrap;">
              ${isCredit ? '-' : '+'}${escapeHtml(formatINR(tx.total_amount))}
            </td>
          </tr>
        `;
      }

      const itemLinesHtml = bill.items
        .map((item, itemIdx) => {
          const qtyBit =
            item.quantity != null
              ? `${item.quantity} ${item.unit_type || ''}`.trim()
              : '';
          const rateBit =
            item.unit_price != null && item.unit_price > 0
              ? `${isEn ? 'Rate' : 'दर'}: ${formatINR(item.unit_price)}`
              : '';
          const metaParts = [qtyBit, rateBit, item.notes || '']
            .filter(Boolean)
            .join(' · ');
          return `
            <div style="display:flex;justify-content:space-between;gap:10px;padding:3px 0;border-top:${
              itemIdx === 0 ? 'none' : '1px dashed #e2e8f0'
            };font-size:11px;color:#334155;">
              <span>
                <strong style="color:#64748b;">${itemIdx + 1}.</strong>
                ${escapeHtml(item.item_description || '—')}
                ${
                  metaParts
                    ? `<span style="color:#64748b;font-size:10px;"> (${escapeHtml(
                        metaParts
                      )})</span>`
                    : ''
                }
              </span>
              <span style="font-weight:600;color:#0f172a;white-space:nowrap;">${escapeHtml(
                formatINR(item.total_amount)
              )}</span>
            </div>
          `;
        })
        .join('');

      return `
        <tr style="background:${rowBg};border-bottom:1px solid #cbd5e1;">
          <td style="padding:10px 8px;font-size:12px;color:#334155;white-space:nowrap;vertical-align:top;">${escapeHtml(
            formatHindiDate(bill.date, lang)
          )}</td>
          <td style="padding:10px 8px;font-size:12px;color:#0f172a;font-weight:700;vertical-align:top;">
            ${escapeHtml(getTransactionTypeHindi(bill.type, lang))}
            <div style="font-size:10px;color:#9f1239;font-weight:700;margin-top:2px;">${escapeHtml(
              isEn
                ? `${bill.items.length} items bill`
                : `${bill.items.length} आइटम बिल`
            )}</div>
          </td>
          <td style="padding:10px 8px;font-size:12px;color:#334155;vertical-align:top;">
            ${itemLinesHtml}
          </td>
          <td style="padding:10px 8px;font-size:12px;color:#475569;text-align:center;vertical-align:top;">${escapeHtml(
            isEn ? `${bill.items.length} items` : `${bill.items.length} आइटम`
          )}</td>
          <td style="padding:10px 8px;font-size:13px;font-weight:700;text-align:right;color:${amountColor};white-space:nowrap;vertical-align:top;">
            ${isCredit ? '-' : '+'}${escapeHtml(formatINR(bill.totalAmount))}
          </td>
        </tr>
      `;
    })
    .join('');

  const showOpeningRow =
    Boolean(ledgerMeta) &&
    (ledgerMeta!.olderTransactionsCount > 0 || ledgerMeta!.openingBalance !== 0);
  const openingBal = ledgerMeta?.openingBalance ?? 0;
  const openingBalColor =
    openingBal < 0 ? '#047857' : openingBal > 0 ? '#9f1239' : '#334155';
  const openingBalLabel =
    openingBal < 0
      ? isEn
        ? 'Opening Advance'
        : 'पिछला अग्रिम शेष'
      : isEn
      ? 'Opening Balance'
      : 'पिछला शेष';
  const openingRowHtml = showOpeningRow
    ? `
      <tr style="background:#fffbeb;border-top:2px solid #f59e0b;border-bottom:1px solid #fde68a;">
        <td style="padding:11px 8px;font-size:12px;color:#92400e;font-weight:700;white-space:nowrap;">${escapeHtml(
          isEn ? 'Previous' : 'पूर्व शेष'
        )}</td>
        <td style="padding:11px 8px;font-size:12px;color:#78350f;font-weight:700;">${escapeHtml(
          openingBalLabel
        )}</td>
        <td style="padding:11px 8px;font-size:12px;color:#78350f;">${escapeHtml(
          isEn
            ? 'Previous balance brought forward'
            : 'पिछले खाते का आगे लाया गया शेष'
        )}</td>
        <td style="padding:11px 8px;font-size:12px;color:#78350f;text-align:center;">—</td>
        <td style="padding:11px 8px;font-size:13px;font-weight:700;text-align:right;color:${openingBalColor};white-space:nowrap;">${escapeHtml(
          openingBal < 0
            ? `-${formatINR(Math.abs(openingBal))}`
            : formatINR(openingBal)
        )}</td>
      </tr>
    `
    : '';

  container.innerHTML = `
    <div style="border:2px solid ${brandHex};border-radius:12px;overflow:hidden;">
      <div style="background:${brandHex};color:#ffffff;padding:22px 26px;display:flex;justify-content:space-between;align-items:flex-start;">
        <div>
          <div style="font-size:24px;font-weight:700;color:#f59e0b;">${escapeHtml(
            shopName
          )}</div>
          <div style="font-size:12px;color:#cbd5e1;margin-top:4px;">${escapeHtml(
            shopAddress
          )}</div>
          <div style="font-size:12px;color:#cbd5e1;margin-top:2px;">${
            isEn ? 'Contact' : 'संपर्क'
          }: ${escapeHtml(shopPhone)}</div>
        </div>
        <div style="text-align:right;">
          <div style="font-size:15px;font-weight:700;color:#ffffff;">${
            isEn ? 'Account Ledger Statement' : 'खाता बही स्टेटमेंट'
          }</div>
          <div style="font-size:11px;color:#94a3b8;margin-top:4px;">${
            isEn ? 'Generated' : 'जारी तिथि'
          }: ${escapeHtml(generatedOn)}</div>
          <div style="font-size:11px;color:#fbbf24;margin-top:2px;">${
            isEn ? 'Filter' : 'फ़िल्टर'
          }: ${escapeHtml(filterLabel)}</div>
        </div>
      </div>

      <div style="padding:20px 26px;background:#f8fafc;border-bottom:1px solid #e2e8f0;display:flex;justify-content:space-between;gap:16px;">
        <div>
          <div style="font-size:11px;color:#64748b;">${
            isEn ? 'Customer Name' : 'ग्राहक का नाम'
          }</div>
          <div style="font-size:17px;font-weight:700;color:#0f172a;margin-top:2px;">${escapeHtml(
            customer.name
          )}</div>
          <div style="font-size:12px;color:#475569;margin-top:4px;">${
            isEn ? 'Mobile' : 'मोबाइल'
          }: ${escapeHtml(customer.phone || '—')}</div>
          ${
            customer.address
              ? `<div style="font-size:11px;color:#64748b;margin-top:2px;max-width:420px;">${
                  isEn ? 'Address' : 'पता'
                }: ${escapeHtml(customer.address)}</div>`
              : ''
          }
        </div>
        <div style="text-align:right;">
          <div style="font-size:12px;color:#334155;">${
            isEn ? 'Book No.' : 'बही नं.'
          }: <strong>${escapeHtml(customer.book_number || '—')}</strong> · ${
    isEn ? 'Page No.' : 'पेज नं.'
  }: <strong>${escapeHtml(customer.page_number || '—')}</strong></div>
          ${
            folderName
              ? `<div style="font-size:12px;color:#475569;margin-top:4px;">${
                  isEn ? 'Area' : 'क्षेत्र'
                }: ${escapeHtml(folderName)}</div>`
              : ''
          }
          <div style="font-size:12px;color:#334155;margin-top:4px;">${
            isEn ? 'Status' : 'स्थिति'
          }: <strong>${escapeHtml(
    getStatusLabelHindi(customer.status, lang)
  )}</strong></div>
        </div>
      </div>

      <div style="padding:18px 26px;display:grid;grid-template-columns:repeat(4,1fr);gap:12px;border-bottom:1px solid #e2e8f0;">
        <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:12px;">
          <div style="font-size:11px;color:#64748b;">${
            isEn ? 'Total Purchases' : 'कुल खरीदारी'
          }</div>
          <div style="font-size:16px;font-weight:700;color:#0f172a;margin-top:4px;">${escapeHtml(
            formatINR(summary.totalGoods)
          )}</div>
        </div>
        <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:8px;padding:12px;">
          <div style="font-size:11px;color:#166534;">${
            isEn ? 'Total Deposits' : 'कुल जमा राशि'
          }</div>
          <div style="font-size:16px;font-weight:700;color:#15803d;margin-top:4px;">${escapeHtml(
            formatINR(summary.totalDeposit)
          )}</div>
        </div>
        <div style="background:#fffbeb;border:1px solid #fde68a;border-radius:8px;padding:12px;">
          <div style="font-size:11px;color:#92400e;">${
            isEn ? 'Goods Returned' : 'सामान वापसी'
          }</div>
          <div style="font-size:16px;font-weight:700;color:#b45309;margin-top:4px;">${escapeHtml(
            formatINR(summary.totalReturned)
          )}</div>
        </div>
        <div style="background:${brandHex};border:1px solid ${brandHex};border-radius:8px;padding:12px;">
          <div style="font-size:11px;color:#cbd5e1;">${
            summary.netBalance < 0
              ? isEn
                ? 'Advance Balance'
                : 'अग्रिम शेष'
              : isEn
              ? 'Net Due'
              : 'शुद्ध बकाया'
          }</div>
          <div style="font-size:16px;font-weight:700;color:#fbbf24;margin-top:4px;">${escapeHtml(
            formatINR(Math.abs(summary.netBalance))
          )}</div>
        </div>
      </div>

      <div style="padding:18px 26px;">
        <div style="font-size:14px;font-weight:700;color:#0f172a;margin-bottom:10px;">${
          isEn
            ? `Transaction History (${groupedBills.length} entries)`
            : `लेन-देन विवरण (${groupedBills.length} प्रविष्टियाँ)`
        }</div>
        ${
          transactions.length === 0 && !showOpeningRow
            ? `<div style="padding:24px;text-align:center;color:#64748b;font-size:13px;border:1px dashed #cbd5e1;border-radius:8px;">${
                isEn
                  ? 'No transactions found for this filter.'
                  : 'इस फ़िल्टर में कोई लेन-देन उपलब्ध नहीं है।'
              }</div>`
            : `<table style="width:100%;border-collapse:collapse;">
                <thead>
                  <tr style="background:#f1f5f9;border-bottom:2px solid #cbd5e1;text-align:left;">
                    <th style="padding:9px 8px;font-size:11px;color:#475569;">${
                      isEn ? 'Date' : 'दिनांक'
                    }</th>
                    <th style="padding:9px 8px;font-size:11px;color:#475569;">${
                      isEn ? 'Type' : 'प्रकार'
                    }</th>
                    <th style="padding:9px 8px;font-size:11px;color:#475569;">${
                      isEn ? 'Description / Item' : 'विवरण / सामान'
                    }</th>
                    <th style="padding:9px 8px;font-size:11px;color:#475569;text-align:center;">${
                      isEn ? 'Qty' : 'मात्रा'
                    }</th>
                    <th style="padding:9px 8px;font-size:11px;color:#475569;text-align:right;">${
                      isEn ? 'Amount' : 'राशि'
                    }</th>
                  </tr>
                </thead>
                <tbody>${rowsHtml}${openingRowHtml}</tbody>
              </table>`
        }
      </div>

      <div style="background:#f8fafc;border-top:1px solid #e2e8f0;padding:12px 26px;font-size:11px;color:#64748b;display:flex;justify-content:space-between;gap:12px;">
        <span>${
          isEn
            ? 'Computer-generated statement. Contact shopkeeper for older records.'
            : 'यह कंप्यूटरीकृत स्टेटमेंट है। इससे अधिक रिकॉर्ड हेतु दुकानदार से संपर्क करें।'
        }</span>
        <span>${escapeHtml(shopName)} · ${
    isEn ? 'Ranjhi, Jabalpur' : 'रांझी, जबलपुर'
  }</span>
      </div>
    </div>
  `;

  document.body.appendChild(container);
  try {
    const canvas = await html2canvas(container, {
      scale: 2,
      backgroundColor: '#ffffff',
      useCORS: true,
      onclone: (clonedDoc) => {
        const nodes = clonedDoc.querySelectorAll(
          'style, link[rel="stylesheet"]'
        );
        nodes.forEach((node) => {
          if (
            node instanceof HTMLLinkElement &&
            node.href.includes('fonts.googleapis.com')
          ) {
            return;
          }
          node.parentNode?.removeChild(node);
        });
      },
    });

    const imgData = canvas.toDataURL('image/png');
    const pdf = new jsPDF('p', 'mm', 'a4');
    const pdfWidth = pdf.internal.pageSize.getWidth();
    const pdfHeight = pdf.internal.pageSize.getHeight();
    const imgWidth = pdfWidth - 12;
    const imgHeight = (canvas.height * imgWidth) / canvas.width;

    let heightLeft = imgHeight;
    let position = 6;

    pdf.addImage(imgData, 'PNG', 6, position, imgWidth, imgHeight);
    heightLeft -= pdfHeight - 12;

    while (heightLeft > 0) {
      position = heightLeft - imgHeight + 6;
      pdf.addPage();
      pdf.addImage(imgData, 'PNG', 6, position, imgWidth, imgHeight);
      heightLeft -= pdfHeight - 12;
    }

    const safeName = (customer.name || 'customer')
      .replace(/[^a-zA-Z0-9\u0900-\u097F_-]+/g, '_')
      .slice(0, 32);
    pdf.save(`Shree_Bartan_Khata_${safeName}.pdf`);
  } finally {
    document.body.removeChild(container);
  }
}
