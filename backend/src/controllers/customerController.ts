import { Request, Response } from "express";
import { Prisma } from "@prisma/client";
import { prisma, DbClient } from "../config/prisma";
import { getRequestTenantId } from "../middleware/authMiddleware";
import { BootstrapService } from "../services/BootstrapService";
import { CustomerLedgerPostingService } from "../services/CustomerLedgerPostingService";
import { SequenceService } from "../services/SequenceService";
import { LedgerService } from "../services/LedgerService";
import { isUuid, toDec, decNum, roundCash, roundMetal, roundPurity, parseSafeDate } from "../utils/decimal";
import { serializeCustomer } from "../utils/serializer";

function serializeExpenseHead(eh: any) {
  return {
    ...eh,
    _id: eh.id,
    type: eh.group,
    status: eh.isActive ? "Active" : "Inactive",
    outstanding: 0,
    goldBalance: 0,
    silverBalance: 0,
    openingBalance: {
      amount: decNum(eh.openingCash),
      amountType: eh.openingCashType || "Dr",
      goldFine: 0,
      goldFineType: "Dr",
      silverFine: 0,
      silverFineType: "Dr",
    },
  };
}

export const syncCustomerInvoices = async (partyName: string, partyId?: string, tenantId?: string) => {
  return CustomerLedgerPostingService.syncCustomerInvoices(partyName, partyId, tenantId);
};

export const recalculateCustomerTotals = async (
  partyName: string,
  partyId?: string,
  tenantId?: string,
  tx?: DbClient
) => {
  try {
    const totals = await CustomerLedgerPostingService.recalculateTotals(partyName, partyId, tenantId, tx);
    return {
      outstanding: totals.cashBalance,
      goldBalance: totals.goldBalance,
      silverBalance: totals.silverBalance,
      totalSales: totals.totalSales,
      totalPurchases: totals.totalPurchases,
      totalJama: totals.totalJama,
      totalDiya: totals.totalDiya,
      totalGoldReceived: totals.totalGoldReceived,
      totalGoldIssued: totals.totalGoldIssued,
      totalSilverReceived: totals.totalSilverReceived,
      totalSilverIssued: totals.totalSilverIssued,
    };
  } catch (err) {
    console.error("[recalculateCustomerTotals Error]", err);
    return null;
  }
};

export const getCustomers = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const { status, type, group, q, includeExpenses } = req.query;

    const groupStr = typeof group === "string" ? group : "";
    const isExpenseQuery = groupStr.toUpperCase().includes("EXPENSES");

    if (isExpenseQuery) {
      const expWhere: Prisma.ExpenseHeadWhereInput = { tenantId, isActive: true };
      if (groupStr && groupStr !== "all") {
        expWhere.group = { equals: groupStr, mode: "insensitive" };
      }
      if (q) {
        const qs = String(q).trim();
        expWhere.OR = [
          { name: { contains: qs, mode: "insensitive" } },
          { code: { contains: qs, mode: "insensitive" } },
        ];
      }
      const heads = await prisma.expenseHead.findMany({ where: expWhere, orderBy: { name: "asc" } });
      res.json(heads.map(serializeExpenseHead));
      return;
    }

    const where: Prisma.CustomerWhereInput = { tenantId };
    if (status && status !== "all") {
      where.status = String(status);
    } else if (!status) {
      where.isActive = true;
    }
    if (type && type !== "all") {
      where.type = String(type);
    }
    if (group && group !== "all") {
      where.group = String(group);
    }
    if (q) {
      const qs = String(q).trim();
      where.OR = [
        { name: { contains: qs, mode: "insensitive" } },
        { phone: { contains: qs, mode: "insensitive" } },
        { mobile: { contains: qs, mode: "insensitive" } },
        { city: { contains: qs, mode: "insensitive" } },
        { code: { contains: qs, mode: "insensitive" } },
        { shopName: { contains: qs, mode: "insensitive" } },
      ];
    }

    const customers = await prisma.customer.findMany({
      where,
      orderBy: { name: "asc" },
    });

    const result: any[] = customers.map(serializeCustomer);

    if (includeExpenses === "true") {
      const heads = await prisma.expenseHead.findMany({
        where: { tenantId, isActive: true },
        orderBy: { name: "asc" },
      });
      result.push(...heads.map(serializeExpenseHead));
    }

    res.json(result);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

