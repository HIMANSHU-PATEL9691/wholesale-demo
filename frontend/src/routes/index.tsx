import React, { useState, useEffect, useMemo, useCallback } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import {
  Calendar as CalendarIcon,
  RefreshCw,
  FileText,
  Boxes,
  UserCheck,
  ShoppingCart,
  Truck,
  Users,
  Landmark,
  Receipt,
  BarChart3,
  Bell,
  ArrowUpRight,
  ArrowDownLeft,
  Sliders,
  ChevronRight,
  Sparkles,
} from "lucide-react";

import {
  getInvoicesApi,
  getPurchaseOrdersApi,
  getLedgerEntriesApi,
  getKarigarsApi,
  getCustomersApi,
  getKarigarVouchersApi,
  getLotsApi,
  getSuppliersApi,
} from "@/lib/api";
import { inr } from "@/lib/erp-data";
import { Button } from "@/components/ui/button";

export function Dashboard() {
  const navigate = useNavigate();

  // Selected date for daily entries inspection (default: today)
  const todayStr = useMemo(() => new Date().toISOString().split("T")[0] || "", []);
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);

  // User session
  const sessionStr = typeof window !== "undefined" ? localStorage.getItem("aurum_user") : null;
  const user = sessionStr ? JSON.parse(sessionStr) : null;
  const userName = user?.name || "Rakesh Mehta";

  // Data states
  const [loading, setLoading] = useState(true);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [purchases, setPurchases] = useState<any[]>([]);
  const [ledgerEntries, setLedgerEntries] = useState<any[]>([]);
  const [karigarVouchers, setKarigarVouchers] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [karigars, setKarigars] = useState<any[]>([]);
  const [lots, setLots] = useState<any[]>([]);
  const [suppliers, setSuppliers] = useState<any[]>([]);

  // Fetch data
  const refreshData = useCallback(async () => {
    setLoading(true);
    try {
      const [inv, pur, led, kv, cust, kar, lt, sup] = await Promise.all([
        getInvoicesApi(),
        getPurchaseOrdersApi(),
        getLedgerEntriesApi(),
        getKarigarVouchersApi(),
        getCustomersApi(),
        getKarigarsApi(),
        getLotsApi(),
        getSuppliersApi(),
      ]);

      setInvoices(inv || []);
      setPurchases(pur || []);
      setLedgerEntries(led || []);
      setKarigarVouchers(kv || []);
      setCustomers(cust || []);
      setKarigars(kar || []);
      setLots(lt || []);
      setSuppliers(sup || []);
    } catch (err) {
      console.error("Error refreshing dashboard data:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshData();
  }, [refreshData]);

  // Filtered transactions & metrics for actual software features
  const dailyStats = useMemo(() => {
    // 1. Billing POS (Sales Invoices Today)
    const dailySales = invoices.filter((i) => {
      const d = i.date || (i.createdAt ? String(i.createdAt).slice(0, 10) : "");
      return d.startsWith(selectedDate);
    });
    const saleCount = dailySales.length;
    const saleTotal = dailySales.reduce(
      (sum, i) => sum + Number(i.total || i.totalAmount || i.grandTotal || i.taxable || 0),
      0
    );

    // 2. Purchase Orders Today
    const dailyPurchases = purchases.filter((p) => {
      const d = p.date || (p.createdAt ? String(p.createdAt).slice(0, 10) : "");
      return d.startsWith(selectedDate);
    });
    const purchaseCount = dailyPurchases.length;
    const purchaseTotal = dailyPurchases.reduce(
      (sum, p) => sum + Number(p.amount || p.totalAmount || p.grandTotal || p.total || 0),
      0
    );

    // 3 & 4. Karigars (Metal Issue & Goods Receive Today)
    const dailyKv = karigarVouchers.filter((v) => {
      const d = v.date || (v.createdAt ? String(v.createdAt).slice(0, 10) : "");
      return d.startsWith(selectedDate);
    });
    const issueVouchers = dailyKv.filter((v) => v.type === "ISSUE" || v.voucherType === "ISSUE");
    const receiveVouchers = dailyKv.filter((v) => v.type === "RECEIVE" || v.voucherType === "RECEIVE");

    const issueCount = issueVouchers.length;
    const issueTotalGrams = issueVouchers.reduce((sum, v) => sum + Number(v.pureWeightGrams || v.issueWeight || 0), 0);

    const receiveCount = receiveVouchers.length;
    const receiveTotalGrams = receiveVouchers.reduce((sum, v) => sum + Number(v.pureWeightGrams || v.receiveWeight || 0), 0);

    // 5 & 6. Accounts Ledger (Jama / Cash In & Diya / Cash Out Today)
    const dailyJama = ledgerEntries.filter((e) => {
      if (e.isCancelled || e.isReversed) return false;
      const d = e.date || (e.createdAt ? String(e.createdAt).slice(0, 10) : "");
      const dateMatch = d.startsWith(selectedDate);
      if (!dateMatch) return false;
      const vType = (e.voucherType || e.type || "").toLowerCase();
      const src = (e.sourceType || "").toUpperCase();
      const vNo = String(e.voucher || e.vno || "");
      if (src === "PURCHASE" || vType === "purchase" || src === "REVERSAL" || vType === "reversal") return false;
      return (
        vType === "jama" ||
        vType === "receipt" ||
        src === "CASH_RECEIPT" ||
        vNo.startsWith("JAM") ||
        (Number(e.credit || 0) > 0 && src !== "SALE" && !vType.includes("sale"))
      );
    });
    const jamaCount = dailyJama.length;
    const jamaTotal = dailyJama.reduce((sum, e) => sum + Number(e.credit || e.creditAmount || e.amount || 0), 0);

    const dailyDiya = ledgerEntries.filter((e) => {
      if (e.isCancelled || e.isReversed) return false;
      const d = e.date || (e.createdAt ? String(e.createdAt).slice(0, 10) : "");
      const dateMatch = d.startsWith(selectedDate);
      if (!dateMatch) return false;
      const vType = (e.voucherType || e.type || "").toLowerCase();
      const src = (e.sourceType || "").toUpperCase();
      const vNo = String(e.voucher || e.vno || "");
      if (src === "SALE" || vType.includes("sale") || src === "REVERSAL" || vType === "reversal") return false;
      return (
        vType === "diya" ||
        vType === "payment" ||
        src === "PAYMENT_SETTLEMENT" ||
        vNo.startsWith("PAY") ||
        (Number(e.debit || 0) > 0 && src !== "PURCHASE" && !vType.includes("purchase"))
      );
    });
    const diyaCount = dailyDiya.length;
    const diyaTotal = dailyDiya.reduce((sum, e) => sum + Number(e.debit || e.debitAmount || e.amount || 0), 0);

    // 7. Store Expense Vouchers Today
    const dailyExpenses = ledgerEntries.filter((e) => {
      if (e.isCancelled || e.isReversed) return false;
      const d = e.date || (e.createdAt ? String(e.createdAt).slice(0, 10) : "");
      return d.startsWith(selectedDate) && ((e.voucherType || "").toLowerCase() === "expense" || (e.sourceType || "").toUpperCase() === "EXPENSE");
    });
    const expenseCount = dailyExpenses.length;
    const expenseTotal = dailyExpenses.reduce((sum, e) => sum + Number(e.amount || e.debit || e.debitAmount || 0), 0);

    // 8. Inventory Vault Stock (Low Stock Alert & Total Lots)
    const lowStockCount = lots.filter((l) => (l.quantity || 0) <= 2).length;
    const lotTotalCount = lots.length;

    // 9. Customers & Khata (Total & Outstanding Balances)
    const customerCount = customers.length;
    const totalReceivables = customers.reduce((sum, c) => sum + Math.max(0, Number(c.outstanding ?? c.balance ?? 0)), 0);

    // 10. Suppliers Directory
    const supplierCount = suppliers.length;

    return {
      saleCount,
      saleTotal,
      purchaseCount,
      purchaseTotal,
      issueCount,
      issueTotalGrams,
      receiveCount,
      receiveTotalGrams,
      jamaCount,
      jamaTotal,
      diyaCount,
      diyaTotal,
      expenseCount,
      expenseTotal,
      lowStockCount,
      lotTotalCount,
      customerCount,
      totalReceivables,
      supplierCount,
    };
  }, [invoices, purchases, ledgerEntries, karigarVouchers, lots, customers, suppliers, selectedDate]);

  // Overall Financial & Khata Metrics requested by user
  const khataMetrics = useMemo(() => {
    // 1. Purchase Total (kitne ka purchase kiya)
    const totalPurchase = purchases.reduce(
      (sum, p) => sum + Number(p.amount || p.totalAmount || p.grandTotal || p.total || p.totalPrice || 0),
      0
    );

    // 2. Supplier Paid & Outstanding (supplier ko kitna diya & kitna lena/dena hai)
    const supplierNames = new Set(suppliers.map((s) => (s.name || "").toLowerCase().trim()));
    const supplierPaid = ledgerEntries
      .filter((e) => {
        if (e.isCancelled || e.isReversed) return false;
        const type = (e.voucherType || e.type || "").toLowerCase();
        const partyType = (e.partyType || "").toLowerCase();
        const src = (e.sourceType || "").toUpperCase();
        const party = (e.party || "").toLowerCase().trim();
        return (
          partyType === "supplier" ||
          supplierNames.has(party) ||
          src === "PAYMENT_SETTLEMENT" ||
          type.includes("payment") ||
          (type.includes("diya") && !type.includes("gold") && !type.includes("silver"))
        ) && Number(e.debit || 0) > 0;
      })
      .reduce((sum, e) => sum + Number(e.debit || e.debitAmount || e.amount || 0), 0);

    const supplierOutstanding = suppliers.reduce(
      (sum, s) => sum + Math.max(0, -Number(s.outstanding || s.balance || s.netBalance || 0)),
      0
    );

    // 3. Karigar Dues (karigar ko kitna dena hai & kitna lena hai)
    let karigarDenaGoldGrams = 0;
    let karigarDenaCashAmt = 0;
    let karigarLenaGoldGrams = 0;

    karigars.forEach((k) => {
      const fineBal = Number(k.fineGoldKhata ?? k.fineGoldBalance ?? 0);
      const cashBal = Number(k.cashKhataBalance ?? k.cashBalance ?? 0);
      const jobMat = Number(k.jobMaterialBalance || 0);

      if (fineBal < 0) {
        karigarDenaGoldGrams += Math.abs(fineBal);
      } else if (fineBal > 0) {
        karigarLenaGoldGrams += fineBal;
      }

      if (cashBal < 0) {
        karigarDenaCashAmt += Math.abs(cashBal);
      }

      if (jobMat > 0) {
        karigarLenaGoldGrams += jobMat;
      }
    });

    // 4. Customer Credit & Collection (customer ko kitna udhar diya & kitna aaya)
    const customerNames = new Set(customers.map((c) => (c.name || "").toLowerCase().trim()));
    const customerTotalUdhaar = customers.reduce(
      (sum, c) => sum + Math.max(0, Number(c.outstanding ?? c.balance ?? 0)),
      0
    );

    const customerTotalAaya = ledgerEntries
      .filter((e) => {
        if (e.isCancelled || e.isReversed) return false;
        const type = (e.voucherType || e.type || "").toLowerCase();
        const partyType = (e.partyType || "").toLowerCase();
        const src = (e.sourceType || "").toUpperCase();
        const party = (e.party || "").toLowerCase().trim();
        const isSupplier = partyType === "supplier" || supplierNames.has(party);
        if (isSupplier) return false;
        if (src === "PURCHASE" || type === "purchase" || src === "REVERSAL" || type === "reversal") return false;

        return (
          partyType === "customer" ||
          customerNames.has(party) ||
          src === "CASH_RECEIPT" ||
          (e.voucher && String(e.voucher).startsWith("JAM")) ||
          type === "jama" ||
          type === "receipt"
        ) && Number(e.credit || 0) > 0;
      })
      .reduce((sum, e) => sum + Number(e.credit || e.creditAmount || e.amount || 0), 0);

    return {
      totalPurchase,
      supplierPaid,
      supplierOutstanding,
      karigarDenaGoldGrams,
      karigarDenaCashAmt,
      karigarLenaGoldGrams,
      customerTotalUdhaar,
      customerTotalAaya,
    };
  }, [purchases, ledgerEntries, suppliers, karigars, customers]);

  // Overall Inventory & Vault Stock Metrics
  const inventoryMetrics = useMemo(() => {
    let totalGrossWeight = 0;
    let totalNetWeight = 0;
    let totalFineGoldWeight = 0;
    let totalSilverWeight = 0;
    let totalPieces = 0;
    let totalValuation = 0;
    let inStockCount = 0;
    let lowStockCount = 0;
    let outOfStockCount = 0;

    lots.forEach((item) => {
      const net =
        item.currentNetWeight !== undefined && item.currentNetWeight !== null
          ? Number(item.currentNetWeight)
          : Number(item.weight || 0);
      const gr =
        item.currentGrossWeight !== undefined && item.currentGrossWeight !== null
          ? Number(item.currentGrossWeight)
          : Number(item.grossWeight || 0);
      const pcs = Number(item.pieces || item.quantity || item.availableQuantity || 0);
      const isOut = item.status === "Out of Stock" || net <= 0;

      if (isOut) {
        outOfStockCount++;
      } else {
        inStockCount++;
        totalGrossWeight += Math.max(0, gr);
        totalNetWeight += Math.max(0, net);
        totalPieces += Math.max(0, pcs);

        // Fine Gold calculation
        const metal = (item.metal || "").toLowerCase();
        if (metal.includes("silver") || item.stamp === "925") {
          totalSilverWeight += Math.max(0, net);
        } else {
          if (item.goldFineWeight !== undefined && item.goldFineWeight !== null && Number(item.goldFineWeight) > 0) {
            totalFineGoldWeight += Number(item.goldFineWeight);
          } else {
            const isFine =
              (item.itemName || "").toLowerCase().includes("fine") ||
              item.stamp === "24K" ||
              item.purity === "24K";
            const tunch = Number(item.tunch) > 0 ? Number(item.tunch) : isFine ? 99.9 : 91.6;
            const wstg = Number(item.wstg) || 0;
            totalFineGoldWeight += (net * (tunch + wstg)) / 100;
          }
        }

        // Valuation
        const rate = Number(item.ratePerGram) || 0;
        const val = rate > 0 ? Math.round(net * rate) : Number(item.currentStockValue || 0);
        totalValuation += val;

        if (pcs <= 2 || net <= 5) {
          lowStockCount++;
        }
      }
    });

    return {
      totalLots: lots.length,
      inStockCount,
      outOfStockCount,
      lowStockCount,
      totalGrossWeight,
      totalNetWeight,
      totalFineGoldWeight,
      totalSilverWeight,
      totalPieces,
      totalValuation,
    };
  }, [lots]);

  // Global Keyboard Shortcuts Listener for software links
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.tagName === "SELECT" ||
        target.isContentEditable
      ) {
        return;
      }

      const key = e.key;
      const lowerKey = key.toLowerCase();

      // Number keys (1..9, 0)
      if (key === "1") {
        e.preventDefault();
        navigate("/billing");
      } else if (key === "2") {
        e.preventDefault();
        navigate("/purchase");
      } else if (key === "3" || key === "4") {
        e.preventDefault();
        navigate("/karigars");
      } else if (key === "5" || key === "6") {
        e.preventDefault();
        navigate("/accounts");
      } else if (key === "7") {
        e.preventDefault();
        navigate("/expenses");
      } else if (key === "8") {
        e.preventDefault();
        navigate("/inventory");
      } else if (key === "9") {
        e.preventDefault();
        navigate("/customers");
      } else if (key === "0") {
        e.preventDefault();
        navigate("/suppliers");
      }
      // Letter Keys A - J
      else if (lowerKey === "a") {
        e.preventDefault();
        navigate("/billing");
      } else if (lowerKey === "b") {
        e.preventDefault();
        navigate("/inventory");
      } else if (lowerKey === "c") {
        e.preventDefault();
        navigate("/karigars");
      } else if (lowerKey === "d") {
        e.preventDefault();
        navigate("/purchase");
      } else if (lowerKey === "e") {
        e.preventDefault();
        navigate("/accounts");
      } else if (lowerKey === "f" && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        navigate("/suppliers");
      } else if (lowerKey === "g") {
        e.preventDefault();
        navigate("/customers");
      } else if (lowerKey === "h" && !e.ctrlKey) {
        e.preventDefault();
        navigate("/expenses");
      } else if (lowerKey === "i") {
        e.preventDefault();
        navigate("/reports");
      } else if (lowerKey === "j") {
        e.preventDefault();
        navigate("/notifications");
      }
      // Function keys F1 - F10
      else if (key === "F1") {
        e.preventDefault();
        navigate("/billing");
      } else if (key === "F2") {
        e.preventDefault();
        navigate("/inventory");
      } else if (key === "F3") {
        e.preventDefault();
        navigate("/karigars");
      } else if (key === "F4") {
        e.preventDefault();
        navigate("/purchase");
      } else if (key === "F5") {
        e.preventDefault();
        navigate("/accounts");
      } else if (key === "F6") {
        e.preventDefault();
        navigate("/suppliers");
      } else if (key === "F7") {
        e.preventDefault();
        navigate("/customers");
      } else if (key === "F8") {
        e.preventDefault();
        navigate("/expenses");
      } else if (key === "F9") {
        e.preventDefault();
        navigate("/reports");
      } else if (key === "F10") {
        e.preventDefault();
        navigate("/notifications");
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [navigate]);

  // Date Day Formatter
  const formattedDay = useMemo(() => {
    const d = new Date(selectedDate);
    return isNaN(d.getTime())
      ? ""
      : d.toLocaleDateString("en-US", { weekday: "long" });
  }, [selectedDate]);

  const formattedDateDisplay = useMemo(() => {
    const d = new Date(selectedDate);
    if (isNaN(d.getTime())) return selectedDate;
    const day = String(d.getDate()).padStart(2, "0");
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const year = d.getFullYear();
    return `${day}/${month}/${year}`;
  }, [selectedDate]);

  // All 10 actual software modules list
  const softwareModules = [
    { title: "Billing & POS Invoices", url: "/billing", fkey: "F1", letter: "A", icon: FileText, color: "sky" },
    { title: "Inventory & Vault Stock", url: "/inventory", fkey: "F2", letter: "B", icon: Boxes, color: "emerald" },
    { title: "Karigar & Jobwork Hub", url: "/karigars", fkey: "F3", letter: "C", icon: UserCheck, color: "amber" },
    { title: "Inward Purchase Orders", url: "/purchase", fkey: "F4", letter: "D", icon: ShoppingCart, color: "blue" },
    { title: "Accounts & Metal Ledger", url: "/accounts", fkey: "F5", letter: "E", icon: Landmark, color: "purple" },
    { title: "Suppliers Directory", url: "/suppliers", fkey: "F6", letter: "F", icon: Truck, color: "teal" },
    { title: "Customers & Khata", url: "/customers", fkey: "F7", letter: "G", icon: Users, color: "indigo" },
    { title: "Expense Vouchers", url: "/expenses", fkey: "F8", letter: "H", icon: Receipt, color: "rose" },
    { title: "Reports & Tax MIS", url: "/reports", fkey: "F9", letter: "I", icon: BarChart3, color: "orange" },
    { title: "Notifications & System Alerts", url: "/notifications", fkey: "F10", letter: "J", icon: Bell, color: "slate" },
  ];

  return (
    <div className="mx-auto max-w-[1400px] space-y-4 pb-12 font-sans select-none">
      {/* Main ERP Daily Entry Dashboard Outer Panel */}
      <div className="rounded-xl border border-slate-300 dark:border-slate-800 bg-slate-100/80 dark:bg-slate-950/80 p-3.5 md:p-5 shadow-xl space-y-4">
        {/* Header Title & Date + Cash Summary Section */}
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-gradient-to-r from-amber-50/50 via-card to-amber-50/30 dark:from-slate-900 dark:via-slate-900 dark:to-slate-900/90 p-4 shadow-sm">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            {/* Title & Date */}
            <div>
              <div className="flex items-center gap-2">
                <span className="size-2.5 rounded-full bg-amber-500 animate-pulse" />
                <h1 className="text-xl md:text-2xl font-black text-slate-900 dark:text-slate-100 tracking-tight flex items-center gap-3">
                  Daily Transaction As On
                </h1>
              </div>

              <div className="mt-2 flex items-center gap-3 flex-wrap">
                <div className="flex items-center gap-2 bg-card border border-border px-3 py-1.5 rounded-lg shadow-2xs">
                  <CalendarIcon className="size-4 text-amber-600 dark:text-amber-400" />
                  <input
                    type="date"
                    value={selectedDate}
                    onChange={(e) => setSelectedDate(e.target.value)}
                    className="bg-transparent text-sm font-black text-slate-800 dark:text-slate-100 focus:outline-none cursor-pointer"
                  />
                  <span className="text-xs font-bold text-amber-600 dark:text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded">
                    {formattedDateDisplay}
                  </span>
                </div>
                <div className="text-sm font-black text-slate-700 dark:text-slate-300 px-3 py-1.5 rounded-lg bg-card border border-border/80 min-w-[100px] text-center">
                  {formattedDay}
                </div>
              </div>
            </div>

          </div>
        </div>

        {/* Financial & Khata Live Summary Panel */}
        <div className="rounded-xl border border-slate-300 dark:border-slate-800 bg-card p-4 shadow-sm space-y-3">
          <div className="flex items-center justify-between border-b border-border pb-2">
            <span className="text-xs font-black tracking-wider uppercase text-slate-700 dark:text-slate-300 flex items-center gap-2">
              <Sparkles className="size-4 text-amber-500" />
              Financial & Khata Overview (खाता व बकाया सारांश)
            </span>
            <span className="text-[11px] font-bold text-muted-foreground">Real-time Account Balances</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
            {/* 1. Purchase & Supplier */}
            <div className="rounded-lg border border-blue-200 dark:border-blue-900/60 bg-blue-50/40 dark:bg-blue-950/20 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-blue-900 dark:text-blue-300 flex items-center gap-1.5">
                  <ShoppingCart className="size-3.5 text-blue-600 dark:text-blue-400" />
                  Purchases & Suppliers
                </span>
                <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-blue-600/10 text-blue-700 dark:text-blue-400">
                  {suppliers.length} Suppliers
                </span>
              </div>
              <div className="space-y-1 text-xs">
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground font-semibold">Kitne ka Purchase kiya:</span>
                  <span className="font-extrabold text-slate-900 dark:text-slate-100">{inr(khataMetrics.totalPurchase)}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground font-semibold">Supplier ko kitna diya:</span>
                  <span className="font-extrabold text-emerald-600 dark:text-emerald-400">{inr(khataMetrics.supplierPaid)}</span>
                </div>
                <div className="flex justify-between items-center pt-1 border-t border-blue-200/60 dark:border-blue-900/40">
                  <span className="font-bold text-slate-800 dark:text-slate-200">Supplier Dues (देना है):</span>
                  <span className="font-black text-blue-700 dark:text-blue-400">{inr(khataMetrics.supplierOutstanding)}</span>
                </div>
              </div>
            </div>

            {/* 2. Karigar Dues */}
            <div className="rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50/40 dark:bg-amber-950/20 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-amber-900 dark:text-amber-300 flex items-center gap-1.5">
                  <UserCheck className="size-3.5 text-amber-600 dark:text-amber-400" />
                  Karigar Balances
                </span>
                <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-amber-600/10 text-amber-700 dark:text-amber-400">
                  {karigars.length} Karigars
                </span>
              </div>
              <div className="space-y-1 text-xs">
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground font-semibold">Karigar ko kitna dena hai:</span>
                  <span className="font-extrabold text-amber-700 dark:text-amber-400">
                    {khataMetrics.karigarDenaGoldGrams.toFixed(3)}g Fine {khataMetrics.karigarDenaCashAmt > 0 ? `+ ${inr(khataMetrics.karigarDenaCashAmt)}` : ""}
                  </span>
                </div>
                <div className="flex justify-between items-center pt-1 border-t border-amber-200/60 dark:border-amber-900/40">
                  <span className="font-bold text-slate-800 dark:text-slate-200">Karigar se kitna lena hai:</span>
                  <span className="font-black text-rose-600 dark:text-rose-400">
                    {khataMetrics.karigarLenaGoldGrams.toFixed(3)}g Fine & Job Stock
                  </span>
                </div>
              </div>
            </div>

            {/* 3. Customer Udhaar & Collection */}
            <div className="rounded-lg border border-indigo-200 dark:border-indigo-900/60 bg-indigo-50/40 dark:bg-indigo-950/20 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-indigo-900 dark:text-indigo-300 flex items-center gap-1.5">
                  <Users className="size-3.5 text-indigo-600 dark:text-indigo-400" />
                  Customer Udhaar & Collection
                </span>
                <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-indigo-600/10 text-indigo-700 dark:text-indigo-400">
                  {customers.length} Customers
                </span>
              </div>
              <div className="space-y-1 text-xs">
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground font-semibold">Customer ko kitna udhaar diya:</span>
                  <span className="font-extrabold text-indigo-700 dark:text-indigo-400">{inr(khataMetrics.customerTotalUdhaar)}</span>
                </div>
                <div className="flex justify-between items-center pt-1 border-t border-indigo-200/60 dark:border-indigo-900/40">
                  <span className="font-bold text-slate-800 dark:text-slate-200">Customer se kitna aaya:</span>
                  <span className="font-black text-emerald-600 dark:text-emerald-400">{inr(khataMetrics.customerTotalAaya)}</span>
                </div>
              </div>
            </div>

            {/* 4. Vault & Inventory Stock */}
            <div className="rounded-lg border border-teal-200 dark:border-teal-900/60 bg-teal-50/40 dark:bg-teal-950/20 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-teal-900 dark:text-teal-300 flex items-center gap-1.5">
                  <Boxes className="size-3.5 text-teal-600 dark:text-teal-400" />
                  Inventory & Vault Stock
                </span>
                <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-teal-600/10 text-teal-700 dark:text-teal-400">
                  {inventoryMetrics.inStockCount > 0 ? `${inventoryMetrics.inStockCount} In Stock` : `${inventoryMetrics.totalLots} Lots (${inventoryMetrics.outOfStockCount} Sold)`}
                </span>
              </div>
              <div className="space-y-1 text-xs">
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground font-semibold">Available Gold Stock:</span>
                  <span className={`font-extrabold ${inventoryMetrics.totalFineGoldWeight > 0 ? "text-amber-600 dark:text-amber-400" : "text-slate-600 dark:text-slate-400"}`}>
                    {inventoryMetrics.totalFineGoldWeight.toFixed(3)}g Fine
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground font-semibold">Net Weight / Pieces:</span>
                  <span className="font-extrabold text-teal-700 dark:text-teal-400">
                    {inventoryMetrics.totalNetWeight.toFixed(3)}g • {inventoryMetrics.totalPieces} Pcs
                  </span>
                </div>
                <div className="flex justify-between items-center pt-1 border-t border-teal-200/60 dark:border-teal-900/40">
                  <span className="font-bold text-slate-800 dark:text-slate-200">Stock Valuation (कीमत):</span>
                  <span className="font-black text-emerald-600 dark:text-emerald-400">{inr(inventoryMetrics.totalValuation)}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Main Grid: 2 Columns of Software Feature Cards + Right Sidebars */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Daily Software Feature Counters Grid (8 Columns on LG) */}
          <div className="lg:col-span-8 space-y-3">
            <div className="flex items-center justify-between px-1">
              <span className="text-xs font-black tracking-wider uppercase text-muted-foreground flex items-center gap-1.5">
                <Sliders className="size-3.5 text-amber-500" />
                Software Modules & Daily Activity (Press 1..9, 0)
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Left Column Software Modules */}
              <div className="space-y-2.5">
                {/* 1. Billing POS */}
                <SoftwareModuleCard
                  shortcut="1"
                  label="Billing POS Invoices"
                  count={dailyStats.saleCount}
                  value={inr(dailyStats.saleTotal)}
                  tone="sky"
                  icon={FileText}
                  onClick={() => navigate("/billing")}
                />

                {/* 3. Karigars Metal Issue */}
                <SoftwareModuleCard
                  shortcut="3"
                  label="Karigar Metal Issue"
                  count={dailyStats.issueCount}
                  value={`${dailyStats.issueTotalGrams.toFixed(3)} g`}
                  tone="amber"
                  icon={UserCheck}
                  onClick={() => navigate("/karigars")}
                />

                {/* 5. Accounts Cash Jama */}
                <SoftwareModuleCard
                  shortcut="5"
                  label="Accounts Cash Receipt (Jama)"
                  count={dailyStats.jamaCount}
                  value={inr(dailyStats.jamaTotal)}
                  tone="emerald"
                  icon={Landmark}
                  onClick={() => navigate("/accounts")}
                />

                {/* 7. Store Expense Vouchers */}
                <SoftwareModuleCard
                  shortcut="7"
                  label="Expense Vouchers"
                  count={dailyStats.expenseCount}
                  value={inr(dailyStats.expenseTotal)}
                  tone="rose"
                  icon={Receipt}
                  onClick={() => navigate("/expenses")}
                />

                {/* 9. Customers & Khata */}
                <SoftwareModuleCard
                  shortcut="9"
                  label="Customers & Khata"
                  count={dailyStats.customerCount}
                  value={`Dues: ${inr(dailyStats.totalReceivables)}`}
                  tone="indigo"
                  icon={Users}
                  onClick={() => navigate("/customers")}
                />
              </div>

              {/* Right Column Software Modules */}
              <div className="space-y-2.5">
                {/* 2. Inward Purchase Orders */}
                <SoftwareModuleCard
                  shortcut="2"
                  label="Inward Purchase Orders"
                  count={dailyStats.purchaseCount}
                  value={inr(dailyStats.purchaseTotal)}
                  tone="blue"
                  icon={ShoppingCart}
                  onClick={() => navigate("/purchase")}
                />

                {/* 4. Karigars Goods Receive */}
                <SoftwareModuleCard
                  shortcut="4"
                  label="Karigar Goods Receive"
                  count={dailyStats.receiveCount}
                  value={`${dailyStats.receiveTotalGrams.toFixed(3)} g`}
                  tone="emerald"
                  icon={UserCheck}
                  onClick={() => navigate("/karigars")}
                />

                {/* 6. Accounts Cash Diya */}
                <SoftwareModuleCard
                  shortcut="6"
                  label="Accounts Cash Payment (Diya)"
                  count={dailyStats.diyaCount}
                  value={inr(dailyStats.diyaTotal)}
                  tone="purple"
                  icon={Landmark}
                  onClick={() => navigate("/accounts")}
                />

                {/* 8. Inventory & Vault Stock */}
                <SoftwareModuleCard
                  shortcut="8"
                  label="Inventory & Vault Stock"
                  count={inventoryMetrics.totalPieces > 0 ? inventoryMetrics.totalPieces : inventoryMetrics.inStockCount}
                  value={
                    inventoryMetrics.totalNetWeight > 0
                      ? `${inventoryMetrics.totalNetWeight.toFixed(3)} g • ${inr(inventoryMetrics.totalValuation)}`
                      : inventoryMetrics.totalLots > 0
                      ? `0.000 g (${inventoryMetrics.outOfStockCount} Lots Sold Out)`
                      : "0.000 g (Empty)"
                  }
                  tone="teal"
                  icon={Boxes}
                  onClick={() => navigate("/inventory")}
                />

                {/* 0. Suppliers Directory */}
                <SoftwareModuleCard
                  shortcut="0"
                  label="Suppliers Directory"
                  count={dailyStats.supplierCount}
                  value="Directory Active"
                  tone="slate"
                  icon={Truck}
                  onClick={() => navigate("/suppliers")}
                />
              </div>
            </div>
          </div>

          {/* Right Action Sidebars (4 Columns on LG) */}
          <div className="lg:col-span-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 gap-3">
            {/* Sidebar 1: Letter Shortcuts A - J */}
            <div className="rounded-xl border border-slate-300 dark:border-slate-800 bg-card p-3 shadow-sm space-y-2">
              <span className="text-[11px] font-black tracking-wider uppercase text-slate-600 dark:text-slate-400 block pb-1 border-b border-border">
                Modules Quick Link (A-J)
              </span>
              <div className="space-y-1.5 max-h-[460px] overflow-y-auto pr-1">
                {softwareModules.map((m) => (
                  <SidebarActionButton
                    key={m.letter}
                    letter={m.letter}
                    title={m.title}
                    onClick={() => navigate(m.url)}
                  />
                ))}
              </div>
            </div>

            {/* Sidebar 2: Function Keys F1 - F10 */}
            <div className="rounded-xl border border-slate-300 dark:border-slate-800 bg-card p-3 shadow-sm space-y-2">
              <span className="text-[11px] font-black tracking-wider uppercase text-purple-600 dark:text-purple-400 block pb-1 border-b border-border">
                Function Keys (F1-F10)
              </span>
              <div className="space-y-1.5">
                {softwareModules.map((m) => (
                  <SidebarFunctionButton
                    key={m.fkey}
                    fkey={m.fkey}
                    title={m.title.split(" ")[0] || m.title}
                    onClick={() => navigate(m.url)}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* FOOTER BAR */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-2 px-2 text-xs text-muted-foreground font-semibold">
        <div className="flex items-center gap-2">
          <span className="font-extrabold text-slate-800 dark:text-slate-200">Jewellarify ERP</span>
          <span>• Software Navigation & Daily Transaction Control</span>
        </div>
        <div className="flex items-center gap-4">
          <span>Shortcuts: <kbd className="px-1.5 py-0.5 rounded bg-muted border border-border">1..0</kbd> Modules, <kbd className="px-1.5 py-0.5 rounded bg-muted border border-border">A..J</kbd> Quick Link, <kbd className="px-1.5 py-0.5 rounded bg-muted border border-border">F1..F10</kbd> Function Keys</span>
        </div>
      </div>
    </div>
  );
}

{/* Helper UI Components */}

function SoftwareModuleCard({
  shortcut,
  label,
  count,
  value,
  tone,
  icon: Icon,
  onClick,
}: {
  shortcut: string;
  label: string;
  count: number;
  value: string;
  tone: "sky" | "emerald" | "rose" | "indigo" | "amber" | "purple" | "blue" | "teal" | "slate";
  icon: any;
  onClick: () => void;
}) {
  const badgeStyle = {
    sky: "bg-sky-600 text-white dark:bg-sky-500",
    emerald: "bg-emerald-600 text-white dark:bg-emerald-500",
    rose: "bg-rose-600 text-white dark:bg-rose-500",
    indigo: "bg-indigo-600 text-white dark:bg-indigo-500",
    amber: "bg-amber-600 text-white dark:bg-amber-500",
    purple: "bg-purple-600 text-white dark:bg-purple-500",
    blue: "bg-blue-600 text-white dark:bg-blue-500",
    teal: "bg-teal-600 text-white dark:bg-teal-500",
    slate: "bg-slate-700 text-white dark:bg-slate-600",
  }[tone];

  const hoverStyle = {
    sky: "hover:border-sky-400 hover:bg-sky-500/10",
    emerald: "hover:border-emerald-400 hover:bg-emerald-500/10",
    rose: "hover:border-rose-400 hover:bg-rose-500/10",
    indigo: "hover:border-indigo-400 hover:bg-indigo-500/10",
    amber: "hover:border-amber-400 hover:bg-amber-500/10",
    purple: "hover:border-purple-400 hover:bg-purple-500/10",
    blue: "hover:border-blue-400 hover:bg-blue-500/10",
    teal: "hover:border-teal-400 hover:bg-teal-500/10",
    slate: "hover:border-slate-400 hover:bg-slate-500/10",
  }[tone];

  return (
    <div
      onClick={onClick}
      className={`group flex items-center justify-between gap-3 rounded-lg border border-slate-300 dark:border-slate-800 bg-card p-3 shadow-xs transition-all duration-150 cursor-pointer ${hoverStyle} hover:shadow-md active:scale-[0.99]`}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <span
          className={`grid size-7 place-items-center rounded-md text-xs font-black shrink-0 shadow-xs ${badgeStyle}`}
        >
          {shortcut}
        </span>
        <div className="truncate">
          <div className="flex items-center gap-1.5">
            <Icon className="size-3.5 text-muted-foreground group-hover:text-amber-500 transition-colors" />
            <span className="text-xs font-extrabold text-slate-800 dark:text-slate-200 truncate group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors">
              {label}
            </span>
          </div>
          <span className="text-[11px] font-bold text-muted-foreground num block mt-0.5">
            {value}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <span className="num text-xs font-black px-2 py-0.5 rounded-md bg-muted border border-border text-slate-700 dark:text-slate-300">
          {count}
        </span>
      </div>
    </div>
  );
}

function SidebarActionButton({
  letter,
  title,
  onClick,
}: {
  letter: string;
  title: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-amber-500/60 bg-slate-50/60 dark:bg-slate-900/60 hover:bg-amber-500/10 text-left text-xs font-bold text-slate-800 dark:text-slate-200 transition-all hover:text-amber-600 dark:hover:text-amber-400 cursor-pointer group"
    >
      <span className="size-5 grid place-items-center rounded bg-slate-800 dark:bg-slate-950 text-amber-400 text-[11px] font-black shrink-0 shadow-2xs group-hover:bg-amber-500 group-hover:text-white transition-colors">
        {letter}
      </span>
      <span className="truncate">{title}</span>
    </button>
  );
}

function SidebarFunctionButton({
  fkey,
  title,
  onClick,
}: {
  fkey: string;
  title: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border border-purple-200/70 dark:border-purple-900/50 hover:border-purple-500/70 bg-purple-50/40 dark:bg-purple-950/30 hover:bg-purple-500/10 text-left text-xs font-extrabold text-slate-800 dark:text-slate-200 transition-all hover:text-purple-600 dark:hover:text-purple-300 cursor-pointer group"
    >
      <span className="truncate">{title}</span>
      <span className="px-1.5 py-0.5 rounded bg-purple-600 text-white text-[10px] font-black shrink-0 shadow-2xs group-hover:bg-purple-700">
        {fkey}
      </span>
    </button>
  );
}
