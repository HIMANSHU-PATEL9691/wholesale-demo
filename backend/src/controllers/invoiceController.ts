import { Request, Response } from "express";
import { Prisma } from "@prisma/client";
import { prisma, DbClient } from "../config/prisma";
import { getRequestTenantId } from "../middleware/authMiddleware";
import { BootstrapService } from "../services/BootstrapService";
import { InventoryService } from "../services/InventoryService";
import { LedgerService } from "../services/LedgerService";
import { SequenceService } from "../services/SequenceService";
import { CustomerLedgerPostingService } from "../services/CustomerLedgerPostingService";
import { recalculateCustomerTotals } from "./customerController";
import {
  isUuid,
  toDec,
  decNum,
  roundCash,
  roundMetal,
  roundPurity,
  addDec,
  subDec,
  mulDec,
  divDec,
  maxDec,
  calcFineWeight,
  parseSafeDate,
} from "../utils/decimal";
import { serializeInvoice } from "../utils/serializer";

async function findMatchingLot(tenantId: string, item: any, tx: DbClient) {
  const queryId = String(item.lotId || item.lot || item.productId || "").trim();
  const queryName = String(item.itemName || item.description || "").trim();

  if (queryId) {
    if (isUuid(queryId)) {
      const byUuid = await tx.inventoryLot.findFirst({ where: { id: queryId, tenantId } });
      if (byUuid) return byUuid;
    }
    const byCode = await tx.inventoryLot.findFirst({
      where: {
        tenantId,
        OR: [{ lot: queryId }, { sku: queryId }, { barcode: queryId }],
      },
    });
    if (byCode) return byCode;
  }

  if (queryName) {
    return tx.inventoryLot.findFirst({
      where: {
        tenantId,
        OR: [
          { itemName: { equals: queryName, mode: "insensitive" } },
          { metal: { equals: queryName, mode: "insensitive" } },
          { lot: { equals: queryName, mode: "insensitive" } },
        ],
      },
    });
  }

  return null;
}

function buildSettlementInputs(body: any) {
  const list: Array<{
    settlementCategory: string;
    metalType: string;
    item: string;
    grossWeight: Prisma.Decimal;
    netWeight: Prisma.Decimal;
    touch: Prisma.Decimal;
    wstg: Prisma.Decimal;
    fineWeight: Prisma.Decimal;
    fineGold: Prisma.Decimal;
    fineSilver: Prisma.Decimal;
    rate: Prisma.Decimal;
    amount: Prisma.Decimal;
    vno: string;
    settlementDate: string;
    isConvertedFromCash: boolean;
    remarks: string;
    rawData: any;
  }> = [];

  const mappings: Array<[string, string]> = [
    ["metalReceipts", "METAL_RECEIPT"],
    ["metalPaids", "METAL_PAID"],
    ["goldBhavs", "GOLD_BHAV"],
    ["silvBhavs", "SILVER_BHAV"],
    ["receipts", "RECEIPT"],
    ["payments", "PAYMENT"],
    ["adjustments", "ADJUSTMENT"],
    ["balAdjustments", "BAL_ADJUSTMENT"],
    ["commisions", "COMMISSION"],
  ];

  for (const [key, category] of mappings) {
    const arr = Array.isArray(body[key]) ? body[key] : [];
    for (const row of arr) {
      const isSilv =
        category === "SILVER_BHAV" ||
        String(row.metalType || row.item || row.unit || "").toLowerCase().includes("silv");
      const fine = roundMetal(row.fineWeight ?? row.fine ?? row.fineGold ?? row.fineSilver ?? 0);
      list.push({
        settlementCategory: category,
        metalType: String(row.metalType || (isSilv ? "Silver" : "Gold")),
        item: String(row.item || row.name || row.description || ""),
        grossWeight: roundMetal(row.grossWeight ?? row.grWt ?? 0),
        netWeight: roundMetal(row.netWeight ?? row.netWt ?? 0),
        touch: roundPurity(row.touch ?? row.tunch ?? 100),
        wstg: roundPurity(row.wstg ?? 0),
        fineWeight: fine,
        fineGold: roundMetal(row.fineGold ?? (!isSilv ? fine : 0)),
        fineSilver: roundMetal(row.fineSilver ?? (isSilv ? fine : 0)),
        rate: roundCash(row.rate ?? 0),
        amount: roundCash(row.amount ?? row.value ?? 0),
        vno: String(row.vno || ""),
        settlementDate: String(row.date || row.settlementDate || ""),
        isConvertedFromCash: Boolean(row.isConvertedFromCash),
        remarks: String(row.remarks || row.narration || ""),
        rawData: row,
      });
    }
  }
  return list;
}

