import { Request, Response } from "express";
import { Prisma } from "@prisma/client";
import { prisma, DbClient } from "../config/prisma";
import { getRequestTenantId } from "../middleware/authMiddleware";
import { BootstrapService } from "../services/BootstrapService";
import { SequenceService } from "../services/SequenceService";
import { LedgerService } from "../services/LedgerService";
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
  minDec,
  parseSafeDate,
} from "../utils/decimal";
import { serializeSupplier, serializeLedgerEntry } from "../utils/serializer";

async function runInTx<T>(parentTx: DbClient | undefined, fn: (tx: DbClient) => Promise<T>): Promise<T> {
  if (parentTx) return fn(parentTx);
  return prisma.$transaction(async (tx) => fn(tx), { timeout: 15000, maxWait: 5000 });
}

export const recalculateSupplierTotals = async (
  partyName: string,
  partyId?: string,
  tenantId?: string,
  parentTx?: DbClient
) => {
  try {
    return await runInTx(parentTx, async (tx) => {
      const resolvedTenantId = await BootstrapService.resolveTenantId(tenantId, tx);
      const cleanName = (partyName || "").trim();

      const orConditions: Prisma.LedgerEntryWhereInput[] = [];
      if (partyId && isUuid(partyId)) {
        orConditions.push({ supplierId: partyId });
        orConditions.push({ partyId });
      }
      if (cleanName) {
        orConditions.push({ party: { equals: cleanName, mode: "insensitive" } });
        orConditions.push({ account: { equals: cleanName, mode: "insensitive" } });
      }

      const entries =
        orConditions.length > 0
          ? await tx.ledgerEntry.findMany({
              where: {
                tenantId: resolvedTenantId,
                isCancelled: false,
                isReversed: false,
                reversalOfTransactionId: null,
                sourceType: { not: "REVERSAL" },
                OR: orConditions,
              },
              orderBy: [{ date: "asc" }, { createdAt: "asc" }],
            })
          : [];

      let totalDebit = toDec(0);
      let totalCredit = toDec(0);
      let totalSales = toDec(0);
      let totalPurchases = toDec(0);
      let totalJama = toDec(0);
      let totalDiya = toDec(0);
      let totalGoldDebit = toDec(0);
      let totalGoldCredit = toDec(0);

      for (const entry of entries) {
        if ((entry.voucherType || "").toLowerCase() === "reversal") continue;
        const dr = toDec(entry.debit);
        const cr = toDec(entry.credit);
        totalDebit = addDec(totalDebit, dr);
        totalCredit = addDec(totalCredit, cr);

        const gDr = toDec(entry.goldDebit);
        const gCr = toDec(entry.goldCredit);
        totalGoldDebit = addDec(totalGoldDebit, gDr);
        totalGoldCredit = addDec(totalGoldCredit, gCr);

        const vType = (entry.voucherType || "").toLowerCase();
        if (vType.includes("sale")) totalSales = addDec(totalSales, dr);
        else if (vType.includes("purchase")) totalPurchases = addDec(totalPurchases, cr);
        else if (vType.includes("jama") || vType.includes("receipt")) totalJama = addDec(totalJama, cr);
        else if (vType.includes("diya") || vType.includes("payment")) totalDiya = addDec(totalDiya, dr);
      }

      if (cleanName || (partyId && isUuid(partyId))) {
        const poOr: Prisma.PurchaseOrderWhereInput[] = [];
        if (partyId && isUuid(partyId)) poOr.push({ supplierId: partyId });
        if (cleanName) poOr.push({ supplier: { equals: cleanName, mode: "insensitive" } });

        const pos = await tx.purchaseOrder.findMany({
          where: {
            tenantId: resolvedTenantId,
            isCancelled: false,
            status: { in: ["Received", "Approved", "Confirmed", "Delivered"] },
            OR: poOr,
          },
        });

        for (const po of pos) {
          const alreadyInLedger = entries.some(
            (e) =>
              e.voucher === po.no ||
              e.vno === po.no ||
              e.linkedPurchaseOrderId === po.id ||
              (e.particulars && e.particulars.includes(po.no))
          );
          if (!alreadyInLedger) {
            const poAmt = toDec(po.amount);
            const poPaid = toDec(po.paidAmount);
            const poGold = toDec(po.fineGoldWeight).gt(0) ? toDec(po.fineGoldWeight) : toDec(po.weight);
            totalCredit = addDec(totalCredit, poAmt);
            totalDebit = addDec(totalDebit, poPaid);
            totalGoldCredit = addDec(totalGoldCredit, poGold);
            const poGoldSettled = poAmt.gt(0) ? divDec(mulDec(poPaid, poGold), poAmt) : toDec(0);
            totalGoldDebit = addDec(totalGoldDebit, poGoldSettled);
          }
        }
      }

      const netOutstanding = roundCash(subDec(totalDebit, totalCredit));
      const netGoldBalance = roundMetal(subDec(totalGoldDebit, totalGoldCredit));

      if (partyId && isUuid(partyId)) {
        await tx.supplier.update({
          where: { id: partyId },
          data: { outstanding: netOutstanding, fineGoldBalance: netGoldBalance },
        });
      } else if (cleanName) {
        const sup = await tx.supplier.findFirst({
          where: { tenantId: resolvedTenantId, name: { equals: cleanName, mode: "insensitive" } },
        });
        if (sup) {
          await tx.supplier.update({
            where: { id: sup.id },
            data: { outstanding: netOutstanding, fineGoldBalance: netGoldBalance },
          });
        }
      }

      return {
        outstanding: decNum(netOutstanding),
        fineGoldBalance: decNum(netGoldBalance),
        totalPurchases: decNum(roundCash(totalPurchases)),
        totalSales: decNum(roundCash(totalSales)),
        totalJama: decNum(roundCash(totalJama)),
        totalDiya: decNum(roundCash(totalDiya)),
      };
    });
  } catch (err) {
    console.error("[recalculateSupplierTotals Error]", err);
    return null;
  }
};

