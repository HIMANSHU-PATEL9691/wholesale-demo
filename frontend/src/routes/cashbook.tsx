import React, { useState, useEffect, useMemo } from "react";
import { toast } from "sonner";
import {
  Wallet,
  Landmark,
  ArrowUpRight,
  ArrowDownLeft,
  ArrowRightLeft,
  Plus,
  Search,
  RefreshCw,
  Printer,
  Coins,
  Receipt,
  CheckCircle2,
  Sparkles,
  Calculator,
  Trash2,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

import { PageHeader, Panel, StatCard } from "@/components/erp/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  getLedgerEntriesApi,
  getInvoicesApi,
  getPurchaseOrdersApi,
  deleteLedgerEntryApi,
  createLedgerEntryApi,
} from "@/lib/api";

const inr = (v: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(v || 0);

interface ICashbookEntry {
  id: string;
  originalId?: string;
  isBackend?: boolean;
  date: string;
  vno?: string;
  account: "CASH" | "BANK" | "UPI";
  accountName: string;
  type: "INFLOW" | "OUTFLOW" | "TRANSFER";
  category: string;
  partyName: string;
  amount: number;
  paymentMode: string;
  referenceNo?: string;
  notes?: string;
  createdAt: string;
}

export function CashbookPage() {
  const [loading, setLoading] = useState(true);
  const [ledgerEntries, setLedgerEntries] = useState<any[]>([]);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [purchaseOrders, setPurchaseOrders] = useState<any[]>([]);

  // Deletion Modal State
  const [entryToDelete, setEntryToDelete] = useState<ICashbookEntry | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Filters
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedAccountFilter, setSelectedAccountFilter] = useState<string>("ALL");
  const [selectedTypeFilter, setSelectedTypeFilter] = useState<string>("ALL");
  const [selectedDateFilter, setSelectedDateFilter] = useState<string>("ALL");

  // Modals
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [isReconcileModalOpen, setIsReconcileModalOpen] = useState(false);

  // New Entry Form State
  const [newEntry, setNewEntry] = useState({
    type: "INFLOW" as "INFLOW" | "OUTFLOW",
    account: "CASH" as "CASH" | "BANK" | "UPI",
    category: "CUSTOMER_JAMA",
    partyName: "",
    amount: "",
    paymentMode: "Cash",
    referenceNo: "",
    notes: "",
  });

  // Transfer Form State
  const [transferForm, setTransferForm] = useState({
    fromAccount: "CASH" as "CASH" | "BANK" | "UPI",
    toAccount: "BANK" as "CASH" | "BANK" | "UPI",
    amount: "",
    referenceNo: "",
    notes: "",
  });

  // Denomination State for Gulla Reconcile
  const [denominations, setDenominations] = useState<{ [key: number]: number }>({
    500: 0,
    200: 0,
    100: 0,
    50: 0,
    20: 0,
    10: 0,
  });

  // Load all ERP transactions directly from MongoDB
  const loadData = async () => {
    setLoading(true);
    try {
      const [led, invs, pos] = await Promise.all([
        getLedgerEntriesApi().catch(() => []),
        getInvoicesApi().catch(() => []),
        getPurchaseOrdersApi().catch(() => []),
      ]);
      setLedgerEntries(led || []);
      setInvoices(invs || []);
      setPurchaseOrders(pos || []);
    } catch (err) {
      console.error("Error loading cashbook data:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // Purge any stale dummy/test custom entries from localStorage
    try {
      localStorage.removeItem("aurum_custom_cashbook");
      localStorage.removeItem("aurum_opening_cash");
      localStorage.removeItem("aurum_opening_bank");
    } catch (e) {}
    loadData();
  }, []);

  // Handle Delete Entry from Database
  const handleDeleteConfirm = async () => {
    if (!entryToDelete) return;
    setIsDeleting(true);
    try {
      const dbId = entryToDelete.originalId || entryToDelete.id;
      if (dbId) {
        await deleteLedgerEntryApi(dbId);
      }
      toast.success("Transaction permanently deleted from database!");
      await loadData();
    } catch (err: any) {
      console.error("Failed to delete transaction:", err);
      toast.error(err.message || "Failed to delete transaction from database");
    } finally {
      setIsDeleting(false);
      setEntryToDelete(null);
    }
  };

  // Compile unified cashbook entries directly from live MongoDB database
  const allCashbookEntries = useMemo(() => {
    const list: ICashbookEntry[] = [];
    const processedLinkedInvIds = new Set<string>();
    const processedLinkedInvNos = new Set<string>();
    const processedVouchers = new Set<string>();

    ledgerEntries.forEach((e) => {
      // Never show cancelled or reversed entries in active cashbook
      if (e.isCancelled || e.isReversed) return;
      if (e.sourceType === "REVERSAL" || e.reversalOfTransactionId) return;

      const vType = (e.voucherType || "").trim();
      const vTypeLower = vType.toLowerCase();
      if (vTypeLower === "reversal") return;

      const sourceTypeUpper = (e.sourceType || "").trim().toUpperCase();
      const dr = Number(e.debit || e.debitAmount || 0);
      const cr = Number(e.credit || e.creditAmount || e.settlementDetails?.cashAmount || 0);

      // Exclude pure credit sale invoices (receivables documents, not immediate cash liquidity)
      if (
        (vTypeLower === "credit sale" || vTypeLower === "sales invoice" || sourceTypeUpper === "SALE") &&
        !vTypeLower.includes("cash") &&
        !vTypeLower.includes("jama") &&
        !vTypeLower.includes("receipt")
      ) {
        return;
      }

      // Exclude pure inward purchase bills (payable stock credit documents, not immediate cash liquidity)
      if (
        (vTypeLower === "purchase" || sourceTypeUpper === "PURCHASE") &&
        !vTypeLower.includes("payment") &&
        !vTypeLower.includes("diya")
      ) {
        return;
      }

      // Exclude Bhaav Kaat (Metal Rate Cut) - non-cash journal book transfers between metal & cash ledgers, not physical cash in hand / gulla
      if (
        vTypeLower.includes("bhaav kaat") ||
        vTypeLower.includes("bhav kaat") ||
        vTypeLower.includes("rate cut") ||
        sourceTypeUpper === "BHAV_KAAT" ||
        sourceTypeUpper === "BHAAV_KAAT" ||
        (e.voucher && (String(e.voucher).toUpperCase().startsWith("B-KAT") || String(e.voucher).toUpperCase().startsWith("B-KAAT"))) ||
        (e.vno && (String(e.vno).toUpperCase().startsWith("B-KAT") || String(e.vno).toUpperCase().startsWith("B-KAAT")))
      ) {
        return;
      }

      // Exclude pure physical metal vouchers (which track fine gold/silver grams, not currency cash/bank)
      const isPureMetal =
        vTypeLower.includes("gold receive") ||
        vTypeLower.includes("gold issue") ||
        vTypeLower.includes("fine gold") ||
        vTypeLower.includes("fine silver") ||
        vTypeLower.includes("gold jama") ||
        vTypeLower.includes("gold diya") ||
        vTypeLower.includes("silver jama") ||
        vTypeLower.includes("silver diya") ||
        (e.account && e.account.toLowerCase().includes("fine gold")) ||
        (e.account && e.account.toLowerCase().includes("fine silver")) ||
        (e.particulars && (e.particulars.toLowerCase().includes("fine gold credited") || (e.particulars.toLowerCase().includes("issued") && e.particulars.toLowerCase().includes("fine gold"))));

      if (isPureMetal && !vTypeLower.includes("settlement")) {
        return;
      }

      const isTransfer =
        vTypeLower === "transfer" ||
        vTypeLower === "contra" ||
        (e.particulars && e.particulars.toLowerCase().includes("fund transfer"));

      const isJama =
        vTypeLower.includes("jama") ||
        vTypeLower.includes("receipt") ||
        vTypeLower.includes("cash sale") ||
        vTypeLower.includes("settlement") ||
        vTypeLower.includes("advance received") ||
        sourceTypeUpper === "CASH_RECEIPT" ||
        sourceTypeUpper === "SUPPLIER_RECEIPT" ||
        sourceTypeUpper === "MIXED_SETTLEMENT" ||
        (sourceTypeUpper === "PAYMENT_SETTLEMENT" && cr > 0) ||
        (!isTransfer && cr > 0 && dr <= 0);

      const isDiya =
        vTypeLower.includes("diya") ||
        vTypeLower.includes("payment") ||
        vTypeLower.includes("expense") ||
        vTypeLower.includes("payout") ||
        vTypeLower.includes("advance paid") ||
        sourceTypeUpper === "SUPPLIER_PAYMENT" ||
        sourceTypeUpper === "CASH_PAYOUT" ||
        sourceTypeUpper === "KARIGAR_PAYMENT" ||
        sourceTypeUpper === "EXPENSE" ||
        (sourceTypeUpper === "PAYMENT_SETTLEMENT" && dr > 0) ||
        (!isTransfer && dr > 0 && cr <= 0);

      if (!isTransfer && !isJama && !isDiya) {
        return;
      }

      // Resolve payment mode & account (CASH / BANK / UPI)
      const rawMode = (
        e.paymentMode ||
        e.settlementDetails?.paymentMode ||
        e.paymentDetails?.paymentMode ||
        ""
      ).toUpperCase();
      const rawAcc = (e.account || "").toUpperCase();

      let acc: "CASH" | "BANK" | "UPI" = "CASH";
      if (
        rawAcc.includes("BANK") ||
        rawAcc.includes("HDFC") ||
        rawAcc.includes("ICICI") ||
        rawAcc.includes("SBI") ||
        rawAcc.includes("AXIS")
      ) {
        acc = "BANK";
      } else if (
        rawAcc.includes("UPI") ||
        rawAcc.includes("PHONEPE") ||
        rawAcc.includes("GPAY") ||
        rawAcc.includes("PAYTM")
      ) {
        acc = "UPI";
      } else if (
        rawAcc.includes("CASH") ||
        rawAcc.includes("COUNTER") ||
        rawAcc.includes("GULLA")
      ) {
        acc = "CASH";
      } else if (
        rawMode.includes("BANK") ||
        rawMode.includes("CHEQUE") ||
        rawMode.includes("NEFT") ||
        rawMode.includes("RTGS")
      ) {
        acc = "BANK";
      } else if (
        rawMode.includes("UPI") ||
        rawMode.includes("PAYTM") ||
        rawMode.includes("GPAY") ||
        rawMode.includes("PHONEPE")
      ) {
        acc = "UPI";
      } else {
        acc = "CASH";
      }

      const dateStr: string = e.date || e.createdAt?.split("T")[0] || new Date().toISOString().split("T")[0];
      const entryId = String(e._id || e.id || "");
      if (!entryId) return;

      // Track voucher linkages to prevent duplication with raw invoices/purchase records
      if (e.linkedInvoiceId) processedLinkedInvIds.add(String(e.linkedInvoiceId));
      if (e.linkedInvoiceNo) processedLinkedInvNos.add(String(e.linkedInvoiceNo).toUpperCase());
      if (e.sourceId) processedLinkedInvIds.add(String(e.sourceId));
      if (e.voucher) processedVouchers.add(String(e.voucher).toUpperCase());
      if (e.vno) processedVouchers.add(String(e.vno).toUpperCase());

      if (isTransfer) {
        const isTransferIn = cr > 0;
        const amt = isTransferIn ? cr : dr;
        if (amt > 0) {
          list.push({
            id: entryId,
            originalId: entryId,
            isBackend: true,
            date: dateStr,
            vno: e.vno || e.voucher || "-",
            account: acc,
            accountName: acc === "CASH" ? "Cash Counter" : acc === "BANK" ? "HDFC Bank" : "UPI / PhonePe",
            type: isTransferIn ? "INFLOW" : "OUTFLOW",
            category: "Self Transfer",
            partyName: e.party || (isTransferIn ? "Transfer from Source" : "Transfer to Destination"),
            amount: amt,
            paymentMode: e.paymentMode || (acc === "CASH" ? "Cash" : "Bank Transfer"),
            referenceNo: e.referenceNo,
            notes: e.notes || e.particulars,
            createdAt: e.createdAt || e.date || new Date().toISOString(),
          });
        }
      } else if (isJama) {
        const amt = cr > 0 ? cr : Number(e.amount || 0);
        if (amt > 0) {
          let cat = "Customer Receipt (Credit / Inflow)";
          if (vTypeLower.includes("mixed settlement") || sourceTypeUpper === "MIXED_SETTLEMENT") {
            cat = "Due Payment Settlement (Inflow)";
          } else if (vTypeLower.includes("bhaav kaat") || vTypeLower.includes("bhav kaat")) {
            cat = "Rate Cut Settlement (Credit)";
          } else if (e.particulars?.toLowerCase().includes("sales bill") || e.linkedInvoiceNo) {
            cat = "Sales Bill Payment (Credit)";
          }

          list.push({
            id: entryId,
            originalId: entryId,
            isBackend: true,
            date: dateStr,
            vno: e.vno || e.voucher || "-",
            account: acc,
            accountName: acc === "CASH" ? "Cash Counter" : acc === "BANK" ? "HDFC Bank" : "UPI / PhonePe",
            type: "INFLOW",
            category: cat,
            partyName: e.party || e.particulars || "Customer",
            amount: amt,
            paymentMode: e.paymentMode || (acc === "CASH" ? "Cash" : acc === "BANK" ? "Bank Transfer" : "UPI"),
            referenceNo: e.referenceNo,
            notes: e.notes || e.particulars,
            createdAt: e.createdAt || e.date || new Date().toISOString(),
          });
        }
      } else if (isDiya) {
        const amt = dr > 0 ? dr : Number(e.amount || 0);
        if (amt > 0) {
          const isExpense = vTypeLower.includes("expense") || sourceTypeUpper === "EXPENSE";
          let cat = isExpense ? "Store Expense" : "Supplier Payment (Debit / Outflow)";
          if (sourceTypeUpper === "KARIGAR_PAYMENT" || vTypeLower.includes("karigar")) {
            cat = "Artisan Payment (Debit / Outflow)";
          } else if (vTypeLower.includes("settlement")) {
            cat = "Payment Settlement (Debit / Outflow)";
          }

          list.push({
            id: entryId,
            originalId: entryId,
            isBackend: true,
            date: dateStr,
            vno: e.vno || e.voucher || "-",
            account: acc,
            accountName: acc === "CASH" ? "Cash Counter" : acc === "BANK" ? "HDFC Bank" : "UPI / PhonePe",
            type: "OUTFLOW",
            category: cat,
            partyName: e.party || e.particulars || "Party",
            amount: amt,
            paymentMode: e.paymentMode || (acc === "CASH" ? "Cash" : acc === "BANK" ? "Bank Transfer" : "UPI"),
            referenceNo: e.referenceNo,
            notes: e.notes || e.particulars,
            createdAt: e.createdAt || e.date || new Date().toISOString(),
          });
        }
      }
    });

    // Also include payments directly from Invoices (if not already captured as separate ledger vouchers)
    invoices.forEach((inv) => {
      if (inv.isCancelled) return;
      const invId = String(inv._id || "");
      const invNo = String(inv.no || inv.billNo || "").toUpperCase();
      const dateStr = inv.date || inv.createdAt?.split("T")[0] || new Date().toISOString().split("T")[0];
      const party = inv.party || inv.partyName || "Customer";

      const alreadyRecorded =
        processedLinkedInvIds.has(invId) ||
        processedLinkedInvNos.has(invNo) ||
        processedVouchers.has(invNo);

      if (alreadyRecorded) return;

      const cashAmt = Math.round(Number(inv.cashAmount || 0) * 100) / 100;
      const onlineAmt = Math.round(Number(inv.onlineAmount || 0) * 100) / 100;

      if (cashAmt > 0) {
        list.push({
          id: `inv_cash_${invId || invNo}`,
          isBackend: false,
          date: dateStr,
          vno: inv.no || inv.billNo || "-",
          account: "CASH",
          accountName: "Cash Counter",
          type: "INFLOW",
          category: "Sales Bill Payment (Cash)",
          partyName: party,
          amount: cashAmt,
          paymentMode: "Cash",
          referenceNo: inv.no || inv.billNo,
          notes: `Cash payment received against Sales Bill #${inv.no || inv.billNo}`,
          createdAt: inv.createdAt || inv.date || new Date().toISOString(),
        });
      }

      if (onlineAmt > 0) {
        const isBank = String(inv.onlineType || "").toUpperCase().includes("BANK");
        list.push({
          id: `inv_online_${invId || invNo}`,
          isBackend: false,
          date: dateStr,
          vno: inv.no || inv.billNo || "-",
          account: isBank ? "BANK" : "UPI",
          accountName: isBank ? "HDFC Bank" : "UPI / PhonePe",
          type: "INFLOW",
          category: isBank ? "Sales Bill Payment (Bank)" : "Sales Bill Payment (UPI)",
          partyName: party,
          amount: onlineAmt,
          paymentMode: inv.onlineType || (isBank ? "Bank Transfer" : "UPI"),
          referenceNo: inv.no || inv.billNo,
          notes: `Digital payment received against Sales Bill #${inv.no || inv.billNo}`,
          createdAt: inv.createdAt || inv.date || new Date().toISOString(),
        });
      }
    });

    // Also include payments directly from Purchase Orders (if not already in ledger)
    purchaseOrders.forEach((po) => {
      const poNo = String(po.no || "").toUpperCase();
      const paidCash = Number(po.paidAmount !== undefined ? po.paidAmount : po.paymentDetails?.paidAmount || 0);
      if (paidCash <= 0) return;

      const alreadyRecorded =
        processedVouchers.has(`PAY-${poNo}`) ||
        processedVouchers.has(poNo);

      if (alreadyRecorded) return;

      const pMode = (po.paymentMode || po.paymentDetails?.paymentMode || "CASH").toUpperCase();
      const isBank = pMode.includes("BANK") || pMode.includes("CHEQUE") || pMode.includes("NEFT") || pMode.includes("RTGS");
      const isUpi = pMode.includes("UPI") || pMode.includes("ONLINE") || pMode.includes("PAYTM") || pMode.includes("GPAY");
      const acc = isBank ? "BANK" : isUpi ? "UPI" : "CASH";
      const dateStr = po.date || po.createdAt?.split("T")[0] || new Date().toISOString().split("T")[0];

      list.push({
        id: `po_pay_${po._id || poNo}`,
        isBackend: false,
        date: dateStr,
        vno: `PAY-${po.no || "-"}`,
        account: acc,
        accountName: acc === "CASH" ? "Cash Counter" : acc === "BANK" ? "HDFC Bank" : "UPI / PhonePe",
        type: "OUTFLOW",
        category: "Purchase Bill Payment (Debit / Outflow)",
        partyName: po.supplier || "Supplier",
        amount: paidCash,
        paymentMode: po.paymentMode || "Cash",
        referenceNo: po.no,
        notes: `Payment for Purchase Bill #${po.no} (${po.supplier || "Supplier"})`,
        createdAt: po.createdAt || po.date || new Date().toISOString(),
      });
    });

    // Sort descending by date/createdAt
    return list.sort((a, b) => new Date(b.createdAt || b.date).getTime() - new Date(a.createdAt || a.date).getTime());
  }, [ledgerEntries, invoices, purchaseOrders]);

  // Calculate live account balances strictly from database entries
  const balances = useMemo(() => {
    let cashInflow = 0;
    let cashOutflow = 0;
    let bankInflow = 0;
    let bankOutflow = 0;
    let upiInflow = 0;
    let upiOutflow = 0;

    let externalInflow = 0;
    let externalOutflow = 0;

    allCashbookEntries.forEach((item) => {
      if (item.account === "CASH") {
        if (item.type === "INFLOW") cashInflow += item.amount;
        else if (item.type === "OUTFLOW") cashOutflow += item.amount;
      } else if (item.account === "BANK") {
        if (item.type === "INFLOW") bankInflow += item.amount;
        else if (item.type === "OUTFLOW") bankOutflow += item.amount;
      } else if (item.account === "UPI") {
        if (item.type === "INFLOW") upiInflow += item.amount;
        else if (item.type === "OUTFLOW") upiOutflow += item.amount;
      }

      // External Revenue vs External Expense (Internal Self Transfer does not increase external revenue/expenses)
      const isSelfTransfer = item.category === "Self Transfer" || item.category?.includes("Transfer");
      if (!isSelfTransfer) {
        if (item.type === "INFLOW") externalInflow += item.amount;
        else if (item.type === "OUTFLOW") externalOutflow += item.amount;
      }
    });

    const cashCurrent = cashInflow - cashOutflow;
    const bankCurrent = bankInflow - bankOutflow;
    const upiCurrent = upiInflow - upiOutflow;
    const totalLiquidity = cashCurrent + bankCurrent + upiCurrent;

    return {
      cashInflow,
      cashOutflow,
      cashCurrent,
      bankInflow,
      bankOutflow,
      bankCurrent,
      upiInflow,
      upiOutflow,
      upiCurrent,
      totalLiquidity,
      totalInflow: externalInflow,
      totalOutflow: externalOutflow,
    };
  }, [allCashbookEntries]);

  // Live Customer Udhar / Receivables
  const customerDueSummary = useMemo(() => {
    let totalDue = 0;
    let count = 0;
    invoices.forEach((inv: any) => {
      if (inv.isCancelled) return;
      const total = Number(inv.total || inv.taxable || 0);
      const paid = Number(inv.cashAmount || 0) + Number(inv.onlineAmount || 0);
      const due = inv.balanceDue !== undefined && inv.balanceDue !== null ? Number(inv.balanceDue) : Math.max(0, total - paid);
      if (due > 0) {
        totalDue += due;
        count++;
      }
    });
    return { totalDue, count };
  }, [invoices]);

  // Filtered List for Table
  const filteredEntries = useMemo(() => {
    const today = new Date().toISOString().split("T")[0] || "";
    return allCashbookEntries.filter((item) => {
      // Search
      const matchSearch =
        !searchTerm ||
        item.partyName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.category?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.referenceNo?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.vno?.toLowerCase().includes(searchTerm.toLowerCase());

      // Account filter
      const matchAccount = selectedAccountFilter === "ALL" || item.account === selectedAccountFilter;

      // Type filter
      const matchType = selectedTypeFilter === "ALL" || item.type === selectedTypeFilter;

      // Date filter
      let matchDate = true;
      if (selectedDateFilter === "TODAY") {
        matchDate = item.date === today;
      } else if (selectedDateFilter === "THIS_MONTH") {
        matchDate = Boolean(item.date && item.date.substring(0, 7) === today.substring(0, 7));
      }

      return matchSearch && matchAccount && matchType && matchDate;
    });
  }, [allCashbookEntries, searchTerm, selectedAccountFilter, selectedTypeFilter, selectedDateFilter]);

  // 15-item Pagination
  const PAGE_SIZE = 15;
  const [currentPage, setCurrentPage] = useState(1);
  const totalPages = Math.ceil(filteredEntries.length / PAGE_SIZE) || 1;
  const safePage = Math.min(currentPage, totalPages);
  const pagedEntries = useMemo(() => {
    return filteredEntries.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  }, [filteredEntries, safePage]);

  // Reset pagination on filter change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, selectedAccountFilter, selectedTypeFilter, selectedDateFilter]);

  // Handle Create Entry - Live directly in MongoDB
  const handleAddEntrySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(newEntry.amount);
    if (isNaN(amt) || amt <= 0) {
      toast.error("Please enter a valid amount");
      return;
    }

    try {
      const isIncome = newEntry.type === "INFLOW";
      const vType = isIncome
        ? "Jama"
        : newEntry.category === "EXPENSE"
        ? "Expense"
        : "Diya";

      const payload = {
        date: new Date().toISOString().split("T")[0],
        voucherType: vType,
        account:
          newEntry.account === "CASH"
            ? "Cash Counter"
            : newEntry.account === "BANK"
            ? "HDFC Bank"
            : "UPI / PhonePe",
        party: newEntry.partyName || (isIncome ? "Cash Receipt" : "Cash Payment"),
        particulars:
          newEntry.notes ||
          `${isIncome ? "Cash/Bank Inflow (Credit / Cr)" : "Cash/Bank Outflow (Debit / Dr)"} via ${newEntry.paymentMode}`,
        credit: isIncome ? amt : 0,
        debit: isIncome ? 0 : amt,
        paymentMode: newEntry.paymentMode,
        referenceNo: newEntry.referenceNo,
        notes: newEntry.notes,
      };

      await createLedgerEntryApi(payload);
      toast.success(`${isIncome ? "Cash/Bank Receipt (Credit / Inflow)" : "Cash/Bank Payment (Debit / Outflow)"} saved live to database!`);
      setIsAddModalOpen(false);
      setNewEntry({
        type: "INFLOW",
        account: "CASH",
        category: "CUSTOMER_JAMA",
        partyName: "",
        amount: "",
        paymentMode: "Cash",
        referenceNo: "",
        notes: "",
      });
      await loadData();
    } catch (err: any) {
      console.error("Error creating entry in database:", err);
      toast.error(err.message || "Failed to save entry to database");
    }
  };

  // Handle Fund Transfer - Live Double Entry in MongoDB
  const handleTransferSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(transferForm.amount);
    if (isNaN(amt) || amt <= 0) {
      toast.error("Please enter a valid transfer amount");
      return;
    }
    if (transferForm.fromAccount === transferForm.toAccount) {
      toast.error("Source and Destination accounts cannot be the same");
      return;
    }

    try {
      const todayStr = new Date().toISOString().split("T")[0];
      const noteText = transferForm.notes || "Internal Fund Transfer";

      const getAccountLabel = (acc: "CASH" | "BANK" | "UPI") => {
        if (acc === "CASH") return "Cash Counter";
        if (acc === "BANK") return "HDFC Bank";
        return "UPI / PhonePe";
      };

      const fromLabel = getAccountLabel(transferForm.fromAccount);
      const toLabel = getAccountLabel(transferForm.toAccount);

      // 1. Source Account: Outflow (Debit)
      await createLedgerEntryApi({
        date: todayStr,
        voucherType: "Transfer",
        account: fromLabel,
        party: `Transfer to ${toLabel}`,
        particulars: `Fund transfer out from ${fromLabel} to ${toLabel}: ${noteText}`,
        debit: amt,
        credit: 0,
        paymentMode: transferForm.fromAccount === "CASH" ? "Cash" : transferForm.fromAccount === "BANK" ? "Bank Transfer" : "UPI",
        referenceNo: transferForm.referenceNo,
        notes: noteText,
      });

      // 2. Destination Account: Inflow (Credit)
      await createLedgerEntryApi({
        date: todayStr,
        voucherType: "Transfer",
        account: toLabel,
        party: `Transfer from ${fromLabel}`,
        particulars: `Fund transfer in to ${toLabel} from ${fromLabel}: ${noteText}`,
        credit: amt,
        debit: 0,
        paymentMode: transferForm.toAccount === "CASH" ? "Cash" : transferForm.toAccount === "BANK" ? "Bank Transfer" : "UPI",
        referenceNo: transferForm.referenceNo,
        notes: noteText,
      });

      toast.success(
        `Successfully transferred ${inr(amt)} from ${fromLabel} to ${toLabel} (saved in database)`
      );
      setIsTransferModalOpen(false);
      setTransferForm({
        fromAccount: "CASH",
        toAccount: "BANK",
        amount: "",
        referenceNo: "",
        notes: "",
      });
      await loadData();
    } catch (err: any) {
      console.error("Error executing transfer in database:", err);
      toast.error(err.message || "Failed to execute transfer in database");
    }
  };

  // Calculated Physical Gulla Total
  const totalPhysicalDenomination = useMemo(() => {
    return Object.entries(denominations).reduce((sum, [note, count]) => sum + Number(note) * (count || 0), 0);
  }, [denominations]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <PageHeader
        title="Cashbook & Treasury Management"
        description="Track Cash in Hand, Bank Balances, Money Inflow (Credit/Receipts) & Money Outflow (Debit/Payments) with full audit transparency."
        eyebrow="TREASURY ACCOUNTS"
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsReconcileModalOpen(true)}
              className="border-emerald-500/30 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 font-bold"
            >
              <Calculator className="size-4 mr-1.5 text-emerald-600" />
              Cash Drawer Reconcile
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsTransferModalOpen(true)}
              className="border-sky-500/30 text-sky-700 dark:text-sky-300 hover:bg-sky-50 dark:hover:bg-sky-950/40 font-bold"
            >
              <ArrowRightLeft className="size-4 mr-1.5 text-sky-600" />
              Transfer Funds
            </Button>
            <Button
              size="sm"
              onClick={() => setIsAddModalOpen(true)}
              className="bg-amber-600 hover:bg-amber-700 text-white font-bold shadow-sm"
            >
              <Plus className="size-4 mr-1.5" />
              + Add Cash / Bank Entry (Receipt/Payment)
            </Button>
          </div>
        }
      />

      {/* Top 4 Live Liquidity Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Liquidity */}
        <StatCard
          label="Total Net Liquidity"
          value={inr(balances.totalLiquidity)}
          sub="Combined Cash + Bank + UPI"
          icon={Sparkles}
          tone="gold"
        />

        {/* Cash in Hand */}
        <StatCard
          label="Cash in Hand (Counter)"
          value={inr(balances.cashCurrent)}
          sub={`Inflow: ${inr(balances.cashInflow)} | Outflow: ${inr(balances.cashOutflow)}`}
          icon={Coins}
          tone="silver"
        />

        {/* Bank Balances */}
        <StatCard
          label="Bank Balances"
          value={inr(balances.bankCurrent)}
          sub="Current & Savings Accounts"
          icon={Landmark}
          tone="platinum"
        />

        {/* UPI & Digital */}
        <StatCard
          label="UPI & Digital"
          value={inr(balances.upiCurrent)}
          sub="PhonePe / PayTM / GPay Receipts"
          icon={Receipt}
          tone="diamond"
        />
      </div>

      {/* Inflow vs Outflow vs Customer Receivables Summary Bar */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-xl border border-emerald-300/60 dark:border-emerald-900/50 bg-emerald-50/40 dark:bg-emerald-950/20 p-4 flex items-center justify-between shadow-2xs">
          <div className="flex items-center gap-3">
            <div className="size-10 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold">
              <ArrowDownLeft className="size-6 text-emerald-600" />
            </div>
            <div>
              <span className="text-xs font-bold text-emerald-800 dark:text-emerald-300 uppercase tracking-wider block">
                Total Money In (Credit / Inflow)
              </span>
              <span className="text-xl font-black text-emerald-950 dark:text-emerald-100">
                {inr(balances.totalInflow)}
              </span>
            </div>
          </div>
          <Badge className="bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-300 font-bold">
            Credit (Cr) / Inflow
          </Badge>
        </div>

        <div className="rounded-xl border border-rose-300/60 dark:border-rose-900/50 bg-rose-50/40 dark:bg-rose-950/20 p-4 flex items-center justify-between shadow-2xs">
          <div className="flex items-center gap-3">
            <div className="size-10 rounded-lg bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center font-bold">
              <ArrowUpRight className="size-6 text-rose-600" />
            </div>
            <div>
              <span className="text-xs font-bold text-rose-800 dark:text-rose-300 uppercase tracking-wider block">
                Total Money Out (Debit / Outflow)
              </span>
              <span className="text-xl font-black text-rose-950 dark:text-rose-100">
                {inr(balances.totalOutflow)}
              </span>
            </div>
          </div>
          <Badge className="bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-300 font-bold">
            Debit (Dr) / Outflow
          </Badge>
        </div>

        <div className="rounded-xl border border-amber-300/80 dark:border-amber-900/60 bg-amber-50/50 dark:bg-amber-950/20 p-4 flex items-center justify-between shadow-2xs">
          <div className="flex items-center gap-3">
            <div className="size-10 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center font-bold">
              <AlertTriangle className="size-6 text-amber-600" />
            </div>
            <div>
              <span className="text-xs font-bold text-amber-900 dark:text-amber-300 uppercase tracking-wider block">
                Customer Receivables (Debit Due)
              </span>
              <span className="text-xl font-black text-amber-950 dark:text-amber-100">
                {inr(customerDueSummary.totalDue)}
              </span>
              <span className="text-[11px] text-amber-700 dark:text-amber-400 block font-medium">
                {customerDueSummary.count} {customerDueSummary.count === 1 ? "Pending Invoice" : "Pending Invoices"}
              </span>
            </div>
          </div>
          <Badge className="bg-amber-500/15 text-amber-800 dark:text-amber-200 border-amber-300 font-bold">
            Receivables (Dr)
          </Badge>
        </div>
      </div>

      {/* Main Cashbook Table Panel */}
      <Panel
        title="Cashbook Transactions & Cash Ledger"
        subtitle={`Displaying ${filteredEntries.length} cashbook entries (Page ${safePage} of ${totalPages})`}
        action={
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="icon" onClick={loadData} title="Refresh Data">
              <RefreshCw className="size-4 text-muted-foreground" />
            </Button>
            <Button variant="outline" size="sm" onClick={() => window.print()} className="gap-1 text-xs">
              <Printer className="size-3.5" /> Print
            </Button>
          </div>
        }
      >
        {/* Search & Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 mb-4 p-3 rounded-lg bg-muted/40 border border-border">
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
            <Input
              placeholder="Search Party, Voucher, Notes..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-8 h-9 text-xs bg-card"
            />
          </div>

          <Select value={selectedAccountFilter} onValueChange={setSelectedAccountFilter}>
            <SelectTrigger className="h-9 text-xs bg-card">
              <SelectValue placeholder="All Accounts" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Accounts (Cash + Bank + UPI)</SelectItem>
              <SelectItem value="CASH">Cash Counter</SelectItem>
              <SelectItem value="BANK">Bank Account</SelectItem>
              <SelectItem value="UPI">UPI / PhonePe / Paytm</SelectItem>
            </SelectContent>
          </Select>

          <Select value={selectedTypeFilter} onValueChange={setSelectedTypeFilter}>
            <SelectTrigger className="h-9 text-xs bg-card">
              <SelectValue placeholder="All Flow Types" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Flow Types</SelectItem>
              <SelectItem value="INFLOW">Receipt / Inflow (Credit)</SelectItem>
              <SelectItem value="OUTFLOW">Payment / Outflow (Debit)</SelectItem>
              <SelectItem value="TRANSFER">Self Transfers</SelectItem>
            </SelectContent>
          </Select>

          <Select value={selectedDateFilter} onValueChange={setSelectedDateFilter}>
            <SelectTrigger className="h-9 text-xs bg-card">
              <SelectValue placeholder="Date Range" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Time</SelectItem>
              <SelectItem value="TODAY">Today Only</SelectItem>
              <SelectItem value="THIS_MONTH">This Month</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Transactions Table */}
        <div className="rounded-md border border-border overflow-hidden">
          <Table>
            <TableHeader className="bg-muted/50">
              <TableRow>
                <TableHead className="w-[100px]">Date</TableHead>
                <TableHead className="w-[100px]">Voucher #</TableHead>
                <TableHead>Account</TableHead>
                <TableHead>Party / Particulars</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Payment Mode</TableHead>
                <TableHead className="text-right">Inflow / Receipt (₹)</TableHead>
                <TableHead className="text-right">Outflow / Payment (₹)</TableHead>
                <TableHead className="w-[80px] text-center">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={9} className="text-center py-8 text-muted-foreground">
                    Loading cashbook records...
                  </TableCell>
                </TableRow>
              ) : filteredEntries.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={9} className="text-center py-8 text-muted-foreground">
                    No cashbook transactions found for the selected filters.
                  </TableCell>
                </TableRow>
              ) : (
                pagedEntries.map((item) => (
                  <TableRow key={item.id} className="hover:bg-muted/30">
                    <TableCell className="font-mono text-xs text-muted-foreground">
                      {item.date}
                    </TableCell>
                    <TableCell className="font-mono text-xs font-bold text-amber-700 dark:text-amber-400">
                      {item.vno || "-"}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className={
                          item.account === "CASH"
                            ? "border-sky-400 text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/40"
                            : item.account === "BANK"
                            ? "border-indigo-400 text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/40"
                            : "border-emerald-400 text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40"
                        }
                      >
                        {item.accountName}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="font-bold text-xs text-foreground">{item.partyName}</div>
                      {item.notes && item.notes !== item.partyName && (
                        <div className="text-[11px] text-muted-foreground line-clamp-1 max-w-[280px]" title={item.notes}>
                          {item.notes}
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">{item.category}</TableCell>
                    <TableCell className="text-xs">
                      <span className="bg-muted px-2 py-0.5 rounded font-mono text-[11px]">
                        {item.paymentMode}
                      </span>
                    </TableCell>
                    <TableCell className="text-right font-black text-emerald-600 dark:text-emerald-400 num">
                      {item.type === "INFLOW" ? inr(item.amount) : "-"}
                    </TableCell>
                    <TableCell className="text-right font-black text-rose-600 dark:text-rose-400 num">
                      {item.type === "OUTFLOW" ? inr(item.amount) : "-"}
                    </TableCell>
                    <TableCell className="text-center">
                      {item.isBackend && item.originalId ? (
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setEntryToDelete(item)}
                          className="size-7 text-rose-600 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/50"
                          title="Delete Transaction"
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      ) : (
                        <Badge variant="outline" className="text-[10px] bg-muted/40 text-muted-foreground border-slate-300">
                          Auto
                        </Badge>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>

        {/* 15-item Pagination Bar */}
        {filteredEntries.length > 0 && (
          <div className="flex items-center justify-between px-3 py-2 border-t border-border mt-3 text-xs text-muted-foreground">
            <div>
              Showing {Math.min((safePage - 1) * PAGE_SIZE + 1, filteredEntries.length)} to{" "}
              {Math.min(safePage * PAGE_SIZE, filteredEntries.length)} of {filteredEntries.length} entries (15 per page)
            </div>
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="sm"
                className="h-8 px-2.5 text-xs font-medium"
                disabled={safePage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft className="size-3.5 mr-1" />
                Previous
              </Button>
              <span className="px-2 font-medium text-foreground">
                Page {safePage} of {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                className="h-8 px-2.5 text-xs font-medium"
                disabled={safePage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              >
                Next
                <ChevronRight className="size-3.5 ml-1" />
              </Button>
            </div>
          </div>
        )}
      </Panel>

      {/* Modal 1: Add Cash / Bank Entry */}
      <Dialog open={isAddModalOpen} onOpenChange={setIsAddModalOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <form onSubmit={handleAddEntrySubmit}>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Plus className="size-5 text-amber-600" />
                Add Cash or Bank Transaction
              </DialogTitle>
              <DialogDescription>
                Record manual cash received, cash paid, or expense entry directly.
              </DialogDescription>
            </DialogHeader>

            <div className="grid gap-4 py-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs">Transaction Type</Label>
                  <Select
                    value={newEntry.type}
                    onValueChange={(val: any) => setNewEntry({ ...newEntry, type: val })}
                  >
                    <SelectTrigger className="mt-1 h-9 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="INFLOW">🟢 Inflow / Receipt (Credit / Cr)</SelectItem>
                      <SelectItem value="OUTFLOW">🔴 Outflow / Payment (Debit / Dr)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label className="text-xs">Account</Label>
                  <Select
                    value={newEntry.account}
                    onValueChange={(val: any) => setNewEntry({ ...newEntry, account: val })}
                  >
                    <SelectTrigger className="mt-1 h-9 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="CASH">💵 Cash Counter</SelectItem>
                      <SelectItem value="BANK">🏦 Bank Account (HDFC)</SelectItem>
                      <SelectItem value="UPI">📱 UPI / Digital</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div>
                <Label className="text-xs">Party Name / Particulars</Label>
                <Input
                  placeholder="e.g. Ramesh Kumar / Chai Stall / Owner Cash"
                  value={newEntry.partyName}
                  onChange={(e) => setNewEntry({ ...newEntry, partyName: e.target.value })}
                  className="mt-1 h-9 text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs">Amount (₹)</Label>
                  <Input
                    type="number"
                    placeholder="0.00"
                    value={newEntry.amount}
                    onChange={(e) => setNewEntry({ ...newEntry, amount: e.target.value })}
                    className="mt-1 h-9 text-xs font-extrabold"
                    required
                  />
                </div>

                <div>
                  <Label className="text-xs">Payment Mode</Label>
                  <Select
                    value={newEntry.paymentMode}
                    onValueChange={(val) => setNewEntry({ ...newEntry, paymentMode: val })}
                  >
                    <SelectTrigger className="mt-1 h-9 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Cash">Cash</SelectItem>
                      <SelectItem value="UPI">UPI / GPay</SelectItem>
                      <SelectItem value="Bank Transfer">NEFT / RTGS</SelectItem>
                      <SelectItem value="Cheque">Cheque</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div>
                <Label className="text-xs">Reference No. / Notes</Label>
                <Input
                  placeholder="e.g. UTR / Receipt No / Note"
                  value={newEntry.notes}
                  onChange={(e) => setNewEntry({ ...newEntry, notes: e.target.value })}
                  className="mt-1 h-9 text-xs"
                />
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsAddModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" className="bg-amber-600 hover:bg-amber-700 text-white">
                Save Entry
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal 2: Transfer Funds between Cash & Bank */}
      <Dialog open={isTransferModalOpen} onOpenChange={setIsTransferModalOpen}>
        <DialogContent className="sm:max-w-[480px]">
          <form onSubmit={handleTransferSubmit}>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-sky-700 dark:text-sky-300">
                <ArrowRightLeft className="size-5" />
                Fund Transfer (Cash ↔️ Bank)
              </DialogTitle>
              <DialogDescription>
                Transfer funds from Cash Counter to Bank (Deposit) or Bank to Cash (Withdrawal).
              </DialogDescription>
            </DialogHeader>

            <div className="grid gap-4 py-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs font-bold">From (Source Account)</Label>
                  <Select
                    value={transferForm.fromAccount}
                    onValueChange={(val: any) => setTransferForm({ ...transferForm, fromAccount: val })}
                  >
                    <SelectTrigger className="mt-1 h-9 text-xs font-semibold">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="CASH">💵 Cash Counter</SelectItem>
                      <SelectItem value="BANK">🏦 HDFC Bank Account</SelectItem>
                      <SelectItem value="UPI">📱 UPI / PhonePe / Paytm</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label className="text-xs font-bold">To (Destination Account)</Label>
                  <Select
                    value={transferForm.toAccount}
                    onValueChange={(val: any) => setTransferForm({ ...transferForm, toAccount: val })}
                  >
                    <SelectTrigger className="mt-1 h-9 text-xs font-semibold">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="BANK">🏦 HDFC Bank Account</SelectItem>
                      <SelectItem value="CASH">💵 Cash Counter</SelectItem>
                      <SelectItem value="UPI">📱 UPI / PhonePe / Paytm</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div>
                <Label className="text-xs">Transfer Amount (₹)</Label>
                <Input
                  type="number"
                  placeholder="0.00"
                  value={transferForm.amount}
                  onChange={(e) => setTransferForm({ ...transferForm, amount: e.target.value })}
                  className="mt-1 h-9 text-xs font-extrabold"
                  required
                />
              </div>

              <div>
                <Label className="text-xs">Reference / Bank Slip / Notes</Label>
                <Input
                  placeholder="e.g. Deposit Slip No / Bank Ref"
                  value={transferForm.notes}
                  onChange={(e) => setTransferForm({ ...transferForm, notes: e.target.value })}
                  className="mt-1 h-9 text-xs"
                />
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsTransferModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" className="bg-sky-600 hover:bg-sky-700 text-white">
                Execute Transfer
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal 3: Cash Drawer Reconcile Denomination Counter */}
      <Dialog open={isReconcileModalOpen} onOpenChange={setIsReconcileModalOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300">
              <Calculator className="size-5" />
              Daily Cash Drawer Reconciliation (Denominations)
            </DialogTitle>
            <DialogDescription>
              Count physical notes in the drawer and match with the software cash balance.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-3 py-3">
            {[500, 200, 100, 50, 20, 10].map((note) => (
              <div key={note} className="flex items-center justify-between gap-3 bg-muted/30 p-2 rounded-lg border border-border">
                <span className="font-bold text-xs w-20">₹{note} Notes</span>
                <span className="text-xs text-muted-foreground">x</span>
                <Input
                  type="number"
                  min="0"
                  placeholder="Count"
                  value={denominations[note] || ""}
                  onChange={(e) =>
                    setDenominations({ ...denominations, [note]: parseInt(e.target.value) || 0 })
                  }
                  className="w-28 h-8 text-xs font-bold text-center"
                />
                <span className="font-mono font-black text-xs text-right w-24">
                  {inr(note * (denominations[note] || 0))}
                </span>
              </div>
            ))}

            <div className="mt-2 pt-3 border-t border-border flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-muted-foreground block">Physical Notes Total</span>
                <span className="text-lg font-black text-emerald-600 dark:text-emerald-400">
                  {inr(totalPhysicalDenomination)}
                </span>
              </div>

              <div className="text-right">
                <span className="text-xs font-bold text-muted-foreground block">Software Cash Balance</span>
                <span className="text-lg font-black text-sky-600 dark:text-sky-400">
                  {inr(balances.cashCurrent)}
                </span>
              </div>
            </div>

            {/* Difference indicator */}
            <div className="p-2.5 rounded-lg border text-center font-bold text-xs bg-card">
              {totalPhysicalDenomination === balances.cashCurrent ? (
                <span className="text-emerald-600 flex items-center justify-center gap-1.5">
                  <CheckCircle2 className="size-4" /> Cash Drawer Tally Matched Perfectly!
                </span>
              ) : (
                <span className="text-amber-600">
                  Difference: {inr(Math.abs(totalPhysicalDenomination - balances.cashCurrent))} (
                  {totalPhysicalDenomination > balances.cashCurrent ? "Physical Excess" : "Physical Shortage"})
                </span>
              )}
            </div>
          </div>

          <DialogFooter>
            <Button onClick={() => setIsReconcileModalOpen(false)} className="w-full">
              Close Reconcile
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal 4: Delete Transaction Confirmation */}
      <AlertDialog open={!!entryToDelete} onOpenChange={(open) => !open && setEntryToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="text-rose-600 flex items-center gap-2">
              <Trash2 className="size-5" />
              Delete Transaction
            </AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete transaction voucher{" "}
              <strong className="text-foreground">{entryToDelete?.vno || entryToDelete?.id}</strong> for{" "}
              <strong className="text-foreground">{entryToDelete?.partyName}</strong> ({inr(entryToDelete?.amount || 0)})? This action will remove the record and recalculate live ledger balances.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteConfirm}
              disabled={isDeleting}
              className="bg-rose-600 hover:bg-rose-700 text-white font-semibold"
            >
              {isDeleting ? "Deleting..." : "Delete Transaction"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

export default CashbookPage;
