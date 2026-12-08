import { useState, useEffect, useMemo } from "react";
import { useLocation } from "react-router-dom";
import { toast } from "sonner";
import {
  Receipt,
  Plus,
  Search,
  DollarSign,
  Scale,
  Calendar,
  Layers,
  Printer,
  Trash2,
  CheckCircle2,
  Building2,
  TrendingDown,
  Coins,
  FileSpreadsheet,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

import { PageHeader, Panel, StatCard } from "@/components/erp/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { UniversalLedger } from "@/components/ledger/UniversalLedger";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
  createLedgerEntryApi,
  deleteLedgerEntryApi,
  getCustomersApi,
  createCustomerApi,
} from "@/lib/api";

const inr = (v: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(v || 0);

const grams = (v: number) => `${(v || 0).toFixed(3)} g`;

const DEFAULT_EXPENSE_HEADS = [
  { name: "Refining & Assaying Charges", group: "EXPENSES (DIRECT)" },
  { name: "Hallmarking Charges (BIS)", group: "EXPENSES (DIRECT)" },
  { name: "Melting Loss & Touch Expenses", group: "EXPENSES (DIRECT)" },
  { name: "Karigar Labour & Making Fees", group: "EXPENSES (DIRECT)" },
  { name: "Diamond & Gemstone Certification", group: "EXPENSES (DIRECT)" },
  { name: "Inward Freight & Courier Charges", group: "EXPENSES (DIRECT)" },
  { name: "Showroom / Office Rent", group: "EXPENSES (INDIRECT)" },
  { name: "Electricity & Power Utility Bills", group: "EXPENSES (INDIRECT)" },
  { name: "Staff Salaries & Performance Bonus", group: "EXPENSES (INDIRECT)" },
  { name: "Office Refreshment & Tea Expenses", group: "EXPENSES (INDIRECT)" },
  { name: "Software, Cloud & Tech Licenses", group: "EXPENSES (INDIRECT)" },
  { name: "Security & Guard Charges", group: "EXPENSES (INDIRECT)" },
  { name: "Stationery & Packaging Materials", group: "EXPENSES (INDIRECT)" },
];

export function ExpensesPage() {
  const location = useLocation();
  const [loading, setLoading] = useState(true);
  const [expenseVouchers, setExpenseVouchers] = useState<any[]>([]);
  const [expenseAccounts, setExpenseAccounts] = useState<any[]>([]);

  // Search & Filter
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState("all");

  // Pagination State (Strictly 15 lines per page)
  const PAGE_SIZE = 15;
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, activeTab]);

  // Modals
  const [isVoucherModalOpen, setIsVoucherModalOpen] = useState(false);
  const [isHeadModalOpen, setIsHeadModalOpen] = useState(false);

  // New Expense Voucher Form
  const [voucherForm, setVoucherForm] = useState({
    voucherNo: "",
    date: new Date().toISOString().split("T")[0],
    expenseHead: "Refining & Assaying Charges",
    group: "EXPENSES (DIRECT)",
    paymentMode: "Cash", // Cash, Bank, Fine Gold, Fine Silver
    amount: 0,
    metalWeight: 0,
    refNo: "",
    narration: "",
  });

  // New Expense Head Account Form
  const [headForm, setHeadForm] = useState({
    name: "",
    group: "EXPENSES (DIRECT)",
    openingCash: 0,
    openingCashType: "Dr",
  });

  // Load Expenses Data
  const loadData = async () => {
    setLoading(true);
    try {
      const [ledgers, parties] = await Promise.all([getLedgerEntriesApi(), getCustomersApi({ includeExpenses: true })]);

      // Filter expense ledger vouchers
      const expLedgers = (ledgers || []).filter(
        (l) =>
          l.type === "Payment Voucher" ||
          l.type === "Expense Voucher" ||
          (l.group && l.group.includes("EXPENSES")) ||
          (l.particulars && l.particulars.toLowerCase().includes("expense")) ||
          (l.particulars && l.particulars.toLowerCase().includes("charge")) ||
          (l.particulars && l.particulars.toLowerCase().includes("rent"))
      );

      // Filter expense accounts
      const expParties = (parties || []).filter(
        (p) => (p.group && p.group.includes("EXPENSES")) || (p.type && p.type.includes("EXPENSE"))
      );

      setExpenseVouchers(expLedgers);
      setExpenseAccounts(expParties.length > 0 ? expParties : DEFAULT_EXPENSE_HEADS);
    } catch (err) {
      console.error("[Expenses Fetch Error]", err);
      toast.error("Failed to load expenses data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Open Record Expense Voucher Modal
  const handleOpenVoucherModal = () => {
    const nextNo = `EXP-${String(expenseVouchers.length + 101).padStart(4, "0")}`;
    setVoucherForm({
      voucherNo: nextNo,
      date: new Date().toISOString().split("T")[0],
      expenseHead: expenseAccounts[0]?.name || "Refining & Assaying Charges",
      group: expenseAccounts[0]?.group || "EXPENSES (DIRECT)",
      paymentMode: "Cash",
      amount: 0,
      metalWeight: 0,
      refNo: "",
      narration: "",
    });
    setIsVoucherModalOpen(true);
  };

  useEffect(() => {
    const handleCustomOpen = (e: any) => {
      if (e.detail === "new_expense" || e.detail === "new_voucher") {
        handleOpenVoucherModal();
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Enter" || e.key === "Insert") {
        const activeModal = document.querySelector('[role="dialog"]');
        if (!activeModal) {
          if (e.target && (e.target as HTMLElement).tagName === "TEXTAREA") return;
          e.preventDefault();
          handleOpenVoucherModal();
        }
      }
    };
    window.addEventListener("open-app-form", handleCustomOpen);
    window.addEventListener("keydown", handleKeyDown);

    if (location.search.includes("new=1") || location.search.includes("action=new")) {
      handleOpenVoucherModal();
    }
    return () => {
      window.removeEventListener("open-app-form", handleCustomOpen);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [location.search, expenseVouchers.length]);

  // Save Expense Voucher
  const handleSaveVoucher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!voucherForm.expenseHead) {
      toast.error("Please select Expense Head Account");
      return;
    }
    if (voucherForm.paymentMode === "Fine Gold" && (!voucherForm.metalWeight || voucherForm.metalWeight <= 0)) {
      toast.error("Please enter valid fine gold weight");
      return;
    }
    if (voucherForm.paymentMode !== "Fine Gold" && (!voucherForm.amount || voucherForm.amount <= 0)) {
      toast.error("Please enter valid expense cash amount");
      return;
    }

    try {
      const payload = {
        voucherNo: voucherForm.voucherNo,
        date: voucherForm.date,
        type: "Expense Voucher",
        particulars: voucherForm.expenseHead,
        partyName: voucherForm.expenseHead,
        group: voucherForm.group,
        paymentMode: voucherForm.paymentMode,
        debit: voucherForm.amount,
        credit: 0,
        goldWeight: voucherForm.metalWeight,
        refNo: voucherForm.refNo || voucherForm.voucherNo,
        remarks: voucherForm.narration || `${voucherForm.expenseHead} paid via ${voucherForm.paymentMode}`,
      };

      await createLedgerEntryApi(payload);
      toast.success(`Expense Voucher #${voucherForm.voucherNo} recorded successfully!`);
      setIsVoucherModalOpen(false);
      loadData();
    } catch (err: any) {
      toast.error(err.message || "Failed to record expense voucher");
    }
  };

  // Save New Expense Head Account
  const handleSaveHeadAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!headForm.name.trim()) {
      toast.error("Please enter Expense Head Name");
      return;
    }

    try {
      const payload = {
        name: headForm.name.trim(),
        group: headForm.group,
        type: headForm.group,
        code: `EXP-ACC-${String(expenseAccounts.length + 1).padStart(3, "0")}`,
        openingCash: Number(headForm.openingCash) || 0,
        openingCashType: headForm.openingCashType,
      };

      await createCustomerApi(payload);
      toast.success(`Expense Head Account "${headForm.name}" created!`);
      setIsHeadModalOpen(false);
      loadData();
    } catch (err: any) {
      toast.error(err.message || "Failed to create expense head account");
    }
  };

  // Delete Expense Voucher
  const handleDeleteVoucher = async (id: string, vNo: string) => {
    if (!confirm(`Are you sure you want to delete expense voucher #${vNo}?`)) return;
    try {
      await deleteLedgerEntryApi(id);
      toast.success(`Expense voucher #${vNo} deleted`);
      loadData();
    } catch (err: any) {
      toast.error(err.message || "Failed to delete expense voucher");
    }
  };

  // Filtered Expense Vouchers
  const filteredVouchers = useMemo(() => {
    return expenseVouchers.filter((v) => {
      const q = searchQuery.toLowerCase().trim();
      const matchesQuery =
        !q ||
        (v.particulars && v.particulars.toLowerCase().includes(q)) ||
        (v.voucherNo && v.voucherNo.toLowerCase().includes(q)) ||
        (v.remarks && v.remarks.toLowerCase().includes(q)) ||
        (v.paymentMode && v.paymentMode.toLowerCase().includes(q));

      if (!matchesQuery) return false;

      if (activeTab === "direct") return v.group === "EXPENSES (DIRECT)" || v.particulars.includes("Refining") || v.particulars.includes("Hallmark");
      if (activeTab === "indirect") return v.group === "EXPENSES (INDIRECT)" || v.particulars.includes("Rent") || v.particulars.includes("Salary");
      if (activeTab === "metal") return Number(v.goldWeight) > 0 || v.paymentMode === "Fine Gold";

      return true;
    });
  }, [expenseVouchers, searchQuery, activeTab]);

  // Aggregate Metrics
  const totalDirectCash = expenseVouchers
    .filter((v) => v.group === "EXPENSES (DIRECT)" || v.particulars?.includes("Refining") || v.particulars?.includes("Hallmark"))
    .reduce((sum, v) => sum + (Number(v.debit) || 0), 0);

  const totalIndirectCash = expenseVouchers
    .filter((v) => v.group === "EXPENSES (INDIRECT)" || v.particulars?.includes("Rent") || v.particulars?.includes("Salary"))
    .reduce((sum, v) => sum + (Number(v.debit) || 0), 0);

  const totalGoldFineExpenses = expenseVouchers.reduce((sum, v) => sum + (Number(v.goldWeight) || 0), 0);
  const totalCashExpenses = totalDirectCash + totalIndirectCash;

  // 15-Item Pagination Calculations (Strictly 15 per page)
  const totalPages = Math.ceil(filteredVouchers.length / PAGE_SIZE) || 1;
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * PAGE_SIZE;
  const paginatedVouchers = filteredVouchers.slice(startIndex, startIndex + PAGE_SIZE);

  return (
    <div className="mx-auto max-w-[1600px] space-y-6">
      {/* Page Header */}
      <PageHeader
        title="Expense Vouchers & Cost Center"
        description="Record and manage direct manufacturing costs and indirect overhead expenses."
        actions={
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => setIsHeadModalOpen(true)}
              className="gap-1 font-bold text-xs"
            >
              <Plus className="size-3.5" /> Add Expense Head
            </Button>
            <Button
              size="sm"
              onClick={handleOpenVoucherModal}
              className="gap-1.5 font-extrabold bg-amber-600 hover:bg-amber-700 text-white shadow-sm text-xs"
            >
              <Plus className="size-4" /> + Record Expense Voucher
            </Button>
          </div>
        }
      />

      {/* KPI Stats Cards */}
      <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Monthly Expenses"
          value={inr(totalCashExpenses)}
          sub="aggregate cash & bank expense vouchers"
          tone="gold"
          icon={DollarSign}
        />
        <StatCard
          label="Direct Manufacturing Costs"
          value={inr(totalDirectCash)}
          sub="refining, hallmarking, labour fees"
          tone="gold"
          icon={TrendingDown}
        />
        <StatCard
          label="Indirect Overhead Expenses"
          value={inr(totalIndirectCash)}
          sub="rent, salaries, utility, Software"
          tone="silver"
          icon={Building2}
        />
        <StatCard
          label="Metal Expenses (Gold Fine)"
          value={grams(totalGoldFineExpenses)}
          sub="24K gold fine paid for melting/refining"
          tone="gold"
          icon={Scale}
        />
      </div>

      {/* Main Expense Vouchers Table Panel */}
      <Panel title="Expense Vouchers Register">
        {/* Search and Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <Tabs defaultValue="all" value={activeTab} onValueChange={setActiveTab} className="w-full sm:w-auto">
            <TabsList className="bg-muted/60 p-1 border border-border/60">
              <TabsTrigger value="all" className="text-xs font-semibold">
                All Expenses ({expenseVouchers.length})
              </TabsTrigger>
              <TabsTrigger value="direct" className="text-xs font-semibold">
                Direct Expenses
              </TabsTrigger>
              <TabsTrigger value="indirect" className="text-xs font-semibold">
                Indirect Overhead
              </TabsTrigger>
              <TabsTrigger value="metal" className="text-xs font-semibold">
                Metal Expenses (g)
              </TabsTrigger>
            </TabsList>
          </Tabs>

          <div className="relative w-full sm:w-72">
            <Search className="size-4 absolute left-3 top-2.5 text-muted-foreground" />
            <Input
              placeholder="Search expense head, ref no, narration..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 h-9 text-xs bg-background border-border/80 focus-visible:ring-amber-500"
            />
          </div>
        </div>

        {/* Expenses Directory Table */}
        <div className="rounded-xl border border-border/80 shadow-2xs">
          <Table className="w-full text-xs">
            <TableHeader className="bg-amber-500/10 dark:bg-amber-950/30">
              <TableRow className="border-b border-border/80">
                <TableHead className="w-12 text-center font-bold">S.No</TableHead>
                <TableHead className="font-bold">Voucher No & Date</TableHead>
                <TableHead className="font-bold">Expense Head Account</TableHead>
                <TableHead className="font-bold">Expense Group</TableHead>
                <TableHead className="font-bold">Payment Mode</TableHead>
                <TableHead className="text-right font-extrabold text-foreground">Cash Amount (₹)</TableHead>
                <TableHead className="text-right font-extrabold text-amber-800 dark:text-amber-300">Gold Fine (g)</TableHead>
                <TableHead className="font-bold">Ref No & Narration</TableHead>
                <TableHead className="text-right font-bold">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredVouchers.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={9} className="text-center py-10 text-muted-foreground">
                    No expense vouchers found. Click <strong>"+ Record Expense Voucher"</strong> to add one.
                  </TableCell>
                </TableRow>
              ) : (
                paginatedVouchers.map((v, idx) => {
                  const isDirect = v.group === "EXPENSES (DIRECT)" || v.particulars?.includes("Refining") || v.particulars?.includes("Hallmark");

                  return (
                    <TableRow key={v._id || idx} className="hover:bg-muted/40 transition-colors border-b border-border/40">
                      <TableCell className="text-center font-bold text-xs text-muted-foreground">{startIndex + idx + 1}</TableCell>
                      <TableCell>
                        <div className="flex flex-col">
                          <span className="font-extrabold text-foreground">{v.voucherNo || `EXP-${idx + 101}`}</span>
                          <span className="text-[11px] text-muted-foreground">{v.date || "Today"}</span>
                        </div>
                      </TableCell>
                      <TableCell className="font-bold text-foreground text-xs">{v.particulars || v.partyName}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className={isDirect ? "bg-amber-50 text-amber-900 border-amber-300 text-[10px]" : "bg-blue-50 text-blue-900 border-blue-300 text-[10px]"}>
                          {isDirect ? "EXPENSES (DIRECT)" : "EXPENSES (INDIRECT)"}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-semibold text-xs text-foreground">{v.paymentMode || "Cash"}</TableCell>
                      <TableCell className="num text-right font-black text-xs text-foreground">
                        {inr(v.debit || 0)}
                      </TableCell>
                      <TableCell className="num text-right font-black text-xs text-amber-900 dark:text-amber-300">
                        {grams(v.goldWeight || 0)}
                      </TableCell>
                      <TableCell className="text-muted-foreground text-xs max-w-xs truncate">
                        {v.remarks || v.refNo || "—"}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-7 text-xs font-bold gap-1 text-blue-700 hover:bg-blue-50"
                            onClick={() => window.print()}
                          >
                            <Printer className="size-3.5" /> Print
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="size-7 text-muted-foreground hover:text-destructive"
                            onClick={() => handleDeleteVoucher(v._id, v.voucherNo || `EXP-${idx + 101}`)}
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>

          {/* Expense Vouchers 15-Item Pagination Controls */}
          {filteredVouchers.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t border-border bg-muted/20">
              <div className="text-xs text-muted-foreground font-semibold">
                Showing <span className="font-bold text-foreground">{startIndex + 1}</span> to{" "}
                <span className="font-bold text-foreground">{Math.min(startIndex + PAGE_SIZE, filteredVouchers.length)}</span> of{" "}
                <span className="font-bold text-foreground">{filteredVouchers.length}</span> vouchers (15 per page)
              </div>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  className="h-8 px-3 text-xs font-bold gap-1"
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={safePage <= 1}
                >
                  <ChevronLeft className="size-4" /> Previous
                </Button>
                <div className="text-xs font-bold px-2.5 py-1 rounded bg-muted text-foreground border border-border">
                  Page {safePage} of {totalPages}
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-8 px-3 text-xs font-bold gap-1"
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={safePage >= totalPages}
                >
                  Next <ChevronRight className="size-4" />
                </Button>
              </div>
            </div>
          )}
        </div>
      </Panel>

      {/* ========================================================================= */}
      {/* MODAL: RECORD NEW EXPENSE VOUCHER                                         */}
      {/* ========================================================================= */}
      <Dialog open={isVoucherModalOpen} onOpenChange={setIsVoucherModalOpen}>
        <DialogContent className="sm:max-w-md border-amber-400 rounded-2xl p-5 text-xs">
          <DialogHeader className="border-b border-border pb-2">
            <DialogTitle className="font-extrabold text-base text-amber-950 dark:text-amber-300 flex items-center gap-2">
              <Receipt className="size-4 text-amber-600" /> Record Expense Voucher
            </DialogTitle>
            <DialogDescription className="text-xs">
              Log direct manufacturing costs or indirect overhead expenses.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveVoucher} className="space-y-3 pt-2">
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label className="font-bold">Voucher No</Label>
                <Input
                  value={voucherForm.voucherNo}
                  onChange={(e) => setVoucherForm({ ...voucherForm, voucherNo: e.target.value })}
                  className="h-8 text-xs font-bold bg-muted/40"
                />
              </div>
              <div className="space-y-1">
                <Label className="font-bold">Date</Label>
                <Input
                  type="date"
                  value={voucherForm.date}
                  onChange={(e) => setVoucherForm({ ...voucherForm, date: e.target.value })}
                  className="h-8 text-xs font-semibold cursor-pointer"
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label className="font-bold">Expense Head Account *</Label>
              <Select
                value={voucherForm.expenseHead}
                onValueChange={(val) => {
                  const matched = expenseAccounts.find((a) => a.name === val);
                  setVoucherForm({
                    ...voucherForm,
                    expenseHead: val,
                    group: matched?.group || "EXPENSES (DIRECT)",
                  });
                }}
              >
                <SelectTrigger className="h-8 text-xs font-bold">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {expenseAccounts.map((acc, aIdx) => (
                    <SelectItem key={aIdx} value={acc.name}>
                      {acc.name} ({acc.group})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label className="font-bold">Payment Mode *</Label>
              <Select
                value={voucherForm.paymentMode}
                onValueChange={(val) => setVoucherForm({ ...voucherForm, paymentMode: val })}
              >
                <SelectTrigger className="h-8 text-xs font-semibold">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Cash">Cash (₹)</SelectItem>
                  <SelectItem value="Bank / UPI">Bank Transfer / UPI (₹)</SelectItem>
                  <SelectItem value="Fine Gold">Fine Gold Metal (g 24K)</SelectItem>
                  <SelectItem value="Fine Silver">Fine Silver Metal (g 99.9)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {voucherForm.paymentMode === "Fine Gold" || voucherForm.paymentMode === "Fine Silver" ? (
              <div className="space-y-1 bg-amber-50 dark:bg-slate-900 p-2.5 rounded-lg border border-amber-200">
                <Label className="font-extrabold text-amber-900 dark:text-amber-300">Fine Metal Weight (Grams) *</Label>
                <Input
                  type="number"
                  step="0.001"
                  required
                  value={voucherForm.metalWeight || ""}
                  onChange={(e) => setVoucherForm({ ...voucherForm, metalWeight: Number(e.target.value) })}
                  placeholder="0.000"
                  className="h-9 text-sm font-extrabold bg-white dark:bg-slate-950"
                />
              </div>
            ) : (
              <div className="space-y-1 bg-emerald-50 dark:bg-slate-900 p-2.5 rounded-lg border border-emerald-200">
                <Label className="font-extrabold text-emerald-900 dark:text-emerald-300">Expense Cash Amount (₹) *</Label>
                <Input
                  type="number"
                  required
                  value={voucherForm.amount || ""}
                  onChange={(e) => setVoucherForm({ ...voucherForm, amount: Number(e.target.value) })}
                  placeholder="Enter expense amount"
                  className="h-9 text-sm font-extrabold bg-white dark:bg-slate-950"
                />
              </div>
            )}

            <div className="space-y-1">
              <Label className="font-bold">Reference Bill / Voucher No</Label>
              <Input
                value={voucherForm.refNo}
                onChange={(e) => setVoucherForm({ ...voucherForm, refNo: e.target.value })}
                placeholder="e.g. Bill #402 or Receipt No"
                className="h-8 text-xs"
              />
            </div>

            <div className="space-y-1">
              <Label className="font-bold">Narration / Remarks</Label>
              <Input
                value={voucherForm.narration}
                onChange={(e) => setVoucherForm({ ...voucherForm, narration: e.target.value })}
                placeholder="e.g. Paid refining charges for 100g raw gold"
                className="h-8 text-xs"
              />
            </div>

            <DialogFooter className="border-t border-border pt-3">
              <Button type="button" variant="outline" onClick={() => setIsVoucherModalOpen(false)}>Cancel</Button>
              <Button type="submit" className="font-extrabold bg-amber-600 hover:bg-amber-700 text-white">
                <CheckCircle2 className="size-4 mr-1" /> Save Expense Voucher
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ========================================================================= */}
      {/* MODAL: ADD EXPENSE HEAD ACCOUNT                                           */}
      {/* ========================================================================= */}
      <Dialog open={isHeadModalOpen} onOpenChange={setIsHeadModalOpen}>
        <DialogContent className="sm:max-w-md border-amber-400 rounded-2xl p-5 text-xs">
          <DialogHeader className="border-b border-border pb-2">
            <DialogTitle className="font-bold text-base text-amber-950 dark:text-amber-300">
              Add Expense Head Master Account
            </DialogTitle>
            <DialogDescription>Create a new cost center head in ledger accounts.</DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveHeadAccount} className="space-y-3 pt-2">
            <div className="space-y-1">
              <Label className="font-bold">Expense Head Name *</Label>
              <Input
                required
                value={headForm.name}
                onChange={(e) => setHeadForm({ ...headForm, name: e.target.value })}
                placeholder="e.g. Security & CCTV Expenses"
                className="h-8 text-xs font-semibold"
              />
            </div>

            <div className="space-y-1">
              <Label className="font-bold">Expense Group *</Label>
              <Select value={headForm.group} onValueChange={(val) => setHeadForm({ ...headForm, group: val })}>
                <SelectTrigger className="h-8 text-xs font-semibold">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="EXPENSES (DIRECT)">EXPENSES (DIRECT) — Manufacturing / Refining / Labour</SelectItem>
                  <SelectItem value="EXPENSES (INDIRECT)">EXPENSES (INDIRECT) — Overhead / Rent / Salaries</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <DialogFooter className="border-t border-border pt-3">
              <Button type="button" variant="outline" onClick={() => setIsHeadModalOpen(false)}>Cancel</Button>
              <Button type="submit" className="font-bold bg-amber-600 hover:bg-amber-700 text-white">Save Expense Head</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default ExpensesPage;