export const getSuppliers = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const { search, status } = req.query;

    const where: Prisma.SupplierWhereInput = { tenantId };
    if (status && status !== "all") {
      where.status = String(status);
    } else if (!status) {
      where.isActive = true;
    }

    if (search) {
      const qs = String(search).trim();
      where.OR = [
        { name: { contains: qs, mode: "insensitive" } },
        { firmName: { contains: qs, mode: "insensitive" } },
        { phone: { contains: qs, mode: "insensitive" } },
        { city: { contains: qs, mode: "insensitive" } },
        { gstin: { contains: qs, mode: "insensitive" } },
        { code: { contains: qs, mode: "insensitive" } },
      ];
    }

    // Pure read — balances are always maintained accurately inside transactional writes
    const suppliers = await prisma.supplier.findMany({
      where,
      orderBy: { createdAt: "desc" },
    });

    res.json(suppliers.map(serializeSupplier));
  } catch (error) {
    console.error("[getSuppliers Error]", error);
    res.status(500).json({ error: (error as Error).message });
  }
};

export const getSupplierById = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const id = String(req.params.id);

    const supplier = isUuid(id)
      ? await prisma.supplier.findFirst({ where: { id, tenantId } })
      : await prisma.supplier.findFirst({
          where: {
            tenantId,
            OR: [
              { code: { equals: id, mode: "insensitive" } },
              { name: { equals: id, mode: "insensitive" } },
            ],
          },
        });

    if (!supplier) {
      res.status(404).json({ error: "Supplier not found" });
      return;
    }

    res.json(serializeSupplier(supplier));
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

