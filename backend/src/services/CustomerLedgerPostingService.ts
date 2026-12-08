import { Prisma } from "@prisma/client";
import { prisma, DbClient } from "../config/prisma";
import { BootstrapService } from "./BootstrapService";
import { InventoryService } from "./InventoryService";
import { SequenceService } from "./SequenceService";
import { LedgerService } from "./LedgerService";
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
  absDec,
  maxDec,
  minDec,
  parseSafeDate,
  formatIsoDate,
} from "../utils/decimal";
import { serializeLedgerEntry } from "../utils/serializer";

export interface CashTransactionParams {
  tenantId?: string;
  partyName: string;
  partyId?: string;
  amount: number;
  date?: string;
  paymentMode?: "Cash" | "Bank" | "UPI" | "Cheque" | "Other";
  referenceNo?: string;
  bankName?: string;
  notes?: string;
  linkedInvoiceId?: string;
  allocatedInvoiceIds?: string[];
  createdBy?: string;
}

export interface MetalTransactionParams {
  tenantId?: string;
  partyName: string;
  partyId?: string;
  metalType: "Gold" | "Silver";
  grossWeight: number;
  lessWeight?: number;
  purity?: number;
  touch?: number;
  netWeight?: number;
  fineWeight?: number;
  ratePerGram?: number;
  date?: string;
  notes?: string;
  sourceReference?: string;
  linkedInvoiceId?: string;
  allocatedInvoiceIds?: string[];
  createdBy?: string;
}

export interface BhavKaatParams {
  tenantId?: string;
  partyName: string;
  partyId?: string;
  metalType: "Gold" | "Silver";
  fineWeight: number;
  grossWeight?: number;
  touch?: number;
  ratePerGram: number;
  date?: string;
  direction?: "GoldToCash" | "CashToGold" | "MetalToCash" | "CashToMetal";
  conversionType?: string;
  notes?: string;
  createdBy?: string;
}

export interface MixedSettlementParams {
  tenantId?: string;
  partyName: string;
  partyId?: string;
  date?: string;
  notes?: string;
  createdBy?: string;
  allocatedInvoiceIds?: string[];
  cash?: {
    amount: number;
    paymentMode?: "Cash" | "Bank" | "UPI" | "Cheque" | "Other";
    referenceNo?: string;
  };
  gold?: {
    grossWeight?: number;
    lessWeight?: number;
    purity?: number;
    fineGold: number;
    valuationRate: number;
  };
  silver?: {
    grossWeight?: number;
    lessWeight?: number;
    purity?: number;
    fineSilver: number;
    valuationRate: number;
  };
}

async function runInTx<T>(parentTx: DbClient | undefined, fn: (tx: DbClient) => Promise<T>): Promise<T> {
  if (parentTx) return fn(parentTx);
  return prisma.$transaction(async (tx) => fn(tx), { timeout: 15000, maxWait: 5000 });
}

export class CustomerLedgerPostingService {
  /**
   * Generates a deterministic, atomic voucher number backed by PostgreSQL document_sequences
   */
  public static async generateVoucherNumber(prefix: string, tenantId?: string, db: DbClient = prisma): Promise<string> {
    const resolvedTenantId = await BootstrapService.resolveTenantId(tenantId, db);
    return SequenceService.nextVoucherNumber(resolvedTenantId, prefix, db);
  }

  /**
   * Find customer record securely by UUID or exact case-insensitive name/code within tenant
   */
  public static async findCustomer(partyName: string, partyId?: string, tenantId?: string, db: DbClient = prisma) {
    const resolvedTenantId = await BootstrapService.resolveTenantId(tenantId, db);
    if (partyId && isUuid(partyId)) {
      const cust = await db.customer.findFirst({
        where: { id: partyId.trim(), tenantId: resolvedTenantId },
      });
      if (cust) return cust;
    }
    if (partyName && partyName.trim()) {
      const cleanName = partyName.trim();
      const cust = await db.customer.findFirst({
        where: {
          tenantId: resolvedTenantId,
          OR: [
            { name: { equals: cleanName, mode: "insensitive" } },
            { code: { equals: cleanName, mode: "insensitive" } },
          ],
        },
      });
      if (cust) return cust;
    }
    return null;
  }

  /**
   * Resolve invoice IDs (UUID or invoice/bill number) belonging to tenant into real Invoice UUIDs
   */
  private static async resolveInvoiceIds(
    tenantId: string,
    rawIds: string[] | undefined,
    db: DbClient
  ): Promise<string[]> {
    if (!rawIds || rawIds.length === 0) return [];
    const seen = new Set<string>();
    const uuids: string[] = [];
    const nos: string[] = [];
    for (const raw of rawIds) {
      const clean = String(raw || "").trim();
      if (!clean) continue;
      if (isUuid(clean)) uuids.push(clean);
      else nos.push(clean);
    }

    const orFilters: any[] = [];
    if (uuids.length > 0) orFilters.push({ id: { in: uuids } });
    if (nos.length > 0) {
      orFilters.push({ no: { in: nos } });
      orFilters.push({ billNo: { in: nos } });
    }
    if (orFilters.length === 0) return [];

    const found = await db.invoice.findMany({
      where: { tenantId, OR: orFilters },
      select: { id: true },
    });
    for (const f of found) seen.add(f.id);
    return Array.from(seen);
  }

  /**
   * Create LedgerInvoiceAllocation rows for a ledger entry
   */
  private static async createAllocations(
    ledgerEntryId: string,
    invoiceIds: string[],
    db: DbClient
  ): Promise<void> {
    if (!invoiceIds || invoiceIds.length === 0) return;
    await db.ledgerInvoiceAllocation.createMany({
      data: invoiceIds.map((invoiceId) => ({
        ledgerEntryId,
        invoiceId,
        allocatedAmount: toDec(0),
        allocatedGoldFine: toDec(0),
      })),
      skipDuplicates: true,
    });
  }

  /**
   * Single Source of Truth: Recomputes Cash, Gold, Silver balances & turnover from PostgreSQL ledger entries
   */
  public static async recalculateTotals(
    partyName: string,
    partyId?: string,
    tenantId?: string,
    parentTx?: DbClient
  ): Promise<{
    cashBalance: number;
    goldBalance: number;
    silverBalance: number;
    totalSales: number;
    totalPurchases: number;
    totalJama: number;
    totalDiya: number;
    totalGoldReceived: number;
    totalGoldIssued: number;
    totalSilverReceived: number;
    totalSilverIssued: number;
  }> {
    return runInTx(parentTx, async (tx) => {
      const resolvedTenantId = await BootstrapService.resolveTenantId(tenantId, tx);
      const customer = await this.findCustomer(partyName, partyId, resolvedTenantId, tx);
      const targetName = customer ? customer.name : partyName;
      const targetId = customer ? customer.id : partyId;

      const orFilters: Prisma.LedgerEntryWhereInput[] = [];
      if (customer) {
        orFilters.push({ customerId: customer.id });
        orFilters.push({ partyId: customer.id });
      } else if (targetId && isUuid(targetId)) {
        orFilters.push({ customerId: targetId });
        orFilters.push({ partyId: targetId });
      }
      if (targetName && targetName.trim()) {
        orFilters.push({ party: { equals: targetName.trim(), mode: "insensitive" } });
        orFilters.push({ account: { equals: targetName.trim(), mode: "insensitive" } });
      }

      if (orFilters.length === 0) {
        return {
          cashBalance: 0,
          goldBalance: 0,
          silverBalance: 0,
          totalSales: 0,
          totalPurchases: 0,
          totalJama: 0,
          totalDiya: 0,
          totalGoldReceived: 0,
          totalGoldIssued: 0,
          totalSilverReceived: 0,
          totalSilverIssued: 0,
        };
      }

      const entries = await tx.ledgerEntry.findMany({
        where: {
          tenantId: resolvedTenantId,
          isCancelled: false,
          isReversed: false,
          reversalOfTransactionId: null,
          sourceType: { not: "REVERSAL" },
          OR: orFilters,
        },
        select: {
          voucherType: true,
          sourceType: true,
          debit: true,
          credit: true,
          goldDebit: true,
          goldCredit: true,
          silverDebit: true,
          silverCredit: true,
        },
      });

      let totalCashDr = toDec(0);
      let totalCashCr = toDec(0);
      let totalGoldDr = toDec(0);
      let totalGoldCr = toDec(0);
      let totalSilverDr = toDec(0);
      let totalSilverCr = toDec(0);

      let totalSales = toDec(0);
      let totalPurchases = toDec(0);
      let totalJama = toDec(0);
      let totalDiya = toDec(0);

      for (const e of entries) {
        if ((e.voucherType || "").toLowerCase() === "reversal") continue;

        const dr = toDec(e.debit);
        const cr = toDec(e.credit);
        totalCashDr = addDec(totalCashDr, dr);
        totalCashCr = addDec(totalCashCr, cr);

        const gDr = toDec(e.goldDebit);
        const gCr = toDec(e.goldCredit);
        totalGoldDr = addDec(totalGoldDr, gDr);
        totalGoldCr = addDec(totalGoldCr, gCr);

        const sDr = toDec(e.silverDebit);
        const sCr = toDec(e.silverCredit);
        totalSilverDr = addDec(totalSilverDr, sDr);
        totalSilverCr = addDec(totalSilverCr, sCr);

        const vType = (e.voucherType || "").toLowerCase();
        if (vType.includes("sale")) totalSales = addDec(totalSales, dr);
        else if (vType.includes("purchase")) totalPurchases = addDec(totalPurchases, cr);
        else if (vType.includes("jama") || vType.includes("receipt")) totalJama = addDec(totalJama, cr);
        else if (vType.includes("diya") || vType.includes("payment")) totalDiya = addDec(totalDiya, dr);
      }

      const netCash = roundCash(subDec(totalCashDr, totalCashCr));
      const netGold = roundMetal(subDec(totalGoldDr, totalGoldCr));
      const netSilver = roundMetal(subDec(totalSilverDr, totalSilverCr));

      const result = {
        cashBalance: decNum(netCash),
        goldBalance: decNum(netGold),
        silverBalance: decNum(netSilver),
        totalSales: decNum(roundCash(totalSales)),
        totalPurchases: decNum(roundCash(totalPurchases)),
        totalJama: decNum(roundCash(totalJama)),
        totalDiya: decNum(roundCash(totalDiya)),
        totalGoldReceived: decNum(roundMetal(totalGoldCr)),
        totalGoldIssued: decNum(roundMetal(totalGoldDr)),
        totalSilverReceived: decNum(roundMetal(totalSilverCr)),
        totalSilverIssued: decNum(roundMetal(totalSilverDr)),
      };

      if (customer) {
        await tx.customer.update({
          where: { id: customer.id },
          data: {
            outstanding: netCash,
            goldBalance: netGold,
            silverBalance: netSilver,
            totalSales: roundCash(totalSales),
            totalPurchases: roundCash(totalPurchases),
            totalJama: roundCash(totalJama),
            totalDiya: roundCash(totalDiya),
            totalGoldReceived: roundMetal(totalGoldCr),
            totalGoldIssued: roundMetal(totalGoldDr),
            totalSilverReceived: roundMetal(totalSilverCr),
            totalSilverIssued: roundMetal(totalSilverDr),
          },
        });
      }

      await this.syncCustomerInvoices(targetName, targetId, resolvedTenantId, tx);
      return result;
    });
  }

