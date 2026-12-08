import * as XLSX from "xlsx";

// ─── Generic Helper ─────────────────────────────────────────────────────────
function download(wb: XLSX.WorkBook, filename: string) {
  XLSX.writeFile(wb, `${filename}_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

function makeSheet(headers: string[], rows: any[][]): XLSX.WorkSheet {
  const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
  const colWidths = headers.map((h, i) => ({
    wch: Math.max(
      h.length + 2,
      ...rows.map((r) => String(r[i] ?? "").length + 2)
    ),
  }));
  ws["!cols"] = colWidths;
  return ws;
}

// ─── 1. Day Book ─────────────────────────────────────────────────────────────
export function exportDayBook(filteredDayBook: any[]) {
  const headers = ["Date", "Type", "Voucher No", "Party", "Particulars", "Cash Dr", "Cash Cr", "Gold Dr (g)", "Gold Cr (g)", "Silver Dr (g)", "Silver Cr (g)"];
  const rows = filteredDayBook.map((t) => [
    t.date, t.type, t.no, t.party, t.particulars,
    t.cashDr || 0, t.cashCr || 0, t.goldDr || 0, t.goldCr || 0, t.silverDr || 0, t.silverCr || 0,
  ]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, makeSheet(headers, rows), "Day Book");
  download(wb, "Day_Book_Report");
}

// ─── 2. Cash Book ────────────────────────────────────────────────────────────
export function exportCashBook(filteredDayBook: any[]) {
  const cashEntries = filteredDayBook.filter((t) => t.cashDr > 0 || t.cashCr > 0);
  const headers = ["Date", "Voucher No", "Party", "Particulars", "Debit", "Credit"];
  const rows = cashEntries.map((t) => [t.date, t.no, t.party, t.particulars, t.cashDr || 0, t.cashCr || 0]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, makeSheet(headers, rows), "Cash Book");
  download(wb, "Cash_Book_Report");
}

// ─── 3. Gold Book ────────────────────────────────────────────────────────────
export function exportGoldBook(filteredDayBook: any[]) {
  const goldEntries = filteredDayBook.filter((t) => t.goldDr > 0 || t.goldCr > 0);
  const headers = ["Date", "Voucher No", "Party", "Particulars", "Gold Dr (g)", "Gold Cr (g)"];
  const rows = goldEntries.map((t) => [t.date, t.no, t.party, t.particulars, t.goldDr || 0, t.goldCr || 0]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, makeSheet(headers, rows), "Gold Book");
  download(wb, "Gold_Book_Report");
}

// ─── 4. Silver Book ──────────────────────────────────────────────────────────
export function exportSilverBook(filteredDayBook: any[]) {
  const silverEntries = filteredDayBook.filter((t) => t.silverDr > 0 || t.silverCr > 0);
  const headers = ["Date", "Voucher No", "Party", "Particulars", "Silver Dr (g)", "Silver Cr (g)"];
  const rows = silverEntries.map((t) => [t.date, t.no, t.party, t.particulars, t.silverDr || 0, t.silverCr || 0]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, makeSheet(headers, rows), "Silver Book");
  download(wb, "Silver_Book_Report");
}

// ─── 5. Stock Summary (Item-wise) ────────────────────────────────────────────
export function exportStockItemwise(lots: any[]) {
  const headers = ["Item Name", "Metal", "Purity/Stamp", "Pieces", "Gross Wt (g)", "Net Wt (g)", "Fine Wt (g)", "Tunch%", "Rate/g", "Stock Value", "Status"];
  const rows = lots.map((l) => [
    l.itemName || l.lot || l.sku || "",
    l.metal || "Gold",
    l.purity || l.stamp || "22K",
    l.pieces || l.quantity || 1,
    Number(l.grossWt || l.grossWeight || l.weight || 0).toFixed(3),
    Number(l.netWt || l.weight || 0).toFixed(3),
    Number(l.fineWt || 0).toFixed(3),
    Number(l.touch || l.tunch || 91.6).toFixed(2),
    Number(l.ratePerGram || l.rate || 0).toFixed(2),
    Number(l.currentStockValue || l.value || (l.netWt || l.weight || 0) * (l.ratePerGram || 8800)).toFixed(2),
    l.status || "In Stock",
  ]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, makeSheet(headers, rows), "Stock Item-wise");
  download(wb, "Stock_Itemwise_Report");
}

// ─── 6. Stock Stamp-wise ─────────────────────────────────────────────────────
export function exportStockStampwise(stampPurityList: any[]) {
  const headers = ["Stamp/Purity", "Lot Count", "Gross Wt (g)", "Net Wt (g)", "Fine Wt (g)", "Total Value"];
  const rows = stampPurityList.map((s) => [
    s.stamp, s.count,
    Number(s.grossWt).toFixed(3), Number(s.netWt).toFixed(3),
    Number(s.fineWt).toFixed(3), Number(s.value).toFixed(2),
  ]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, makeSheet(headers, rows), "Stock Stamp-wise");
  download(wb, "Stock_Stampwise_Report");
}

// ─── 7. Party Outstandings ───────────────────────────────────────────────────
export function exportPartyOutstandings(customers: any[]) {
  const headers = [
    "Party Name", "Shop Name", "City", "Phone",
    "Cash Outstanding", "Balance Type",
    "Gold Balance (g)", "Gold Type",
    "Silver Balance (g)", "Silver Type",
    "Total Sales", "Total Purchases", "Total Jama", "Total Diya"
  ];
  const rows = customers.map((c) => [
    c.name, c.shopName || "", c.city || "", c.phone || c.mobile || "",
    Number(c.outstanding || 0).toFixed(2),
    c.outstanding > 0 ? "Lena Hai" : c.outstanding < 0 ? "Dena Hai" : "Settled",
    Number(c.goldBalance || 0).toFixed(3),
    (c.goldBalance || 0) > 0 ? "Gold Lena" : (c.goldBalance || 0) < 0 ? "Gold Dena" : "Gold Settled",
    Number(c.silverBalance || 0).toFixed(3),
    (c.silverBalance || 0) > 0 ? "Silver Lena" : (c.silverBalance || 0) < 0 ? "Silver Dena" : "Silver Settled",
    Number(c.totalSales || 0).toFixed(2),
    Number(c.totalPurchases || 0).toFixed(2),
    Number(c.totalJama || 0).toFixed(2),
    Number(c.totalDiya || 0).toFixed(2),
  ]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, makeSheet(headers, rows), "Party Outstandings");
  download(wb, "Party_Outstandings_Report");
}

// ─── 8. Customer Khata Ledger ────────────────────────────────────────────────
export function exportCustomerKhata(partyName: string, entries: any[]) {
  const headers = [
    "S.No", "Date", "Voucher", "Type", "Particulars",
    "Cash Debit (₹)", "Cash Credit (₹)", "Running Cash Bal (₹)", "Cash Type",
    "Gold Debit (g)", "Gold Credit (g)", "Running Gold Bal (g)", "Gold Type",
    "Silver Debit (g)", "Silver Credit (g)", "Running Silver Bal (g)", "Silver Type"
  ];
  const rows = entries.map((e: any, i: number) => [
    i + 1, e.date, e.voucher || e.vno, e.voucherType || "",
    e.particulars || "",
    Number(e.debit || 0).toFixed(2),
    Number(e.credit || 0).toFixed(2),
    Number(e.runningBalance || 0).toFixed(2),
    e.balanceType || "",
    Number(e.goldDebit || 0).toFixed(3),
    Number(e.goldCredit || 0).toFixed(3),
    Number(e.runningGoldBalance || 0).toFixed(3),
    e.goldBalanceType || "",
    Number(e.silverDebit || 0).toFixed(3),
    Number(e.silverCredit || 0).toFixed(3),
    Number(e.runningSilverBalance || 0).toFixed(3),
    e.silverBalanceType || "",
  ]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, makeSheet(headers, rows), "Khata Ledger");
  download(wb, `Khata_${partyName.replace(/\s+/g, "_")}`);
}

// ─── 9. All Reports (Multi-Sheet Excel) ─────────────────────────────────────
export function exportAllReports(data: {
  filteredDayBook: any[];
  lots: any[];
  stampPurityList: any[];
  customers: any[];
  invoices: any[];
  purchaseOrders: any[];
}) {
  const wb = XLSX.utils.book_new();

  // Sheet 1: Day Book
  const dayH = ["Date", "Type", "Voucher No", "Party", "Particulars", "Cash Dr", "Cash Cr", "Gold Dr (g)", "Gold Cr (g)"];
  const dayR = data.filteredDayBook.map((t) => [t.date, t.type, t.no, t.party, t.particulars, t.cashDr || 0, t.cashCr || 0, t.goldDr || 0, t.goldCr || 0]);
  XLSX.utils.book_append_sheet(wb, makeSheet(dayH, dayR), "Day Book");

  // Sheet 2: Sales Invoices
  const invH = ["Invoice No", "Date", "Party", "Items", "Gross Wt (g)", "Net Wt (g)", "Total", "Status"];
  const invR = data.invoices.map((inv) => [
    inv.no || inv.billNo, inv.date, inv.party || inv.partyName,
    inv.items?.length || 0,
    Number(inv.totalGross || 0).toFixed(3),
    Number(inv.totalNet || 0).toFixed(3),
    Number(inv.total || 0).toFixed(2),
    inv.status || "UNPAID",
  ]);
  XLSX.utils.book_append_sheet(wb, makeSheet(invH, invR), "Sales Invoices");

  // Sheet 3: Purchases
  const poH = ["PO No", "Date", "Supplier", "Metal", "Weight (g)", "Fine Gold (g)", "Amount", "Status"];
  const poR = data.purchaseOrders.map((po) => [
    po.poNo || po.no, po.orderDate || po.date, po.supplierName || po.party,
    po.metalType || "Gold",
    Number(po.grossWeight || po.weight || 0).toFixed(3),
    Number(po.fineGoldWeight || 0).toFixed(3),
    Number(po.totalAmount || po.total || 0).toFixed(2),
    po.status || "Pending",
  ]);
  XLSX.utils.book_append_sheet(wb, makeSheet(poH, poR), "Purchase Orders");

  // Sheet 4: Inventory Stock
  const stH = ["Item Name", "Metal", "Purity", "Pieces", "Net Wt (g)", "Fine Wt (g)", "Stock Value", "Status"];
  const stR = data.lots.map((l) => [
    l.itemName || l.lot || l.sku || "", l.metal || "Gold", l.purity || l.stamp || "22K",
    l.pieces || 1,
    Number(l.netWt || l.weight || 0).toFixed(3),
    Number(l.fineWt || 0).toFixed(3),
    Number(l.value || (l.netWt || l.weight || 0) * 8800).toFixed(2),
    l.status || "In Stock",
  ]);
  XLSX.utils.book_append_sheet(wb, makeSheet(stH, stR), "Inventory Stock");

  // Sheet 5: Party Outstandings
  const partyH = ["Party Name", "City", "Phone", "Outstanding", "Balance Type", "Gold Balance (g)", "Total Sales"];
  const partyR = data.customers.map((c) => [
    c.name, c.city || "", c.phone || c.mobile || "",
    Number(c.outstanding || 0).toFixed(2),
    c.outstanding > 0 ? "Lena Hai" : c.outstanding < 0 ? "Dena Hai" : "Settled",
    Number(c.goldBalance || 0).toFixed(3),
    Number(c.totalSales || 0).toFixed(2),
  ]);
  XLSX.utils.book_append_sheet(wb, makeSheet(partyH, partyR), "Party Outstandings");

  // Sheet 6: Stamp Summary
  const stmpH = ["Stamp/Purity", "Lot Count", "Gross Wt (g)", "Net Wt (g)", "Fine Wt (g)", "Total Value"];
  const stmpR = data.stampPurityList.map((s) => [s.stamp, s.count, Number(s.grossWt).toFixed(3), Number(s.netWt).toFixed(3), Number(s.fineWt).toFixed(3), Number(s.value).toFixed(2)]);
  XLSX.utils.book_append_sheet(wb, makeSheet(stmpH, stmpR), "Stamp-wise Summary");

  download(wb, "Ankit_Jewellers_Full_Reports");
}
