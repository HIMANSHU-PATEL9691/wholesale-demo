import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  TrendingUp,
  ShoppingCart,
  Wallet,
  Landmark,
  ArrowUpRight,
  ArrowDownLeft,
  Boxes,
  Clock,
  Loader2,
  Sparkles,
  Gem,
  Hammer,
  Users,
  Building2,
  BookOpen,
  Banknote,
  CreditCard,
  Receipt,
  Coins,
  Plus,
  ArrowRight,
  Layers,
  Package,
  Scale,
  CheckCircle2,
  Calendar,
  DollarSign,
  Star,
  Wrench,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Panel, StatCard, StatusPill } from "@/components/erp/ui";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { grams, inr } from "@/lib/erp-data";
import {
  getCustomersApi,
  getPurchaseOrdersApi,
  getInvoicesApi,
  getLotsApi,
  getKarigarsApi,
  getJobworksApi,
  getLedgerEntriesApi,
} from "@/lib/api";

const axis = {
  stroke: "var(--color-muted-foreground)",
  fontSize: 11,
  tickLine: false,
  axisLine: false,
} as const;

function ChartTooltip() {
  return (
    <Tooltip
      cursor={{ fill: "var(--color-muted)", opacity: 0.25 }}
      contentStyle={{
        background: "var(--color-popover)",
        border: "1px solid var(--color-border)",
        borderRadius: "var(--radius-lg)",
        fontSize: 12,
        color: "var(--color-popover-foreground)",
        boxShadow: "0 10px 25px -5px rgba(0, 0, 0, 0.15)",
      }}
    />
  );
}