  /**
   * Synchronizes customer invoices (rates, totals, balanceDue, status) against ledger payments & Bhav Kaat
   */
  public static async syncCustomerInvoices(
    partyName: string,
    partyId?: string,
    tenantId?: string,
    parentTx?: DbClient
  ): Promise<void> {
    await runInTx(parentTx, async (tx) => {
      const resolvedTenantId = await BootstrapService.resolveTenantId(tenantId, tx);
      if (!partyName && !partyId) return;
      const cleanName = (partyName || "").trim();

      const customer = await this.findCustomer(cleanName, partyId, resolvedTenantId, tx);

      const invOr: Prisma.InvoiceWhereInput[] = [];
      if (customer) invOr.push({ customerId: customer.id });
      if (cleanName) {
        invOr.push({ party: { equals: cleanName, mode: "insensitive" } });
        invOr.push({ partyName: { equals: cleanName, mode: "insensitive" } });
      }
      if (invOr.length === 0) return;

      const invoices = await tx.invoice.findMany({
        where: {
          tenantId: resolvedTenantId,
          isCancelled: false,
          OR: invOr,
        },
        include: {
          items: { orderBy: { lineOrder: "asc" } },
          settlements: true,
        },
        orderBy: [{ createdAt: "asc" }, { date: "asc" }, { id: "asc" }],
      });

      if (!invoices || invoices.length === 0) return;

      const ledgerOr: Prisma.LedgerEntryWhereInput[] = [];
      if (customer) {
        ledgerOr.push({ customerId: customer.id });
        ledgerOr.push({ partyId: customer.id });
      }
      if (cleanName) {
        ledgerOr.push({ party: { equals: cleanName, mode: "insensitive" } });
        ledgerOr.push({ account: { equals: cleanName, mode: "insensitive" } });
      }

      const entries = await tx.ledgerEntry.findMany({
        where: {
          tenantId: resolvedTenantId,
          isCancelled: false,
          isReversed: false,
          reversalOfTransactionId: null,
          sourceType: { not: "REVERSAL" },
          OR: ledgerOr,
        },
        include: {
          invoiceAllocations: true,
        },
        orderBy: [{ createdAt: "asc" }, { date: "asc" }, { id: "asc" }],
      });

      const invoiceMap = new Map<string, (typeof invoices)[number]>();
      for (const inv of invoices) {
        invoiceMap.set(inv.id, inv);
        const noKey = (inv.no || "").trim().toLowerCase();
        if (noKey) invoiceMap.set(noKey, inv);
        const billNoKey = (inv.billNo || "").trim().toLowerCase();
        if (billNoKey) invoiceMap.set(billNoKey, inv);
      }

      // Step A: Synchronize Bhav Kaat entries to pure-metal or unrated invoices
      const bhavKaatEntries = entries.filter((e) => {
        const vt = (e.voucherType || "").toLowerCase();
        const st = (e.sourceType || "").toUpperCase();
        return vt.includes("bhav") || vt.includes("bhaav") || st === "BHAV_KAAT";
      });

      for (const bk of bhavKaatEntries) {
        const bkRate = toDec(bk.ratePerGram);
        const bkFine = toDec(bk.fineWeight).gt(0)
          ? toDec(bk.fineWeight)
          : toDec(bk.goldCredit).gt(0)
          ? toDec(bk.goldCredit)
          : toDec(bk.silverCredit);
        const bkVNo = bk.voucher || bk.vno || "";
        const bkDate = formatIsoDate(bk.date) || new Date().toISOString().split("T")[0];
        const bkVal = toDec(bk.debit).gt(0) ? toDec(bk.debit) : roundCash(mulDec(bkFine, bkRate));

        if (bkRate.lte(0) || bkFine.lte(0)) continue;

        for (const inv of invoices) {
          const currentTotal = toDec(inv.total);
          const goldBhavs = inv.settlements.filter((s) => s.settlementCategory === "GOLD_BHAV");
          const hasExistingBhav = goldBhavs.some(
            (gb) =>
              (bkVNo && gb.vno === bkVNo) ||
              (toDec(gb.rate).eq(bkRate) && toDec(gb.fineWeight).eq(bkFine))
          );

          const hasUnrated = inv.items.some((it) => toDec(it.rate).lte(0));
          if (currentTotal.eq(0) || hasExistingBhav || hasUnrated) {
            let updatedItems = false;
            let itemsSubtotal = toDec(0);

            for (const it of inv.items) {
              const tch = toDec(it.tunch, 91.6);
              const wst = toDec(it.wstg, 0);
              const nw = toDec(it.netWeight, 0);
              const itFine = toDec(it.fineGold).gt(0)
                ? toDec(it.fineGold)
                : roundMetal(divDec(mulDec(nw, addDec(tch, wst)), 100));

              let itAmt = toDec(it.amount);
              if (toDec(it.rate).lte(0)) {
                itAmt = roundCash(mulDec(itFine, bkRate));
                await tx.invoiceItem.update({
                  where: { id: it.id },
                  data: { rate: bkRate, amount: itAmt },
                });
                it.rate = bkRate;
                it.amount = itAmt;
                updatedItems = true;
              }
              itemsSubtotal = addDec(itemsSubtotal, itAmt);
            }

            if (updatedItems || currentTotal.eq(0)) {
              const newTotal = maxDec(
                0,
                roundCash(
                  subDec(
                    addDec(
                      addDec(subDec(addDec(itemsSubtotal, inv.addSundryAmount), inv.lessSundryAmount), inv.rateDiffSundryAmount),
                      inv.roundOffSundryAmount
                    ),
                    inv.discount
                  )
                )
              );

              await tx.invoice.update({
                where: { id: inv.id },
                data: {
                  subtotal: roundCash(itemsSubtotal),
                  taxable: roundCash(itemsSubtotal),
                  total: newTotal,
                },
              });
              inv.subtotal = roundCash(itemsSubtotal);
              inv.taxable = roundCash(itemsSubtotal);
              inv.total = newTotal;

              if (!hasExistingBhav) {
                const createdBhav = await tx.invoiceSettlement.create({
                  data: {
                    invoiceId: inv.id,
                    settlementCategory: "GOLD_BHAV",
                    metalType: "Gold",
                    fineWeight: bkFine,
                    fineGold: bkFine,
                    rate: bkRate,
                    amount: roundCash(bkVal),
                    vno: bkVNo,
                    settlementDate: bkDate,
                  },
                });
                inv.settlements.push(createdBhav);
              }
            }
          }
        }
      }

      // Step B: Collect explicit & unallocated credits using Decimal precision
      const explicitAllocations = new Map<string, Prisma.Decimal>();
      const explicitGoldAllocations = new Map<string, Prisma.Decimal>();
      const explicitSilverAllocations = new Map<string, Prisma.Decimal>();
      let unallocatedCreditPool = toDec(0);
      let unallocatedGoldPool = toDec(0);
      let unallocatedSilverPool = toDec(0);

      for (const e of entries) {
        if ((e.voucherType || "").toLowerCase() === "reversal") continue;

        const credit = toDec(e.credit);
        const goldCr = toDec(e.goldCredit);
        const silverCr = toDec(e.silverCredit);

        const rawTargets: string[] = [];
        for (const alloc of e.invoiceAllocations || []) {
          rawTargets.push(alloc.invoiceId);
        }
        const meta = e.extraMetadata as any;
        if (meta && Array.isArray(meta.allocatedInvoiceIds)) {
          for (const tid of meta.allocatedInvoiceIds) {
            if (tid) rawTargets.push(String(tid).trim());
          }
        }
        if (e.linkedInvoiceId) rawTargets.push(e.linkedInvoiceId);
        if (e.linkedInvoiceNo) rawTargets.push(e.linkedInvoiceNo.trim());
        if ((e.sourceType === "CASH_RECEIPT" || e.sourceType === "GOLD_RECEIPT" || e.sourceType === "SILVER_RECEIPT") && e.sourceId) {
          rawTargets.push(e.sourceId.trim());
        }

        const matchedInvoiceIds = new Set<string>();
        for (const rt of rawTargets) {
          if (!rt) continue;
          const foundInv = invoiceMap.get(rt) || invoiceMap.get(rt.toLowerCase());
          if (foundInv) matchedInvoiceIds.add(foundInv.id);
        }

        if (credit.gt(0)) {
          if (matchedInvoiceIds.size > 0) {
            const share = divDec(credit, matchedInvoiceIds.size);
            for (const invId of matchedInvoiceIds) {
              explicitAllocations.set(invId, addDec(explicitAllocations.get(invId) || 0, share));
            }
          } else {
            unallocatedCreditPool = addDec(unallocatedCreditPool, credit);
          }
        }

        if (goldCr.gt(0)) {
          if (matchedInvoiceIds.size > 0) {
            const share = divDec(goldCr, matchedInvoiceIds.size);
            for (const invId of matchedInvoiceIds) {
              explicitGoldAllocations.set(invId, addDec(explicitGoldAllocations.get(invId) || 0, share));
            }
          } else {
            unallocatedGoldPool = addDec(unallocatedGoldPool, goldCr);
          }
        }

        if (silverCr.gt(0)) {
          if (matchedInvoiceIds.size > 0) {
            const share = divDec(silverCr, matchedInvoiceIds.size);
            for (const invId of matchedInvoiceIds) {
              explicitSilverAllocations.set(invId, addDec(explicitSilverAllocations.get(invId) || 0, share));
            }
          } else {
            unallocatedSilverPool = addDec(unallocatedSilverPool, silverCr);
          }
        }
      }

      // Step C: FIFO settlement calculation & Invoice balanceDue/status update
      for (const inv of invoices) {
        const invTotal = toDec(inv.total).gt(0) ? toDec(inv.total) : toDec(inv.taxable);

        let directMetalFineGold = toDec(0);
        let directMetalFineSilver = toDec(0);
        let directMetalVal = toDec(0);
        for (const mr of inv.settlements.filter((s) => s.settlementCategory === "METAL_RECEIPT")) {
          const isSilv = `${mr.metalType} ${mr.item}`.toLowerCase().includes("silv");
          const f = toDec(mr.fineWeight).gt(0)
            ? toDec(mr.fineWeight)
            : isSilv
            ? toDec(mr.fineSilver)
            : toDec(mr.fineGold);
          const rt = toDec(mr.rate);
          const amt = rt.gt(0) ? roundCash(mulDec(f, rt)) : toDec(mr.amount);
          if (isSilv) directMetalFineSilver = addDec(directMetalFineSilver, f);
          else directMetalFineGold = addDec(directMetalFineGold, f);
          directMetalVal = addDec(directMetalVal, amt);
        }

        let invFineGold = toDec(0);
        let invFineSilver = toDec(0);
        for (const it of inv.items) {
          const tch = toDec(it.tunch, 91.6);
          const wst = toDec(it.wstg, 0);
          const nw = toDec(it.netWeight, 0);
          const fg = toDec(it.fineGold).gt(0)
            ? toDec(it.fineGold)
            : roundMetal(divDec(mulDec(nw, addDec(tch, wst)), 100));
          const isSilv = `${it.unit} ${it.itemName} ${it.description}`.toLowerCase().includes("silv");
          if (isSilv) invFineSilver = addDec(invFineSilver, fg);
          else invFineGold = addDec(invFineGold, fg);
        }
        invFineGold = roundMetal(invFineGold);
        invFineSilver = roundMetal(invFineSilver);

        let newBalanceDue = toDec(0);
        let newStatus = inv.status;

        if (invTotal.gt(0)) {
          const directPaid = addDec(addDec(inv.cashAmount, inv.onlineAmount), addDec(inv.oldGold, directMetalVal));
          const linkedCredit = explicitAllocations.get(inv.id) || toDec(0);
          const explicitPaid = maxDec(directPaid, linkedCredit);

          let paidForThis = minDec(invTotal, explicitPaid);
          let remainingDue = maxDec(0, roundCash(subDec(invTotal, paidForThis)));

          if (remainingDue.gt(0) && unallocatedCreditPool.gt(0)) {
            const fromPool = minDec(remainingDue, unallocatedCreditPool);
            paidForThis = addDec(paidForThis, fromPool);
            remainingDue = maxDec(0, roundCash(subDec(remainingDue, fromPool)));
            unallocatedCreditPool = maxDec(0, roundCash(subDec(unallocatedCreditPool, fromPool)));
          }

          newBalanceDue = maxDec(0, roundCash(remainingDue));
          if (newBalanceDue.eq(0)) newStatus = "Paid";
          else if (paidForThis.gt(0) || directMetalFineGold.gt(0) || directMetalFineSilver.gt(0)) newStatus = "Partial";
          else newStatus = "Due";
        } else {
          const explicitGold = explicitGoldAllocations.get(inv.id) || toDec(0);
          let paidGoldForThis = maxDec(directMetalFineGold, explicitGold);
          let remainingGoldDue = maxDec(0, roundMetal(subDec(invFineGold, paidGoldForThis)));

          if (remainingGoldDue.gt(0) && unallocatedGoldPool.gt(0)) {
            const fromGoldPool = minDec(remainingGoldDue, unallocatedGoldPool);
            paidGoldForThis = addDec(paidGoldForThis, fromGoldPool);
            unallocatedGoldPool = maxDec(0, roundMetal(subDec(unallocatedGoldPool, fromGoldPool)));
            remainingGoldDue = maxDec(0, roundMetal(subDec(invFineGold, paidGoldForThis)));
          }

          const explicitSilver = explicitSilverAllocations.get(inv.id) || toDec(0);
          let paidSilverForThis = maxDec(directMetalFineSilver, explicitSilver);
          let remainingSilverDue = maxDec(0, roundMetal(subDec(invFineSilver, paidSilverForThis)));

          if (remainingSilverDue.gt(0) && unallocatedSilverPool.gt(0)) {
            const fromSilverPool = minDec(remainingSilverDue, unallocatedSilverPool);
            paidSilverForThis = addDec(paidSilverForThis, fromSilverPool);
            unallocatedSilverPool = maxDec(0, roundMetal(subDec(unallocatedSilverPool, fromSilverPool)));
            remainingSilverDue = maxDec(0, roundMetal(subDec(invFineSilver, paidSilverForThis)));
          }

          newBalanceDue = toDec(0);
          if (invFineGold.gt(0)) {
            if (paidGoldForThis.gte(subDec(invFineGold, "0.005"))) newStatus = "Paid";
            else if (paidGoldForThis.gt(0)) newStatus = "Partial";
            else newStatus = "Metal Due";
          } else if (invFineSilver.gt(0)) {
            if (paidSilverForThis.gte(subDec(invFineSilver, "0.005"))) newStatus = "Paid";
            else if (paidSilverForThis.gt(0)) newStatus = "Partial";
            else newStatus = "Metal Due";
          } else {
            newStatus = "Paid";
          }
        }

        if (!toDec(inv.balanceDue).eq(newBalanceDue) || inv.status !== newStatus) {
          await tx.invoice.update({
            where: { id: inv.id },
            data: { balanceDue: newBalanceDue, status: newStatus },
          });
        }
      }
    });
  }