function buildExtraMetadata(body: any) {
  const knownKeys = new Set([
    "id", "_id", "tenantId", "no", "billNo", "series", "type", "date", "customerId",
    "party", "partyName", "contactPerson", "phone", "address", "firmName",
    "taxable", "subtotal", "discount", "oldGold", "roundOff", "gst", "total",
    "cashAmount", "onlineAmount", "onlineType", "todayMetalRate", "todayMetalType",
    "balanceDue", "ewb", "status", "addSundryAmount", "lessSundryAmount",
    "rateDiffSundryAmount", "roundOffSundryAmount", "customerSnapshot",
    "customerBalanceSnapshot", "narration", "createdBy", "items",
    "metalReceipts", "metalPaids", "goldBhavs", "silvBhavs",
    "receipts", "payments", "adjustments", "balAdjustments", "commisions",
  ]);
  const extra: Record<string, any> = {};
  for (const [k, v] of Object.entries(body || {})) {
    if (!knownKeys.has(k) && v !== undefined) {
      extra[k] = v;
    }
  }
  return Object.keys(extra).length > 0 ? extra : Prisma.JsonNull;
}

export const getInvoices = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const includeCancelled = req.query.includeCancelled === "true";

    const invoices = await prisma.invoice.findMany({
      where: {
        tenantId,
        ...(includeCancelled ? {} : { isCancelled: false }),
      },
      include: {
        items: { orderBy: { lineOrder: "asc" } },
        settlements: true,
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    });

    res.json(invoices.map(serializeInvoice));
  } catch (error) {
    console.error("[getInvoices Error]", error);
    res.status(500).json({ error: (error as Error).message });
  }
};

