import { decNum, formatIsoDate } from "./decimal";

export function serializeCustomer(c: any) {
  if (!c) return null;
  const outstanding = decNum(c.outstanding);
  const goldBalance = decNum(c.goldBalance);
  const silverBalance = decNum(c.silverBalance);
  return {
    ...c,
    _id: c.id,
    credit: decNum(c.credit),
    creditLimit: decNum(c.creditLimit),
    outstanding,
    goldBalance,
    silverBalance,
    totalSales: decNum(c.totalSales),
    totalPurchases: decNum(c.totalPurchases),
    totalJama: decNum(c.totalJama),
    totalDiya: decNum(c.totalDiya),
    totalGoldReceived: decNum(c.totalGoldReceived),
    totalGoldIssued: decNum(c.totalGoldIssued),
    totalSilverReceived: decNum(c.totalSilverReceived),
    totalSilverIssued: decNum(c.totalSilverIssued),
    advanceBalance: decNum(c.advanceBalance),
    openingBalance: {
      goldFine: decNum(c.openingGoldFine),
      goldFineType: c.openingGoldFineType || "Dr",
      silverFine: decNum(c.openingSilverFine),
      silverFineType: c.openingSilverFineType || "Dr",
      amount: decNum(c.openingAmount),
      amountType: c.openingAmountType || "Dr",
      balDate: formatIsoDate(c.openingBalDate),
      profitPercent: decNum(c.openingProfitPercent),
    },
    runningBalance: {
      goldFine: goldBalance,
      silverFine: silverBalance,
      amount: outstanding,
    },
  };
}

export function serializeSupplier(s: any) {
  if (!s) return null;
  return {
    ...s,
    _id: s.id,
    outstanding: decNum(s.outstanding),
    openingCash: decNum(s.openingCash),
    fineGoldBalance: decNum(s.fineGoldBalance),
    openingGold: decNum(s.openingGold),
    silverFineBalance: decNum(s.silverFineBalance),
    silverFineOpening: decNum(s.silverFineOpening),
    balDate: formatIsoDate(s.balDate),
    profitPercent: decNum(s.profitPercent),
    openingBalance: {
      goldFine: decNum(s.openingGold),
      goldFineType: s.openingGoldType || "Dr",
      silverFine: decNum(s.silverFineOpening),
      silverFineType: s.silverFineType || "Dr",
      amount: decNum(s.openingCash),
      amountType: s.openingCashType || "Dr",
      balDate: formatIsoDate(s.balDate),
      profitPercent: decNum(s.profitPercent),
    },
  };
}

export function serializeKarigar(k: any) {
  if (!k) return null;
  const fineGoldKhata = decNum(k.fineGoldKhata);
  const silverFineKhata = decNum(k.silverFineKhata);
  const diamondKhataCarats = decNum(k.diamondKhataCarats);
  const cashKhataBalance = decNum(k.cashKhataBalance);

  return {
    ...k,
    _id: k.id,
    goldIssued: decNum(k.goldIssued),
    goldReturned: decNum(k.goldReturned),
    jobMaterialBalance: decNum(k.jobMaterialBalance),
    fineGoldKhata,
    silverFineKhata,
    diamondKhataCarats,
    cashKhataBalance,
    fineGoldBalance: fineGoldKhata,
    silverFineBalance: silverFineKhata,
    diamondBalance: diamondKhataCarats,
    diamondPcs: Number(k.diamondKhataPcs || 0),
    cashBalance: cashKhataBalance,
    openingFineGold: decNum(k.openingFineGold),
    openingCash: decNum(k.openingCash),
    balDate: formatIsoDate(k.balDate),
    labourRates: {
      castingRatePerGm: decNum(k.castingRatePerGm, 2.0),
      settingRatePerPc: decNum(k.settingRatePerPc, 15.0),
      polishingRatePerGm: decNum(k.polishingRatePerGm, 1.0),
    },
  };
}