export const getCustomerById = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const id = String(req.params.id);

    let customer = null;
    if (isUuid(id)) {
      customer = await prisma.customer.findFirst({ where: { id, tenantId } });
    }
    if (!customer) {
      customer = await prisma.customer.findFirst({
        where: {
          tenantId,
          OR: [
            { code: { equals: id, mode: "insensitive" } },
            { name: { equals: id, mode: "insensitive" } },
          ],
        },
      });
    }

    if (customer) {
      res.json(serializeCustomer(customer));
      return;
    }

    // Fallback check in ExpenseHeads for UI compatibility
    const expHead = isUuid(id)
      ? await prisma.expenseHead.findFirst({ where: { id, tenantId } })
      : await prisma.expenseHead.findFirst({
          where: {
            tenantId,
            OR: [{ code: id }, { name: { equals: id, mode: "insensitive" } }],
          },
        });
    if (expHead) {
      res.json(serializeExpenseHead(expHead));
      return;
    }

    res.status(404).json({ error: "Customer not found" });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};

export const createCustomer = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const cleanName = String(req.body.name || "").trim();

    if (!cleanName) {
      res.status(400).json({ error: "Customer / account name is required" });
      return;
    }

    const reqGroup = String(req.body.group || "CUSTOMER").trim();

    // Route Expense Heads created via Customer API to normalized expense_heads table
    if (reqGroup.toUpperCase().includes("EXPENSES")) {
      const existingHead = await prisma.expenseHead.findFirst({
        where: { tenantId, name: { equals: cleanName, mode: "insensitive" } },
      });
      if (existingHead) {
        res.status(400).json({
          error: `Expense Head "${existingHead.name}" already exists!`,
          existing: serializeExpenseHead(existingHead),
        });
        return;
      }
      const code =
        String(req.body.code || "").trim() ||
        (await SequenceService.nextDocumentCode(tenantId, "EXP-ACC", 3, "-"));

      const head = await prisma.expenseHead.create({
        data: {
          tenantId,
          code,
          name: cleanName,
          group: reqGroup,
          openingCash: roundCash(req.body.openingBalance?.amount || 0),
          openingCashType: String(req.body.openingBalance?.amountType || "Dr"),
        },
      });
      res.status(201).json(serializeExpenseHead(head));
      return;
    }

    const cleanPhone = String(req.body.phone || req.body.mobile || "").trim().replace(/\D/g, "");

    const existingName = await prisma.customer.findFirst({
      where: { tenantId, name: { equals: cleanName, mode: "insensitive" } },
    });
    if (existingName) {
      res.status(400).json({
        error: `Customer with name "${existingName.name}" already exists!`,
        existing: serializeCustomer(existingName),
      });
      return;
    }

    if (cleanPhone && cleanPhone.length >= 10) {
      const last10 = cleanPhone.slice(-10);
      const existingPhone = await prisma.customer.findFirst({
        where: {
          tenantId,
          OR: [
            { phone: { contains: last10 } },
            { mobile: { contains: last10 } },
          ],
        },
      });
      if (existingPhone) {
        res.status(400).json({
          error: `Customer with phone number "${cleanPhone}" already exists!`,
          existing: serializeCustomer(existingPhone),
        });
        return;
      }
    }

    const saved = await prisma.$transaction(async (tx) => {
      let code = String(req.body.code || "").trim();
      if (!code) {
        await SequenceService.bumpSequenceFloor(tenantId, "CUST_CODE", "", 1000, tx);
        const seq = await SequenceService.nextSequence(tenantId, "CUST_CODE", "", tx);
        code = String(seq).padStart(4, "0");
      }

      const opAmt = roundCash(req.body.openingBalance?.amount ?? req.body.outstanding ?? 0);
      const opType = String(req.body.openingBalance?.amountType || req.body.openingBalanceType || "Receivable");
      const initialOutstanding =
        opType === "Receivable" || opType === "Dr" || opType === "Lena Hai"
          ? opAmt.abs()
          : opAmt.abs().negated();

      const opGold = roundMetal(req.body.openingBalance?.goldFine ?? 0);
      const opGoldType = String(req.body.openingBalance?.goldFineType || "Dr");
      const initialGold =
        opGoldType === "Dr" || opGoldType === "Gold Lena" ? opGold.abs() : opGold.abs().negated();

      const opSilver = roundMetal(req.body.openingBalance?.silverFine ?? 0);
      const opSilverType = String(req.body.openingBalance?.silverFineType || "Dr");
      const initialSilver =
        opSilverType === "Dr" || opSilverType === "Silver Lena" ? opSilver.abs() : opSilver.abs().negated();

      const { date: balDate } = req.body.openingBalance?.balDate
        ? parseSafeDate(req.body.openingBalance.balDate)
        : { date: new Date() };

      const created = await tx.customer.create({
        data: {
          tenantId,
          code,
          acNo: String(req.body.acNo || ""),
          name: cleanName,
          shopName: String(req.body.shopName || ""),
          type: String(req.body.type || "Wholesaler"),
          group: reqGroup,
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
          credit: roundCash(req.body.credit || 0),
          creditLimit: roundCash(req.body.creditLimit !== undefined ? req.body.creditLimit : 500000),
          paymentTerms: Number(req.body.paymentTerms || 30),
          outstanding: initialOutstanding,
          openingBalanceType: String(req.body.openingBalanceType || "Receivable"),
          goldBalance: initialGold,
          silverBalance: initialSilver,
          openingGoldFine: opGold.abs(),
          openingGoldFineType: opGoldType,
          openingSilverFine: opSilver.abs(),
          openingSilverFineType: opSilverType,
          openingAmount: opAmt.abs(),
          openingAmountType: opType,
          openingBalDate: req.body.openingBalance?.balDate ? balDate : null,
          openingProfitPercent: roundPurity(req.body.openingBalance?.profitPercent || 0),
          avatarUrl: String(req.body.avatarUrl || ""),
          notes: String(req.body.notes || ""),
          createdBy: String(req.body.createdBy || req.user?.name || "System Admin"),
          updatedBy: String(req.body.updatedBy || req.user?.name || "System Admin"),
        },
      });

      await CustomerLedgerPostingService.postOpeningBalance(created, tenantId, tx);

      await LedgerService.logAudit(
        {
          tenantId,
          user: req.user?.name || "System Admin",
          userId: req.user?.userId || "",
          role: req.user?.role || "ADMIN",
          action: "CREATE",
          module: "CUSTOMER",
          recordId: created.id,
          recordTitle: created.name,
          newValue: serializeCustomer(created),
          notes: `Created customer ${created.name} (${created.code})`,
        },
        tx
      );

      return tx.customer.findUnique({ where: { id: created.id } });
    });

    res.status(201).json(serializeCustomer(saved));
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