  /**
   * 1. Cash Receipt / Cash Jama (+ Cash Credit only)
   */
  public static async postCashReceipt(params: CashTransactionParams, parentTx?: DbClient) {
    const amount = roundCash(params.amount);
    if (!params.partyName || amount.lte(0)) {
      throw new Error("Party name and valid payment amount (> 0) are required");
    }

    return runInTx(parentTx, async (tx) => {
      const tenantId = await BootstrapService.resolveTenantId(params.tenantId, tx);
      const customer = await this.findCustomer(params.partyName, params.partyId, tenantId, tx);
      const vNo = await this.generateVoucherNumber("JAM", tenantId, tx);
      const { date } = parseSafeDate(params.date);
      const resolvedAllocatedIds = await this.resolveInvoiceIds(tenantId, params.allocatedInvoiceIds, tx);
      const linkedInvId = params.linkedInvoiceId && isUuid(params.linkedInvoiceId) ? params.linkedInvoiceId : null;

      const created = await tx.ledgerEntry.create({
        data: {
          tenantId,
          date,
          voucher: vNo,
          vno: vNo,
          partyType: "CUSTOMER",
          customerId: customer ? customer.id : null,
          partyId: customer ? customer.id : params.partyId || "",
          party: customer ? customer.name : params.partyName,
          account: customer ? customer.name : params.partyName,
          particulars: `Cash Jama (Receipt) via ${params.paymentMode || "Cash"} ${params.referenceNo ? `[Ref: ${params.referenceNo}]` : ""} ${params.notes ? `(${params.notes})` : ""}`.trim(),
          debit: toDec(0),
          credit: amount,
          goldDebit: toDec(0),
          goldCredit: toDec(0),
          silverDebit: toDec(0),
          silverCredit: toDec(0),
          voucherType: "Jama",
          sourceType: "CASH_RECEIPT",
          sourceId: params.linkedInvoiceId || "",
          linkedInvoiceId: linkedInvId,
          paymentMode: params.paymentMode || "Cash",
          referenceNo: params.referenceNo || "",
          notes: params.notes || "",
          createdBy: params.createdBy || "System Admin",
          auditTrail: [
            {
              action: "Cash Jama Voucher Created",
              performedBy: params.createdBy || "System Admin",
              timestamp: new Date().toISOString(),
              details: `Received ₹${decNum(amount)} via ${params.paymentMode || "Cash"}. Metal balances unchanged.`,
            },
          ],
        },
      });

      await this.createAllocations(created.id, resolvedAllocatedIds, tx);

      // Apply immediate explicit allocation toward target invoices before recalculation
      if (resolvedAllocatedIds.length > 0) {
        let remainingCredit = amount;
        for (const invId of resolvedAllocatedIds) {
          if (remainingCredit.lte(0)) break;
          const inv = await tx.invoice.findUnique({ where: { id: invId } });
          if (inv) {
            const due = toDec(inv.balanceDue).gt(0) ? toDec(inv.balanceDue) : toDec(inv.total);
            const payTowards = minDec(remainingCredit, due);
            const newDue = maxDec(0, roundCash(subDec(due, payTowards)));
            await tx.invoice.update({
              where: { id: inv.id },
              data: { balanceDue: newDue, status: newDue.eq(0) ? "Paid" : "Partial" },
            });
            remainingCredit = subDec(remainingCredit, payTowards);
          }
        }
      }

      await this.recalculateTotals(customer ? customer.name : params.partyName, customer?.id || params.partyId, tenantId, tx);

      const full = await tx.ledgerEntry.findUnique({
        where: { id: created.id },
        include: { invoiceAllocations: true },
      });
      return serializeLedgerEntry(full);
    });
  }

