import { useState, useEffect } from "react";
import { toast } from "sonner";
import {
  BarChart3,
  Download,
  FileSpreadsheet,
  Filter,
  FileBarChart,
  Calendar,
  Receipt,
  Boxes,
  Users,
  Hammer,
  Loader2,
  TrendingUp,
  Search,
  X,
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
} from "@/lib/api";

export function ReportsPage() {
  const [selectedPeriod, setSelectedPeriod] = useState("Current FY 2026-27");
  const [loading, setLoading] = useState(true);

  // Live Data States
  const [invoices, setInvoices] = useState<any[]>([]);
  const [lots, setLots] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [purchaseOrders, setPurchaseOrders] = useState<any[]>([]);

  // Search & Date Range Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      const [inv, l, c, po] = await Promise.all([
        getInvoicesApi(),
        getLotsApi(),
        getCustomersApi(),
        getPurchaseOrdersApi(),
      ]);
      if (inv) setInvoices(inv);
      if (l) setLots(l);
      if (c) setCustomers(c);
      if (po) setPurchaseOrders(po);
      setLoading(false);
    };
    load();
  }, []);

  // Aggregation Calculations
  const totalSalesRevenue = invoices.reduce((s, i) => s + (i.total || 0), 0);
  const totalTaxable = invoices.reduce((s, i) => s + (i.taxable || 0), 0);
  const totalStockValue = lots.reduce((s, l) => s + (l.value || 0), 0);
  const totalGoldWeight = lots
    .filter((l) => l.metal?.toLowerCase().includes("gold"))
    .reduce((s, l) => s + (l.netWt || 0), 0);
  const totalSilverWeight = lots
    .filter((l) => l.metal?.toLowerCase().includes("silver"))
    .reduce((s, l) => s + (l.netWt || 0), 0);

  const totalReceivables = customers.reduce((s, c) => s + (c.outstanding || 0), 0);

  const handleExport = (reportName: string) => {
    toast.success(`Exporting ${reportName} (${selectedPeriod}) to Excel/PDF!`);
  };

  return (
    <div className="mx-auto max-w-[1600px] space-y-6">
      <PageHeader
        eyebrow="Reports & BI"
        title="Live Business Intelligence & Trade Reports"
        description="View real-time wholesale sales analytics, stock valuation ledgers, GST summaries, and party outstandings."
        actions={
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              className="gap-1.5 text-xs shadow-2xs font-semibold"
              onClick={() => toast.info(`Filtered period set to ${selectedPeriod}`)}
            >
              <Calendar className="size-3.5 text-amber-600" /> {selectedPeriod}
            </Button>
            <Button
              size="sm"
              onClick={() => handleExport("Complete BI Suite")}
              className="gap-1.5 shadow-2xs font-semibold bg-amber-600 hover:bg-amber-700 text-white"
            >
              <Download className="size-4" /> Export All Statements
            </Button>
          </div>
        }
      />

      {/* KPI Summary Cards */}
      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard
          label="Total Recorded Sales"
          value={inr(totalSalesRevenue)}
          sub={`${invoices.length} invoices generated`}
          tone="gold"
          icon={BarChart3}
        />
        <StatCard
          label="Stock Vault Valuation"
          value={inr(totalStockValue)}
          sub={`${grams(totalGoldWeight)} Gold · ${grams(totalSilverWeight)} Silver`}
          tone="silver"
          icon={Filter}
        />
        <StatCard
          label="Customer Outstandings"
          value={inr(totalReceivables)}
          sub={`Total Receivable from ${customers.length} customers`}
          tone="platinum"
          icon={TrendingUp}
        />
      </div>

      {/* Live Data Reports Tabs */}
      <Tabs defaultValue="sales" className="space-y-4">
        <TabsList className="bg-muted/50 p-1 flex-wrap">
          <TabsTrigger value="sales" className="text-xs font-semibold">
            <Receipt className="size-3.5 mr-1.5" /> Sales & Billing Report ({invoices.length})
          </TabsTrigger>
          <TabsTrigger value="inventory" className="text-xs font-semibold">
            <Boxes className="size-3.5 mr-1.5" /> Stock & Vault Valuation ({lots.length})
          </TabsTrigger>
          <TabsTrigger value="parties" className="text-xs font-semibold">
            <Users className="size-3.5 mr-1.5" /> Party Outstandings & Balances
          </TabsTrigger>
        </TabsList>

        {/* --- TAB 1: SALES & BILLING REPORT --- */}
        <TabsContent value="sales">
          <Panel
            title="Wholesale Sales & Invoicing Report"
            subtitle="Itemized invoice statement showing Taxable Value, 3% GST, Bill Total, and Status"
            action={
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground pointer-events-none" />
                  <Input
                    placeholder="Search invoice or party..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="h-8 text-xs pl-8 w-48 bg-background border-border/80 shadow-2xs focus-visible:ring-amber-500"
                  />
                </div>

                {/* Unified Sleek Date Range Picker */}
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
                  onClick={() => handleExport("Sales Report")}
                  className="h-8 text-xs gap-1.5 font-medium border-border/80 shadow-2xs hover:bg-amber-50 dark:hover:bg-amber-950/30 hover:border-amber-500/50"
                >
                  <Download className="size-3.5 text-amber-600" /> Export Excel
                </Button>
              </div>
            }
          >
            <div className="overflow-x-auto rounded-lg border border-border/70">
              {loading ? (
                <div className="flex items-center justify-center py-12 text-muted-foreground text-sm gap-2">
                  <Loader2 className="size-4 animate-spin" /> Loading sales report...
                </div>
              ) : (
                <Table>
                  <TableHeader className="bg-muted/40">
                    <TableRow>
                      <TableHead>Invoice No</TableHead>
                      <TableHead>Document Type</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead>Party / Retailer</TableHead>
                      <TableHead className="text-right">Bill Total (₹)</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {invoices.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={6} className="py-12 text-center text-muted-foreground text-sm">
                          No invoice records found in database. Create invoices in Billing page to populate this report.
                        </TableCell>
                      </TableRow>
                    ) : (
                      invoices
                        .filter((inv) => {
                          if (searchQuery) {
                            const q = searchQuery.toLowerCase();
                            const matchesSearch =
                              inv.no?.toLowerCase().includes(q) ||
                              inv.party?.toLowerCase().includes(q);
                            if (!matchesSearch) return false;
                          }
                          if (inv.date) {
                            let dIso = inv.date;
                            if (dIso.includes("/")) {
                              const parts = dIso.split("/");
                              if (parts.length === 3 && parts[2].length === 4) {
                                dIso = `${parts[2]}-${parts[1].padStart(2, "0")}-${parts[0].padStart(2, "0")}`;
                              }
                            }
                            if (startDate && dIso < startDate) return false;
                            if (endDate && dIso > endDate) return false;
                          }
                          return true;
                        })
                        .map((inv) => (
                          <TableRow key={inv._id || inv.no} className="hover:bg-muted/30">
                            <TableCell className="num font-semibold text-primary">{inv.no}</TableCell>
                            <TableCell>
                              <Badge variant="outline" className="text-[11px] bg-slate-50 text-slate-700 border-slate-200">
                                {inv.type || "Invoice"}
                              </Badge>
                            </TableCell>
                            <TableCell className="num text-muted-foreground text-xs">{inv.date}</TableCell>
                            <TableCell className="font-semibold text-foreground">{inv.party}</TableCell>
                            <TableCell className="num text-right font-extrabold text-foreground">{inr(inv.total || inv.taxable || 0)}</TableCell>
                            <TableCell>
                              <StatusPill status={inv.status || "Unpaid"} />
                            </TableCell>
                          </TableRow>
                        ))
                    )}
                    {invoices.length > 0 && (
                      <TableRow className="bg-amber-50/60 dark:bg-amber-950/40 font-bold border-t-2 border-amber-300">
                        <TableCell colSpan={4} className="font-extrabold text-foreground">
                          Total Revenue Summary
                        </TableCell>
                        <TableCell className="num text-right font-extrabold text-amber-900 dark:text-amber-200">{inr(totalSalesRevenue)}</TableCell>
                        <TableCell />
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              )}
            </div>
          </Panel>
        </TabsContent>

        {/* --- TAB 2: STOCK & VAULT VALUATION REPORT --- */}
        <TabsContent value="inventory">
          <Panel
            title="Stock & Inventory Valuation Statement"
            subtitle="Full vault audit listing all gold/silver lots, purity levels, fine gold equivalent, and inventory value"
            action={
              <Button
                size="sm"
                variant="outline"
                onClick={() => handleExport("Inventory Valuation Statement")}
                className="h-8 text-xs gap-1"
              >
                <Download className="size-3.5" /> Export Valuation Statement
              </Button>
            }
          >
            <div className="overflow-x-auto rounded-lg border border-border/70">
              {loading ? (
                <div className="flex items-center justify-center py-16 gap-2 text-muted-foreground">
                  <Loader2 className="size-5 animate-spin" /> Loading stock report...
                </div>
              ) : (
                <Table>
                  <TableHeader className="bg-muted/40">
                    <TableRow>
                      <TableHead>Lot Code</TableHead>
                      <TableHead>Metal Grade</TableHead>
                      <TableHead>Touch Purity</TableHead>
                      <TableHead className="text-right">Net Weight (g)</TableHead>
                      <TableHead className="text-right">Fine Weight (g)</TableHead>
                      <TableHead>Vault Location</TableHead>
                      <TableHead className="text-right">Estimated Value (₹)</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {lots.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={7} className="py-12 text-center text-muted-foreground text-sm">
                          No stock lots currently held in vault inventory.
                        </TableCell>
                      </TableRow>
                    ) : (
                      lots.map((l) => (
                        <TableRow key={l._id || l.lot}>
                          <TableCell className="num font-bold text-amber-700">{l.lot}</TableCell>
                          <TableCell className="font-semibold text-foreground">{l.metal}</TableCell>
                          <TableCell className="num text-muted-foreground">{l.purity}</TableCell>
                          <TableCell className="num text-right font-medium">{grams(l.netWt || l.weight || 0)}</TableCell>
                          <TableCell className="num text-right font-extrabold text-amber-800 dark:text-amber-300">
                            {grams(l.fineWt || l.weight * 0.916)}
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">{l.warehouse || "HQ Vault"}</TableCell>
                          <TableCell className="num text-right font-bold text-foreground">{inr(l.value || (l.weight || 0) * 8800)}</TableCell>
                        </TableRow>
                      ))
                    )}
                    {lots.length > 0 && (
                      <TableRow className="bg-amber-50/60 dark:bg-amber-950/40 font-bold border-t-2 border-amber-300">
                        <TableCell colSpan={3} className="font-extrabold text-foreground">
                          Total Vault Valuation
                        </TableCell>
                        <TableCell className="num text-right font-extrabold">{grams(totalGoldWeight + totalSilverWeight)}</TableCell>
                        <TableCell className="num text-right font-extrabold text-amber-800 dark:text-amber-300">
                          {grams(totalGoldWeight * 0.916)}
                        </TableCell>
                        <TableCell />
                        <TableCell className="num text-right font-extrabold text-amber-900 dark:text-amber-200">
                          {inr(totalStockValue)}
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              )}
            </div>
          </Panel>
        </TabsContent>

        {/* --- TAB 3: PARTY OUTSTANDINGS & BALANCES --- */}
        <TabsContent value="parties">
          <Panel
            title="Party Wise Accounts Receivables Ledger"
            subtitle="Current ledger position across retail customers"
            action={
              <Button
                size="sm"
                variant="outline"
                onClick={() => handleExport("Party Ledger Statement")}
                className="h-8 text-xs gap-1"
              >
                <Download className="size-3.5" /> Export Party Ledgers
              </Button>
            }
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between border-b border-border pb-2">
                <h3 className="font-bold text-sm text-foreground flex items-center gap-1.5">
                  <Users className="size-4 text-emerald-600" /> Customer Receivables ({customers.length})
                </h3>
                <span className="num font-extrabold text-sm text-emerald-700">{inr(totalReceivables)}</span>
              </div>
              <div className="rounded-lg border border-border/70 overflow-hidden">
                <Table>
                  <TableHeader className="bg-muted/40">
                    <TableRow>
                      <TableHead>Code</TableHead>
                      <TableHead>Customer / Firm</TableHead>
                      <TableHead>City</TableHead>
                      <TableHead className="text-right">Outstanding (₹)</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {customers.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={4} className="py-8 text-center text-muted-foreground text-xs">
                          No customers found in database.
                        </TableCell>
                      </TableRow>
                    ) : (
                      customers.map((c) => (
                        <TableRow key={c._id || c.code}>
                          <TableCell className="num text-xs font-semibold text-primary">{c.code}</TableCell>
                          <TableCell className="font-semibold text-foreground text-xs">{c.name}</TableCell>
                          <TableCell className="text-muted-foreground text-xs">{c.city}</TableCell>
                          <TableCell className="num text-right font-extrabold text-emerald-700 text-xs">{inr(c.outstanding || 0)}</TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </div>
          </Panel>
        </TabsContent>
      </Tabs>
    </div>
  );
}