export const createInvoice = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const body = req.body;
    const partyName = String(body.party || body.partyName || "").trim();
    const { date } = parseSafeDate(body.date);

    const createdInvoice = await prisma.$transaction(
      async (tx) => {
        let custDoc = null;
        if (body.customerId && isUuid(body.customerId)) {
          custDoc = await tx.customer.findFirst({ where: { id: body.customerId, tenantId } });
        }
        if (!custDoc && partyName) {
          custDoc = await tx.customer.findFirst({
            where: { tenantId, name: { equals: partyName, mode: "insensitive" } },
          });
        }

        let invNo = String(body.no || body.billNo || "").trim();
        if (!invNo) {
          const prefix = String(body.series || "").toUpperCase().includes("GST") ? "GST" : "INV";
          invNo = await SequenceService.nextDocumentCode(tenantId, prefix, 4, "-", tx);
        }

        const rawItems = Array.isArray(body.items) ? body.items : [];
        let netGoldFineChange = toDec(0);
        let netSilverFineChange = toDec(0);

        const resolvedItemsData: any[] = [];
        const lotActions: Array<{ lotId: string; type: string; pcs: number; gross: number; net: number; rate: number; amount: number }> = [];

        for (let idx = 0; idx < rawItems.length; idx++) {
          const item = rawItems[idx];
          const tch = roundPurity(item.touch ?? item.tunch ?? 91.6);
          const wst = roundPurity(item.wstg ?? item.wastage ?? 0);
          const nw = roundMetal(item.netWt ?? item.netWeight ?? 0);
          const gw = roundMetal(item.grossWeight ?? item.grossWt ?? nw);
          const lw = roundMetal(item.lessWeight ?? item.lessWt ?? 0);
          const fine = toDec(item.fineGold ?? item.fine).gt(0)
            ? roundMetal(item.fineGold ?? item.fine)
            : calcFineWeight(nw, tch, wst);
          const isSilver = `${item.unit || ""} ${item.itemName || ""} ${item.description || ""}`
            .toLowerCase()
            .includes("silv");

          if (isSilver) netSilverFineChange = addDec(netSilverFineChange, fine);
          else netGoldFineChange = addDec(netGoldFineChange, fine);

          const matchedLot = await findMatchingLot(tenantId, item, tx);
          const lineType = String(item.type || "S");
          const pcs = Number(item.pieces !== undefined && item.pieces !== null ? item.pieces : item.pc ?? item.quantity ?? 1);
          const explicitRate =
            item.rate !== undefined && item.rate !== null && item.rate !== "" ? Number(item.rate) : undefined;
          const rate = roundCash(explicitRate !== undefined ? explicitRate : matchedLot?.ratePerGram || 0);
          const amount = roundCash(item.amount !== undefined ? item.amount : mulDec(rate, nw));

          resolvedItemsData.push({
            lotId: matchedLot ? matchedLot.id : null,
            lineOrder: idx,
            lineType,
            lotCode: String(item.lot || item.lotId || matchedLot?.lot || ""),
            itemName: String(item.itemName || item.description || matchedLot?.itemName || ""),
            description: String(item.description || item.itemName || ""),
            stamp: String(item.stamp || matchedLot?.stamp || "22K"),
            unit: String(item.unit || "Gm"),
            pieces: pcs,
            grossWeight: gw,
            lessWeight: lw,
            netWeight: nw,
            tunch: tch,
            wstg: wst,
            fineGold: fine,
            rate,
            labourRate: roundCash(item.labourRate || 0),
            labourOn: String(item.labourOn || "Wt"),
            otherCharges: roundCash(item.otherCharges || 0),
            amount,
            remark: String(item.remark || ""),
            rawData: item,
          });

          if (matchedLot && (lineType === "S" || lineType === "R")) {
            lotActions.push({
              lotId: matchedLot.id,
              type: lineType,
              pcs,
              gross: decNum(gw),
              net: decNum(nw),
              rate: decNum(rate),
              amount: decNum(amount),
            });
          }
        }

        netGoldFineChange = roundMetal(netGoldFineChange);
        netSilverFineChange = roundMetal(netSilverFineChange);

        const incomingSnap = body.customerSnapshot || {};
        const customerSnapshot = {
          name: partyName || custDoc?.name || incomingSnap.name || "",
          code: custDoc?.code || custDoc?.acNo || incomingSnap.code || "",
          mobile: custDoc?.mobile || custDoc?.phone || incomingSnap.mobile || body.phone || "",
          phone: custDoc?.phone || custDoc?.mobile || incomingSnap.phone || body.phone || "",
          address: custDoc?.address || incomingSnap.address || body.address || "",
          city: custDoc?.city || incomingSnap.city || (body.address ? String(body.address).split(",")[0]?.trim() : "") || "",
          state: custDoc?.state || incomingSnap.state || "Gujarat",
          gstin: custDoc?.gstin || incomingSnap.gstin || "",
          pan: custDoc?.pan || incomingSnap.pan || "",
          email: custDoc?.email || incomingSnap.email || "",
          group: custDoc?.group || incomingSnap.group || "CUSTOMER",
          type: custDoc?.type || incomingSnap.type || "Wholesaler",
          openingBalance: custDoc
            ? {
                goldFine: decNum(custDoc.openingGoldFine),
                goldFineType: custDoc.openingGoldFineType,
                silverFine: decNum(custDoc.openingSilverFine),
                silverFineType: custDoc.openingSilverFineType,
                amount: decNum(custDoc.openingAmount),
                amountType: custDoc.openingAmountType,
              }
            : incomingSnap.openingBalance,
        };

        const prevGold =
          body.customerBalanceSnapshot?.previousGold !== undefined
            ? toDec(body.customerBalanceSnapshot.previousGold)
            : toDec(custDoc?.goldBalance);
        const prevSilver =
          body.customerBalanceSnapshot?.previousSilver !== undefined
            ? toDec(body.customerBalanceSnapshot.previousSilver)
            : toDec(custDoc?.silverBalance);
        const prevCash =
          body.customerBalanceSnapshot?.previousCash !== undefined
            ? toDec(body.customerBalanceSnapshot.previousCash)
            : toDec(custDoc?.outstanding);

        const totalAmt = roundCash(body.total ?? 0);
        const cashAmt = roundCash(body.cashAmount ?? 0);
        const onlineAmt = roundCash(body.onlineAmount ?? 0);
        const isPureMetal = totalAmt.eq(0);

        let goldRcptFine = toDec(0);
        let silverRcptFine = toDec(0);
        if (Array.isArray(body.metalReceipts)) {
          for (const mr of body.metalReceipts) {
            const f = roundMetal(mr.fineWeight || mr.fineGold || mr.fine || 0);
            const isSilv = String(mr.metalType || mr.item || "").toLowerCase().includes("silv");
            if (isSilv) silverRcptFine = addDec(silverRcptFine, f);
            else goldRcptFine = addDec(goldRcptFine, f);
          }
        }
        goldRcptFine = roundMetal(goldRcptFine);
        silverRcptFine = roundMetal(silverRcptFine);

        const customerBalanceSnapshot = {
          previousGold: decNum(prevGold),
          previousSilver: decNum(prevSilver),
          previousCash: decNum(prevCash),
          currentInvoiceGold: decNum(netGoldFineChange),
          currentInvoiceSilver: decNum(netSilverFineChange),
          currentInvoiceCash: decNum(totalAmt),
          goldReceived: decNum(goldRcptFine),
          silverReceived: decNum(silverRcptFine),
          cashReceived: decNum(addDec(cashAmt, onlineAmt)),
          closingGold: decNum(roundMetal(subDec(addDec(prevGold, netGoldFineChange), goldRcptFine))),
          closingSilver: decNum(roundMetal(subDec(addDec(prevSilver, netSilverFineChange), silverRcptFine))),
          closingCash: decNum(
            roundCash(addDec(prevCash, isPureMetal ? toDec(0) : subDec(totalAmt, addDec(cashAmt, onlineAmt))))
          ),
        };

        const settlementsData = buildSettlementInputs(body);

        const saved = await tx.invoice.create({
          data: {
            tenantId,
            no: invNo,
            billNo: String(body.billNo || invNo),
            series: String(body.series || "ESTIMATE"),
            type: String(body.type || "Invoice"),
            date,
            customerId: custDoc ? custDoc.id : null,
            party: partyName || String(body.party || ""),
            partyName: partyName || String(body.partyName || ""),
            contactPerson: String(body.contactPerson || custDoc?.contactPerson || ""),
            phone: String(body.phone || custDoc?.phone || ""),
            address: String(body.address || custDoc?.address || ""),
            firmName: String(body.firmName || custDoc?.shopName || ""),
            taxable: roundCash(body.taxable ?? body.subtotal ?? 0),
            subtotal: roundCash(body.subtotal ?? 0),
            discount: roundCash(body.discount ?? 0),
            oldGold: roundCash(body.oldGold ?? 0),
            roundOff: roundCash(body.roundOff ?? 0),
            gst: roundCash(body.gst ?? 0),
            total: totalAmt,
            cashAmount: cashAmt,
            onlineAmount: onlineAmt,
            onlineType: String(body.onlineType || ""),
            todayMetalRate: roundCash(body.todayMetalRate ?? 0),
            todayMetalType: String(body.todayMetalType || "Gold"),
            balanceDue: roundCash(body.balanceDue ?? maxDec(0, subDec(totalAmt, addDec(cashAmt, onlineAmt)))),
            ewb: String(body.ewb || "—"),
            status: String(body.status || "Unpaid"),
            addSundryAmount: roundCash(body.addSundryAmount ?? 0),
            lessSundryAmount: roundCash(body.lessSundryAmount ?? 0),
            rateDiffSundryAmount: roundCash(body.rateDiffSundryAmount ?? 0),
            roundOffSundryAmount: roundCash(body.roundOffSundryAmount ?? 0),
            customerSnapshot,
            customerBalanceSnapshot,
            extraMetadata: buildExtraMetadata(body),
            narration: String(body.narration || ""),
            createdBy: String(body.createdBy || req.user?.name || "System Admin"),
            items: { create: resolvedItemsData },
            settlements: { create: settlementsData },
          },
          include: {
            items: { orderBy: { lineOrder: "asc" } },
            settlements: true,
          },
        });

        const serialized = serializeInvoice(saved);

        if (partyName) {
          await CustomerLedgerPostingService.postSaleInvoice(serialized, tenantId, tx);
        }

        for (const act of lotActions) {
          await InventoryService.recordMovement(
            {
              tenantId,
              productId: act.lotId,
              movementType: act.type === "R" ? "SALE_RETURN" : "SALE",
              referenceType: "INVOICE",
              referenceId: saved.no,
              quantity: act.pcs,
              grossWeight: act.gross,
              netWeight: act.net,
              rate: act.rate,
              totalValue: act.amount,
              userName: req.user?.name || "System Admin",
              remarks: `${act.type === "R" ? "Sales Return" : "Sales Invoice"} ${saved.no} (${partyName || "Customer"})`,
              allowNegativeStock: true,
            },
            tx
          );
          if (act.type === "S") {
            await tx.inventoryLot.update({
              where: { id: act.lotId },
              data: { lastSaleDate: new Date() },
            });
          }
        }

        await LedgerService.recordTransaction(
          {
            tenantId,
            module: "CUSTOMER",
            subModule: "SALES_INVOICE",
            transactionType: "SALE",
            transactionDate: date,
            referenceType: "INVOICE",
            referenceId: saved.id,
            referenceNumber: saved.no,
            partyType: "Customer",
            partyId: custDoc ? custDoc.id : partyName,
            partyName: partyName || "Walk-in Customer",
            totalAmount: decNum(saved.total),
            debitAmount: decNum(saved.total),
            creditAmount: decNum(addDec(saved.cashAmount, saved.onlineAmount)),
            fineWeight: decNum(netGoldFineChange),
            outFineWeight: decNum(netGoldFineChange),
            performedBy: saved.createdBy,
            notes: `Invoice #${saved.no} created for ${partyName}`,
            remarks: `Total: ₹${decNum(saved.total)}, Paid: ₹${decNum(addDec(saved.cashAmount, saved.onlineAmount))}`,
          },
          tx
        );

        await LedgerService.logAudit(
          {
            tenantId,
            user: saved.createdBy,
            userId: req.user?.userId || "",
            role: req.user?.role || "ADMIN",
            action: "SALE",
            module: "SALES",
            recordId: saved.no,
            recordTitle: `Sales Invoice ${saved.no}`,
            newValue: serialized,
            notes: `Created Sales Invoice ${saved.no}`,
          },
          tx
        );

        return tx.invoice.findUnique({
          where: { id: saved.id },
          include: { items: { orderBy: { lineOrder: "asc" } }, settlements: true },
        });
      },
      { timeout: 20000, maxWait: 5000 }
    );

    res.status(201).json(serializeInvoice(createdInvoice));
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