  /**
   * 2. Cash Payout / Cash Diya (+ Cash Debit only)
   */
  public static async postCashPayout(params: CashTransactionParams, parentTx?: DbClient) {
    const amount = roundCash(params.amount);
    if (!params.partyName || amount.lte(0)) {
      throw new Error("Party name and valid payout amount (> 0) are required");
    }

    return runInTx(parentTx, async (tx) => {
      const tenantId = await BootstrapService.resolveTenantId(params.tenantId, tx);
      const customer = await this.findCustomer(params.partyName, params.partyId, tenantId, tx);
      const vNo = await this.generateVoucherNumber("DIY", tenantId, tx);
      const { date } = parseSafeDate(params.date);

      const created = await tx.ledgerEntry.create({
        data: {
          tenantId,
          date,
          voucher: vNo,
          vno: vNo,
          partyType: "CUSTOMER",
          customerId: customer ? customer.id : null,
          partyId: customer ? customer.id : params.partyId || "",
          party: customer ? customer.name : params.partyName,
          account: customer ? customer.name : params.partyName,
          particulars: `Cash Diya (Payout) via ${params.paymentMode || "Cash"} ${params.referenceNo ? `[Ref: ${params.referenceNo}]` : ""} ${params.notes ? `(${params.notes})` : ""}`.trim(),
          debit: amount,
          credit: toDec(0),
          goldDebit: toDec(0),
          goldCredit: toDec(0),
          silverDebit: toDec(0),
          silverCredit: toDec(0),
          voucherType: "Diya",
          sourceType: "CASH_PAYOUT",
          paymentMode: params.paymentMode || "Cash",
          referenceNo: params.referenceNo || "",
          notes: params.notes || "",
          createdBy: params.createdBy || "System Admin",
          auditTrail: [
            {
              action: "Cash Diya Voucher Created",
              performedBy: params.createdBy || "System Admin",
              timestamp: new Date().toISOString(),
              details: `Paid ₹${decNum(amount)} via ${params.paymentMode || "Cash"}. Metal balances unchanged.`,
            },
          ],
        },
      });

      await this.recalculateTotals(customer ? customer.name : params.partyName, customer?.id || params.partyId, tenantId, tx);
      const full = await tx.ledgerEntry.findUnique({ where: { id: created.id }, include: { invoiceAllocations: true } });
      return serializeLedgerEntry(full);
    });
  }

  /**
   * 3. Physical Gold Receipt / Gold Jama (+ Fine Gold Credit only)
   */
  public static async postGoldReceipt(params: MetalTransactionParams, parentTx?: DbClient) {
    const gross = roundMetal(params.grossWeight || 0);
    const less = roundMetal(params.lessWeight || 0);
    const net = maxDec(0, subDec(gross, less));
    const touch = roundPurity(params.purity !== undefined ? params.purity : params.touch ?? 100);
    const fine =
      params.fineWeight !== undefined
        ? roundMetal(params.fineWeight)
        : roundMetal(divDec(mulDec(net, touch), 100));

    if (!params.partyName || fine.lte(0)) {
      throw new Error("Party name and valid fine gold weight (> 0) are required");
    }

    return runInTx(parentTx, async (tx) => {
      const tenantId = await BootstrapService.resolveTenantId(params.tenantId, tx);
      const customer = await this.findCustomer(params.partyName, params.partyId, tenantId, tx);
      const vNo = await this.generateVoucherNumber("G-JAM", tenantId, tx);
      const { date } = parseSafeDate(params.date);
      const resolvedAllocatedIds = await this.resolveInvoiceIds(tenantId, params.allocatedInvoiceIds, tx);

      const created = await tx.ledgerEntry.create({
        data: {
          tenantId,
          date,
          voucher: vNo,
          vno: vNo,
          partyType: "CUSTOMER",
          customerId: customer ? customer.id : null,
          partyId: customer ? customer.id : params.partyId || "",
          party: customer ? customer.name : params.partyName,
          account: customer ? customer.name : params.partyName,
          particulars: `Gold Jama (Physical Metal Receipt) - ${decNum(gross)}g Gr. (${decNum(fine)}g Fine Gold @ ${decNum(touch)}%) ${params.notes ? `(${params.notes})` : ""}`.trim(),
          debit: toDec(0),
          credit: toDec(0),
          metalType: "Gold",
          grossWeight: gross,
          purity: touch,
          fineWeight: fine,
          ratePerGram: roundCash(params.ratePerGram || 0),
          goldDebit: toDec(0),
          goldCredit: fine,
          silverDebit: toDec(0),
          silverCredit: toDec(0),
          voucherType: "Gold Jama",
          sourceType: "GOLD_RECEIPT",
          sourceId: params.linkedInvoiceId || "",
          notes: params.notes || "",
          createdBy: params.createdBy || "System Admin",
          auditTrail: [
            {
              action: "Physical Gold Jama Recorded",
              performedBy: params.createdBy || "System Admin",
              timestamp: new Date().toISOString(),
              details: `Received ${decNum(fine)}g Fine Gold. Cash balance unchanged.`,
            },
          ],
        },
      });

      await this.createAllocations(created.id, resolvedAllocatedIds, tx);
      await this.recalculateTotals(customer ? customer.name : params.partyName, customer?.id || params.partyId, tenantId, tx);

      const full = await tx.ledgerEntry.findUnique({ where: { id: created.id }, include: { invoiceAllocations: true } });
      return serializeLedgerEntry(full);
    });
  }

  /**
   * 4. Physical Gold Issue / Gold Diya (+ Fine Gold Debit only)
   */
  public static async postGoldIssue(params: MetalTransactionParams, parentTx?: DbClient) {
    const gross = roundMetal(params.grossWeight || 0);
    const less = roundMetal(params.lessWeight || 0);
    const net = maxDec(0, subDec(gross, less));
    const touch = roundPurity(params.purity !== undefined ? params.purity : params.touch ?? 100);
    const fine =
      params.fineWeight !== undefined
        ? roundMetal(params.fineWeight)
        : roundMetal(divDec(mulDec(net, touch), 100));

    if (!params.partyName || fine.lte(0)) {
      throw new Error("Party name and valid fine gold weight (> 0) are required");
    }

    return runInTx(parentTx, async (tx) => {
      const tenantId = await BootstrapService.resolveTenantId(params.tenantId, tx);
      const customer = await this.findCustomer(params.partyName, params.partyId, tenantId, tx);
      const vNo = await this.generateVoucherNumber("G-DIY", tenantId, tx);
      const { date } = parseSafeDate(params.date);

      const created = await tx.ledgerEntry.create({
        data: {
          tenantId,
          date,
          voucher: vNo,
          vno: vNo,
          partyType: "CUSTOMER",
          customerId: customer ? customer.id : null,
          partyId: customer ? customer.id : params.partyId || "",
          party: customer ? customer.name : params.partyName,
          account: customer ? customer.name : params.partyName,
          particulars: `Gold Diya (Physical Metal Issue) - ${decNum(gross)}g Gr. (${decNum(fine)}g Fine Gold @ ${decNum(touch)}%) ${params.notes ? `(${params.notes})` : ""}`.trim(),
          debit: toDec(0),
          credit: toDec(0),
          metalType: "Gold",
          grossWeight: gross,
          purity: touch,
          fineWeight: fine,
          ratePerGram: roundCash(params.ratePerGram || 0),
          goldDebit: fine,
          goldCredit: toDec(0),
          silverDebit: toDec(0),
          silverCredit: toDec(0),
          voucherType: "Gold Diya",
          sourceType: "GOLD_ISSUE",
          notes: params.notes || "",
          createdBy: params.createdBy || "System Admin",
          auditTrail: [
            {
              action: "Physical Gold Diya Recorded",
              performedBy: params.createdBy || "System Admin",
              timestamp: new Date().toISOString(),
              details: `Issued ${decNum(fine)}g Fine Gold to party. Cash balance unchanged.`,
            },
          ],
        },
      });

      await this.recalculateTotals(customer ? customer.name : params.partyName, customer?.id || params.partyId, tenantId, tx);
      const full = await tx.ledgerEntry.findUnique({ where: { id: created.id }, include: { invoiceAllocations: true } });
      return serializeLedgerEntry(full);
    });
  }

  /**
   * 5. Physical Silver Receipt / Silver Jama (+ Fine Silver Credit only)
   */
  public static async postSilverReceipt(params: MetalTransactionParams, parentTx?: DbClient) {
    const gross = roundMetal(params.grossWeight || 0);
    const less = roundMetal(params.lessWeight || 0);
    const net = maxDec(0, subDec(gross, less));
    const touch = roundPurity(params.purity !== undefined ? params.purity : params.touch ?? 100);
    const fine =
      params.fineWeight !== undefined
        ? roundMetal(params.fineWeight)
        : roundMetal(divDec(mulDec(net, touch), 100));

    if (!params.partyName || fine.lte(0)) {
      throw new Error("Party name and valid fine silver weight (> 0) are required");
    }

    return runInTx(parentTx, async (tx) => {
      const tenantId = await BootstrapService.resolveTenantId(params.tenantId, tx);
      const customer = await this.findCustomer(params.partyName, params.partyId, tenantId, tx);
      const vNo = await this.generateVoucherNumber("S-JAM", tenantId, tx);
      const { date } = parseSafeDate(params.date);
      const resolvedAllocatedIds = await this.resolveInvoiceIds(tenantId, params.allocatedInvoiceIds, tx);

      const created = await tx.ledgerEntry.create({
        data: {
          tenantId,
          date,
          voucher: vNo,
          vno: vNo,
          partyType: "CUSTOMER",
          customerId: customer ? customer.id : null,
          partyId: customer ? customer.id : params.partyId || "",
          party: customer ? customer.name : params.partyName,
          account: customer ? customer.name : params.partyName,
          particulars: `Silver Jama (Physical Metal Receipt) - ${decNum(gross)}g Gr. (${decNum(fine)}g Fine Silver @ ${decNum(touch)}%) ${params.notes ? `(${params.notes})` : ""}`.trim(),
          debit: toDec(0),
          credit: toDec(0),
          metalType: "Silver",
          silverGrossWeight: gross,
          silverNetWeight: net,
          silverTouch: touch,
          silverFineWeight: fine,
          silverRate: roundCash(params.ratePerGram || 0),
          goldDebit: toDec(0),
          goldCredit: toDec(0),
          silverDebit: toDec(0),
          silverCredit: fine,
          voucherType: "Silver Jama",
          sourceType: "SILVER_RECEIPT",
          sourceId: params.linkedInvoiceId || "",
          notes: params.notes || "",
          createdBy: params.createdBy || "System Admin",
          auditTrail: [
            {
              action: "Physical Silver Jama Recorded",
              performedBy: params.createdBy || "System Admin",
              timestamp: new Date().toISOString(),
              details: `Received ${decNum(fine)}g Fine Silver. Cash & Gold balances unchanged.`,
            },
          ],
        },
      });

      await this.createAllocations(created.id, resolvedAllocatedIds, tx);
      await this.recalculateTotals(customer ? customer.name : params.partyName, customer?.id || params.partyId, tenantId, tx);

      const full = await tx.ledgerEntry.findUnique({ where: { id: created.id }, include: { invoiceAllocations: true } });
      return serializeLedgerEntry(full);
    });
  }

