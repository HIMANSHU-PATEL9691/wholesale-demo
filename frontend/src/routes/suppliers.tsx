import { useState, useEffect, useMemo } from "react";
import { formatDateDDMMYYYY } from "@/lib/dateFormat";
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
  ArrowLeft,
  Sparkles,
  LayoutGrid,
  Filter,
  MapPin,
  Mail,
  Wallet,
  Coins,
  ArrowUpRight,
  ArrowDownLeft,
  UserCheck,
  ShieldCheck,
  Building,
} from "lucide-react";

import { PageHeader, Panel, StatCard } from "@/components/erp/ui";
import { cn } from "@/lib/utils";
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
  TableFooter,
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
  recordSupplierSettlementApi,
  getLedgerEntriesApi,
  deleteLedgerEntryApi,
  deletePurchaseOrderApi,
} from "@/lib/api";

const inr = (v: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(v || 0);

const grams = (v: number) => `${(v || 0).toFixed(3)} g`;

const getInitials = (name: string) => {
  if (!name) return "SP";
  const parts = name.trim().split(" ");
  if (parts.length >= 2 && parts[0] && parts[1]) {
    return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
};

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
  const [viewMode, setViewMode] = useState<"table" | "grid">("table");
  const [balanceFilter, setBalanceFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");

  // Selected Supplier for Profile / Ledger View
  const [selectedSupplier, setSelectedSupplier] = useState<any>(null);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [supplierLedgerEntries, setSupplierLedgerEntries] = useState<any[]>([]);
  const [loadingLedger, setLoadingLedger] = useState(false);

  const fetchSupplierLedger = async (supName: string) => {
    if (!supName) return;
    setLoadingLedger(true);
    try {
      const entries = await getLedgerEntriesApi({ party: supName });
      setSupplierLedgerEntries(entries || []);
    } catch (err) {
      console.error("Failed to load supplier ledger", err);
    } finally {
      setLoadingLedger(false);
    }
  };

  useEffect(() => {
    if (selectedSupplier?.name) {
      fetchSupplierLedger(selectedSupplier.name);
    } else {
      setSupplierLedgerEntries([]);
    }
  }, [selectedSupplier?._id, selectedSupplier?.name]);

  // Pagination States (Strictly 15 lines per page)
  const PAGE_SIZE = 15;
  const [supplierPage, setSupplierPage] = useState(1);
  const [statementPage, setStatementPage] = useState(1);

  // Memoized Combined Statement Data, Running Balances, and Total Dr / Cr Sums
  const statementData = useMemo(() => {
    if (!selectedSupplier) {
      return {
        mergedList: [],
        enrichedList: [],
        pagedEntries: [],
        totalCashDr: 0,
        totalCashCr: 0,
        totalGoldDr: 0,
        totalGoldCr: 0,
        closingCash: 0,
        closingGold: 0,
        opCash: 0,
        opCashType: "Dr" as "Dr" | "Cr",
        opGold: 0,
        opGoldType: "Dr" as "Dr" | "Cr",
        totalStatementPages: 1,
        safeStatementPage: 1,
      };
    }

    const opCash = Number(selectedSupplier.cashAmountOpening || selectedSupplier.openingCash) || 0;
    const opCashType: "Dr" | "Cr" = selectedSupplier.cashAmountType || selectedSupplier.openingCashType || "Dr";
    const initialCash = opCashType === "Dr" ? opCash : -opCash;

    const opGold = Number(selectedSupplier.goldFineOpening || selectedSupplier.openingGold) || 0;
    const opGoldType: "Dr" | "Cr" = selectedSupplier.goldFineType || selectedSupplier.openingGoldType || "Dr";
    const initialGold = opGoldType === "Dr" ? opGold : -opGold;

    const mergedList: any[] = [];
    const seenVouchers = new Set<string>();

    // 1. Add all from supplierLedgerEntries
    supplierLedgerEntries.forEach((entry) => {
      const vKey = entry.voucher || entry.vno || entry._id;
      if (vKey) seenVouchers.add(String(vKey));
      mergedList.push({
        date: entry.date,
        voucher: entry.voucher || entry.vno || "VOUCHER",
        voucherType: entry.voucherType || "Voucher",
        debit: Number(entry.debit) || 0,
        credit: Number(entry.credit) || 0,
        goldDebit: Number(entry.goldDebit) || 0,
        goldCredit: Number(entry.goldCredit) || 0,
        narration: entry.particulars || entry.notes || entry.narration || "",
        raw: entry,
      });
    });

    // 2. Add purchaseOrders for this supplier if not in seenVouchers
    const sName = (selectedSupplier.name || "").toLowerCase().trim();
    const fName = (selectedSupplier.firmName || "").toLowerCase().trim();
    purchaseOrders.forEach((po) => {
      const pSup = (po.supplier || "").toLowerCase().trim();
      const matches = pSup === sName || pSup === fName || pSup.includes(sName) || sName.includes(pSup);
      if (matches && !seenVouchers.has(po.no) && !seenVouchers.has(po.billNo)) {
        mergedList.push({
          date: po.date,
          voucher: po.no,
          voucherType: "Purchase",
          debit: 0,
          credit: Number(po.amount) || 0,
          goldDebit: 0,
          goldCredit: Number(po.fineGoldWeight || po.weight) || 0,
          narration: `Inward Purchase Invoice #${po.billNo || po.no} — ${po.itemName || ""}`,
          raw: po,
        });
      }
    });

    // Sort chronological
    mergedList.sort((a, b) => new Date(a.date || 0).getTime() - new Date(b.date || 0).getTime());

    let runningCash = initialCash;
    let runningGold = initialGold;

    const enrichedList = mergedList.map((row) => {
      runningCash += (row.debit - row.credit);
      runningGold += (row.goldDebit - row.goldCredit);
      return {
        ...row,
        runningCash: Math.round(runningCash * 100) / 100,
        runningGold: Math.round(runningGold * 1000) / 1000,
      };
    });

    const totalCashDr = (opCashType === "Dr" ? opCash : 0) + mergedList.reduce((s, r) => s + (Number(r.debit) || 0), 0);
    const totalCashCr = (opCashType === "Cr" ? opCash : 0) + mergedList.reduce((s, r) => s + (Number(r.credit) || 0), 0);
    const totalGoldDr = (opGoldType === "Dr" ? opGold : 0) + mergedList.reduce((s, r) => s + (Number(r.goldDebit) || 0), 0);
    const totalGoldCr = (opGoldType === "Cr" ? opGold : 0) + mergedList.reduce((s, r) => s + (Number(r.goldCredit) || 0), 0);

    const closingCash = Math.round((totalCashDr - totalCashCr) * 100) / 100;
    const closingGold = Math.round((totalGoldDr - totalGoldCr) * 1000) / 1000;

    const totalStatementPages = Math.ceil(enrichedList.length / PAGE_SIZE) || 1;
    const safeStatementPage = Math.min(statementPage, totalStatementPages);
    const pagedEntries = enrichedList.slice((safeStatementPage - 1) * PAGE_SIZE, safeStatementPage * PAGE_SIZE);

    return {
      mergedList,
      enrichedList,
      pagedEntries,
      totalCashDr,
      totalCashCr,
      totalGoldDr,
      totalGoldCr,
      closingCash,
      closingGold,
      opCash,
      opCashType,
      opGold,
      opGoldType,
      totalStatementPages,
      safeStatementPage,
    };
  }, [selectedSupplier, supplierLedgerEntries, purchaseOrders, statementPage]);

  useEffect(() => {
    setSupplierPage(1);
  }, [searchQuery, balanceFilter, typeFilter]);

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

  // Bhav Kaat State
  const [isBhavKaatOpen, setIsBhavKaatOpen] = useState(false);
  const [bhavKaatData, setBhavKaatData] = useState({
    metalType: "Gold" as "Gold" | "Silver",
    rateCutType: "GOLD_DENA_TO_CASH_DENA",
    fineWeight: "",
    ratePerGram: "7250",
    date: new Date().toISOString().split("T")[0],
    narration: "",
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
      if (selectedSupplier) {
        const updated = (supplierList || []).find((s: any) =>
          String(s._id) === String(selectedSupplier._id) || s.name === selectedSupplier.name
        );
        if (updated) setSelectedSupplier(updated);
      }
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
    if (sup?.name) {
      fetchSupplierLedger(sup.name);
    }
  };

  // Save Cash Settlement (Database POST)
  const handleSaveCashVoucher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSupplier) return;
    const amt = Number(cashVoucher.amount);
    if (!amt || amt <= 0) {
      toast.error("Please enter a valid cash amount");
      return;
    }
    const isPay = cashVoucher.type === "PAYMENT";

    try {
      const res = await recordSupplierSettlementApi({
        supplierId: selectedSupplier._id,
        supplierName: selectedSupplier.name,
        type: cashVoucher.type,
        amount: amt,
        paymentMode: cashVoucher.mode || "Cash",
        date: cashVoucher.date || new Date().toISOString().split("T")[0],
        narration:
          cashVoucher.narration ||
          (isPay
            ? `Cash payment of ₹${amt.toLocaleString("en-IN")} paid to ${selectedSupplier.name}`
            : `Cash receipt of ₹${amt.toLocaleString("en-IN")} received from ${selectedSupplier.name}`),
      });

      toast.success(res.message || `Cash ${isPay ? "Payment" : "Receipt"} of ${inr(amt)} saved in database!`);
      setIsCashVoucherOpen(false);
      setCashVoucher({
        amount: 0,
        type: "PAYMENT",
        mode: "Cash",
        date: new Date().toISOString().split("T")[0],
        narration: "Cash settlement paid to supplier",
      });

      if (res.supplier) {
        setSelectedSupplier(res.supplier);
      }
      await fetchData();
      if (selectedSupplier?.name) {
        await fetchSupplierLedger(selectedSupplier.name);
      }
    } catch (err: any) {
      toast.error(err.message || "Failed to save cash settlement in database");
    }
  };

  // Save Gold Settlement (Database POST)
  const handleSaveGoldVoucher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSupplier) return;
    const wt = Number(goldVoucher.fineGoldWeight);
    if (!wt || wt <= 0) {
      toast.error("Please enter a valid fine gold weight");
      return;
    }
    const isIssue = goldVoucher.type === "ISSUE";

    try {
      const res = await recordSupplierSettlementApi({
        supplierId: selectedSupplier._id,
        supplierName: selectedSupplier.name,
        type: isIssue ? "ISSUE" : "RECEIVE",
        fineGoldWeight: wt,
        date: goldVoucher.date || new Date().toISOString().split("T")[0],
        narration:
          goldVoucher.narration ||
          (isIssue
            ? `Fine gold of ${wt}g issued to ${selectedSupplier.name}`
            : `Fine gold of ${wt}g received from ${selectedSupplier.name}`),
      });

      toast.success(res.message || `Fine Gold ${isIssue ? "Issued" : "Received"} of ${grams(wt)} saved in database!`);
      setIsGoldVoucherOpen(false);
      setGoldVoucher({
        fineGoldWeight: 0,
        type: "ISSUE",
        touch: 99.9,
        date: new Date().toISOString().split("T")[0],
        narration: "Fine gold metal transferred to supplier",
      });

      if (res.supplier) {
        setSelectedSupplier(res.supplier);
      }
      await fetchData();
      if (selectedSupplier?.name) {
        await fetchSupplierLedger(selectedSupplier.name);
      }
    } catch (err: any) {
      toast.error(err.message || "Failed to save fine gold settlement in database");
    }
  };

  // Open Cash Modal with Payment preselected
  const handleOpenPayCashModal = () => {
    setCashVoucher({
      amount: 0,
      type: "PAYMENT",
      mode: "Cash",
      date: new Date().toISOString().split("T")[0],
      narration: "Cash settlement paid to supplier",
    });
    setIsCashVoucherOpen(true);
  };

  // Open Receive Gold Modal (Inward Fine Gold)
  const handleOpenReceiveGoldModal = () => {
    setGoldVoucher({
      fineGoldWeight: 0,
      type: "RECEIVE",
      touch: 99.9,
      date: new Date().toISOString().split("T")[0],
      narration: "Fine gold metal received from supplier",
    });
    setIsGoldVoucherOpen(true);
  };

  // Open Issue Gold Modal (Outward Fine Gold)
  const handleOpenIssueGoldModal = () => {
    setGoldVoucher({
      fineGoldWeight: 0,
      type: "ISSUE",
      touch: 99.9,
      date: new Date().toISOString().split("T")[0],
      narration: "Fine gold metal transferred to supplier",
    });
    setIsGoldVoucherOpen(true);
  };

  // Delete a transaction from the Khata statement
  const handleDeleteKhataTransaction = async (row: any) => {
    const vNo = row.voucher || "Voucher";
    if (!window.confirm(`Are you sure you want to delete transaction "${vNo}"? All linked ledger and balance entries will be recalculated.`)) {
      return;
    }

    try {
      const isPur = (row.voucherType || "").toLowerCase().includes("purchase") || String(vNo).startsWith("PUR-");

      if (isPur) {
        // For purchase orders: prefer the `no` field (PUR-001), fallback to _id string
        const poId = String(row.raw?.no || row.raw?._id || vNo);
        console.log("[Delete] Purchase Order id:", poId, "raw:", row.raw);
        if (!poId || poId === "undefined") {
          toast.error("Could not find purchase order ID to delete.");
          return;
        }
        await deletePurchaseOrderApi(poId);
        toast.success(`Purchase invoice "${vNo}" deleted and stock/ledger updated!`);
      } else {
        // For ledger entries: prefer _id (MongoDB ObjectId as string)
        const entryId = String(row.raw?._id || row.raw?.id || "");
        console.log("[Delete] Ledger entry id:", entryId, "raw:", row.raw);
        if (!entryId || entryId === "undefined") {
          toast.error("Could not find transaction ID to delete.");
          return;
        }
        await deleteLedgerEntryApi(entryId);
        toast.success(`Transaction "${vNo}" deleted successfully!`);
      }

      await fetchData();
      if (selectedSupplier?.name) {
        await fetchSupplierLedger(selectedSupplier.name);
      }
    } catch (err: any) {
      console.error("[Delete] Failed to delete transaction:", err);
      toast.error(err.message || `Failed to delete transaction "${vNo}"`);
    }
  };

  // Print Statement Helper
  const handlePrintSupplierStatement = (supplier: any) => {
    if (!supplier) return;
    const rowsHtml = (statementData.enrichedList || [])
      .map(
        (e: any) => `
        <tr>
          <td>${formatDateDDMMYYYY(e.date)}</td>
          <td style="font-family:monospace; font-weight:700;">${e.voucher || e.vno || "—"}</td>
          <td>${e.particulars || e.remarks || e.type || "Transaction"}</td>
          <td style="text-align:right; font-family:monospace;">${Number(e.cashDr || 0) > 0 ? Number(e.cashDr).toFixed(2) : "—"}</td>
          <td style="text-align:right; font-family:monospace;">${Number(e.cashCr || 0) > 0 ? Number(e.cashCr).toFixed(2) : "—"}</td>
          <td style="text-align:right; font-family:monospace;">${Number(e.goldDr || 0) > 0 ? Number(e.goldDr).toFixed(3) : "—"}</td>
          <td style="text-align:right; font-family:monospace;">${Number(e.goldCr || 0) > 0 ? Number(e.goldCr).toFixed(3) : "—"}</td>
        </tr>`
      )
      .join("");

    const html = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>Supplier Statement - ${supplier.name || "Supplier"}</title>
          <style>
            @page { size: A4 portrait; margin: 10mm; }
            * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
            body { font-family: 'Segoe UI', Arial, sans-serif; font-size: 11px; color: #0f172a; margin: 0; padding: 0; }
            .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #0f172a; padding-bottom: 8px; margin-bottom: 10px; }
            .title { font-size: 16px; font-weight: 900; text-transform: uppercase; }
            .meta { font-size: 11px; text-align: right; }
            table { width: 100%; border-collapse: collapse; font-size: 10.5px; }
            th, td { border: 1px solid #cbd5e1; padding: 5px 6px; }
            th { background: #0f172a; color: #fff; font-weight: 800; text-transform: uppercase; font-size: 9.5px; }
            tfoot td { background: #f1f5f9; font-weight: 900; border-top: 2px solid #0f172a; }
          </style>
        </head>
        <body>
          <div class="header">
            <div style="display:flex; align-items:center; gap:10px;">
              <img src="${window.location.origin}/logo.png" alt="JEWELLARIEFY ERP Logo" style="height:40px; width:40px; object-fit:contain; background:#000000; border-radius:6px; padding:2px;" onerror="this.style.display='none'" />
              <div>
                <div class="title">ANKIT JEWELLERS — SUPPLIER STATEMENT</div>
                <div><strong>Supplier:</strong> ${supplier.name || "—"} ${supplier.code ? `[${supplier.code}]` : ""} · <strong>Phone:</strong> ${supplier.phone || "—"} · JEWELLARIEFY ERP</div>
              </div>
            </div>
            <div class="meta">
              <div><strong>Date:</strong> ${formatDateDDMMYYYY(new Date())}</div>
              <div><strong>Closing Cash:</strong> ₹${Math.abs(statementData.closingCash).toFixed(2)} ${statementData.closingCash >= 0 ? "Dr" : "Cr"}</div>
              <div><strong>Closing Gold:</strong> ${Math.abs(statementData.closingGold).toFixed(3)} g ${statementData.closingGold >= 0 ? "Dr" : "Cr"}</div>
            </div>
          </div>
          <table>
            <thead>
              <tr>
                <th style="text-align:left;">Date</th>
                <th style="text-align:left;">Voucher</th>
                <th style="text-align:left;">Particulars</th>
                <th style="text-align:right;">Cash Dr (₹)</th>
                <th style="text-align:right;">Cash Cr (₹)</th>
                <th style="text-align:right;">Gold Dr (g)</th>
                <th style="text-align:right;">Gold Cr (g)</th>
              </tr>
            </thead>
            <tbody>
              ${rowsHtml || `<tr><td colspan="7" style="text-align:center; padding:16px;">No transactions found.</td></tr>`}
            </tbody>
            <tfoot>
              <tr>
                <td colspan="3">TOTAL</td>
                <td style="text-align:right; font-family:monospace;">₹${statementData.totalCashDr.toFixed(2)}</td>
                <td style="text-align:right; font-family:monospace;">₹${statementData.totalCashCr.toFixed(2)}</td>
                <td style="text-align:right; font-family:monospace;">${statementData.totalGoldDr.toFixed(3)} g</td>
                <td style="text-align:right; font-family:monospace;">${statementData.totalGoldCr.toFixed(3)} g</td>
              </tr>
            </tfoot>
          </table>
        </body>
      </html>
    `;

    let iframe = document.getElementById("print-supplier-statement-frame") as HTMLIFrameElement | null;
    if (!iframe) {
      iframe = document.createElement("iframe");
      iframe.id = "print-supplier-statement-frame";
      iframe.style.position = "fixed";
      iframe.style.width = "0";
      iframe.style.height = "0";
      iframe.style.border = "none";
      document.body.appendChild(iframe);
    }
    const doc = iframe.contentWindow?.document;
    if (doc && iframe.contentWindow) {
      doc.open();
      doc.write(html);
      doc.close();
      setTimeout(() => {
        iframe?.contentWindow?.focus();
        iframe?.contentWindow?.print();
      }, 250);
    }
  };

  // Open Bhav Kaat Modal
  const handleOpenBhavKaatModal = () => {
    if (!selectedSupplier) return;
    const currentGold = Number(selectedSupplier.fineGoldBalance || 0);
    const isDena = currentGold < 0;
    const absGold = Math.abs(currentGold);

    setBhavKaatData({
      metalType: "Gold",
      rateCutType: isDena ? "GOLD_DENA_TO_CASH_DENA" : "GOLD_LENA_TO_CASH_LENA",
      fineWeight: absGold > 0 ? String(absGold) : "",
      ratePerGram: "7250",
      date: new Date().toISOString().split("T")[0],
      narration: "",
    });
    setIsBhavKaatOpen(true);
  };

  // Save Bhav Kaat Settlement
  const handleSaveBhavKaat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSupplier) return;
    const fine = Number(bhavKaatData.fineWeight) || 0;
    const rate = Number(bhavKaatData.ratePerGram) || 0;
    if (fine <= 0 || rate <= 0) {
      toast.error("Please enter valid fine weight and rate per gram");
      return;
    }

    try {
      const res = await recordSupplierSettlementApi({
        supplierId: selectedSupplier._id,
        supplierName: selectedSupplier.name,
        type: "BHAV_KAAT",
        metalType: bhavKaatData.metalType,
        rateCutType: bhavKaatData.rateCutType,
        fineGoldWeight: fine,
        ratePerGram: rate,
        date: bhavKaatData.date,
        narration: bhavKaatData.narration || ("Bhav Kaat (" + bhavKaatData.metalType + " Rate Cut): " + fine + "g @ ₹" + rate + "/g"),
      });

      toast.success(res.message || "Bhav Kaat voucher recorded successfully!");
      setIsBhavKaatOpen(false);
      if (res.supplier) {
        setSelectedSupplier(res.supplier);
      }
      await fetchData();
      if (selectedSupplier?.name) {
        const entries = await getLedgerEntriesApi({ party: selectedSupplier.name });
        setSupplierLedgerEntries(entries || []);
      }
    } catch (err: any) {
      toast.error(err.message || "Failed to record Bhav Kaat voucher");
    }
  };

  // Filtered Suppliers List
  const filteredSuppliers = useMemo(() => {
    return suppliers.filter((s) => {
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        (s.name && s.name.toLowerCase().includes(q)) ||
        (s.firmName && s.firmName.toLowerCase().includes(q)) ||
        (s.code && s.code.toLowerCase().includes(q)) ||
        (s.acNo && s.acNo.toLowerCase().includes(q)) ||
        (s.phone && s.phone.toLowerCase().includes(q)) ||
        (s.city && s.city.toLowerCase().includes(q)) ||
        (s.gstin && s.gstin.toLowerCase().includes(q));

      if (!matchesSearch) return false;

      // Balance Filter
      const cashBal = Number(s.outstanding ?? s.cashAmountOpening) || 0;
      const goldBal = Number(s.fineGoldBalance ?? s.goldFineOpening) || 0;

      if (balanceFilter === "dena") {
        if (cashBal >= 0 && goldBal >= 0) return false;
      } else if (balanceFilter === "lena") {
        if (cashBal <= 0 && goldBal <= 0) return false;
      } else if (balanceFilter === "settled") {
        if (Math.abs(cashBal) > 0.01 || Math.abs(goldBal) > 0.001) return false;
      }

      // Type Filter
      if (typeFilter !== "all") {
        const sType = (s.type || s.group || "").toLowerCase();
        if (!sType.includes(typeFilter.toLowerCase())) return false;
      }

      return true;
    });
  }, [suppliers, searchQuery, balanceFilter, typeFilter]);

  // 15-Item Pagination Calculation for Suppliers Directory (Strictly 15 per page)
  const totalSupplierPages = Math.ceil(filteredSuppliers.length / PAGE_SIZE) || 1;
  const safeSupplierPage = Math.min(supplierPage, totalSupplierPages);
  const startSupplierIndex = (safeSupplierPage - 1) * PAGE_SIZE;
  const pagedSuppliers = filteredSuppliers.slice(startSupplierIndex, startSupplierIndex + PAGE_SIZE);

  // Aggregate Summary Metrics
  const totalPayableCash = suppliers.reduce((sum, s) => {
    const b = Number(s.outstanding ?? s.cashAmountOpening) || 0;
    return b < 0 ? sum + Math.abs(b) : sum;
  }, 0);

  const totalAdvanceCash = suppliers.reduce((sum, s) => {
    const b = Number(s.outstanding ?? s.cashAmountOpening) || 0;
    return b > 0 ? sum + b : sum;
  }, 0);

  const totalPayableGold = suppliers.reduce((sum, s) => {
    const g = Number(s.fineGoldBalance ?? s.goldFineOpening) || 0;
    return g < 0 ? sum + Math.abs(g) : sum;
  }, 0);

  const totalAdvanceGold = suppliers.reduce((sum, s) => {
    const g = Number(s.fineGoldBalance ?? s.goldFineOpening) || 0;
    return g > 0 ? sum + g : sum;
  }, 0);

  return (
    <div className="mx-auto max-w-[1600px] space-y-6">
      {!selectedSupplier ? (
        <>
          {/* Page Header */}
          <PageHeader
            eyebrow="Wholesale Procurement & Bullion Ledger"
            title="Supplier Masters & Accounts"
            description="Manage supplier masters, metal balances, bullion accounts, and party statements."
            actions={
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  onClick={handleOpenAdd}
                  className="gap-2 font-black bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-700 hover:to-amber-800 text-white shadow-md text-xs rounded-xl px-4 py-2 transition-all hover:scale-[1.02] active:scale-[0.98]"
                >
                  <Plus className="size-4" /> Add Supplier Master
                </Button>
              </div>
            }
          />

          {/* KPI Stats Cards */}
          <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Total Payable Cash Balance"
              value={inr(totalPayableCash)}
              sub={totalAdvanceCash > 0 ? `₹${inr(totalAdvanceCash)} advance given` : "net outstanding payable to suppliers"}
              tone="gold"
              icon={Wallet}
            />
            <StatCard
              label="Total Payable Fine Gold"
              value={grams(totalPayableGold)}
              sub={totalAdvanceGold > 0 ? `${grams(totalAdvanceGold)} advance given` : "fine gold metal payable (24K)"}
              tone="diamond"
              icon={Scale}
            />
            <StatCard
              label="Active Suppliers Count"
              value={String(suppliers.length)}
              sub="registered dealers, refiners & artisans"
              tone="platinum"
              icon={Truck}
            />
            <StatCard
              label="Total Purchase Vouchers"
              value={String(purchaseOrders.length)}
              sub="inward procurement records logged"
              tone="silver"
              icon={FileText}
            />
          </div>

          {/* Main Panel: Supplier Accounts Directory Table & Grid */}
          <Panel
            title="Supplier Accounts Directory"
            subtitle="Manage bullion traders, refiners, wholesalers, and artisan vendors."
            action={
              <div className="flex items-center gap-1.5 bg-muted/60 p-1 rounded-xl border border-border/60">
                <Button
                  size="sm"
                  variant="ghost"
                  className={cn(
                    "h-7.5 px-3 text-xs font-bold gap-1.5 rounded-lg transition-all",
                    viewMode === "table"
                      ? "bg-background text-foreground shadow-xs font-black border border-border/60"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                  onClick={() => setViewMode("table")}
                >
                  <FileText className="size-3.5" /> Table View
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className={cn(
                    "h-7.5 px-3 text-xs font-bold gap-1.5 rounded-lg transition-all",
                    viewMode === "grid"
                      ? "bg-background text-foreground shadow-xs font-black border border-border/60"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                  onClick={() => setViewMode("grid")}
                >
                  <LayoutGrid className="size-3.5" /> Grid Cards
                </Button>
              </div>
            }
          >
            {/* Search & Filter Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[280px]">
                {/* Search Input */}
                <div className="relative w-full sm:w-80">
                  <Search className="size-4 absolute left-3 top-2.5 text-muted-foreground" />
                  <Input
                    placeholder="Search supplier, firm, phone, city, GSTIN..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-9 pr-8 h-9 text-xs bg-background border-border/80 focus-visible:ring-amber-500 rounded-lg"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery("")}
                      className="absolute right-2.5 top-2.5 text-muted-foreground hover:text-foreground"
                    >
                      <X className="size-3.5" />
                    </button>
                  )}
                </div>

                {/* Balance Filter */}
                <Select value={balanceFilter} onValueChange={setBalanceFilter}>
                  <SelectTrigger className="h-9 text-xs font-semibold bg-background w-44 rounded-lg">
                    <SelectValue placeholder="Balance Type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Balances</SelectItem>
                    <SelectItem value="dena">Payable (Credit / Cr)</SelectItem>
                    <SelectItem value="lena">Advance (Debit / Dr)</SelectItem>
                    <SelectItem value="settled">Settled (Nil / ₹0)</SelectItem>
                  </SelectContent>
                </Select>

                {/* Type Filter */}
                <Select value={typeFilter} onValueChange={setTypeFilter}>
                  <SelectTrigger className="h-9 text-xs font-semibold bg-background w-40 rounded-lg">
                    <SelectValue placeholder="Category / Type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Types</SelectItem>
                    <SelectItem value="Bullion Dealer">Bullion Dealer</SelectItem>
                    <SelectItem value="Refiner">Refiner</SelectItem>
                    <SelectItem value="Manufacturer">Manufacturer</SelectItem>
                    <SelectItem value="Wholesaler">Wholesaler</SelectItem>
                    <SelectItem value="Job Worker">Job Worker</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs px-3 py-1 rounded-full font-semibold bg-muted/60 text-muted-foreground border border-border/60">
                  Showing <strong className="text-foreground">{filteredSuppliers.length}</strong> of {suppliers.length} suppliers
                </span>
              </div>
            </div>

            {/* View Mode: Table or Grid */}
            {viewMode === "table" ? (
              <div className="rounded-xl border border-border/80 shadow-2xs overflow-hidden">
                <Table className="w-full text-xs">
                  <TableHeader className="bg-amber-500/10 dark:bg-amber-950/40">
                    <TableRow className="border-b border-border/80">
                      <TableHead className="w-12 text-center font-extrabold text-foreground">S.No</TableHead>
                      <TableHead className="font-extrabold text-foreground">Supplier & Firm Details</TableHead>
                      <TableHead className="font-extrabold text-foreground">Location & State</TableHead>
                      <TableHead className="font-extrabold text-foreground">Contact & GSTIN</TableHead>
                      <TableHead className="text-right font-extrabold text-foreground">Opening Balances</TableHead>
                      <TableHead className="text-right font-extrabold text-foreground">Net Cash Bal (₹)</TableHead>
                      <TableHead className="text-right font-extrabold text-amber-900 dark:text-amber-300">Gold Fine Bal (g)</TableHead>
                      <TableHead className="text-right font-extrabold text-foreground">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredSuppliers.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={8} className="text-center py-12 text-muted-foreground">
                          No supplier accounts found matching selected filters. Click <strong>"+ Add Supplier Master"</strong> to register one.
                        </TableCell>
                      </TableRow>
                    ) : (
                      pagedSuppliers.map((sup, idx) => {
                        const cashBal = Number(sup.outstanding ?? sup.cashAmountOpening) || 0;
                        const goldBal = Number(sup.fineGoldBalance ?? sup.goldFineOpening) || 0;
                        const isCashPayable = cashBal < 0;
                        const isCashReceivable = cashBal > 0;
                        const isCashSettled = Math.abs(cashBal) <= 0.01;
                        const isGoldPayable = goldBal < 0;
                        const isGoldReceivable = goldBal > 0;
                        const isGoldSettled = Math.abs(goldBal) <= 0.001;

                        return (
                          <TableRow key={sup._id || sup.code} className="hover:bg-muted/40 transition-colors border-b border-border/40">
                            <TableCell className="text-center font-bold text-xs text-muted-foreground">{startSupplierIndex + idx + 1}</TableCell>
                            <TableCell>
                              <div className="flex items-center gap-3">
                                <div className="size-9 rounded-xl bg-gradient-to-br from-amber-500 to-amber-700 text-white font-extrabold text-xs grid place-items-center shrink-0 shadow-xs border border-amber-600/30">
                                  {getInitials(sup.name)}
                                </div>
                                <div className="flex flex-col">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="font-extrabold text-foreground text-xs">{sup.name}</span>
                                    <Badge variant="outline" className="text-[9px] px-1.5 py-0 bg-amber-50 dark:bg-amber-950/50 text-amber-900 dark:text-amber-300 border-amber-300 font-black">
                                      {sup.code || sup.acNo || "SUP"}
                                    </Badge>
                                  </div>
                                  <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground mt-0.5">
                                    {sup.firmName && sup.firmName !== sup.name ? (
                                      <span className="font-semibold text-foreground/80">{sup.firmName}</span>
                                    ) : null}
                                    {sup.type ? (
                                      <span className="inline-flex items-center text-[10px] px-1.5 py-0.2 rounded bg-muted/80 text-muted-foreground font-medium">
                                        {sup.type}
                                      </span>
                                    ) : null}
                                  </div>
                                </div>
                              </div>
                            </TableCell>
                            <TableCell>
                              <div className="flex flex-col text-xs">
                                <span className="font-bold text-foreground flex items-center gap-1">
                                  <MapPin className="size-3 text-amber-600 shrink-0" />
                                  {sup.city || "—"}
                                </span>
                                {sup.state ? <span className="text-[11px] text-muted-foreground pl-4">{sup.state}</span> : null}
                              </div>
                            </TableCell>
                            <TableCell>
                              <div className="flex flex-col text-xs">
                                <span className="font-semibold text-foreground flex items-center gap-1">
                                  <Phone className="size-3 text-muted-foreground shrink-0" />
                                  {sup.phone || "—"}
                                </span>
                                {sup.gstin ? (
                                  <span className="text-[10px] font-mono text-muted-foreground mt-0.5">GST: {sup.gstin}</span>
                                ) : null}
                              </div>
                            </TableCell>
                            <TableCell className="num text-right text-xs">
                              <div className="flex flex-col items-end">
                                <span className="font-mono text-muted-foreground font-medium">
                                  {inr(sup.openingCash || sup.cashAmountOpening || 0)} {sup.cashAmountType || "Dr"}
                                </span>
                                <span className="font-mono text-[11px] text-amber-800 dark:text-amber-400 font-semibold">
                                  {grams(sup.openingGold || sup.goldFineOpening || 0)} {sup.goldFineType || "Dr"}
                                </span>
                              </div>
                            </TableCell>
                            <TableCell className="num text-right text-xs">
                              <div className="flex justify-end">
                                {isCashSettled ? (
                                  <span className="px-2.5 py-0.5 rounded-md font-bold text-xs bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700">
                                    ₹0 Settled
                                  </span>
                                ) : isCashPayable ? (
                                  <span className="px-2.5 py-0.5 rounded-md font-extrabold text-xs bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-300 dark:border-rose-800 shadow-2xs">
                                    {inr(Math.abs(cashBal))} Payable (Cr)
                                  </span>
                                ) : (
                                  <span className="px-2.5 py-0.5 rounded-md font-extrabold text-xs bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800 shadow-2xs">
                                    {inr(Math.abs(cashBal))} Advance (Dr)
                                  </span>
                                )}
                              </div>
                            </TableCell>
                            <TableCell className="num text-right text-xs">
                              <div className="flex justify-end">
                                {isGoldSettled ? (
                                  <span className="px-2.5 py-0.5 rounded-md font-semibold text-xs text-muted-foreground bg-muted/40 border border-border/50">
                                    0.000 g Nil
                                  </span>
                                ) : isGoldPayable ? (
                                  <span className="px-2.5 py-0.5 rounded-md font-extrabold text-xs bg-amber-100 dark:bg-amber-950/50 text-amber-900 dark:text-amber-200 border border-amber-300 dark:border-amber-800 shadow-2xs flex items-center gap-1">
                                    <Scale className="size-3 text-amber-600" />
                                    {grams(Math.abs(goldBal))} Payable (Cr)
                                  </span>
                                ) : (
                                  <span className="px-2.5 py-0.5 rounded-md font-extrabold text-xs bg-emerald-100 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200 border border-emerald-300 dark:border-emerald-800 shadow-2xs flex items-center gap-1">
                                    <Scale className="size-3 text-emerald-600" />
                                    {grams(Math.abs(goldBal))} Advance (Dr)
                                  </span>
                                )}
                              </div>
                            </TableCell>
                            <TableCell className="text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                <Button
                                  size="sm"
                                  className="h-7.5 px-3 text-xs font-black gap-1.5 bg-amber-600 hover:bg-amber-700 text-white shadow-xs rounded-lg transition-all"
                                  onClick={() => handleOpenProfile(sup)}
                                >
                                  <Eye className="size-3.5" /> Profile & Khata
                                </Button>
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  className="size-7.5 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-lg"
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
              </div>
            ) : (
              /* Grid Cards View */
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredSuppliers.length === 0 ? (
                  <div className="col-span-full text-center py-12 text-muted-foreground border rounded-xl bg-card">
                    No supplier accounts found matching selected filters. Click <strong>"+ Add Supplier Master"</strong> to register one.
                  </div>
                ) : (
                  pagedSuppliers.map((sup, idx) => {
                    const cashBal = Number(sup.outstanding ?? sup.cashAmountOpening) || 0;
                    const goldBal = Number(sup.fineGoldBalance ?? sup.goldFineOpening) || 0;
                    const isCashPayable = cashBal < 0;
                    const isCashReceivable = cashBal > 0;
                    const isCashSettled = Math.abs(cashBal) <= 0.01;
                    const isGoldPayable = goldBal < 0;
                    const isGoldReceivable = goldBal > 0;
                    const isGoldSettled = Math.abs(goldBal) <= 0.001;

                    return (
                      <div
                        key={sup._id || sup.code || idx}
                        className="p-4 rounded-2xl border border-border/80 bg-card hover:border-amber-500/50 shadow-xs hover:shadow-md transition-all space-y-3 relative group"
                      >
                        {/* Top Row: Avatar + Name + Type */}
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <div className="size-11 rounded-2xl bg-gradient-to-br from-amber-500 to-amber-700 text-white font-extrabold text-sm grid place-items-center shrink-0 shadow-sm border border-amber-600/30">
                              {getInitials(sup.name)}
                            </div>
                            <div>
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <h4 className="font-extrabold text-foreground text-sm leading-tight group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors">
                                  {sup.name}
                                </h4>
                                <Badge variant="outline" className="text-[9px] px-1.5 py-0 bg-amber-50 dark:bg-amber-950/50 text-amber-900 dark:text-amber-300 border-amber-300 font-black">
                                  {sup.code || sup.acNo || "SUP"}
                                </Badge>
                              </div>
                              {sup.firmName && sup.firmName !== sup.name ? (
                                <p className="text-xs font-semibold text-muted-foreground mt-0.5">{sup.firmName}</p>
                              ) : null}
                              <div className="flex items-center gap-2 mt-1 text-[11px] text-muted-foreground">
                                {sup.city ? (
                                  <span className="flex items-center gap-0.5">
                                    <MapPin className="size-3 text-amber-600" /> {sup.city}
                                  </span>
                                ) : null}
                                {sup.phone ? (
                                  <span className="flex items-center gap-0.5">
                                    <Phone className="size-3 text-muted-foreground" /> {sup.phone}
                                  </span>
                                ) : null}
                              </div>
                            </div>
                          </div>

                          {sup.type ? (
                            <Badge className="bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200 border-amber-300 text-[10px] shrink-0 font-bold">
                              {sup.type}
                            </Badge>
                          ) : null}
                        </div>

                        {/* Balances Card Box */}
                        <div className="bg-muted/40 p-3 rounded-xl border border-border/60 text-xs space-y-2">
                          <div className="flex justify-between items-center">
                            <span className="text-muted-foreground font-semibold flex items-center gap-1">
                              <DollarSign className="size-3 text-emerald-600" /> Cash Net Balance:
                            </span>
                            {isCashSettled ? (
                              <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                                ₹0 Settled
                              </span>
                            ) : isCashPayable ? (
                              <span className="px-2 py-0.5 rounded font-black text-xs bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300 border border-rose-300">
                                {inr(Math.abs(cashBal))} Payable (Cr)
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded font-black text-xs bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-300">
                                {inr(Math.abs(cashBal))} Advance (Dr)
                              </span>
                            )}
                          </div>

                          <div className="flex justify-between items-center border-t border-border/40 pt-2">
                            <span className="text-muted-foreground font-semibold flex items-center gap-1">
                              <Scale className="size-3 text-amber-600" /> Fine Gold:
                            </span>
                            {isGoldSettled ? (
                              <span className="text-[11px] text-muted-foreground font-semibold">0.000 g Settled</span>
                            ) : isGoldPayable ? (
                              <span className="px-2 py-0.5 rounded font-black text-xs bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200 border border-amber-300 flex items-center gap-1">
                                {grams(Math.abs(goldBal))} Payable (Cr)
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded font-black text-xs bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200 border border-emerald-300 flex items-center gap-1">
                                {grams(Math.abs(goldBal))} Advance (Dr)
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Footer Actions */}
                        <div className="flex items-center gap-2 pt-1 border-t border-border/50">
                          <Button
                            size="sm"
                            className="h-8 flex-1 text-xs font-black gap-1.5 bg-amber-600 hover:bg-amber-700 text-white shadow-xs rounded-lg"
                            onClick={() => handleOpenProfile(sup)}
                          >
                            <Eye className="size-3.5" /> Profile & Khata
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="size-8 text-muted-foreground hover:text-destructive rounded-lg"
                            onClick={() => handleDeleteSupplier(sup._id, sup.name)}
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {/* Suppliers Directory 15-Item Pagination Controls */}
            {filteredSuppliers.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t border-border/80 bg-muted/20 mt-4 rounded-xl">
                <div className="text-xs text-muted-foreground font-semibold">
                  Showing <span className="font-bold text-foreground">{startSupplierIndex + 1}</span> to{" "}
                  <span className="font-bold text-foreground">{Math.min(startSupplierIndex + PAGE_SIZE, filteredSuppliers.length)}</span> of{" "}
                  <span className="font-bold text-foreground">{filteredSuppliers.length}</span> suppliers (15 per page)
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-8 px-3 text-xs font-bold gap-1 rounded-lg"
                    onClick={() => setSupplierPage((p) => Math.max(1, p - 1))}
                    disabled={safeSupplierPage <= 1}
                  >
                    <ChevronLeft className="size-4" /> Previous
                  </Button>
                  <div className="text-xs font-bold px-3 py-1 rounded-lg bg-background text-foreground border border-border shadow-2xs">
                    Page {safeSupplierPage} of {totalSupplierPages}
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-8 px-3 text-xs font-bold gap-1 rounded-lg"
                    onClick={() => setSupplierPage((p) => Math.min(totalSupplierPages, p + 1))}
                    disabled={safeSupplierPage >= totalSupplierPages}
                  >
                    Next <ChevronRight className="size-4" />
                  </Button>
                </div>
              </div>
            )}
          </Panel>
        </>
      ) : (
        /* SCREEN VIEW 2: FULL SUPPLIER PROFILE & KHATA LEDGER VIEW (FULL PAGE) */

        <div className="space-y-4">
          {/* FULL PAGE HEADER */}
          <div className="p-4 sm:p-5 rounded-2xl border-2 border-amber-400/90 bg-card shadow-md flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setSelectedSupplier(null);
                  setIsProfileOpen(false);
                }}
                className="gap-1.5 font-bold border-amber-400 text-amber-950 dark:text-amber-300 hover:bg-amber-100"
              >
                <ArrowLeft className="size-4" /> All Suppliers
              </Button>
              <div className="h-6 w-px bg-border hidden sm:block" />
              <div>
                <h2 className="font-black text-xl text-amber-950 dark:text-amber-300 flex items-center gap-2">
                  <div className="p-1.5 rounded-lg bg-amber-500/10 text-amber-600">
                    <Truck className="size-5" />
                  </div>
                  <span>{selectedSupplier.name}</span>
                  <Badge variant="outline" className="text-[10px] font-bold bg-amber-100 text-amber-900 border-amber-300">
                    {selectedSupplier.group || "SUPPLIER"}
                  </Badge>
                </h2>
                <div className="text-xs text-muted-foreground mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span>Firm: <strong className="text-foreground font-semibold">{selectedSupplier.firmName || selectedSupplier.name}</strong></span>
                  <span>•</span>
                  <span>Code: <strong className="font-mono font-bold text-foreground">{selectedSupplier.code || selectedSupplier.acNo}</strong></span>
                  {selectedSupplier.city && (
                    <>
                      <span>•</span>
                      <span>City: <strong className="font-semibold text-foreground">{selectedSupplier.city}</strong></span>
                    </>
                  )}
                  {selectedSupplier.phone && (
                    <>
                      <span>•</span>
                      <span>Phone: <strong className="font-mono font-semibold text-foreground">{selectedSupplier.phone}</strong></span>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Quick Action Toolbar */}
            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                onClick={handleOpenPayCashModal}
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs gap-1.5 shadow-sm h-8.5"
              >
                <DollarSign className="size-3.5" /> Pay Cash (₹)
              </Button>
              <Button
                size="sm"
                onClick={handleOpenReceiveGoldModal}
                className="bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs gap-1.5 shadow-sm h-8.5 border border-purple-400/30"
              >
                <ArrowDownLeft className="size-3.5" /> Receive Gold (g)
              </Button>
              <Button
                size="sm"
                onClick={handleOpenIssueGoldModal}
                className="bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs gap-1.5 shadow-sm h-8.5"
              >
                <ArrowUpRight className="size-3.5" /> Issue Gold (g)
              </Button>
              <Button
                size="sm"
                onClick={handleOpenBhavKaatModal}
                className="bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white font-black text-xs gap-1.5 shadow-sm h-8.5 border border-indigo-400/40"
              >
                <Sparkles className="size-3.5" /> Bhav Kaat (Rate Cut)
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => handlePrintSupplierStatement(selectedSupplier)}
                className="gap-1.5 font-bold border-amber-400 text-amber-900 dark:text-amber-200 hover:bg-amber-100 h-8.5 text-xs"
              >
                <Printer className="size-3.5" /> Print Statement
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => handleOpenEdit(selectedSupplier)}
                className="gap-1.5 font-bold border-border text-foreground hover:bg-muted h-8.5 text-xs"
              >
                <Pencil className="size-3.5" /> Edit Profile
              </Button>
            </div>
          </div>

          {/* AUDIT-READY LIVE BALANCE KPI CARDS WITH HIGH-CONTRAST CLEAR TYPOGRAPHY */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 my-3.5">
            {(() => {
              // Calculate live cash metrics
              const closingCash = statementData.closingCash;
              const isCashPayable = closingCash < 0;
              const isCashReceivable = closingCash > 0;
              const isCashSettled = Math.abs(closingCash) <= 0.01;

              return (
                <div
                  className={`p-4 rounded-xl border-2 transition-all flex flex-col justify-between shadow-xs ${
                    isCashSettled
                      ? "bg-card border-slate-200 dark:border-slate-800"
                      : isCashPayable
                      ? "bg-rose-50/60 dark:bg-rose-950/20 border-rose-300 dark:border-rose-800"
                      : "bg-emerald-50/60 dark:bg-emerald-950/20 border-emerald-300 dark:border-emerald-800"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-700 dark:text-slate-300 tracking-wide uppercase">
                        Outstanding Cash Balance
                      </span>
                      {isCashSettled ? (
                        <Badge variant="outline" className="text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 px-2 py-0.5">
                          ₹0 Settled
                        </Badge>
                      ) : isCashPayable ? (
                        <Badge variant="outline" className="text-xs font-black bg-rose-100 text-rose-900 border-rose-300 dark:bg-rose-950 dark:text-rose-200 px-2 py-0.5">
                          Payable (Credit / Cr)
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="text-xs font-black bg-emerald-100 text-emerald-900 border-emerald-300 dark:bg-emerald-950 dark:text-emerald-200 px-2 py-0.5">
                          Advance (Debit / Dr)
                        </Badge>
                      )}
                    </div>

                    <div className="flex items-baseline gap-2 mt-2">
                      <span
                        className={`text-2xl font-black tracking-tight ${
                          isCashSettled
                            ? "text-slate-700 dark:text-slate-300"
                            : isCashPayable
                            ? "text-rose-700 dark:text-rose-300"
                            : "text-emerald-700 dark:text-emerald-300"
                        }`}
                      >
                        {inr(Math.abs(closingCash))}
                      </span>
                      <span className="text-xs font-bold text-slate-600 dark:text-slate-400">
                        {isCashSettled ? "Settled" : isCashPayable ? "Cr (Payable)" : "Dr (Advance)"}
                      </span>
                    </div>
                  </div>

                  {/* Explicit Cash Dr & Cr Total Breakdown with High Contrast & Clear Text */}
                  <div className="mt-3.5 pt-3 border-t border-border/80 grid grid-cols-2 gap-2.5">
                    <div className="bg-emerald-100/70 dark:bg-emerald-950/60 p-2.5 rounded-lg border border-emerald-400/60 dark:border-emerald-700">
                      <span className="text-[11px] text-emerald-900 dark:text-emerald-300 font-bold block">
                        Total Cash Dr (Paid)
                      </span>
                      <span className="text-sm font-black text-emerald-950 dark:text-emerald-100 font-mono mt-0.5 block">
                        {inr(statementData.totalCashDr)}
                      </span>
                    </div>
                    <div className="bg-rose-100/70 dark:bg-rose-950/60 p-2.5 rounded-lg border border-rose-400/60 dark:border-rose-700">
                      <span className="text-[11px] text-rose-900 dark:text-rose-300 font-bold block">
                        Total Cash Cr (Billed)
                      </span>
                      <span className="text-sm font-black text-rose-950 dark:text-rose-100 font-mono mt-0.5 block">
                        {inr(statementData.totalCashCr)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })()}

            {(() => {
              // Calculate live metal metrics
              const closingGold = statementData.closingGold;
              const isGoldPayable = closingGold < 0;
              const isGoldReceivable = closingGold > 0;
              const isGoldSettled = Math.abs(closingGold) <= 0.001;

              return (
                <div
                  className={`p-4 rounded-xl border-2 transition-all flex flex-col justify-between shadow-xs ${
                    isGoldSettled
                      ? "bg-card border-slate-200 dark:border-slate-800"
                      : isGoldPayable
                      ? "bg-amber-50/60 dark:bg-amber-950/20 border-amber-300 dark:border-amber-800"
                      : "bg-emerald-50/60 dark:bg-emerald-950/20 border-emerald-300 dark:border-emerald-800"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-700 dark:text-slate-300 tracking-wide uppercase">
                        Fine Gold Balance (24K)
                      </span>
                      {isGoldSettled ? (
                        <Badge variant="outline" className="text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 px-2 py-0.5">
                          0.000 g Settled
                        </Badge>
                      ) : isGoldPayable ? (
                        <Badge variant="outline" className="text-xs font-black bg-amber-100 text-amber-950 border-amber-400 dark:bg-amber-950 dark:text-amber-200 px-2 py-0.5 flex items-center gap-1">
                          <Scale className="size-3.5 text-amber-700 dark:text-amber-400" />
                          Metal Payable (Credit / Cr)
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="text-xs font-black bg-emerald-100 text-emerald-950 border-emerald-300 dark:bg-emerald-950 dark:text-emerald-200 px-2 py-0.5 flex items-center gap-1">
                          <Scale className="size-3.5 text-emerald-600" />
                          Advance Metal (Debit / Dr)
                        </Badge>
                      )}
                    </div>

                    <div className="flex items-baseline gap-2 mt-2">
                      <span
                        className={`text-2xl font-black tracking-tight ${
                          isGoldSettled
                            ? "text-slate-700 dark:text-slate-300"
                            : isGoldPayable
                            ? "text-amber-950 dark:text-amber-200"
                            : "text-emerald-700 dark:text-emerald-300"
                        }`}
                      >
                        {grams(Math.abs(closingGold))}
                      </span>
                      <span className="text-xs font-bold text-slate-600 dark:text-slate-400">
                        {isGoldSettled ? "Settled" : isGoldPayable ? "Cr (Metal Payable)" : "Dr (Advance Metal)"}
                      </span>
                    </div>
                  </div>

                  {/* Explicit Gold Dr & Cr Total Breakdown with High Contrast & Clear Text */}
                  <div className="mt-3.5 pt-3 border-t border-border/80 grid grid-cols-2 gap-2.5">
                    <div className="bg-amber-100/70 dark:bg-amber-950/60 p-2.5 rounded-lg border border-amber-400/60 dark:border-amber-700">
                      <span className="text-[11px] text-amber-900 dark:text-amber-300 font-bold block">
                        Total Gold Dr (Issued)
                      </span>
                      <span className="text-sm font-black text-amber-950 dark:text-amber-100 font-mono mt-0.5 block">
                        {grams(statementData.totalGoldDr)}
                      </span>
                    </div>
                    <div className="bg-purple-100/70 dark:bg-purple-950/60 p-2.5 rounded-lg border border-purple-400/60 dark:border-purple-700">
                      <span className="text-[11px] text-purple-900 dark:text-purple-300 font-bold block">
                        Total Gold Cr (Pur/Rec)
                      </span>
                      <span className="text-sm font-black text-purple-950 dark:text-purple-100 font-mono mt-0.5 block">
                        {grams(statementData.totalGoldCr)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* 3rd Card: Contact & Supplier Info without "No phone registered" */}
            <div className="bg-card border-2 border-border p-4 rounded-xl flex flex-col justify-between shadow-xs">
              <div>
                <span className="text-xs font-bold text-slate-700 dark:text-slate-300 tracking-wide uppercase block">
                  Supplier Profile Details
                </span>
                <div className="mt-2 space-y-1.5">
                  <div className="text-sm font-bold text-foreground truncate">
                    {selectedSupplier.firmName || selectedSupplier.name}
                  </div>
                  {selectedSupplier.phone ? (
                    <div className="flex items-center gap-1.5 text-xs font-bold text-foreground">
                      <Phone className="size-3.5 text-amber-600 shrink-0" />
                      <span className="font-mono">{selectedSupplier.phone}</span>
                    </div>
                  ) : null}
                  <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                    <MapPin className="size-3.5 text-amber-600 shrink-0" />
                    <span>{selectedSupplier.city || "City not specified"}{selectedSupplier.state ? `, ${selectedSupplier.state}` : ""}</span>
                  </div>
                  {selectedSupplier.gstin && (
                    <div className="text-[11px] font-mono font-semibold text-muted-foreground">
                      GSTIN: <span className="text-foreground font-bold">{selectedSupplier.gstin}</span>
                    </div>
                  )}
                </div>
              </div>
              <div className="pt-2.5 mt-3 border-t border-border/80 flex items-center justify-between text-xs font-semibold text-muted-foreground">
                <span>Account: <strong className="text-foreground">{selectedSupplier.group || "Supplier"}</strong></span>
                <span>Code: <strong className="font-mono font-bold text-foreground">{selectedSupplier.code || selectedSupplier.acNo}</strong></span>
              </div>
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
                  <div className="flex items-center gap-2">
                    <span className="font-extrabold text-foreground text-xs">Combined Cash & Metal Account Statement</span>
                    <Badge variant="outline" className="text-[10px] font-bold bg-amber-50 text-amber-900 border-amber-200">
                      {statementData.enrichedList.length} Entries
                    </Badge>
                  </div>
                  <Button size="sm" variant="outline" onClick={() => handlePrintSupplierStatement(selectedSupplier)} className="h-7 text-xs font-bold gap-1 border-amber-400">
                    <Printer className="size-3.5" /> Print Statement
                  </Button>
                </div>

                <div className="overflow-x-auto rounded-xl border border-border">
                  <Table className="w-full text-xs">
                    <TableHeader className="bg-muted/50 border-b border-border">
                      <TableRow>
                        <TableHead className="w-24 font-bold">Date</TableHead>
                        <TableHead className="font-bold">Type & Ref</TableHead>
                        <TableHead className="text-right font-bold text-emerald-800 dark:text-emerald-300">Cash Dr (₹) [Paid]</TableHead>
                        <TableHead className="text-right font-bold text-rose-800 dark:text-rose-300">Cash Cr (₹) [Billed]</TableHead>
                        <TableHead className="text-right font-bold text-amber-800 dark:text-amber-300">Gold Dr (g) [Issued]</TableHead>
                        <TableHead className="text-right font-bold text-purple-800 dark:text-purple-300">Gold Cr (g) [Pur/Rec]</TableHead>
                        <TableHead className="text-center font-bold text-foreground bg-muted/60">Net Running Bal</TableHead>
                        <TableHead className="font-bold">Narration</TableHead>
                        <TableHead className="w-16 text-center font-bold">Action</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {/* Opening Balance Row */}
                      {(() => {
                        const opCash = statementData.opCash;
                        const opCashType = statementData.opCashType;
                        const isCashDr = opCashType === "Dr";

                        const opGold = statementData.opGold;
                        const opGoldType = statementData.opGoldType;
                        const isGoldDr = opGoldType === "Dr";

                        return (
                          <TableRow className="bg-amber-50/50 dark:bg-amber-950/20 font-bold border-b border-border/80">
                            <TableCell>{selectedSupplier.balDate || "Opening"}</TableCell>
                            <TableCell>
                              <Badge variant="outline" className="bg-amber-100 text-amber-900 border-amber-300 text-[10px] font-black">
                                OPENING BALANCE
                              </Badge>
                            </TableCell>
                            <TableCell className="text-right font-mono font-bold text-emerald-700">
                              {isCashDr && opCash > 0 ? inr(opCash) : "—"}
                            </TableCell>
                            <TableCell className="text-right font-mono font-bold text-rose-700">
                              {!isCashDr && opCash > 0 ? inr(opCash) : "—"}
                            </TableCell>
                            <TableCell className="text-right font-mono font-bold text-amber-800">
                              {isGoldDr && opGold > 0 ? grams(opGold) : "—"}
                            </TableCell>
                            <TableCell className="text-right font-mono font-bold text-purple-800">
                              {!isGoldDr && opGold > 0 ? grams(opGold) : "—"}
                            </TableCell>
                            <TableCell className="text-center font-mono text-[11px] bg-muted/30">
                              <span className={isCashDr ? "text-emerald-700 font-bold" : "text-rose-700 font-bold"}>
                                {inr(opCash)} {opCashType}
                              </span>
                              {" / "}
                              <span className={isGoldDr ? "text-emerald-700 font-bold" : "text-amber-800 font-bold"}>
                                {grams(opGold)} {opGoldType}
                              </span>
                            </TableCell>
                            <TableCell className="text-muted-foreground text-[11px]">
                              Opening Ledger Balance ({opCashType}/{opGoldType})
                            </TableCell>
                            <TableCell className="text-center text-muted-foreground font-semibold">—</TableCell>
                          </TableRow>
                        );
                      })()}

                      {/* Transaction Rows */}
                      {statementData.enrichedList.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={9} className="text-center py-8 text-muted-foreground">
                            No transactions found yet. Use <strong>"Pay Cash"</strong>, <strong>"Receive Gold"</strong>, <strong>"Issue Gold"</strong>, or <strong>"Bhav Kaat"</strong> above.
                          </TableCell>
                        </TableRow>
                      ) : (
                        statementData.pagedEntries.map((row, rIdx) => {
                          const vType = (row.voucherType || "").toLowerCase();
                          const isPur = vType.includes("purchase");
                          const isPay = (vType.includes("payment") || vType.includes("diya")) && !vType.includes("gold");
                          const isRec = (vType.includes("receipt") || vType.includes("jama")) && !vType.includes("gold");
                          const isGDiya = vType.includes("gold diya") || vType.includes("gold issue") || vType.includes("issue");
                          const isGJama = vType.includes("gold jama") || vType.includes("gold receipt") || vType.includes("receive");
                          const isBK = vType.includes("bhav") || vType.includes("bhaav");

                          let badgeColor = "bg-blue-100 text-blue-900 border-blue-300";
                          let badgeText = row.voucherType;

                          if (isPur) {
                            badgeColor = "bg-blue-100 text-blue-900 border-blue-300";
                            badgeText = "PURCHASE";
                          } else if (isPay) {
                            badgeColor = "bg-emerald-100 text-emerald-900 border-emerald-300";
                            badgeText = "PAY CASH";
                          } else if (isRec) {
                            badgeColor = "bg-teal-100 text-teal-900 border-teal-300";
                            badgeText = "CASH REC";
                          } else if (isGJama) {
                            badgeColor = "bg-purple-100 text-purple-900 border-purple-300";
                            badgeText = "GOLD RECEIVE";
                          } else if (isGDiya) {
                            badgeColor = "bg-amber-100 text-amber-900 border-amber-300";
                            badgeText = "GOLD ISSUE";
                          } else if (isBK) {
                            badgeColor = "bg-violet-100 text-violet-900 border-violet-300";
                            badgeText = "BHAV KAAT";
                          }

                          const rCash = row.runningCash;
                          const rGold = row.runningGold;

                          return (
                            <TableRow key={rIdx} className="hover:bg-muted/40 transition-colors">
                              <TableCell className="font-medium whitespace-nowrap">{row.date}</TableCell>
                              <TableCell>
                                <div className="flex flex-col">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="font-bold text-foreground font-mono">{row.voucher}</span>
                                    <Badge variant="outline" className={`text-[9px] px-1.5 py-0 font-black ${badgeColor}`}>
                                      {badgeText}
                                    </Badge>
                                  </div>
                                </div>
                              </TableCell>
                              <TableCell className="num text-right font-bold text-emerald-700 dark:text-emerald-400">
                                {row.debit > 0 ? inr(row.debit) : "—"}
                              </TableCell>
                              <TableCell className="num text-right font-bold text-rose-700 dark:text-rose-400">
                                {row.credit > 0 ? inr(row.credit) : "—"}
                              </TableCell>
                              <TableCell className="num text-right font-bold text-amber-800 dark:text-amber-300">
                                {row.goldDebit > 0 ? grams(row.goldDebit) : "—"}
                              </TableCell>
                              <TableCell className="num text-right font-bold text-purple-800 dark:text-purple-300">
                                {row.goldCredit > 0 ? grams(row.goldCredit) : "—"}
                              </TableCell>
                              <TableCell className="text-center font-mono text-[10px] bg-muted/20">
                                <div className="flex flex-col items-center">
                                  <span className={Math.abs(rCash) <= 0.01 ? "text-muted-foreground" : rCash > 0 ? "text-emerald-700 dark:text-emerald-400 font-extrabold" : "text-rose-700 dark:text-rose-400 font-extrabold"}>
                                    {Math.abs(rCash) <= 0.01 ? "₹0 Settled" : `${inr(Math.abs(rCash))} ${rCash > 0 ? "Dr" : "Cr"}`}
                                  </span>
                                  <span className={Math.abs(rGold) <= 0.001 ? "text-muted-foreground" : rGold > 0 ? "text-emerald-700 dark:text-emerald-400 font-bold" : "text-amber-800 dark:text-amber-300 font-bold"}>
                                    {Math.abs(rGold) <= 0.001 ? "0.000g Nil" : `${grams(Math.abs(rGold))} ${rGold > 0 ? "Dr" : "Cr"}`}
                                  </span>
                                </div>
                              </TableCell>
                              <TableCell className="text-muted-foreground text-[11px] max-w-xs truncate">
                                {row.narration || "—"}
                                {row.ratePerGram && !String(row.narration || "").includes("@") ? (
                                  <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300 ml-1.5">
                                    @ ₹{Number(row.ratePerGram).toLocaleString("en-IN")}/g
                                  </span>
                                ) : null}
                              </TableCell>
                              <TableCell className="text-center">
                                {(() => {
                                  const isPurchaseRow =
                                    (row.voucherType || "").toLowerCase().includes("purchase") ||
                                    String(row.voucher || "").startsWith("PUR-");
                                  if (isPurchaseRow) {
                                    return <span className="text-muted-foreground text-xs">—</span>;
                                  }
                                  return (
                                    <Button
                                      size="icon"
                                      variant="ghost"
                                      className="size-7 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-md transition-colors"
                                      onClick={() => handleDeleteKhataTransaction(row)}
                                      title={`Delete transaction ${row.voucher}`}
                                    >
                                      <Trash2 className="size-3.5" />
                                    </Button>
                                  );
                                })()}
                              </TableCell>
                            </TableRow>
                          );
                        })
                      )}
                    </TableBody>

                    {/* Table Footer Showing Complete Credit & Debit Totals & Net Closing Balances */}
                    <TableFooter className="bg-amber-100/60 dark:bg-amber-950/40 border-t-2 border-amber-300 dark:border-amber-800 font-bold">
                      <TableRow>
                        <TableCell colSpan={2} className="font-extrabold text-foreground text-xs uppercase tracking-wide">
                          Total Khata Summary
                        </TableCell>
                        <TableCell className="text-right font-mono font-extrabold text-emerald-800 dark:text-emerald-300 text-xs">
                          {inr(statementData.totalCashDr)}
                        </TableCell>
                        <TableCell className="text-right font-mono font-extrabold text-rose-800 dark:text-rose-300 text-xs">
                          {inr(statementData.totalCashCr)}
                        </TableCell>
                        <TableCell className="text-right font-mono font-extrabold text-amber-900 dark:text-amber-300 text-xs">
                          {grams(statementData.totalGoldDr)}
                        </TableCell>
                        <TableCell className="text-right font-mono font-extrabold text-purple-900 dark:text-purple-300 text-xs">
                          {grams(statementData.totalGoldCr)}
                        </TableCell>
                        <TableCell className="text-center font-mono text-[11px] bg-amber-200/40 dark:bg-amber-900/30">
                          <div className="flex flex-col items-center">
                            <span className={statementData.closingCash >= 0 ? "text-emerald-800 dark:text-emerald-300 font-extrabold" : "text-rose-800 dark:text-rose-300 font-extrabold"}>
                              {inr(Math.abs(statementData.closingCash))} {statementData.closingCash >= 0 ? "Dr" : "Cr"}
                            </span>
                            <span className={statementData.closingGold >= 0 ? "text-emerald-800 dark:text-emerald-300 font-extrabold" : "text-amber-900 dark:text-amber-300 font-extrabold"}>
                              {grams(Math.abs(statementData.closingGold))} {statementData.closingGold >= 0 ? "Dr" : "Cr"}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell colSpan={2} className="text-muted-foreground text-[10px]">
                          Net Closing Balance ({statementData.enrichedList.length} txns)
                        </TableCell>
                      </TableRow>
                    </TableFooter>
                  </Table>

                  {/* Supplier Khata 15-Item Pagination Controls */}
                  {statementData.enrichedList.length > PAGE_SIZE && (
                    <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t border-border bg-muted/20">
                      <div className="text-xs text-muted-foreground font-semibold">
                        Showing <span className="font-bold text-foreground">{(statementData.safeStatementPage - 1) * PAGE_SIZE + 1}</span> to{" "}
                        <span className="font-bold text-foreground">{Math.min(statementData.safeStatementPage * PAGE_SIZE, statementData.enrichedList.length)}</span> of{" "}
                        <span className="font-bold text-foreground">{statementData.enrichedList.length}</span> transactions (15 per page)
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 px-3 text-xs font-bold gap-1"
                          onClick={() => setStatementPage((p) => Math.max(1, p - 1))}
                          disabled={statementData.safeStatementPage <= 1}
                        >
                          <ChevronLeft className="size-4" /> Previous
                        </Button>
                        <div className="text-xs font-bold px-2.5 py-1 rounded bg-muted text-foreground border border-border">
                          Page {statementData.safeStatementPage} of {statementData.totalStatementPages}
                        </div>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 px-3 text-xs font-bold gap-1"
                          onClick={() => setStatementPage((p) => Math.min(statementData.totalStatementPages, p + 1))}
                          disabled={statementData.safeStatementPage >= statementData.totalStatementPages}
                        >
                          Next <ChevronRight className="size-4" />
                        </Button>
                      </div>
                    </div>
                  )}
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

            
          {/* FOOTER */}
          <div className="p-4 rounded-xl border border-border/80 bg-muted/40 flex flex-row items-center justify-between gap-3">
            <Button
              size="sm"
              variant="outline"
              onClick={() => handlePrintSupplierStatement(selectedSupplier)}
              className="gap-1.5 font-bold border-amber-400 text-amber-900 dark:text-amber-200 hover:bg-amber-100"
            >
              <Printer className="size-4" /> Print Full Khata Statement
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => { setSelectedSupplier(null); setIsProfileOpen(false); }}
              className="font-bold border-border hover:bg-muted gap-1.5"
            >
              <ArrowLeft className="size-4" /> Back to Suppliers Directory
            </Button>
          </div>
        </div>
      )}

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
      {/* MODAL: BHAV KAAT (RATE CUT) */}
      <Dialog open={isBhavKaatOpen} onOpenChange={setIsBhavKaatOpen}>
        <DialogContent className="sm:max-w-lg border-2 border-purple-400 rounded-2xl p-6 text-xs bg-card shadow-2xl">
          <DialogHeader className="border-b border-border pb-3">
            <DialogTitle className="font-black text-lg text-purple-950 dark:text-purple-300 flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-purple-500/10 text-purple-600">
                <Sparkles className="size-5" />
              </div>
              <span>Bhav Kaat (Rate Cut Settlement)</span>
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground mt-1">
              Supplier: <strong className="text-foreground">{selectedSupplier?.name}</strong> • Current Fine Gold: <strong className="text-amber-800 dark:text-amber-300">{grams(Math.abs(selectedSupplier?.fineGoldBalance || 0))}</strong> ({(selectedSupplier?.fineGoldBalance || 0) < 0 ? "Credit / Payable" : (selectedSupplier?.fineGoldBalance || 0) > 0 ? "Debit / Advance" : "Settled"})
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveBhavKaat} className="space-y-4 pt-2">
            {/* Metal & Date */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="font-bold text-foreground block mb-1">Metal</Label>
                <select
                  value={bhavKaatData.metalType}
                  onChange={(e) => setBhavKaatData({ ...bhavKaatData, metalType: e.target.value as any })}
                  className="w-full h-9 rounded-md border border-input bg-background px-3 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-purple-500"
                >
                  <option value="Gold">Fine Gold (24K / 99.9)</option>
                  <option value="Silver">Fine Silver (99.9)</option>
                </select>
              </div>

              <div>
                <Label className="font-bold text-foreground block mb-1">Voucher Date</Label>
                <Input
                  type="date"
                  value={bhavKaatData.date}
                  onChange={(e) => setBhavKaatData({ ...bhavKaatData, date: e.target.value })}
                  className="h-9 text-xs bg-background"
                  required
                />
              </div>
            </div>

            {/* Rate Cut Direction */}
            <div>
              <Label className="font-bold text-foreground block mb-1">Rate Cut Direction</Label>
              <select
                value={bhavKaatData.rateCutType}
                onChange={(e) => setBhavKaatData({ ...bhavKaatData, rateCutType: e.target.value })}
                className="w-full h-9 rounded-md border border-input bg-background px-3 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-purple-500"
              >
                <option value="GOLD_DENA_TO_CASH_DENA">
                  Gold Payable ➔ Cash Payable (Gold Dr, Cash Cr) — Convert Gold Payable to Money Payable
                </option>
                <option value="GOLD_LENA_TO_CASH_LENA">
                  Gold Advance ➔ Cash Advance (Gold Cr, Cash Dr) — Convert Gold Advance to Money Advance
                </option>
              </select>
            </div>

            {/* Fine Weight & Rate per Gram */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="font-bold text-foreground block mb-1">Fine Weight (Grams)</Label>
                <Input
                  type="number"
                  step="0.001"
                  min="0.001"
                  placeholder="e.g. 100.000"
                  value={bhavKaatData.fineWeight}
                  onChange={(e) => setBhavKaatData({ ...bhavKaatData, fineWeight: e.target.value })}
                  className="h-9 text-xs font-black bg-background"
                  required
                />
              </div>

              <div>
                <Label className="font-bold text-foreground block mb-1">Rate (₹ per Gram)</Label>
                <Input
                  type="number"
                  step="1"
                  min="1"
                  placeholder="e.g. 7250"
                  value={bhavKaatData.ratePerGram}
                  onChange={(e) => setBhavKaatData({ ...bhavKaatData, ratePerGram: e.target.value })}
                  className="h-9 text-xs font-black bg-background"
                  required
                />
              </div>
            </div>

            {/* Live Calculation Preview Banner */}
            <div className="p-3 rounded-xl bg-purple-500/10 border border-purple-300 dark:border-purple-800 space-y-1">
              <div className="flex justify-between items-center text-xs">
                <span className="text-muted-foreground font-semibold">Total Monetary Valuation:</span>
                <span className="text-base font-black text-purple-900 dark:text-purple-200">
                  {inr((Number(bhavKaatData.fineWeight) || 0) * (Number(bhavKaatData.ratePerGram) || 0))}
                </span>
              </div>
              <p className="text-[11px] text-muted-foreground">
                Calculation: {bhavKaatData.fineWeight || "0"}g × ₹{bhavKaatData.ratePerGram || "0"}/g
              </p>
            </div>

            {/* Narration */}
            <div>
              <Label className="font-bold text-foreground block mb-1">Narration / Notes</Label>
              <Input
                placeholder="Optional notes e.g. Bhav Kaat settled as per bullion market rate"
                value={bhavKaatData.narration}
                onChange={(e) => setBhavKaatData({ ...bhavKaatData, narration: e.target.value })}
                className="h-9 text-xs bg-background"
              />
            </div>

            <DialogFooter className="border-t border-border pt-3 flex justify-end gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setIsBhavKaatOpen(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                className="bg-purple-600 hover:bg-purple-700 text-white font-black px-4"
              >
                <Sparkles className="size-4 mr-1.5" /> Confirm & Record Bhav Kaat
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* MODAL: PAY / RECEIVE CASH VOUCHER */}
      <Dialog open={isCashVoucherOpen} onOpenChange={setIsCashVoucherOpen}>
        <DialogContent className="sm:max-w-md border-emerald-400 rounded-2xl p-5 text-xs">
          <DialogHeader className="border-b border-border pb-2">
            <DialogTitle className="font-bold text-base text-emerald-950 dark:text-emerald-300 flex items-center gap-1.5">
              <DollarSign className="size-5 text-emerald-600" />
              {cashVoucher.type === "PAYMENT" ? "Pay Cash to Supplier (Payment / Debit)" : "Receive Cash Refund from Supplier (Receipt / Credit)"}
            </DialogTitle>
            <DialogDescription>
              Supplier: <strong className="text-foreground">{selectedSupplier?.name}</strong> • Current Cash:{" "}
              <strong className="text-foreground">{inr(Math.abs(selectedSupplier?.outstanding || 0))}</strong>{" "}
              ({(selectedSupplier?.outstanding || 0) < 0 ? "Payable / Credit (Cr)" : (selectedSupplier?.outstanding || 0) > 0 ? "Advance / Debit (Dr)" : "Settled"})
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveCashVoucher} className="space-y-3 pt-2">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="font-bold">Cash Amount (₹) *</Label>
                <Input
                  type="number"
                  required
                  min="1"
                  step="1"
                  value={cashVoucher.amount || ""}
                  onChange={(e) => setCashVoucher({ ...cashVoucher, amount: Number(e.target.value) })}
                  placeholder="Enter amount"
                  className="h-9 text-sm font-extrabold"
                />
              </div>

              <div className="space-y-1">
                <Label className="font-bold">Voucher Date</Label>
                <Input
                  type="date"
                  value={cashVoucher.date}
                  onChange={(e) => setCashVoucher({ ...cashVoucher, date: e.target.value })}
                  className="h-9 text-xs"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="font-bold">Voucher Direction</Label>
                <Select value={cashVoucher.type} onValueChange={(val) => setCashVoucher({ ...cashVoucher, type: val })}>
                  <SelectTrigger className="h-9 text-xs font-semibold">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="PAYMENT">Cash Paid / Outflow (Debit / Dr)</SelectItem>
                    <SelectItem value="RECEIPT">Cash Received / Inflow (Credit / Cr)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label className="font-bold">Payment Mode</Label>
                <Select value={cashVoucher.mode} onValueChange={(val) => setCashVoucher({ ...cashVoucher, mode: val })}>
                  <SelectTrigger className="h-9 text-xs font-semibold">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Cash">Cash Account</SelectItem>
                    <SelectItem value="BANK">Bank Account / RTGS</SelectItem>
                    <SelectItem value="ONLINE">UPI / Online</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1">
              <Label className="font-bold">Narration / Remark</Label>
              <Input
                value={cashVoucher.narration}
                onChange={(e) => setCashVoucher({ ...cashVoucher, narration: e.target.value })}
                placeholder="e.g. Payment settlement paid to supplier"
                className="h-9 text-xs"
              />
            </div>

            <DialogFooter className="border-t border-border pt-3">
              <Button type="button" variant="outline" onClick={() => setIsCashVoucherOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" className="font-bold bg-emerald-600 hover:bg-emerald-700 text-white">
                {cashVoucher.type === "PAYMENT" ? "Save Cash Payment (Debit / Dr)" : "Save Cash Receipt (Credit / Cr)"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* MODAL: RECEIVE / ISSUE GOLD VOUCHER */}
      <Dialog open={isGoldVoucherOpen} onOpenChange={setIsGoldVoucherOpen}>
        <DialogContent className="sm:max-w-md border-amber-400 rounded-2xl p-5 text-xs">
          <DialogHeader className="border-b border-border pb-2">
            <DialogTitle className="font-bold text-base text-amber-950 dark:text-amber-300 flex items-center gap-1.5">
              <Scale className="size-5 text-amber-600" />
              {goldVoucher.type === "RECEIVE" ? "Receive Fine Gold from Supplier (Gold Inward / Credit)" : "Issue Fine Gold to Supplier (Gold Outward / Debit)"}
            </DialogTitle>
            <DialogDescription>
              Supplier: <strong className="text-foreground">{selectedSupplier?.name}</strong> • Current Fine Gold:{" "}
              <strong className="text-amber-800 dark:text-amber-300">{grams(Math.abs(selectedSupplier?.fineGoldBalance || 0))}</strong>{" "}
              ({(selectedSupplier?.fineGoldBalance || 0) < 0 ? "Payable / Credit (Cr)" : (selectedSupplier?.fineGoldBalance || 0) > 0 ? "Advance / Debit (Dr)" : "Settled"})
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveGoldVoucher} className="space-y-3 pt-2">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="font-bold">Fine Gold Weight (g) *</Label>
                <Input
                  type="number"
                  step="0.001"
                  min="0.001"
                  required
                  value={goldVoucher.fineGoldWeight || ""}
                  onChange={(e) => setGoldVoucher({ ...goldVoucher, fineGoldWeight: Number(e.target.value) })}
                  placeholder="0.000"
                  className="h-9 text-sm font-extrabold"
                />
              </div>

              <div className="space-y-1">
                <Label className="font-bold">Voucher Date</Label>
                <Input
                  type="date"
                  value={goldVoucher.date}
                  onChange={(e) => setGoldVoucher({ ...goldVoucher, date: e.target.value })}
                  className="h-9 text-xs"
                  required
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label className="font-bold">Metal Voucher Direction</Label>
              <Select value={goldVoucher.type} onValueChange={(val) => setGoldVoucher({ ...goldVoucher, type: val })}>
                <SelectTrigger className="h-9 text-xs font-semibold">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="RECEIVE">Gold Received / Inward (Credit / Cr)</SelectItem>
                  <SelectItem value="ISSUE">Gold Issued / Outward (Debit / Dr)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label className="font-bold">Narration / Remark</Label>
              <Input
                value={goldVoucher.narration}
                onChange={(e) => setGoldVoucher({ ...goldVoucher, narration: e.target.value })}
                placeholder={goldVoucher.type === "RECEIVE" ? "Fine gold received from supplier" : "Fine gold metal transferred to supplier"}
                className="h-9 text-xs"
              />
            </div>

            <DialogFooter className="border-t border-border pt-3">
              <Button type="button" variant="outline" onClick={() => setIsGoldVoucherOpen(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
                className={`font-bold text-white ${
                  goldVoucher.type === "RECEIVE" ? "bg-purple-600 hover:bg-purple-700" : "bg-amber-600 hover:bg-amber-700"
                }`}
              >
                {goldVoucher.type === "RECEIVE" ? "Save Gold Receipt (Credit / Cr)" : "Save Gold Issue (Debit / Dr)"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default SuppliersPage;