export const updateInvoice = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const id = String(req.params.id);
    const body = req.body;

    const oldInvoice = isUuid(id)
      ? await prisma.invoice.findFirst({
          where: { id, tenantId },
          include: { items: true, settlements: true },
        })
      : await prisma.invoice.findFirst({
          where: { tenantId, OR: [{ no: id }, { billNo: id }] },
          include: { items: true, settlements: true },
        });

    if (!oldInvoice) {
      res.status(404).json({ error: "Invoice not found" });
      return;
    }

    const updated = await prisma.$transaction(
      async (tx) => {
        const partyName = String(body.party || body.partyName || oldInvoice.party || oldInvoice.partyName || "").trim();
        let custDoc = null;
        if (partyName) {
          custDoc = await tx.customer.findFirst({
            where: { tenantId, name: { equals: partyName, mode: "insensitive" } },
          });
        }

        // Restore stock for old items before re-applying new items
        if (Array.isArray(body.items)) {
          for (const prevItem of oldInvoice.items) {
            if (prevItem.lineType !== "S") continue;
            const lot = await findMatchingLot(tenantId, prevItem, tx);
            if (lot) {
              const pNet = decNum(prevItem.netWeight);
              const lotRate = decNum(lot.ratePerGram);
              await InventoryService.recordMovement(
                {
                  tenantId,
                  productId: lot.id,
                  movementType: "SALE_RETURN",
                  referenceType: "INVOICE_EDIT",
                  referenceId: oldInvoice.no,
                  quantity: prevItem.pieces || 1,
                  grossWeight: decNum(prevItem.grossWeight),
                  netWeight: pNet,
                  rate: lotRate,
                  totalValue: lotRate > 0 ? Math.round(pNet * lotRate) : 0,
                  userName: req.user?.name || "System Admin",
                  remarks: `Invoice #${oldInvoice.no} edit reversal - Re-stocked items`,
                  allowNegativeStock: true,
                },
                tx
              );
            }
          }
          await tx.invoiceItem.deleteMany({ where: { invoiceId: oldInvoice.id } });
        }

        const settlementMappingsProvided =
          body.metalReceipts || body.metalPaids || body.goldBhavs || body.silvBhavs ||
          body.receipts || body.payments || body.adjustments || body.balAdjustments || body.commisions;

        if (settlementMappingsProvided) {
          await tx.invoiceSettlement.deleteMany({ where: { invoiceId: oldInvoice.id } });
        }

        let netGoldFineChange = toDec(0);
        let netSilverFineChange = toDec(0);
        const itemsForNet = Array.isArray(body.items) ? body.items : oldInvoice.items;
        const resolvedItemsData: any[] = [];
        const lotActions: Array<{ lotId: string; type: string; pcs: number; gross: number; net: number; rate: number; amount: number }> = [];

        for (let idx = 0; idx < itemsForNet.length; idx++) {
          const item = itemsForNet[idx];
          const tch = roundPurity(item.touch ?? item.tunch ?? 91.6);
          const wst = roundPurity(item.wstg ?? item.wastage ?? 0);
          const nw = roundMetal(item.netWt ?? item.netWeight ?? 0);
          const gw = roundMetal(item.grossWeight ?? item.grossWt ?? nw);
          const lw = roundMetal(item.lessWeight ?? item.lessWt ?? 0);
          const fine = toDec(item.fineGold ?? item.fine).gt(0)
            ? roundMetal(item.fineGold ?? item.fine)
            : calcFineWeight(nw, tch, wst);
          const isSilver = `${item.unit || ""} ${item.itemName || ""} ${item.description || ""}`
            .toLowerCase()
            .includes("silv");

          if (isSilver) netSilverFineChange = addDec(netSilverFineChange, fine);
          else netGoldFineChange = addDec(netGoldFineChange, fine);

          if (Array.isArray(body.items)) {
            const matchedLot = await findMatchingLot(tenantId, item, tx);
            const lineType = String(item.type || "S");
            const pcs = Number(item.pieces !== undefined && item.pieces !== null ? item.pieces : item.pc ?? item.quantity ?? 1);
            const explicitRate =
            item.rate !== undefined && item.rate !== null && item.rate !== "" ? Number(item.rate) : undefined;
          const rate = roundCash(explicitRate !== undefined ? explicitRate : matchedLot?.ratePerGram || 0);
            const amount = roundCash(item.amount !== undefined ? item.amount : mulDec(rate, nw));

            resolvedItemsData.push({
              lotId: matchedLot ? matchedLot.id : null,
              lineOrder: idx,
              lineType,
              lotCode: String(item.lot || item.lotId || matchedLot?.lot || ""),
              itemName: String(item.itemName || item.description || matchedLot?.itemName || ""),
              description: String(item.description || item.itemName || ""),
              stamp: String(item.stamp || matchedLot?.stamp || "22K"),
              unit: String(item.unit || "Gm"),
              pieces: pcs,
              grossWeight: gw,
              lessWeight: lw,
              netWeight: nw,
              tunch: tch,
              wstg: wst,
              fineGold: fine,
              rate,
              labourRate: roundCash(item.labourRate || 0),
              labourOn: String(item.labourOn || "Wt"),
              otherCharges: roundCash(item.otherCharges || 0),
              amount,
              remark: String(item.remark || ""),
              rawData: item,
            });

            if (matchedLot && (lineType === "S" || lineType === "R")) {
              lotActions.push({
                lotId: matchedLot.id,
                type: lineType,
                pcs,
                gross: decNum(gw),
                net: decNum(nw),
                rate: decNum(rate),
                amount: decNum(amount),
              });
            }
          }
        }

        const totalAmt = body.total !== undefined ? roundCash(body.total) : oldInvoice.total;
        const cashAmt = body.cashAmount !== undefined ? roundCash(body.cashAmount) : oldInvoice.cashAmount;
        const onlineAmt = body.onlineAmount !== undefined ? roundCash(body.onlineAmount) : oldInvoice.onlineAmount;
        const isPureMetal = totalAmt.eq(0);

        const prevSnap = (oldInvoice.customerBalanceSnapshot as any) || {};
        const prevGold = toDec(body.customerBalanceSnapshot?.previousGold ?? prevSnap.previousGold ?? custDoc?.goldBalance ?? 0);
        const prevSilver = toDec(body.customerBalanceSnapshot?.previousSilver ?? prevSnap.previousSilver ?? custDoc?.silverBalance ?? 0);
        const prevCash = toDec(body.customerBalanceSnapshot?.previousCash ?? prevSnap.previousCash ?? custDoc?.outstanding ?? 0);

        const dateVal = body.date ? parseSafeDate(body.date).date : oldInvoice.date;

        const saved = await tx.invoice.update({
          where: { id: oldInvoice.id },
          data: {
            no: body.no !== undefined ? String(body.no) : oldInvoice.no,
            billNo: body.billNo !== undefined ? String(body.billNo) : oldInvoice.billNo,
            series: body.series !== undefined ? String(body.series) : oldInvoice.series,
            type: body.type !== undefined ? String(body.type) : oldInvoice.type,
            date: dateVal,
            customerId: custDoc ? custDoc.id : oldInvoice.customerId,
            party: partyName,
            partyName,
            contactPerson: body.contactPerson !== undefined ? String(body.contactPerson) : oldInvoice.contactPerson,
            phone: body.phone !== undefined ? String(body.phone) : oldInvoice.phone,
            address: body.address !== undefined ? String(body.address) : oldInvoice.address,
            firmName: body.firmName !== undefined ? String(body.firmName) : oldInvoice.firmName,
            taxable: body.taxable !== undefined ? roundCash(body.taxable) : oldInvoice.taxable,
            subtotal: body.subtotal !== undefined ? roundCash(body.subtotal) : oldInvoice.subtotal,
            discount: body.discount !== undefined ? roundCash(body.discount) : oldInvoice.discount,
            oldGold: body.oldGold !== undefined ? roundCash(body.oldGold) : oldInvoice.oldGold,
            roundOff: body.roundOff !== undefined ? roundCash(body.roundOff) : oldInvoice.roundOff,
            gst: body.gst !== undefined ? roundCash(body.gst) : oldInvoice.gst,
            total: totalAmt,
            cashAmount: cashAmt,
            onlineAmount: onlineAmt,
            onlineType: body.onlineType !== undefined ? String(body.onlineType) : oldInvoice.onlineType,
            todayMetalRate: body.todayMetalRate !== undefined ? roundCash(body.todayMetalRate) : oldInvoice.todayMetalRate,
            todayMetalType: body.todayMetalType !== undefined ? String(body.todayMetalType) : oldInvoice.todayMetalType,
            balanceDue: body.balanceDue !== undefined ? roundCash(body.balanceDue) : oldInvoice.balanceDue,
            ewb: body.ewb !== undefined ? String(body.ewb) : oldInvoice.ewb,
            status: body.status !== undefined ? String(body.status) : oldInvoice.status,
            addSundryAmount: body.addSundryAmount !== undefined ? roundCash(body.addSundryAmount) : oldInvoice.addSundryAmount,
            lessSundryAmount: body.lessSundryAmount !== undefined ? roundCash(body.lessSundryAmount) : oldInvoice.lessSundryAmount,
            rateDiffSundryAmount: body.rateDiffSundryAmount !== undefined ? roundCash(body.rateDiffSundryAmount) : oldInvoice.rateDiffSundryAmount,
            roundOffSundryAmount: body.roundOffSundryAmount !== undefined ? roundCash(body.roundOffSundryAmount) : oldInvoice.roundOffSundryAmount,
            narration: body.narration !== undefined ? String(body.narration) : oldInvoice.narration,
            customerBalanceSnapshot: {
              previousGold: decNum(prevGold),
              previousSilver: decNum(prevSilver),
              previousCash: decNum(prevCash),
              currentInvoiceGold: decNum(roundMetal(netGoldFineChange)),
              currentInvoiceSilver: decNum(roundMetal(netSilverFineChange)),
              currentInvoiceCash: decNum(totalAmt),
              cashReceived: decNum(addDec(cashAmt, onlineAmt)),
              closingGold: decNum(roundMetal(addDec(prevGold, netGoldFineChange))),
              closingSilver: decNum(roundMetal(addDec(prevSilver, netSilverFineChange))),
              closingCash: decNum(roundCash(addDec(prevCash, isPureMetal ? toDec(0) : subDec(totalAmt, addDec(cashAmt, onlineAmt))))),
            },
            ...(resolvedItemsData.length > 0 ? { items: { create: resolvedItemsData } } : {}),
            ...(settlementMappingsProvided ? { settlements: { create: buildSettlementInputs(body) } } : {}),
          },
          include: {
            items: { orderBy: { lineOrder: "asc" } },
            settlements: true,
          },
        });

        for (const act of lotActions) {
          await InventoryService.recordMovement(
            {
              tenantId,
              productId: act.lotId,
              movementType: act.type === "R" ? "SALE_RETURN" : "SALE",
              referenceType: "INVOICE",
              referenceId: saved.no,
              quantity: act.pcs,
              grossWeight: act.gross,
              netWeight: act.net,
              rate: act.rate,
              totalValue: act.amount,
              userName: req.user?.name || "System Admin",
              remarks: `Sales Invoice #${saved.no} updated for ${partyName || "Customer"}`,
              allowNegativeStock: true,
            },
            tx
          );
        }

        if (partyName) {
          await CustomerLedgerPostingService.postSaleInvoice(serializeInvoice(saved), tenantId, tx);
        }

        await LedgerService.logAudit(
          {
            tenantId,
            user: req.user?.name || "System Admin",
            userId: req.user?.userId || "",
            role: req.user?.role || "ADMIN",
            action: "UPDATE",
            module: "SALES",
            recordId: saved.no,
            recordTitle: `Sales Invoice ${saved.no}`,
            oldValue: serializeInvoice(oldInvoice),
            newValue: serializeInvoice(saved),
            notes: `Updated Sales Invoice ${saved.no}`,
          },
          tx
        );

        return tx.invoice.findUnique({
          where: { id: saved.id },
          include: { items: { orderBy: { lineOrder: "asc" } }, settlements: true },
        });
      },
      { timeout: 20000, maxWait: 5000 }
    );

    res.json(serializeInvoice(updated));
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