  /**
   * 6. Physical Silver Issue / Silver Diya (+ Fine Silver Debit only)
   */
  public static async postSilverIssue(params: MetalTransactionParams, parentTx?: DbClient) {
    const gross = roundMetal(params.grossWeight || 0);
    const less = roundMetal(params.lessWeight || 0);
    const net = maxDec(0, subDec(gross, less));
    const touch = roundPurity(params.purity !== undefined ? params.purity : params.touch ?? 100);
    const fine =
      params.fineWeight !== undefined
        ? roundMetal(params.fineWeight)
        : roundMetal(divDec(mulDec(net, touch), 100));

    if (!params.partyName || fine.lte(0)) {
      throw new Error("Party name and valid fine silver weight (> 0) are required");
    }

    return runInTx(parentTx, async (tx) => {
      const tenantId = await BootstrapService.resolveTenantId(params.tenantId, tx);
      const customer = await this.findCustomer(params.partyName, params.partyId, tenantId, tx);
      const vNo = await this.generateVoucherNumber("S-DIY", tenantId, tx);
      const { date } = parseSafeDate(params.date);

      const created = await tx.ledgerEntry.create({
        data: {
          tenantId,
          date,
          voucher: vNo,
          vno: vNo,
          partyType: "CUSTOMER",
          customerId: customer ? customer.id : null,
          partyId: customer ? customer.id : params.partyId || "",
          party: customer ? customer.name : params.partyName,
          account: customer ? customer.name : params.partyName,
          particulars: `Silver Diya (Physical Metal Issue) - ${decNum(gross)}g Gr. (${decNum(fine)}g Fine Silver @ ${decNum(touch)}%) ${params.notes ? `(${params.notes})` : ""}`.trim(),
          debit: toDec(0),
          credit: toDec(0),
          metalType: "Silver",
          silverGrossWeight: gross,
          silverNetWeight: net,
          silverTouch: touch,
          silverFineWeight: fine,
          silverRate: roundCash(params.ratePerGram || 0),
          goldDebit: toDec(0),
          goldCredit: toDec(0),
          silverDebit: fine,
          silverCredit: toDec(0),
          voucherType: "Silver Diya",
          sourceType: "SILVER_ISSUE",
          notes: params.notes || "",
          createdBy: params.createdBy || "System Admin",
          auditTrail: [
            {
              action: "Physical Silver Diya Recorded",
              performedBy: params.createdBy || "System Admin",
              timestamp: new Date().toISOString(),
              details: `Issued ${decNum(fine)}g Fine Silver. Cash & Gold balances unchanged.`,
            },
          ],
        },
      });

      await this.recalculateTotals(customer ? customer.name : params.partyName, customer?.id || params.partyId, tenantId, tx);
      const full = await tx.ledgerEntry.findUnique({ where: { id: created.id }, include: { invoiceAllocations: true } });
      return serializeLedgerEntry(full);
    });
  }

  /**
   * 7. Bhav Kaat / Rate Cut (Atomic conversion with available balance check)
   */
  public static async postBhavKaat(params: BhavKaatParams, parentTx?: DbClient) {
    const fine = roundMetal(params.fineWeight);
    const rate = roundCash(params.ratePerGram);

    if (!params.partyName || fine.lte(0) || rate.lte(0)) {
      throw new Error("Party name, valid fine weight (> 0) and rate per gram (> 0) are required for Bhav Kaat");
    }

    return runInTx(parentTx, async (tx) => {
      const tenantId = await BootstrapService.resolveTenantId(params.tenantId, tx);
      const customer = await this.findCustomer(params.partyName, params.partyId, tenantId, tx);
      if (!customer) {
        throw new Error(`Customer "${params.partyName}" not found`);
      }

      const mode = params.conversionType || params.direction || "";
      const isCashToGold = mode === "CashToGold" || mode === "CashToMetal";
      const isGoldToCash = mode === "GoldToCash" || mode === "MetalToCash";
      const metal = params.metalType || "Gold";
      const availableBalance = metal === "Gold" ? toDec(customer.goldBalance) : toDec(customer.silverBalance);
      const absAvailable = absDec(availableBalance);

      if (!isCashToGold && fine.gt(absAvailable) && absAvailable.gt(0)) {
        throw new Error(
          `Insufficient fine ${metal.toLowerCase()} balance. Available: ${decNum(absAvailable).toFixed(3)}g, Requested: ${decNum(fine).toFixed(3)}g`
        );
      }

      const valuationAmount = roundCash(mulDec(fine, rate));
      const vNo = await this.generateVoucherNumber("B-KAT", tenantId, tx);
      const { date } = parseSafeDate(params.date);
      const isGoldDebitBalance = availableBalance.gte(0);

      let goldDr = toDec(0);
      let goldCr = toDec(0);
      let silverDr = toDec(0);
      let silverCr = toDec(0);
      let cashDr = toDec(0);
      let cashCr = toDec(0);

      if (metal === "Gold") {
        if (isCashToGold) {
          goldDr = fine;
          cashCr = valuationAmount;
        } else if (isGoldToCash || isGoldDebitBalance) {
          goldCr = fine;
          cashDr = valuationAmount;
        } else {
          goldDr = fine;
          cashCr = valuationAmount;
        }
      } else {
        if (isCashToGold) {
          silverDr = fine;
          cashCr = valuationAmount;
        } else if (isGoldToCash || isGoldDebitBalance) {
          silverCr = fine;
          cashDr = valuationAmount;
        } else {
          silverDr = fine;
          cashCr = valuationAmount;
        }
      }

      const valNum = decNum(valuationAmount);
      const fineNum = decNum(fine);
      const rateNum = decNum(rate);

      const directionLabel = isCashToGold
        ? `Cash → ${metal} (Paid ₹${valNum.toLocaleString("en-IN")} into ${fineNum}g Fine ${metal})`
        : `${metal} → Cash (Converted ${fineNum}g Fine ${metal} to ₹${valNum.toLocaleString("en-IN")})`;

      const particulars = `Bhav Kaat (${metal} Rate Cut) - ${directionLabel} @ ₹${rateNum}/g ${params.notes ? `(${params.notes})` : ""}`.trim();

      const created = await tx.ledgerEntry.create({
        data: {
          tenantId,
          date,
          voucher: vNo,
          vno: vNo,
          partyType: "CUSTOMER",
          customerId: customer.id,
          partyId: customer.id,
          party: customer.name,
          account: customer.name,
          particulars,
          debit: cashDr,
          credit: cashCr,
          metalType: metal,
          fineWeight: fine,
          ratePerGram: rate,
          goldDebit: goldDr,
          goldCredit: goldCr,
          silverDebit: silverDr,
          silverCredit: silverCr,
          voucherType: "Bhaav Kaat",
          sourceType: "BHAV_KAAT",
          notes: params.notes || "",
          createdBy: params.createdBy || "System Admin",
          auditTrail: [
            {
              action: "Bhav Kaat Converted",
              performedBy: params.createdBy || "System Admin",
              timestamp: new Date().toISOString(),
              details: particulars,
            },
          ],
        },
      });

      await this.recalculateTotals(customer.name, customer.id, tenantId, tx);
      const full = await tx.ledgerEntry.findUnique({ where: { id: created.id }, include: { invoiceAllocations: true } });
      return serializeLedgerEntry(full);
    });
  }