export function serializeInventoryLot(l: any) {
  if (!l) return null;
  return {
    ...l,
    _id: l.id,
    gstRate: decNum(l.gstRate),
    tunch: decNum(l.tunch),
    wstg: decNum(l.wstg),
    goldFineWeight: decNum(l.goldFineWeight),
    silverFineWeight: decNum(l.silverFineWeight),
    grossWeight: decNum(l.grossWeight),
    weight: decNum(l.weight),
    lessWeight: decNum(l.lessWeight),
    stoneWeight: decNum(l.stoneWeight),
    makingCharge: decNum(l.makingCharge),
    ratePerGram: decNum(l.ratePerGram),
    labourRate: decNum(l.labourRate),
    otherCharges: decNum(l.otherCharges),
    allowedLossPercent: decNum(l.allowedLossPercent),
    polishPercent: decNum(l.polishPercent),
    openingGrossWeight: decNum(l.openingGrossWeight),
    openingNetWeight: decNum(l.openingNetWeight),
    openingValue: decNum(l.openingValue),
    currentGrossWeight: decNum(l.currentGrossWeight),
    currentNetWeight: decNum(l.currentNetWeight),
    currentStockValue: decNum(l.currentStockValue),
    minimumStock: decNum(l.minimumStock),
    maximumStock: decNum(l.maximumStock),
  };
}

export function serializeStockMovement(m: any) {
  if (!m) return null;
  return {
    ...m,
    _id: m.id,
    productId: m.lotId,
    grossWeightIn: decNum(m.grossWeightIn),
    grossWeightOut: decNum(m.grossWeightOut),
    netWeightIn: decNum(m.netWeightIn),
    netWeightOut: decNum(m.netWeightOut),
    stoneWeightIn: decNum(m.stoneWeightIn),
    stoneWeightOut: decNum(m.stoneWeightOut),
    tunch: m.tunch !== null && m.tunch !== undefined ? decNum(m.tunch) : undefined,
    goldFineWeight: m.goldFineWeight !== null && m.goldFineWeight !== undefined ? decNum(m.goldFineWeight) : undefined,
    rate: decNum(m.rate),
    unitCost: decNum(m.unitCost),
    totalValue: decNum(m.totalValue),
  };
}

export function serializeStockAdjustment(a: any) {
  if (!a) return null;
  return {
    ...a,
    _id: a.id,
    productId: a.lotId,
    systemGrossWeight: decNum(a.systemGrossWeight),
    physicalGrossWeight: decNum(a.physicalGrossWeight),
    grossWeightDiff: decNum(a.grossWeightDiff),
    systemNetWeight: decNum(a.systemNetWeight),
    physicalNetWeight: decNum(a.physicalNetWeight),
    netWeightDiff: decNum(a.netWeightDiff),
    unitCost: decNum(a.unitCost),
    totalValueDiff: decNum(a.totalValueDiff),
  };
}

export function serializeStockTransfer(t: any) {
  if (!t) return null;
  return {
    ...t,
    _id: t.id,
    totalGrossWeight: decNum(t.totalGrossWeight),
    totalNetWeight: decNum(t.totalNetWeight),
    totalValue: decNum(t.totalValue),
    items: (t.items || []).map((it: any) => ({
      ...it,
      _id: it.id,
      productId: it.lotId,
      grossWeight: decNum(it.grossWeight),
      netWeight: decNum(it.netWeight),
      unitCost: decNum(it.unitCost),
      totalValue: decNum(it.totalValue),
    })),
  };
}

