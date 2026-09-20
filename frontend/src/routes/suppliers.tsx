import { useState, useEffect, useMemo } from "react";
import { useLocation } from "react-router-dom";
import { toast } from "sonner";
import {
  Truck,
  Plus,
  Search,
  Eye,
  Pencil,
  Trash2,
  Building2,
  Phone,
  FileText,
  DollarSign,
  Scale,
  CheckCircle2,
  Calendar,
  Layers,
  Printer,
  X,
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
  getSuppliersApi,
  createSupplierApi,
  updateSupplierApi,
  deleteSupplierApi,
  getPurchaseOrdersApi,
} from "@/lib/api";

const inr = (v: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(v || 0);

const grams = (v: number) => `${(v || 0).toFixed(3)} g`;

const ACCOUNT_GROUPS = [
  "SUPPLIER",
  "CUSTOMER",
  "ADVANCES & RECEIVABLES",
  "BANK",
  "BANK OCC A/C",
  "BRANCH/DIVISION",
  "CAPITAL",
  "CASH",
  "CURRENT ASSETS",
  "CURRENT LIABILITIES",
  "DEPOSITS (ASSETS)",
  "DEPOSITS (LIABILITIES)",
  "DUTIES & TAXES",
  "EXPENSES (DIRECT)",
  "EXPENSES (INDIRECT)",
  "FIXED ASSETS",
  "INCOMES (DIRECT)",
];

export function SuppliersPage() {
  const location = useLocation();
  const [loading, setLoading] = useState(true);
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [purchaseOrders, setPurchaseOrders] = useState<any[]>([]);

  // Search & Filter States
  const [searchQuery, setSearchQuery] = useState("");

  // Selected Supplier for Profile / Ledger View
  const [selectedSupplier, setSelectedSupplier] = useState<any>(null);
  const [isProfileOpen, setIsProfileOpen] = useState(false);

  // Pagination States (Strictly 15 lines per page)
  const PAGE_SIZE = 15;
  const [supplierPage, setSupplierPage] = useState(1);
  const [statementPage, setStatementPage] = useState(1);

  useEffect(() => {
    setSupplierPage(1);
  }, [searchQuery]);

  useEffect(() => {
    setStatementPage(1);
  }, [selectedSupplier]);

  // Dialog States
  const [isAccountModalOpen, setIsAccountModalOpen] = useState(false);
  const [isCashVoucherOpen, setIsCashVoucherOpen] = useState(false);
  const [isGoldVoucherOpen, setIsGoldVoucherOpen] = useState(false);

  // Accounts Info — Create Account Master Form State
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [firmName, setFirmName] = useState("");
  const [group, setGroup] = useState("SUPPLIER");
  const [acNo, setAcNo] = useState("");
  const [type, setType] = useState("Bullion Dealer");

  // Triple Balances & Date
  const [goldFineOpening, setGoldFineOpening] = useState("");
  const [goldFineType, setGoldFineType] = useState<"Dr" | "Cr">("Dr");
  const [silverFineOpening, setSilverFineOpening] = useState("");
  const [silverFineType, setSilverFineType] = useState<"Dr" | "Cr">("Dr");
  const [cashAmountOpening, setCashAmountOpening] = useState("");
  const [cashAmountType, setCashAmountType] = useState<"Dr" | "Cr">("Dr");
  const [balDate, setBalDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [profitPercent, setProfitPercent] = useState("");

  // Tabbed Sub-Details
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [gstin, setGstin] = useState("");
  const [pan, setPan] = useState("");
  const [bankDetails, setBankDetails] = useState("");
  const [remarks, setRemarks] = useState("");

  // Quick Settlement Forms
  const [cashVoucher, setCashVoucher] = useState({
    amount: 0,
    type: "PAYMENT",
    mode: "Cash",
    date: new Date().toISOString().split("T")[0],
    narration: "Cash settlement paid to supplier",
  });

  const [goldVoucher, setGoldVoucher] = useState({
    fineGoldWeight: 0,
    type: "ISSUE",
    touch: 99.9,
    date: new Date().toISOString().split("T")[0],
    narration: "Fine gold metal transferred to supplier",
  });

  // Fetch Data
  const fetchData = async () => {
    setLoading(true);
    try {
      const [supplierList, pos] = await Promise.all([getSuppliersApi(), getPurchaseOrdersApi()]);
      setSuppliers(supplierList || []);
      setPurchaseOrders(pos || []);
    } catch (err) {
      console.error("[Suppliers Fetch Error]", err);
      toast.error("Failed to load suppliers data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  useEffect(() => {
    const handleCustomOpen = (e: any) => {
      if (e.detail === "new_supplier" || e.detail === "new_account") {
        handleOpenAdd();
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Enter" || e.key === "Insert") {
        const activeModal = document.querySelector('[role="dialog"]');
        if (!activeModal) {
          if (e.target && (e.target as HTMLElement).tagName === "TEXTAREA") return;
          e.preventDefault();
          handleOpenAdd();
        }
      }
    };
    window.addEventListener("open-app-form", handleCustomOpen);
    window.addEventListener("keydown", handleKeyDown);

    if (location.search.includes("new=1") || location.search.includes("action=add")) {
      handleOpenAdd();
    }

    return () => {
      window.removeEventListener("open-app-form", handleCustomOpen);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [location.search, suppliers.length]);

  // Open Add Account Master Modal
  const handleOpenAdd = () => {
    setEditingId(null);
    const nextAcNo = String(1001 + suppliers.length);
    setName("");
    setFirmName("");
    setGroup("SUPPLIER");
    setAcNo(nextAcNo);
    setType("Bullion Dealer");
    setGoldFineOpening("0.000");
    setGoldFineType("Dr");
    setSilverFineOpening("0.000");
    setSilverFineType("Dr");
    setCashAmountOpening("0.00");
    setCashAmountType("Dr");
    setBalDate(new Date().toISOString().split("T")[0]);
    setProfitPercent("0.00");
    setAddress("");
    setCity("");
    setState("");
    setPhone("");
    setEmail("");
    setGstin("");
    setPan("");
    setBankDetails("");
    setRemarks("");
    setIsAccountModalOpen(true);
  };

  // Open Edit Supplier Master Modal
  const handleOpenEdit = (sup: any) => {
    setEditingId(sup._id);
    setName(sup.name || "");
    setFirmName(sup.firmName || sup.name || "");
    setGroup(sup.group || "SUPPLIER");
    setAcNo(sup.code || sup.acNo || "1002");
    setType(sup.type || "Bullion Dealer");
    setGoldFineOpening(String(sup.openingGold || sup.goldFineOpening || 0));
    setGoldFineType(sup.goldFineType || sup.openingGoldType || "Dr");
    setSilverFineOpening(String(sup.silverFineOpening || 0));
    setSilverFineType(sup.silverFineType || "Dr");
    setCashAmountOpening(String(sup.openingCash || sup.cashAmountOpening || sup.outstanding || 0));
    setCashAmountType(sup.cashAmountType || sup.openingCashType || "Dr");
    setBalDate(sup.balDate || new Date().toISOString().split("T")[0]);
    setProfitPercent(String(sup.profitPercent || 0));
    setAddress(sup.address || "");
    setCity(sup.city || "");
    setState(sup.state || "");
    setPhone(sup.phone || "");
    setEmail(sup.email || "");
    setGstin(sup.gstin || "");
    setPan(sup.pan || "");
    setBankDetails(sup.bankDetails || "");
    setRemarks(sup.remarks || "");
    setIsAccountModalOpen(true);
  };

  // Save Account Master
  const handleSaveAccountMaster = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error("Please enter Account Name");
      return;
    }

    try {
      const goldWt = Number(goldFineOpening) || 0;
      const cashAmt = Number(cashAmountOpening) || 0;
      const signedCash = cashAmountType === "Dr" ? cashAmt : -cashAmt;
      const signedGold = goldFineType === "Dr" ? goldWt : -goldWt;

      const payload = {
        name: name.trim(),
        firmName: firmName.trim() || name.trim(),
        code: acNo || `SUP-${String(suppliers.length + 1).padStart(3, "0")}`,
        acNo: acNo || "1002",
        group,
        type,
        openingCash: cashAmt,
        openingCashType: cashAmountType,
        outstanding: signedCash,
        openingGold: goldWt,
        openingGoldType: goldFineType,
        fineGoldBalance: signedGold,
        goldFineOpening: goldWt,
        goldFineType,
        silverFineOpening: Number(silverFineOpening) || 0,
        silverFineType,
        cashAmountOpening: cashAmt,
        cashAmountType,
        balDate,
        profitPercent: Number(profitPercent) || 0,
        address,
        city,
        state,
        phone,
        email,
        gstin: gstin.toUpperCase(),
        pan: pan.toUpperCase(),
        bankDetails,
        remarks,
      };

      if (editingId) {
        await updateSupplierApi(editingId, payload);
        toast.success(`Supplier Master "${name}" updated successfully!`);
      } else {
        await createSupplierApi(payload);
        toast.success(`Supplier Master "${name}" created successfully!`);
      }

      setIsAccountModalOpen(false);
      fetchData();
    } catch (err: any) {
      toast.error(err.message || "Failed to save Account Master");
    }
  };

  // Delete Supplier
  const handleDeleteSupplier = async (id: string, supName: string) => {
    if (!confirm(`Are you sure you want to delete supplier "${supName}"?`)) return;
    try {
      await deleteSupplierApi(id);
      toast.success(`Supplier "${supName}" deleted`);
      fetchData();
    } catch (err: any) {
      toast.error(err.message || "Failed to delete supplier");
    }
  };

  // Open Profile & Ledger
  const handleOpenProfile = (sup: any) => {
    setSelectedSupplier(sup);
    setIsProfileOpen(true);
  };

  // Save Cash Settlement
  const handleSaveCashVoucher = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cashVoucher.amount || cashVoucher.amount <= 0) {
      toast.error("Please enter valid cash amount");
      return;
    }
    const amt = Number(cashVoucher.amount);
    const isPay = cashVoucher.type === "PAYMENT";
    const delta = isPay ? -amt : amt;

    setSelectedSupplier((prev: any) => ({
      ...prev,
      outstanding: (prev.outstanding || 0) + delta,
    }));

    toast.success(`Cash ${isPay ? "Payment" : "Receipt"} of ${inr(amt)} logged for ${selectedSupplier.name}!`);
    setIsCashVoucherOpen(false);
  };

  // Save Gold Settlement
  const handleSaveGoldVoucher = (e: React.FormEvent) => {
    e.preventDefault();
    if (!goldVoucher.fineGoldWeight || goldVoucher.fineGoldWeight <= 0) {
      toast.error("Please enter valid fine gold weight");
      return;
    }
    const wt = Number(goldVoucher.fineGoldWeight);
    const isIssue = goldVoucher.type === "ISSUE";
    const delta = isIssue ? -wt : wt;

    setSelectedSupplier((prev: any) => ({
      ...prev,
      fineGoldBalance: (prev.fineGoldBalance || 0) + delta,
    }));

    toast.success(`Fine Gold ${isIssue ? "Issued" : "Received"} of ${grams(wt)} logged for ${selectedSupplier.name}!`);
    setIsGoldVoucherOpen(false);
  };

  // Filtered Suppliers List
  const filteredSuppliers = useMemo(() => {
    return suppliers.filter((s) => {
      const q = searchQuery.toLowerCase().trim();
      return (
        !q ||
        (s.name && s.name.toLowerCase().includes(q)) ||
        (s.firmName && s.firmName.toLowerCase().includes(q)) ||
        (s.code && s.code.toLowerCase().includes(q)) ||
        (s.phone && s.phone.toLowerCase().includes(q)) ||
        (s.city && s.city.toLowerCase().includes(q)) ||
        (s.gstin && s.gstin.toLowerCase().includes(q))
      );
    });
  }, [suppliers, searchQuery]);

  // 15-Item Pagination Calculation for Suppliers Directory (Strictly 15 per page)
  const totalSupplierPages = Math.ceil(filteredSuppliers.length / PAGE_SIZE) || 1;
  const safeSupplierPage = Math.min(supplierPage, totalSupplierPages);
  const startSupplierIndex = (safeSupplierPage - 1) * PAGE_SIZE;
  const pagedSuppliers = filteredSuppliers.slice(startSupplierIndex, startSupplierIndex + PAGE_SIZE);

  // Aggregate Summary Metrics
  const totalPayableCash = suppliers.reduce((sum, s) => sum + Math.abs(Number(s.outstanding || s.cashAmountOpening) || 0), 0);
  const totalPayableGold = suppliers.reduce((sum, s) => sum + Math.abs(Number(s.fineGoldBalance || s.goldFineOpening) || 0), 0);

  return (
    <div className="mx-auto max-w-[1600px] space-y-6">
      {/* Page Header */}
      <PageHeader
        title="Supplier Masters & Accounts"
        description="Manage supplier masters, metal balances, and account statements."
        actions={
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              onClick={handleOpenAdd}
              className="gap-1.5 font-extrabold bg-amber-600 hover:bg-amber-700 text-white shadow-sm text-xs"
            >
              <Plus className="size-4" /> + Add Supplier Master
            </Button>
          </div>
        }
      />

      {/* KPI Stats Cards */}
      <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Payable Cash Balance"
          value={inr(totalPayableCash)}
          sub="net outstanding payable to suppliers"
          tone="gold"
          icon={DollarSign}
        />
        <StatCard
          label="Total Payable Fine Gold"
          value={grams(totalPayableGold)}
          sub="fine gold metal payable (24K)"
          tone="gold"
          icon={Scale}
        />
        <StatCard
          label="Active Suppliers Count"
          value={String(suppliers.length)}
          sub="registered dealers & refiners"
          tone="silver"
          icon={Truck}
        />
        <StatCard
          label="Total Purchase Vouchers"
          value={String(purchaseOrders.length)}
          sub="inward procurement records"
          tone="gold"
          icon={FileText}
        />
      </div>

      {/* Main Panel: Supplier Accounts Directory Table */}
      <Panel title="Supplier Accounts Directory" subtitle="Manage bullion traders, refiners, and jewellery vendors.">
        {/* Search & Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative w-full sm:w-96">
              <Search className="size-4 absolute left-3 top-2.5 text-muted-foreground" />
              <Input
                placeholder="Search supplier, firm, phone, city..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 h-9 text-xs bg-background border-border/80 focus-visible:ring-amber-500"
              />
            </div>
          </div>

          <div className="text-xs text-muted-foreground font-medium">
            Showing <strong className="text-foreground">{filteredSuppliers.length}</strong> of {suppliers.length} suppliers
          </div>
        </div>

        {/* Supplier Master Table */}
        <div className="rounded-xl border border-border/80 shadow-2xs">
          <Table className="w-full text-xs">
            <TableHeader className="bg-amber-500/10 dark:bg-amber-950/30">
              <TableRow className="border-b border-border/80">
                <TableHead className="w-12 text-center font-bold">S.No</TableHead>
                <TableHead className="font-bold">Supplier / Account Name</TableHead>
                <TableHead className="font-bold">Location / City</TableHead>
                <TableHead className="font-bold">Contact Phone</TableHead>
                <TableHead className="text-right font-bold">Opening Cash (₹)</TableHead>
                <TableHead className="text-right font-bold">Opening Gold (g)</TableHead>
                <TableHead className="text-right font-extrabold text-foreground">Current Cash Bal (₹)</TableHead>
                <TableHead className="text-right font-extrabold text-amber-800 dark:text-amber-300">Gold Fine Bal (g)</TableHead>
                <TableHead className="text-right font-bold">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredSuppliers.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={9} className="text-center py-10 text-muted-foreground">
                    No supplier accounts found. Click <strong>"+ Add Supplier Master"</strong> to register one.
                  </TableCell>
                </TableRow>
              ) : (
                pagedSuppliers.map((sup, idx) => {
                  const cashBal = Number(sup.outstanding || sup.cashAmountOpening) || 0;
                  const goldBal = Number(sup.fineGoldBalance || sup.goldFineOpening) || 0;

                  return (
                    <TableRow key={sup._id || sup.code} className="hover:bg-muted/40 transition-colors border-b border-border/40">
                      <TableCell className="text-center font-bold text-xs text-muted-foreground">{startSupplierIndex + idx + 1}</TableCell>
                      <TableCell>
                        <div className="flex flex-col">
                          <span className="font-extrabold text-foreground text-xs">{sup.name}</span>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <span className="text-[11px] text-muted-foreground">{sup.firmName || sup.name}</span>
                            <Badge variant="outline" className="text-[9px] px-1 py-0 bg-amber-50 text-amber-900 border-amber-300 font-bold">
                              {sup.code || sup.acNo || "SUP"}
                            </Badge>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col gap-0.5">
                          <span className="font-extrabold text-xs text-slate-800 dark:text-slate-200">{sup.city || "—"}</span>
                          <span className="text-[11px] text-muted-foreground">{sup.state || ""}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col text-xs">
                          <span className="font-semibold text-foreground">{sup.phone || "—"}</span>
                          <span className="text-[11px] text-muted-foreground font-mono">{sup.email || "—"}</span>
                        </div>
                      </TableCell>
                      <TableCell className="num text-right font-medium text-xs">
                        {inr(sup.openingCash || sup.cashAmountOpening || 0)} {sup.cashAmountType || "Dr"}
                      </TableCell>
                      <TableCell className="num text-right font-medium text-xs">
                        {grams(sup.openingGold || sup.goldFineOpening || 0)} {sup.goldFineType || "Dr"}
                      </TableCell>
                      <TableCell className="num text-right font-extrabold text-xs text-foreground">
                        <span className={cashBal < 0 ? "text-amber-800 dark:text-amber-400 font-extrabold" : cashBal > 0 ? "text-emerald-700 dark:text-emerald-400 font-extrabold" : "text-muted-foreground font-semibold"}>
                          {inr(Math.abs(cashBal))} {cashBal < 0 ? "Cr" : cashBal > 0 ? "Dr" : ""}
                        </span>
                      </TableCell>
                      <TableCell className="num text-right font-extrabold text-xs text-amber-900 dark:text-amber-300">
                        <span className={goldBal < 0 ? "text-amber-900 dark:text-amber-300 font-extrabold" : goldBal > 0 ? "text-emerald-700 dark:text-emerald-400 font-extrabold" : "text-muted-foreground font-semibold"}>
                          {grams(Math.abs(goldBal))} {goldBal < 0 ? "Cr" : goldBal > 0 ? "Dr" : ""}
                        </span>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-7 text-xs font-bold text-amber-800 hover:bg-amber-50 dark:hover:bg-slate-800"
                            onClick={() => handleOpenProfile(sup)}
                          >
                            <Eye className="size-3.5 mr-1" /> Profile & Khata
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-7 text-xs font-bold text-blue-700 hover:bg-blue-50 dark:hover:bg-slate-800"
                            onClick={() => handleOpenEdit(sup)}
                          >
                            <Pencil className="size-3.5 mr-1" /> Edit
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="size-7 text-muted-foreground hover:text-destructive"
                            onClick={() => handleDeleteSupplier(sup._id, sup.name)}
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

          {/* Suppliers Directory 15-Item Pagination Controls */}
          {filteredSuppliers.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t border-border/80 bg-muted/20">
              <div className="text-xs text-muted-foreground font-semibold">
                Showing <span className="font-bold text-foreground">{startSupplierIndex + 1}</span> to{" "}
                <span className="font-bold text-foreground">{Math.min(startSupplierIndex + PAGE_SIZE, filteredSuppliers.length)}</span> of{" "}
                <span className="font-bold text-foreground">{filteredSuppliers.length}</span> suppliers (15 per page)
              </div>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  className="h-8 px-3 text-xs font-bold gap-1"
                  onClick={() => setSupplierPage((p) => Math.max(1, p - 1))}
                  disabled={safeSupplierPage <= 1}
                >
                  <ChevronLeft className="size-4" /> Previous
                </Button>
                <div className="text-xs font-bold px-2.5 py-1 rounded bg-muted text-foreground border border-border">
                  Page {safeSupplierPage} of {totalSupplierPages}
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-8 px-3 text-xs font-bold gap-1"
                  onClick={() => setSupplierPage((p) => Math.min(totalSupplierPages, p + 1))}
                  disabled={safeSupplierPage >= totalSupplierPages}
                >
                  Next <ChevronRight className="size-4" />
                </Button>
              </div>
            </div>
          )}
        </div>
      </Panel>

      {/* ========================================================================= */}
      {/* MODAL: ACCOUNTS INFO — CREATE / EDIT ACCOUNT MASTER (MATCHES SCREENSHOT)   */}
      {/* ========================================================================= */}
      <Dialog open={isAccountModalOpen} onOpenChange={setIsAccountModalOpen}>
        <DialogContent className="sm:max-w-3xl border-amber-400 rounded-2xl p-6 text-xs max-h-[92vh] overflow-y-auto">
          <DialogHeader className="border-b border-border pb-3">
            <DialogTitle className="font-extrabold text-lg text-amber-950 dark:text-amber-300 flex items-center gap-2">
              <Building2 className="size-5 text-amber-600" />
              {editingId ? "Accounts Info — Edit Account Master" : "Accounts Info — Create Account Master"}
            </DialogTitle>
            <DialogDescription className="text-xs">
              Customer & Supplier Account Master with Triple Balances (Gold Fine, Silver Fine, Cash Amount).
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveAccountMaster} className="space-y-4 pt-2">
            {/* Row 1: Account Name & A/c No */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 bg-muted/40 p-3 rounded-xl border border-border/80">
              <div className="sm:col-span-8 grid gap-1">
                <Label className="font-extrabold text-foreground">
                  Account Name <span className="text-amber-500 font-bold">*</span>
                </Label>
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter Supplier / Account Name"
                  className="bg-background font-bold text-xs h-9"
                  required
                />
              </div>

              <div className="sm:col-span-4 grid gap-1">
                <Label className="font-extrabold text-foreground">A/c No</Label>
                <Input
                  value={acNo}
                  onChange={(e) => setAcNo(e.target.value)}
                  placeholder="1002"
                  className="bg-background font-bold text-xs h-9"
                />
              </div>
            </div>

            {/* TRIPLE OPENING BALANCE BOX (Matching Screenshot) */}
            <div className="p-3.5 rounded-xl border-2 border-amber-300 bg-amber-50/70 dark:bg-amber-950/40 space-y-3">
              <span className="font-extrabold text-amber-900 dark:text-amber-200 text-xs uppercase tracking-wider flex items-center gap-1.5">
                <Scale className="size-4 text-amber-600" /> Opening Balance & Fine Gold Settings
              </span>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {/* Gold Fine Balance */}
                <div className="bg-background p-2.5 rounded-lg border border-amber-200 space-y-1">
                  <Label className="font-bold text-amber-900 dark:text-amber-200">Gold Fine (Grams)</Label>
                  <div className="flex gap-2 items-center">
                    <Input
                      type="number"
                      step="0.001"
                      value={goldFineOpening}
                      onChange={(e) => setGoldFineOpening(e.target.value)}
                      className="h-8 text-xs font-extrabold bg-background text-amber-800"
                      placeholder="0.000"
                    />
                    <div className="flex items-center gap-1">
                      <label className="flex items-center gap-0.5 cursor-pointer font-bold text-xs">
                        <input
                          type="radio"
                          name="gType"
                          checked={goldFineType === "Dr"}
                          onChange={() => setGoldFineType("Dr")}
                        />
                        Dr
                      </label>
                      <label className="flex items-center gap-0.5 cursor-pointer font-bold text-xs">
                        <input
                          type="radio"
                          name="gType"
                          checked={goldFineType === "Cr"}
                          onChange={() => setGoldFineType("Cr")}
                        />
                        Cr
                      </label>
                    </div>
                  </div>
                </div>

                {/* Silver Fine Balance */}
                <div className="bg-background p-2.5 rounded-lg border border-border space-y-1">
                  <Label className="font-bold text-foreground">Silver Fine (Grams)</Label>
                  <div className="flex gap-2 items-center">
                    <Input
                      type="number"
                      step="0.001"
                      value={silverFineOpening}
                      onChange={(e) => setSilverFineOpening(e.target.value)}
                      className="h-8 text-xs font-bold bg-background"
                      placeholder="0.000"
                    />
                    <div className="flex items-center gap-1">
                      <label className="flex items-center gap-0.5 cursor-pointer font-bold text-xs">
                        <input
                          type="radio"
                          name="sType"
                          checked={silverFineType === "Dr"}
                          onChange={() => setSilverFineType("Dr")}
                        />
                        Dr
                      </label>
                      <label className="flex items-center gap-0.5 cursor-pointer font-bold text-xs">
                        <input
                          type="radio"
                          name="sType"
                          checked={silverFineType === "Cr"}
                          onChange={() => setSilverFineType("Cr")}
                        />
                        Cr
                      </label>
                    </div>
                  </div>
                </div>

                {/* Cash Amount Balance */}
                <div className="bg-background p-2.5 rounded-lg border border-border space-y-1">
                  <Label className="font-bold text-foreground">Cash Amount (₹)</Label>
                  <div className="flex gap-2 items-center">
                    <Input
                      type="number"
                      value={cashAmountOpening}
                      onChange={(e) => setCashAmountOpening(e.target.value)}
                      className="h-8 text-xs font-bold bg-background"
                      placeholder="0.00"
                    />
                    <div className="flex items-center gap-1">
                      <label className="flex items-center gap-0.5 cursor-pointer font-bold text-xs">
                        <input
                          type="radio"
                          name="cType"
                          checked={cashAmountType === "Dr"}
                          onChange={() => setCashAmountType("Dr")}
                        />
                        Dr
                      </label>
                      <label className="flex items-center gap-0.5 cursor-pointer font-bold text-xs">
                        <input
                          type="radio"
                          name="cType"
                          checked={cashAmountType === "Cr"}
                          onChange={() => setCashAmountType("Cr")}
                        />
                        Cr
                      </label>
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs pt-1">
                <div>
                  <Label className="font-semibold text-foreground">Bal Date</Label>
                  <Input
                    type="date"
                    value={balDate}
                    onChange={(e) => setBalDate(e.target.value)}
                    className="h-7 text-xs bg-background cursor-pointer"
                  />
                </div>
                <div>
                  <Label className="font-semibold text-foreground">Profit %</Label>
                  <Input
                    type="number"
                    value={profitPercent}
                    onChange={(e) => setProfitPercent(e.target.value)}
                    className="h-7 text-xs bg-background"
                    placeholder="0.00"
                  />
                </div>
              </div>
            </div>

            {/* Sub-Details Tabs */}
            <Tabs defaultValue="detail" className="w-full">
              <TabsList className="bg-muted/50 p-1 border border-border/60">
                <TabsTrigger value="detail" className="text-xs font-semibold">A/c Detail</TabsTrigger>
                <TabsTrigger value="tax" className="text-xs font-semibold">Tax Details</TabsTrigger>
                <TabsTrigger value="personal" className="text-xs font-semibold">Personal Details</TabsTrigger>
              </TabsList>

              <TabsContent value="detail" className="mt-3 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="grid gap-1">
                    <Label className="font-semibold text-foreground">Address</Label>
                    <Input
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="Street address..."
                      className="bg-background"
                    />
                  </div>
                  <div className="grid gap-1">
                    <Label className="font-semibold text-foreground">City</Label>
                    <Input
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="City Name"
                      className="bg-background"
                    />
                  </div>
                  <div className="grid gap-1">
                    <Label className="font-semibold text-foreground">Phone / Mobile</Label>
                    <Input
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="Phone / Mobile..."
                      className="bg-background"
                    />
                  </div>
                  <div className="grid gap-1">
                    <Label className="font-semibold text-foreground">Email</Label>
                    <Input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="Email Address"
                      className="bg-background"
                    />
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="tax" className="mt-3 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="grid gap-1">
                    <Label className="font-semibold text-foreground">GSTIN</Label>
                    <Input
                      value={gstin}
                      onChange={(e) => setGstin(e.target.value)}
                      placeholder="GSTIN Number"
                      className="bg-background font-mono text-xs uppercase"
                    />
                  </div>
                  <div className="grid gap-1">
                    <Label className="font-semibold text-foreground">PAN</Label>
                    <Input
                      value={pan}
                      onChange={(e) => setPan(e.target.value)}
                      placeholder="ABCDE1234F"
                      className="bg-background font-mono text-xs uppercase"
                    />
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="personal" className="mt-3 space-y-3">
                <div className="grid gap-2">
                  <div className="grid gap-1">
                    <Label className="font-semibold text-foreground">Bank Account Details</Label>
                    <Input
                      value={bankDetails}
                      onChange={(e) => setBankDetails(e.target.value)}
                      placeholder="Bank Name, A/c No, IFSC Code..."
                      className="bg-background"
                    />
                  </div>
                  <div className="grid gap-1">
                    <Label className="font-semibold text-foreground">Remarks / Notes</Label>
                    <Input
                      value={remarks}
                      onChange={(e) => setRemarks(e.target.value)}
                      placeholder="Special instructions or supplier remarks..."
                      className="bg-background"
                    />
                  </div>
                </div>
              </TabsContent>
            </Tabs>

            <DialogFooter className="border-t border-border pt-3 flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setIsAccountModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" className="font-extrabold bg-amber-600 hover:bg-amber-700 text-white">
                <CheckCircle2 className="size-4 mr-1" /> {editingId ? "Update Account Master" : "Save Account Master"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ========================================================================= */}
      {/* MODAL: SUPPLIER PROFILE & KHATA LEDGER VIEW                               */}
      {/* ========================================================================= */}
      <Dialog open={isProfileOpen} onOpenChange={setIsProfileOpen}>
        {selectedSupplier && (
          <DialogContent className="sm:max-w-4xl border-amber-400 rounded-2xl p-6 text-xs max-h-[92vh] overflow-y-auto">
            <DialogHeader className="border-b border-border pb-3 flex flex-row items-center justify-between">
              <div>
                <DialogTitle className="font-extrabold text-lg text-amber-950 dark:text-amber-300 flex items-center gap-2">
                  <Truck className="size-5 text-amber-600" /> {selectedSupplier.name}
                </DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground">
                  Firm: <strong className="text-foreground">{selectedSupplier.firmName || selectedSupplier.name}</strong> | Code: {selectedSupplier.code || selectedSupplier.acNo}
                </DialogDescription>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  onClick={() => setIsCashVoucherOpen(true)}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs gap-1"
                >
                  <DollarSign className="size-3.5" /> Pay Cash (₹)
                </Button>
                <Button
                  size="sm"
                  onClick={() => setIsGoldVoucherOpen(true)}
                  className="bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs gap-1"
                >
                  <Scale className="size-3.5" /> Issue Gold (g)
                </Button>
              </div>
            </DialogHeader>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 my-3">
              <div className="bg-amber-500/10 border border-amber-300/60 p-3 rounded-xl">
                <span className="text-[11px] text-muted-foreground font-semibold block">Outstanding Cash Balance</span>
                <span className="text-base font-black text-amber-950 dark:text-amber-200">
                  {inr(Math.abs(selectedSupplier.outstanding || selectedSupplier.cashAmountOpening || 0))} {(selectedSupplier.outstanding || 0) >= 0 ? "Dr (Payable)" : "Cr (Advance)"}
                </span>
              </div>

              <div className="bg-amber-500/10 border border-amber-300/60 p-3 rounded-xl">
                <span className="text-[11px] text-muted-foreground font-semibold block">Fine Gold Balance (24K)</span>
                <span className="text-base font-black text-amber-900 dark:text-amber-300">
                  {grams(Math.abs(selectedSupplier.fineGoldBalance || selectedSupplier.goldFineOpening || 0))} {(selectedSupplier.fineGoldBalance || 0) >= 0 ? "Dr (Payable)" : "Cr (Advance)"}
                </span>
              </div>

              <div className="bg-muted/40 border border-border p-3 rounded-xl">
                <span className="text-[11px] text-muted-foreground font-semibold block">Contact Info</span>
                <span className="text-xs font-bold text-foreground block">{selectedSupplier.phone || "No phone registered"}</span>
                <span className="text-[11px] text-muted-foreground">{selectedSupplier.city || "—"}{selectedSupplier.state ? `, ${selectedSupplier.state}` : ""}</span>
              </div>
            </div>

            <Tabs defaultValue="ledger" className="w-full mt-2">
              <TabsList className="bg-muted/60 p-1 border border-border/60">
                <TabsTrigger value="ledger" className="text-xs font-semibold">Khata Ledger Statement</TabsTrigger>
                <TabsTrigger value="purchases" className="text-xs font-semibold">
                  Purchase Invoices ({purchaseOrders.filter((p) => p.supplier === selectedSupplier.name).length})
                </TabsTrigger>
                <TabsTrigger value="master" className="text-xs font-semibold">Supplier Master Specs</TabsTrigger>
              </TabsList>

              <TabsContent value="ledger" className="mt-3 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-foreground text-xs">Combined Cash & Metal Account Statement</span>
                  <Button size="sm" variant="outline" onClick={() => window.print()} className="h-7 text-xs font-bold gap-1">
                    <Printer className="size-3.5" /> Print Statement
                  </Button>
                </div>

                <div className="overflow-x-auto rounded-xl border border-border">
                  <Table className="w-full text-xs">
                    <TableHeader className="bg-muted/40">
                      <TableRow>
                        <TableHead className="w-24 font-bold">Date</TableHead>
                        <TableHead className="font-bold">Type & Ref</TableHead>
                        <TableHead className="text-right font-bold">Cash Dr (₹)</TableHead>
                        <TableHead className="text-right font-bold">Cash Cr (₹)</TableHead>
                        <TableHead className="text-right font-bold">Gold Dr (g)</TableHead>
                        <TableHead className="text-right font-bold">Gold Cr (g)</TableHead>
                        <TableHead className="font-bold">Narration</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      <TableRow className="bg-amber-50/50 dark:bg-amber-950/20 font-bold">
                        <TableCell>Opening</TableCell>
                        <TableCell>Opening Balance</TableCell>
                        <TableCell className="text-right">{inr(selectedSupplier.cashAmountOpening || selectedSupplier.openingCash || 0)}</TableCell>
                        <TableCell className="text-right">—</TableCell>
                        <TableCell className="text-right">{grams(selectedSupplier.goldFineOpening || selectedSupplier.openingGold || 0)}</TableCell>
                        <TableCell className="text-right">—</TableCell>
                        <TableCell className="text-muted-foreground">Opening Ledger Balance</TableCell>
                      </TableRow>

                      {(() => {
                        const supplierOrders = selectedSupplier
                          ? purchaseOrders.filter((p) => {
                              const sName = (selectedSupplier.name || "").toLowerCase().trim();
                              const fName = (selectedSupplier.firmName || "").toLowerCase().trim();
                              const pSup = (p.supplier || "").toLowerCase().trim();
                              return pSup === sName || pSup === fName || pSup.includes(sName) || sName.includes(pSup);
                            })
                          : [];
                        const totalStatementPages = Math.ceil(supplierOrders.length / PAGE_SIZE) || 1;
                        const safeStatementPage = Math.min(statementPage, totalStatementPages);
                        const pagedStatementOrders = supplierOrders.slice((safeStatementPage - 1) * PAGE_SIZE, safeStatementPage * PAGE_SIZE);

                        return pagedStatementOrders.map((po, pIdx) => (
                          <TableRow key={pIdx}>
                            <TableCell className="font-medium">{po.date}</TableCell>
                            <TableCell>
                              <div className="flex flex-col">
                                <span className="font-bold">{po.no}</span>
                                <span className="text-[10px] text-muted-foreground">{po.series || "PURCHASE"}</span>
                              </div>
                            </TableCell>
                            <TableCell className="num text-right font-bold text-amber-900">{inr(po.amount)}</TableCell>
                            <TableCell className="num text-right text-muted-foreground">—</TableCell>
                            <TableCell className="num text-right font-bold text-amber-900">{grams(po.fineGoldWeight || 0)}</TableCell>
                            <TableCell className="num text-right text-muted-foreground">—</TableCell>
                            <TableCell className="text-muted-foreground text-[11px]">Inward Purchase Invoice #{po.billNo || po.no}</TableCell>
                          </TableRow>
                        ));
                      })()}
                    </TableBody>
                  </Table>

                  {/* Supplier Khata 15-Item Pagination Controls */}
                  {(() => {
                    const supplierOrders = selectedSupplier
                      ? purchaseOrders.filter((p) => {
                          const sName = (selectedSupplier.name || "").toLowerCase().trim();
                          const fName = (selectedSupplier.firmName || "").toLowerCase().trim();
                          const pSup = (p.supplier || "").toLowerCase().trim();
                          return pSup === sName || pSup === fName || pSup.includes(sName) || sName.includes(pSup);
                        })
                      : [];
                    const totalStatementPages = Math.ceil(supplierOrders.length / PAGE_SIZE) || 1;
                    const safeStatementPage = Math.min(statementPage, totalStatementPages);

                    if (supplierOrders.length <= PAGE_SIZE) return null;

                    return (
                      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t border-border bg-muted/20">
                        <div className="text-xs text-muted-foreground font-semibold">
                          Showing <span className="font-bold text-foreground">{(safeStatementPage - 1) * PAGE_SIZE + 1}</span> to{" "}
                          <span className="font-bold text-foreground">{Math.min(safeStatementPage * PAGE_SIZE, supplierOrders.length)}</span> of{" "}
                          <span className="font-bold text-foreground">{supplierOrders.length}</span> invoices (15 per page)
                        </div>
                        <div className="flex items-center gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-8 px-3 text-xs font-bold gap-1"
                            onClick={() => setStatementPage((p) => Math.max(1, p - 1))}
                            disabled={safeStatementPage <= 1}
                          >
                            <ChevronLeft className="size-4" /> Previous
                          </Button>
                          <div className="text-xs font-bold px-2.5 py-1 rounded bg-muted text-foreground border border-border">
                            Page {safeStatementPage} of {totalStatementPages}
                          </div>
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-8 px-3 text-xs font-bold gap-1"
                            onClick={() => setStatementPage((p) => Math.min(totalStatementPages, p + 1))}
                            disabled={safeStatementPage >= totalStatementPages}
                          >
                            Next <ChevronRight className="size-4" />
                          </Button>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              </TabsContent>

              <TabsContent value="purchases" className="mt-3 space-y-3">
                {purchaseOrders.filter((p) => {
                  if (!p.supplier) return false;
                  const sName = (selectedSupplier.name || "").toLowerCase().trim();
                  const fName = (selectedSupplier.firmName || "").toLowerCase().trim();
                  const pSup = p.supplier.toLowerCase().trim();
                  return pSup === sName || pSup === fName || pSup.includes(sName) || sName.includes(pSup);
                }).length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground border border-dashed rounded-xl">
                    No purchase vouchers recorded for {selectedSupplier.name} yet.
                  </div>
                ) : (
                  purchaseOrders
                    .filter((p) => {
                      if (!p.supplier) return false;
                      const sName = (selectedSupplier.name || "").toLowerCase().trim();
                      const fName = (selectedSupplier.firmName || "").toLowerCase().trim();
                      const pSup = p.supplier.toLowerCase().trim();
                      return pSup === sName || pSup === fName || pSup.includes(sName) || sName.includes(pSup);
                    })
                    .map((po, pIdx) => (
                      <div key={pIdx} className="rounded-xl border border-amber-300/80 bg-gradient-to-br from-card via-card to-amber-50/20 dark:to-slate-900 p-3 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/80 pb-2">
                          <div className="flex items-center gap-2">
                            <span className="font-extrabold text-sm text-foreground">{po.no}</span>
                            <Badge variant="outline" className="text-[10px] bg-amber-50 text-amber-900 font-bold">
                              {po.series || "PURCHASE"}
                            </Badge>
                            <span className="text-xs text-muted-foreground">• Date: <strong>{po.date}</strong></span>
                            <span className="text-xs text-muted-foreground">• Bill No: <strong>{po.billNo || "N/A"}</strong></span>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="text-xs font-bold text-amber-900 dark:text-amber-300">
                              Fine Gold: <strong>{grams(po.fineGoldWeight || po.weight || 0)}</strong>
                            </span>
                            <span className="text-sm font-black text-amber-950 dark:text-amber-100 num">
                              Total: {inr(po.amount)}
                            </span>
                          </div>
                        </div>

                        {/* Purchased Items Grid */}
                        <div className="overflow-x-auto rounded-lg border border-border/70 bg-background">
                          <Table className="w-full text-xs">
                            <TableHeader className="bg-muted/40 text-[11px]">
                              <TableRow>
                                <TableHead className="font-bold">Item Name</TableHead>
                                <TableHead className="font-bold">Stamp</TableHead>
                                <TableHead className="text-center font-bold">Pcs</TableHead>
                                <TableHead className="text-right font-bold">Gross Wt (g)</TableHead>
                                <TableHead className="text-right font-bold">Less (g)</TableHead>
                                <TableHead className="text-right font-bold">Net Wt (g)</TableHead>
                                <TableHead className="text-center font-bold">Tunch %</TableHead>
                                <TableHead className="text-right font-bold text-amber-900 dark:text-amber-300">Fine Wt (g)</TableHead>
                                <TableHead className="text-right font-bold">Rate (₹)</TableHead>
                                <TableHead className="text-right font-extrabold text-foreground">Total (₹)</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {Array.isArray(po.items) && po.items.length > 0 ? (
                                po.items.map((item: any, iIdx: number) => (
                                  <TableRow key={iIdx} className="hover:bg-muted/20 text-[11px]">
                                    <TableCell className="font-bold text-foreground">{item.itemName || "Inward Item"}</TableCell>
                                    <TableCell className="text-amber-800 dark:text-amber-300 font-bold">{item.stamp || "22K"}</TableCell>
                                    <TableCell className="text-center font-bold">{item.qty || 1}</TableCell>
                                    <TableCell className="num text-right">{grams(item.grossWeight || 0)}</TableCell>
                                    <TableCell className="num text-right text-muted-foreground">{grams(item.lessWeight || 0)}</TableCell>
                                    <TableCell className="num text-right font-bold">{grams(item.netWeight || 0)}</TableCell>
                                    <TableCell className="text-center font-bold text-amber-900">{item.tunch || ((item.itemName || "").toLowerCase().includes("fine") ? 99.9 : 91.6)}%</TableCell>
                                    <TableCell className="num text-right font-extrabold text-amber-900 dark:text-amber-300">
                                      {grams(item.goldFineWeight || item.goldFine || 0)}
                                    </TableCell>
                                    <TableCell className="num text-right">{inr(item.rate || 0)}</TableCell>
                                    <TableCell className="num text-right font-extrabold text-foreground">{inr(item.total || 0)}</TableCell>
                                  </TableRow>
                                ))
                              ) : (
                                <TableRow>
                                  <TableCell colSpan={10} className="text-center py-2 text-muted-foreground italic">
                                    {po.itemName || "Jewellery Purchase"} — {grams(po.fineGoldWeight || po.weight || 0)} Fine Gold
                                  </TableCell>
                                </TableRow>
                              )}
                            </TableBody>
                          </Table>
                        </div>
                      </div>
                    ))
                )}
              </TabsContent>

              <TabsContent value="master" className="mt-3">
                <div className="grid grid-cols-2 gap-3 bg-muted/30 p-4 rounded-xl border border-border">
                  <div>
                    <p className="text-muted-foreground">Supplier Code:</p>
                    <p className="font-bold text-foreground">{selectedSupplier.code || selectedSupplier.acNo}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Group / Category:</p>
                    <p className="font-bold text-foreground">{selectedSupplier.group} ({selectedSupplier.type})</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">City & State:</p>
                    <p className="font-bold text-foreground">{selectedSupplier.city || "—"}{selectedSupplier.state ? `, ${selectedSupplier.state}` : ""}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">GSTIN:</p>
                    <p className="font-bold text-foreground font-mono">{selectedSupplier.gstin || "URD"}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">PAN:</p>
                    <p className="font-bold text-foreground font-mono">{selectedSupplier.pan || "—"}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Bank Account Details:</p>
                    <p className="font-bold text-foreground">{selectedSupplier.bankDetails || "Not registered"}</p>
                  </div>
                </div>
              </TabsContent>
            </Tabs>

            <DialogFooter className="border-t border-border pt-3">
              <Button size="sm" onClick={() => setIsProfileOpen(false)}>Close Profile</Button>
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>

      {/* MODAL: PAY CASH VOUCHER */}
      <Dialog open={isCashVoucherOpen} onOpenChange={setIsCashVoucherOpen}>
        <DialogContent className="sm:max-w-md border-emerald-400 rounded-2xl p-5 text-xs">
          <DialogHeader className="border-b border-border pb-2">
            <DialogTitle className="font-bold text-base text-emerald-950 dark:text-emerald-300">
              Record Supplier Cash Settlement
            </DialogTitle>
            <DialogDescription>Supplier: <strong>{selectedSupplier?.name}</strong></DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveCashVoucher} className="space-y-3 pt-2">
            <div className="space-y-1">
              <Label className="font-bold">Cash Amount (₹) *</Label>
              <Input
                type="number"
                required
                value={cashVoucher.amount || ""}
                onChange={(e) => setCashVoucher({ ...cashVoucher, amount: Number(e.target.value) })}
                placeholder="Enter cash payment amount"
                className="h-9 text-sm font-extrabold"
              />
            </div>

            <div className="space-y-1">
              <Label className="font-bold">Voucher Type</Label>
              <Select value={cashVoucher.type} onValueChange={(val) => setCashVoucher({ ...cashVoucher, type: val })}>
                <SelectTrigger className="h-8 text-xs font-semibold">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="PAYMENT">Cash Paid (Reduces Balance)</SelectItem>
                  <SelectItem value="RECEIPT">Cash Received (Increases Balance)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <DialogFooter className="border-t border-border pt-3">
              <Button type="button" variant="outline" onClick={() => setIsCashVoucherOpen(false)}>Cancel</Button>
              <Button type="submit" className="font-bold bg-emerald-600 hover:bg-emerald-700 text-white">Save Cash Settlement</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* MODAL: ISSUE GOLD VOUCHER */}
      <Dialog open={isGoldVoucherOpen} onOpenChange={setIsGoldVoucherOpen}>
        <DialogContent className="sm:max-w-md border-amber-400 rounded-2xl p-5 text-xs">
          <DialogHeader className="border-b border-border pb-2">
            <DialogTitle className="font-bold text-base text-amber-950 dark:text-amber-300">
              Record Fine Gold Metal Settlement
            </DialogTitle>
            <DialogDescription>Supplier: <strong>{selectedSupplier?.name}</strong></DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveGoldVoucher} className="space-y-3 pt-2">
            <div className="space-y-1">
              <Label className="font-bold">Fine Gold Weight (g) *</Label>
              <Input
                type="number"
                step="0.001"
                required
                value={goldVoucher.fineGoldWeight || ""}
                onChange={(e) => setGoldVoucher({ ...goldVoucher, fineGoldWeight: Number(e.target.value) })}
                placeholder="0.000"
                className="h-9 text-sm font-extrabold"
              />
            </div>

            <div className="space-y-1">
              <Label className="font-bold">Voucher Type</Label>
              <Select value={goldVoucher.type} onValueChange={(val) => setGoldVoucher({ ...goldVoucher, type: val })}>
                <SelectTrigger className="h-8 text-xs font-semibold">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ISSUE">Gold Metal Issued / Paid (Reduces Balance)</SelectItem>
                  <SelectItem value="RECEIVE">Gold Metal Received (Increases Balance)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <DialogFooter className="border-t border-border pt-3">
              <Button type="button" variant="outline" onClick={() => setIsGoldVoucherOpen(false)}>Cancel</Button>
              <Button type="submit" className="font-bold bg-amber-600 hover:bg-amber-700 text-white">Save Metal Settlement</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default SuppliersPage;