export const createSupplier = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const cleanName = String(req.body.name || "").trim();
    const cleanPhone = String(req.body.phone || req.body.mobile || "").trim().replace(/\D/g, "");

    if (!cleanName) {
      res.status(400).json({ error: "Supplier name is required" });
      return;
    }

    const existingName = await prisma.supplier.findFirst({
      where: { tenantId, name: { equals: cleanName, mode: "insensitive" } },
    });
    if (existingName) {
      res.status(400).json({
        error: `Supplier with name "${existingName.name}" already exists!`,
        existing: serializeSupplier(existingName),
      });
      return;
    }

    if (cleanPhone && cleanPhone.length >= 10) {
      const last10 = cleanPhone.slice(-10);
      const existingPhone = await prisma.supplier.findFirst({
        where: {
          tenantId,
          OR: [{ phone: { contains: last10 } }, { mobile: { contains: last10 } }],
        },
      });
      if (existingPhone) {
        res.status(400).json({
          error: `Supplier with phone number "${cleanPhone}" already exists!`,
          existing: serializeSupplier(existingPhone),
        });
        return;
      }
    }

    const saved = await prisma.$transaction(async (tx) => {
      let code = String(req.body.code || "").trim();
      if (!code) {
        await SequenceService.bumpSequenceFloor(tenantId, "SUP_CODE", "", 5000, tx);
        const seq = await SequenceService.nextSequence(tenantId, "SUP_CODE", "", tx);
        code = `SUP-${String(seq).padStart(4, "0")}`;
      }

      const opAmt = roundCash(req.body.openingBalance?.amount ?? req.body.openingCash ?? req.body.outstanding ?? 0);
      const opType = String(req.body.openingBalance?.amountType || req.body.openingCashType || "Dr");
      const initialOutstanding = opType === "Dr" || opType === "Receivable" ? opAmt.abs() : opAmt.abs().negated();

      const opGold = roundMetal(req.body.openingBalance?.goldFine ?? req.body.openingGold ?? 0);
      const opGoldType = String(req.body.openingBalance?.goldFineType || req.body.openingGoldType || "Dr");
      const initialGoldBalance = opGoldType === "Dr" ? opGold.abs() : opGold.abs().negated();

      const opSilver = roundMetal(req.body.openingBalance?.silverFine ?? req.body.silverFineOpening ?? 0);
      const opSilverType = String(req.body.openingBalance?.silverFineType || req.body.silverFineType || "Dr");
      const initialSilverBalance = opSilverType === "Dr" ? opSilver.abs() : opSilver.abs().negated();

      const { date: balDate } = req.body.openingBalance?.balDate || req.body.balDate
        ? parseSafeDate(req.body.openingBalance?.balDate || req.body.balDate)
        : { date: new Date() };

      const created = await tx.supplier.create({
        data: {
          tenantId,
          code,
          acNo: String(req.body.acNo || ""),
          name: cleanName,
          firmName: String(req.body.firmName || ""),
          type: String(req.body.type || "Bullion Dealer"),
          group: String(req.body.group || "SUPPLIER"),
          city: String(req.body.city || ""),
          state: String(req.body.state || ""),
          pincode: String(req.body.pincode || ""),
          address: String(req.body.address || ""),
          phone: String(req.body.phone || ""),
          mobile: String(req.body.mobile || ""),
          whatsapp: String(req.body.whatsapp || ""),
          email: String(req.body.email || ""),
          contactPerson: String(req.body.contactPerson || ""),
          gstin: String(req.body.gstin || ""),
          pan: String(req.body.pan || ""),
          status: String(req.body.status || "Active"),
          outstanding: initialOutstanding,
          openingCash: opAmt.abs(),
          openingCashType: opType,
          fineGoldBalance: initialGoldBalance,
          openingGold: opGold.abs(),
          openingGoldType: opGoldType,
          silverFineBalance: initialSilverBalance,
          silverFineOpening: opSilver.abs(),
          silverFineType: opSilverType,
          balDate: req.body.openingBalance?.balDate || req.body.balDate ? balDate : null,
          profitPercent: roundPurity(req.body.openingBalance?.profitPercent || req.body.profitPercent || 0),
          bankDetails: String(req.body.bankDetails || ""),
          remarks: String(req.body.remarks || ""),
        },
      });

      if (opAmt.abs().gt(0) || opGold.abs().gt(0) || opSilver.abs().gt(0)) {
        const vNum = `OPB-${created.code}`;
        const isDr = initialOutstanding.gt(0);
        const isGDr = initialGoldBalance.gt(0);
        const isSDr = initialSilverBalance.gt(0);
        await tx.ledgerEntry.create({
          data: {
            tenantId,
            voucher: vNum,
            vno: vNum,
            date: balDate,
            partyType: "SUPPLIER",
            supplierId: created.id,
            partyId: created.id,
            party: created.name,
            account: created.name,
            particulars: `Supplier Opening Balance (${isDr ? "Lena / Dr" : "Dena / Cr"})`,
            debit: isDr ? opAmt.abs() : toDec(0),
            credit: isDr ? toDec(0) : opAmt.abs(),
            goldDebit: isGDr ? opGold.abs() : toDec(0),
            goldCredit: isGDr ? toDec(0) : opGold.abs(),
            silverDebit: isSDr ? opSilver.abs() : toDec(0),
            silverCredit: isSDr ? toDec(0) : opSilver.abs(),
            balance: initialOutstanding,
            balanceType: isDr ? "Lena" : initialOutstanding.lt(0) ? "Dena" : "Settled",
            voucherType: "Opening Balance",
            sourceType: "OPENING_BALANCE",
            sourceId: created.id,
            isOpeningBalance: true,
            notes: String(req.body.remarks || "Supplier Master Created"),
            createdBy: req.user?.name || "System Admin",
          },
        });
      }

      await LedgerService.logAudit(
        {
          tenantId,
          user: req.user?.name || "System Admin",
          userId: req.user?.userId || "",
          role: req.user?.role || "ADMIN",
          action: "CREATE",
          module: "SUPPLIER",
          recordId: created.id,
          recordTitle: created.name,
          newValue: serializeSupplier(created),
          notes: `Created supplier ${created.name} (${created.code})`,
        },
        tx
      );

      return created;
    });

    res.status(201).json(serializeSupplier(saved));
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

