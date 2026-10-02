import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

export interface InventoryExportItem {
  itemName?: string;
  lot?: string;
  sku?: string;
  category?: string;
  stamp?: string;
  purity?: string;
  pieces?: number;
  openingQuantity?: number;
  grossWeight?: number;
  currentGrossWeight?: number;
  lessWeight?: number;
  netWeight?: number;
  currentNetWeight?: number;
  weight?: number;
  tunch?: number;
  wstg?: number;
  goldFineWeight?: number;
  ratePerGram?: number;
  labourRate?: number;
  labourOn?: string;
  otherCharges?: number;
  currentStockValue?: number;
  status?: string;
  [key: string]: any;
}

// Helper to extract computed values consistently with the UI
export function processLotForExport(item: InventoryExportItem, index: number) {
  const curPcs =
    item.pieces !== undefined && item.pieces !== null && Number(item.pieces) > 0
      ? Number(item.pieces)
      : item.openingQuantity !== undefined && Number(item.openingQuantity) > 0
      ? Number(item.openingQuantity)
      : Number(item.pieces || 0);

  const curGross =
    item.currentGrossWeight !== undefined && item.currentGrossWeight !== null && Number(item.currentGrossWeight) > 0
      ? Number(item.currentGrossWeight)
      : Number(item.grossWeight || 0);

  const less = Number(item.lessWeight) || 0;

  const curNet =
    item.currentNetWeight !== undefined && item.currentNetWeight !== null && Number(item.currentNetWeight) > 0
      ? Number(item.currentNetWeight)
      : item.weight !== undefined && Number(item.weight) > 0
      ? Number(item.weight)
      : Math.max(0, curGross - less);

  const isOut =
    item.status === "Out of Stock" ||
    (curPcs <= 0 && curNet <= 0);

  const pcs = isOut ? 0 : curPcs;
  const stamp = item.stamp || item.purity || "22K";
  const gr = isOut ? 0 : curGross;
  const net = isOut ? 0 : curNet;
  const isFine =
    (item.itemName || "").toLowerCase().includes("fine") ||
    stamp === "24K" ||
    item.purity === "24K";
  const tunch = Number(item.tunch) > 0 ? Number(item.tunch) : isFine ? 99.9 : 91.6;
  const wstg = Number(item.wstg) || 0;
  const fineGold =
    isOut || net <= 0
      ? 0
      : item.goldFineWeight !== undefined &&
        item.goldFineWeight !== null &&
        Number(item.goldFineWeight) > 0
      ? Number(item.goldFineWeight)
      : (net * (tunch + wstg)) / 100;

  const rate = Number(item.ratePerGram) || 0;
  const lbr = Number(item.labourRate) || 0;
  const lbrOn = item.labourOn || "Wt";
  const lbrAmt = lbrOn === "Pc" ? pcs * lbr : (lbrOn === "%" ? (net * rate * lbr) / 100 : net * lbr);
  const calculatedVal = (item.currentStockValue !== undefined && item.currentStockValue !== null && Number(item.currentStockValue) > 0)
    ? Number(item.currentStockValue)
    : (rate > 0 ? Math.round(net * rate + (lbr > 0 ? lbrAmt : 0) + (Number(item.otherCharges) || 0)) : 0);
  const val = isOut || net <= 0 ? 0 : calculatedVal;

  return {
    sNo: index + 1,
    itemName: item.itemName || "Unnamed Item",
    lot: item.lot || item.sku || "—",
    category: item.category || "Jewellery",
    stamp,
    pcs,
    grossWt: gr,
    lessWt: less,
    netWt: net,
    tunch,
    wstg,
    fineGold,
    rate,
    labourRate: lbr,
    value: val,
    status: isOut ? "Out of Stock" : item.status || "In Stock",
  };
}

/**
 * EXCEL EXPORT (.xlsx)
 */