export function serializeInvoice(inv: any) {
  if (!inv) return null;
  const settlements: any[] = inv.settlements || [];
  const byCategory = (cat: string) =>
    settlements
      .filter((s) => s.settlementCategory === cat)
      .map((s) => ({
        ...(typeof s.rawData === "object" && s.rawData ? s.rawData : {}),
        _id: s.id,
        id: s.id,
        metalType: s.metalType,
        item: s.item,
        grossWeight: decNum(s.grossWeight),
        netWeight: decNum(s.netWeight),
        touch: decNum(s.touch),
        tunch: decNum(s.touch),
        wstg: decNum(s.wstg),
        fineWeight: decNum(s.fineWeight),
        fineGold: decNum(s.fineGold),
        fineSilver: decNum(s.fineSilver),
        fine: decNum(s.fineWeight),
        rate: decNum(s.rate),
        amount: decNum(s.amount),
        value: decNum(s.amount),
        vno: s.vno,
        date: s.settlementDate,
        isConvertedFromCash: s.isConvertedFromCash,
        remarks: s.remarks,
      }));

  const extra = (typeof inv.extraMetadata === "object" && inv.extraMetadata) || {};

  return {
    ...extra,
    ...inv,
    _id: inv.id,
    date: formatIsoDate(inv.date),
    taxable: decNum(inv.taxable),
    subtotal: decNum(inv.subtotal),
    discount: decNum(inv.discount),
    oldGold: decNum(inv.oldGold),
    roundOff: decNum(inv.roundOff),
    gst: decNum(inv.gst),
    total: decNum(inv.total),
    cashAmount: decNum(inv.cashAmount),
    onlineAmount: decNum(inv.onlineAmount),
    todayMetalRate: decNum(inv.todayMetalRate),
    balanceDue: decNum(inv.balanceDue),
    addSundryAmount: decNum(inv.addSundryAmount),
    lessSundryAmount: decNum(inv.lessSundryAmount),
    rateDiffSundryAmount: decNum(inv.rateDiffSundryAmount),
    roundOffSundryAmount: decNum(inv.roundOffSundryAmount),
    items: (inv.items || []).map((it: any) => ({
      ...(typeof it.rawData === "object" && it.rawData ? it.rawData : {}),
      _id: it.id,
      id: it.id,
      type: it.lineType || "S",
      lotId: it.lotId || it.lotCode || "",
      lot: it.lotCode || "",
      itemName: it.itemName,
      description: it.description || it.itemName,
      stamp: it.stamp,
      unit: it.unit,
      pieces: it.pieces,
      grossWeight: decNum(it.grossWeight),
      lessWeight: decNum(it.lessWeight),
      netWt: decNum(it.netWeight),
      netWeight: decNum(it.netWeight),
      touch: decNum(it.tunch),
      tunch: decNum(it.tunch),
      wstg: decNum(it.wstg),
      fineGold: decNum(it.fineGold),
      fine: decNum(it.fineGold),
      rate: decNum(it.rate),
      labourRate: decNum(it.labourRate),
      labourOn: it.labourOn,
      otherCharges: decNum(it.otherCharges),
      amount: decNum(it.amount),
      remark: it.remark,
    })),
    metalReceipts: byCategory("METAL_RECEIPT"),
    metalPaids: byCategory("METAL_PAID"),
    goldBhavs: byCategory("GOLD_BHAV"),
    silvBhavs: byCategory("SILVER_BHAV"),
    receipts: byCategory("RECEIPT"),
    payments: byCategory("PAYMENT"),
    adjustments: byCategory("ADJUSTMENT"),
    balAdjustments: byCategory("BAL_ADJUSTMENT"),
    commisions: byCategory("COMMISSION"),
  };
}

export function serializePurchaseOrder(po: any) {
  if (!po) return null;
  const settlements: any[] = po.metalSettlements || [];
  return {
    ...po,
    _id: po.id,
    date: formatIsoDate(po.date),
    weight: decNum(po.weight),
    fineGoldWeight: decNum(po.fineGoldWeight),
    issuedWeight: decNum(po.issuedWeight),
    remainingWeight: decNum(po.remainingWeight),
    rate: decNum(po.rate),
    amount: decNum(po.amount),
    previousBalance: decNum(po.previousBalance),
    closingBalance: decNum(po.closingBalance),
    paidAmount: decNum(po.paidAmount),
    pendingAmount: decNum(po.pendingAmount),
    paymentDetails: {
      paidAmount: decNum(po.paidAmount),
      paymentMode: po.paymentMode,
      paymentAccount: po.paymentAccount,
      paymentRemarks: po.paymentRemarks,
    },
    items: (po.items || []).map((it: any) => ({
      ...it,
      _id: it.id,
      grossWeight: decNum(it.grossWeight),
      lessWeight: decNum(it.lessWeight),
      netWeight: decNum(it.netWeight),
      tunch: decNum(it.tunch),
      wstg: decNum(it.wstg),
      goldFineWeight: decNum(it.goldFineWeight),
      silverFineWeight: decNum(it.silverFineWeight),
      rate: decNum(it.rate),
      labourRate: decNum(it.labourRate),
      otherCharges: decNum(it.otherCharges),
      discountPercent: decNum(it.discountPercent),
      discountAmount: decNum(it.discountAmount),
      total: decNum(it.total),
    })),
    metalPaidDetails: settlements
      .filter((s) => s.settlementCategory === "METAL_PAID")
      .map((s) => ({
        _id: s.id,
        metalType: s.metalType,
        grossWeight: decNum(s.grossWeight),
        tunch: decNum(s.tunch),
        fineWeight: decNum(s.fineWeight),
        rate: decNum(s.rate),
        amount: decNum(s.amount),
        pieces: s.pieces,
        narration: s.narration,
      })),
    goldBhavDetails: settlements
      .filter((s) => s.settlementCategory === "GOLD_BHAV")
      .map((s) => ({
        _id: s.id,
        type: s.bhavType,
        weight: decNum(s.grossWeight),
        tunch: decNum(s.tunch),
        rate: decNum(s.rate),
        value: decNum(s.amount),
        narration: s.narration,
      })),
  };
}

