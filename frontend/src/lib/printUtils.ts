/**
 * Statement & Invoice Print Utilities for Ankit Jewellers ERP
 */

export function printKhataStatement(
  statementData: {
    partyName: string;
    closingBalance: number;
    closingBalanceType: string;
    entries: Array<{
      date: string;
      voucher?: string;
      vno?: string;
      particulars?: string;
      debit: number;
      credit: number;
      runningBalance: number;
      balanceType: string;
    }>;
  },
  startDate?: string,
  endDate?: string,
  partyDetails?: {
    shopName?: string;
    city?: string;
    phone?: string;
    mobile?: string;
    acNo?: string;
  }
) {
  if (!statementData) return;

  const iframe = document.createElement("iframe");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  iframe.style.visibility = "hidden";
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc) return;

  const entries = statementData.entries || [];
  const totalDebit = entries.reduce((acc, e) => acc + (Number(e.debit) || 0), 0);
  const totalCredit = entries.reduce((acc, e) => acc + (Number(e.credit) || 0), 0);

  const formatCurrency = (val: number) =>
    "₹" + Number(val || 0).toLocaleString("en-IN", { maximumFractionDigits: 2, minimumFractionDigits: 0 });

  const rowsHtml = entries.length > 0
    ? entries.map((entry, idx) => `
      <tr>
        <td style="text-align: center; color: #64748b; font-weight: 600;">${idx + 1}</td>
        <td style="font-weight: 600; white-space: nowrap;">${entry.date || "—"}</td>
        <td style="font-family: ui-monospace, monospace; font-weight: 700; color: #1e293b;">${entry.voucher || entry.vno || "—"}</td>
        <td style="color: #1e293b;">${entry.particulars || "—"}</td>
        <td style="text-align: right; color: #dc2626; font-weight: 700;">${entry.debit > 0 ? formatCurrency(entry.debit) : "—"}</td>
        <td style="text-align: right; color: #16a34a; font-weight: 700;">${entry.credit > 0 ? formatCurrency(entry.credit) : "—"}</td>
        <td style="text-align: right; font-weight: 800; color: #0f172a;">${entry.balanceType || ""} ${formatCurrency(entry.runningBalance)}</td>
      </tr>
    `).join("")
    : `<tr><td colspan="7" style="text-align: center; padding: 28px; color: #64748b; font-style: italic;">No transactions recorded during selected statement period.</td></tr>`;

  const dateRangeStr = (startDate && endDate)
    ? `${startDate} to ${endDate}`
    : (startDate ? `From ${startDate}` : (endDate ? `Up to ${endDate}` : "All Recorded Transactions"));

  const printTimeStr = new Date().toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true
  });

  const fullHtml = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8"/>
  <title>Khata Statement - ${statementData.partyName || "Party"}</title>
  <style>
    @page {
      size: A4 landscape;
      margin: 10mm 12mm;
    }
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
      color-adjust: exact !important;
    }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      color: #0f172a;
      background: #ffffff;
      font-size: 11px;
      line-height: 1.4;
      padding: 4px;
    }
    .header-container {
      text-align: center;
      border-bottom: 2.5px solid #b45309;
      padding-bottom: 8px;
      margin-bottom: 12px;
    }
    .company-title {
      font-size: 22px;
      font-weight: 900;
      letter-spacing: 0.5px;
      color: #78350f;
      text-transform: uppercase;
    }
    .company-subtitle {
      font-size: 11px;
      font-weight: 700;
      color: #92400e;
      letter-spacing: 0.5px;
      margin-top: 2px;
    }
    .meta-card {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      background: #f8fafc;
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      padding: 10px 14px;
      margin-bottom: 12px;
    }
    .party-title {
      font-size: 15px;
      font-weight: 800;
      color: #0f172a;
    }
    .meta-details {
      font-size: 11px;
      color: #475569;
      margin-top: 3px;
      line-height: 1.5;
    }
    .balance-box {
      text-align: right;
    }
    .balance-label {
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
      color: #64748b;
      letter-spacing: 0.5px;
    }
    .balance-amount {
      font-size: 18px;
      font-weight: 900;
      color: #0f172a;
      margin-top: 2px;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 12px;
      page-break-inside: auto;
    }
    tr {
      page-break-inside: avoid;
      page-break-after: auto;
    }
    thead {
      display: table-header-group;
    }
    tfoot {
      display: table-footer-group;
    }
    th {
      background-color: #f1f5f9;
      color: #1e293b;
      font-size: 10px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.4px;
      border: 1px solid #cbd5e1;
      padding: 7px 8px;
    }
    td {
      border: 1px solid #e2e8f0;
      padding: 6px 8px;
      font-size: 10.5px;
      vertical-align: middle;
    }
    tbody tr:nth-child(even) td {
      background-color: #f8fafc;
    }
    .totals-row td {
      background-color: #f1f5f9 !important;
      font-weight: 800;
      border-top: 2px solid #94a3b8;
      border-bottom: 2px solid #94a3b8;
    }
    .print-footer {
      border-top: 1px solid #cbd5e1;
      padding-top: 8px;
      margin-top: 10px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 9px;
      color: #64748b;
    }
    .sign-box {
      text-align: right;
      font-size: 10px;
      color: #334155;
      font-weight: 700;
      margin-top: 25px;
      padding-top: 5px;
    }
  </style>
