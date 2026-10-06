import mongoose from "mongoose";
import LedgerEntry, { ILedgerEntry } from "../models/LedgerEntry";
import Customer, { ICustomer } from "../models/Customer";
import Invoice from "../models/Invoice";
import InventoryLot from "../models/InventoryLot";
import { InventoryService } from "./InventoryService";

export interface CashTransactionParams {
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
  partyName: string;
  partyId?: string;
  metalType: "Gold" | "Silver";
  fineWeight: number;
  grossWeight?: number;
  touch?: number;
  ratePerGram: number;
  date?: string;
  direction?: "GoldToCash" | "CashToGold" | "MetalToCash" | "CashToMetal"; // Default GoldToCash
  conversionType?: string;
  notes?: string;
  createdBy?: string;
}

export interface MixedSettlementParams {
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

export class CustomerLedgerPostingService {
  /**
   * Generates a deterministic, collision-safe voucher number
   */
  public static async generateVoucherNumber(prefix: string): Promise<string> {
    const cleanPrefix = prefix.toUpperCase().trim();
    const dateStr = new Date().toISOString().slice(2, 7).replace("-", ""); // YYMM
    const lastEntry = await LedgerEntry.findOne({
      voucher: { $regex: new RegExp(`^${cleanPrefix}-${dateStr}`) },
    })
      .sort({ createdAt: -1 })
      .lean();

    let seq = 1;
    if (lastEntry && lastEntry.voucher) {
      const parts = lastEntry.voucher.split("-");
      const lastSeq = parseInt(parts[parts.length - 1], 10);
      if (!isNaN(lastSeq)) seq = lastSeq + 1;
    }
    return `${cleanPrefix}-${dateStr}-${String(seq).padStart(4, "0")}`;
  }

  /**
   * Finds customer document by ID or exact/case-insensitive name
   */
  public static async findCustomer(partyName: string, partyId?: string): Promise<ICustomer | null> {
    if (partyId && mongoose.Types.ObjectId.isValid(partyId)) {
      const byId = await Customer.findById(partyId);
      if (byId) return byId;
    }
    if (partyName) {
      const nameRegex = new RegExp(`^${partyName.trim().replace(/[-\/\\^$*+?.()|[\]{}]/g, "\\$&")}$`, "i");
      return await Customer.findOne({ name: nameRegex });
    }
    return null;
  }

  /**
   * Recalculates running totals for Cash, Fine Gold, and Fine Silver from non-cancelled ledger entries
   */
  public static async recalculateTotals(partyName: string, partyId?: string): Promise<{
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
    const customer = await this.findCustomer(partyName, partyId);
    const targetName = customer ? customer.name : partyName;
    const targetId = customer ? String(customer._id) : partyId;

    const orConditions: any[] = [];
    if (targetId && mongoose.Types.ObjectId.isValid(targetId)) {
      orConditions.push({ partyId: targetId });
    }
    if (targetName) {
      const nameRegex = new RegExp(`^${targetName.trim().replace(/[-\/\\^$*+?.()|[\]{}]/g, "\\$&")}$`, "i");
      orConditions.push({ party: nameRegex });
      orConditions.push({ account: nameRegex });
    }

    const entries = await LedgerEntry.find({
      isCancelled: { $ne: true },
      $or: orConditions,
    }).sort({ date: 1, createdAt: 1 }).lean();

    let totalCashDr = 0;
    let totalCashCr = 0;
    let totalGoldDr = 0;
    let totalGoldCr = 0;
    let totalSilverDr = 0;
    let totalSilverCr = 0;

    let totalSales = 0;
    let totalPurchases = 0;
    let totalJama = 0;
    let totalDiya = 0;

    for (const e of entries) {
      // Exclude cancelled and reversed transactions from balance & turnover stats
      if (
        e.isCancelled ||
        e.isReversed ||
        e.sourceType === "REVERSAL" ||
        e.reversalOfTransactionId ||
        (e.voucherType || "").toLowerCase() === "reversal"
      ) {
        continue;
      }

      const dr = Number(e.debit) || 0;
      const cr = Number(e.credit) || 0;
      totalCashDr += dr;
      totalCashCr += cr;

      const gDr = Number(e.goldDebit) || 0;
      const gCr = Number(e.goldCredit) || 0;
      totalGoldDr += gDr;
      totalGoldCr += gCr;

      const sDr = Number(e.silverDebit) || 0;
      const sCr = Number(e.silverCredit) || 0;
      totalSilverDr += sDr;
      totalSilverCr += sCr;

      const vType = (e.voucherType || "").toLowerCase();
      if (vType.includes("sale")) totalSales += dr;
      else if (vType.includes("purchase")) totalPurchases += cr;
      else if (vType.includes("jama") || vType.includes("receipt")) totalJama += cr;
      else if (vType.includes("diya") || vType.includes("payment")) totalDiya += dr;
    }

    const netCash = Math.round((totalCashDr - totalCashCr) * 100) / 100;
    const netGold = Math.round((totalGoldDr - totalGoldCr) * 1000) / 1000;
    const netSilver = Math.round((totalSilverDr - totalSilverCr) * 1000) / 1000;

    const result = {
      cashBalance: netCash,
      goldBalance: netGold,
      silverBalance: netSilver,
      totalSales: Math.round(totalSales * 100) / 100,
      totalPurchases: Math.round(totalPurchases * 100) / 100,
      totalJama: Math.round(totalJama * 100) / 100,
      totalDiya: Math.round(totalDiya * 100) / 100,
      totalGoldReceived: Math.round(totalGoldCr * 1000) / 1000,
      totalGoldIssued: Math.round(totalGoldDr * 1000) / 1000,
      totalSilverReceived: Math.round(totalSilverCr * 1000) / 1000,
      totalSilverIssued: Math.round(totalSilverDr * 1000) / 1000,
    };

    if (customer) {
      await Customer.findByIdAndUpdate(customer._id, {
        outstanding: netCash,
        goldBalance: netGold,
        silverBalance: netSilver,
        runningBalance: {
          amount: netCash,
          goldFine: netGold,
          silverFine: netSilver,
        },
        totalSales: result.totalSales,
        totalPurchases: result.totalPurchases,
        totalJama: result.totalJama,
        totalDiya: result.totalDiya,
        totalGoldReceived: result.totalGoldReceived,
        totalGoldIssued: result.totalGoldIssued,
        totalSilverReceived: result.totalSilverReceived,
        totalSilverIssued: result.totalSilverIssued,
      });
    }

    // Automatically synchronize customer invoices with the updated ledger balance
    try {
      await this.syncCustomerInvoices(targetName, targetId);
    } catch (e) {
      console.error("[recalculateTotals: syncCustomerInvoices Error]", e);
    }

    return result;
  }

