import React, { useState, useEffect, useMemo } from "react";
import { formatDateDDMMYYYY } from "@/lib/dateFormat";
import {
  Search,
  Download,
  Printer,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Eye,
  BookOpen,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { getUniversalLedgerApi, reconcileUniversalLedgerApi } from "../../lib/api";

interface UniversalLedgerProps {
  module?: string;
  partyId?: string;
  partyName?: string;
  productId?: string;
  title?: string;
  subtitle?: string;
  hideHeader?: boolean;
  hideStats?: boolean;
}

export const UniversalLedger: React.FC<UniversalLedgerProps> = ({
  module = "ALL",
  partyId,
  partyName,
  productId,
  title = "Universal Live Ledger",
  subtitle = "Single Source of Historical Transaction Truth & Live Audit Trail",
  hideHeader = false,
  hideStats = false,
}) => {
  const [entries, setEntries] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [search, setSearch] = useState<string>("");
  const [selectedModule, setSelectedModule] = useState<string>(module);
  const [selectedTxType, setSelectedTxType] = useState<string>("ALL");
  const [dateRange, setDateRange] = useState<string>("THIS_MONTH");
  const [startDate, setStartDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");
  const [selectedEntry, setSelectedEntry] = useState<any | null>(null);

  // 15 lines per page pagination state
  const PAGE_SIZE = 15;
  const [currentPage, setCurrentPage] = useState<number>(1);

  // Reconciliation State
  const [reconcileData, setReconcileData] = useState<any | null>(null);
  const [reconciling, setReconciling] = useState<boolean>(false);

  const fetchLedgerData = async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = {
        module: selectedModule,
      };
      if (selectedTxType !== "ALL") params["transactionType"] = selectedTxType;
      if (partyId) params["partyId"] = partyId;
      if (partyName) params["partyName"] = partyName;
      if (productId) params["productId"] = productId;
      if (search) params["search"] = search;
      if (startDate) params["startDate"] = startDate;
      if (endDate) params["endDate"] = endDate;

      const res = await getUniversalLedgerApi(params);
      if (res && Array.isArray(res.entries)) {
        setEntries(res.entries);
      } else {
        setEntries([]);
      }
    } catch (err) {
      console.error("Failed to load universal ledger:", err);
      setEntries([]);
    } finally {
      setLoading(false);
    }
  };

  const handleReconcile = async () => {
    setReconciling(true);
    try {
      const mod = selectedModule !== "ALL" ? selectedModule : "INVENTORY";
      const target = partyId || productId || undefined;
      const res = await reconcileUniversalLedgerApi(mod, target);
      setReconcileData(res);
      window.dispatchEvent(new CustomEvent("ledger-updated"));
    } catch (err) {
      console.error("Reconciliation failed:", err);
    } finally {
      setReconciling(false);
    }
  };

  useEffect(() => {
    fetchLedgerData();
  }, [selectedModule, selectedTxType, search, startDate, endDate, partyId, partyName, productId]);

  // Handle Date Range Presets
  const handleDatePresetChange = (preset: string) => {
    setDateRange(preset);
    const today = new Date();
    const formatDate = (d: Date): string => d.toISOString().split("T")[0] || "";

    if (preset === "TODAY") {
      setStartDate(formatDate(today));
      setEndDate(formatDate(today));
    } else if (preset === "YESTERDAY") {
      const yest = new Date(today);
      yest.setDate(yest.getDate() - 1);
      setStartDate(formatDate(yest));
      setEndDate(formatDate(yest));
    } else if (preset === "THIS_WEEK") {
      const first = new Date(today.setDate(today.getDate() - today.getDay()));
      setStartDate(formatDate(first));
      setEndDate(formatDate(new Date()));
    } else if (preset === "THIS_MONTH") {
      const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
      setStartDate(formatDate(firstDay));
      setEndDate(formatDate(new Date()));
    } else if (preset === "ALL") {
      setStartDate("");
      setEndDate("");
    }
  };

  // Summaries calculation from LIVE fetched records only
  const summaryStats = useMemo(() => {
    let totalInQty = 0;
    let totalOutQty = 0;
    let totalInWeight = 0;
    let totalOutWeight = 0;
    let totalDebit = 0;
    let totalCredit = 0;

    entries.forEach((e) => {
      totalInQty += Number(e.inQuantity || 0);
      totalOutQty += Number(e.outQuantity || 0);
      totalDebit += Number(e.debitAmount || 0);
      totalCredit += Number(e.creditAmount || 0);

      // In overall views, intermediate stage handovers/receipts and in-process additions/deductions are internal WIP movements.
      // External / Vault inventory flow is accurately measured by actual issues and restocks:
      const isInternalWip = (selectedTxType === "ALL") && ["STAGE_HANDOVER", "STAGE_RECEIPT", "METAL_ADDED", "METAL_DEDUCTED"].includes(e.transactionType);
      if (!isInternalWip) {
        totalInWeight += Number(e.inWeight || e.inFineWeight || 0);
        totalOutWeight += Number(e.outWeight || e.outFineWeight || 0);
      }
    });

    return {
      totalTransactions: entries.length,
      netQty: totalInQty - totalOutQty,
      netWeight: Math.round((totalInWeight - totalOutWeight) * 1000) / 1000,
      netAmount: Math.round((totalDebit - totalCredit) * 100) / 100,
      totalInWeight: Math.round(totalInWeight * 1000) / 1000,
      totalOutWeight: Math.round(totalOutWeight * 1000) / 1000,
      totalDebit: Math.round(totalDebit * 100) / 100,
      totalCredit: Math.round(totalCredit * 100) / 100,
    };
  }, [entries, selectedTxType]);

  // Export CSV
  const exportToCSV = () => {
    if (entries.length === 0) return;
    const headers = [
      "Date",
      "Tx ID",
      "Module",
      "Type",
      "Reference",
      "Party",
      "Product",
      "In Qty",
      "Out Qty",
      "In Weight (g)",
      "Out Weight (g)",
      "Debit (₹)",
      "Credit (₹)",
      "Performed By",
      "Remarks",
    ];

    const rows = entries.map((e) => [
      e.dateStr || new Date(e.transactionDate).toLocaleDateString("en-IN"),
      e.transactionId,
      e.module,
      e.transactionType,
      e.referenceNumber || e.referenceId,
      e.partyName || "-",
      e.productName || "-",
      e.inQuantity || 0,
      e.outQuantity || 0,
      e.inWeight || e.inFineWeight || 0,
      e.outWeight || e.outFineWeight || 0,
      e.debitAmount || 0,
      e.creditAmount || 0,
      e.performedBy || "Admin",
      `"${(e.remarks || "").replace(/"/g, '""')}"`,
    ]);

    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Universal_Ledger_${new Date().toISOString().split("T")[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handlePrintStatement = () => {
    const rowsHtml = (entries || [])
      .map(
        (e: any) => `
        <tr>
          <td>${formatDateDDMMYYYY(e.date || e.createdAt)}</td>
          <td style="font-family:monospace; font-weight:700;">${e.referenceNumber || e.referenceId || e.transactionId || e.referenceNo || "—"}</td>
          <td>${e.partyName ? `<b>${e.partyName}</b> · ` : ""}${e.details || e.productName || e.description || e.transactionType || "Entry"}</td>
          <td style="text-align:right; font-family:monospace;">${Number(e.debitAmount || 0) > 0 ? Number(e.debitAmount).toFixed(2) : "—"}</td>
          <td style="text-align:right; font-family:monospace;">${Number(e.creditAmount || 0) > 0 ? Number(e.creditAmount).toFixed(2) : "—"}</td>
          <td style="text-align:right; font-family:monospace;">${Number(e.inWeight || e.inFineWeight || 0) > 0 ? Number(e.inWeight || e.inFineWeight).toFixed(3) : "—"}</td>
          <td style="text-align:right; font-family:monospace;">${Number(e.outWeight || e.outFineWeight || 0) > 0 ? Number(e.outWeight || e.outFineWeight).toFixed(3) : "—"}</td>
        </tr>`
      )
      .join("");

    const html = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>Account Statement - General Ledger</title>
          <style>
            @page { size: A4 portrait; margin: 10mm; }
            * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
            body { font-family: 'Segoe UI', Arial, sans-serif; font-size: 11px; color: #0f172a; margin: 0; padding: 0; }
            .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #0f172a; padding-bottom: 8px; margin-bottom: 10px; }
            .title { font-size: 16px; font-weight: 900; text-transform: uppercase; }
            table { width: 100%; border-collapse: collapse; font-size: 10.5px; }
            th, td { border: 1px solid #cbd5e1; padding: 5px 6px; }
            th { background: #0f172a; color: #fff; font-weight: 800; text-transform: uppercase; font-size: 9.5px; }
          </style>
        </head>
        <body>
          <div class="header">
            <div>
              <div class="title">ANKIT JEWELLERS — ACCOUNT STATEMENT</div>
              <div><strong>Account:</strong> Accounts &amp; General Ledger</div>
            </div>
            <div><strong>Date:</strong> ${formatDateDDMMYYYY(new Date())}</div>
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
              ${rowsHtml || `<tr><td colspan="7" style="text-align:center; padding:16px;">No entries found.</td></tr>`}
            </tbody>
          </table>
        </body>
      </html>
    `;

    let iframe = document.getElementById("print-universal-ledger-frame") as HTMLIFrameElement | null;
    if (!iframe) {
      iframe = document.createElement("iframe");
      iframe.id = "print-universal-ledger-frame";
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

  return (
    <div className="space-y-4">
      {/* Top Header & Title */}
      {!hideHeader && (
        <div className="bg-card border border-border/80 rounded-xl p-4 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="p-2 bg-amber-500/10 border border-amber-500/30 rounded-xl text-amber-600 dark:text-amber-400">
                <BookOpen className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-base font-bold text-foreground tracking-tight">{title}</h2>
                {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleReconcile}
              disabled={reconciling}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-500/10 hover:bg-amber-500/20 text-amber-800 dark:text-amber-300 border border-amber-500/30 font-bold text-xs rounded-lg shadow-2xs transition-all disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${reconciling ? "animate-spin" : ""}`} />
              {reconciling ? "Reconciling..." : "Run Reconciliation"}
            </button>

            <button
              onClick={exportToCSV}
              disabled={entries.length === 0}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 border border-emerald-500/30 font-bold text-xs rounded-lg shadow-2xs transition-all disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              Export CSV
            </button>

            <button
              onClick={handlePrintStatement}
              disabled={entries.length === 0}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-muted/60 hover:bg-muted text-foreground border border-border font-semibold text-xs rounded-lg shadow-2xs transition-all disabled:opacity-50"
            >
              <Printer className="w-3.5 h-3.5 text-muted-foreground" />
              Print
            </button>
          </div>
        </div>
      )}

      {/* Reconciliation Alert Card (If Run) */}
      {reconcileData && (
        <div
          className={`p-4 rounded-xl border ${
            reconcileData.reconciled
              ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-900 dark:text-emerald-200"
              : "bg-rose-500/10 border-rose-500/30 text-rose-900 dark:text-rose-200"
          } shadow-2xs transition-all`}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              {reconcileData.reconciled ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <AlertTriangle className="w-5 h-5 text-rose-600 dark:text-rose-400" />
              )}
              <div>
                <h4 className="font-bold text-xs">
                  {reconcileData.reconciled ? "RECONCILED 100% OK" : "RECONCILIATION DISCREPANCY DETECTED"}
                </h4>
                <p className="text-[11px] opacity-85 mt-0.5">{reconcileData.details}</p>
              </div>
            </div>
            <div className="text-right text-xs space-y-0.5 font-mono">
              <div>Live DB: <span className="font-bold">{reconcileData.liveBalance}</span></div>
              <div>Ledger: <span className="font-bold">{reconcileData.ledgerBalance}</span></div>
              <div>Diff: <span className="font-bold">{reconcileData.variance}</span></div>
            </div>
          </div>
        </div>
      )}

      {/* Live Summary Cards */}
      {!hideStats && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="bg-card border border-border/80 p-3.5 rounded-xl shadow-2xs">
            <div className="text-[10px] font-black text-muted-foreground uppercase tracking-wider">Total Transactions</div>
            <div className="text-xl font-black text-foreground mt-1">{summaryStats.totalTransactions}</div>
            <div className="text-[11px] text-muted-foreground mt-1">Logged persisted events</div>
          </div>

          <div className="bg-card border border-border/80 p-3.5 rounded-xl shadow-2xs">
            <div className="text-[10px] font-black text-muted-foreground uppercase tracking-wider">Net Weight Flow</div>
            <div className={`text-xl font-black mt-1 ${summaryStats.netWeight >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}>
              {summaryStats.netWeight > 0 ? `+${summaryStats.netWeight}` : summaryStats.netWeight} g
            </div>
            <div className="text-[11px] font-medium text-muted-foreground mt-1 flex justify-between font-mono">
              <span>In: {summaryStats.totalInWeight}g</span>
              <span>Out: {summaryStats.totalOutWeight}g</span>
            </div>
          </div>

          <div className="bg-card border border-border/80 p-3.5 rounded-xl shadow-2xs">
            <div className="text-[10px] font-black text-muted-foreground uppercase tracking-wider">Net Quantity Flow</div>
            <div className="text-xl font-black text-blue-600 dark:text-blue-400 mt-1">
              {summaryStats.netQty > 0 ? `+${summaryStats.netQty}` : summaryStats.netQty} Pcs
            </div>
            <div className="text-[11px] text-muted-foreground mt-1">Live stock count net delta</div>
          </div>

          <div className="bg-card border border-border/80 p-3.5 rounded-xl shadow-2xs">
            <div className="text-[10px] font-black text-muted-foreground uppercase tracking-wider">Financial Net Balance</div>
            <div className={`text-xl font-black mt-1 ${summaryStats.netAmount >= 0 ? "text-amber-600 dark:text-amber-400" : "text-rose-600 dark:text-rose-400"}`}>
              ₹{summaryStats.netAmount.toLocaleString("en-IN")}
            </div>
            <div className="text-[11px] font-medium text-muted-foreground mt-1 flex justify-between font-mono">
              <span>Dr: ₹{summaryStats.totalDebit.toLocaleString("en-IN")}</span>
              <span>Cr: ₹{summaryStats.totalCredit.toLocaleString("en-IN")}</span>
            </div>
          </div>
        </div>
      )}

      {/* Filter Controls Bar */}
      <div className="bg-card border border-border/80 p-3 rounded-xl shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[280px]">
          {/* Search Box */}
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search Invoice, Party, SKU, Reference..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-background border border-border text-foreground placeholder:text-muted-foreground/60 text-xs font-medium pl-8 pr-3 py-1.5 rounded-lg focus:outline-none focus:ring-1 focus:ring-amber-500/40 focus:border-amber-500 transition-all shadow-2xs"
            />
          </div>

          {/* Module Selector */}
          <select
            value={selectedModule}
            onChange={(e) => setSelectedModule(e.target.value)}
            className="bg-background border border-border text-foreground text-xs font-semibold px-2.5 py-1.5 rounded-lg focus:outline-none focus:ring-1 focus:ring-amber-500/40 transition-all shadow-2xs"
          >
            <option value="ALL">All Modules</option>
            <option value="INVENTORY">Inventory</option>
            <option value="CUSTOMER">Customer Khata</option>
            <option value="SUPPLIER">Supplier Khata</option>
            <option value="KARIGAR">Karigar Khata</option>
            <option value="SALES">Sales</option>
            <option value="PURCHASE">Purchase</option>
            <option value="EXPENSE">Expenses</option>
            <option value="PRODUCTION">Production</option>
            <option value="MELTING">Melting</option>
          </select>

          {/* Transaction Type Filter */}
          <select
            value={selectedTxType}
            onChange={(e) => setSelectedTxType(e.target.value)}
            className="bg-background border border-border text-foreground text-xs font-semibold px-2.5 py-1.5 rounded-lg focus:outline-none focus:ring-1 focus:ring-amber-500/40 transition-all shadow-2xs"
          >
            <option value="ALL">All Transaction Types</option>
            <option value="PURCHASE">Purchase</option>
            <option value="SALE">Sale</option>
            <option value="KARIGAR_ISSUE">Karigar Issue</option>
            <option value="KARIGAR_RETURN">Karigar Return</option>
            <option value="STOCK_TRANSFER">Stock Transfer</option>
            <option value="STOCK_ADJUSTMENT">Stock Adjustment</option>
            <option value="JAMA">Jama (Credit Payment)</option>
            <option value="DIYA">Diya (Debit Payment)</option>
            <option value="EXPENSE">Expense</option>
          </select>

          {/* Date Range Selector */}
          <select
            value={dateRange}
            onChange={(e) => handleDatePresetChange(e.target.value)}
            className="bg-background border border-border text-foreground text-xs font-semibold px-2.5 py-1.5 rounded-lg focus:outline-none focus:ring-1 focus:ring-amber-500/40 transition-all shadow-2xs"
          >
            <option value="ALL">All Dates</option>
            <option value="TODAY">Today</option>
            <option value="YESTERDAY">Yesterday</option>
            <option value="THIS_WEEK">This Week</option>
            <option value="THIS_MONTH">This Month</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {hideHeader && (
            <>
              <button
                onClick={handleReconcile}
                disabled={reconciling}
                className="flex items-center gap-1 px-2.5 py-1.5 bg-amber-500/10 hover:bg-amber-500/20 text-amber-800 dark:text-amber-300 border border-amber-500/30 font-bold text-xs rounded-lg shadow-2xs transition-all disabled:opacity-50"
                title="Run database reconciliation check"
              >
                <RefreshCw className={`w-3 h-3 ${reconciling ? "animate-spin" : ""}`} />
                {reconciling ? "Checking..." : "Reconcile"}
              </button>

              <button
                onClick={exportToCSV}
                disabled={entries.length === 0}
                className="flex items-center gap-1 px-2.5 py-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 border border-emerald-500/30 font-bold text-xs rounded-lg shadow-2xs transition-all disabled:opacity-50"
                title="Export ledger entries as CSV"
              >
                <Download className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                CSV
              </button>

              <button
                onClick={handlePrintStatement}
                disabled={entries.length === 0}
                className="flex items-center gap-1 px-2.5 py-1.5 bg-muted/60 hover:bg-muted text-foreground border border-border/80 font-semibold text-xs rounded-lg shadow-2xs transition-all disabled:opacity-50"
                title="Print Ledger Report"
              >
                <Printer className="w-3 h-3 text-muted-foreground" />
                Print
              </button>
            </>
          )}

          <button
            onClick={fetchLedgerData}
            className="flex items-center gap-1 px-2.5 py-1.5 bg-muted/60 hover:bg-muted text-foreground font-semibold text-xs rounded-lg border border-border/80 shadow-2xs transition-all"
            title="Refresh Live Data"
          >
            <RefreshCw className={`w-3 h-3 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Main Live Ledger Table */}
      <div className="bg-card border border-border/80 rounded-xl overflow-hidden shadow-2xs">
        {loading ? (
          <div className="p-12 text-center text-muted-foreground flex flex-col items-center justify-center">
            <RefreshCw className="w-6 h-6 animate-spin text-amber-500 mb-2.5" />
            <p className="text-xs font-semibold text-foreground">Fetching Live Ledger Records...</p>
          </div>
        ) : entries.length === 0 ? (
          <div className="p-12 text-center text-muted-foreground flex flex-col items-center justify-center bg-card">
            <div className="w-12 h-12 bg-muted/80 border border-border/70 rounded-xl flex items-center justify-center mb-3 text-muted-foreground shadow-2xs">
              <BookOpen className="w-5 h-5 text-amber-600 dark:text-amber-400" />
            </div>
            <h3 className="text-sm font-bold text-foreground">No Transactions Found</h3>
            <p className="text-xs text-muted-foreground max-w-md mt-1">
              Transactions performed in billing, inventory, karigar, and purchases will automatically appear in this live ledger.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] font-extrabold tracking-wider border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Tx / Ref No.</th>
                  <th className="py-3 px-4">Module & Type</th>
                  <th className="py-3 px-4">Party / Customer</th>
                  <th className="py-3 px-4">Product / Details</th>
                  <th className="py-3 px-4 text-right">In Qty</th>
                  <th className="py-3 px-4 text-right">Out Qty</th>
                  <th className="py-3 px-4 text-right">In Wt (g)</th>
                  <th className="py-3 px-4 text-right">Out Wt (g)</th>
                  <th className="py-3 px-4 text-right">Debit (₹)</th>
                  <th className="py-3 px-4 text-right">Credit (₹)</th>
                  <th className="py-3 px-4 text-right">Running Bal</th>
                  <th className="py-3 px-4 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80 font-mono text-xs">
                {(() => {
                  const totalPages = Math.ceil(entries.length / PAGE_SIZE) || 1;
                  const safePage = Math.min(currentPage, totalPages);
                  const startIndex = (safePage - 1) * PAGE_SIZE;
                  const paginatedEntries = entries.slice(startIndex, startIndex + PAGE_SIZE);

                  return paginatedEntries.map((item, index) => {
                    const formattedDate = item.dateStr || new Date(item.transactionDate).toLocaleDateString("en-IN");

                    const handlePrintStatement = () => {
    const rowsHtml = (entries || [])
      .map(
        (e: any) => `
        <tr>
          <td>${formatDateDDMMYYYY(e.date || e.createdAt)}</td>
          <td style="font-family:monospace; font-weight:700;">${e.referenceNumber || e.referenceId || e.transactionId || e.referenceNo || "—"}</td>
          <td>${e.partyName ? `<b>${e.partyName}</b> · ` : ""}${e.details || e.productName || e.description || e.transactionType || "Entry"}</td>
          <td style="text-align:right; font-family:monospace;">${Number(e.debitAmount || 0) > 0 ? Number(e.debitAmount).toFixed(2) : "—"}</td>
          <td style="text-align:right; font-family:monospace;">${Number(e.creditAmount || 0) > 0 ? Number(e.creditAmount).toFixed(2) : "—"}</td>
          <td style="text-align:right; font-family:monospace;">${Number(e.inWeight || e.inFineWeight || 0) > 0 ? Number(e.inWeight || e.inFineWeight).toFixed(3) : "—"}</td>
          <td style="text-align:right; font-family:monospace;">${Number(e.outWeight || e.outFineWeight || 0) > 0 ? Number(e.outWeight || e.outFineWeight).toFixed(3) : "—"}</td>
        </tr>`
      )
      .join("");

    const html = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>Account Statement - General Ledger</title>
          <style>
            @page { size: A4 portrait; margin: 10mm; }
            * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
            body { font-family: 'Segoe UI', Arial, sans-serif; font-size: 11px; color: #0f172a; margin: 0; padding: 0; }
            .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #0f172a; padding-bottom: 8px; margin-bottom: 10px; }
            .title { font-size: 16px; font-weight: 900; text-transform: uppercase; }
            table { width: 100%; border-collapse: collapse; font-size: 10.5px; }
            th, td { border: 1px solid #cbd5e1; padding: 5px 6px; }
            th { background: #0f172a; color: #fff; font-weight: 800; text-transform: uppercase; font-size: 9.5px; }
          </style>
        </head>
        <body>
          <div class="header">
            <div>
              <div class="title">ANKIT JEWELLERS — ACCOUNT STATEMENT</div>
              <div><strong>Account:</strong> Accounts &amp; General Ledger</div>
            </div>
            <div><strong>Date:</strong> ${formatDateDDMMYYYY(new Date())}</div>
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
              ${rowsHtml || `<tr><td colspan="7" style="text-align:center; padding:16px;">No entries found.</td></tr>`}
            </tbody>
          </table>
        </body>
      </html>
    `;

    let iframe = document.getElementById("print-universal-ledger-frame") as HTMLIFrameElement | null;
    if (!iframe) {
      iframe = document.createElement("iframe");
      iframe.id = "print-universal-ledger-frame";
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

  return (
                      <tr key={item._id || item.transactionId || index} className="hover:bg-amber-50/30 transition-colors">
                        <td className="py-3 px-4 text-slate-600 font-sans font-medium whitespace-nowrap">{formattedDate}</td>
                        <td className="py-3 px-4 font-bold text-amber-700 whitespace-nowrap">
                          {item.referenceNumber || item.referenceId || item.transactionId}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap font-sans">
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100/70 text-amber-800 border border-amber-200 mr-1.5">
                            {item.module}
                          </span>
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            item.transactionType === "STAGE_HANDOVER"
                              ? "bg-blue-100 text-blue-900 border border-blue-300"
                              : item.transactionType === "STAGE_RECEIPT"
                              ? "bg-indigo-100 text-indigo-900 border border-indigo-300"
                              : item.transactionType === "METAL_ADDED"
                              ? "bg-emerald-100 text-emerald-900 border border-emerald-300"
                              : item.transactionType === "METAL_DEDUCTED"
                              ? "bg-rose-100 text-rose-900 border border-rose-300"
                              : item.transactionType === "VAULT_RESTOCK"
                              ? "bg-purple-100 text-purple-900 border border-purple-300"
                              : "text-slate-800 font-semibold"
                          }`}>
                            {item.transactionType === "STAGE_HANDOVER"
                              ? "Handover (Aage Diya)"
                              : item.transactionType === "STAGE_RECEIPT"
                              ? "Receipt (Prapt Kiya)"
                              : item.transactionType === "METAL_ADDED"
                              ? "Metal Added (+Cr)"
                              : item.transactionType === "METAL_DEDUCTED"
                              ? "Metal Loss/Deducted (-Dr)"
                              : item.transactionType === "VAULT_RESTOCK"
                              ? "Vault Restock"
                              : item.transactionType}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-sans font-semibold text-slate-900 whitespace-nowrap">
                          {item.fromPartyName && item.toPartyName && item.fromPartyName !== item.toPartyName ? (
                            <div className="flex items-center gap-1.5 font-bold">
                              <span className="text-amber-800 dark:text-amber-400">{item.fromPartyName}</span>
                              <span className="text-muted-foreground font-normal text-xs">➔</span>
                              <span className="text-blue-700 dark:text-blue-400">{item.toPartyName}</span>
                            </div>
                          ) : (
                            <span>{item.partyName || item.fromPartyName || item.toPartyName || "—"}</span>
                          )}
                        </td>
                        <td className="py-3 px-4 font-sans text-slate-600 max-w-[320px] truncate" title={item.remarks || item.productName}>
                          {item.remarks || item.productName || "—"}
                        </td>
                        <td className="py-3 px-4 text-right font-bold text-emerald-600 bg-emerald-50/50 rounded-sm">
                          {item.inQuantity ? `+${item.inQuantity}` : "—"}
                        </td>
                        <td className="py-3 px-4 text-right font-bold text-rose-600 bg-rose-50/50 rounded-sm">
                          {item.outQuantity ? `-${item.outQuantity}` : "—"}
                        </td>
                        <td className="py-3 px-4 text-right font-bold text-emerald-600">
                          {item.inWeight || item.inFineWeight ? `+${item.inWeight || item.inFineWeight}g` : "—"}
                        </td>
                        <td className="py-3 px-4 text-right font-bold text-rose-600">
                          {item.outWeight || item.outFineWeight ? `-${item.outWeight || item.outFineWeight}g` : "—"}
                        </td>
                        <td className="py-3 px-4 text-right font-bold text-rose-600">
                          {item.debitAmount ? `₹${item.debitAmount.toLocaleString("en-IN")}` : "—"}
                        </td>
                        <td className="py-3 px-4 text-right font-bold text-emerald-600">
                          {item.creditAmount ? `₹${item.creditAmount.toLocaleString("en-IN")}` : "—"}
                        </td>
                        <td className="py-3 px-4 text-right font-black text-slate-900 whitespace-nowrap bg-slate-50/80">
                          {item.balanceAmount ? `₹${item.balanceAmount.toLocaleString("en-IN")} ${item.balanceType || ""}` : item.balanceWeight ? `${item.balanceWeight}g` : "—"}
                        </td>
                        <td className="py-3 px-4 text-center">
                          <button
                            onClick={() => setSelectedEntry(item)}
                            className="p-1.5 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-lg border border-slate-200 transition-all shadow-2xs"
                            title="View Details"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  });
                })()}
              </tbody>
            </table>
          </div>
        )}

        {/* 15 lines per page pagination */}
        {!loading && entries.length > 0 && (() => {
          const totalPages = Math.ceil(entries.length / PAGE_SIZE) || 1;
          const safePage = Math.min(currentPage, totalPages);
          const startIndex = (safePage - 1) * PAGE_SIZE;

          const handlePrintStatement = () => {
    const rowsHtml = (entries || [])
      .map(
        (e: any) => `
        <tr>
          <td>${formatDateDDMMYYYY(e.date || e.createdAt)}</td>
          <td style="font-family:monospace; font-weight:700;">${e.referenceNumber || e.referenceId || e.transactionId || e.referenceNo || "—"}</td>
          <td>${e.partyName ? `<b>${e.partyName}</b> · ` : ""}${e.details || e.productName || e.description || e.transactionType || "Entry"}</td>
          <td style="text-align:right; font-family:monospace;">${Number(e.debitAmount || 0) > 0 ? Number(e.debitAmount).toFixed(2) : "—"}</td>
          <td style="text-align:right; font-family:monospace;">${Number(e.creditAmount || 0) > 0 ? Number(e.creditAmount).toFixed(2) : "—"}</td>
          <td style="text-align:right; font-family:monospace;">${Number(e.inWeight || e.inFineWeight || 0) > 0 ? Number(e.inWeight || e.inFineWeight).toFixed(3) : "—"}</td>
          <td style="text-align:right; font-family:monospace;">${Number(e.outWeight || e.outFineWeight || 0) > 0 ? Number(e.outWeight || e.outFineWeight).toFixed(3) : "—"}</td>
        </tr>`
      )
      .join("");

    const html = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>Account Statement - General Ledger</title>
          <style>
            @page { size: A4 portrait; margin: 10mm; }
            * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
            body { font-family: 'Segoe UI', Arial, sans-serif; font-size: 11px; color: #0f172a; margin: 0; padding: 0; }
            .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #0f172a; padding-bottom: 8px; margin-bottom: 10px; }
            .title { font-size: 16px; font-weight: 900; text-transform: uppercase; }
            table { width: 100%; border-collapse: collapse; font-size: 10.5px; }
            th, td { border: 1px solid #cbd5e1; padding: 5px 6px; }
            th { background: #0f172a; color: #fff; font-weight: 800; text-transform: uppercase; font-size: 9.5px; }
          </style>
        </head>
        <body>
          <div class="header">
            <div>
              <div class="title">ANKIT JEWELLERS — ACCOUNT STATEMENT</div>
              <div><strong>Account:</strong> Accounts &amp; General Ledger</div>
            </div>
            <div><strong>Date:</strong> ${formatDateDDMMYYYY(new Date())}</div>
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
              ${rowsHtml || `<tr><td colspan="7" style="text-align:center; padding:16px;">No entries found.</td></tr>`}
            </tbody>
          </table>
        </body>
      </html>
    `;

    let iframe = document.getElementById("print-universal-ledger-frame") as HTMLIFrameElement | null;
    if (!iframe) {
      iframe = document.createElement("iframe");
      iframe.id = "print-universal-ledger-frame";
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

  return (
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t border-slate-200 bg-slate-50/50">
              <div className="text-xs text-slate-500 font-semibold">
                Showing <span className="font-bold text-slate-800">{startIndex + 1}</span> to{" "}
                <span className="font-bold text-slate-800">{Math.min(startIndex + PAGE_SIZE, entries.length)}</span> of{" "}
                <span className="font-bold text-slate-800">{entries.length}</span> live transactions (15 per page)
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={safePage <= 1}
                  className="flex items-center gap-1 px-3 py-1.5 text-xs font-bold bg-white hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed text-slate-700 rounded-lg border border-slate-200 shadow-2xs transition-all"
                >
                  <ChevronLeft className="w-3.5 h-3.5" /> Previous
                </button>
                <span className="text-xs font-bold text-slate-700 px-2 py-1 rounded bg-slate-100 border border-slate-200">
                  Page {safePage} of {totalPages}
                </span>
                <button
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={safePage >= totalPages}
                  className="flex items-center gap-1 px-3 py-1.5 text-xs font-bold bg-white hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed text-slate-700 rounded-lg border border-slate-200 shadow-2xs transition-all"
                >
                  Next <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })()}
      </div>

      {/* Transaction Details Modal */}
      {selectedEntry && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-xl w-full p-6 text-slate-800 shadow-2xl relative">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3.5 mb-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Transaction Source Record</h3>
                <p className="text-xs text-slate-500">Tx ID: {selectedEntry.transactionId}</p>
              </div>
              <button
                onClick={() => setSelectedEntry(null)}
                className="text-slate-400 hover:text-slate-700 text-xl font-bold px-2"
              >
                ×
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200/80">
                <div><span className="text-slate-500">Module:</span> <span className="font-bold text-slate-900">{selectedEntry.module}</span></div>
                <div><span className="text-slate-500">Tx Type:</span> <span className="font-bold text-slate-900">{selectedEntry.transactionType}</span></div>
                <div><span className="text-slate-500">Reference #:</span> <span className="font-bold text-amber-700">{selectedEntry.referenceNumber}</span></div>
                <div><span className="text-slate-500">Date:</span> <span className="font-bold text-slate-900">{new Date(selectedEntry.transactionDate).toLocaleString("en-IN")}</span></div>
              </div>

              <div className="space-y-0.5">
                <div className="text-[11px] text-slate-500 font-semibold">Party / Customer:</div>
                <div className="font-bold text-sm text-slate-900">{selectedEntry.partyName || "—"}</div>
              </div>

              {selectedEntry.productName && (
                <div className="space-y-0.5">
                  <div className="text-[11px] text-slate-500 font-semibold">Product / SKU:</div>
                  <div className="font-semibold text-slate-800">{selectedEntry.productName} ({selectedEntry.sku || "N/A"})</div>
                </div>
              )}

              <div className="grid grid-cols-3 gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200/80 text-center font-mono">
                <div>
                  <div className="text-[10px] text-slate-500 uppercase font-bold">Gross Weight</div>
                  <div className="font-bold text-slate-800">{selectedEntry.grossWeight || 0}g</div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500 uppercase font-bold">Net Weight</div>
                  <div className="font-bold text-slate-800">{selectedEntry.netWeight || 0}g</div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500 uppercase font-bold">Fine Weight</div>
                  <div className="font-bold text-amber-700">{selectedEntry.fineWeight || 0}g</div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200/80">
                <div><span className="text-slate-500">Debit (₹):</span> <span className="font-bold text-rose-600">₹{(selectedEntry.debitAmount || 0).toLocaleString("en-IN")}</span></div>
                <div><span className="text-slate-500">Credit (₹):</span> <span className="font-bold text-emerald-600">₹{(selectedEntry.creditAmount || 0).toLocaleString("en-IN")}</span></div>
                <div><span className="text-slate-500">Performed By:</span> <span className="font-semibold text-slate-700">{selectedEntry.performedBy || "Admin"}</span></div>
                <div><span className="text-slate-500">Status:</span> <span className="px-2 py-0.5 text-xs bg-emerald-100 text-emerald-800 border border-emerald-200 rounded font-bold">{selectedEntry.status}</span></div>
              </div>

              {selectedEntry.notes && (
                <div className="text-xs text-slate-600 bg-slate-50 p-3 rounded-xl border border-slate-200/80">
                  <span className="text-slate-500 font-bold block mb-0.5">Notes:</span>
                  {selectedEntry.notes}
                </div>
              )}
            </div>

            <div className="mt-5 flex justify-end">
              <button
                onClick={() => setSelectedEntry(null)}
                className="px-4.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold rounded-xl text-xs border border-slate-200 shadow-2xs"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