export function serializeJobwork(j: any) {
  if (!j) return null;
  return {
    ...j,
    _id: j.id,
    issueDate: formatIsoDate(j.issueDate),
    fineGoldIssued: decNum(j.fineGoldIssued),
    currentJobMaterialGross: decNum(j.currentJobMaterialGross),
    currentJobMaterialFine: decNum(j.currentJobMaterialFine),
    grossWeight: decNum(j.grossWeight),
    lessWeight: decNum(j.lessWeight),
    netWeight: decNum(j.netWeight),
    touchPurity: decNum(j.touchPurity),
    labourPercentage: decNum(j.labourPercentage),
    fineGoldReturned: decNum(j.fineGoldReturned),
    wastage: decNum(j.wastage),
    pureGoldIssued: decNum(j.pureGoldIssued),
    stage1MetalAdded: decNum(j.stage1MetalAdded),
    stage1Touch: decNum(j.stage1Touch),
    stage1Labour: decNum(j.stage1Labour),
    stage2MetalAdded: decNum(j.stage2MetalAdded),
    stage2Touch: decNum(j.stage2Touch),
    stage2Labour: decNum(j.stage2Labour),
    stage3GramsSubtracted: decNum(j.stage3GramsSubtracted),
    stage3MetalAdded: decNum(j.stage3MetalAdded),
    stage3Touch: decNum(j.stage3Touch),
    stage3Labour: decNum(j.stage3Labour),
    returnedScrapWeight: decNum(j.returnedScrapWeight),
    returnedScrapPurity: decNum(j.returnedScrapPurity),
    originalGoldLeftWithKarigar: decNum(j.originalGoldLeftWithKarigar),
    stages: (j.stages || []).map((s: any) => ({
      ...s,
      _id: s.id,
      receivedWeight: decNum(s.receivedWeight),
      addedWeight: decNum(s.addedWeight),
      subtractedWeight: decNum(s.subtractedWeight),
      lossWeight: decNum(s.lossWeight),
      forwardedWeight: decNum(s.forwardedWeight),
      tunch: decNum(s.tunch),
      fineGoldForwarded: decNum(s.fineGoldForwarded),
      khataImpact: decNum(s.khataImpact),
    })),
    stageChallans: (j.stageChallans || []).map((c: any) => ({
      ...c,
      _id: c.id,
      grossWeightSent: decNum(c.grossWeightSent),
      netWeightSent: decNum(c.netWeightSent),
      touchPurity: decNum(c.touchPurity),
      fineGoldEquivalent: decNum(c.fineGoldEquivalent),
    })),
    stoneDetails: (j.stoneDetails || []).map((st: any) => ({
      ...st,
      _id: st.id,
      weightGms: decNum(st.weightGms),
      stoneRatePerPc: decNum(st.stoneRatePerPc),
      totalStoneAmount: decNum(st.totalStoneAmount),
    })),
  };
}

export function serializeKarigarVoucher(v: any) {
  if (!v) return null;
  return {
    ...v,
    _id: v.id,
    date: formatIsoDate(v.date),
    totalGrossWeight: decNum(v.totalGrossWeight),
    totalLessWeight: decNum(v.totalLessWeight),
    totalNetWeight: decNum(v.totalNetWeight),
    totalDiamondWeight: decNum(v.totalDiamondWeight),
    totalFineGold: decNum(v.totalFineGold),
    totalLabour: decNum(v.totalLabour),
    totalAmount: decNum(v.totalAmount),
    lastBalance: decNum(v.lastBalance),
    netBalance: decNum(v.netBalance),
    openingDiaWeight: decNum(v.openingDiaWeight),
    closingDiaWeight: decNum(v.closingDiaWeight),
    items: (v.items || []).map((it: any) => ({
      ...it,
      _id: it.id,
      sourceLotId: it.sourceLotId || it.sourceLotCode || "",
      grossWeight: decNum(it.grossWeight),
      lessWeight: decNum(it.lessWeight),
      netWeight: decNum(it.netWeight),
      tunch: decNum(it.tunch),
      wastage: decNum(it.wastage),
      rate: decNum(it.rate),
      diamondWeight: decNum(it.diamondWeight),
      labour: decNum(it.labour),
      fineGold: decNum(it.fineGold),
      total: decNum(it.total),
    })),
  };
}