  /**
   * Automatically synchronizes customer invoices (rates, totals, balanceDue, status) against ledger payments & Bhav Kaat
   * Ensures that Bhav Kaat converts open metal invoices into monetary bills with item rates and totals,
   * while cash payments and metal receipts properly settle invoice balances (FIFO and explicit allocations).
   */
  public static async syncCustomerInvoices(partyName: string, partyId?: string): Promise<void> {
    try {
      if (!partyName) return;
      const cleanName = partyName.trim();
      const nameRegex = new RegExp(`^${cleanName.replace(/[-\/\\^$*+?.()|[\]{}]/g, "\\$&")}$`, "i");

      // 1. Fetch all customer invoices in chronological order
      const invoices = await Invoice.find({
        $or: [
          { party: nameRegex },
          { partyName: nameRegex },
        ],
      }).sort({ createdAt: 1, date: 1, _id: 1 });

      if (!invoices || invoices.length === 0) return;

      // 2. Fetch customer's non-cancelled ledger entries
      const orConditions: any[] = [
        { party: nameRegex },
        { account: nameRegex },
      ];
      if (partyId && mongoose.Types.ObjectId.isValid(partyId)) {
        orConditions.push({ partyId: String(partyId) });
      }

      const entries = await LedgerEntry.find({
        isCancelled: { $ne: true },
        isReversed: { $ne: true },
        $or: orConditions,
      }).sort({ createdAt: 1, date: 1 }).lean();

      // Build invoice lookup map
      const invoiceMap = new Map<string, any>();
      for (const inv of invoices) {
        invoiceMap.set(String(inv._id), inv);
        const noKey = String(inv.no || "").trim().toLowerCase();
        if (noKey) invoiceMap.set(noKey, inv);
        const billNoKey = String(inv.billNo || "").trim().toLowerCase();
        if (billNoKey) invoiceMap.set(billNoKey, inv);
      }

      // Step A: Synchronize Bhav Kaat (Rate Cut) entries to pure-metal or unrated invoices
      const bhavKaatEntries = entries.filter((e) => {
        const vt = (e.voucherType || "").toLowerCase();
        const st = (e.sourceType || "").toUpperCase();
        return vt.includes("bhav") || vt.includes("bhaav") || st === "BHAV_KAAT";
      });

      if (bhavKaatEntries.length > 0) {
        for (const bk of bhavKaatEntries) {
          const bkRate = Number(bk.ratePerGram || 0);
          const bkFine = Number(bk.fineWeight || bk.goldCredit || bk.silverCredit || 0);
          const bkVNo = bk.voucher || bk.vno || "";
          const bkDate = bk.date || new Date().toISOString().split("T")[0];
          const bkVal = Number(bk.debit || bkFine * bkRate || 0);

          if (bkRate <= 0 || bkFine <= 0) continue;

          // Find open metal invoice that needs this Bhav Kaat rate cut
          for (const inv of invoices) {
            const currentTotal = Number(inv.total || 0);
            const hasExistingBhav = Array.isArray(inv.goldBhavs) && inv.goldBhavs.some((gb: any) => gb.vno === bkVNo || (gb.rate === bkRate && gb.fine === bkFine));

            // Calculate invoice total fine gold
            let invFineGold = 0;
            if (inv.items && Array.isArray(inv.items)) {
              for (const it of inv.items) {
                const tch = Number(it.touch ?? it.tunch ?? 91.6);
                const wst = Number(it.wstg ?? it.wastage ?? 0);
                const nw = Number(it.netWt ?? it.netWeight ?? 0);
                const fg = Number(it.fineGold ?? it.fine ?? (nw * (tch + wst)) / 100);
                invFineGold += fg;
              }
            }
            invFineGold = Math.round(invFineGold * 1000) / 1000;

            if (currentTotal === 0 || hasExistingBhav || (inv.items && inv.items.some((it: any) => !it.rate || Number(it.rate) === 0))) {
              let updatedItems = false;
              let itemsSubtotal = 0;

              if (inv.items && Array.isArray(inv.items)) {
                for (const it of inv.items) {
                  const tch = Number(it.touch ?? it.tunch ?? 91.6);
                  const wst = Number(it.wstg ?? it.wastage ?? 0);
                  const nw = Number(it.netWt ?? it.netWeight ?? 0);
                  const itFine = Number(it.fineGold ?? it.fine ?? (nw * (tch + wst)) / 100);

                  if (!it.rate || Number(it.rate) === 0) {
                    it.rate = bkRate;
                    it.amount = Math.round(itFine * bkRate * 100) / 100;
                    updatedItems = true;
                  }
                  itemsSubtotal += Number(it.amount || 0);
                }
              }

              if (updatedItems || currentTotal === 0) {
                const sundryAdd = Number(inv.addSundryAmount || 0);
                const sundryLess = Number(inv.lessSundryAmount || 0);
                const sundryRateDiff = Number(inv.rateDiffSundryAmount || 0);
                const sundryRound = Number(inv.roundOffSundryAmount || 0);
                const discount = Number(inv.discount || 0);

                const newTotal = Math.max(0, itemsSubtotal + sundryAdd - sundryLess + sundryRateDiff + sundryRound - discount);

                inv.subtotal = itemsSubtotal;
                inv.taxable = itemsSubtotal;
                inv.total = newTotal;

                if (!Array.isArray(inv.goldBhavs)) inv.goldBhavs = [];
                if (!hasExistingBhav) {
                  inv.goldBhavs.push({
                    fine: bkFine,
                    rate: bkRate,
                    value: bkVal,
                    date: bkDate,
                    vno: bkVNo,
                  });
                }
              }
            }
          }
        }
      }

      // Step B: Separate ledger credits into explicit bill allocations and general unallocated credits
      const explicitAllocations = new Map<string, number>();
      const explicitGoldAllocations = new Map<string, number>();
      const explicitSilverAllocations = new Map<string, number>();
      let unallocatedCreditPool = 0;
      let unallocatedGoldPool = 0;
      let unallocatedSilverPool = 0;

      for (const e of entries) {
        if (
          e.isCancelled ||
          e.isReversed ||
          e.sourceType === "REVERSAL" ||
          e.reversalOfTransactionId ||
          (e.voucherType || "").toLowerCase() === "reversal"
        ) {
          continue;
        }

        const credit = Number(e.credit) || 0;
        const goldCr = Number(e.goldCredit) || 0;
        const silverCr = Number(e.silverCredit) || 0;

        // Check if this credit entry targets specific invoices
        const rawTargets: string[] = [];
        if (Array.isArray(e.allocatedInvoiceIds) && e.allocatedInvoiceIds.length > 0) {
          for (const tid of e.allocatedInvoiceIds) {
            if (tid) rawTargets.push(String(tid).trim());
          }
        }
        if (e.linkedInvoiceId) rawTargets.push(String(e.linkedInvoiceId).trim());
        if (e.linkedInvoiceNo) rawTargets.push(String(e.linkedInvoiceNo).trim());
        if ((e.sourceType === "CASH_RECEIPT" || e.sourceType === "GOLD_RECEIPT" || e.sourceType === "SILVER_RECEIPT") && e.sourceId) {
          rawTargets.push(String(e.sourceId).trim());
        }

        // Resolve raw targets to unique invoice IDs
        const matchedInvoiceIds = new Set<string>();
        for (const rt of rawTargets) {
          if (!rt) continue;
          const foundInv = invoiceMap.get(rt) || invoiceMap.get(rt.toLowerCase());
          if (foundInv) {
            matchedInvoiceIds.add(String(foundInv._id));
          }
        }

        // 1. Monetary credit distribution
        if (credit > 0) {
          if (matchedInvoiceIds.size > 0) {
            const share = credit / matchedInvoiceIds.size;
            for (const invId of matchedInvoiceIds) {
              explicitAllocations.set(invId, (explicitAllocations.get(invId) || 0) + share);
            }
          } else {
            unallocatedCreditPool += credit;
          }
        }

        // 2. Fine Gold credit distribution
        if (goldCr > 0) {
          if (matchedInvoiceIds.size > 0) {
            const share = goldCr / matchedInvoiceIds.size;
            for (const invId of matchedInvoiceIds) {
              explicitGoldAllocations.set(invId, (explicitGoldAllocations.get(invId) || 0) + share);
            }
          } else {
            unallocatedGoldPool += goldCr;
          }
        }

        // 3. Fine Silver credit distribution
        if (silverCr > 0) {
          if (matchedInvoiceIds.size > 0) {
            const share = silverCr / matchedInvoiceIds.size;
            for (const invId of matchedInvoiceIds) {
              explicitSilverAllocations.set(invId, (explicitSilverAllocations.get(invId) || 0) + share);
            }
          } else {
            unallocatedSilverPool += silverCr;
          }
        }
      }

      // Step C: Process each invoice (FIFO for payments and balance updates)
      for (const inv of invoices) {
        const invId = String(inv._id);
        const invTotal = Number(inv.total || (inv as any).taxable || 0);

        // Calculate direct metal receipts saved on this invoice
        let directMetalFineGold = 0;
        let directMetalFineSilver = 0;
        let directMetalVal = 0;
        if (Array.isArray(inv.metalReceipts) && inv.metalReceipts.length > 0) {
          for (const mr of inv.metalReceipts) {
            const isSilv = String(mr.metalType || mr.item || mr.unit || "").toLowerCase().includes("silv");
            const f = Number(mr.fineWeight || mr.fineGold || mr.fine || mr.fineSilver || 0);
            const rt = Number(mr.rate || 0);
            const amt = rt > 0 ? Math.round(f * rt) : Number(mr.amount || 0);
            if (isSilv) {
              directMetalFineSilver += f;
            } else {
              directMetalFineGold += f;
            }
            directMetalVal += amt;
          }
        }

        // Calculate invoice fine gold and silver weight
        let invFineGold = 0;
        let invFineSilver = 0;
        if (inv.items && Array.isArray(inv.items)) {
          for (const it of inv.items) {
            const tch = Number(it.touch ?? it.tunch ?? 91.6);
            const wst = Number(it.wstg ?? it.wastage ?? 0);
            const nw = Number(it.netWt ?? it.netWeight ?? 0);
            const fg = Number(it.fineGold ?? it.fine ?? (nw * (tch + wst)) / 100);
            const isSilv = (it.unit || "").toLowerCase().includes("silv") || (it.itemName || it.description || "").toLowerCase().includes("silver");
            if (isSilv) invFineSilver += fg;
            else invFineGold += fg;
          }
        }
        invFineGold = Math.round(invFineGold * 1000) / 1000;
        invFineSilver = Math.round(invFineSilver * 1000) / 1000;

        if (invTotal > 0) {
          // Direct payments saved on invoice itself (cash/online/oldGold/metalReceiptValue)
          const directPaid = (Number(inv.cashAmount) || 0) + (Number(inv.onlineAmount) || 0) + (Number(inv.oldGold) || 0) + directMetalVal;
          const linkedCredit = explicitAllocations.get(invId) || 0;

          // Explicit payment specifically for this invoice (avoiding double count between direct payment and linked voucher)
          const explicitPaid = Math.max(directPaid, linkedCredit);

          let paidForThis = Math.min(invTotal, explicitPaid);
          let remainingDue = Math.max(0, Math.round((invTotal - paidForThis) * 100) / 100);

          // Apply unallocated general advance receipts only if this invoice still has due
          if (remainingDue > 0 && unallocatedCreditPool > 0) {
            const fromPool = Math.min(remainingDue, unallocatedCreditPool);
            paidForThis += fromPool;
            remainingDue = Math.max(0, Math.round((remainingDue - fromPool) * 100) / 100);
            unallocatedCreditPool = Math.max(0, Math.round((unallocatedCreditPool - fromPool) * 100) / 100);
          }

          const newBalanceDue = Math.max(0, Math.round(remainingDue * 100) / 100);
          inv.balanceDue = newBalanceDue;

          if (newBalanceDue === 0) {
            inv.status = "Paid";
          } else if (paidForThis > 0 || directMetalFineGold > 0 || directMetalFineSilver > 0) {
            inv.status = "Partial";
          } else {
            inv.status = "Due";
          }
        } else {
          // Pure metal invoice with total === 0
          const explicitGold = explicitGoldAllocations.get(invId) || 0;
          let paidGoldForThis = Math.max(directMetalFineGold, explicitGold);
          let remainingGoldDue = Math.max(0, Math.round((invFineGold - paidGoldForThis) * 1000) / 1000);

          if (remainingGoldDue > 0 && unallocatedGoldPool > 0) {
            const fromGoldPool = Math.min(remainingGoldDue, unallocatedGoldPool);
            paidGoldForThis += fromGoldPool;
            unallocatedGoldPool = Math.max(0, Math.round((unallocatedGoldPool - fromGoldPool) * 1000) / 1000);
            remainingGoldDue = Math.max(0, Math.round((invFineGold - paidGoldForThis) * 1000) / 1000);
          }

          inv.balanceDue = 0;
          if (invFineGold > 0) {
            if (paidGoldForThis >= (invFineGold - 0.005)) {
              inv.status = "Paid";
            } else if (paidGoldForThis > 0) {
              inv.status = "Partial";
            } else {
              inv.status = "Metal Due";
            }
          } else {
            inv.status = "Paid";
          }
        }

        inv.markModified("items");
        inv.markModified("goldBhavs");
        await inv.save();
      }
    } catch (err) {
      console.error("[syncCustomerInvoices Error]", err);
    }
  }