export function exportInventoryToExcel(lots: InventoryExportItem[], filenamePrefix = "Vault_Inventory_Stock") {
  const processed = lots.map((item, idx) => processLotForExport(item, idx));

  const headers = [
    "S.No",
    "Item Name",
    "Lot / Tag No",
    "Category",
    "Purity / Stamp",
    "Pieces (Pcs)",
    "Gross Wt (g)",
    "Less Wt (g)",
    "Net Wt (g)",
    "Tunch (%)",
    "Wastage (%)",
    "Fine Gold (g)",
    "Rate (Rs./g)",
    "Labour (Rs.)",
    "Stock Value (Rs.)",
    "Status",
  ];

  let totalPcs = 0;
  let totalGross = 0;
  let totalLess = 0;
  let totalNet = 0;
  let totalFine = 0;
  let totalVal = 0;

  const dataRows = processed.map((p) => {
    totalPcs += p.pcs;
    totalGross += p.grossWt;
    totalLess += p.lessWt;
    totalNet += p.netWt;
    totalFine += p.fineGold;
    totalVal += p.value;

    return [
      p.sNo,
      p.itemName,
      p.lot,
      p.category,
      p.stamp,
      p.pcs,
      Number(p.grossWt.toFixed(3)),
      Number(p.lessWt.toFixed(3)),
      Number(p.netWt.toFixed(3)),
      Number(p.tunch.toFixed(2)),
      Number(p.wstg.toFixed(2)),
      Number(p.fineGold.toFixed(3)),
      p.rate || "—",
      p.labourRate || "—",
      p.value,
      p.status,
    ];
  });

  // Summary Totals Row
  const totalsRow = [
    "TOTAL",
    `Total Lots: ${processed.length}`,
    "",
    "",
    "",
    totalPcs,
    Number(totalGross.toFixed(3)),
    Number(totalLess.toFixed(3)),
    Number(totalNet.toFixed(3)),
    "",
    "",
    Number(totalFine.toFixed(3)),
    "",
    "",
    totalVal,
    "",
  ];

  const ws = XLSX.utils.aoa_to_sheet([headers, ...dataRows, totalsRow]);

  // Set column widths
  ws["!cols"] = [
    { wch: 6 },  // S.No
    { wch: 26 }, // Item Name
    { wch: 20 }, // Lot No
    { wch: 16 }, // Category
    { wch: 14 }, // Stamp
    { wch: 12 }, // Pieces
    { wch: 14 }, // Gross Wt
    { wch: 12 }, // Less Wt
    { wch: 14 }, // Net Wt
    { wch: 11 }, // Tunch
    { wch: 12 }, // Wastage
    { wch: 15 }, // Fine Gold
    { wch: 14 }, // Rate
    { wch: 14 }, // Labour
    { wch: 18 }, // Stock Value
    { wch: 14 }, // Status
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Vault Inventory Stock");

  const todayStr = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(wb, `${filenamePrefix}_${todayStr}.xlsx`);
}

/**
 * PDF EXPORT (.pdf)
 */
export function exportInventoryToPdf(lots: InventoryExportItem[], filenamePrefix = "Vault_Inventory_Stock") {
  const processed = lots.map((item, idx) => processLotForExport(item, idx));

  let totalPcs = 0;
  let totalGross = 0;
  let totalLess = 0;
  let totalNet = 0;
  let totalFine = 0;
  let totalVal = 0;

  processed.forEach((p) => {
    totalPcs += p.pcs;
    totalGross += p.grossWt;
    totalLess += p.lessWt;
    totalNet += p.netWt;
    totalFine += p.fineGold;
    totalVal += p.value;
  });

  const doc = new jsPDF({
    orientation: "landscape",
    unit: "pt",
    format: "a4",
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const todayStr = new Date().toLocaleDateString("en-IN", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  // 1. Header Bar
  doc.setFillColor(180, 83, 9); // Amber-700
  doc.rect(0, 0, pageWidth, 5, "F");

  // 2. Company & Document Titles
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.setTextColor(30, 41, 59); // Slate-800
  doc.text("ANKIT JEWELLERS", 36, 32);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139); // Slate-500
  doc.text("Govt. Approved BIS Hallmarked Jewellery Manufacturers & Wholesalers · Zaveri Bazaar", 36, 46);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(180, 83, 9); // Amber-700
  doc.text("VAULT STOCK & INVENTORY VALUATION REPORT", pageWidth - 36, 32, { align: "right" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text(`Generated: ${todayStr} | Total Lots: ${processed.length}`, pageWidth - 36, 46, { align: "right" });

  // 3. KPI Summary Banner
  doc.setDrawColor(226, 232, 240);
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(36, 56, pageWidth - 72, 38, 4, 4, "FD");

  doc.setFontSize(8);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(100, 116, 139);

  const kpiYTitle = 69;
  const kpiYVal = 84;
  const colWidth = (pageWidth - 72) / 5;

  // Box 1: Total Valuation
  doc.text("TOTAL VALUATION", 48, kpiYTitle);
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(`Rs. ${totalVal.toLocaleString("en-IN")}`, 48, kpiYVal);

  // Box 2: Fine Gold Wt
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text("GOLD FINE WEIGHT", 48 + colWidth, kpiYTitle);
  doc.setFontSize(11);
  doc.setTextColor(180, 83, 9); // Amber
  doc.text(`${totalFine.toFixed(3)} g`, 48 + colWidth, kpiYVal);

  // Box 3: Total Gross Wt
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text("TOTAL GROSS WT", 48 + colWidth * 2, kpiYTitle);
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(`${totalGross.toFixed(3)} g`, 48 + colWidth * 2, kpiYVal);

  // Box 4: Total Net Wt
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text("TOTAL NET WT", 48 + colWidth * 3, kpiYTitle);
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(`${totalNet.toFixed(3)} g`, 48 + colWidth * 3, kpiYVal);

  // Box 5: Total Pieces
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text("TOTAL STOCK PIECES", 48 + colWidth * 4, kpiYTitle);
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(`${totalPcs} Pcs`, 48 + colWidth * 4, kpiYVal);

  // 4. Data Table
  const tableHeaders = [
    "#",
    "Item Name",
    "Lot / Tag No",
    "Category",
    "Stamp",
    "Pcs",
    "Gross (g)",
    "Less (g)",
    "Net (g)",
    "Tunch",
    "Fine Gold",
    "Rate (Rs.)",
    "Value (Rs.)",
    "Status",
  ];

  const tableBody = processed.map((p) => [
    p.sNo,
    p.itemName,
    p.lot,
    p.category,
    p.stamp,
    p.pcs,
    p.grossWt.toFixed(3),
    p.lessWt.toFixed(3),
    p.netWt.toFixed(3),
    `${p.tunch}%${p.wstg > 0 ? `+${p.wstg}%` : ""}`,
    `${p.fineGold.toFixed(3)} g`,
    p.rate > 0 ? `Rs. ${p.rate.toLocaleString("en-IN")}` : "—",
    p.value > 0 ? `Rs. ${p.value.toLocaleString("en-IN")}` : "—",
    p.status,
  ]);

  const tableFoot: any[] = [
    [
      { content: `TOTAL (${processed.length} Lots)`, colSpan: 5, styles: { halign: "left" as const, fontStyle: "bold" as const } },
      { content: `${totalPcs}`, styles: { halign: "right" as const, fontStyle: "bold" as const } },
      { content: `${totalGross.toFixed(3)} g`, styles: { halign: "right" as const, fontStyle: "bold" as const } },
      { content: `${totalLess.toFixed(3)} g`, styles: { halign: "right" as const, fontStyle: "bold" as const } },
      { content: `${totalNet.toFixed(3)} g`, styles: { halign: "right" as const, fontStyle: "bold" as const } },
      { content: "", styles: { halign: "center" as const } },
      { content: `${totalFine.toFixed(3)} g`, styles: { halign: "right" as const, fontStyle: "bold" as const, textColor: [180, 83, 9] } },
      { content: "", styles: { halign: "right" as const } },
      { content: totalVal > 0 ? `Rs. ${totalVal.toLocaleString("en-IN")}` : "—", styles: { halign: "right" as const, fontStyle: "bold" as const } },
      { content: "", styles: { halign: "center" as const } },
    ],
  ];

  autoTable(doc, {
    startY: 104,
    head: [tableHeaders],
    body: tableBody,
    foot: tableFoot,
    theme: "grid",
    styles: {
      fontSize: 8,
      cellPadding: 4,
      font: "helvetica",
      textColor: [30, 41, 59],
      lineColor: [203, 213, 225],
      lineWidth: 0.5,
    },
    headStyles: {
      fillColor: [180, 83, 9], // Amber-700
      textColor: [255, 255, 255],
      fontStyle: "bold",
      halign: "center",
      valign: "middle",
    },
    footStyles: {
      fillColor: [241, 245, 249],
      textColor: [15, 23, 42],
      fontStyle: "bold",
      valign: "middle",
    },
    columnStyles: {
      0: { halign: "center", cellWidth: 24 }, // S.No
      1: { halign: "left", fontStyle: "bold", cellWidth: 120 }, // Item Name
      2: { halign: "left", cellWidth: 95 }, // Lot
      3: { halign: "left", cellWidth: 70 }, // Category
      4: { halign: "center", cellWidth: 36 }, // Stamp
      5: { halign: "right", cellWidth: 30 }, // Pcs
      6: { halign: "right", cellWidth: 52 }, // Gross
      7: { halign: "right", cellWidth: 44 }, // Less
      8: { halign: "right", fontStyle: "bold", cellWidth: 52 }, // Net
      9: { halign: "center", cellWidth: 46 }, // Tunch
      10: { halign: "right", fontStyle: "bold", textColor: [180, 83, 9], cellWidth: 60 }, // Fine
      11: { halign: "right", cellWidth: 52 }, // Rate
      12: { halign: "right", fontStyle: "bold", cellWidth: 68 }, // Value
      13: { halign: "center", cellWidth: 54 }, // Status
    },
    margin: { left: 36, right: 36, bottom: 30 },
    didDrawPage: (data: any) => {
      const pageNumber = data.pageNumber;
      doc.setFontSize(8);
      doc.setTextColor(148, 163, 184);
      doc.text(
        `Ankit Jewellers ERP · Vault Stock Report · Page ${pageNumber}`,
        pageWidth / 2,
        doc.internal.pageSize.getHeight() - 14,
        { align: "center" }
      );
    },
  });

  const dateFileStr = new Date().toISOString().slice(0, 10);
  doc.save(`${filenamePrefix}_${dateFileStr}.pdf`);
}

/**
 * STOCK LEDGER LOGS EXCEL EXPORT (.xlsx)
 */
export function exportStockLedgerToExcel(movements: any[], filenamePrefix = "Stock_Ledger_Logs") {
  const headers = [
    "S.No",
    "Date",
    "Type",
    "Ref ID / Voucher",
    "Item Name",
    "Tag / Lot No",
    "Purity / Touch",
    "Qty / Pcs",
    "Gross Wt (g)",
    "Net Wt (g)",
    "Fine Gold (g)",
    "Value (₹)",
    "Remarks / Narration",
  ];

  let totalQty = 0;
  let totalGross = 0;
  let totalNet = 0;
  let totalFine = 0;
  let totalVal = 0;

  const dataRows = movements.map((m, idx) => {
    const isFineItem = (m.itemName || "").toLowerCase().includes("fine");
    const resolvedTunch =
      m.tunch !== undefined && m.tunch !== null && Number(m.tunch) > 0
        ? Number(m.tunch)
        : isFineItem
        ? 99.9
        : 91.6;
    const fineWt =
      m.goldFineWeight !== undefined && m.goldFineWeight !== null && Number(m.goldFineWeight) > 0
        ? Number(m.goldFineWeight)
        : ((Number(m.netWeight) || 0) * resolvedTunch) / 100;
    const qty = Number(m.quantity) || Number(m.pieces) || 1;
    const gr = Number(m.grossWeight) || 0;
    const net = Number(m.netWeight) || 0;
    const val = Number(m.totalValue) || Number(m.value) || 0;

    totalQty += qty;
    totalGross += gr;
    totalNet += net;
    totalFine += fineWt;
    totalVal += val;

    const dateStr = m.createdAt
      ? new Date(m.createdAt).toLocaleDateString("en-IN")
      : m.date
      ? new Date(m.date).toLocaleDateString("en-IN")
      : "—";

    return [
      idx + 1,
      dateStr,
      m.type || m.movementType || "Stock",
      m.refId || m.reference || m.voucherNo || "—",
      m.itemName || "—",
      m.tagNo || m.lot || "—",
      resolvedTunch ? `${resolvedTunch}%` : "—",
      qty,
      Number(gr.toFixed(3)),
      Number(net.toFixed(3)),
      Number(fineWt.toFixed(3)),
      val || "—",
      m.remarks || m.narration || "—",
    ];
  });

  const totalsRow = [
    "TOTAL",
    `Total Entries: ${movements.length}`,
    "",
    "",
    "",
    "",
    "",
    totalQty,
    Number(totalGross.toFixed(3)),
    Number(totalNet.toFixed(3)),
    Number(totalFine.toFixed(3)),
    totalVal,
    "",
  ];

  const ws = XLSX.utils.aoa_to_sheet([headers, ...dataRows, totalsRow]);
  ws["!cols"] = [
    { wch: 6 },
    { wch: 14 },
    { wch: 12 },
    { wch: 16 },
    { wch: 22 },
    { wch: 16 },
    { wch: 14 },
    { wch: 10 },
    { wch: 14 },
    { wch: 14 },
    { wch: 14 },
    { wch: 16 },
    { wch: 30 },
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Stock Ledger");
  const todayStr = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(wb, `${filenamePrefix}_${todayStr}.xlsx`);
}

/**
 * STOCK LEDGER LOGS PDF EXPORT (.pdf)
 */
export function exportStockLedgerToPdf(movements: any[], filenamePrefix = "Stock_Ledger_Logs") {
  const doc = new jsPDF({
    orientation: "landscape",
    unit: "pt",
    format: "a4",
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const todayStr = new Date().toLocaleDateString("en-IN", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  doc.setFillColor(180, 83, 9);
  doc.rect(0, 0, pageWidth, 5, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.setTextColor(30, 41, 59);
  doc.text("ANKIT JEWELLERS", 36, 32);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text("Stock Movements Audit Log & Ledger Report", 36, 46);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(180, 83, 9);
  doc.text("STOCK LEDGER REPORT", pageWidth - 36, 32, { align: "right" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text(`Generated: ${todayStr} | Total Entries: ${movements.length}`, pageWidth - 36, 46, { align: "right" });

  let totalQty = 0;
  let totalGross = 0;
  let totalNet = 0;
  let totalFine = 0;
  let totalVal = 0;

  const tableHeaders = [
    "#",
    "Date",
    "Type",
    "Ref ID",
    "Item Name",
    "Tag / Lot",
    "Touch",
    "Qty",
    "Gross (g)",
    "Net (g)",
    "Fine Gold",
    "Value (₹)",
    "Remarks",
  ];

  const tableBody = movements.map((m, idx) => {
    const isFineItem = (m.itemName || "").toLowerCase().includes("fine");
    const resolvedTunch =
      m.tunch !== undefined && m.tunch !== null && Number(m.tunch) > 0
        ? Number(m.tunch)
        : isFineItem
        ? 99.9
        : 91.6;
    const fineWt =
      m.goldFineWeight !== undefined && m.goldFineWeight !== null && Number(m.goldFineWeight) > 0
        ? Number(m.goldFineWeight)
        : ((Number(m.netWeight) || 0) * resolvedTunch) / 100;
    const qty = Number(m.quantity) || Number(m.pieces) || 1;
    const gr = Number(m.grossWeight) || 0;
    const net = Number(m.netWeight) || 0;
    const val = Number(m.totalValue) || Number(m.value) || 0;

    totalQty += qty;
    totalGross += gr;
    totalNet += net;
    totalFine += fineWt;
    totalVal += val;

    const dateStr = m.createdAt
      ? new Date(m.createdAt).toLocaleDateString("en-IN")
      : m.date
      ? new Date(m.date).toLocaleDateString("en-IN")
      : "—";

    return [
      idx + 1,
      dateStr,
      m.type || m.movementType || "Stock",
      m.refId || m.reference || m.voucherNo || "—",
      m.itemName || "—",
      m.tagNo || m.lot || "—",
      resolvedTunch ? `${resolvedTunch}%` : "—",
      qty,
      gr.toFixed(3),
      net.toFixed(3),
      `${fineWt.toFixed(3)} g`,
      val > 0 ? `Rs. ${val.toLocaleString("en-IN")}` : "—",
      m.remarks || m.narration || "—",
    ];
  });

  const tableFoot: any[] = [
    [
      { content: `TOTAL (${movements.length} Entries)`, colSpan: 7, styles: { halign: "left" as const, fontStyle: "bold" as const } },
      { content: `${totalQty}`, styles: { halign: "right" as const, fontStyle: "bold" as const } },
      { content: `${totalGross.toFixed(3)} g`, styles: { halign: "right" as const, fontStyle: "bold" as const } },
      { content: `${totalNet.toFixed(3)} g`, styles: { halign: "right" as const, fontStyle: "bold" as const } },
      { content: `${totalFine.toFixed(3)} g`, styles: { halign: "right" as const, fontStyle: "bold" as const } },
      { content: totalVal > 0 ? `Rs. ${totalVal.toLocaleString("en-IN")}` : "—", styles: { halign: "right" as const, fontStyle: "bold" as const } },
      { content: "", styles: { halign: "center" as const } },
    ],
  ];

  autoTable(doc, {
    startY: 60,
    head: [tableHeaders],
    body: tableBody,
    foot: tableFoot,
    theme: "grid",
    styles: {
      fontSize: 8,
      cellPadding: 4,
      font: "helvetica",
      textColor: [30, 41, 59],
      lineColor: [203, 213, 225],
      lineWidth: 0.5,
    },
    headStyles: {
      fillColor: [180, 83, 9],
      textColor: [255, 255, 255],
      fontStyle: "bold",
      halign: "center",
    },
    footStyles: {
      fillColor: [241, 245, 249],
      textColor: [15, 23, 42],
      fontStyle: "bold",
    },
    margin: { left: 36, right: 36, bottom: 30 },
  });

  const dateFileStr = new Date().toISOString().slice(0, 10);
  doc.save(`${filenamePrefix}_${dateFileStr}.pdf`);
}

