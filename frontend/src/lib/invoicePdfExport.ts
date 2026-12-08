import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

let cachedLogoDataUrl: string | null = null;

async function getLogoDataUrl(): Promise<string | null> {
  if (cachedLogoDataUrl) return cachedLogoDataUrl;
  if (typeof window === "undefined") return null;
  try {
    const res = await fetch(`${window.location.origin}/logo.png`);
    if (!res.ok) return null;
    const blob = await res.blob();
    const dataUrl = await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === "string" ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
    cachedLogoDataUrl = dataUrl;
    return dataUrl;
  } catch {
    return null;
  }
}

export async function downloadInvoicePdf(bill: any) {
  const logoDataUrl = await getLogoDataUrl();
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

  // Left Brand Logo + Information
  let brandTextX = margin + 12;
  if (logoDataUrl) {
    doc.setFillColor(0, 0, 0);
    doc.roundedRect(margin + 12, margin + 12, 46, 46, 4, 4, "F");
    doc.addImage(logoDataUrl, "PNG", margin + 14, margin + 14, 42, 42);
    brandTextX = margin + 66;
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.setTextColor(15, 23, 42);
  doc.text("ANKIT JEWELLERS", brandTextX, margin + 22);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(180, 83, 9); // Amber-700
  doc.text("GOVT. APPROVED BIS HALLMARKED JEWELLERY MANUFACTURERS & WHOLESALER", brandTextX, margin + 34);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105); // Slate-600
  doc.text("301-E Block A, Panchratna, 30, Nagarchi Bakhal, Indore", brandTextX, margin + 46);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(15, 23, 42);
  doc.text("Prop: Ankit & Co.  |  Phone: +91 95161 66101  |  JEWELLARIEFY ERP", brandTextX, margin + 58);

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

  // 2. Billed To Party Banner (with customer snapshot support)
  const snap = bill.customerSnapshot || {};
  const partyCode = snap.code || bill.customerCode || "";
  const addressStr = snap.address || bill.address || "";
  const cityStr = snap.city || bill.city || "";
  const stateStr = snap.state || bill.state || "";
  const gstinStr = snap.gstin || bill.gstin || "";
  const panStr = snap.pan || bill.pan || "";
  const fullAddress = [addressStr, cityStr, stateStr].filter(Boolean).join(", ");

  const hasSubInfo = Boolean(fullAddress || gstinStr || panStr);
  const partyBoxHeight = hasSubInfo ? 30 : 20;
  const partyY = headerBottomY + 6;

  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(1);
  doc.rect(margin + 10, partyY, contentWidth - 20, partyBoxHeight, "FD");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  doc.text(
    `Billed To Party: ${partyName.toUpperCase()}${partyCode ? ` [Code: ${partyCode}]` : ""}`,
    margin + 18,
    partyY + 12
  );

  if (phone) {
    doc.text(`Mobile: ${phone}`, pageWidth - margin - 18, partyY + 12, { align: "right" });
  }

  if (hasSubInfo) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    doc.setTextColor(71, 85, 105);
    const leftText = fullAddress ? `Address: ${fullAddress}` : "";
    const rightDetails = [gstinStr ? `GSTIN: ${gstinStr}` : "", panStr ? `PAN: ${panStr}` : ""].filter(Boolean).join(" | ");
    
    if (leftText) {
      doc.text(leftText.length > 65 ? `${leftText.slice(0, 62)}...` : leftText, margin + 18, partyY + 23);
    }
    if (rightDetails) {
      doc.text(rightDetails, pageWidth - margin - 18, partyY + 23, { align: "right" });
    }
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

  // Running Customer Khata Statements (MR, RECEIPT, S.GOLD BHAV, LB Bal., Cl. Balance)
  const metalReceipts = bill.metalReceipts && Array.isArray(bill.metalReceipts) ? bill.metalReceipts : [];
  metalReceipts.forEach((mr: any) => {
    const netW = Number(mr.netWeight || mr.netWt || mr.grossWeight || mr.grossWt || 0);
    const tch = Number(mr.touch || mr.tunch || 100);
    const fine = Number(mr.fineGold || mr.fineWeight || mr.fine || 0) || Number((netW * (tch / 100)).toFixed(3));
    const mrAmt = Number(mr.amount || 0);
    
    // Format description with conversion rate & amount if available
    const isConverted = mr.isConvertedFromCash || String(mr.item || mr.description || "").toUpperCase().includes("CASH CONVERTED");
    const metal = mr.metalType ? mr.metalType.toUpperCase() : "GOLD";
    let rate = Number(mr.rate || 0);
    let amt = Number(mr.amount || 0);

    if (!rate && mr.remarks) {
      const match = String(mr.remarks).match(/@\s*₹?([0-9,.]+)\s*\/?g?/i);
      if (match && match[1]) {
        rate = Number(match[1].replace(/,/g, ""));
      }
    }
    if (!amt && mr.remarks) {
      const amtMatch = String(mr.remarks).match(/₹\s*([0-9,.]+)/);
      if (amtMatch && amtMatch[1]) {
        amt = Number(amtMatch[1].replace(/,/g, ""));
      }
    }

    let baseDesc = "";
    if (isConverted) {
      if (amt > 0 && rate > 0) {
        baseDesc = `CASH CONVERTED ${metal} JAMA (Rs. ${amt.toLocaleString("en-IN")} @ Rs. ${rate.toLocaleString("en-IN")}/g)`;
      } else if (rate > 0) {
        baseDesc = `CASH CONVERTED ${metal} JAMA @ Rs. ${rate.toLocaleString("en-IN")}/g`;
      } else if (amt > 0) {
        baseDesc = `CASH CONVERTED ${metal} JAMA (Rs. ${amt.toLocaleString("en-IN")})`;
      } else {
        baseDesc = `CASH CONVERTED ${metal} JAMA`;
      }
    } else {
      baseDesc = mr.description || mr.item || "FINE";
      if (rate > 0 && !baseDesc.includes("@")) {
        if (amt > 0) {
          baseDesc = `${baseDesc} (Rs. ${amt.toLocaleString("en-IN")} @ Rs. ${rate.toLocaleString("en-IN")}/g)`;
        } else {
          baseDesc = `${baseDesc} @ Rs. ${rate.toLocaleString("en-IN")}/g`;
        }
      }
    }

    tableBody.push([
      { content: `MR ${baseDesc}`, colSpan: 2, styles: { fontStyle: "bold", fillColor: [255, 251, 235] } },
      { content: Number(mr.grossWeight || mr.grossWt || 0) > 0 ? Number(mr.grossWeight || mr.grossWt).toFixed(3) : "-", styles: { halign: "right", fillColor: [255, 251, 235] } },
      { content: "", styles: { fillColor: [255, 251, 235] } },
      { content: `-${netW.toFixed(3)}`, styles: { fontStyle: "bold", halign: "right", fillColor: [255, 251, 235] } },
      { content: tch.toFixed(2), styles: { halign: "right", fillColor: [255, 251, 235] } },
      { content: "", styles: { fillColor: [255, 251, 235] } },
      { content: "", styles: { fillColor: [255, 251, 235] } },
      { content: "", styles: { fillColor: [255, 251, 235] } },
      { content: `-${fine.toFixed(3)}`, styles: { fontStyle: "bold", halign: "right", textColor: [180, 83, 9], fillColor: [255, 251, 235] } },
      { content: mrAmt > 0 ? `-${mrAmt.toFixed(2)}` : "-", styles: { halign: "right", fillColor: [255, 251, 235] } },
    ]);
  });

  // Cash / Online Payments (RECEIPT)
  const cashAmt = Number(bill.cashAmount || 0);
  const onlineAmt = Number(bill.onlineAmount || 0);
  const onlineType = bill.onlineType || "UPI";
  const paidAmt = cashAmt + onlineAmt;
  if (paidAmt > 0) {
    const rcptDesc = `RECEIPT ${cashAmt > 0 ? `Cash (${partyName})` : ""}${onlineAmt > 0 ? ` ${onlineType} (${partyName})` : ""}`;
    tableBody.push([
      { content: rcptDesc, colSpan: 9, styles: { fontStyle: "bold", fillColor: [236, 253, 245], textColor: [4, 120, 87] } },
      { content: "-", styles: { halign: "right", fillColor: [236, 253, 245] } },
      { content: `-${paidAmt.toFixed(2)}`, styles: { fontStyle: "bold", halign: "right", textColor: [4, 120, 87], fillColor: [236, 253, 245] } },
    ]);
  }

  // Rate Cut / Bhav Kaat (S.GOLD BHAV)
  const goldBhavs = bill.goldBhavs && Array.isArray(bill.goldBhavs) ? bill.goldBhavs : [];
  goldBhavs.forEach((gb: any) => {
    const bhavRate = Number(gb.rate || 0);
    const gbAmt = Number(gb.amount || gb.value || 0);
    const rateLabel = (gbAmt > 0 && bhavRate > 0)
      ? `(Rs. ${gbAmt.toLocaleString("en-IN")} @ Rs. ${bhavRate.toLocaleString("en-IN")}/g)`
      : bhavRate > 0
      ? `@ Rs. ${bhavRate.toLocaleString("en-IN")}/g`
      : (gb.rate ? `@ ${gb.rate}` : "");
    tableBody.push([
      { content: `S.GOLD BHAV ${rateLabel} ${gb.party || partyName}`.trim(), colSpan: 9, styles: { fontStyle: "bold", fillColor: [239, 246, 255], textColor: [29, 78, 216] } },
      { content: `-${Number(gb.fineGold || gb.fine || 0).toFixed(3)}`, styles: { fontStyle: "bold", halign: "right", textColor: [180, 83, 9], fillColor: [239, 246, 255] } },
      { content: `+${Number(gb.amount || gb.value || 0).toFixed(2)}`, styles: { fontStyle: "bold", halign: "right", textColor: [29, 78, 216], fillColor: [239, 246, 255] } },
    ]);
  });

  // Previous Ledger Balance (LB Bal.)
  const balSnapTable = bill.customerBalanceSnapshot || {};
  const prevGold = Number(balSnapTable.previousGold !== undefined ? balSnapTable.previousGold : (bill.previousBalGold || 0));
  const prevCash = Number(balSnapTable.previousCash !== undefined ? balSnapTable.previousCash : (bill.previousBalCash || 0));
  const totalMetalPaidFine = metalReceipts.reduce((sum: number, mr: any) => {
    return sum + (Number(mr.fineGold || mr.fineWeight || mr.fine || 0) || (Number(mr.grossWeight || mr.grossWt || mr.netWeight || mr.netWt || 0) * (Number(mr.touch || mr.tunch || 100) / 100)));
  }, 0);
  const metalFineDue = Math.max(0, totalFine - totalMetalPaidFine);
  const balanceDueAmt = bill.balanceDue !== undefined && bill.balanceDue !== null ? Number(bill.balanceDue) : Math.max(0, grandTotalAmt - paidAmt);
  const closeGold = Number(balSnapTable.closingGold !== undefined ? balSnapTable.closingGold : (prevGold + metalFineDue));
  const closeCash = Number(balSnapTable.closingCash !== undefined ? balSnapTable.closingCash : (prevCash + balanceDueAmt));

  tableBody.push([
    { content: "LB Bal. [Previous Ledger Balance]", colSpan: 9, styles: { fontStyle: "bold", fillColor: [248, 250, 252] } },
    { content: prevGold.toFixed(3), styles: { fontStyle: "bold", halign: "right", fillColor: [248, 250, 252] } },
    { content: prevCash !== 0 ? (prevCash > 0 ? `+${prevCash.toFixed(2)}` : `-${Math.abs(prevCash).toFixed(2)}`) : "-", styles: { fontStyle: "bold", halign: "right", fillColor: [248, 250, 252] } },
  ]);

  // Closing Balance (Cl. Balance)
  tableBody.push([
    { content: "Cl. Balance", colSpan: 9, styles: { fontStyle: "bold", fillColor: [15, 23, 42], textColor: [255, 255, 255] } },
    { content: `${closeGold.toFixed(3)} ${closeGold > 0 ? "Dr." : closeGold < 0 ? "Cr." : ""}`, styles: { fontStyle: "bold", halign: "right", textColor: [251, 191, 36], fillColor: [15, 23, 42] } },
    { content: closeCash !== 0 ? `Rs. ${Math.abs(closeCash).toFixed(2)} ${closeCash > 0 ? "Dr." : "Cr."}` : "Nil", styles: { fontStyle: "bold", halign: "right", textColor: [251, 191, 36], fillColor: [15, 23, 42] } },
  ]);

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

  // 4. Render Table with autoTable
  autoTable(doc, {
    startY: partyY + partyBoxHeight + 6,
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

  // 6. Customer Account Statement & Running Balance Box (Separate from Current Invoice Due)
  const balSnap = bill.customerBalanceSnapshot || {};
  const prevGoldBal = Number(balSnap.previousGold !== undefined ? balSnap.previousGold : (bill.previousBalGold || 0));
  const prevCashBal = Number(balSnap.previousCash !== undefined ? balSnap.previousCash : 0);
  const closingGoldBal = Number(balSnap.closingGold !== undefined ? balSnap.closingGold : (prevGoldBal + totalFine - totalMetalPaidFine));
  const closingCashBal = Number(balSnap.closingCash !== undefined ? balSnap.closingCash : (prevCashBal + (grandTotalAmt - paidAmt)));

  const khataBoxY = cardY + cardHeight + 8;
  const khataBoxHeight = 32;

  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.8);
  doc.roundedRect(margin + 10, khataBoxY, contentWidth - 20, khataBoxHeight, 2, 2, "FD");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(7);
  doc.setTextColor(15, 23, 42);
  doc.text("CUSTOMER ACCOUNT STATEMENT (RUNNING BALANCE PROJECTION):", margin + 16, khataBoxY + 9);

  doc.setFontSize(6.5);
  const colW = (contentWidth - 20 - 12) / 4;
  const c1 = margin + 16;
  const c2 = c1 + colW;
  const c3 = c2 + colW;
  const c4 = c3 + colW;

  // Col 1: Previous Balance
  doc.setFont("helvetica", "normal");
  doc.setTextColor(71, 85, 105);
  doc.text("Previous Balance:", c1, khataBoxY + 18);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(15, 23, 42);
  doc.text(`Gold: ${prevGoldBal.toFixed(3)}g | Cash: Rs. ${prevCashBal.toFixed(2)}`, c1, khataBoxY + 26);

  // Col 2: Current Invoice (+)
  doc.setFont("helvetica", "normal");
  doc.setTextColor(71, 85, 105);
  doc.text("Current Invoice (+):", c2, khataBoxY + 18);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(180, 83, 9);
  doc.text(`Gold: +${totalFine.toFixed(3)}g | Cash: +Rs. ${grandTotalAmt.toFixed(2)}`, c2, khataBoxY + 26);

  // Col 3: Payment / Jama (-)
  doc.setFont("helvetica", "normal");
  doc.setTextColor(71, 85, 105);
  doc.text("Receipts / Jama (-):", c3, khataBoxY + 18);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(4, 120, 87);
  doc.text(`Gold: -${totalMetalPaidFine.toFixed(3)}g | Cash: -Rs. ${paidAmt.toFixed(2)}`, c3, khataBoxY + 26);

  // Col 4: Closing Balance (=)
  doc.setFont("helvetica", "bold");
  doc.setTextColor(15, 23, 42);
  doc.text("CLOSING BALANCE (=):", c4, khataBoxY + 18);
  doc.setTextColor(closingGoldBal > 0.0005 ? 180 : 4, closingGoldBal > 0.0005 ? 83 : 120, closingGoldBal > 0.0005 ? 9 : 87);
  doc.text(`Gold: ${closingGoldBal.toFixed(3)}g Lena | Cash: Rs. ${closingCashBal.toFixed(2)}`, c4, khataBoxY + 26);

  // 7. Terms & Conditions + Authorized Signatory
  const footerY = Math.max(khataBoxY + khataBoxHeight + 8, pageHeight - margin - 72);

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