export const updateSupplier = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const id = String(req.params.id);

    const existing = isUuid(id)
      ? await prisma.supplier.findFirst({ where: { id, tenantId } })
      : await prisma.supplier.findFirst({ where: { tenantId, code: id } });

    if (!existing) {
      res.status(404).json({ error: "Supplier not found" });
      return;
    }

    const updated = await prisma.$transaction(async (tx) => {
      const b = req.body;
      const saved = await tx.supplier.update({
        where: { id: existing.id },
        data: {
          acNo: b.acNo !== undefined ? String(b.acNo) : existing.acNo,
          name: b.name !== undefined ? String(b.name).trim() : existing.name,
          firmName: b.firmName !== undefined ? String(b.firmName) : existing.firmName,
          type: b.type !== undefined ? String(b.type) : existing.type,
          group: b.group !== undefined ? String(b.group) : existing.group,
          city: b.city !== undefined ? String(b.city) : existing.city,
          state: b.state !== undefined ? String(b.state) : existing.state,
          pincode: b.pincode !== undefined ? String(b.pincode) : existing.pincode,
          address: b.address !== undefined ? String(b.address) : existing.address,
          phone: b.phone !== undefined ? String(b.phone) : existing.phone,
          mobile: b.mobile !== undefined ? String(b.mobile) : existing.mobile,
          whatsapp: b.whatsapp !== undefined ? String(b.whatsapp) : existing.whatsapp,
          email: b.email !== undefined ? String(b.email) : existing.email,
          contactPerson: b.contactPerson !== undefined ? String(b.contactPerson) : existing.contactPerson,
          gstin: b.gstin !== undefined ? String(b.gstin) : existing.gstin,
          pan: b.pan !== undefined ? String(b.pan) : existing.pan,
          status: b.status !== undefined ? String(b.status) : existing.status,
          bankDetails: b.bankDetails !== undefined ? String(b.bankDetails) : existing.bankDetails,
          remarks: b.remarks !== undefined ? String(b.remarks) : existing.remarks,
          isActive: b.isActive !== undefined ? Boolean(b.isActive) : existing.isActive,
        },
      });

      await recalculateSupplierTotals(saved.name, saved.id, tenantId, tx);
      return tx.supplier.findUnique({ where: { id: saved.id } });
    });

    res.json(serializeSupplier(updated));
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

