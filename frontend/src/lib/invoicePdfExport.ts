import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

export function downloadInvoicePdf(bill: any) {
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "pt",
    format: "a4",
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 28;
  const contentWidth = pageWidth - margin * 2;

  const billNo = bill.billNo || bill.no || "INV-0001";
  const partyName = bill.partyName || bill.party || "Customer";
  const billDate = bill.date || new Date().toISOString().split("T")[0];
  const phone = bill.phone && bill.phone !== "-" && bill.phone !== "—" ? bill.phone : "";

  // Outer border
  doc.setDrawColor(15, 23, 42); // Slate-900
  doc.setLineWidth(1.5);
  doc.rect(margin, margin, contentWidth, pageHeight - margin * 2);

  // 1. Top Brand Header
  doc.setFillColor(15, 23, 42); // Dark top strip
  doc.rect(margin, margin, contentWidth, 4, "F");

  // Left Brand Information
  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.setTextColor(15, 23, 42);
  doc.text("ANKIT JEWELLERS", margin + 12, margin + 22);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(180, 83, 9); // Amber-700
  doc.text("GOVT. APPROVED BIS HALLMARKED JEWELLERY MANUFACTURERS & WHOLESALER", margin + 12, margin + 34);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105); // Slate-600
  doc.text("301-E Block A, Panchratna, 30, Nagarchi Bakhal, Indore", margin + 12, margin + 46);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(15, 23, 42);
  doc.text("Prop: Ankit & Co.  |  Phone: +91 95161 66101", margin + 12, margin + 58);

  // Right Metadata Box (Separated, No Overlap)
  const metaBoxWidth = 142;
  const metaBoxHeight = 48;
  const metaBoxX = pageWidth - margin - metaBoxWidth - 10;
  const metaBoxY = margin + 12;

  // Box border & background
  doc.setDrawColor(15, 23, 42);
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(metaBoxX, metaBoxY, metaBoxWidth, metaBoxHeight, 3, 3, "FD");

  // Title Banner inside Box
  doc.setFillColor(15, 23, 42);
  doc.roundedRect(metaBoxX, metaBoxY, metaBoxWidth, 17, 3, 3, "F");
  doc.rect(metaBoxX, metaBoxY + 10, metaBoxWidth, 7, "F"); // square bottom corners of top banner

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(251, 191, 36); // Amber-400
  doc.text("WHOLESALE INVOICE", metaBoxX + metaBoxWidth / 2, metaBoxY + 11.5, { align: "center" });

  // Bill No & Date inside Box (Cleanly positioned with ample margin)
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(15, 23, 42);
  doc.text("Bill No:", metaBoxX + 8, metaBoxY + 29);
  doc.text(`${billNo}`, metaBoxX + metaBoxWidth - 8, metaBoxY + 29, { align: "right" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(71, 85, 105);
  doc.text("Date:", metaBoxX + 8, metaBoxY + 41);
  doc.text(`${billDate}`, metaBoxX + metaBoxWidth - 8, metaBoxY + 41, { align: "right" });

  // Header divider line
  const headerBottomY = margin + 68;
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(1);
  doc.line(margin + 10, headerBottomY, pageWidth - margin - 10, headerBottomY);

  // 2. Billed To Party Banner
  const partyY = headerBottomY + 6;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(1);
  doc.rect(margin + 10, partyY, contentWidth - 20, 20, "FD");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(15, 23, 42);
  doc.text(`Billed To Party: ${partyName.toUpperCase()}`, margin + 18, partyY + 13);

  if (phone) {
    doc.text(`Mobile: ${phone}`, pageWidth - margin - 18, partyY + 13, { align: "right" });
  }

  // 3. Build Table Rows
  let totalPcs = 0;
  let totalGross = 0;
  let totalLess = 0;
  let totalNet = 0;
  let totalFine = 0;
  let totalLabour = 0;
  let totalItemAmount = 0;

  const tableBody: any[] = [];

  (bill.items || []).forEach((item: any) => {
    const typePrefix = item.type || "S";
    const desc = `${typePrefix} ${item.description || item.itemName || "Jewellery Item"}`;
    const stamp = item.stamp || "22K";
    const pcs = Number(item.pieces ?? 1);
    const gross = Number(item.grossWeight || item.netWt || 0);
    const less = Number(item.lessWeight || 0);
    const net = Number(item.netWt ?? 0);
    const touch = Number(item.touch || item.tunch || 92.0);
    const wstg = Number(item.wstg || item.wastage || 0);
    const labour = Number(item.labour || 0);
    const effectiveTouch = touch + wstg;
    const fineGold = Number(item.fineGold) || Number((net * (effectiveTouch / 100)).toFixed(3));
    let amt = Number(item.amount || item.total || 0);
    if (amt === 0 && Number(item.rate || 0) > 0) {
      amt = Math.round((fineGold || net) * Number(item.rate) + labour);
    }
    if (amt === 0 && Number(bill.total || 0) > 0 && (bill.items || []).length === 1) {
      amt = Number(bill.total);
    }

    totalPcs += pcs;
    totalGross += gross;
    totalLess += less;
    totalNet += net;
    totalFine += fineGold;
    totalLabour += labour;
    totalItemAmount += amt;

    tableBody.push([
      desc,
      stamp,
      gross > 0 ? gross.toFixed(3) : "-",
      less > 0 ? less.toFixed(3) : "-",
      net > 0 ? net.toFixed(3) : "-",
      touch > 0 ? touch.toFixed(2) : "-",
      wstg > 0 ? wstg.toFixed(2) : "-",
      pcs > 0 ? String(pcs) : "1",
      labour > 0 ? labour.toFixed(2) : "-",
      fineGold > 0 ? fineGold.toFixed(3) : "-",
      amt > 0 ? amt.toFixed(2) : "0.00",
    ]);
  });

  // Items TOTAL Row
  const subtotalAmt = Number(bill.subtotal ?? bill.taxable ?? (totalItemAmount > 0 ? totalItemAmount : bill.total ?? 0));
  const discountAmt = Number(bill.discount || 0);
  const oldGoldAmt = Number(bill.oldGold || 0);
  const roundOffAmt = Number(bill.roundOff || 0);
  const grandTotalAmt = Number(
    bill.total !== undefined && bill.total !== null
      ? bill.total
      : Math.max(0, subtotalAmt - discountAmt - oldGoldAmt + roundOffAmt)
  );

  tableBody.push([
    { content: "TOTAL", colSpan: 2, styles: { fontStyle: "bold", fillColor: [241, 245, 249] } },
    { content: totalGross > 0 ? totalGross.toFixed(3) : "-", styles: { fontStyle: "bold", halign: "right", fillColor: [241, 245, 249] } },
    { content: totalLess > 0 ? totalLess.toFixed(3) : "-", styles: { fontStyle: "bold", halign: "right", fillColor: [241, 245, 249] } },
    { content: totalNet > 0 ? totalNet.toFixed(3) : "-", styles: { fontStyle: "bold", halign: "right", fillColor: [241, 245, 249] } },
    { content: "", styles: { fillColor: [241, 245, 249] } },
    { content: "", styles: { fillColor: [241, 245, 249] } },
    { content: String(totalPcs || 1), styles: { fontStyle: "bold", halign: "center", fillColor: [241, 245, 249] } },
    { content: totalLabour > 0 ? totalLabour.toFixed(2) : "-", styles: { fontStyle: "bold", halign: "right", fillColor: [241, 245, 249] } },
    { content: `G ${totalFine.toFixed(3)}`, styles: { fontStyle: "bold", halign: "right", textColor: [180, 83, 9], fillColor: [241, 245, 249] } },
    { content: totalItemAmount > 0 ? totalItemAmount.toFixed(2) : (grandTotalAmt > 0 ? grandTotalAmt.toFixed(2) : "0.00"), styles: { fontStyle: "bold", halign: "right", fillColor: [241, 245, 249] } },
  ]);

  // Metal Receipts & Gold Bhav Settlements
  const metalReceipts = bill.metalReceipts && Array.isArray(bill.metalReceipts) ? bill.metalReceipts : [];
  metalReceipts.forEach((mr: any) => {
    tableBody.push([
      { content: mr.description || mr.item || (mr.isConvertedFromCash ? `CASH CONVERTED ${mr.metalType || "GOLD"} JAMA @ Rs. ${mr.rate || ""}/g` : "METAL JAMA (RECEIPT)"), colSpan: 2, styles: { fontStyle: "bold", fillColor: [255, 251, 235] } },
      { content: Number(mr.grossWeight || mr.grossWt || 0).toFixed(3), styles: { halign: "right", fillColor: [255, 251, 235] } },
      { content: "", styles: { fillColor: [255, 251, 235] } },
      { content: Number(mr.netWeight || mr.netWt || 0).toFixed(3), styles: { halign: "right", fillColor: [255, 251, 235] } },
      { content: Number(mr.touch || mr.tunch || 0).toFixed(2), styles: { halign: "right", fillColor: [255, 251, 235] } },
      { content: "", styles: { fillColor: [255, 251, 235] } },
      { content: "", styles: { fillColor: [255, 251, 235] } },
      { content: "", styles: { fillColor: [255, 251, 235] } },
      { content: `-${Number(mr.fineGold || 0).toFixed(3)}`, styles: { fontStyle: "bold", halign: "right", textColor: [180, 83, 9], fillColor: [255, 251, 235] } },
      { content: Number(mr.amount || 0) > 0 ? Number(mr.amount).toFixed(2) : "-", styles: { halign: "right", fillColor: [255, 251, 235] } },
    ]);
  });

  const goldBhavs = bill.goldBhavs && Array.isArray(bill.goldBhavs) ? bill.goldBhavs : [];
  goldBhavs.forEach((gb: any) => {
    tableBody.push([
      { content: gb.description || `P.GOLD BHAV @${gb.rate || ""}`, colSpan: 9, styles: { fontStyle: "bold", fillColor: [255, 251, 235] } },
      { content: Number(gb.fineGold || 0).toFixed(3), styles: { halign: "right", fillColor: [255, 251, 235] } },
      { content: `-${Number(gb.amount || 0).toFixed(2)}`, styles: { fontStyle: "bold", halign: "right", textColor: [190, 18, 60], fillColor: [255, 251, 235] } },
    ]);
  });

  // Deductions
  if (discountAmt > 0) {
    tableBody.push([
      { content: "Less Discount (-)", colSpan: 10, styles: { fontStyle: "bold", halign: "right", fillColor: [255, 241, 242] } },
      { content: `-${discountAmt.toFixed(2)}`, styles: { fontStyle: "bold", halign: "right", textColor: [190, 18, 60], fillColor: [255, 241, 242] } },
    ]);
  }
  if (oldGoldAmt > 0) {
    tableBody.push([
      { content: "Less Old Gold Return (-)", colSpan: 10, styles: { fontStyle: "bold", halign: "right", fillColor: [255, 241, 242] } },
      { content: `-${oldGoldAmt.toFixed(2)}`, styles: { fontStyle: "bold", halign: "right", textColor: [190, 18, 60], fillColor: [255, 241, 242] } },
    ]);
  }
  if (roundOffAmt !== 0) {
    tableBody.push([
      { content: "Round Off (+/-)", colSpan: 10, styles: { fontStyle: "bold", halign: "right" } },
      { content: roundOffAmt > 0 ? `+${roundOffAmt.toFixed(2)}` : roundOffAmt.toFixed(2), styles: { fontStyle: "bold", halign: "right" } },
    ]);
  }

  // Grand Total Row
  tableBody.push([
    {
      content: grandTotalAmt > 0 ? "GRAND TOTAL (INVOICE AMOUNT)" : "GRAND TOTAL (PURE METAL WEIGHT)",
      colSpan: 9,
      styles: { fontStyle: "bold", halign: "right", fillColor: [248, 250, 252] },
    },
    {
      content: `G ${totalFine.toFixed(3)}`,
      styles: { fontStyle: "bold", halign: "right", textColor: [180, 83, 9], fillColor: [248, 250, 252] },
    },
    {
      content: grandTotalAmt > 0 ? `Rs. ${grandTotalAmt.toFixed(2)}` : `${totalFine.toFixed(3)}g Fine`,
      styles: { fontStyle: "bold", halign: "right", textColor: [15, 23, 42], fillColor: [248, 250, 252] },
    },
  ]);

  // Payment Received
  const cashAmt = Number(bill.cashAmount || 0);
  const onlineAmt = Number(bill.onlineAmount || 0);
  const onlineType = bill.onlineType || "UPI";
  const paidAmt = cashAmt + onlineAmt;
  const balanceDueAmt =
    bill.balanceDue !== undefined && bill.balanceDue !== null ? Number(bill.balanceDue) : Math.max(0, grandTotalAmt - paidAmt);

  const totalMetalPaidFine = metalReceipts.reduce((sum: number, mr: any) => {
    return sum + (Number(mr.fineGold || mr.fineWeight || mr.fine || 0) || (Number(mr.grossWeight || mr.grossWt || mr.netWeight || mr.netWt || 0) * (Number(mr.touch || mr.tunch || 100) / 100)));
  }, 0);
  const metalFineDue = Math.max(0, totalFine - totalMetalPaidFine);

  const paymentDesc =
    paidAmt > 0 || totalMetalPaidFine > 0
      ? `PAYMENT RECEIVED (PAID): ${cashAmt > 0 ? `Cash: Rs. ${cashAmt.toFixed(2)} ` : ""}${onlineAmt > 0 ? `${onlineType}: Rs. ${onlineAmt.toFixed(2)} ` : ""}${totalMetalPaidFine > 0 ? `Metal: ${totalMetalPaidFine.toFixed(3)}g Fine` : ""}`
      : "PAYMENT RECEIVED (PAID): No advance payment recorded";

  const isFullySettled = grandTotalAmt > 0 ? balanceDueAmt <= 0 : metalFineDue <= 0.0005;
  const isPartiallyPaid = grandTotalAmt > 0 ? (paidAmt > 0 && balanceDueAmt > 0) : (totalMetalPaidFine > 0 && metalFineDue > 0.0005);

  tableBody.push([
    {
      content: paymentDesc,
      colSpan: 9,
      styles: { fontStyle: "bold", halign: "right", fillColor: [236, 253, 245], textColor: [4, 120, 87] },
    },
    {
      content: isFullySettled ? "PAID" : isPartiallyPaid ? "PARTIAL" : "NIL",
      styles: { fontStyle: "bold", halign: "right", fillColor: [236, 253, 245], textColor: [4, 120, 87] },
    },
    {
      content: paidAmt > 0 ? `Rs. ${paidAmt.toFixed(2)}` : totalMetalPaidFine > 0 ? `${totalMetalPaidFine.toFixed(3)}g Fine` : "Rs. 0.00",
      styles: { fontStyle: "bold", halign: "right", fillColor: [236, 253, 245], textColor: [4, 120, 87] },
    },
  ]);

  // Balance Due / Metal Due
  tableBody.push([
    {
      content:
        grandTotalAmt > 0
          ? balanceDueAmt > 0
            ? "BALANCE DUE (PENDING AMOUNT)"
            : "BALANCE DUE (STATUS: FULLY SETTLED)"
          : metalFineDue <= 0.0005
            ? "METAL SETTLED (FULLY PAID)"
            : "METAL DUE (PENDING PURE GOLD FINE)",
      colSpan: 9,
      styles: {
        fontStyle: "bold",
        halign: "right",
        fillColor: grandTotalAmt > 0 ? (balanceDueAmt > 0 ? [255, 241, 242] : [240, 253, 244]) : (metalFineDue > 0.0005 ? [255, 251, 235] : [240, 253, 244]),
        textColor: grandTotalAmt > 0 ? (balanceDueAmt > 0 ? [185, 28, 28] : [21, 128, 61]) : (metalFineDue > 0.0005 ? [180, 83, 9] : [21, 128, 61]),
      },
    },
    {
      content: grandTotalAmt > 0 ? (balanceDueAmt > 0 ? "DUE" : "PAID") : (metalFineDue <= 0.0005 ? "PAID" : totalMetalPaidFine > 0 ? "PARTIAL" : "METAL DUE"),
      styles: {
        fontStyle: "bold",
        halign: "right",
        fillColor: grandTotalAmt > 0 ? (balanceDueAmt > 0 ? [255, 241, 242] : [240, 253, 244]) : (metalFineDue > 0.0005 ? [255, 251, 235] : [240, 253, 244]),
        textColor: grandTotalAmt > 0 ? (balanceDueAmt > 0 ? [185, 28, 28] : [21, 128, 61]) : (metalFineDue > 0.0005 ? [180, 83, 9] : [21, 128, 61]),
      },
    },
    {
      content: grandTotalAmt > 0 ? `Rs. ${balanceDueAmt.toFixed(2)}` : (metalFineDue <= 0.0005 ? "0.000g (Settled)" : `G ${metalFineDue.toFixed(3)}`),
      styles: {
        fontStyle: "bold",
        halign: "right",
        fillColor: grandTotalAmt > 0 ? (balanceDueAmt > 0 ? [255, 241, 242] : [240, 253, 244]) : (metalFineDue > 0.0005 ? [255, 251, 235] : [240, 253, 244]),
        textColor: grandTotalAmt > 0 ? (balanceDueAmt > 0 ? [185, 28, 28] : [21, 128, 61]) : (metalFineDue > 0.0005 ? [180, 83, 9] : [21, 128, 61]),
      },
    },
  ]);

  // 4. Render Table with autoTable
  autoTable(doc, {
    startY: partyY + 26,
    margin: { left: margin + 10, right: margin + 10 },
    head: [
      [
        { content: "Description", styles: { halign: "left" } },
        { content: "Stamp", styles: { halign: "center" } },
        { content: "G. Wt.", styles: { halign: "right" } },
        { content: "Less Wt.", styles: { halign: "right" } },
        { content: "Net Wt.", styles: { halign: "right" } },
        { content: "Tunch", styles: { halign: "right" } },
        { content: "Wstg", styles: { halign: "right" } },
        { content: "Pcs", styles: { halign: "center" } },
        { content: "Labour", styles: { halign: "right" } },
        { content: "Gold", styles: { halign: "right" } },
        { content: "Amount", styles: { halign: "right" } },
      ],
    ],
    body: tableBody,
    theme: "grid",
    headStyles: {
      fillColor: [15, 23, 42], // Slate-900
      textColor: [255, 255, 255],
      fontSize: 7.5,
      fontStyle: "bold",
      cellPadding: 4,
    },
    bodyStyles: {
      textColor: [15, 23, 42],
      fontSize: 7.2,
      cellPadding: 3.2,
    },
    styles: {
      lineColor: [15, 23, 42],
      lineWidth: 0.5,
    },
    columnStyles: {
      0: { cellWidth: "auto" },
      1: { cellWidth: 35, halign: "center" },
      2: { cellWidth: 40, halign: "right" },
      3: { cellWidth: 36, halign: "right" },
      4: { cellWidth: 40, halign: "right" },
      5: { cellWidth: 34, halign: "right" },
      6: { cellWidth: 30, halign: "right" },
      7: { cellWidth: 24, halign: "center" },
      8: { cellWidth: 34, halign: "right" },
      9: { cellWidth: 44, halign: "right" },
      10: { cellWidth: 48, halign: "right" },
    },
  });

  const finalY = (doc as any).lastAutoTable.finalY + 12;

  // 5. Summary KPI Cards
  const cardWidth = (contentWidth - 20 - 16) / 3;
  const cardHeight = 36;
  const cardY = finalY;

  if (cardY + cardHeight + 80 < pageHeight - margin) {
    // Card 1: Total Bill
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(margin + 10, cardY, cardWidth, cardHeight, 3, 3, "FD");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    doc.text("TOTAL BILL AMOUNT", margin + 10 + cardWidth / 2, cardY + 11, { align: "center" });
    doc.setFontSize(10);
    doc.setTextColor(15, 23, 42);
    doc.text(`Rs. ${grandTotalAmt.toFixed(2)}`, margin + 10 + cardWidth / 2, cardY + 23, { align: "center" });
    doc.setFontSize(7);
    doc.setTextColor(180, 83, 9);
    doc.text(`Fine: ${totalFine.toFixed(3)} g`, margin + 10 + cardWidth / 2, cardY + 32, { align: "center" });

    // Card 2: Amount Paid
    doc.setFillColor(236, 253, 245);
    doc.setDrawColor(167, 243, 208);
    doc.roundedRect(margin + 10 + cardWidth + 8, cardY, cardWidth, cardHeight, 3, 3, "FD");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7);
    doc.setTextColor(4, 120, 87);
    doc.text("AMOUNT PAID", margin + 10 + cardWidth + 8 + cardWidth / 2, cardY + 11, { align: "center" });
    doc.setFontSize(10);
    doc.setTextColor(4, 120, 87);
    doc.text(
      paidAmt > 0 && totalMetalPaidFine > 0
        ? `Rs. ${paidAmt.toFixed(2)} + ${totalMetalPaidFine.toFixed(3)}g`
        : paidAmt > 0
          ? `Rs. ${paidAmt.toFixed(2)}`
          : totalMetalPaidFine > 0
            ? `${totalMetalPaidFine.toFixed(3)} g Fine`
            : `Rs. 0.00`,
      margin + 10 + cardWidth + 8 + cardWidth / 2,
      cardY + 23,
      { align: "center" }
    );
    doc.setFontSize(7);
    doc.setTextColor(5, 150, 105);
    doc.text(
      totalMetalPaidFine > 0 && paidAmt > 0
        ? "Cash/Online + Metal Paid"
        : totalMetalPaidFine > 0
          ? "Metal Paid (Jama)"
          : paidAmt > 0
            ? "Payment Received"
            : "Rs. 0 Paid",
      margin + 10 + cardWidth + 8 + cardWidth / 2,
      cardY + 32,
      { align: "center" }
    );

    // Card 3: Due / Fine Due
    const isDue = grandTotalAmt > 0 ? balanceDueAmt > 0 : metalFineDue > 0.0005;
    if (isDue) {
      doc.setFillColor(255, 251, 235);
      doc.setDrawColor(253, 230, 138);
    } else {
      doc.setFillColor(236, 253, 245);
      doc.setDrawColor(167, 243, 208);
    }
    doc.roundedRect(margin + 10 + (cardWidth + 8) * 2, cardY, cardWidth, cardHeight, 3, 3, "FD");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7);
    if (isDue) {
      doc.setTextColor(180, 83, 9);
    } else {
      doc.setTextColor(4, 120, 87);
    }
    doc.text(grandTotalAmt === 0 && totalFine > 0 ? (metalFineDue <= 0.0005 ? "FINE GOLD SETTLED" : "FINE GOLD DUE") : "BALANCE DUE", margin + 10 + (cardWidth + 8) * 2 + cardWidth / 2, cardY + 11, { align: "center" });
    doc.setFontSize(10);
    doc.text(grandTotalAmt === 0 && totalFine > 0 ? (metalFineDue <= 0.0005 ? "0.000 g" : `${metalFineDue.toFixed(3)} g`) : `Rs. ${balanceDueAmt.toFixed(2)}`, margin + 10 + (cardWidth + 8) * 2 + cardWidth / 2, cardY + 23, { align: "center" });
    doc.setFontSize(7);
    doc.text(isDue ? (totalMetalPaidFine > 0 ? "Partially Settled" : "Pending Settlement") : "Fully Settled", margin + 10 + (cardWidth + 8) * 2 + cardWidth / 2, cardY + 32, { align: "center" });
  }

  // 6. Terms & Conditions + Authorized Signatory
  const footerY = Math.max(cardY + cardHeight + 14, pageHeight - margin - 75);

  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.5);
  doc.line(margin + 10, footerY, pageWidth - margin - 10, footerY);

  // Terms
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(15, 23, 42);
  doc.text("TERMS & CONDITIONS:", margin + 12, footerY + 10);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(6.8);
  doc.setTextColor(71, 85, 105);
  doc.text("1. Goods once sold will not be taken back without original tax invoice.", margin + 12, footerY + 18);
  doc.text("2. 100% BIS 916 Hallmarked Gold & Jewellery Authenticity Guarantee.", margin + 12, footerY + 26);
  doc.text("3. Making charges non-refundable on product exchanges.", margin + 12, footerY + 34);
  doc.text("4. Subject to Rajkot (Gujarat) jurisdiction only.", margin + 12, footerY + 42);

  // Signatory
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(15, 23, 42);
  doc.text("For ANKIT JEWELLERS", pageWidth - margin - 80, footerY + 10, { align: "center" });

  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(1);
  doc.line(pageWidth - margin - 140, footerY + 40, pageWidth - margin - 20, footerY + 40);

  doc.setFontSize(7.5);
  doc.text("Authorized Signatory", pageWidth - margin - 80, footerY + 49, { align: "center" });

  // Thank You Bottom Note
  doc.setFont("helvetica", "italic");
  doc.setFontSize(7);
  doc.setTextColor(148, 163, 184);
  doc.text("Thank you for your business! Ankit Jewellers - B2B Jewellery Manufacturers.", pageWidth / 2, pageHeight - margin - 6, { align: "center" });

  // Save / Trigger Download
  const cleanParty = partyName.replace(/[^a-zA-Z0-9_-]/g, "_");
  const fileName = `Invoice_${billNo}_${cleanParty}.pdf`;
  doc.save(fileName);
}