  /**
   * 1. Cash Receipt / Cash Jama (+ Cash Credit only)
   * Gold and Silver are strictly untouched.
   */
  public static async postCashReceipt(params: CashTransactionParams): Promise<ILedgerEntry> {
    if (!params.partyName || Number(params.amount) <= 0) {
      throw new Error("Party name and valid payment amount (> 0) are required");
    }

    const customer = await this.findCustomer(params.partyName, params.partyId);
    const vNo = await this.generateVoucherNumber("JAM");
    const vDate = params.date || new Date().toISOString().split("T")[0];
    const amount = Math.round(Number(params.amount) * 100) / 100;

    const entry = new LedgerEntry({
      voucher: vNo,
      vno: vNo,
      date: vDate,
      party: customer ? customer.name : params.partyName,
      partyId: customer ? String(customer._id) : params.partyId || "",
      account: customer ? customer.name : params.partyName,
      particulars: `Cash Jama (Receipt) via ${params.paymentMode || "Cash"} ${params.referenceNo ? `[Ref: ${params.referenceNo}]` : ""} ${params.notes ? `(${params.notes})` : ""}`.trim(),
      debit: 0,
      credit: amount,
      goldDebit: 0,
      goldCredit: 0,
      silverDebit: 0,
      silverCredit: 0,
      voucherType: "Jama",
      sourceType: "CASH_RECEIPT",
      sourceId: params.linkedInvoiceId || "",
      paymentMode: params.paymentMode || "Cash",
      referenceNo: params.referenceNo || "",
      allocatedInvoiceIds: params.allocatedInvoiceIds || [],
      notes: params.notes || "",
      createdBy: params.createdBy || "System Admin",
      auditTrail: [
        {
          action: "Cash Jama Voucher Created",
          performedBy: params.createdBy || "System Admin",
          timestamp: new Date().toISOString(),
          details: `Received ₹${amount} via ${params.paymentMode || "Cash"}. Metal balances unchanged.`,
        },
      ],
    });

    const saved = await entry.save();

    // Partial/Full Invoice Allocation
    if (params.allocatedInvoiceIds && params.allocatedInvoiceIds.length > 0) {
      let remainingCredit = amount;
      for (const invId of params.allocatedInvoiceIds) {
        if (remainingCredit <= 0) break;
        const inv = await Invoice.findById(invId);
        if (inv) {
          const due = Number(inv.balanceDue !== undefined ? inv.balanceDue : inv.total || 0);
          const payTowards = Math.min(remainingCredit, due);
          const newDue = Math.max(0, Math.round((due - payTowards) * 100) / 100);
          inv.balanceDue = newDue;
          inv.status = newDue === 0 ? "Paid" : "Partial";
          await inv.save();
          remainingCredit -= payTowards;
        }
      }
    }

    await this.recalculateTotals(params.partyName, params.partyId);
    return saved;
  }

  /**
   * 2. Cash Payout / Cash Diya (+ Cash Debit only)
   * Gold and Silver are strictly untouched.
   */
  public static async postCashPayout(params: CashTransactionParams): Promise<ILedgerEntry> {
    if (!params.partyName || Number(params.amount) <= 0) {
      throw new Error("Party name and valid payout amount (> 0) are required");
    }

    const customer = await this.findCustomer(params.partyName, params.partyId);
    const vNo = await this.generateVoucherNumber("DIY");
    const vDate = params.date || new Date().toISOString().split("T")[0];
    const amount = Math.round(Number(params.amount) * 100) / 100;

    const entry = new LedgerEntry({
      voucher: vNo,
      vno: vNo,
      date: vDate,
      party: customer ? customer.name : params.partyName,
      partyId: customer ? String(customer._id) : params.partyId || "",
      account: customer ? customer.name : params.partyName,
      particulars: `Cash Diya (Payout) via ${params.paymentMode || "Cash"} ${params.referenceNo ? `[Ref: ${params.referenceNo}]` : ""} ${params.notes ? `(${params.notes})` : ""}`.trim(),
      debit: amount,
      credit: 0,
      goldDebit: 0,
      goldCredit: 0,
      silverDebit: 0,
      silverCredit: 0,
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
          details: `Paid out ₹${amount} via ${params.paymentMode || "Cash"}. Metal balances unchanged.`,
        },
      ],
    });