export const deleteSupplier = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const id = String(req.params.id);
    const archiveMode = req.query.archive === "true";

    const existing = isUuid(id)
      ? await prisma.supplier.findFirst({ where: { id, tenantId } })
      : await prisma.supplier.findFirst({ where: { tenantId, code: id } });

    if (!existing) {
      res.status(404).json({ error: "Supplier not found" });
      return;
    }

    const poCount = await prisma.purchaseOrder.count({ where: { tenantId, supplierId: existing.id } });
    const nonOpeningLedgerCount = await prisma.ledgerEntry.count({
      where: {
        tenantId,
        OR: [{ supplierId: existing.id }, { partyId: existing.id }],
        sourceType: { not: "OPENING_BALANCE" },
      },
    });
    const lotCount = await prisma.inventoryLot.count({ where: { tenantId, supplierId: existing.id } });

    if (poCount > 0 || nonOpeningLedgerCount > 0 || lotCount > 0) {
      if (archiveMode) {
        const archived = await prisma.supplier.update({
          where: { id: existing.id },
          data: { isActive: false, status: "Archived" },
        });
        res.json({
          message: "Supplier archived cleanly; all historical purchase orders and ledger entries preserved",
          deleted: serializeSupplier(archived),
          archived: true,
        });
        return;
      }

      res.status(409).json({
        error:
          "Cannot permanently delete a supplier with purchase orders, inventory lots, or financial ledger entries. Pass ?archive=true to archive or reverse transactions first.",
        poCount,
        lotCount,
        ledgerEntryCount: nonOpeningLedgerCount,
      });
      return;
    }

    const deleted = await prisma.$transaction(async (tx) => {
      await tx.ledgerEntry.deleteMany({
        where: {
          tenantId,
          OR: [{ supplierId: existing.id }, { partyId: existing.id }],
          sourceType: "OPENING_BALANCE",
        },
      });
      const del = await tx.supplier.delete({ where: { id: existing.id } });
      await LedgerService.logAudit(
        {
          tenantId,
          user: req.user?.name || "System Admin",
          userId: req.user?.userId || "",
          role: req.user?.role || "ADMIN",
          action: "DELETE",
          module: "SUPPLIER",
          recordId: del.id,
          recordTitle: del.name,
          oldValue: serializeSupplier(del),
          notes: `Deleted unreferenced supplier ${del.name}`,
        },
        tx
      );
      return del;
    });

    res.json({ message: "Supplier deleted successfully", deleted: serializeSupplier(deleted) });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