  /**
   * 8. Mixed Settlement (Cash + Gold + Silver)
   */
  public static async postMixedSettlement(params: MixedSettlementParams, parentTx?: DbClient) {
    if (!params.partyName) {
      throw new Error("Party name is required for settlement");
    }

    return runInTx(parentTx, async (tx) => {
      const tenantId = await BootstrapService.resolveTenantId(params.tenantId, tx);
      const customer = await this.findCustomer(params.partyName, params.partyId, tenantId, tx);
      if (!customer) {
        throw new Error(`Customer "${params.partyName}" not found`);
      }

      const vNo = await this.generateVoucherNumber("SETTL", tenantId, tx);
      const { date } = parseSafeDate(params.date);
      const settlementId = `SETTL-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

      const cashAmt = params.cash ? roundCash(params.cash.amount || 0) : toDec(0);

      let goldFine = toDec(0);
      let goldVal = toDec(0);
      let goldRate = toDec(0);
      let goldGross = toDec(0);
      let goldTouch = toDec(100);
      if (params.gold && toDec(params.gold.fineGold).gt(0)) {
        goldFine = roundMetal(params.gold.fineGold);
        goldRate = roundCash(params.gold.valuationRate || 0);
        goldVal = roundCash(mulDec(goldFine, goldRate));
        goldGross = roundMetal(params.gold.grossWeight || goldFine);
        goldTouch = roundPurity(params.gold.purity || 100);
      }

      let silverFine = toDec(0);
      let silverVal = toDec(0);
      let silverRate = toDec(0);
      let silverGross = toDec(0);
      let silverTouch = toDec(100);
      if (params.silver && toDec(params.silver.fineSilver).gt(0)) {
        silverFine = roundMetal(params.silver.fineSilver);
        silverRate = roundCash(params.silver.valuationRate || 0);
        silverVal = roundCash(mulDec(silverFine, silverRate));
        silverGross = roundMetal(params.silver.grossWeight || silverFine);
        silverTouch = roundPurity(params.silver.purity || 100);
      }

      const totalSettlementValuation = roundCash(addDec(addDec(cashAmt, goldVal), silverVal));
      if (totalSettlementValuation.lte(0) && goldFine.lte(0) && silverFine.lte(0)) {
        throw new Error("Settlement must contain at least one valid cash or metal payment component");
      }

      const parts: string[] = [];
      if (cashAmt.gt(0)) parts.push(`Cash: ₹${decNum(cashAmt).toLocaleString("en-IN")} (${params.cash?.paymentMode || "Cash"})`);
      if (goldFine.gt(0)) parts.push(`Gold: ${decNum(goldFine)}g Fine @ ₹${decNum(goldRate)}/g (Val: ₹${decNum(goldVal).toLocaleString("en-IN")})`);
      if (silverFine.gt(0)) parts.push(`Silver: ${decNum(silverFine)}g Fine @ ₹${decNum(silverRate)}/g (Val: ₹${decNum(silverVal).toLocaleString("en-IN")})`);

      const particulars = `Mixed Settlement [${vNo}] - ${parts.join(" + ")} (Total Val: ₹${decNum(totalSettlementValuation).toLocaleString("en-IN")}) ${params.notes ? `(${params.notes})` : ""}`.trim();
      const resolvedAllocatedIds = await this.resolveInvoiceIds(tenantId, params.allocatedInvoiceIds, tx);

      const created = await tx.ledgerEntry.create({
        data: {
          tenantId,
          date,
          voucher: vNo,
          vno: vNo,
          partyType: "CUSTOMER",
          customerId: customer.id,
          partyId: customer.id,
          party: customer.name,
          account: customer.name,
          particulars,
          debit: toDec(0),
          credit: cashAmt,
          goldDebit: toDec(0),
          goldCredit: goldFine,
          silverDebit: toDec(0),
          silverCredit: silverFine,
          grossWeight: goldGross,
          purity: goldTouch,
          fineWeight: goldFine,
          ratePerGram: goldRate,
          silverGrossWeight: silverGross,
          silverTouch: silverTouch,
          silverFineWeight: silverFine,
          silverRate: silverRate,
          metalType: goldFine.gt(0) && silverFine.gt(0) ? "Both" : goldFine.gt(0) ? "Gold" : silverFine.gt(0) ? "Silver" : "Cash",
          voucherType: "Mixed Settlement",
          paymentMode: params.cash?.paymentMode || "Cash",
          sourceType: "MIXED_SETTLEMENT",
          settlementId,
          settlementDetails: {
            cashAmount: decNum(cashAmt),
            paymentMode: params.cash?.paymentMode || "Cash",
            referenceNo: params.cash?.referenceNo || "",
            goldFineWeight: decNum(goldFine),
            goldValuationRate: decNum(goldRate),
            goldValuationAmount: decNum(goldVal),
            silverFineWeight: decNum(silverFine),
            silverValuationRate: decNum(silverRate),
            silverValuationAmount: decNum(silverVal),
            totalValuation: decNum(totalSettlementValuation),
          },
          notes: params.notes || "",
          createdBy: params.createdBy || "System Admin",
          auditTrail: [
            {
              action: "Mixed Settlement Recorded",
              performedBy: params.createdBy || "System Admin",
              timestamp: new Date().toISOString(),
              details: `Settled Cash: ₹${decNum(cashAmt)}, Gold: ${decNum(goldFine)}g (₹${decNum(goldVal)}), Silver: ${decNum(silverFine)}g (₹${decNum(silverVal)}). Total Value: ₹${decNum(totalSettlementValuation)}`,
            },
          ],
        },
      });

      await this.createAllocations(created.id, resolvedAllocatedIds, tx);

      if (resolvedAllocatedIds.length > 0) {
        let remainingPool = totalSettlementValuation;
        for (const invId of resolvedAllocatedIds) {
          if (remainingPool.lte(0)) break;
          const inv = await tx.invoice.findUnique({ where: { id: invId } });
          if (inv) {
            const due = toDec(inv.balanceDue).gt(0) ? toDec(inv.balanceDue) : toDec(inv.total);
            const payTowards = minDec(remainingPool, due);
            const newDue = maxDec(0, roundCash(subDec(due, payTowards)));
            await tx.invoice.update({
              where: { id: inv.id },
              data: { balanceDue: newDue, status: newDue.eq(0) ? "Paid" : "Partial" },
            });
            remainingPool = subDec(remainingPool, payTowards);
          }
        }
      }

      await this.recalculateTotals(customer.name, customer.id, tenantId, tx);
      const full = await tx.ledgerEntry.findUnique({ where: { id: created.id }, include: { invoiceAllocations: true } });
      return serializeLedgerEntry(full);
    });
  }

  /**
   * 9. Non-Destructive Atomic Transaction Reversal
   */
  public static async reverseTransaction(
    transactionId: string,
    reason: string,
    cancelledBy = "System Admin",
    tenantId?: string,
    parentTx?: DbClient
  ) {
    if (!isUuid(transactionId)) {
      throw new Error(`Invalid ledger transaction UUID: ${transactionId}`);
    }

    return runInTx(parentTx, async (tx) => {
      const resolvedTenantId = await BootstrapService.resolveTenantId(tenantId, tx);
      const original = await tx.ledgerEntry.findFirst({
        where: { id: transactionId, tenantId: resolvedTenantId },
      });

      if (!original) {
        throw new Error(`Ledger transaction ${transactionId} not found`);
      }

      if (original.isCancelled || original.isReversed) {
        throw new Error("This transaction has already been cancelled or reversed");
      }

      const prevTrail = Array.isArray(original.auditTrail) ? (original.auditTrail as any[]) : [];
      const updatedOriginal = await tx.ledgerEntry.update({
        where: { id: original.id },
        data: {
          isReversed: true,
          reversedAt: new Date(),
          reversedBy: cancelledBy,
          cancelledReason: reason || "Reversed by user",
          updatedBy: cancelledBy,
          auditTrail: [
            ...prevTrail,
            {
              action: "Transaction Reversed",
              performedBy: cancelledBy,
              timestamp: new Date().toISOString(),
              details: `Reversed with opposite voucher. Reason: ${reason || "N/A"}`,
            },
          ],
        },
      });

      const vNo = await this.generateVoucherNumber("REV", resolvedTenantId, tx);
      const { date } = parseSafeDate();

      const createdReversal = await tx.ledgerEntry.create({
        data: {
          tenantId: resolvedTenantId,
          date,
          voucher: vNo,
          vno: vNo,
          partyType: original.partyType,
          customerId: original.customerId,
          supplierId: original.supplierId,
          karigarId: original.karigarId,
          expenseHeadId: original.expenseHeadId,
          partyId: original.partyId,
          party: original.party,
          account: original.account,
          particulars: `REVERSAL of [${original.voucher || original.vno}] (${original.voucherType}) - Reason: ${reason || "User Cancelled"}`,
          debit: toDec(original.credit),
          credit: toDec(original.debit),
          goldDebit: toDec(original.goldCredit),
          goldCredit: toDec(original.goldDebit),
          silverDebit: toDec(original.silverCredit),
          silverCredit: toDec(original.silverDebit),
          metalType: original.metalType,
          voucherType: "Reversal",
          sourceType: "REVERSAL",
          sourceId: original.id,
          reversalOfTransactionId: original.id,
          notes: `Reversal of original voucher #${original.voucher || original.vno}. ${reason ? `Reason: ${reason}` : ""}`,
          createdBy: cancelledBy,
          auditTrail: [
            {
              action: "Reversal Entry Generated",
              performedBy: cancelledBy,
              timestamp: new Date().toISOString(),
              details: `Reversed original transaction ${original.voucher || original.id}`,
            },
          ],
        },
      });

      await LedgerService.logAudit(
        {
          tenantId: resolvedTenantId,
          user: cancelledBy,
          action: "REVERSE",
          module: original.partyType || "CUSTOMER",
          recordId: original.id,
          recordTitle: `${original.voucherType} #${original.voucher}`,
          oldValue: serializeLedgerEntry(original),
          newValue: serializeLedgerEntry(createdReversal),
          notes: reason || "Transaction reversed",
        },
        tx
      );

      await this.restockFromEntry(original, cancelledBy, resolvedTenantId, tx);

      const balances = await this.recalculateTotals(
        original.party || "",
        original.customerId || original.partyId || undefined,
        resolvedTenantId,
        tx
      );