export const updateCustomer = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const id = String(req.params.id);

    const existing = isUuid(id)
      ? await prisma.customer.findFirst({ where: { id, tenantId } })
      : await prisma.customer.findFirst({ where: { tenantId, code: id } });

    if (!existing) {
      // Check expense heads
      const eh = isUuid(id)
        ? await prisma.expenseHead.findFirst({ where: { id, tenantId } })
        : await prisma.expenseHead.findFirst({ where: { tenantId, code: id } });
      if (!eh) {
        res.status(404).json({ error: "Customer not found" });
        return;
      }
      const updatedEh = await prisma.expenseHead.update({
        where: { id: eh.id },
        data: {
          name: req.body.name !== undefined ? String(req.body.name).trim() : eh.name,
          group: req.body.group !== undefined ? String(req.body.group) : eh.group,
          isActive: req.body.isActive !== undefined ? Boolean(req.body.isActive) : eh.isActive,
        },
      });
      res.json(serializeExpenseHead(updatedEh));
      return;
    }

    const updated = await prisma.$transaction(async (tx) => {
      const b = req.body;
      const saved = await tx.customer.update({
        where: { id: existing.id },
        data: {
          acNo: b.acNo !== undefined ? String(b.acNo) : existing.acNo,
          name: b.name !== undefined ? String(b.name).trim() : existing.name,
          shopName: b.shopName !== undefined ? String(b.shopName) : existing.shopName,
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
          creditLimit: b.creditLimit !== undefined ? roundCash(b.creditLimit) : existing.creditLimit,
          paymentTerms: b.paymentTerms !== undefined ? Number(b.paymentTerms) : existing.paymentTerms,
          avatarUrl: b.avatarUrl !== undefined ? String(b.avatarUrl) : existing.avatarUrl,
          notes: b.notes !== undefined ? String(b.notes) : existing.notes,
          isActive: b.isActive !== undefined ? Boolean(b.isActive) : existing.isActive,
          updatedBy: String(b.updatedBy || req.user?.name || "System Admin"),
        },
      });

      await recalculateCustomerTotals(saved.name, saved.id, tenantId, tx);

      const refreshed = await tx.customer.findUnique({ where: { id: saved.id } });
      await LedgerService.logAudit(
        {
          tenantId,
          user: req.user?.name || "System Admin",
          userId: req.user?.userId || "",
          role: req.user?.role || "ADMIN",
          action: "UPDATE",
          module: "CUSTOMER",
          recordId: saved.id,
          recordTitle: saved.name,
          oldValue: serializeCustomer(existing),
          newValue: serializeCustomer(refreshed),
          notes: `Updated customer ${saved.name}`,
        },
        tx
      );
      return refreshed;
    });

    res.json(serializeCustomer(updated));
  } catch (error) {
    res.status(400).json({ error: (error as Error).message });
  }
};

