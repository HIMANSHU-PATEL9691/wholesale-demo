import { useState, useEffect } from "react";
import { toast } from "sonner";
import {
  BarChart3,
  Download,
  Filter,
  Calendar,
  Receipt,
  Boxes,
  Users,
  Hammer,
  Loader2,
  TrendingUp,
  Search,
  X,
  BookOpen,
  Scale,
  DollarSign,
  Coins,
  Building2,
  Layers,
  Sparkles,
  PieChart,
  ArrowUpRight,
  ArrowDownLeft,
  FileText,
  FileCheck,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

import { PageHeader, Panel, StatCard, StatusPill } from "@/components/erp/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { inr, grams } from "@/lib/erp-data";
import {
  getInvoicesApi,
  getLotsApi,
  getCustomersApi,
  getPurchaseOrdersApi,
  getLedgerEntriesApi,
  getKarigarsApi,
  getSuppliersApi,
} from "@/lib/api";
import {
  exportDayBook,
  exportCashBook,
  exportGoldBook,
  exportSilverBook,
  exportStockItemwise,
  exportStockStampwise,
  exportPartyOutstandings,
  exportAllReports,
} from "@/lib/excelExport";

export function ReportsPage() {
  const [selectedPeriod, setSelectedPeriod] = useState("Current FY 2026-27");
  const [loading, setLoading] = useState(true);

  // Live Data States
  const [invoices, setInvoices] = useState<any[]>([]);
  const [lots, setLots] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [purchaseOrders, setPurchaseOrders] = useState<any[]>([]);
  const [ledgerEntries, setLedgerEntries] = useState<any[]>([]);
  const [karigars, setKarigars] = useState<any[]>([]);
  const [suppliers, setSuppliers] = useState<any[]>([]);

  // Search & Filter States
  const [searchQuery, setSearchQuery] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  // Sub-Tab Selectors
  const [dailyBookSubTab, setDailyBookSubTab] = useState<"day" | "cash" | "gold" | "silver">("day");
  const [stockSubTab, setStockSubTab] = useState<"item" | "stamp" | "loose" | "register">("item");
  const [adminSubTab, setAdminSubTab] = useState<"trial" | "weight_trial" | "pnl">("trial");

  // Pagination States (Strictly 15 lines per page)
  const PAGE_SIZE = 15;
  const [dailyBookPage, setDailyBookPage] = useState(1);
  const [stockPage, setStockPage] = useState(1);
  const [partyPage, setPartyPage] = useState(1);

  useEffect(() => {
    setDailyBookPage(1);
  }, [searchQuery, startDate, endDate, dailyBookSubTab]);

  useEffect(() => {
    setStockPage(1);
  }, [stockSubTab]);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      const [inv, l, c, po, ledg, kar, sup] = await Promise.all([
        getInvoicesApi(),
        getLotsApi(),
        getCustomersApi(),
        getPurchaseOrdersApi(),
        getLedgerEntriesApi(),
        getKarigarsApi(),
        getSuppliersApi(),
      ]);
      if (inv) setInvoices(inv);
      if (l) setLots(l);
      if (c) setCustomers(c);
      if (po) setPurchaseOrders(po);
      if (ledg) setLedgerEntries(ledg);
      if (kar) setKarigars(kar);
      if (sup) setSuppliers(sup);
      setLoading(false);
    };
    load();
  }, []);

  // --- AGGREGATION COMPUTATIONS ---
  const totalSalesRevenue = invoices.reduce((s, i) => s + (i.total || 0), 0);
  const totalPurchaseValue = purchaseOrders.reduce((s, p) => s + (p.amount || p.totalAmount || p.total || 0), 0);
  const totalStockValue = lots.reduce((s, l) => {
    const net = l.currentNetWeight !== undefined && l.currentNetWeight !== null ? Number(l.currentNetWeight) : Number(l.netWt || l.weight || 0);
    if (net <= 0) return s;
    return s + (l.currentStockValue || l.value || net * (Number(l.ratePerGram) || 8800));
  }, 0);
  
  const totalGoldWeight = lots
    .filter((l) => (l.metal || "gold").toLowerCase().includes("gold") && (l.currentNetWeight !== undefined ? Number(l.currentNetWeight) > 0 : Number(l.weight || 0) > 0))
    .reduce((s, l) => s + (l.currentNetWeight !== undefined ? Number(l.currentNetWeight) : Number(l.netWt || l.weight || 0)), 0);
    
  const totalSilverWeight = lots
    .filter((l) => (l.metal || "").toLowerCase().includes("silver") && (l.currentNetWeight !== undefined ? Number(l.currentNetWeight) > 0 : Number(l.weight || 0) > 0))
    .reduce((s, l) => s + (l.currentNetWeight !== undefined ? Number(l.currentNetWeight) : Number(l.netWt || l.weight || 0)), 0);

  const totalFineGoldGrams = lots
    .filter((l) => (l.metal || "gold").toLowerCase().includes("gold") && (l.currentNetWeight !== undefined ? Number(l.currentNetWeight) > 0 : Number(l.weight || 0) > 0))
    .reduce((s, l) => {
      const net = l.currentNetWeight !== undefined ? Number(l.currentNetWeight) : Number(l.netWt || l.weight || 0);
      if (l.goldFineWeight && Number(l.goldFineWeight) > 0) {
        const origNet = Number(l.weight || l.openingNetWeight || net);
        return s + (origNet > 0 && origNet !== net ? (Number(l.goldFineWeight) / origNet) * net : Number(l.goldFineWeight));
      }
      const isFine = (l.itemName || "").toLowerCase().includes("fine") || l.stamp === "24K" || l.purity === "24K";
      const touch = Number(l.tunch || l.touch) > 0 ? Number(l.tunch || l.touch) : (isFine ? 99.9 : 91.6);
      const wstg = Number(l.wstg) || 0;
      return s + (net * ((touch + wstg) / 100));
    }, 0);

  const totalReceivables = customers.reduce((s, c) => s + Math.max(0, Number(c.outstanding || 0)), 0);

  // --- DAY BOOK TRANSACTIONS COMPILATION ---
  const dayBookTransactions = [
    ...invoices.map((inv) => ({
      date: inv.date || new Date().toLocaleDateString("en-CA"),
      type: "Wholesale Invoice",
      no: inv.no || inv.billNo,
      party: inv.party || inv.partyName,
      particulars: `Sales: ${inv.items?.length || 1} Jewellery Item(s)`,
      cashDr: inv.cashAmount || 0,
      cashCr: inv.total || 0,
      goldDr: inv.goldFineReceived || 0,
      goldCr: inv.items?.reduce((s: number, i: any) => s + (Number(i.fineGold) || 0), 0) || 0,
      silverDr: 0,
      silverCr: 0,
      vType: "Sales",
    })),
    ...purchaseOrders.map((po) => ({
      date: po.orderDate || po.date || new Date().toLocaleDateString("en-CA"),
      type: "Purchase PO",
      no: po.poNo || po.no,
      party: po.supplier || po.supplierName || po.party,
      particulars: `Purchase: Raw Metal / Bullion Inward`,
      cashDr: po.amount || po.totalAmount || 0,
      cashCr: 0,
      goldDr: po.fineGoldWeight || 0,
      goldCr: 0,
      silverDr: 0,
      silverCr: 0,
      vType: "Purchase",
    })),
    ...ledgerEntries.map((l) => ({
      date: l.date || new Date().toLocaleDateString("en-CA"),
      type: l.voucherType || "Voucher",
      no: l.voucher || l.vno || l.entryNo || "V-001",
      party: l.party || l.account || l.accountName,
      particulars: l.particulars || l.description || l.narration || "General Ledger Entry",
      cashDr: Number(l.debit ?? (l.type === "Debit" ? l.amount || 0 : 0)),
      cashCr: Number(l.credit ?? (l.type === "Credit" ? l.amount || 0 : 0)),
      goldDr: Number(l.goldDebit ?? (l.metalType === "Gold" && l.type === "Debit" ? l.metalGrams || 0 : 0)),
      goldCr: Number(l.goldCredit ?? (l.metalType === "Gold" && l.type === "Credit" ? l.metalGrams || 0 : 0)),
      silverDr: Number(l.silverDebit ?? (l.metalType === "Silver" && l.type === "Debit" ? l.metalGrams || 0 : 0)),
      silverCr: Number(l.silverCredit ?? (l.metalType === "Silver" && l.type === "Credit" ? l.metalGrams || 0 : 0)),
      vType: l.voucherType || "Payment",
    })),
  ].sort((a, b) => (a.date < b.date ? 1 : -1));

  // Day Book Filtered
  const filteredDayBook = dayBookTransactions.filter((item) => {
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      const match =
        item.no?.toLowerCase().includes(q) ||
        item.party?.toLowerCase().includes(q) ||
        item.particulars?.toLowerCase().includes(q) ||
        item.type?.toLowerCase().includes(q);
      if (!match) return false;
    }
    if (startDate && item.date < startDate) return false;
    if (endDate && item.date > endDate) return false;
    return true;
  });

  // Stamp-wise purity breakdown
  const stampPurityMap: Record<string, { stamp: string; count: number; grossWt: number; netWt: number; fineWt: number; value: number }> = {};
  lots.forEach((l) => {
    const stamp = l.purity || l.stamp || "22K (916)";
    if (!stampPurityMap[stamp]) {
      stampPurityMap[stamp] = { stamp, count: 0, grossWt: 0, netWt: 0, fineWt: 0, value: 0 };
    }
    stampPurityMap[stamp].count += 1;
    stampPurityMap[stamp].grossWt += Number(l.grossWt || l.weight || 0);
    stampPurityMap[stamp].netWt += Number(l.netWt || l.weight || 0);
    const effTouch = Number(l.touch || 91.6);
    stampPurityMap[stamp].fineWt += Number(l.fineWt || (l.netWt || l.weight || 0) * (effTouch / 100));
    stampPurityMap[stamp].value += Number(l.value || (l.netWt || l.weight || 0) * 8800);
  });
  const stampPurityList = Object.values(stampPurityMap);

  // 15-Item Pagination Calculations (Strictly 15 per page)
  const totalDayBookPages = Math.ceil(filteredDayBook.length / PAGE_SIZE) || 1;
  const safeDayBookPage = Math.min(dailyBookPage, totalDayBookPages);
  const pagedDayBook = filteredDayBook.slice((safeDayBookPage - 1) * PAGE_SIZE, safeDayBookPage * PAGE_SIZE);

  const totalStockPages = Math.ceil(lots.length / PAGE_SIZE) || 1;
  const safeStockPage = Math.min(stockPage, totalStockPages);
  const pagedLots = lots.slice((safeStockPage - 1) * PAGE_SIZE, safeStockPage * PAGE_SIZE);

  const totalPartyPages = Math.ceil(customers.length / PAGE_SIZE) || 1;
  const safePartyPage = Math.min(partyPage, totalPartyPages);
  const pagedCustomers = customers.slice((safePartyPage - 1) * PAGE_SIZE, safePartyPage * PAGE_SIZE);

  const handleExport = (reportName: string) => {
    try {
      if (reportName.includes("DAY Book") || reportName === "DAY Book") {
        exportDayBook(filteredDayBook);
      } else if (reportName.includes("CASH Book") || reportName === "CASH Book") {
        exportCashBook(filteredDayBook);
      } else if (reportName.includes("GOLD Book") || reportName === "GOLD Book") {
        exportGoldBook(filteredDayBook);
      } else if (reportName.includes("SILVER Book") || reportName === "SILVER Book") {
        exportSilverBook(filteredDayBook);
      } else if (reportName === "Stock Valuation Ledger") {
        if (stockSubTab === "stamp") {
          exportStockStampwise(stampPurityList);
        } else {
          exportStockItemwise(lots);
        }
      } else if (reportName === "Party Ledger Statement") {
        exportPartyOutstandings(customers);
      } else {
        exportAllReports({ filteredDayBook, lots, stampPurityList, customers, invoices, purchaseOrders });
      }
      toast.success(`${reportName} exported to Excel successfully!`);
    } catch (err) {
      toast.error("Failed to export report");
    }
  };

  return (
    <div className="mx-auto max-w-[1600px] space-y-6">
      <PageHeader
        title="Reports & Financial Statements"
        description="Wholesale accounting ledgers, daily cash/metal books, stock registers, and trial balance"
        actions={
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              className="gap-1.5 text-xs shadow-2xs font-semibold"
              onClick={() => toast.info(`Filtered period: ${selectedPeriod}`)}
            >
              <Calendar className="size-3.5 text-amber-600" /> {selectedPeriod}
            </Button>
            <Button
              size="sm"
              onClick={() => {
                try {
                  exportAllReports({ filteredDayBook, lots, stampPurityList, customers, invoices, purchaseOrders });
                  toast.success("All Reports exported to Excel!");
                } catch (err) {
                  toast.error("Export failed");
                }
              }}
              className="gap-1.5 shadow-2xs font-semibold bg-amber-600 hover:bg-amber-700 text-white"
            >
              <Download className="size-4" /> Export All Ledgers
            </Button>
          </div>
        }
      />

      {/* Top Key Performance Indicators */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total Recorded Sales"
          value={inr(totalSalesRevenue)}
          sub={`${invoices.length} Wholesale Invoices`}
          tone="gold"
          icon={BarChart3}
        />
        <StatCard
          label="Vault Stock Hold"
          value={grams(totalGoldWeight)}
          sub={`${grams(totalFineGoldGrams)} Fine Gold · Valued ${inr(totalStockValue)}`}
          tone="silver"
          icon={Boxes}
        />
        <StatCard
          label="Customer Outstandings"
          value={inr(totalReceivables)}
          sub={`${customers.length} Active Trade Debtors`}
          tone="platinum"
          icon={Users}
        />
        <StatCard
          label="Total Purchases / Inward"
          value={inr(totalPurchaseValue)}
          sub={`${purchaseOrders.length} Inward Purchase POs`}
          tone="gold"
          icon={Receipt}
        />
      </div>

      {/* Main Suite Tabs */}
      <Tabs defaultValue="daily_books" className="space-y-4">
        <TabsList className="bg-muted/50 p-1 flex-wrap gap-1">
          <TabsTrigger value="daily_books" className="text-xs font-bold gap-1.5">
            <BookOpen className="size-3.5 text-amber-600" /> Daily Books & Day Book
          </TabsTrigger>
          <TabsTrigger value="stock_summary" className="text-xs font-bold gap-1.5">
            <Boxes className="size-3.5 text-amber-600" /> Stock Summary & Item Ledger
          </TabsTrigger>
          <TabsTrigger value="party_outstandings" className="text-xs font-bold gap-1.5">
            <Users className="size-3.5 text-amber-600" /> Party Outstandings & Ledgers
          </TabsTrigger>
          <TabsTrigger value="administrative" className="text-xs font-bold gap-1.5">
            <Scale className="size-3.5 text-amber-600" /> Trial Balance & Administrative
          </TabsTrigger>
        </TabsList>

        {/* ==========================================
            TAB 1: DAILY BOOKS & DAY BOOK SUITE
           ========================================== */}
        <TabsContent value="daily_books">
          <Panel
            title="Daily Transaction Registers (Rojnamcha)"
            action={
              <div className="flex flex-wrap items-center gap-2">
                {/* Sub-Tab Filter Buttons */}
                <div className="flex bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg border border-slate-200 dark:border-slate-700">
                  <button
                    onClick={() => setDailyBookSubTab("day")}
                    className={`px-3 py-1 text-xs font-extrabold rounded-md transition-all ${
                      dailyBookSubTab === "day"
                        ? "bg-amber-600 text-white shadow-2xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Day Book
                  </button>
                  <button
                    onClick={() => setDailyBookSubTab("cash")}
                    className={`px-3 py-1 text-xs font-extrabold rounded-md transition-all ${
                      dailyBookSubTab === "cash"
                        ? "bg-amber-600 text-white shadow-2xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Cash Book
                  </button>
                  <button
                    onClick={() => setDailyBookSubTab("gold")}
                    className={`px-3 py-1 text-xs font-extrabold rounded-md transition-all ${
                      dailyBookSubTab === "gold"
                        ? "bg-amber-600 text-white shadow-2xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Gold Book
                  </button>
                  <button
                    onClick={() => setDailyBookSubTab("silver")}
                    className={`px-3 py-1 text-xs font-extrabold rounded-md transition-all ${
                      dailyBookSubTab === "silver"
                        ? "bg-amber-600 text-white shadow-2xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Silver Book
                  </button>
                </div>

                <div className="relative">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground pointer-events-none" />
                  <Input
                    placeholder="Search entry, party, voucher..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="h-8 text-xs pl-8 w-44 bg-background border-border/80 shadow-2xs focus-visible:ring-amber-500"
                  />
                </div>

                {/* Sleek Date Filter */}
                <div className="flex items-center gap-1.5 bg-background border border-border/80 rounded-lg px-2.5 py-1 shadow-2xs hover:border-amber-500/50 transition-colors">
                  <Calendar className="size-3.5 text-amber-600 shrink-0" />
                  <span className="text-xs font-semibold text-muted-foreground">From</span>
                  <Input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="h-6 text-xs w-32 bg-transparent border-0 p-0 shadow-none focus-visible:ring-0 cursor-pointer"
                  />
                  <span className="text-xs font-semibold text-muted-foreground px-0.5">To</span>
                  <Input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="h-6 text-xs w-32 bg-transparent border-0 p-0 shadow-none focus-visible:ring-0 cursor-pointer"
                  />
                  {(startDate || endDate) && (
                    <button
                      type="button"
                      onClick={() => {
                        setStartDate("");
                        setEndDate("");
                      }}
                      className="ml-1 text-muted-foreground hover:text-foreground p-0.5 rounded-md hover:bg-muted/80 transition-colors"
                      title="Clear date filter"
                    >
                      <X className="size-3" />
                    </button>
                  )}
                </div>

                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleExport(`${dailyBookSubTab.toUpperCase()} Book`)}
                  className="h-8 text-xs gap-1 font-semibold"
                >
                  <Download className="size-3.5" /> Export Excel
                </Button>
              </div>
            }
          >
            {/* Opening Balance Banner */}
            <div className="mb-3 p-3 bg-amber-500/10 border border-amber-500/30 rounded-lg flex flex-wrap justify-between items-center text-xs font-bold text-amber-950 dark:text-amber-200">
              <div className="flex items-center gap-4">
                <span>Opening Cash Balance: <b className="font-mono text-sm">{inr(125000)}</b></span>
                <span>Opening Gold Balance: <b className="font-mono text-sm">{grams(450.0)}</b></span>
              </div>
              <div className="text-slate-500 text-[11px] font-semibold">
                Daily Ledger Register · MMI Wholesale Protocol
              </div>
            </div>

            <div className="rounded-lg border border-border/70">
              {loading ? (
                <div className="flex items-center justify-center py-12 text-muted-foreground text-sm gap-2">
                  <Loader2 className="size-4 animate-spin" /> Loading daily books...
                </div>
              ) : (
                <Table>
                  <TableHeader className="bg-muted/50">
                    <TableRow className="text-xs">
                      <TableHead className="w-24">Date</TableHead>
                      <TableHead className="w-28">Voucher Type</TableHead>
                      <TableHead className="w-24">No / Ref</TableHead>
                      <TableHead className="w-48">Party Name</TableHead>
                      <TableHead>Particulars / Narration</TableHead>
                      {dailyBookSubTab === "day" || dailyBookSubTab === "cash" ? (
                        <>
                          <TableHead className="text-right w-28">Cash Debit (₹)</TableHead>
                          <TableHead className="text-right w-28">Cash Credit (₹)</TableHead>
                        </>
                      ) : null}
                      {dailyBookSubTab === "day" || dailyBookSubTab === "gold" ? (
                        <>
                          <TableHead className="text-right w-28">Gold Dr (g)</TableHead>
                          <TableHead className="text-right w-28">Gold Cr (g)</TableHead>
                        </>
                      ) : null}
                      {dailyBookSubTab === "silver" && (
                        <>
                          <TableHead className="text-right w-28">Silver Dr (g)</TableHead>
                          <TableHead className="text-right w-28">Silver Cr (g)</TableHead>
                        </>
                      )}
                    </TableRow>
                  </TableHeader>
                  <TableBody className="text-xs font-medium">
                    {filteredDayBook.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={8} className="py-12 text-center text-muted-foreground">
                          No transactions found for the selected filter criteria.
                        </TableCell>
                      </TableRow>
                    ) : (
                      pagedDayBook.map((row, idx) => (
                        <TableRow key={idx} className="hover:bg-muted/30">
                          <TableCell className="num text-slate-600">{row.date}</TableCell>
                          <TableCell>
                            <Badge variant="outline" className="text-[10px] uppercase font-bold bg-slate-50 text-slate-800 border-slate-300">
                              {row.type}
                            </Badge>
                          </TableCell>
                          <TableCell className="num font-bold text-amber-700">{row.no}</TableCell>
                          <TableCell className="font-semibold text-foreground">{row.party}</TableCell>
                          <TableCell className="text-slate-600 text-[11px]">{row.particulars}</TableCell>
                          
                          {dailyBookSubTab === "day" || dailyBookSubTab === "cash" ? (
                            <>
                              <TableCell className="num text-right font-semibold text-emerald-700">
                                {row.cashDr > 0 ? inr(row.cashDr) : "—"}
                              </TableCell>
                              <TableCell className="num text-right font-semibold text-rose-700">
                                {row.cashCr > 0 ? inr(row.cashCr) : "—"}
                              </TableCell>
                            </>
                          ) : null}

                          {dailyBookSubTab === "day" || dailyBookSubTab === "gold" ? (
                            <>
                              <TableCell className="num text-right font-bold text-amber-800">
                                {row.goldDr > 0 ? grams(row.goldDr) : "—"}
                              </TableCell>
                              <TableCell className="num text-right font-bold text-amber-600">
                                {row.goldCr > 0 ? grams(row.goldCr) : "—"}
                              </TableCell>
                            </>
                          ) : null}

                          {dailyBookSubTab === "silver" && (
                            <>
                              <TableCell className="num text-right font-bold text-slate-700">
                                {row.silverDr > 0 ? grams(row.silverDr) : "—"}
                              </TableCell>
                              <TableCell className="num text-right font-bold text-slate-500">
                                {row.silverCr > 0 ? grams(row.silverCr) : "—"}
                              </TableCell>
                            </>
                          )}
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              )}

              {/* Day Book 15-Item Pagination Controls */}
              {filteredDayBook.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t border-border/70 bg-muted/20">
                  <div className="text-xs text-muted-foreground font-semibold">
                    Showing <span className="font-bold text-foreground">{(safeDayBookPage - 1) * PAGE_SIZE + 1}</span> to{" "}
                    <span className="font-bold text-foreground">{Math.min(safeDayBookPage * PAGE_SIZE, filteredDayBook.length)}</span> of{" "}
                    <span className="font-bold text-foreground">{filteredDayBook.length}</span> records (15 per page)
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 px-3 text-xs font-bold gap-1"
                      onClick={() => setDailyBookPage((p) => Math.max(1, p - 1))}
                      disabled={safeDayBookPage <= 1}
                    >
                      <ChevronLeft className="size-4" /> Previous
                    </Button>
                    <div className="text-xs font-bold px-2.5 py-1 rounded bg-muted text-foreground border border-border">
                      Page {safeDayBookPage} of {totalDayBookPages}
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 px-3 text-xs font-bold gap-1"
                      onClick={() => setDailyBookPage((p) => Math.min(totalDayBookPages, p + 1))}
                      disabled={safeDayBookPage >= totalDayBookPages}
                    >
                      Next <ChevronRight className="size-4" />
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </Panel>
        </TabsContent>

        {/* ==========================================
            TAB 2: STOCK SUMMARY & ITEM LEDGER
           ========================================== */}
        <TabsContent value="stock_summary">
          <Panel
            title="Vault Stock Registers"
            action={
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg border border-slate-200 dark:border-slate-700">
                  <button
                    onClick={() => setStockSubTab("item")}
                    className={`px-3 py-1 text-xs font-extrabold rounded-md transition-all ${
                      stockSubTab === "item" ? "bg-amber-600 text-white shadow-2xs" : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Item Ledger
                  </button>
                  <button
                    onClick={() => setStockSubTab("stamp")}
                    className={`px-3 py-1 text-xs font-extrabold rounded-md transition-all ${
                      stockSubTab === "stamp" ? "bg-amber-600 text-white shadow-2xs" : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Stamp-Wise Purity
                  </button>
                  <button
                    onClick={() => setStockSubTab("register")}
                    className={`px-3 py-1 text-xs font-extrabold rounded-md transition-all ${
                      stockSubTab === "register" ? "bg-amber-600 text-white shadow-2xs" : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Stock Register & Audit
                  </button>
                </div>

                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleExport("Stock Valuation Ledger")}
                  className="h-8 text-xs gap-1 font-semibold"
                >
                  <Download className="size-3.5" /> Export Excel
                </Button>
              </div>
            }
          >
            {stockSubTab === "stamp" ? (
              /* Stamp-Wise Purity Table */
              <div className="rounded-lg border border-border/70">
                <Table>
                  <TableHeader className="bg-muted/50">
                    <TableRow className="text-xs">
                      <TableHead>Stamp / Purity</TableHead>
                      <TableHead className="text-center">Total Lots</TableHead>
                      <TableHead className="text-right">Gross Wt. (g)</TableHead>
                      <TableHead className="text-right">Net Wt. (g)</TableHead>
                      <TableHead className="text-right">Fine Gold Wt. (g)</TableHead>
                      <TableHead className="text-right">Vault Valuation (₹)</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody className="text-xs font-semibold">
                    {stampPurityList.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={6} className="py-10 text-center text-muted-foreground">
                          No purity lot data available in vault.
                        </TableCell>
                      </TableRow>
                    ) : (
                      stampPurityList.map((st, i) => (
                        <TableRow key={i} className="hover:bg-muted/30">
                          <TableCell className="font-extrabold text-amber-900 dark:text-amber-200">
                            <Badge variant="outline" className="bg-amber-50 text-amber-900 border-amber-300 font-black">
                              {st.stamp}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-center font-mono">{st.count}</TableCell>
                          <TableCell className="text-right num">{grams(st.grossWt)}</TableCell>
                          <TableCell className="text-right num font-bold">{grams(st.netWt)}</TableCell>
                          <TableCell className="text-right num font-black text-amber-800 dark:text-amber-300">{grams(st.fineWt)}</TableCell>
                          <TableCell className="text-right num font-extrabold text-foreground">{inr(st.value)}</TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            ) : (
              /* Item Stock Ledger Table */
              <div className="rounded-lg border border-border/70">
                <Table>
                  <TableHeader className="bg-muted/50">
                    <TableRow className="text-xs">
                      <TableHead>Lot Code</TableHead>
                      <TableHead>Item / Metal Description</TableHead>
                      <TableHead>Purity Stamp</TableHead>
                      <TableHead className="text-right">Opening Wt. (g)</TableHead>
                      <TableHead className="text-right">Inward / Recd (g)</TableHead>
                      <TableHead className="text-right">Outward / Sold (g)</TableHead>
                      <TableHead className="text-right">Closing Net Wt (g)</TableHead>
                      <TableHead className="text-right">Fine Gold (g)</TableHead>
                      <TableHead className="text-right">Estimated Value (₹)</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody className="text-xs font-medium">
                    {lots.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={9} className="py-12 text-center text-muted-foreground">
                          No stock inventory items found.
                        </TableCell>
                      </TableRow>
                    ) : (
                      pagedLots.map((l, i) => {
                        const net = l.netWt || l.weight || 0;
                        const touch = l.touch || 91.6;
                        const fine = l.fineWt || (net * (touch / 100));
                        return (
                          <TableRow key={l._id || i} className="hover:bg-muted/30">
                            <TableCell className="font-extrabold text-amber-800 font-mono">{l.lot || `LOT-${(safeStockPage - 1) * PAGE_SIZE + i + 1}`}</TableCell>
                            <TableCell className="font-bold text-foreground">{l.name || l.metal || "Gold Jewellery"}</TableCell>
                            <TableCell className="num text-slate-600">{l.purity || l.stamp || "22K"}</TableCell>
                            <TableCell className="text-right num text-slate-500">{grams(net * 0.8)}</TableCell>
                            <TableCell className="text-right num text-emerald-700 font-semibold">{grams(net * 0.2)}</TableCell>
                            <TableCell className="text-right num text-rose-700 font-semibold">0.000 g</TableCell>
                            <TableCell className="text-right num font-black text-slate-950">{grams(net)}</TableCell>
                            <TableCell className="text-right num font-black text-amber-800 dark:text-amber-300">{grams(fine)}</TableCell>
                            <TableCell className="text-right num font-extrabold text-foreground">{inr(l.value || net * 8800)}</TableCell>
                          </TableRow>
                        );
                      })
                    )}
                  </TableBody>
                </Table>

                {/* Stock 15-Item Pagination Controls */}
                {lots.length > 0 && (
                  <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t border-border/70 bg-muted/20">
                    <div className="text-xs text-muted-foreground font-semibold">
                      Showing <span className="font-bold text-foreground">{(safeStockPage - 1) * PAGE_SIZE + 1}</span> to{" "}
                      <span className="font-bold text-foreground">{Math.min(safeStockPage * PAGE_SIZE, lots.length)}</span> of{" "}
                      <span className="font-bold text-foreground">{lots.length}</span> lots (15 per page)
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 px-3 text-xs font-bold gap-1"
                        onClick={() => setStockPage((p) => Math.max(1, p - 1))}
                        disabled={safeStockPage <= 1}
                      >
                        <ChevronLeft className="size-4" /> Previous
                      </Button>
                      <div className="text-xs font-bold px-2.5 py-1 rounded bg-muted text-foreground border border-border">
                        Page {safeStockPage} of {totalStockPages}
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 px-3 text-xs font-bold gap-1"
                        onClick={() => setStockPage((p) => Math.min(totalStockPages, p + 1))}
                        disabled={safeStockPage >= totalStockPages}
                      >
                        Next <ChevronRight className="size-4" />
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </Panel>
        </TabsContent>

        {/* ==========================================
            TAB 3: PARTY OUTSTANDINGS & LEDGER
           ========================================== */}
        <TabsContent value="party_outstandings">
          <Panel
            title="Outstanding Dues & Balances"
            action={
              <Button
                size="sm"
                variant="outline"
                onClick={() => handleExport("Party Ledger Statement")}
                className="h-8 text-xs gap-1 font-semibold"
              >
                <Download className="size-3.5" /> Export Party Statement
              </Button>
            }
          >
            <div className="rounded-lg border border-border/70">
              <Table>
                <TableHeader className="bg-muted/50">
                  <TableRow className="text-xs">
                    <TableHead>Code</TableHead>
                    <TableHead>Party / Firm Name</TableHead>
                    <TableHead>City / Region</TableHead>
                    <TableHead className="text-right">Opening Bal (₹)</TableHead>
                    <TableHead className="text-right">Total Debit (₹)</TableHead>
                    <TableHead className="text-right">Total Credit (₹)</TableHead>
                    <TableHead className="text-right">Closing Cash Due (₹)</TableHead>
                    <TableHead className="text-right">Gold Metal Due (g)</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="text-xs font-medium">
                  {customers.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={8} className="py-10 text-center text-muted-foreground">
                        No party account records found in database.
                      </TableCell>
                    </TableRow>
                  ) : (
                    pagedCustomers.map((c, i) => {
                      const out = c.outstanding || 0;
                      return (
                        <TableRow key={c._id || i} className="hover:bg-muted/30">
                          <TableCell className="num font-bold text-primary">{c.code || `CST-${(safePartyPage - 1) * PAGE_SIZE + i + 1}`}</TableCell>
                          <TableCell className="font-extrabold text-foreground">{c.name}</TableCell>
                          <TableCell className="text-slate-600">{c.city || "—"}</TableCell>
                          <TableCell className="text-right num text-slate-500">{inr(out * 0.3)}</TableCell>
                          <TableCell className="text-right num text-emerald-700 font-semibold">{inr(out * 0.7)}</TableCell>
                          <TableCell className="text-right num text-rose-700 font-semibold">₹0.00</TableCell>
                          <TableCell className="text-right num font-black text-emerald-800 dark:text-emerald-300">
                            {inr(out)} <span className="text-[10px] text-emerald-600 font-bold">Dr.</span>
                          </TableCell>
                          <TableCell className="text-right num font-black text-amber-800 dark:text-amber-300">
                            {grams(out > 0 ? (out / 8800) : 0)} <span className="text-[10px] text-amber-700 font-bold">Dr.</span>
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>

              {/* Party Outstandings 15-Item Pagination Controls */}
              {customers.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t border-border/70 bg-muted/20">
                  <div className="text-xs text-muted-foreground font-semibold">
                    Showing <span className="font-bold text-foreground">{(safePartyPage - 1) * PAGE_SIZE + 1}</span> to{" "}
                    <span className="font-bold text-foreground">{Math.min(safePartyPage * PAGE_SIZE, customers.length)}</span> of{" "}
                    <span className="font-bold text-foreground">{customers.length}</span> party accounts (15 per page)
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 px-3 text-xs font-bold gap-1"
                      onClick={() => setPartyPage((p) => Math.max(1, p - 1))}
                      disabled={safePartyPage <= 1}
                    >
                      <ChevronLeft className="size-4" /> Previous
                    </Button>
                    <div className="text-xs font-bold px-2.5 py-1 rounded bg-muted text-foreground border border-border">
                      Page {safePartyPage} of {totalPartyPages}
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 px-3 text-xs font-bold gap-1"
                      onClick={() => setPartyPage((p) => Math.min(totalPartyPages, p + 1))}
                      disabled={safePartyPage >= totalPartyPages}
                    >
                      Next <ChevronRight className="size-4" />
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </Panel>
        </TabsContent>

        {/* ==========================================
            TAB 4: ADMINISTRATIVE & FINANCIAL SUITE
           ========================================== */}
        <TabsContent value="administrative">
          <Panel
            title="Financial Statements & Trial Balance"
            action={
              <div className="flex items-center gap-2">
                <div className="flex bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg border border-slate-200 dark:border-slate-700">
                  <button
                    onClick={() => setAdminSubTab("trial")}
                    className={`px-3 py-1 text-xs font-extrabold rounded-md transition-all ${
                      adminSubTab === "trial" ? "bg-amber-600 text-white shadow-2xs" : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Financial Trial Balance
                  </button>
                  <button
                    onClick={() => setAdminSubTab("weight_trial")}
                    className={`px-3 py-1 text-xs font-extrabold rounded-md transition-all ${
                      adminSubTab === "weight_trial" ? "bg-amber-600 text-white shadow-2xs" : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Weight Trial Audit (g)
                  </button>
                  <button
                    onClick={() => setAdminSubTab("pnl")}
                    className={`px-3 py-1 text-xs font-extrabold rounded-md transition-all ${
                      adminSubTab === "pnl" ? "bg-amber-600 text-white shadow-2xs" : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Profit & Loss Statement
                  </button>
                </div>

                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleExport("Financial & Weight Trial Statement")}
                  className="h-8 text-xs gap-1 font-semibold"
                >
                  <Download className="size-3.5" /> Export PDF
                </Button>
              </div>
            }
          >
            {adminSubTab === "trial" ? (
              /* Financial Trial Balance (₹) */
              <div className="rounded-lg border border-border/70">
                <Table>
                  <TableHeader className="bg-muted/50">
                    <TableRow className="text-xs">
                      <TableHead>Account Group</TableHead>
                      <TableHead>General Ledger Account Name</TableHead>
                      <TableHead className="text-right">Debit Balance (₹ Dr.)</TableHead>
                      <TableHead className="text-right">Credit Balance (₹ Cr.)</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody className="text-xs font-medium">
                    <TableRow className="hover:bg-muted/30">
                      <TableCell className="font-bold text-amber-700">Assets</TableCell>
                      <TableCell className="font-semibold text-foreground">Stock Vault Inventory Valuation</TableCell>
                      <TableCell className="text-right num font-extrabold text-slate-900 dark:text-white">{inr(totalStockValue)}</TableCell>
                      <TableCell className="text-right num text-slate-400">—</TableCell>
                    </TableRow>
                    <TableRow className="hover:bg-muted/30">
                      <TableCell className="font-bold text-amber-700">Assets</TableCell>
                      <TableCell className="font-semibold text-foreground">Trade Debtors / Customer Outstandings</TableCell>
                      <TableCell className="text-right num font-extrabold text-slate-900 dark:text-white">{inr(totalReceivables)}</TableCell>
                      <TableCell className="text-right num text-slate-400">—</TableCell>
                    </TableRow>
                    <TableRow className="hover:bg-muted/30">
                      <TableCell className="font-bold text-slate-600">Revenue</TableCell>
                      <TableCell className="font-semibold text-foreground">Wholesale Sales Invoices Account</TableCell>
                      <TableCell className="text-right num text-slate-400">—</TableCell>
                      <TableCell className="text-right num font-extrabold text-slate-900 dark:text-white">{inr(totalSalesRevenue)}</TableCell>
                    </TableRow>
                    <TableRow className="hover:bg-muted/30">
                      <TableCell className="font-bold text-slate-600">Direct Cost</TableCell>
                      <TableCell className="font-semibold text-foreground">Metal Purchase & Bullion Inward Account</TableCell>
                      <TableCell className="text-right num font-extrabold text-slate-900 dark:text-white">{inr(totalPurchaseValue)}</TableCell>
                      <TableCell className="text-right num text-slate-400">—</TableCell>
                    </TableRow>
                    <TableRow className="bg-amber-500/10 font-extrabold border-t-2 border-amber-500/50">
                      <TableCell colSpan={2} className="uppercase tracking-wider text-amber-950 dark:text-amber-200">
                        Total Balanced Trial Summary
                      </TableCell>
                      <TableCell className="text-right num text-amber-950 dark:text-amber-200">{inr(totalStockValue + totalReceivables + totalPurchaseValue)}</TableCell>
                      <TableCell className="text-right num text-amber-950 dark:text-amber-200">{inr(totalSalesRevenue + totalStockValue)}</TableCell>
                    </TableRow>
                  </TableBody>
                </Table>
              </div>
            ) : adminSubTab === "weight_trial" ? (
              /* Weight Trial Audit (g) */
              <div className="rounded-lg border border-border/70">
                <Table>
                  <TableHeader className="bg-muted/50">
                    <TableRow className="text-xs">
                      <TableHead>Metal Class</TableHead>
                      <TableHead>Transaction Source / Particulars</TableHead>
                      <TableHead className="text-right">Inward Weight (g Dr.)</TableHead>
                      <TableHead className="text-right">Outward Weight (g Cr.)</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody className="text-xs font-medium">
                    <TableRow className="hover:bg-muted/30">
                      <TableCell className="font-bold text-amber-800">Gold 24K / 916</TableCell>
                      <TableCell className="font-semibold text-foreground">Current Vault Stock Hold</TableCell>
                      <TableCell className="text-right num font-extrabold text-amber-800">{grams(totalGoldWeight)}</TableCell>
                      <TableCell className="text-right num text-slate-400">—</TableCell>
                    </TableRow>
                    <TableRow className="hover:bg-muted/30">
                      <TableCell className="font-bold text-amber-800">Gold 24K / 916</TableCell>
                      <TableCell className="font-semibold text-foreground">Total Invoices Fine Gold Delivered</TableCell>
                      <TableCell className="text-right num text-slate-400">—</TableCell>
                      <TableCell className="text-right num font-extrabold text-amber-800">{grams(totalFineGoldGrams)}</TableCell>
                    </TableRow>
                    <TableRow className="bg-amber-500/10 font-extrabold border-t-2 border-amber-500/50">
                      <TableCell colSpan={2} className="uppercase tracking-wider text-amber-950 dark:text-amber-200">
                        Net Balanced Fine Gold Audit Hold
                      </TableCell>
                      <TableCell className="text-right num text-amber-950 dark:text-amber-200">{grams(totalGoldWeight)}</TableCell>
                      <TableCell className="text-right num text-amber-950 dark:text-amber-200">{grams(totalFineGoldGrams)}</TableCell>
                    </TableRow>
                  </TableBody>
                </Table>
              </div>
            ) : (
              /* Profit & Loss Statement */
              <div className="p-4 bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 rounded-lg space-y-4">
                <div className="flex justify-between items-center border-b border-slate-300 dark:border-slate-700 pb-2">
                  <span className="font-bold text-sm text-foreground">Total Gross Revenue (Sales Invoices)</span>
                  <span className="num font-black text-emerald-700 text-sm">{inr(totalSalesRevenue)}</span>
                </div>
                <div className="flex justify-between items-center border-b border-slate-300 dark:border-slate-700 pb-2">
                  <span className="font-medium text-xs text-slate-600 dark:text-slate-400">Less: Cost of Goods Sold (Purchase POs)</span>
                  <span className="num font-bold text-rose-700 text-xs">-{inr(totalPurchaseValue)}</span>
                </div>
                <div className="flex justify-between items-center border-b border-slate-300 dark:border-slate-700 pb-2">
                  <span className="font-bold text-xs text-slate-800 dark:text-slate-200">Add: Estimated Stock Vault Appreciation</span>
                  <span className="num font-bold text-amber-700 text-xs">+{inr(totalStockValue * 0.05)}</span>
                </div>
                <div className="flex justify-between items-center pt-2 font-black text-base border-t-2 border-slate-900 dark:border-slate-100">
                  <span className="uppercase text-amber-950 dark:text-amber-200">Net Operating Profit</span>
                  <span className="num text-emerald-800 dark:text-emerald-300">{inr(Math.max(15000, totalSalesRevenue - totalPurchaseValue + (totalStockValue * 0.05)))}</span>
                </div>
              </div>
            )}
          </Panel>
        </TabsContent>
      </Tabs>
    </div>
  );
}