export function serializeKarigarMetalLedger(m: any) {
  if (!m) return null;
  return {
    ...m,
    _id: m.id,
    grossWeight: decNum(m.grossWeight),
    fineWeight: decNum(m.fineWeight),
    tunch: decNum(m.tunch),
    quantity: decNum(m.quantity),
    previousKhataBalance: decNum(m.previousKhataBalance),
    khataBalanceAfter: decNum(m.khataBalanceAfter),
    previousJobMaterialBalance: decNum(m.previousJobMaterialBalance),
    jobMaterialBalanceAfter: decNum(m.jobMaterialBalanceAfter),
  };
}

export function serializeLedgerEntry(e: any) {
  if (!e) return null;
  const extra = (typeof e.extraMetadata === "object" && e.extraMetadata) || {};
  const allocatedIds = Array.isArray(e.invoiceAllocations)
    ? e.invoiceAllocations.map((a: any) => a.invoiceId)
    : extra.allocatedInvoiceIds || [];

  return {
    ...extra,
    ...e,
    _id: e.id,
    date: formatIsoDate(e.date),
    debit: decNum(e.debit),
    credit: decNum(e.credit),
    balance: decNum(e.balance),
    grossWeight: decNum(e.grossWeight),
    purity: decNum(e.purity),
    fineWeight: decNum(e.fineWeight),
    ratePerGram: decNum(e.ratePerGram),
    goldDebit: decNum(e.goldDebit),
    goldCredit: decNum(e.goldCredit),
    goldBalance: decNum(e.goldBalance),
    silverDebit: decNum(e.silverDebit),
    silverCredit: decNum(e.silverCredit),
    silverBalance: decNum(e.silverBalance),
    silverGrossWeight: decNum(e.silverGrossWeight),
    silverNetWeight: decNum(e.silverNetWeight),
    silverFineWeight: decNum(e.silverFineWeight),
    silverTouch: decNum(e.silverTouch),
    silverRate: decNum(e.silverRate),
    allocatedInvoiceIds: allocatedIds,
  };
}

export function serializeUniversalLedgerEntry(u: any) {
  if (!u) return null;
  return {
    ...u,
    _id: u.id,
    grossWeight: decNum(u.grossWeight),
    stoneWeight: decNum(u.stoneWeight),
    netWeight: decNum(u.netWeight),
    purity: decNum(u.purity),
    fineWeight: decNum(u.fineWeight),
    rate: decNum(u.rate),
    amount: decNum(u.amount),
    makingCharge: decNum(u.makingCharge),
    wastage: decNum(u.wastage),
    tax: decNum(u.tax),
    discount: decNum(u.discount),
    totalAmount: decNum(u.totalAmount),
    previousBalanceWeight: decNum(u.previousBalanceWeight),
    inWeight: decNum(u.inWeight),
    outWeight: decNum(u.outWeight),
    balanceWeight: decNum(u.balanceWeight),
    previousBalanceFineWeight: decNum(u.previousBalanceFineWeight),
    inFineWeight: decNum(u.inFineWeight),
    outFineWeight: decNum(u.outFineWeight),
    balanceFineWeight: decNum(u.balanceFineWeight),
    previousBalanceAmount: decNum(u.previousBalanceAmount),
    debitAmount: decNum(u.debitAmount),
    creditAmount: decNum(u.creditAmount),
    balanceAmount: decNum(u.balanceAmount),
  };
}

export function serializeAuditLog(a: any) {
  if (!a) return null;
  return {
    ...a,
    _id: a.id,
    oldValue: a.oldValue ? (typeof a.oldValue === "string" ? a.oldValue : JSON.stringify(a.oldValue)) : "",
    newValue: a.newValue ? (typeof a.newValue === "string" ? a.newValue : JSON.stringify(a.newValue)) : "",
  };
}

export function serializeMetalRate(r: any) {
  if (!r) return null;
  return {
    ...r,
    _id: r.id,
    purity: decNum(r.purity),
    rate: decNum(r.rate),
    change: decNum(r.change),
  };
}

export function serializeStockLocation(loc: any) {
  if (!loc) return null;
  return {
    ...loc,
    _id: loc.id,
  };
}

export function serializeNotification(n: any) {
  if (!n) return null;
  return {
    ...n,
    _id: n.id,
  };
}