export const deleteCustomer = async (req: Request, res: Response): Promise<void> => {
  try {
    const tenantId = await BootstrapService.resolveTenantId(getRequestTenantId(req));
    const id = String(req.params.id);
    const archiveMode = req.query.archive === "true";

    const existing = isUuid(id)
      ? await prisma.customer.findFirst({ where: { id, tenantId } })
      : await prisma.customer.findFirst({ where: { tenantId, code: id } });

    if (!existing) {
      const eh = isUuid(id)
        ? await prisma.expenseHead.findFirst({ where: { id, tenantId } })
        : await prisma.expenseHead.findFirst({ where: { tenantId, code: id } });
      if (!eh) {
        res.status(404).json({ error: "Customer not found" });
        return;
      }
      const linkedExp = await prisma.ledgerEntry.count({
        where: { tenantId, expenseHeadId: eh.id },
      });
      if (linkedExp > 0) {
        const archived = await prisma.expenseHead.update({
          where: { id: eh.id },
          data: { isActive: false },
        });
        res.json({ message: "Expense head archived (historical ledger entries preserved)", deleted: serializeExpenseHead(archived) });
        return;
      }
      const deletedEh = await prisma.expenseHead.delete({ where: { id: eh.id } });
      res.json({ message: "Expense head deleted", deleted: serializeExpenseHead(deletedEh) });
      return;
    }

    const invoiceCount = await prisma.invoice.count({
      where: { tenantId, customerId: existing.id },
    });
    const nonOpeningLedgerCount = await prisma.ledgerEntry.count({
      where: {
        tenantId,
        OR: [{ customerId: existing.id }, { partyId: existing.id }],
        sourceType: { not: "OPENING_BALANCE" },
      },
    });

    if (invoiceCount > 0 || nonOpeningLedgerCount > 0) {
      if (archiveMode) {
        const archived = await prisma.customer.update({
          where: { id: existing.id },
          data: { isActive: false, status: "Archived", updatedBy: req.user?.name || "System Admin" },
        });
        res.json({
          message: "Customer archived softly; all historical invoices and ledger entries remain intact",
          deleted: serializeCustomer(archived),
          archived: true,
        });
        return;
      }

      res.status(409).json({
        error:
          "Cannot permanently delete a customer with existing invoices or financial ledger history. Historical accounting records cannot be erased; pass ?archive=true to archive the customer or reverse transactions instead.",
        invoiceCount,
        ledgerEntryCount: nonOpeningLedgerCount,
      });
      return;
    }

    const deleted = await prisma.$transaction(async (tx) => {
      // Remove pure opening balance entry if zero business transactions exist
      await tx.ledgerEntry.deleteMany({
        where: {
          tenantId,
          OR: [{ customerId: existing.id }, { partyId: existing.id }],
          sourceType: "OPENING_BALANCE",
        },
      });
      const del = await tx.customer.delete({ where: { id: existing.id } });
      await LedgerService.logAudit(
        {
          tenantId,
          user: req.user?.name || "System Admin",
          userId: req.user?.userId || "",
          role: req.user?.role || "ADMIN",
          action: "DELETE",
          module: "CUSTOMER",
          recordId: del.id,
          recordTitle: del.name,
          oldValue: serializeCustomer(del),
          notes: `Deleted unreferenced customer ${del.name}`,
        },
        tx
      );
      return del;
    });

    res.json({
      message: "Customer deleted successfully",
      deleted: serializeCustomer(deleted),
    });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
};