</head>
<body>
  <div class="header-container">
    <div class="company-title">Ankit Jewellers</div>
    <div class="company-subtitle">Gold Jewellery & Bullion Merchant — Customer Khata Statement</div>
  </div>

  <div class="meta-card">
    <div>
      <div class="party-title">Party: ${statementData.partyName || "Party Khata"}</div>
      <div class="meta-details">
        ${partyDetails?.shopName ? `<span>Shop: <b>${partyDetails.shopName}</b> &nbsp;|&nbsp; </span>` : ""}
        ${partyDetails?.city ? `<span>City: <b>${partyDetails.city}</b> &nbsp;|&nbsp; </span>` : ""}
        ${partyDetails?.phone || partyDetails?.mobile ? `<span>Contact: <b>${partyDetails.phone || partyDetails.mobile}</b> &nbsp;|&nbsp; </span>` : ""}
        ${partyDetails?.acNo ? `<span>A/C No: <b>${partyDetails.acNo}</b> &nbsp;|&nbsp; </span>` : ""}
        <span>Period: <b>${dateRangeStr}</b></span>
      </div>
    </div>
    <div class="balance-box">
      <div class="balance-label">Period Closing Balance</div>
      <div class="balance-amount">${statementData.closingBalanceType || ""} ${formatCurrency(statementData.closingBalance)}</div>
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th style="width: 40px; text-align: center;">S.No</th>
        <th style="width: 85px; text-align: left;">Date</th>
        <th style="width: 100px; text-align: left;">Voucher #</th>
        <th style="text-align: left;">Particulars</th>
        <th style="width: 110px; text-align: right;">Debit (₹)</th>
        <th style="width: 110px; text-align: right;">Credit (₹)</th>
        <th style="width: 135px; text-align: right;">Running Balance</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml}
    </tbody>
    <tfoot>
      <tr class="totals-row">
        <td colspan="4" style="text-align: right; text-transform: uppercase; font-weight: 800; font-size: 10px;">Period Totals:</td>
        <td style="text-align: right; color: #dc2626; font-size: 11px;">${formatCurrency(totalDebit)}</td>
        <td style="text-align: right; color: #16a34a; font-size: 11px;">${formatCurrency(totalCredit)}</td>
        <td style="text-align: right; font-size: 11px;">${statementData.closingBalanceType || ""} ${formatCurrency(statementData.closingBalance)}</td>
      </tr>
    </tfoot>
  </table>

  <div style="display: flex; justify-content: space-between; align-items: flex-end; margin-top: 15px;">
    <div style="font-size: 9px; color: #64748b;">
      <div>• This is an authentic computer-generated ledger statement from Ankit Jewellers ERP.</div>
      <div>• Generated on: ${printTimeStr}</div>
    </div>
    <div class="sign-box">
      <div style="border-top: 1px dashed #94a3b8; width: 180px; text-align: center; padding-top: 4px;">
        For Ankit Jewellers<br/>
        <span style="font-size: 8px; font-weight: normal; color: #64748b;">Authorized Signatory</span>
      </div>
    </div>
  </div>
</body>
</html>`;

  doc.open();
  doc.write(fullHtml);
  doc.close();

  setTimeout(() => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } catch (e) {
      console.error("Print error:", e);
    } finally {
      setTimeout(() => {
        try {
          if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
        } catch (_) {}
      }, 3000);
    }
  }, 250);
}
