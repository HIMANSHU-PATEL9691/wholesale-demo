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
  Check,
  X,
  Edit2,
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
} from "@/lib/api";
import { inr } from "@/lib/erp-data";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function Dashboard() {
  const navigate = useNavigate();

  // Selected date for daily entries inspection (default: today)
  const todayStr = useMemo(() => new Date().toISOString().split("T")[0] || "", []);
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);

  // User session
  const sessionStr = typeof window !== "undefined" ? localStorage.getItem("aurum_user") : null;
  const user = sessionStr ? JSON.parse(sessionStr) : null;
  const userName = user?.name || "Rakesh Mehta";

  // Opening Cash Balance
  const [openingCash, setOpeningCash] = useState<number>(() => {
    const saved = localStorage.getItem("aurum_opening_cash");
    return saved !== null ? parseFloat(saved) : 29456;
  });
  const [isEditingOpeningCash, setIsEditingOpeningCash] = useState(false);
  const [tempOpeningCash, setTempOpeningCash] = useState<string>(openingCash.toString());

  // Data states
  const [loading, setLoading] = useState(true);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [purchases, setPurchases] = useState<any[]>([]);
  const [ledgerEntries, setLedgerEntries] = useState<any[]>([]);
  const [karigarVouchers, setKarigarVouchers] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [karigars, setKarigars] = useState<any[]>([]);
  const [lots, setLots] = useState<any[]>([]);

  // Fetch data
  const refreshData = useCallback(async () => {
    setLoading(true);
    try {
      const [inv, pur, led, kv, cust, kar, lt] = await Promise.all([
        getInvoicesApi(),
        getPurchaseOrdersApi(),
        getLedgerEntriesApi(),
        getKarigarVouchersApi(),
        getCustomersApi(),
        getKarigarsApi(),
        getLotsApi(),
      ]);

      setInvoices(inv || []);
      setPurchases(pur || []);
      setLedgerEntries(led || []);
      setKarigarVouchers(kv || []);
      setCustomers(cust || []);
      setKarigars(kar || []);
      setLots(lt || []);
    } catch (err) {
      console.error("Error refreshing dashboard data:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshData();
  }, [refreshData]);

  // Handle Opening Cash Save
  const handleSaveOpeningCash = () => {
    const val = parseFloat(tempOpeningCash);
    if (!isNaN(val) && val >= 0) {
      setOpeningCash(val);
      localStorage.setItem("aurum_opening_cash", val.toString());
      setIsEditingOpeningCash(false);
      toast.success(`Opening Cash set to ${inr(val)}`);
    } else {
      toast.error("Please enter a valid amount");
    }
  };

  // Filtered transactions & metrics for actual software features
  const dailyStats = useMemo(() => {
    // 1. Billing POS (Sales Invoices Today)
    const dailySales = invoices.filter((i) => i.createdAt && i.createdAt.startsWith(selectedDate));
    const saleCount = dailySales.length;
    const saleTotal = dailySales.reduce((sum, i) => sum + (i.totalAmount || i.grandTotal || 0), 0);

    // 2. Purchase Orders Today
    const dailyPurchases = purchases.filter((p) => p.createdAt && p.createdAt.startsWith(selectedDate));
    const purchaseCount = dailyPurchases.length;
    const purchaseTotal = dailyPurchases.reduce((sum, p) => sum + (p.totalAmount || p.grandTotal || 0), 0);

    // 3 & 4. Karigars (Metal Issue & Goods Receive Today)
    const dailyKv = karigarVouchers.filter(
      (v) => (v.date && v.date.startsWith(selectedDate)) || (v.createdAt && v.createdAt.startsWith(selectedDate))
    );
    const issueVouchers = dailyKv.filter((v) => v.type === "ISSUE" || v.voucherType === "ISSUE");
    const receiveVouchers = dailyKv.filter((v) => v.type === "RECEIVE" || v.voucherType === "RECEIVE");

    const issueCount = issueVouchers.length;
    const issueTotalGrams = issueVouchers.reduce((sum, v) => sum + (v.pureWeightGrams || v.issueWeight || 0), 0);

    const receiveCount = receiveVouchers.length;
    const receiveTotalGrams = receiveVouchers.reduce((sum, v) => sum + (v.pureWeightGrams || v.receiveWeight || 0), 0);

    // 5 & 6. Accounts Ledger (Jama / Cash In & Diya / Cash Out Today)
    const dailyJama = ledgerEntries.filter((e) => {
      const dateMatch = e.createdAt && e.createdAt.startsWith(selectedDate);
      return dateMatch && (e.voucherType === "Jama" || e.type === "Receipt" || e.creditAmount > 0);
    });
    const jamaCount = dailyJama.length;
    const jamaTotal = dailyJama.reduce((sum, e) => sum + (e.creditAmount || e.amount || 0), 0);

    const dailyDiya = ledgerEntries.filter((e) => {
      const dateMatch = e.createdAt && e.createdAt.startsWith(selectedDate);
      return dateMatch && (e.voucherType === "Diya" || e.type === "Payment" || e.debitAmount > 0);
    });
    const diyaCount = dailyDiya.length;
    const diyaTotal = dailyDiya.reduce((sum, e) => sum + (e.debitAmount || e.amount || 0), 0);

    // 7. Store Expense Vouchers Today
    const dailyExpenses = ledgerEntries.filter(
      (e) => e.createdAt && e.createdAt.startsWith(selectedDate) && e.voucherType === "Expense"
    );
    const expenseCount = dailyExpenses.length;
    const expenseTotal = dailyExpenses.reduce((sum, e) => sum + (e.amount || e.debitAmount || 0), 0);

    // 8. Inventory Vault Stock (Low Stock Alert & Total Lots)
    const lowStockCount = lots.filter((l) => (l.quantity || 0) <= 2).length;
    const lotTotalCount = lots.length;

    // 9. Customers & Khata (Total & Outstanding Balances)
    const customerCount = customers.length;
    const totalReceivables = customers.reduce((sum, c) => sum + (c.balance || c.currentBalance || 0), 0);

    // 10. Suppliers Directory
    const supplierCount = 12; // Active suppliers registered

    // Closing Cash = Opening Cash + Cash Receipts + Cash Sales - Cash Payments - Cash Purchases - Expenses
    const closingCash = openingCash + jamaTotal + saleTotal - diyaTotal - purchaseTotal - expenseTotal;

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
      closingCash,
    };
  }, [invoices, purchases, ledgerEntries, karigarVouchers, lots, customers, selectedDate, openingCash]);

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
      {/* Top ERP Menu Bar - Direct links to Software Modules */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-slate-900 text-slate-100 px-3 py-1.5 shadow-md text-xs font-semibold">
        <div className="flex items-center gap-1.5 overflow-x-auto">
          {softwareModules.map((item) => (
            <Link
              key={item.url}
              to={item.url}
              className="px-2.5 py-1 rounded hover:bg-slate-800 transition-colors text-slate-200 hover:text-amber-400 font-bold tracking-tight shrink-0 flex items-center gap-1"
            >
              <span>{item.title.split(" ")[0]}</span>
              <span className="text-[10px] text-amber-400/80 font-mono">({item.fkey})</span>
            </Link>
          ))}
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <button
            onClick={() => refreshData()}
            className="flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 hover:bg-amber-500/20 text-slate-300 hover:text-amber-300 transition-colors"
          >
            <RefreshCw className={`size-3 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
          <button
            onClick={() => navigate("/login")}
            className="px-2 py-0.5 rounded bg-rose-950/80 hover:bg-rose-900 text-rose-300 transition-colors"
          >
            Exit
          </button>
        </div>
      </div>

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

            {/* Opening Cash & Closing Cash Bar */}
            <div className="flex items-center gap-3 sm:gap-4 flex-wrap">
              {/* Opening Cash */}
              <div className="flex items-center gap-3 rounded-lg border border-sky-300/60 dark:border-sky-800/80 bg-sky-50/70 dark:bg-sky-950/40 px-4 py-2.5 shadow-2xs">
                <div>
                  <span className="text-[10px] font-black tracking-wider text-sky-800 dark:text-sky-300 uppercase block">
                    Opening Cash
                  </span>
                  {isEditingOpeningCash ? (
                    <div className="flex items-center gap-1.5 mt-1">
                      <Input
                        type="number"
                        value={tempOpeningCash}
                        onChange={(e) => setTempOpeningCash(e.target.value)}
                        className="h-7 w-28 text-xs font-extrabold bg-card"
                        autoFocus
                      />
                      <Button size="icon" className="h-7 size-7" onClick={handleSaveOpeningCash}>
                        <Check className="size-3.5" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-7 size-7"
                        onClick={() => setIsEditingOpeningCash(false)}
                      >
                        <X className="size-3.5" />
                      </Button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-lg font-black text-sky-950 dark:text-sky-100 num">
                        {inr(openingCash)}
                      </span>
                      <button
                        onClick={() => {
                          setTempOpeningCash(openingCash.toString());
                          setIsEditingOpeningCash(true);
                        }}
                        className="text-sky-600 hover:text-sky-800 dark:text-sky-400 p-1 rounded hover:bg-sky-200/50"
                        title="Edit Opening Cash"
                      >
                        <Edit2 className="size-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Closing Cash */}
              <div className="flex items-center gap-3 rounded-lg border border-emerald-300/60 dark:border-emerald-800/80 bg-emerald-50/70 dark:bg-emerald-950/40 px-4 py-2.5 shadow-2xs">
                <div>
                  <span className="text-[10px] font-black tracking-wider text-emerald-800 dark:text-emerald-300 uppercase block">
                    Closing Cash
                  </span>
                  <span className="text-lg font-black text-emerald-950 dark:text-emerald-100 num mt-0.5 block">
                    {inr(dailyStats.closingCash)}
                  </span>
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
                  count={dailyStats.lotTotalCount}
                  value={`Low Stock: ${dailyStats.lowStockCount}`}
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