export const recordSupplierSettlement = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const { supplierId, supplierName, type, amount, fineGoldWeight, date, paymentMode, narration, referenceNo } = req.body;

    let supplier = null;
    if (supplierId && isUuid(supplierId)) {
      supplier = await prisma.supplier.findFirst({ where: { id: supplierId, tenantId } });
    }
    if (!supplier && supplierName) {
      supplier = await prisma.supplier.findFirst({
        where: { tenantId, name: { equals: String(supplierName).trim(), mode: "insensitive" } },
      });
    }
    if (!supplier) {
      res.status(404).json({ error: "Supplier not found" });
      return;
    }

    const { date: txDate } = parseSafeDate(date);
    const pMode = String(paymentMode || "Cash");
    const actor = req.user?.name || "System Admin";

    const result = await prisma.$transaction(async (tx) => {
      const sName = supplier!.name;
      const sId = supplier!.id;

      if (type === "PAYMENT") {
        const payAmt = roundCash(amount || 0);
        if (payAmt.lte(0)) throw new Error("Valid cash payment amount is required");

        const vNo = await SequenceService.nextVoucherNumber(tenantId, "PAY-SUP", tx);
        const ledgerEntry = await tx.ledgerEntry.create({
          data: {
            tenantId,
            voucher: vNo,
            vno: vNo,
            date: txDate,
            partyType: "SUPPLIER",
            supplierId: sId,
            partyId: sId,
            party: sName,
            account: `${pMode} Account`,
            particulars: narration || `Payment settlement (${pMode}) to ${sName}`,
            debit: payAmt,
            credit: toDec(0),
            balance: toDec(0),
            balanceType: "Settled",
            voucherType: "Payment",
            paymentMode: pMode === "BANK" ? "Bank" : pMode === "ONLINE" ? "UPI" : "Cash",
            referenceNo: referenceNo || "",
            metalType: "Cash",
            sourceType: "SUPPLIER_PAYMENT",
            sourceId: sId,
            notes: narration || "Supplier Cash Settlement",
            createdBy: actor,
          },
        });

        await LedgerService.recordTransaction(
          {
            tenantId,
            module: "SUPPLIER",
            subModule: "SETTLEMENT",
            transactionType: "PAYMENT",
            transactionDate: txDate,
            referenceType: "SUPPLIER_PAYMENT",
            referenceId: ledgerEntry.id,
            referenceNumber: vNo,
            partyType: "Supplier",
            partyId: sId,
            partyName: sName,
            totalAmount: decNum(payAmt),
            creditAmount: 0,
            debitAmount: decNum(payAmt),
            performedBy: actor,
            notes: narration || `Payment settlement (${pMode}) to ${sName}`,
          },
          tx
        );

        const pendingPOs = await tx.purchaseOrder.findMany({
          where: {
            tenantId,
            isCancelled: false,
            pendingAmount: { gt: 0 },
            OR: [{ supplierId: sId }, { supplier: { equals: sName, mode: "insensitive" } }],
          },
          orderBy: [{ date: "asc" }, { createdAt: "asc" }],
        });

        let remainingPay = payAmt;
        for (const po of pendingPOs) {
          if (remainingPay.lte(0)) break;
          const due = toDec(po.pendingAmount);
          const allocated = minDec(remainingPay, due);
          const nextPending = maxDec(0, roundCash(subDec(due, allocated)));
          await tx.purchaseOrder.update({
            where: { id: po.id },
            data: {
              paidAmount: roundCash(addDec(po.paidAmount, allocated)),
              pendingAmount: nextPending,
              paymentStatus: nextPending.eq(0) ? "PAID" : "PARTIAL",
            },
          });
          remainingPay = subDec(remainingPay, allocated);
        }

        const totals = await recalculateSupplierTotals(sName, sId, tenantId, tx);
        const updatedSupplier = await tx.supplier.findUnique({ where: { id: sId } });

        return {
          message: `Cash payment of ₹${decNum(payAmt).toLocaleString("en-IN")} recorded successfully`,
          supplier: serializeSupplier(updatedSupplier),
          ledgerEntry: serializeLedgerEntry(ledgerEntry),
          totals,
        };
      } else if (type === "RECEIPT") {
        const recAmt = roundCash(amount || 0);
        if (recAmt.lte(0)) throw new Error("Valid cash receipt amount is required");

        const vNo = await SequenceService.nextVoucherNumber(tenantId, "REC-SUP", tx);
        const ledgerEntry = await tx.ledgerEntry.create({
          data: {
            tenantId,
            voucher: vNo,
            vno: vNo,
            date: txDate,
            partyType: "SUPPLIER",
            supplierId: sId,
            partyId: sId,
            party: sName,
            account: `${pMode} Account`,
            particulars: narration || `Cash receipt (${pMode}) from ${sName}`,
            debit: toDec(0),
            credit: recAmt,
            balance: toDec(0),
            balanceType: "Settled",
            voucherType: "Receipt",
            paymentMode: pMode === "BANK" ? "Bank" : pMode === "ONLINE" ? "UPI" : "Cash",
            referenceNo: referenceNo || "",
            metalType: "Cash",
            sourceType: "SUPPLIER_RECEIPT",
            sourceId: sId,
            notes: narration || "Supplier Cash Receipt",
            createdBy: actor,
          },
        });

        await LedgerService.recordTransaction(
          {
            tenantId,
            module: "SUPPLIER",
            subModule: "SETTLEMENT",
            transactionType: "RECEIPT",
            transactionDate: txDate,
            referenceType: "SUPPLIER_RECEIPT",
            referenceId: ledgerEntry.id,
            referenceNumber: vNo,
            partyType: "Supplier",
            partyId: sId,
            partyName: sName,
            totalAmount: decNum(recAmt),
            creditAmount: decNum(recAmt),
            debitAmount: 0,
            performedBy: actor,
            notes: narration || `Cash receipt (${pMode}) from ${sName}`,
          },
          tx
        );

        const totals = await recalculateSupplierTotals(sName, sId, tenantId, tx);
        const updatedSupplier = await tx.supplier.findUnique({ where: { id: sId } });

        return {
          message: `Cash receipt of ₹${decNum(recAmt).toLocaleString("en-IN")} recorded successfully`,
          supplier: serializeSupplier(updatedSupplier),
          ledgerEntry: serializeLedgerEntry(ledgerEntry),
          totals,
        };
      } else if (type === "ISSUE") {
        const goldWt = roundMetal(fineGoldWeight || 0);
        if (goldWt.lte(0)) throw new Error("Valid fine gold weight is required");

        const vNo = await SequenceService.nextVoucherNumber(tenantId, "G-DIY", tx);
        const ledgerEntry = await tx.ledgerEntry.create({
          data: {
            tenantId,
            voucher: vNo,
            vno: vNo,
            date: txDate,
            partyType: "SUPPLIER",
            supplierId: sId,
            partyId: sId,
            party: sName,
            account: "Fine Gold Account",
            particulars: narration || `Fine gold (${decNum(goldWt)}g) issued to ${sName}`,
            debit: toDec(0),
            credit: toDec(0),
            metalType: "Gold",
            grossWeight: goldWt,
            fineWeight: goldWt,
            goldDebit: goldWt,
            goldCredit: toDec(0),
            voucherType: "Gold Diya",
            sourceType: "SUPPLIER_GOLD_ISSUE",
            sourceId: sId,
            notes: narration || "Supplier Fine Gold Issue",
            createdBy: actor,
          },
        });

        await LedgerService.recordTransaction(
          {
            tenantId,
            module: "SUPPLIER",
            subModule: "GOLD_SETTLEMENT",
            transactionType: "ISSUE",
            transactionDate: txDate,
            referenceType: "SUPPLIER_GOLD_ISSUE",
            referenceId: ledgerEntry.id,
            referenceNumber: vNo,
            partyType: "Supplier",
            partyId: sId,
            partyName: sName,
            grossWeight: decNum(goldWt),
            fineWeight: decNum(goldWt),
            outWeight: decNum(goldWt),
            outFineWeight: decNum(goldWt),
            performedBy: actor,
            notes: narration || `Fine gold (${decNum(goldWt)}g) issued to ${sName}`,
          },
          tx
        );

        const totals = await recalculateSupplierTotals(sName, sId, tenantId, tx);
        const updatedSupplier = await tx.supplier.findUnique({ where: { id: sId } });

        return {
          message: `Fine gold of ${decNum(goldWt)}g issued to supplier successfully`,
          supplier: serializeSupplier(updatedSupplier),
          ledgerEntry: serializeLedgerEntry(ledgerEntry),
          totals,
        };
      } else if (type === "GOLD_RECEIPT" || type === "RECEIVE" || type === "GOLD_RECEIVE") {
        const goldWt = roundMetal(fineGoldWeight || 0);
        if (goldWt.lte(0)) throw new Error("Valid fine gold weight is required");

        const vNo = await SequenceService.nextVoucherNumber(tenantId, "G-JAM", tx);
        const ledgerEntry = await tx.ledgerEntry.create({
          data: {
            tenantId,
            voucher: vNo,
            vno: vNo,
            date: txDate,
            partyType: "SUPPLIER",
            supplierId: sId,
            partyId: sId,
            party: sName,
            account: "Fine Gold Account",
            particulars: narration || `Fine gold (${decNum(goldWt)}g) received from ${sName}`,
            debit: toDec(0),
            credit: toDec(0),
            metalType: "Gold",
            grossWeight: goldWt,
            fineWeight: goldWt,
            goldDebit: toDec(0),
            goldCredit: goldWt,
            voucherType: "Gold Jama",
            sourceType: "SUPPLIER_GOLD_RECEIPT",
            sourceId: sId,
            notes: narration || "Supplier Fine Gold Receipt",
            createdBy: actor,
          },
        });

        await LedgerService.recordTransaction(
          {
            tenantId,
            module: "SUPPLIER",
            subModule: "GOLD_SETTLEMENT",
            transactionType: "RECEIVE",
            transactionDate: txDate,
            referenceType: "SUPPLIER_GOLD_RECEIPT",
            referenceId: ledgerEntry.id,
            referenceNumber: vNo,
            partyType: "Supplier",
            partyId: sId,
            partyName: sName,
            grossWeight: decNum(goldWt),
            fineWeight: decNum(goldWt),
            inWeight: decNum(goldWt),
            inFineWeight: decNum(goldWt),
            performedBy: actor,
            notes: narration || `Fine gold (${decNum(goldWt)}g) received from ${sName}`,
          },
          tx
        );

        const totals = await recalculateSupplierTotals(sName, sId, tenantId, tx);
        const updatedSupplier = await tx.supplier.findUnique({ where: { id: sId } });

        return {
          message: `Fine gold of ${decNum(goldWt)}g received from supplier successfully`,
          supplier: serializeSupplier(updatedSupplier),
          ledgerEntry: serializeLedgerEntry(ledgerEntry),
          totals,
        };
      } else if (type === "BHAV_KAAT") {
        const fine = roundMetal(fineGoldWeight || req.body.fineWeight || req.body.weight || 0);
        const rate = roundCash(req.body.ratePerGram || req.body.rate || req.body.goldRate || 0);
        const metal = String(req.body.metalType || "Gold");

        if (fine.lte(0) || rate.lte(0)) {
          throw new Error("Valid fine weight (> 0) and rate per gram (> 0) are required for Bhav Kaat");
        }

        const valuationAmount = roundCash(mulDec(fine, rate));
        const vNo = await SequenceService.nextVoucherNumber(tenantId, "B-KAT-SUP", tx);

        const currentGold = toDec(supplier!.fineGoldBalance);
        const isDenaToCashDena =
          req.body.rateCutType === "GOLD_DENA_TO_CASH_DENA" ||
          (!req.body.rateCutType && currentGold.lte(0));

        let goldDr = toDec(0);
        let goldCr = toDec(0);
        let cashDr = toDec(0);
        let cashCr = toDec(0);

        if (isDenaToCashDena) {
          goldDr = fine;
          cashCr = valuationAmount;
        } else {
          goldCr = fine;
          cashDr = valuationAmount;
        }

        const particularText =
          narration ||
          `Bhav Kaat (${metal} Rate Cut) - Converted ${decNum(fine)}g Fine ${metal} @ ₹${decNum(rate).toLocaleString("en-IN")}/g = ₹${decNum(valuationAmount).toLocaleString("en-IN")} ${isDenaToCashDena ? "Cash Cr (Payable)" : "Cash Dr (Receivable)"}`;

        const ledgerEntry = await tx.ledgerEntry.create({
          data: {
            tenantId,
            voucher: vNo,
            vno: vNo,
            date: txDate,
            partyType: "SUPPLIER",
            supplierId: sId,
            partyId: sId,
            party: sName,
            account: `${metal} & Cash Settlement`,
            particulars: particularText,
            debit: cashDr,
            credit: cashCr,
            balance: toDec(0),
            balanceType: "Settled",
            voucherType: "Bhaav Kaat",
            metalType: metal,
            fineWeight: fine,
            ratePerGram: rate,
            goldDebit: metal === "Gold" ? goldDr : toDec(0),
            goldCredit: metal === "Gold" ? goldCr : toDec(0),
            silverDebit: metal === "Silver" ? goldDr : toDec(0),
            silverCredit: metal === "Silver" ? goldCr : toDec(0),
            sourceType: "BHAV_KAAT",
            sourceId: sId,
            notes: narration || "Supplier Bhav Kaat Rate Cut",
            createdBy: actor,
          },
        });

        await LedgerService.recordTransaction(
          {
            tenantId,
            module: "SUPPLIER",
            subModule: "SETTLEMENT",
            transactionType: "BHAV_KAAT",
            transactionDate: txDate,
            referenceType: "SUPPLIER_BHAV_KAAT",
            referenceId: ledgerEntry.id,
            referenceNumber: vNo,
            partyType: "Supplier",
            partyId: sId,
            partyName: sName,
            totalAmount: decNum(valuationAmount),
            creditAmount: decNum(cashCr),
            debitAmount: decNum(cashDr),
            performedBy: actor,
            notes: particularText,
          },
          tx
        );

        const totals = await recalculateSupplierTotals(sName, sId, tenantId, tx);
        const updatedSupplier = await tx.supplier.findUnique({ where: { id: sId } });

        return {
          message: `Bhav Kaat voucher recorded for ${decNum(fine)}g @ ₹${decNum(rate).toLocaleString("en-IN")}/g (Total: ₹${decNum(valuationAmount).toLocaleString("en-IN")})`,
          supplier: serializeSupplier(updatedSupplier),
          ledgerEntry: serializeLedgerEntry(ledgerEntry),
          totals,
        };
      } else {
        throw new Error("Invalid settlement type");
      }
    });

    res.status(201).json(result);
  } catch (error: any) {
    console.error("[recordSupplierSettlement Error]", error);
    const status = error.message?.includes("Invalid settlement") || error.message?.includes("required") ? 400 : 500;
    res.status(status).json({ error: error.message });
  }
};