      return {
        originalEntry: serializeLedgerEntry(updatedOriginal),
        reversalEntry: serializeLedgerEntry(createdReversal),
        balances,
      };
    });
  }

  /**
   * Restocks items/lots/invoices linked to a ledger entry back to inventory inside the current transaction
   */
  public static async restockFromEntry(
    entry: any,
    user = "System Admin",
    tenantId?: string,
    parentTx?: DbClient
  ): Promise<boolean> {
    const resolvedTenantId = await BootstrapService.resolveTenantId(tenantId || entry?.tenantId, parentTx);
    let lotToRestock: any = null;
    let pcsToRestore = 1;
    let grossToRestore = decNum(entry.grossWeight);
    let netToRestore = decNum(entry.fineWeight);

    if (entry.itemDetails && typeof entry.itemDetails === "object") {
      const det = entry.itemDetails as any;
      pcsToRestore = Number(det.pieces) || 1;
      if (det.grossWeight) grossToRestore = Number(det.grossWeight);
      if (det.netWeight) netToRestore = Number(det.netWeight);

      const db = parentTx || prisma;
      const orLots: Prisma.InventoryLotWhereInput[] = [];
      if (det.lotId && isUuid(det.lotId)) orLots.push({ id: det.lotId });
      if (det.barcode) {
        orLots.push({ barcode: det.barcode });
        orLots.push({ lot: det.barcode });
      }
      if (det.lot) {
        orLots.push({ lot: det.lot });
        orLots.push({ barcode: det.lot });
      }
      if (orLots.length > 0) {
        lotToRestock = await db.inventoryLot.findFirst({ where: { tenantId: resolvedTenantId, OR: orLots } });
      }
    }

    if (!lotToRestock && entry.particulars) {
      const tagMatch = String(entry.particulars).match(/Tag\s*#([A-Za-z0-9\-_]+)/i);
      if (tagMatch && tagMatch[1]) {
        const tag = tagMatch[1].trim();
        const db = parentTx || prisma;
        lotToRestock = await db.inventoryLot.findFirst({
          where: {
            tenantId: resolvedTenantId,
            OR: [{ lot: tag }, { barcode: tag }, { sku: tag }],
          },
        });
      }
    }

    if (lotToRestock) {
      await InventoryService.recordMovement(
        {
          tenantId: resolvedTenantId,
          productId: lotToRestock.id,
          movementType: "SALE_RETURN",
          referenceType: "RESTOCK",
          referenceId: entry.voucher || entry.id,
          quantity: pcsToRestore,
          grossWeight: grossToRestore,
          netWeight: netToRestore || grossToRestore,
          rate: decNum(lotToRestock.ratePerGram),
          remarks: `Item Restocked via Ledger Entry Restock of Voucher #${entry.voucher || entry.vno}`,
          userName: user,
        },
        parentTx
      );
    }

    const db = parentTx || prisma;
    if (entry.linkedInvoiceId && isUuid(entry.linkedInvoiceId)) {
      const inv = await db.invoice.findFirst({
        where: { id: entry.linkedInvoiceId, tenantId: resolvedTenantId },
        include: { items: true },
      });
      if (inv && !inv.isCancelled) {
        await db.invoice.update({
          where: { id: inv.id },
          data: {
            isCancelled: true,
            cancelledAt: new Date(),
            cancelledReason: `Cancelled via Ledger Reversal #${entry.voucher || entry.id}`,
            status: "CANCELLED",
          },
        });
        for (const it of inv.items) {
          const pId = it.lotId || it.lotCode;
          if (pId) {
            try {
              await InventoryService.recordMovement(
                {
                  tenantId: resolvedTenantId,
                  productId: pId,
                  movementType: "SALE_RETURN",
                  referenceType: "INVOICE_RESTOCK",
                  referenceId: inv.id,
                  quantity: it.pieces || 1,
                  grossWeight: decNum(it.grossWeight),
                  netWeight: decNum(it.netWeight),
                  remarks: `Restocked via Cancellation of Invoice #${inv.billNo || inv.no || entry.voucher}`,
                  userName: user,
                },
                parentTx
              );
            } catch (err) {
              console.warn("[Invoice Item Restock Warning]:", (err as Error).message);
            }
          }
        }
      }
    }
    return true;
  }

  /**
   * 10. Customer Reconciliation
   */
  public static async reconcileCustomer(customerId: string, tenantId?: string) {
    if (!isUuid(customerId)) {
      throw new Error(`Invalid customer UUID: ${customerId}`);
    }
    const resolvedTenantId = await BootstrapService.resolveTenantId(tenantId);
    const customer = await prisma.customer.findFirst({
      where: { id: customerId, tenantId: resolvedTenantId },
    });
    if (!customer) {
      throw new Error(`Customer not found with ID ${customerId}`);
    }

    const storedCash = toDec(customer.outstanding);
    const storedGold = toDec(customer.goldBalance);
    const storedSilver = toDec(customer.silverBalance);

    const ledgerTotals = await this.recalculateTotals(customer.name, customer.id, resolvedTenantId);

    const cashDiff = roundCash(subDec(ledgerTotals.cashBalance, storedCash));
    const goldDiff = roundMetal(subDec(ledgerTotals.goldBalance, storedGold));
    const silverDiff = roundMetal(subDec(ledgerTotals.silverBalance, storedSilver));

    const isReconciled = cashDiff.eq(0) && goldDiff.eq(0) && silverDiff.eq(0);

    return {
      customerId: customer.id,
      customerName: customer.name,
      isReconciled,
      ledgerDerivedTotals: {
        cashOutstanding: ledgerTotals.cashBalance,
        goldBalance: ledgerTotals.goldBalance,
        silverBalance: ledgerTotals.silverBalance,
      },
      cash: {
        ledgerBalance: ledgerTotals.cashBalance,
        storedBalance: decNum(storedCash),
        difference: decNum(cashDiff),
        status: cashDiff.eq(0) ? "MATCHED" : "RECONCILED",
      },
      gold: {
        ledgerBalance: ledgerTotals.goldBalance,
        storedBalance: decNum(storedGold),
        difference: decNum(goldDiff),
        status: goldDiff.eq(0) ? "MATCHED" : "RECONCILED",
      },
      silver: {
        ledgerBalance: ledgerTotals.silverBalance,
        storedBalance: decNum(storedSilver),
        difference: decNum(silverDiff),
        status: silverDiff.eq(0) ? "MATCHED" : "RECONCILED",
      },
    };
  }

  /**
   * 11. Posts Sale Invoice to Customer Ledger (Idempotent inside transaction)
   */
  public static async postSaleInvoice(invoice: any, tenantId?: string, parentTx?: DbClient) {
    const invNo = String(invoice.billNo || invoice.no || "");
    const partyName = invoice.partyName || invoice.party;
    if (!partyName || !invNo) return null;

    return runInTx(parentTx, async (tx) => {
      const resolvedTenantId = await BootstrapService.resolveTenantId(tenantId || invoice.tenantId, tx);
      const customer = await this.findCustomer(partyName, invoice.customerId, resolvedTenantId, tx);
      const { date } = parseSafeDate(invoice.date);
      const totalAmt = roundCash(invoice.total !== undefined ? invoice.total : invoice.subtotal || 0);
      const invoiceUuid = isUuid(invoice.id || invoice._id) ? String(invoice.id || invoice._id) : null;

      let netGoldFine = toDec(0);
      let netSilverFine = toDec(0);
      let hasRatedItems = false;
      let unratedGoldFine = toDec(0);
      let unratedSilverFine = toDec(0);

      const items = Array.isArray(invoice.items) ? invoice.items : [];
      for (const item of items) {
        const tch = toDec(item.touch ?? item.tunch, 91.6);
        const wst = toDec(item.wstg ?? item.wastage, 0);
        const nw = toDec(item.netWt ?? item.netWeight, 0);
        const fine = toDec(item.fineGold).gt(0)
          ? toDec(item.fineGold)
          : roundMetal(divDec(mulDec(nw, addDec(tch, wst)), 100));
        const isSilver = `${item.unit || ""} ${item.itemName || ""} ${item.description || ""}`.toLowerCase().includes("silv");
        const itRate = toDec(item.rate, 0);

        if (itRate.gt(0)) {
          hasRatedItems = true;
        } else {
          if (isSilver) unratedSilverFine = addDec(unratedSilverFine, fine);
          else unratedGoldFine = addDec(unratedGoldFine, fine);
        }

        if (isSilver) netSilverFine = addDec(netSilverFine, fine);
        else netGoldFine = addDec(netGoldFine, fine);
      }

      netGoldFine = roundMetal(netGoldFine);
      netSilverFine = roundMetal(netSilverFine);
      unratedGoldFine = roundMetal(unratedGoldFine);
      unratedSilverFine = roundMetal(unratedSilverFine);

      const isPureMetalInvoice = totalAmt.eq(0) && (netGoldFine.gt(0) || netSilverFine.gt(0));
      const goldDr = hasRatedItems ? unratedGoldFine : netGoldFine;
      const silverDr = hasRatedItems ? unratedSilverFine : netSilverFine;
      const cashDr = totalAmt;

      const ngNum = decNum(netGoldFine);
      const nsNum = decNum(netSilverFine);
      const totNum = decNum(totalAmt);

      const particularsText = isPureMetalInvoice
        ? `Sales Bill #${invNo} - Pure Metal Issue (${ngNum > 0 ? `${ngNum}g Fine Gold` : ""}${nsNum > 0 ? ` ${nsNum}g Fine Silver` : ""})`
        : `Sales Bill #${invNo} - Total Amount ₹${totNum.toLocaleString("en-IN")}${ngNum > 0 ? ` (${ngNum}g Fine Gold)` : ""}`;

      const existingOr: Prisma.LedgerEntryWhereInput[] = [
        { sourceType: "SALE", sourceId: invoiceUuid || invNo },
        { voucher: invNo, voucherType: { in: ["Credit Sale", "Sales Invoice", "Sale"] } },
      ];
      if (invoiceUuid) {
        existingOr.push({ linkedInvoiceId: invoiceUuid, sourceType: "SALE" });
      }

      const existingSale = await tx.ledgerEntry.findFirst({
        where: {
          tenantId: resolvedTenantId,
          isCancelled: false,
          OR: existingOr,
        },
      });

      let saleEntry;
      if (existingSale) {
        saleEntry = await tx.ledgerEntry.update({
          where: { id: existingSale.id },
          data: {
            debit: cashDr,
            goldDebit: goldDr,
            silverDebit: silverDr,
            fineWeight: netGoldFine,
            silverFineWeight: netSilverFine,
            date,
            customerId: customer ? customer.id : existingSale.customerId,
            partyId: customer ? customer.id : existingSale.partyId,
            party: customer ? customer.name : partyName,
            account: customer ? customer.name : partyName,
            particulars: particularsText,
            linkedInvoiceId: invoiceUuid || existingSale.linkedInvoiceId,
            linkedInvoiceNo: invNo,
          },
        });
      } else {
        saleEntry = await tx.ledgerEntry.create({
          data: {
            tenantId: resolvedTenantId,
            voucher: invNo,
            vno: invNo,
            date,
            partyType: "CUSTOMER",
            customerId: customer ? customer.id : null,
            partyId: customer ? customer.id : "",
            party: customer ? customer.name : partyName,
            account: customer ? customer.name : partyName,
            particulars: particularsText,
            debit: cashDr,
            credit: toDec(0),
            goldDebit: goldDr,
            goldCredit: toDec(0),
            silverDebit: silverDr,
            silverCredit: toDec(0),
            fineWeight: netGoldFine,
            silverFineWeight: netSilverFine,
            voucherType: "Credit Sale",
            sourceType: "SALE",
            sourceId: invoiceUuid || invNo,
            linkedInvoiceId: invoiceUuid,
            linkedInvoiceNo: invNo,
            notes: invoice.narration || "",
            createdBy: invoice.createdBy || "System Admin",
            auditTrail: [
              {
                action: "Sales Invoice Ledger Posted",
                performedBy: invoice.createdBy || "System Admin",
                timestamp: new Date().toISOString(),
                details: isPureMetalInvoice
                  ? `Invoiced pure metal ${ngNum}g Fine Gold to ${partyName}`
                  : `Invoiced ₹${totNum} to ${partyName}`,
              },
            ],
          },
        });
      }

      // Soft-cancel prior direct immediate invoice payment vouchers before re-posting on edit
      const cleanupOr: Prisma.LedgerEntryWhereInput[] = [];
      if (invoiceUuid) {
        cleanupOr.push({ linkedInvoiceId: invoiceUuid });
      }
      if (invNo) {
        cleanupOr.push({ linkedInvoiceNo: invNo });
      }
      if (cleanupOr.length > 0) {
        await tx.ledgerEntry.updateMany({
          where: {
            tenantId: resolvedTenantId,
            isCancelled: false,
            sourceType: { in: ["CASH_RECEIPT", "GOLD_RECEIPT", "SILVER_RECEIPT"] },
            sourceId: invoiceUuid || invNo,
            OR: cleanupOr,
          },
          data: {
            isCancelled: true,
            cancelledAt: new Date(),
            cancelledReason: "Superseded by invoice save",
          },
        });
      }

      const metalReceipts = Array.isArray(invoice.metalReceipts) ? invoice.metalReceipts : [];
      const hasConvertedCashMetalReceipt = metalReceipts.some(
        (mr: any) => mr.isConvertedFromCash || Boolean(invoice.todayMetalRate && Number(invoice.todayMetalRate) > 0)
      );

      // Direct cash receipt on invoice
      const cashPaid = roundCash(invoice.cashAmount || 0);
      if (cashPaid.gt(0) && (!isPureMetalInvoice || !hasConvertedCashMetalReceipt)) {
        const pVNo = await this.generateVoucherNumber("JAM", resolvedTenantId, tx);
        const cashEntry = await tx.ledgerEntry.create({
          data: {
            tenantId: resolvedTenantId,
            voucher: pVNo,
            vno: pVNo,
            date,
            partyType: "CUSTOMER",
            customerId: customer ? customer.id : null,
            partyId: customer ? customer.id : "",
            party: customer ? customer.name : partyName,
            account: "Cash Counter",
            particulars: `Payment received in Cash against Sales Bill #${invNo}`,
            debit: toDec(0),
            credit: cashPaid,
            goldDebit: toDec(0),
            goldCredit: toDec(0),
            silverDebit: toDec(0),
            silverCredit: toDec(0),
            voucherType: "Jama",
            paymentMode: "Cash",
            sourceType: "CASH_RECEIPT",
            sourceId: invoiceUuid || invNo,
            linkedInvoiceId: invoiceUuid,
            linkedInvoiceNo: invNo,
            createdBy: invoice.createdBy || "System Admin",
          },
        });
        if (invoiceUuid) await this.createAllocations(cashEntry.id, [invoiceUuid], tx);
      }

      // Direct Online (Bank/UPI) receipt on invoice
      const onlinePaid = roundCash(invoice.onlineAmount || 0);
      if (onlinePaid.gt(0) && (!isPureMetalInvoice || !hasConvertedCashMetalReceipt)) {
        const isBank =
          String(invoice.onlineType || "").toUpperCase().includes("BANK") ||
          String(invoice.onlineType || "").toUpperCase().includes("NEFT");
        const payMode = isBank ? "Bank" : "UPI";
        const pVNo = await this.generateVoucherNumber(isBank ? "BNK-JAM" : "UPI-JAM", resolvedTenantId, tx);

        const onlineEntry = await tx.ledgerEntry.create({
          data: {
            tenantId: resolvedTenantId,
            voucher: pVNo,
            vno: pVNo,
            date,
            partyType: "CUSTOMER",
            customerId: customer ? customer.id : null,
            partyId: customer ? customer.id : "",
            party: customer ? customer.name : partyName,
            account: isBank ? "HDFC Bank" : "UPI / PhonePe",
            particulars: `Payment received via ${payMode} against Sales Bill #${invNo}`,
            debit: toDec(0),
            credit: onlinePaid,
            goldDebit: toDec(0),
            goldCredit: toDec(0),
            silverDebit: toDec(0),
            silverCredit: toDec(0),
            voucherType: "Jama",
            paymentMode: payMode,
            sourceType: "CASH_RECEIPT",
            sourceId: invoiceUuid || invNo,
            linkedInvoiceId: invoiceUuid,
            linkedInvoiceNo: invNo,
            createdBy: invoice.createdBy || "System Admin",
          },
        });
        if (invoiceUuid) await this.createAllocations(onlineEntry.id, [invoiceUuid], tx);
      }

      // Direct Metal Receipts on invoice
      for (const mRec of metalReceipts) {
        const mFine = roundMetal(mRec.fineWeight || mRec.fineGold || mRec.fine || mRec.fineSilver || 0);
        if (mFine.lte(0)) continue;
        const mRate = roundCash(mRec.rate || 0);
        const isSilver = String(mRec.metalType || mRec.item || mRec.unit || "").toLowerCase().includes("silv");
        const isConverted = Boolean(mRec.isConvertedFromCash);
        const mVal = mRate.gt(0) ? roundCash(mulDec(mFine, mRate)) : roundCash(mRec.amount || 0);
        const vPrefix = isSilver ? "SLV-JAM" : "GLD-JAM";
        const ogVNo = await this.generateVoucherNumber(vPrefix, resolvedTenantId, tx);

        const ledgerCashCredit = !isPureMetalInvoice && !isConverted && totalAmt.gt(0) ? mVal : toDec(0);

        const metalEntry = await tx.ledgerEntry.create({
          data: {
            tenantId: resolvedTenantId,
            voucher: ogVNo,
            vno: ogVNo,
            date,
            partyType: "CUSTOMER",
            customerId: customer ? customer.id : null,
            partyId: customer ? customer.id : "",
            party: customer ? customer.name : partyName,
            account: customer ? customer.name : partyName,
            particulars:
              mRec.remarks ||
              mRec.narration ||
              `${isSilver ? "Silver" : "Gold"} Jama received against Sales Bill #${invNo} (${decNum(mFine)}g${mRate.gt(0) ? ` @ ₹${decNum(mRate)}/g` : ""})`,
            debit: toDec(0),
            credit: ledgerCashCredit,
            goldDebit: toDec(0),
            goldCredit: isSilver ? toDec(0) : mFine,
            silverDebit: toDec(0),
            silverCredit: isSilver ? mFine : toDec(0),
            fineWeight: isSilver ? toDec(0) : mFine,
            silverFineWeight: isSilver ? mFine : toDec(0),
            metalType: isSilver ? "Silver" : "Gold",
            ratePerGram: mRate,
            voucherType: isSilver ? "Silver Jama" : "Gold Jama",
            sourceType: isSilver ? "SILVER_RECEIPT" : "GOLD_RECEIPT",
            sourceId: invoiceUuid || invNo,
            linkedInvoiceId: invoiceUuid,
            linkedInvoiceNo: invNo,
            createdBy: invoice.createdBy || "System Admin",
          },
        });
        if (invoiceUuid) await this.createAllocations(metalEntry.id, [invoiceUuid], tx);
      }

      await this.recalculateTotals(customer ? customer.name : partyName, customer?.id, resolvedTenantId, tx);
      return serializeLedgerEntry(saleEntry);
    });
  }

  /**
   * 12. Posts Opening Balance Ledger Entries for a Customer
   */
  public static async postOpeningBalance(customer: any, tenantId?: string, parentTx?: DbClient): Promise<void> {
    if (!customer) return;
    const ob = customer.openingBalance || {
      amount: customer.openingAmount,
      amountType: customer.openingAmountType,
      goldFine: customer.openingGoldFine,
      goldFineType: customer.openingGoldFineType,
      silverFine: customer.openingSilverFine,
      silverFineType: customer.openingSilverFineType,
      balDate: customer.openingBalDate,
    };

    const cashAmt = roundCash(ob.amount || 0);
    const goldFine = roundMetal(ob.goldFine || 0);
    const silverFine = roundMetal(ob.silverFine || 0);
    if (cashAmt.eq(0) && goldFine.eq(0) && silverFine.eq(0)) return;

    await runInTx(parentTx, async (tx) => {
      const resolvedTenantId = await BootstrapService.resolveTenantId(tenantId || customer.tenantId, tx);
      const partyId = customer.id || customer._id;
      const partyName = customer.name;
      const { date } = parseSafeDate(ob.balDate || customer.createdAt);

      const existingOpn = await tx.ledgerEntry.findFirst({
        where: {
          tenantId: resolvedTenantId,
          OR: [{ customerId: partyId }, { partyId: String(partyId) }],
          sourceType: "OPENING_BALANCE",
          isCancelled: false,
        },
      });
      if (existingOpn) return;

      let cashDr = toDec(0);
      let cashCr = toDec(0);
      if (ob.amountType === "Dr" || ob.amountType === "Lena Hai") cashDr = cashAmt;
      else if (ob.amountType === "Cr" || ob.amountType === "Dena Hai") cashCr = cashAmt;

      let goldDr = toDec(0);
      let goldCr = toDec(0);
      if (ob.goldFineType === "Dr" || ob.goldFineType === "Gold Lena") goldDr = goldFine;
      else if (ob.goldFineType === "Cr" || ob.goldFineType === "Gold Dena") goldCr = goldFine;

      let silverDr = toDec(0);
      let silverCr = toDec(0);
      if (ob.silverFineType === "Dr" || ob.silverFineType === "Silver Lena") silverDr = silverFine;
      else if (ob.silverFineType === "Cr" || ob.silverFineType === "Silver Dena") silverCr = silverFine;

      const vNo = await this.generateVoucherNumber("OPN", resolvedTenantId, tx);

      await tx.ledgerEntry.create({
        data: {
          tenantId: resolvedTenantId,
          voucher: vNo,
          vno: vNo,
          date,
          partyType: "CUSTOMER",
          customerId: isUuid(String(partyId)) ? String(partyId) : null,
          partyId: String(partyId),
          party: partyName,
          account: partyName,
          particulars: `Opening Balance - Cash: ₹${decNum(cashAmt)} (${ob.amountType || "Dr"}), Gold: ${decNum(goldFine)}g (${ob.goldFineType || "Dr"}), Silver: ${decNum(silverFine)}g (${ob.silverFineType || "Dr"})`,
          debit: cashDr,
          credit: cashCr,
          goldDebit: goldDr,
          goldCredit: goldCr,
          silverDebit: silverDr,
          silverCredit: silverCr,
          voucherType: "Opening Balance",
          sourceType: "OPENING_BALANCE",
          sourceId: String(partyId),
          isOpeningBalance: true,
          notes: "Initial balance brought forward at account creation",
          createdBy: customer.createdBy || "System Admin",
        },
      });

      await this.recalculateTotals(partyName, String(partyId), resolvedTenantId, tx);
    });
  }
}

export default CustomerLedgerPostingService;