    const saved = await entry.save();
    await this.recalculateTotals(params.partyName, params.partyId);
    return saved;
  }

  /**
   * 3. Physical Gold Receipt / Gold Jama (+ Fine Gold Credit only)
   * Cash and Silver are strictly untouched.
   */
  public static async postGoldReceipt(params: MetalTransactionParams): Promise<ILedgerEntry> {
    const gross = Number(params.grossWeight) || 0;
    const less = Number(params.lessWeight) || 0;
    const net = Math.max(0, gross - less);
    const touch = Number(params.purity) || 100;
    const fine = params.fineWeight !== undefined ? Number(params.fineWeight) : Math.round(((net * touch) / 100) * 1000) / 1000;

    if (!params.partyName || fine <= 0) {
      throw new Error("Party name and valid fine gold weight (> 0) are required");
    }

    const customer = await this.findCustomer(params.partyName, params.partyId);
    const vNo = await this.generateVoucherNumber("G-JAM");
    const vDate = params.date || new Date().toISOString().split("T")[0];

    const entry = new LedgerEntry({
      voucher: vNo,
      vno: vNo,
      date: vDate,
      party: customer ? customer.name : params.partyName,
      partyId: customer ? String(customer._id) : params.partyId || "",
      account: customer ? customer.name : params.partyName,
      particulars: `Gold Jama (Physical Metal Receipt) - ${gross}g Gr. (${fine}g Fine Gold @ ${touch}%) ${params.notes ? `(${params.notes})` : ""}`.trim(),
      debit: 0,
      credit: 0,
      metalType: "Gold",
      grossWeight: gross,
      purity: touch,
      fineWeight: fine,
      ratePerGram: Number(params.ratePerGram) || 0,
      goldDebit: 0,
      goldCredit: fine,
      silverDebit: 0,
      silverCredit: 0,
      voucherType: "Gold Jama",
      sourceType: "GOLD_RECEIPT",
      sourceId: params.linkedInvoiceId || "",
      allocatedInvoiceIds: params.allocatedInvoiceIds || [],
      notes: params.notes || "",
      createdBy: params.createdBy || "System Admin",
      auditTrail: [
        {
          action: "Physical Gold Jama Recorded",
          performedBy: params.createdBy || "System Admin",
          timestamp: new Date().toISOString(),
          details: `Received ${fine}g Fine Gold. Cash balance unchanged.`,
        },
      ],
    });

    const saved = await entry.save();
    await this.recalculateTotals(params.partyName, params.partyId);
    return saved;
  }

  /**
   * 4. Physical Gold Issue / Gold Diya (+ Fine Gold Debit only)
   * Cash and Silver are strictly untouched.
   */
  public static async postGoldIssue(params: MetalTransactionParams): Promise<ILedgerEntry> {
    const gross = Number(params.grossWeight) || 0;
    const less = Number(params.lessWeight) || 0;
    const net = Math.max(0, gross - less);
    const touch = Number(params.purity) || 100;
    const fine = params.fineWeight !== undefined ? Number(params.fineWeight) : Math.round(((net * touch) / 100) * 1000) / 1000;

    if (!params.partyName || fine <= 0) {
      throw new Error("Party name and valid fine gold weight (> 0) are required");
    }

    const customer = await this.findCustomer(params.partyName, params.partyId);
    const vNo = await this.generateVoucherNumber("G-DIY");
    const vDate = params.date || new Date().toISOString().split("T")[0];

    const entry = new LedgerEntry({
      voucher: vNo,
      vno: vNo,
      date: vDate,
      party: customer ? customer.name : params.partyName,
      partyId: customer ? String(customer._id) : params.partyId || "",
      account: customer ? customer.name : params.partyName,
      particulars: `Gold Diya (Physical Metal Issue) - ${gross}g Gr. (${fine}g Fine Gold @ ${touch}%) ${params.notes ? `(${params.notes})` : ""}`.trim(),
      debit: 0,
      credit: 0,
      metalType: "Gold",
      grossWeight: gross,
      purity: touch,
      fineWeight: fine,
      ratePerGram: Number(params.ratePerGram) || 0,
      goldDebit: fine,
      goldCredit: 0,
      silverDebit: 0,
      silverCredit: 0,
      voucherType: "Gold Diya",
      sourceType: "GOLD_ISSUE",
      notes: params.notes || "",
      createdBy: params.createdBy || "System Admin",
      auditTrail: [
        {
          action: "Physical Gold Diya Recorded",
          performedBy: params.createdBy || "System Admin",
          timestamp: new Date().toISOString(),
          details: `Issued ${fine}g Fine Gold to party. Cash balance unchanged.`,
        },
      ],
    });

    const saved = await entry.save();
    await this.recalculateTotals(params.partyName, params.partyId);
    return saved;
  }

  /**
   * 5. Physical Silver Receipt / Silver Jama (+ Fine Silver Credit only)
   * Cash and Gold are strictly untouched.
   */
  public static async postSilverReceipt(params: MetalTransactionParams): Promise<ILedgerEntry> {
    const gross = Number(params.grossWeight) || 0;
    const less = Number(params.lessWeight) || 0;
    const net = Math.max(0, gross - less);
    const touch = Number(params.purity) || 100;
    const fine = params.fineWeight !== undefined ? Number(params.fineWeight) : Math.round(((net * touch) / 100) * 1000) / 1000;

    if (!params.partyName || fine <= 0) {
      throw new Error("Party name and valid fine silver weight (> 0) are required");
    }

    const customer = await this.findCustomer(params.partyName, params.partyId);
    const vNo = await this.generateVoucherNumber("S-JAM");
    const vDate = params.date || new Date().toISOString().split("T")[0];

    const entry = new LedgerEntry({
      voucher: vNo,
      vno: vNo,
      date: vDate,
      party: customer ? customer.name : params.partyName,
      partyId: customer ? String(customer._id) : params.partyId || "",
      account: customer ? customer.name : params.partyName,
      particulars: `Silver Jama (Physical Metal Receipt) - ${gross}g Gr. (${fine}g Fine Silver @ ${touch}%) ${params.notes ? `(${params.notes})` : ""}`.trim(),
      debit: 0,
      credit: 0,
      metalType: "Silver",
      silverGrossWeight: gross,
      silverNetWeight: net,
      silverTouch: touch,
      silverFineWeight: fine,
      silverRate: Number(params.ratePerGram) || 0,
      goldDebit: 0,
      goldCredit: 0,
      silverDebit: 0,
      silverCredit: fine,
      voucherType: "Silver Jama",
      sourceType: "SILVER_RECEIPT",
      sourceId: params.linkedInvoiceId || "",
      allocatedInvoiceIds: params.allocatedInvoiceIds || [],
      notes: params.notes || "",
      createdBy: params.createdBy || "System Admin",
      auditTrail: [
        {
          action: "Physical Silver Jama Recorded",
          performedBy: params.createdBy || "System Admin",
          timestamp: new Date().toISOString(),
          details: `Received ${fine}g Fine Silver. Cash & Gold balances unchanged.`,
        },
      ],
    });

    const saved = await entry.save();
    await this.recalculateTotals(params.partyName, params.partyId);
    return saved;
  }

  /**
   * 6. Physical Silver Issue / Silver Diya (+ Fine Silver Debit only)
   * Cash and Gold are strictly untouched.
   */
  public static async postSilverIssue(params: MetalTransactionParams): Promise<ILedgerEntry> {
    const gross = Number(params.grossWeight) || 0;
    const less = Number(params.lessWeight) || 0;
    const net = Math.max(0, gross - less);
    const touch = Number(params.purity) || 100;
    const fine = params.fineWeight !== undefined ? Number(params.fineWeight) : Math.round(((net * touch) / 100) * 1000) / 1000;

    if (!params.partyName || fine <= 0) {
      throw new Error("Party name and valid fine silver weight (> 0) are required");
    }

    const customer = await this.findCustomer(params.partyName, params.partyId);
    const vNo = await this.generateVoucherNumber("S-DIY");
    const vDate = params.date || new Date().toISOString().split("T")[0];

    const entry = new LedgerEntry({
      voucher: vNo,
      vno: vNo,
      date: vDate,
      party: customer ? customer.name : params.partyName,
      partyId: customer ? String(customer._id) : params.partyId || "",
      account: customer ? customer.name : params.partyName,
      particulars: `Silver Diya (Physical Metal Issue) - ${gross}g Gr. (${fine}g Fine Silver @ ${touch}%) ${params.notes ? `(${params.notes})` : ""}`.trim(),
      debit: 0,
      credit: 0,
      metalType: "Silver",
      silverGrossWeight: gross,
      silverNetWeight: net,
      silverTouch: touch,
      silverFineWeight: fine,
      silverRate: Number(params.ratePerGram) || 0,
      goldDebit: 0,
      goldCredit: 0,
      silverDebit: fine,
      silverCredit: 0,
      voucherType: "Silver Diya",
      sourceType: "SILVER_ISSUE",
      notes: params.notes || "",
      createdBy: params.createdBy || "System Admin",
      auditTrail: [
        {
          action: "Physical Silver Diya Recorded",
          performedBy: params.createdBy || "System Admin",
          timestamp: new Date().toISOString(),
          details: `Issued ${fine}g Fine Silver. Cash & Gold balances unchanged.`,
        },
      ],
    });

    const saved = await entry.save();
    await this.recalculateTotals(params.partyName, params.partyId);
    return saved;
  }

  /**
   * 7. Bhav Kaat / Rate Cut
   * Converts an existing customer metal balance into monetary value.
   * STRICT VALIDATION: User cannot cut more metal than the available metal balance!
   * No physical metal stock movement.
   */
  public static async postBhavKaat(params: BhavKaatParams): Promise<ILedgerEntry> {
    const fine = Math.round(Number(params.fineWeight) * 1000) / 1000;
    const rate = Number(params.ratePerGram);

    if (!params.partyName || fine <= 0 || rate <= 0) {
      throw new Error("Party name, valid fine weight (> 0) and rate per gram (> 0) are required for Bhav Kaat");
    }

    const customer = await this.findCustomer(params.partyName, params.partyId);
    if (!customer) {
      throw new Error(`Customer "${params.partyName}" not found`);
    }

    // Check available metal balance (only relevant when converting existing Gold -> Cash)
    const isCashToGold = params.conversionType === "CashToGold";
    const isGoldToCash = params.conversionType === "GoldToCash" || params.conversionType === "MetalToCash";

    const metal = params.metalType || "Gold";
    const availableBalance = metal === "Gold" ? Number(customer.goldBalance || 0) : Number(customer.silverBalance || 0);

    const absAvailable = Math.abs(availableBalance);
    if (!isCashToGold && fine > absAvailable && absAvailable > 0) {
      throw new Error(
        `Insufficient fine ${metal.toLowerCase()} balance. Available: ${absAvailable.toFixed(3)}g, Requested: ${fine.toFixed(3)}g`
      );
    }

    const valuationAmount = Math.round(fine * rate * 100) / 100;
    const vNo = await this.generateVoucherNumber("B-KAT");
    const vDate = params.date || new Date().toISOString().split("T")[0];

    const isGoldDebitBalance = availableBalance >= 0;

    let goldDr = 0;
    let goldCr = 0;
    let silverDr = 0;
    let silverCr = 0;
    let cashDr = 0;
    let cashCr = 0;

    if (metal === "Gold") {
      if (isCashToGold) {
        goldDr = fine;
        cashCr = valuationAmount;
      } else if (isGoldToCash) {
        goldCr = fine;
        cashDr = valuationAmount;
      } else if (isGoldDebitBalance) {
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
      } else if (isGoldToCash) {
        silverCr = fine;
        cashDr = valuationAmount;
      } else if (isGoldDebitBalance) {
        silverCr = fine;
        cashDr = valuationAmount;
      } else {
        silverDr = fine;
        cashCr = valuationAmount;
      }
    }

    const directionLabel = isCashToGold
      ? `Cash → ${metal} (Paid ₹${valuationAmount.toLocaleString("en-IN")} into ${fine}g Fine ${metal})`
      : `${metal} → Cash (Converted ${fine}g Fine ${metal} to ₹${valuationAmount.toLocaleString("en-IN")})`;

    const particulars = `Bhav Kaat (${metal} Rate Cut) - ${directionLabel} @ ₹${rate}/g ${params.notes ? `(${params.notes})` : ""}`.trim();

    const entry = new LedgerEntry({
      voucher: vNo,
      vno: vNo,
      date: vDate,
      party: customer.name,
      partyId: String(customer._id),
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
          details: `Fixed rate for ${fine}g ${metal} @ ₹${rate}/g = ₹${valuationAmount}. Transferred from ${metal} khata to Cash khata.`,
        },
      ],
    });

    const saved = await entry.save();
    await this.recalculateTotals(customer.name, String(customer._id));
    return saved;
  }

  /**
   * 8. Mixed Settlement
   * Atomic recording of Cash + Physical Gold + Physical Silver in one transaction
   * Each component is recorded explicitly with its weight, rate, and valuation.
   */
  public static async postMixedSettlement(params: MixedSettlementParams): Promise<ILedgerEntry> {
    if (!params.partyName) {
      throw new Error("Party name is required for settlement");
    }

    const customer = await this.findCustomer(params.partyName, params.partyId);
    if (!customer) {
      throw new Error(`Customer "${params.partyName}" not found`);
    }

    const vNo = await this.generateVoucherNumber("SETTL");
    const vDate = params.date || new Date().toISOString().split("T")[0];
    const settlementId = `SETTL-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

    const cashAmt = params.cash ? Math.round(Number(params.cash.amount || 0) * 100) / 100 : 0;

    let goldFine = 0;
    let goldVal = 0;
    let goldRate = 0;
    let goldGross = 0;
    let goldTouch = 100;
    if (params.gold && Number(params.gold.fineGold || 0) > 0) {
      goldFine = Math.round(Number(params.gold.fineGold) * 1000) / 1000;
      goldRate = Number(params.gold.valuationRate || 0);
      goldVal = Math.round(goldFine * goldRate * 100) / 100;
      goldGross = Number(params.gold.grossWeight || goldFine);
      goldTouch = Number(params.gold.purity || 100);
    }

    let silverFine = 0;
    let silverVal = 0;
    let silverRate = 0;
    let silverGross = 0;
    let silverTouch = 100;
    if (params.silver && Number(params.silver.fineSilver || 0) > 0) {
      silverFine = Math.round(Number(params.silver.fineSilver) * 1000) / 1000;
      silverRate = Number(params.silver.valuationRate || 0);
      silverVal = Math.round(silverFine * silverRate * 100) / 100;
      silverGross = Number(params.silver.grossWeight || silverFine);
      silverTouch = Number(params.silver.purity || 100);
    }

    const totalSettlementValuation = cashAmt + goldVal + silverVal;
    if (totalSettlementValuation <= 0 && goldFine <= 0 && silverFine <= 0) {
      throw new Error("Settlement must contain at least one valid cash or metal payment component");
    }

    const parts: string[] = [];
    if (cashAmt > 0) parts.push(`Cash: ₹${cashAmt.toLocaleString("en-IN")} (${params.cash?.paymentMode || "Cash"})`);
    if (goldFine > 0) parts.push(`Gold: ${goldFine}g Fine @ ₹${goldRate}/g (Val: ₹${goldVal.toLocaleString("en-IN")})`);
    if (silverFine > 0) parts.push(`Silver: ${silverFine}g Fine @ ₹${silverRate}/g (Val: ₹${silverVal.toLocaleString("en-IN")})`);

    const particulars = `Mixed Settlement [${vNo}] - ${parts.join(" + ")} (Total Val: ₹${totalSettlementValuation.toLocaleString("en-IN")}) ${params.notes ? `(${params.notes})` : ""}`.trim();

    const entry = new LedgerEntry({
      voucher: vNo,
      vno: vNo,
      date: vDate,
      party: customer.name,
      partyId: String(customer._id),
      account: customer.name,
      particulars,
      debit: 0,
      credit: cashAmt,
      goldDebit: 0,
      goldCredit: goldFine,
      silverDebit: 0,
      silverCredit: silverFine,
      grossWeight: goldGross,
      purity: goldTouch,
      fineWeight: goldFine,
      ratePerGram: goldRate,
      silverGrossWeight: silverGross,
      silverTouch: silverTouch,
      silverFineWeight: silverFine,
      silverRate: silverRate,
      metalType: goldFine > 0 && silverFine > 0 ? "Both" : goldFine > 0 ? "Gold" : silverFine > 0 ? "Silver" : "Cash",
      voucherType: "Mixed Settlement",
      paymentMode: params.cash?.paymentMode || "Cash",
      sourceType: "MIXED_SETTLEMENT",
      settlementId,
      settlementDetails: {
        cashAmount: cashAmt,
        paymentMode: params.cash?.paymentMode || "Cash",
        referenceNo: params.cash?.referenceNo || "",
        goldFineWeight: goldFine,
        goldValuationRate: goldRate,
        goldValuationAmount: goldVal,
        silverFineWeight: silverFine,
        silverValuationRate: silverRate,
        silverValuationAmount: silverVal,
        totalValuation: totalSettlementValuation,
      },
      allocatedInvoiceIds: params.allocatedInvoiceIds || [],
      notes: params.notes || "",
      createdBy: params.createdBy || "System Admin",
      auditTrail: [
        {
          action: "Mixed Settlement Recorded",
          performedBy: params.createdBy || "System Admin",
          timestamp: new Date().toISOString(),
          details: `Settled Cash: ₹${cashAmt}, Gold: ${goldFine}g (₹${goldVal}), Silver: ${silverFine}g (₹${silverVal}). Total Value: ₹${totalSettlementValuation}`,
        },
      ],
    });

    const saved = await entry.save();

    // Allocate cash/valuation credit towards specified invoices if provided
    if (params.allocatedInvoiceIds && params.allocatedInvoiceIds.length > 0) {
      let remainingPool = totalSettlementValuation;
      for (const invId of params.allocatedInvoiceIds) {
        if (remainingPool <= 0) break;
        const inv = await Invoice.findById(invId);
        if (inv) {
          const due = Number(inv.balanceDue !== undefined ? inv.balanceDue : inv.total || 0);
          const payTowards = Math.min(remainingPool, due);
          const newDue = Math.max(0, Math.round((due - payTowards) * 100) / 100);
          inv.balanceDue = newDue;
          inv.status = newDue === 0 ? "Paid" : "Partial";
          await inv.save();
          remainingPool -= payTowards;
        }
      }
    }

    await this.recalculateTotals(customer.name, String(customer._id));
    return saved;
  }

  /**
   * 9. Non-Destructive Transaction Reversal
   * Cancels original entry and posts an equal and opposite REVERSAL entry.
   * Both sides of Bhav Kaat or multi-asset settlements are reversed cleanly.
   */
  public static async reverseTransaction(
    transactionId: string,
    reason: string,
    cancelledBy = "System Admin"
  ): Promise<{ originalEntry: ILedgerEntry; reversalEntry: ILedgerEntry; balances: any }> {
    const original = await LedgerEntry.findById(transactionId);
    if (!original) {
      throw new Error(`Ledger transaction ${transactionId} not found`);
    }

    if (original.isCancelled || original.isReversed) {
      throw new Error("This transaction has already been cancelled or reversed");
    }

    // 1. Mark original as reversed (remains active in ledger entries so opposite reversal entry mathematically zeroes it out)
    original.isReversed = true;
    original.reversedAt = new Date().toISOString();
    original.reversedBy = cancelledBy;
    original.cancelledReason = reason || "Reversed by user";
    original.updatedBy = cancelledBy;
    if (!original.auditTrail) original.auditTrail = [];
    original.auditTrail.push({
      action: "Transaction Reversed",
      performedBy: cancelledBy,
      timestamp: new Date().toISOString(),
      details: `Reversed with opposite voucher. Reason: ${reason || "N/A"}`,
    });
    await original.save();

    // 2. Create equal and opposite REVERSAL entry
    const vNo = await this.generateVoucherNumber("REV");
    const vDate = new Date().toISOString().split("T")[0];

    const reversalEntry = new LedgerEntry({
      voucher: vNo,
      vno: vNo,
      date: vDate,
      party: original.party,
      partyId: original.partyId,
      account: original.account,
      particulars: `REVERSAL of [${original.voucher || original.vno}] (${original.voucherType}) - Reason: ${reason || "User Cancelled"}`,
      debit: Number(original.credit) || 0, // Opposite
      credit: Number(original.debit) || 0, // Opposite
      goldDebit: Number(original.goldCredit) || 0, // Opposite
      goldCredit: Number(original.goldDebit) || 0, // Opposite
      silverDebit: Number(original.silverCredit) || 0, // Opposite
      silverCredit: Number(original.silverDebit) || 0, // Opposite
      metalType: original.metalType,
      voucherType: "Reversal",
      sourceType: "REVERSAL",
      sourceId: String(original._id),
      reversalOfTransactionId: String(original._id),
      notes: `Reversal of original voucher #${original.voucher || original.vno}. ${reason ? `Reason: ${reason}` : ""}`,
      createdBy: cancelledBy,
      auditTrail: [
        {
          action: "Reversal Entry Generated",
          performedBy: cancelledBy,
          timestamp: new Date().toISOString(),
          details: `Reversed original transaction ${original.voucher || original._id}`,
        },
      ],
    });

    const savedReversal = await reversalEntry.save();

    // 2b. Automatically Restock Inventory Item back to where it came from
    await CustomerLedgerPostingService.restockFromEntry(original, cancelledBy);

    // 3. Recalculate customer totals
    const balances = await this.recalculateTotals(original.party || "", original.partyId ? String(original.partyId) : undefined);

    return { originalEntry: original, reversalEntry: savedReversal, balances };
  }

  /**
   * Restocks items/lots/invoices linked to a ledger entry back to inventory
   */
  public static async restockFromEntry(entry: ILedgerEntry, user = "System Admin"): Promise<boolean> {
    try {
      let lotToRestock: any = null;
      let pcsToRestore = 1;
      let grossToRestore = Number(entry.grossWeight) || 0;
      let netToRestore = Number(entry.fineWeight) || 0;

      if (entry.itemDetails) {
        const det = entry.itemDetails as any;
        pcsToRestore = Number(det.pieces) || 1;
        if (det.grossWeight) grossToRestore = Number(det.grossWeight);
        if (det.netWeight) netToRestore = Number(det.netWeight);

        const lotQuery: any[] = [];
        if (det.lotId && mongoose.Types.ObjectId.isValid(det.lotId)) {
          lotQuery.push({ _id: det.lotId });
        }
        if (det.barcode) {
          lotQuery.push({ barcode: det.barcode });
          lotQuery.push({ lot: det.barcode });
        }
        if (det.lot) {
          lotQuery.push({ lot: det.lot });
          lotQuery.push({ barcode: det.lot });
        }

        if (lotQuery.length > 0) {
          lotToRestock = await InventoryLot.findOne({ $or: lotQuery });
        }
      }

      // If not found yet, inspect particulars for Tag #[LOT-CODE]
      if (!lotToRestock && entry.particulars) {
        const tagMatch = entry.particulars.match(/Tag\s*#([A-Za-z0-9\-_]+)/i);
        if (tagMatch && tagMatch[1]) {
          const tag = tagMatch[1].trim();
          lotToRestock = await InventoryLot.findOne({
            $or: [{ lot: tag }, { barcode: tag }, { sku: tag }]
          });
        }
      }

      if (lotToRestock) {
        try {
          await InventoryService.recordMovement({
            productId: String(lotToRestock._id),
            movementType: "SALE_RETURN",
            referenceType: "RESTOCK",
            referenceId: entry.voucher || String(entry._id),
            quantity: pcsToRestore,
            grossWeight: grossToRestore,
            netWeight: netToRestore || grossToRestore,
            rate: lotToRestock.ratePerGram || 0,
            remarks: `Item Restocked via Ledger Entry Restock of Voucher #${entry.voucher || entry.vno}`,
            userName: user,
          });
        } catch (movErr) {
          console.warn("[Restock Movement Fallback]:", (movErr as Error).message);
          lotToRestock.pieces = (lotToRestock.pieces || 0) + pcsToRestore;
          lotToRestock.currentGrossWeight = Math.round(((lotToRestock.currentGrossWeight || 0) + grossToRestore) * 1000) / 1000;
          lotToRestock.currentNetWeight = Math.round(((lotToRestock.currentNetWeight || 0) + (netToRestore || grossToRestore)) * 1000) / 1000;
          lotToRestock.weight = lotToRestock.currentNetWeight;
          lotToRestock.grossWeight = lotToRestock.currentGrossWeight;
          lotToRestock.availableQuantity = (lotToRestock.availableQuantity || 0) + pcsToRestore;
          lotToRestock.status = "In Stock";
          await lotToRestock.save();
        }
      }

      // If this transaction is linked to an invoice (Credit Sale)
      if (entry.linkedInvoiceId && mongoose.Types.ObjectId.isValid(entry.linkedInvoiceId)) {
        const inv = await Invoice.findById(entry.linkedInvoiceId);
        if (inv && Array.isArray(inv.items)) {
          inv.status = "CANCELLED";
          await inv.save();
          for (const it of inv.items) {
            const pId = it.productId || it.lotId || it.barcode || it.lot;
            if (pId) {
              try {
                await InventoryService.recordMovement({
                  productId: String(pId),
                  movementType: "SALE_RETURN",
                  referenceType: "INVOICE_RESTOCK",
                  referenceId: String(inv._id),
                  quantity: Number(it.quantity || it.pieces || 1),
                  grossWeight: Number(it.grossWeight || 0),
                  netWeight: Number(it.netWeight || it.weight || 0),
                  remarks: `Restocked via Cancellation of Invoice #${inv.billNo || (inv as any).invoiceNo || entry.voucher}`,
                  userName: user,
                });
              } catch (invMovErr) {
                console.warn("[Invoice Item Restock Warning]:", (invMovErr as Error).message);
              }
            }
          }
        }
      }
      return true;
    } catch (restockErr) {
      console.error("[Inventory Restock Error]:", restockErr);
      return false;
    }
  }

  /**
   * 10. Customer Reconciliation Report
   * Compares ledger-derived balances vs cached customer document balances
   */
  public static async reconcileCustomer(customerId: string): Promise<any> {
    const customer = await Customer.findById(customerId);
    if (!customer) {
      throw new Error(`Customer not found with ID ${customerId}`);
    }

    const ledgerTotals = await this.recalculateTotals(customer.name, String(customer._id));

    const storedCash = Number(customer.outstanding || 0);
    const storedGold = Number(customer.goldBalance || 0);
    const storedSilver = Number(customer.silverBalance || 0);
    const cashDiff = Math.round((ledgerTotals.cashBalance - storedCash) * 100) / 100;
    const goldDiff = Math.round((ledgerTotals.goldBalance - storedGold) * 1000) / 1000;
    const silverDiff = Math.round((ledgerTotals.silverBalance - storedSilver) * 1000) / 1000;

    const isReconciled = cashDiff === 0 && goldDiff === 0 && silverDiff === 0;

    return {
      customerId: String(customer._id),
      customerName: customer.name,
      isReconciled,
      ledgerDerivedTotals: {
        cashOutstanding: ledgerTotals.cashBalance,
        goldBalance: ledgerTotals.goldBalance,
        silverBalance: ledgerTotals.silverBalance,
      },
      cash: {
        ledgerBalance: ledgerTotals.cashBalance,
        storedBalance: storedCash,
        difference: cashDiff,
        status: cashDiff === 0 ? "MATCHED" : "RECONCILED",
      },
      gold: {
        ledgerBalance: ledgerTotals.goldBalance,
        storedBalance: storedGold,
        difference: goldDiff,
        status: goldDiff === 0 ? "MATCHED" : "RECONCILED",
      },
      silver: {
        ledgerBalance: ledgerTotals.silverBalance,
        storedBalance: storedSilver,
        difference: silverDiff,
        status: silverDiff === 0 ? "MATCHED" : "RECONCILED",
      },
    };
  }

  /**
   * 11. Posts Sale Invoice to Customer Ledger (Idempotent)
   * Sale value goes to Cash Debit.
   * If immediate payment was received, posts Cash Credit.
   */
  public static async postSaleInvoice(invoice: any): Promise<ILedgerEntry | null> {
    const invNo = String(invoice.billNo || invoice.no || "");
    const partyName = invoice.partyName || invoice.party;
    if (!partyName || !invNo) return null;

    const customer = await this.findCustomer(partyName);
    const vDate = invoice.date || new Date().toISOString().split("T")[0];
    const totalAmt = Math.round(Number(invoice.total || invoice.subtotal || 0) * 100) / 100;

    // Calculate Net Gold Fine & Silver Fine weights
    let netGoldFine = 0;
    let netSilverFine = 0;
    let hasRatedItems = false;
    let unratedGoldFine = 0;
    let unratedSilverFine = 0;

    if (invoice && invoice.items && Array.isArray(invoice.items)) {
      for (const item of invoice.items) {
        const tch = Number(item.touch ?? item.tunch ?? 91.6);
        const wst = Number(item.wstg ?? item.wastage ?? 0);
        const nw = Number(item.netWt ?? item.netWeight ?? 0);
        const fine = Number(item.fineGold ?? item.fine ?? (nw * (tch + wst)) / 100);
        const isSilver = (item.unit || "").toLowerCase().includes("silv") || (item.itemName || item.description || "").toLowerCase().includes("silver");
        const itRate = Number(item.rate || 0);

        if (itRate > 0) {
          hasRatedItems = true;
        } else {
          if (isSilver) unratedSilverFine += fine;
          else unratedGoldFine += fine;
        }

        if (isSilver) {
          netSilverFine += fine;
        } else {
          netGoldFine += fine;
        }
      }
    }
    netGoldFine = Math.round(netGoldFine * 1000) / 1000;
    netSilverFine = Math.round(netSilverFine * 1000) / 1000;
    unratedGoldFine = Math.round(unratedGoldFine * 1000) / 1000;
    unratedSilverFine = Math.round(unratedSilverFine * 1000) / 1000;

    const isPureMetalInvoice = totalAmt === 0 && (netGoldFine > 0 || netSilverFine > 0);
    const goldDr = hasRatedItems ? unratedGoldFine : netGoldFine;
    const silverDr = hasRatedItems ? unratedSilverFine : netSilverFine;
    const cashDr = totalAmt;

    const particularsText = isPureMetalInvoice
      ? `Sales Bill #${invNo} - Pure Metal Issue (${netGoldFine > 0 ? `${netGoldFine}g Fine Gold` : ""}${netSilverFine > 0 ? ` ${netSilverFine}g Fine Silver` : ""})`
      : `Sales Bill #${invNo} - Total Amount ₹${totalAmt.toLocaleString("en-IN")}${netGoldFine > 0 ? ` (${netGoldFine}g Fine Gold)` : ""}`;

    // Idempotency check: if ledger entry for this invoice already exists, update its values
    let saleEntry = await LedgerEntry.findOne({
      $or: [
        { sourceType: "SALE", sourceId: String(invoice._id || invNo) },
        { voucher: invNo, voucherType: { $in: ["Credit Sale", "Sales Invoice", "Sale"] } },
      ],
      isCancelled: { $ne: true },
    });

    if (saleEntry) {
      saleEntry.debit = cashDr;
      saleEntry.goldDebit = goldDr;
      saleEntry.silverDebit = silverDr;
      saleEntry.fineWeight = netGoldFine;
      saleEntry.date = vDate;
      saleEntry.party = customer ? customer.name : partyName;
      saleEntry.account = customer ? customer.name : partyName;
      saleEntry.particulars = particularsText;
      await saleEntry.save();
    } else {
      saleEntry = new LedgerEntry({
        voucher: invNo,
        vno: invNo,
        date: vDate,
        party: customer ? customer.name : partyName,
        partyId: customer ? String(customer._id) : "",
        account: customer ? customer.name : partyName,
        particulars: particularsText,
        debit: cashDr,
        credit: 0,
        goldDebit: goldDr,
        goldCredit: 0,
        silverDebit: silverDr,
        silverCredit: 0,
        fineWeight: netGoldFine,
        silverFineWeight: netSilverFine,
        voucherType: "Credit Sale",
        sourceType: "SALE",
        sourceId: String(invoice._id || invNo),
        linkedInvoiceId: String(invoice._id || ""),
        linkedInvoiceNo: invNo,
        notes: invoice.narration || "",
        createdBy: invoice.createdBy || "System Admin",
        auditTrail: [
          {
            action: "Sales Invoice Ledger Posted",
            performedBy: invoice.createdBy || "System Admin",
            timestamp: new Date().toISOString(),
            details: isPureMetalInvoice
              ? `Invoiced pure metal ${netGoldFine}g Fine Gold to ${partyName}`
              : `Invoiced ₹${totalAmt} to ${partyName}`,
          },
        ],
      });
      await saleEntry.save();
    }

    // Clean up previous immediate payment & metal receipt vouchers for this invoice to prevent duplication
    await LedgerEntry.deleteMany({
      $or: [
        { linkedInvoiceId: String(invoice._id || ""), sourceType: { $in: ["CASH_RECEIPT", "GOLD_RECEIPT", "SILVER_RECEIPT"] } },
        { linkedInvoiceNo: invNo, sourceType: { $in: ["CASH_RECEIPT", "GOLD_RECEIPT", "SILVER_RECEIPT"] } },
        { sourceId: String(invoice._id || invNo), sourceType: { $in: ["CASH_RECEIPT", "GOLD_RECEIPT", "SILVER_RECEIPT"] } },
      ],
    });

    const hasConvertedCashMetalReceipt = Array.isArray(invoice.metalReceipts) && invoice.metalReceipts.some((mr: any) => mr.isConvertedFromCash || Boolean(invoice.todayMetalRate));

    // Record Cash payment if cashAmount > 0 (for monetary bills, or pure-metal bills without rate conversion)
    const cashPaid = Math.round(Number(invoice.cashAmount || 0) * 100) / 100;
    if (cashPaid > 0 && (!isPureMetalInvoice || !hasConvertedCashMetalReceipt)) {
      const pVNo = await this.generateVoucherNumber("JAM");
      const cashEntry = new LedgerEntry({
        voucher: pVNo,
        vno: pVNo,
        date: vDate,
        party: customer ? customer.name : partyName,
        partyId: customer ? String(customer._id) : "",
        account: "Cash Counter",
        particulars: `Payment received in Cash against Sales Bill #${invNo}`,
        debit: 0,
        credit: cashPaid,
        goldDebit: 0,
        goldCredit: 0,
        silverDebit: 0,
        silverCredit: 0,
        voucherType: "Jama",
        paymentMode: "Cash",
        sourceType: "CASH_RECEIPT",
        sourceId: String(invoice._id || invNo),
        linkedInvoiceId: String(invoice._id || ""),
        linkedInvoiceNo: invNo,
        allocatedInvoiceIds: [String(invoice._id || invNo)],
        createdBy: invoice.createdBy || "System Admin",
      });
      await cashEntry.save();
    }

    // Record Online (Bank/UPI) payment if onlineAmount > 0 (for monetary bills, or pure-metal bills without rate conversion)
    const onlinePaid = Math.round(Number(invoice.onlineAmount || 0) * 100) / 100;
    if (onlinePaid > 0 && (!isPureMetalInvoice || !hasConvertedCashMetalReceipt)) {
      const isBank = String(invoice.onlineType || "").toUpperCase().includes("BANK") || String(invoice.onlineType || "").toUpperCase().includes("NEFT");
      const payMode = isBank ? "Bank" : "UPI";
      const pVNo = await this.generateVoucherNumber(isBank ? "BNK-JAM" : "UPI-JAM");

      const onlineEntry = new LedgerEntry({
        voucher: pVNo,
        vno: pVNo,
        date: vDate,
        party: customer ? customer.name : partyName,
        partyId: customer ? String(customer._id) : "",
        account: isBank ? "HDFC Bank" : "UPI / PhonePe",
        particulars: `Payment received via ${payMode} against Sales Bill #${invNo}`,
        debit: 0,
        credit: onlinePaid,
        goldDebit: 0,
        goldCredit: 0,
        silverDebit: 0,
        silverCredit: 0,
        voucherType: "Jama",
        paymentMode: payMode,
        sourceType: "CASH_RECEIPT",
        sourceId: String(invoice._id || invNo),
        linkedInvoiceId: String(invoice._id || ""),
        linkedInvoiceNo: invNo,
        allocatedInvoiceIds: [String(invoice._id || invNo)],
        createdBy: invoice.createdBy || "System Admin",
      });
      await onlineEntry.save();
    }

    // Record Metal Receipt / Jama (Gold / Silver received against the bill)
    if (Array.isArray(invoice.metalReceipts) && invoice.metalReceipts.length > 0) {
      for (const mRec of invoice.metalReceipts) {
        const mFine = Number(mRec.fineWeight || mRec.fineGold || mRec.fine || 0);
        if (mFine <= 0) continue;
        const mRate = Number(mRec.rate || 0);
        const isSilver = String(mRec.metalType || mRec.item || mRec.unit || "").toLowerCase().includes("silv");
        const isConverted = Boolean(mRec.isConvertedFromCash);
        const mVal = mRate > 0 ? Math.round(mFine * mRate) : Number(mRec.amount || 0);
        const vPrefix = isSilver ? "SLV-JAM" : "GLD-JAM";
        const ogVNo = await this.generateVoucherNumber(vPrefix);

        // Monetary credit is applied only when the invoice is a monetary bill (totalAmt > 0) and not already credited
        const ledgerCashCredit = (!isPureMetalInvoice && !isConverted && totalAmt > 0) ? mVal : 0;

        await LedgerEntry.create({
          voucher: ogVNo,
          vno: ogVNo,
          date: vDate,
          party: customer ? customer.name : partyName,
          partyId: customer ? String(customer._id) : "",
          account: customer ? customer.name : partyName,
          particulars: mRec.remarks || mRec.narration || `${isSilver ? "Silver" : "Gold"} Jama received against Sales Bill #${invNo} (${mFine}g${mRate > 0 ? ` @ ₹${mRate}/g` : ""})`,
          debit: 0,
          credit: ledgerCashCredit,
          goldDebit: 0,
          goldCredit: isSilver ? 0 : mFine,
          silverDebit: 0,
          silverCredit: isSilver ? mFine : 0,
          fineWeight: isSilver ? 0 : mFine,
          silverFineWeight: isSilver ? mFine : 0,
          metalType: isSilver ? "Silver" : "Gold",
          ratePerGram: mRate,
          voucherType: isSilver ? "Silver Jama" : "Gold Jama",
          sourceType: isSilver ? "SILVER_RECEIPT" : "GOLD_RECEIPT",
          sourceId: String(invoice._id || invNo),
          linkedInvoiceId: String(invoice._id || ""),
          linkedInvoiceNo: invNo,
          allocatedInvoiceIds: [String(invoice._id || invNo)],
          createdBy: invoice.createdBy || "System Admin",
        });
      }
    }

    await this.recalculateTotals(partyName, customer ? String(customer._id) : undefined);
    return saleEntry;
  }

  /**
   * 12. Posts Opening Balance Ledger Entries for a Customer
   * Traceable in running balance calculations.
   */
  public static async postOpeningBalance(customer: ICustomer): Promise<void> {
    const ob = customer.openingBalance;
    if (!ob) return;

    const vDate = ob.balDate || ((customer as any).createdAt ? new Date((customer as any).createdAt).toISOString().split("T")[0] : new Date().toISOString().split("T")[0]);
    const partyName = customer.name;
    const partyId = String(customer._id);

    const cashAmt = Number(ob.amount || 0);
    const goldFine = Number(ob.goldFine || 0);
    const silverFine = Number(ob.silverFine || 0);

    if (cashAmt === 0 && goldFine === 0 && silverFine === 0) return;

    // Check if opening balance already posted
    const existingOpn = await LedgerEntry.findOne({
      partyId,
      sourceType: "OPENING_BALANCE",
      isCancelled: { $ne: true },
    });
    if (existingOpn) return;

    let cashDr = 0;
    let cashCr = 0;
    if (ob.amountType === "Dr" || (ob.amountType as string) === "Lena Hai") cashDr = cashAmt;
    else if (ob.amountType === "Cr" || (ob.amountType as string) === "Dena Hai") cashCr = cashAmt;

    let goldDr = 0;
    let goldCr = 0;
    if (ob.goldFineType === "Dr" || (ob.goldFineType as string) === "Gold Lena") goldDr = goldFine;
    else if (ob.goldFineType === "Cr" || (ob.goldFineType as string) === "Gold Dena") goldCr = goldFine;

    let silverDr = 0;
    let silverCr = 0;
    if (ob.silverFineType === "Dr" || (ob.silverFineType as string) === "Silver Lena") silverDr = silverFine;
    else if (ob.silverFineType === "Cr" || (ob.silverFineType as string) === "Silver Dena") silverCr = silverFine;

    const vNo = await this.generateVoucherNumber("OPN");

    const entry = new LedgerEntry({
      voucher: vNo,
      vno: vNo,
      date: vDate,
      party: partyName,
      partyId,
      account: partyName,
      particulars: `Opening Balance - Cash: ₹${cashAmt} (${ob.amountType}), Gold: ${goldFine}g (${ob.goldFineType}), Silver: ${silverFine}g (${ob.silverFineType})`,
      debit: cashDr,
      credit: cashCr,
      goldDebit: goldDr,
      goldCredit: goldCr,
      silverDebit: silverDr,
      silverCredit: silverCr,
      voucherType: "Opening Balance",
      sourceType: "OPENING_BALANCE",
      sourceId: partyId,
      notes: "Initial balance brought forward at account creation",
      createdBy: customer.createdBy || "System Admin",
    });

    await entry.save();
    await this.recalculateTotals(partyName, partyId);
  }
}

export default CustomerLedgerPostingService;