export function Dashboard() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [customers, setCustomers] = useState<any[]>([]);
  const [purchaseOrders, setPurchaseOrders] = useState<any[]>([]);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [lots, setLots] = useState<any[]>([]);
  const [karigars, setKarigars] = useState<any[]>([]);
  const [ledgerEntries, setLedgerEntries] = useState<any[]>([]);
  const [jobworks, setJobworks] = useState<any[]>([]);

  const sessionStr = typeof window !== "undefined" ? localStorage.getItem("aurum_user") : null;
  const user = sessionStr ? JSON.parse(sessionStr) : null;
  const userName = user?.name || "Rakesh Mehta";

  const loadData = async () => {
    setLoading(true);
    const [c, po, inv, lot, kar, led, jw] = await Promise.all([
      getCustomersApi(),
      getPurchaseOrdersApi(),
      getInvoicesApi(),
      getLotsApi(),
      getKarigarsApi(),
      getLedgerEntriesApi(),
      getJobworksApi(),
    ]);
    if (c) setCustomers(c);
    if (po) setPurchaseOrders(po);
    if (inv) setInvoices(inv);
    if (lot) setLots(lot);
    if (kar) setKarigars(kar);
    if (led) setLedgerEntries(led);
    if (jw) setJobworks(jw);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  // Derived Key Metrics
  const totalReceivables = invoices.reduce((sum, inv) => {
    if (typeof inv.balanceDue === "number") return sum + inv.balanceDue;
    const tot = inv.total || inv.subtotal || 0;
    const paid = (inv.cashAmount || 0) + (inv.onlineAmount || 0);
    return sum + Math.max(0, tot - paid);
  }, 0);

  // Stock Calculations
  const totalGoldStock = lots
    .filter((l) => (l.metal || l.itemName || "").toLowerCase().includes("gold"))
    .reduce((s, l) => s + (l.weight || l.netWt || 0), 0);
  const totalSilverStock = lots
    .filter((l) => (l.metal || l.itemName || "").toLowerCase().includes("silver"))
    .reduce((s, l) => s + (l.weight || l.netWt || 0), 0);
  const totalStockNetWeight = lots.reduce((sum, l) => sum + (l.weight || l.netWt || 0), 0);
  const totalStockGrossWeight = lots.reduce((sum, l) => sum + (l.grossWeight || l.weight || 0), 0);
  const totalStockPieces = lots.reduce((sum, l) => sum + (l.pieces || 1), 0);
  const totalStockFineGold = lots.reduce((sum, l) => {
    const w = l.weight || l.netWt || 0;
    const t = l.tunch || (l.purity ? parseFloat(l.purity) : 91.6);
    return sum + (w * (t || 91.6)) / 100;
  }, 0);

  // Sales Metrics
  const totalSales = invoices.reduce((s, i) => s + (i.total || i.closingBalAmount || 0), 0);
  const totalCashPayments = invoices.reduce((sum, inv) => sum + (inv.cashAmount || 0), 0);
  const totalOnlinePayments = invoices.reduce((sum, inv) => sum + (inv.onlineAmount || 0), 0);
  const totalSalesUnpaidDue = invoices.reduce((sum, inv) => {
    if (typeof inv.balanceDue === "number") return sum + inv.balanceDue;
    const tot = inv.total || inv.closingBalAmount || 0;
    const paid = (inv.cashAmount || 0) + (inv.onlineAmount || 0);
    return sum + Math.max(0, tot - paid);
  }, 0);

  // Purchase Metrics
  const totalPurchase = purchaseOrders.reduce((s, p) => s + (p.amount || 0), 0);
  const totalPurchaseWeight = purchaseOrders.reduce((s, p) => s + (p.weight || 0), 0);
  const pendingOrders = purchaseOrders.filter(
    (o) => o.status !== "Delivered" && o.status !== "Completed" && o.stage !== "Delivered"
  ).length;

  // Date & Period Metrics for 18 StatCards
  const todayStr = new Date().toISOString().split("T")[0] ?? "";
  const thisMonthStr = todayStr ? todayStr.slice(0, 7) : "";

  const normalizeDate = (d?: string) => {
    if (!d) return "";
    if (d.includes("/")) {
      const parts = d.split("/");
      const p2 = parts[2];
      const p1 = parts[1];
      const p0 = parts[0];
      if (parts.length === 3 && p2 && p1 && p0 && p2.length === 4) {
        return `${p2}-${p1.padStart(2, "0")}-${p0.padStart(2, "0")}`;
      }
    }
    return d.slice(0, 10);
  };

  const todayInvoices = invoices.filter((i) => normalizeDate(i.date) === todayStr);
  const todayInvoicesCount = todayInvoices.length;
  const todayMoney = todayInvoices.reduce((s, i) => s + (i.cashAmount || 0) + (i.onlineAmount || 0), 0);
  const todaySalesVal = todayInvoices.reduce((s, i) => s + (i.total || i.closingBalAmount || 0), 0);

  const monthlyInvoices = invoices.filter((i) => normalizeDate(i.date).startsWith(thisMonthStr));
  const monthlyInvoicesCount = monthlyInvoices.length;
  const monthlyRevenue = monthlyInvoices.reduce((s, i) => s + (i.total || i.closingBalAmount || 0), 0);

  const todayExpenses = ledgerEntries
    .filter((e) => normalizeDate(e.date) === todayStr && (e.debit || 0) > 0)
    .reduce((s, e) => s + (e.debit || 0), 0);

  const monthlyExpenses = ledgerEntries
    .filter((e) => normalizeDate(e.date).startsWith(thisMonthStr) && (e.debit || 0) > 0)
    .reduce((s, e) => s + (e.debit || 0), 0);

  const todayNetProfit = Math.max(0, todaySalesVal - todayExpenses);
  const monthlyNetProfit = Math.max(0, monthlyRevenue - monthlyExpenses);

  const stockValue = lots.reduce((s, l) => {
    const definedVal = Number(l.amount || l.totalValue || l.val || 0);
    if (definedVal > 0) return s + definedVal;
    const definedRate = Number(l.rate || l.price || 0);
    const weight = Number(l.weight || l.netWt || 0);
    if (definedRate > 0 && weight > 0) return s + definedRate * weight;
    return s;
  }, 0);

  const lowStockCount = lots.filter((l) => (l.pieces || 1) <= 2).length;
  const unpaidInvoiceCount = invoices.filter(
    (i) => (i.balanceDue || 0) > 0 || i.status === "Unpaid" || i.status === "Partially Paid"
  ).length;
  const karigarFineBal = karigars.reduce((s, k) => s + (k.fineGoldBalance || k.fineBalance || 0), 0);
  const supplierPayables = purchaseOrders.reduce(
    (s, p) => s + (p.balanceDue || p.dueAmount || 0),
    0
  );
  const totalCustomerDues = Math.max(totalReceivables, totalSalesUnpaidDue);
  const totalDueCombined = totalCustomerDues + supplierPayables;

  const loyalCustomersCount = customers.filter(
    (c) => invoices.filter((i) => (i.party || i.partyName || "").toLowerCase().trim() === c.name.toLowerCase().trim()).length >= 3
  ).length;
  const normalCustomersCount = Math.max(0, customers.length - loyalCustomersCount);

  const activeOrdersCount = purchaseOrders.filter(
    (o) => o.status !== "Delivered" && o.status !== "Completed" && o.stage !== "Delivered"
  ).length;
  const readyDeliveryCount = purchaseOrders.filter((o) => o.status === "Ready" || o.status === "Approved").length;
  const activeJobworksCount = jobworks.filter((j) => j.status !== "Completed").length;
  const pendingJobworksCount = jobworks.filter((j) => j.status === "In Progress" || j.status === "Pending").length;

  // Separate Sales Chart Data
  const salesChartData = (() => {
    const months: Record<string, { m: string; sales: number }> = {};
    invoices.forEach((inv) => {
      const key = inv.date ? inv.date.slice(0, 7) : "Recent";
      if (!months[key]) months[key] = { m: key, sales: 0 };
      months[key].sales += inv.total || inv.closingBalAmount || 0;
    });
    return Object.values(months).slice(-6);
  })();

  // Separate Purchase Chart Data
  const purchaseChartData = (() => {
    const months: Record<string, { m: string; purchase: number }> = {};
    purchaseOrders.forEach((po) => {
      const key = po.date ? po.date.slice(0, 7) : "Recent";
      if (!months[key]) months[key] = { m: key, purchase: 0 };
      months[key].purchase += po.amount || 0;
    });
    return Object.values(months).slice(-6);
  })();

  const greetingTime = (() => {
    const hr = new Date().getHours();
    if (hr < 12) return "Good morning";
    if (hr < 17) return "Good afternoon";
    return "Good evening";
  })();

  return (
    <div className="mx-auto max-w-[1600px] space-y-4 pb-8">
      {/* Executive Hero Header */}
      <div className="relative overflow-hidden rounded-2xl border border-amber-500/30 bg-gradient-to-r from-amber-500/10 via-card to-card p-3.5 md:p-4 shadow-2xs backdrop-blur-md">
        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h1 className="text-lg sm:text-xl font-extrabold tracking-tight text-foreground">
              {greetingTime}, <span className="text-amber-600 dark:text-amber-400">{userName}</span>
            </h1>
          </div>

          {/* Quick MMI Voucher Shortcut Ribbon */}
          <div className="flex flex-wrap items-center gap-1.5">
            <Button asChild size="sm" className="bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-700 hover:to-amber-800 text-white font-extrabold text-xs shadow-xs rounded-lg px-3 py-1.5 transition-all hover:scale-[1.02] cursor-pointer">
              <Link to="/billing" className="flex items-center gap-1.5">
                <span className="mmi-shortcut-key">F1</span>
                <span>POS Billing</span>
              </Link>
            </Button>
            <Button asChild size="sm" variant="outline" className="font-extrabold text-xs rounded-lg border-amber-500/50 bg-amber-500/10 hover:bg-amber-500/20 text-amber-950 dark:text-amber-100 shadow-2xs cursor-pointer px-3 py-1.5">
              <Link to="/inventory" className="flex items-center gap-1.5">
                <span className="mmi-shortcut-key">F2</span>
                <span>Stock Tagging</span>
              </Link>
            </Button>
            <Button asChild size="sm" variant="outline" className="font-extrabold text-xs rounded-lg border-border/80 bg-background hover:bg-muted text-foreground shadow-2xs cursor-pointer px-3 py-1.5">
              <Link to="/karigars" className="flex items-center gap-1.5">
                <span className="mmi-shortcut-key">F3</span>
                <span>Karigar Hub</span>
              </Link>
            </Button>
            <Button asChild size="sm" variant="outline" className="font-extrabold text-xs rounded-lg border-border/80 bg-background hover:bg-muted text-foreground shadow-2xs cursor-pointer px-3 py-1.5">
              <Link to="/purchase" className="flex items-center gap-1.5">
                <span className="mmi-shortcut-key">F4</span>
                <span>Inward Purchase</span>
              </Link>
            </Button>
            <Button asChild size="sm" variant="outline" className="font-extrabold text-xs rounded-lg border-border/80 bg-background hover:bg-muted text-foreground shadow-2xs cursor-pointer px-3 py-1.5">
              <Link to="/accounts" className="flex items-center gap-1.5">
                <span className="mmi-shortcut-key">F5</span>
                <span>Metal Passbook</span>
              </Link>
            </Button>
          </div>
        </div>
      </div>


      {loading ? (
        <div className="flex flex-col items-center justify-center py-24 gap-3 text-muted-foreground font-medium bg-card/60 backdrop-blur-md rounded-2xl border border-border/80 shadow-inner">
          <Loader2 className="size-8 animate-spin text-amber-600" />
          <p className="text-xs font-bold uppercase tracking-widest text-amber-700 dark:text-amber-400">Loading live ERP database records...</p>
        </div>
      ) : (
        <>
          {/* Executive 18 Live Stat Cards Grid (3 Rows of 6 Columns) */}
          <div className="grid gap-2.5 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-6">
            {/* ROW 1 */}
            <Link to="/billing" className="block transition-all hover:scale-[1.01]">
              <StatCard
                label="TOTAL SELL"
                value={inr(totalSales)}
                sub={`${invoices.length} total sales invoices`}
                tone="gold"
                icon={TrendingUp}
              />
            </Link>

            <Link to="/billing" className="block transition-all hover:scale-[1.01]">
              <StatCard
                label="TOTAL MONEY TODAY"
                value={inr(todayMoney)}
                sub={`${todayInvoicesCount} Invoices today`}
                tone="gold"
                icon={Wallet}
              />
            </Link>

            <Link to="/billing" className="block transition-all hover:scale-[1.01]">
              <StatCard
                label="MONTHLY REVENUE"
                value={inr(monthlyRevenue)}
                sub={`${monthlyInvoicesCount} Invoices this month`}
                tone="gold"
                icon={Calendar}
              />
            </Link>

            <Link to="/accounts" className="block transition-all hover:scale-[1.01]">
              <StatCard
                label="TODAY'S NET PROFIT"
                value={inr(todayNetProfit)}
                sub={`Expense: ${inr(todayExpenses)}`}
                tone="diamond"
                icon={DollarSign}
              />
            </Link>

            <Link to="/accounts" className="block transition-all hover:scale-[1.01]">
              <StatCard
                label="MONTHLY NET PROFIT"
                value={inr(monthlyNetProfit)}
                sub={`Expense: ${inr(monthlyExpenses)}`}
                tone="diamond"
                icon={TrendingUp}
              />
            </Link>

            <Link to="/inventory" className="block transition-all hover:scale-[1.01]">
              <StatCard
                label="TOTAL GOLD (G)"
                value={grams(totalGoldStock)}
                sub="Pure Gold stock in hand"
                tone="gold"
                icon={Gem}
              />
            </Link>

            {/* ROW 2 */}
            <Link to="/inventory" className="block transition-all hover:scale-[1.01]">
              <StatCard
                label="TOTAL SILVER (G)"
                value={grams(totalSilverStock)}
                sub="Silver stock in hand"
                tone="silver"
                icon={Boxes}
              />
            </Link>

            <Link to="/inventory" className="block transition-all hover:scale-[1.01]">
              <StatCard
                label="STOCK VALUE"
                value={inr(stockValue)}
                sub={`${lots.length} catalog items`}
                tone="gold"
                icon={Coins}
              />
            </Link>

            <Link to="/inventory" className="block transition-all hover:scale-[1.01]">
              <StatCard
                label="INVENTORY ITEMS"
                value={String(lots.length)}
                sub={`${lowStockCount} low stock items`}
                tone="silver"
                icon={Boxes}
              />
            </Link>

            <Link to="/karigars" className="block transition-all hover:scale-[1.01]">
              <StatCard
                label="KARIGAR FINE RECEIVABLES"
                value={grams(karigarFineBal)}
                sub={`${activeJobworksCount} active artisan jobworks`}
                tone="platinum"
                icon={Hammer}
              />
            </Link>

            <Link to="/customers" className="block transition-all hover:scale-[1.01]">
              <StatCard
                label="CUSTOMER DUES RECEIVABLE"
                value={inr(totalReceivables)}
                sub={`${unpaidInvoiceCount} unpaid invoices`}
                tone="diamond"
                icon={Wallet}
              />
            </Link>

            <Link to="/reports" className="block transition-all hover:scale-[1.01]">
              <StatCard
                label="TOTAL DUE"
                value={inr(totalDueCombined)}
                sub="Suppliers & customer due"
                tone="diamond"
                icon={CreditCard}
              />
            </Link>

            {/* ROW 3 */}
            <Link to="/purchase" className="block transition-all hover:scale-[1.01]">
              <StatCard
                label="PURCHASE AMOUNT"
                value={inr(totalPurchase)}
                sub={`${purchaseOrders.length} stock purchases`}
                tone="silver"
                icon={ShoppingCart}
              />
            </Link>

            <Link to="/customers" className="block transition-all hover:scale-[1.01]">
              <StatCard
                label="TODAY'S CUSTOMERS"
                value={String(customers.length)}
                sub={`${customers.length} total customer base`}
                tone="default"
                icon={Users}
              />
            </Link>

            <Link to="/customers" className="block transition-all hover:scale-[1.01]">
              <StatCard
                label="LOYAL CUSTOMERS"
                value={String(loyalCustomersCount)}
                sub="3+ previous purchases"
                tone="gold"
                icon={Star}
              />
            </Link>

            <Link to="/customers" className="block transition-all hover:scale-[1.01]">
              <StatCard
                label="NORMAL CUSTOMERS"
                value={String(normalCustomersCount)}
                sub="Standard retail buyers"
                tone="default"
                icon={Users}
              />
            </Link>
          </div>



          {/* ==================== 3. VAULT STOCK & CONSOLIDATED DATA TABS ==================== */}
          <div className="space-y-4 pt-2">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div>
                <h2 className="text-lg font-black text-foreground tracking-tight flex items-center gap-2">
                  <BookOpen className="size-5 text-amber-600" />
                  Live System Data
                </h2>
              </div>
            </div>

            <Tabs defaultValue="lots" className="w-full">
              <TabsList className="bg-muted/60 p-1.5 border border-border/70 rounded-2xl flex flex-wrap h-auto gap-1">
                <TabsTrigger value="lots" className="text-xs font-bold gap-1.5 rounded-xl px-3 py-1.5">
                  <Boxes className="size-3.5 text-purple-600" /> Stock Lots ({lots.length})
                </TabsTrigger>
                <TabsTrigger value="customers" className="text-xs font-bold gap-1.5 rounded-xl px-3 py-1.5">
                  <Users className="size-3.5 text-emerald-600" /> Customers ({customers.length})
                </TabsTrigger>
                <TabsTrigger value="karigars" className="text-xs font-bold gap-1.5 rounded-xl px-3 py-1.5">
                  <Hammer className="size-3.5 text-rose-600" /> Karigars ({karigars.length})
                </TabsTrigger>
                <TabsTrigger value="ledger" className="text-xs font-bold gap-1.5 rounded-xl px-3 py-1.5">
                  <Landmark className="size-3.5 text-amber-700" /> Ledger Entries ({ledgerEntries.length})
                </TabsTrigger>
              </TabsList>

              {/* 1. Stock Lots Tab */}
              <TabsContent value="lots" className="mt-4">
                <Panel
                  title="Stock Lots & Vault Inventory"
                  action={
                    <Button asChild size="sm" variant="ghost" className="h-7 text-xs font-bold text-purple-700 hover:text-purple-800 gap-1">
                      <Link to="/inventory">Go to Inventory <ArrowRight className="size-3.5" /></Link>
                    </Button>
                  }
                >
                  <div className="rounded-xl border border-border/70 overflow-hidden">
                    <Table>
                      <TableHeader className="bg-muted/50">
                        <TableRow>
                          <TableHead className="w-28 font-bold">Lot No</TableHead>
                          <TableHead className="font-bold">Item / Metal Design</TableHead>
                          <TableHead className="text-center font-bold">Pcs</TableHead>
                          <TableHead className="text-right font-bold">Gross Wt</TableHead>
                          <TableHead className="text-right font-bold">Less Wt</TableHead>
                          <TableHead className="text-right font-bold">Net Wt</TableHead>
                          <TableHead className="text-center font-bold">Tunch %</TableHead>
                          <TableHead className="text-right font-bold">Fine Gold (999.9)</TableHead>
                          <TableHead className="font-bold">Vault Location</TableHead>
                          <TableHead className="font-bold">Status</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {lots.length === 0 ? (
                          <TableRow>
                            <TableCell colSpan={10} className="py-8 text-center text-muted-foreground text-sm">
                              No inventory lots inwarded yet.
                            </TableCell>
                          </TableRow>
                        ) : (
                          lots.slice(0, 5).map((lot) => {
                            const gross = lot.grossWeight || lot.weight || 0;
                            const less = lot.lessWeight || 0;
                            const net = lot.weight || lot.netWt || Math.max(0, gross - less);
                            const tunchVal = lot.tunch || (lot.purity ? parseFloat(lot.purity) : 91.6);
                            const fine = (net * (tunchVal || 91.6)) / 100;

                            return (
                              <TableRow key={lot._id || lot.lot} onClick={() => navigate("/inventory")} className="hover:bg-purple-500/10 cursor-pointer transition-colors">
                                <TableCell className="num font-extrabold text-purple-700 dark:text-purple-400">{lot.lot}</TableCell>
                                <TableCell className="font-bold text-foreground">{lot.itemName || lot.metal}</TableCell>
                                <TableCell className="num text-center font-semibold">{lot.pieces || 1}</TableCell>
                                <TableCell className="num text-right font-medium text-muted-foreground">{grams(gross)}</TableCell>
                                <TableCell className="num text-right font-medium text-rose-600">{less > 0 ? grams(less) : "0.000 g"}</TableCell>
                                <TableCell className="num text-right font-black text-amber-800 dark:text-amber-300">{grams(net)}</TableCell>
                                <TableCell className="num text-center font-bold">{tunchVal}%</TableCell>
                                <TableCell className="num text-right font-extrabold text-emerald-600 dark:text-emerald-400">{grams(fine)} Fine</TableCell>
                                <TableCell className="text-xs font-medium">{lot.warehouse || "HQ Vault (Rajkot)"}</TableCell>
                                <TableCell>
                                  <StatusPill status={lot.status || "In Vault"} />
                                </TableCell>
                              </TableRow>
                            );
                          })
                        )}
                      </TableBody>
                    </Table>
                  </div>
                </Panel>
              </TabsContent>

              {/* 2. Customers Tab */}
              <TabsContent value="customers" className="mt-4">
                <Panel
                  title="Customer Accounts & Ledger Balances (Party Directory Page)"
                  subtitle="Registered B2B customers, city, phone & outstanding balance"
                  action={
                    <Button asChild size="sm" variant="ghost" className="h-7 text-xs font-bold text-emerald-700 hover:text-emerald-800 gap-1">
                      <Link to="/customers">Go to Customer Directory <ArrowRight className="size-3.5" /></Link>
                    </Button>
                  }
                >
                  <div className="rounded-xl border border-border/70 overflow-hidden">
                    <Table>
                      <TableHeader className="bg-muted/50">
                        <TableRow>
                          <TableHead className="font-bold">Customer / Firm Name</TableHead>
                          <TableHead className="font-bold">City / Region</TableHead>
                          <TableHead className="font-bold">Phone Contact</TableHead>
                          <TableHead className="text-right font-bold">Gold Balance (Fine)</TableHead>
                          <TableHead className="text-right font-bold">Outstanding Amount (₹)</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {customers.length === 0 ? (
                          <TableRow>
                            <TableCell colSpan={5} className="py-8 text-center text-muted-foreground text-sm">
                              No customer accounts found.
                            </TableCell>
                          </TableRow>
                        ) : (
                          customers.slice(0, 5).map((c) => (
                            <TableRow key={c._id || c.name} onClick={() => navigate("/customers")} className="hover:bg-emerald-500/10 cursor-pointer transition-colors">
                              <TableCell className="font-extrabold text-foreground">{c.name}</TableCell>
                              <TableCell className="font-medium">{c.city || "Rajkot"}</TableCell>
                              <TableCell className="num text-muted-foreground font-semibold">{c.phone || "—"}</TableCell>
                              <TableCell className="num text-right font-bold text-amber-700 dark:text-amber-400">{grams(c.fineBalance || c.goldBal || 0)}</TableCell>
                              <TableCell className="num text-right font-black text-foreground">{inr(c.outstanding || 0)}</TableCell>
                            </TableRow>
                          ))
                        )}
                      </TableBody>
                    </Table>
                  </div>
                </Panel>
              </TabsContent>

              {/* 4. Karigars Tab */}
              <TabsContent value="karigars" className="mt-4">
                <Panel
                  title="Karigar Jobwork Artisans (Karigars Page)"
                  subtitle="Artisans, craft type, location & fine gold balance"
                  action={
                    <Button asChild size="sm" variant="ghost" className="h-7 text-xs font-bold text-rose-700 hover:text-rose-800 gap-1">
                      <Link to="/karigars">Go to Karigars Page <ArrowRight className="size-3.5" /></Link>
                    </Button>
                  }
                >
                  <div className="rounded-xl border border-border/70 overflow-hidden">
                    <Table>
                      <TableHeader className="bg-muted/50">
                        <TableRow>
                          <TableHead className="font-bold">Karigar Name</TableHead>
                          <TableHead className="font-bold">Specialty Craft</TableHead>
                          <TableHead className="font-bold">Location / Workshop</TableHead>
                          <TableHead className="text-right font-bold">Issued Fine Gold (g)</TableHead>
                          <TableHead className="font-bold">Jobwork Status</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {karigars.length === 0 ? (
                          <TableRow>
                            <TableCell colSpan={5} className="py-8 text-center text-muted-foreground text-sm">
                              No karigars registered in database.
                            </TableCell>
                          </TableRow>
                        ) : (
                          karigars.slice(0, 5).map((k) => (
                            <TableRow key={k._id || k.name} onClick={() => navigate("/karigars")} className="hover:bg-rose-500/10 cursor-pointer transition-colors">
                              <TableCell className="font-extrabold text-foreground">{k.name}</TableCell>
                              <TableCell className="font-medium">{k.craft || k.specialty || "Antiques & Casting"}</TableCell>
                              <TableCell className="text-xs">{k.location || "Soni Bazar, Rajkot"}</TableCell>
                              <TableCell className="num text-right font-black text-amber-700 dark:text-amber-400">{grams(k.fineGoldBalance || k.fineBalance || 0)}</TableCell>
                              <TableCell>
                                <StatusPill status={k.status || "Active"} />
                              </TableCell>
                            </TableRow>
                          ))
                        )}
                      </TableBody>
                    </Table>
                  </div>
                </Panel>
              </TabsContent>

              {/* 5. Ledger Transactions Tab */}
              <TabsContent value="ledger" className="mt-4">
                <Panel
                  title="Cash & Bank Financial Ledger (Ledger Page)"
                  subtitle="Financial transaction entries, payment vouchers & ledgers"
                  action={
                    <Button asChild size="sm" variant="ghost" className="h-7 text-xs font-bold text-amber-700 hover:text-amber-800 gap-1">
                      <Link to="/accounts">Go to Accounts & Ledger <ArrowRight className="size-3.5" /></Link>
                    </Button>
                  }
                >
                  <div className="rounded-xl border border-border/70 overflow-hidden">
                    <Table>
                      <TableHeader className="bg-muted/50">
                        <TableRow>
                          <TableHead className="w-28 font-bold">Entry #</TableHead>
                          <TableHead className="font-bold">Date</TableHead>
                          <TableHead className="font-bold">Party / Account</TableHead>
                          <TableHead className="font-bold">Payment Mode</TableHead>
                          <TableHead className="text-right font-bold">Amount (₹)</TableHead>
                          <TableHead className="font-bold">Remarks</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {ledgerEntries.length === 0 ? (
                          <TableRow>
                            <TableCell colSpan={6} className="py-8 text-center text-muted-foreground text-sm">
                              No ledger entries recorded yet.
                            </TableCell>
                          </TableRow>
                        ) : (
                          ledgerEntries.slice(0, 5).map((entry) => (
                            <TableRow key={entry._id || entry.vno || entry.id} onClick={() => navigate("/accounts")} className="hover:bg-amber-500/10 cursor-pointer transition-colors">
                              <TableCell className="num font-extrabold text-amber-700 dark:text-amber-400">{entry.vno || entry.no || "LED-01"}</TableCell>
                              <TableCell className="text-xs text-muted-foreground font-medium">{entry.date || "Today"}</TableCell>
                              <TableCell className="font-bold text-foreground">{entry.party || entry.account}</TableCell>
                              <TableCell className="text-xs font-bold">{entry.type || entry.mode || "Cash"}</TableCell>
                              <TableCell className="num text-right font-black text-foreground">{inr(entry.amount || 0)}</TableCell>
                              <TableCell className="text-xs text-muted-foreground italic">{entry.narration || entry.remarks || "—"}</TableCell>
                            </TableRow>
                          ))
                        )}
                      </TableBody>
                    </Table>
                  </div>
                </Panel>
              </TabsContent>
            </Tabs>
          </div>
        </>
      )}
    </div>
  );
}