// DELETE /api/invoices/:id (Non-destructive soft cancellation + reversal + stock restock)
export const deleteInvoice = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const id = String(req.params.id);
    const actor = req.user?.name || "System Admin";

    const inv = isUuid(id)
      ? await prisma.invoice.findFirst({
          where: { id, tenantId },
          include: { items: true, settlements: true },
        })
      : await prisma.invoice.findFirst({
          where: { tenantId, OR: [{ no: id }, { billNo: id }] },
          include: { items: true, settlements: true },
        });

    if (!inv) {
      res.status(404).json({ error: "Invoice not found" });
      return;
    }

    if (inv.isCancelled) {
      res.status(400).json({ error: "Invoice is already cancelled" });
      return;
    }

    const cancelled = await prisma.$transaction(
      async (tx) => {
        // 1. Restock all sold items cleanly inside transaction
        for (const item of inv.items) {
          if (item.lineType !== "S") continue;
          const lot = await findMatchingLot(tenantId, item, tx);
          if (lot) {
            await InventoryService.recordMovement(
              {
                tenantId,
                productId: lot.id,
                movementType: "SALE_RETURN",
                referenceType: "INVOICE_CANCEL",
                referenceId: inv.no,
                quantity: item.pieces || 1,
                grossWeight: decNum(item.grossWeight),
                netWeight: decNum(item.netWeight),
                rate: decNum(lot.ratePerGram),
                totalValue: decNum(roundCash(mulDec(lot.ratePerGram, item.netWeight))),
                userName: actor,
                remarks: `Invoice #${inv.no} cancelled - Restocked to inventory`,
                allowNegativeStock: true,
              },
              tx
            );
          }
        }

        // 2. Soft-cancel the Invoice record (audit preserved)
        const updatedInv = await tx.invoice.update({
          where: { id: inv.id },
          data: {
            isCancelled: true,
            cancelledAt: new Date(),
            cancelledReason: String(req.body?.reason || "Cancelled by user"),
            status: "CANCELLED",
          },
          include: { items: { orderBy: { lineOrder: "asc" } }, settlements: true },
        });

        // 3. Soft-cancel associated StockMovements for this invoice
        await tx.stockMovement.updateMany({
          where: { tenantId, referenceType: "INVOICE", referenceId: inv.no, isCancelled: false },
          data: { isCancelled: true },
        });

        // 4. Reverse linked non-cancelled LedgerEntry rows cleanly (preserving history)
        const linkedEntries = await tx.ledgerEntry.findMany({
          where: {
            tenantId,
            isCancelled: false,
            isReversed: false,
            reversalOfTransactionId: null,
            OR: [
              { linkedInvoiceId: inv.id },
              { linkedInvoiceNo: inv.no },
              { sourceId: inv.id },
              { sourceId: inv.no },
              { voucher: inv.no },
            ],
          },
        });

        for (const le of linkedEntries) {
          await tx.ledgerEntry.update({
            where: { id: le.id },
            data: {
              isCancelled: true,
              isReversed: true,
              cancelledAt: new Date(),
              reversedAt: new Date(),
              reversedBy: actor,
              cancelledReason: `Invoice #${inv.no} cancelled`,
            },
          });

          const revNo = await SequenceService.nextVoucherNumber(tenantId, "REV", tx);
          await tx.ledgerEntry.create({
            data: {
              tenantId,
              date: new Date(),
              voucher: revNo,
              vno: revNo,
              partyType: le.partyType,
              customerId: le.customerId,
              partyId: le.partyId,
              party: le.party,
              account: le.account,
              particulars: `REVERSAL of [${le.voucher}] (Invoice #${inv.no} cancelled)`,
              debit: le.credit,
              credit: le.debit,
              goldDebit: le.goldCredit,
              goldCredit: le.goldDebit,
              silverDebit: le.silverCredit,
              silverCredit: le.silverDebit,
              metalType: le.metalType,
              voucherType: "Reversal",
              sourceType: "REVERSAL",
              sourceId: le.id,
              reversalOfTransactionId: le.id,
              createdBy: actor,
            },
          });
        }

        // 5. Mark UniversalLedgerEntry rows cancelled
        await tx.universalLedgerEntry.updateMany({
          where: {
            tenantId,
            isCancelled: false,
            OR: [{ referenceId: inv.id }, { referenceNumber: inv.no }],
          },
          data: {
            isCancelled: true,
            cancelledAt: new Date(),
            cancelledReason: `Invoice #${inv.no} cancelled`,
            status: "CANCELLED",
          },
        });

        // 6. Recompute Customer balances & sync remaining active invoices
        const partyName = inv.party || inv.partyName;
        if (partyName || inv.customerId) {
          await recalculateCustomerTotals(partyName, inv.customerId || undefined, tenantId, tx);
        }

        await LedgerService.logAudit(
          {
            tenantId,
            user: actor,
            userId: req.user?.userId || "",
            role: req.user?.role || "ADMIN",
            action: "CANCEL",
            module: "SALES",
            recordId: inv.no,
            recordTitle: `Sales Invoice ${inv.no}`,
            oldValue: serializeInvoice(inv),
            newValue: serializeInvoice(updatedInv),
            notes: `Cancelled invoice ${inv.no}, restocked items, and reversed ledger entries`,
          },
          tx
        );

        return updatedInv;
      },
      { timeout: 20000, maxWait: 5000 }
    );

    res.json({
      message: "Invoice cancelled, inventory restocked, and customer ledger reversed cleanly",
      deleted: serializeInvoice(cancelled),
    });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};
