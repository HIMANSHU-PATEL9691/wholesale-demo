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
    fromAccount: "CASH" as "CASH" | "BANK",
    toAccount: "BANK" as "CASH" | "BANK",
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

  // Load existing ERP transactions directly from MongoDB
  const loadData = async () => {
    setLoading(true);
    try {
      const led = await getLedgerEntriesApi().catch(() => []);
      setLedgerEntries(led || []);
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

    ledgerEntries.forEach((e) => {
      // Never show cancelled or reversed entries in active cashbook!
      if (e.isCancelled || e.isReversed) return;
      if (e.sourceType === "REVERSAL" || e.reversalOfTransactionId) return;

      const vType = (e.voucherType || "").trim();
      const vTypeLower = vType.toLowerCase();
      if (vTypeLower === "reversal") return;

      // Exclude credit invoices, purchase bills, and pure metal entries from cashbook!
      // They are credit documents or stock movements, not cash/bank liquidity movements.
      if (
        vTypeLower === "purchase" ||
        vTypeLower.includes("purchase") ||
        vTypeLower === "credit sale" ||
        vTypeLower.includes("credit sale") ||
        e.sourceType === "PURCHASE" ||
        (e.sourceType === "SALE" && !vTypeLower.includes("cash")) ||
        vTypeLower.includes("gold jama") ||
        vTypeLower.includes("gold diya") ||
        vTypeLower.includes("silver jama") ||
        vTypeLower.includes("silver diya")
      ) {
        return;
      }

      const isTransfer =
        vTypeLower === "transfer" ||
        vTypeLower === "contra" ||
        (e.particulars && e.particulars.toLowerCase().includes("fund transfer"));
      const isJama =
        vTypeLower === "jama" ||
        vTypeLower.includes("jama") ||
        e.type === "Receipt" ||
        vTypeLower === "receipt" ||
        vTypeLower === "cash sale" ||
        e.sourceType === "CASH_RECEIPT" ||
        e.sourceType === "SUPPLIER_RECEIPT";
      const isDiya =
        vTypeLower === "diya" ||
        vTypeLower.includes("diya") ||
        e.type === "Payment" ||
        vTypeLower === "payment" ||
        e.sourceType === "PAYMENT_SETTLEMENT" ||
        e.sourceType === "SUPPLIER_PAYMENT" ||
        e.sourceType === "CASH_PAYOUT";
      const isExpense = vTypeLower === "expense" || vTypeLower.includes("expense");

      if (!isTransfer && !isJama && !isDiya && !isExpense) {
        return;
      }

      const mode = (e.paymentMode || "Cash").toUpperCase();
      const accField = (e.account || "").toUpperCase();
      let acc: "CASH" | "BANK" | "UPI" = "CASH";
      if (
        mode.includes("BANK") ||
        mode.includes("CHEQUE") ||
        mode.includes("NEFT") ||
        mode.includes("RTGS") ||
        accField.includes("BANK") ||
        accField.includes("HDFC")
      ) {
        acc = "BANK";
      } else if (
        mode.includes("UPI") ||
        mode.includes("PAYTM") ||
        mode.includes("GPAY") ||
        mode.includes("PHONEPE") ||
        accField.includes("UPI")
      ) {
        acc = "UPI";
      }

      const dateStr: string = e.date || e.createdAt?.split("T")[0] || new Date().toISOString().split("T")[0];
      const entryId = String(e._id || e.id || "");
      if (!entryId) return;

      if (isTransfer) {
        const isTransferIn = (e.credit || 0) > 0;
        const amt = isTransferIn ? e.credit : (e.debit || 0);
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
            partyName: e.party || "Internal Transfer",
            amount: amt,
            paymentMode: e.paymentMode || "Transfer",
            referenceNo: e.referenceNo,
            notes: e.notes || e.particulars,
            createdAt: e.createdAt || e.date || new Date().toISOString(),
          });
        }
      } else if (isJama) {
        const amt = e.credit || e.creditAmount || e.amount || 0;
        if (amt > 0) {
          list.push({
            id: entryId,
            originalId: entryId,
            isBackend: true,
            date: dateStr,
            vno: e.vno || e.voucher || "-",
            account: acc,
            accountName: acc === "CASH" ? "Cash Counter" : acc === "BANK" ? "HDFC Bank" : "UPI / PhonePe",
            type: "INFLOW",
            category: e.particulars?.includes("Bhaav Kaat") ? "Bhaav Kaat Jama" : "Customer Receipt (Jama)",
            partyName: e.party || e.particulars || "Customer",
            amount: amt,
            paymentMode: e.paymentMode || "Cash",
            referenceNo: e.referenceNo,
            notes: e.notes || e.particulars,
            createdAt: e.createdAt || e.date || new Date().toISOString(),
          });
        }
      } else if (isDiya || isExpense) {
        const amt = e.debit || e.debitAmount || e.amount || 0;
        if (amt > 0) {
          list.push({
            id: entryId,
            originalId: entryId,
            isBackend: true,
            date: dateStr,
            vno: e.vno || e.voucher || "-",
            account: acc,
            accountName: acc === "CASH" ? "Cash Counter" : acc === "BANK" ? "HDFC Bank" : "UPI / PhonePe",
            type: "OUTFLOW",
            category: isExpense ? "Store Expense" : "Supplier Payment (Diya)",
            partyName: e.party || e.particulars || "Party",
            amount: amt,
            paymentMode: e.paymentMode || "Cash",
            referenceNo: e.referenceNo,
            notes: e.notes || e.particulars,
            createdAt: e.createdAt || e.date || new Date().toISOString(),
          });
        }
      }
    });

    // Sort descending by date/createdAt
    return list.sort((a, b) => new Date(b.createdAt || b.date).getTime() - new Date(a.createdAt || a.date).getTime());
  }, [ledgerEntries]);

  // Calculate live account balances strictly from database entries
  const balances = useMemo(() => {
    let cashInflow = 0;
    let cashOutflow = 0;
    let bankInflow = 0;
    let bankOutflow = 0;
    let upiInflow = 0;
    let upiOutflow = 0;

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
      totalInflow: cashInflow + bankInflow + upiInflow,
      totalOutflow: cashOutflow + bankOutflow + upiOutflow,
    };
  }, [allCashbookEntries]);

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
          `${isIncome ? "Cash/Bank Inflow (Jama)" : "Cash/Bank Outflow (Diya)"} via ${newEntry.paymentMode}`,
        credit: isIncome ? amt : 0,
        debit: isIncome ? 0 : amt,
        paymentMode: newEntry.paymentMode,
        referenceNo: newEntry.referenceNo,
        notes: newEntry.notes,
      };

      await createLedgerEntryApi(payload);
      toast.success(`${isIncome ? "Paisa Received (Jama)" : "Paisa Paid (Diya)"} saved live to database!`);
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

      // 1. Source Account: Outflow (Debit)
      await createLedgerEntryApi({
        date: todayStr,
        voucherType: "Transfer",
        account: transferForm.fromAccount === "CASH" ? "Cash Counter" : "HDFC Bank",
        party: `Transfer to ${transferForm.toAccount === "BANK" ? "Bank" : "Cash Counter"}`,
        particulars: `Fund transfer out to ${transferForm.toAccount}: ${noteText}`,
        debit: amt,
        credit: 0,
        paymentMode: transferForm.fromAccount === "CASH" ? "Cash" : "Bank Transfer",
        referenceNo: transferForm.referenceNo,
        notes: noteText,
      });

      // 2. Destination Account: Inflow (Credit)
      await createLedgerEntryApi({
        date: todayStr,
        voucherType: "Transfer",
        account: transferForm.toAccount === "BANK" ? "HDFC Bank" : "Cash Counter",
        party: `Transfer from ${transferForm.fromAccount === "CASH" ? "Cash Counter" : "Bank"}`,
        particulars: `Fund transfer in from ${transferForm.fromAccount}: ${noteText}`,
        credit: amt,
        debit: 0,
        paymentMode: transferForm.toAccount === "BANK" ? "Bank Transfer" : "Cash",
        referenceNo: transferForm.referenceNo,
        notes: noteText,
      });

      toast.success(
        `Successfully transferred ${inr(amt)} from ${transferForm.fromAccount} to ${transferForm.toAccount} (saved in database)`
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
        description="Track Cash in Hand, Bank Balances, Money Inflow (Jama) & Money Outflow (Diya) with full transparency."
        eyebrow="TREASURY ACCOUNTS"
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsReconcileModalOpen(true)}
              className="border-emerald-500/30 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
            >
              <Calculator className="size-4 mr-1.5 text-emerald-600" />
              Gulla Counter
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsTransferModalOpen(true)}
              className="border-sky-500/30 text-sky-700 dark:text-sky-300 hover:bg-sky-50 dark:hover:bg-sky-950/40"
            >
              <ArrowRightLeft className="size-4 mr-1.5 text-sky-600" />
              Transfer Funds
            </Button>
            <Button
              size="sm"
              onClick={() => setIsAddModalOpen(true)}
              className="bg-amber-600 hover:bg-amber-700 text-white font-semibold shadow-sm"
            >
              <Plus className="size-4 mr-1.5" />
              Add Cash / Bank Entry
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

        {/* Cash in Hand (Gulla) */}
        <StatCard
          label="Cash in Hand (Gulla)"
          value={inr(balances.cashCurrent)}
          sub={`Inflow: ${inr(balances.cashInflow)} | Outflow: ${inr(balances.cashOutflow)}`}
          icon={Coins}
          tone="silver"
        />

        {/* Bank Balances */}
        <StatCard
          label="Bank Balances"
          value={inr(balances.bankCurrent)}
          sub="NEFT / Cheque / RTGS Accounts"
          icon={Landmark}
          tone="platinum"
        />

        {/* UPI & Digital */}
        <StatCard
          label="UPI & Digital Receipts"
          value={inr(balances.upiCurrent)}
          sub="PhonePe / PayTM / GPay Receipts"
          icon={Receipt}
          tone="diamond"
        />
      </div>

      {/* Inflow vs Outflow Summary Bar */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-xl border border-emerald-300/60 dark:border-emerald-900/50 bg-emerald-50/40 dark:bg-emerald-950/20 p-4 flex items-center justify-between shadow-2xs">
          <div className="flex items-center gap-3">
            <div className="size-10 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold">
              <ArrowDownLeft className="size-6 text-emerald-600" />
            </div>
            <div>
              <span className="text-xs font-bold text-emerald-800 dark:text-emerald-300 uppercase tracking-wider block">
                Total Money In (Paisa Aaya)
              </span>
              <span className="text-xl font-black text-emerald-950 dark:text-emerald-100">
                {inr(balances.totalInflow)}
              </span>
            </div>
          </div>
          <Badge className="bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-300">
            Jama / Inflow
          </Badge>
        </div>

        <div className="rounded-xl border border-rose-300/60 dark:border-rose-900/50 bg-rose-50/40 dark:bg-rose-950/20 p-4 flex items-center justify-between shadow-2xs">
          <div className="flex items-center gap-3">
            <div className="size-10 rounded-lg bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center font-bold">
              <ArrowUpRight className="size-6 text-rose-600" />
            </div>
            <div>
              <span className="text-xs font-bold text-rose-800 dark:text-rose-300 uppercase tracking-wider block">
                Total Money Out (Paisa Diya)
              </span>
              <span className="text-xl font-black text-rose-950 dark:text-rose-100">
                {inr(balances.totalOutflow)}
              </span>
            </div>
          </div>
          <Badge className="bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-300">
            Diya / Expense
          </Badge>
        </div>
      </div>

      {/* Main Cashbook Table Panel */}
      <Panel
        title="Cashbook Transactions & Cash Ledger"
        subtitle={`Displaying ${filteredEntries.length} cashbook entries`}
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
              <SelectItem value="CASH">Cash Counter (Gulla)</SelectItem>
              <SelectItem value="BANK">Bank Account (HDFC)</SelectItem>
              <SelectItem value="UPI">UPI / PhonePe</SelectItem>
            </SelectContent>
          </Select>

          <Select value={selectedTypeFilter} onValueChange={setSelectedTypeFilter}>
            <SelectTrigger className="h-9 text-xs bg-card">
              <SelectValue placeholder="All Flow Types" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Flow Types</SelectItem>
              <SelectItem value="INFLOW">Paisa Aaya (Inflow)</SelectItem>
              <SelectItem value="OUTFLOW">Paisa Diya (Outflow)</SelectItem>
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
                <TableHead className="w-[100px]">Voucher</TableHead>
                <TableHead>Account</TableHead>
                <TableHead>Party / Particulars</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Payment Mode</TableHead>
                <TableHead className="text-right">Inflow (₹)</TableHead>
                <TableHead className="text-right">Outflow (₹)</TableHead>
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
                filteredEntries.map((item) => (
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
                    <TableCell className="font-bold text-xs">{item.partyName}</TableCell>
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
                      {item.type === "OUTFLOW" || item.type === "TRANSFER" ? inr(item.amount) : "-"}
                    </TableCell>
                    <TableCell className="text-center">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setEntryToDelete(item)}
                        className="size-7 text-rose-600 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/50"
                        title="Delete Transaction"
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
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
                      <SelectItem value="INFLOW">🟢 Paisa Aaya (Inflow / Jama)</SelectItem>
                      <SelectItem value="OUTFLOW">🔴 Paisa Diya (Outflow / Expense)</SelectItem>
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
                      <SelectItem value="CASH">💵 Cash Counter (Gulla)</SelectItem>
                      <SelectItem value="BANK">🏦 Bank Account (HDFC)</SelectItem>
                      <SelectItem value="UPI">📱 UPI / PhonePe</SelectItem>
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
                  <Label className="text-xs">From (Source)</Label>
                  <Select
                    value={transferForm.fromAccount}
                    onValueChange={(val: any) => setTransferForm({ ...transferForm, fromAccount: val })}
                  >
                    <SelectTrigger className="mt-1 h-9 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="CASH">💵 Cash Counter</SelectItem>
                      <SelectItem value="BANK">🏦 Bank Account</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label className="text-xs">To (Destination)</Label>
                  <Select
                    value={transferForm.toAccount}
                    onValueChange={(val: any) => setTransferForm({ ...transferForm, toAccount: val })}
                  >
                    <SelectTrigger className="mt-1 h-9 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="BANK">🏦 Bank Account</SelectItem>
                      <SelectItem value="CASH">💵 Cash Counter</SelectItem>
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

      {/* Modal 3: Gulla Reconcile Denomination Counter */}
      <Dialog open={isReconcileModalOpen} onOpenChange={setIsReconcileModalOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300">
              <Calculator className="size-5" />
              Daily Gulla Cash Reconcile (Denominations)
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
                  <CheckCircle2 className="size-4" /> Gulla Tally Matched Perfectly!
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
