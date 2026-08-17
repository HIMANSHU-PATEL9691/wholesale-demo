import { useState, useEffect } from "react";
import { toast } from "sonner";
import {
  Landmark,
  ArrowUpRight,
  ArrowDownLeft,
  Loader2,
  Trash2,
  Calendar as CalendarIcon,
  Filter,
  Layers,
  FileSpreadsheet,
} from "lucide-react";

import { PageHeader, Panel, StatCard } from "@/components/erp/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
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
import { inr } from "@/lib/erp-data";
import {
  getLedgerEntriesApi,
  createLedgerEntryApi,
  deleteLedgerEntryApi,
} from "@/lib/api";

export function AccountsPage() {
  const [ledgerList, setLedgerList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters State
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedMonth, setSelectedMonth] = useState<string>("all");
  const [selectedHead, setSelectedHead] = useState<string>("all");

  const loadData = async () => {
    setLoading(true);
    const data = await getLedgerEntriesApi();
    if (data) setLedgerList(data);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  // Overall Stats
  const totalDebit = ledgerList.reduce((s, e) => s + (e.debit || 0), 0);
  const totalCredit = ledgerList.reduce((s, e) => s + (e.credit || 0), 0);
  const netBalance = totalDebit - totalCredit;

  const handleDeleteEntry = async (entry: any) => {
    if (!confirm(`Delete voucher "${entry.voucher}"? This cannot be undone.`))
      return;
    const id = entry._id || entry.voucher;
    await deleteLedgerEntryApi(id);
    const fresh = await getLedgerEntriesApi();
    if (fresh) setLedgerList(fresh);
    else setLedgerList((prev) => prev.filter((e) => (e._id || e.voucher) !== id));
    toast.success(`Voucher "${entry.voucher}" deleted`);
  };

  // Group by Month logic for Monthly Ledger
  const monthlyGroups = ledgerList.reduce((acc: Record<string, any[]>, item) => {
    // Extract Month (e.g., "Aug 2026" or "08/2026")
    const dateStr = item.date || "Unknown";
    const monthKey = dateStr.includes(" ")
      ? dateStr.split(" ").slice(1).join(" ")
      : dateStr.length > 5
      ? dateStr.slice(3)
      : "Current Month";
    if (!acc[monthKey]) acc[monthKey] = [];
    acc[monthKey].push(item);
    return acc;
  }, {});

  const availableMonths = Object.keys(monthlyGroups);

  // Filtered List
  const filteredList = ledgerList.filter((item) => {
    const matchesSearch =
      searchQuery === "" ||
      item.voucher?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.particulars?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.voucherType?.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesMonth =
      selectedMonth === "all" || item.date?.includes(selectedMonth);

    const matchesHead =
      selectedHead === "all" ||
      item.particulars?.toLowerCase().includes(selectedHead.toLowerCase());

    return matchesSearch && matchesMonth && matchesHead;
  });

  return (
    <div className="mx-auto max-w-[1600px] space-y-6">
      <PageHeader
        eyebrow="Financial Accounting"
        title="Daily & Monthly Accounts Ledger"
        description="Complete double-entry trade ledger with Daily Day Book, Monthly Summaries, Account Heads, and Trial Balance."
      />

      {/* Financial KPI Summary Cards */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          label="Total Debit Posted"
          value={inr(totalDebit)}
          sub={`${ledgerList.length} vouchers recorded`}
          tone="gold"
          icon={Landmark}
        />
        <StatCard
          label="Total Credit Posted"
          value={inr(totalCredit)}
          sub="receipts & credit notes"
          tone="diamond"
          icon={ArrowUpRight}
        />
        <StatCard
          label="Net Balance Position"
          value={inr(Math.abs(netBalance))}
          sub={netBalance >= 0 ? "Dr (Asset / Receivable)" : "Cr (Liability / Payable)"}
          tone="platinum"
          icon={ArrowDownLeft}
        />
      </div>

      <Tabs defaultValue="daily">
        <TabsList className="bg-muted/50 p-1 flex-wrap">
          <TabsTrigger value="daily" className="text-xs font-semibold">
            <CalendarIcon className="size-3.5 mr-1" /> Daily Day Book ({filteredList.length})
          </TabsTrigger>
          <TabsTrigger value="monthly" className="text-xs font-semibold">
            <Layers className="size-3.5 mr-1" /> Monthly Ledger Summary
          </TabsTrigger>
          <TabsTrigger value="trial" className="text-xs font-semibold">
            <Landmark className="size-3.5 mr-1" /> Trial Balance
          </TabsTrigger>
        </TabsList>

        {/* --- TAB 1: DAILY DAY BOOK --- */}
        <TabsContent value="daily" className="mt-4 space-y-4">
          <Panel
            title="Daily Day Book Register"
            subtitle="Chronological daily transaction statement across sales, receipts, payments, and journal vouchers"
            action={
              <div className="flex flex-wrap items-center gap-2">
                <Input
                  placeholder="Search voucher or particulars..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="h-8 text-xs w-48"
                />
                <Select value={selectedHead} onValueChange={setSelectedHead}>
                  <SelectTrigger className="h-8 text-xs w-36">
                    <SelectValue placeholder="All Ledger Heads" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Particulars</SelectItem>
                    <SelectItem value="Debtors">Sundry Debtors</SelectItem>
                    <SelectItem value="Creditors">Sundry Creditors</SelectItem>
                    <SelectItem value="Bank">Bank Accounts</SelectItem>
                    <SelectItem value="Cash">Cash in Hand</SelectItem>
                    <SelectItem value="Sales">Sales Account</SelectItem>
                    <SelectItem value="Purchase">Purchase Account</SelectItem>
                    <SelectItem value="GST">GST Ledger</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            }
          >
            <div className="overflow-x-auto rounded-lg border border-border/70">
              {loading ? (
                <div className="flex items-center justify-center py-16 gap-2 text-muted-foreground">
                  <Loader2 className="size-5 animate-spin" /> Loading Day Book...
                </div>
              ) : (
                <Table>
                  <TableHeader className="bg-muted/40">
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Voucher No</TableHead>
                      <TableHead>Voucher Type</TableHead>
                      <TableHead>Particulars</TableHead>
                      <TableHead className="text-right">Debit (₹)</TableHead>
                      <TableHead className="text-right">Credit (₹)</TableHead>
                      <TableHead className="text-right w-14">Del</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredList.length === 0 ? (
                      <TableRow>
                        <TableCell
                          colSpan={7}
                          className="py-12 text-center text-muted-foreground text-sm"
                        >
                          No ledger entries found. Click "New Voucher" to post a daily transaction.
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredList.map((e) => (
                        <TableRow
                          key={e._id || e.voucher}
                          className="hover:bg-muted/30 transition-colors"
                        >
                          <TableCell className="num text-muted-foreground font-medium text-xs">
                            {e.date}
                          </TableCell>
                          <TableCell className="num font-semibold text-primary">
                            {e.voucher}
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant="outline"
                              className="text-[11px] bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border-amber-200"
                            >
                              {e.voucherType || "Journal Voucher"}
                            </Badge>
                          </TableCell>
                          <TableCell className="font-medium text-foreground">
                            {e.particulars}
                          </TableCell>
                          <TableCell className="num text-right font-semibold text-emerald-700 dark:text-emerald-400">
                            {e.debit ? inr(e.debit) : "—"}
                          </TableCell>
                          <TableCell className="num text-right font-semibold text-amber-700 dark:text-amber-400">
                            {e.credit ? inr(e.credit) : "—"}
                          </TableCell>
                          <TableCell className="text-right">
                            <Button
                              size="icon"
                              variant="ghost"
                              className="size-7 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                              onClick={() => handleDeleteEntry(e)}
                              title="Delete entry"
                            >
                              <Trash2 className="size-3.5" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              )}
            </div>
          </Panel>
        </TabsContent>

        {/* --- TAB 2: MONTHLY LEDGER SUMMARY --- */}
        <TabsContent value="monthly" className="mt-4 space-y-4">
          <Panel
            title="Monthly Ledger Breakdown"
            subtitle="Consolidated monthly debits, credits, and net trading balances"
          >
            {availableMonths.length === 0 ? (
              <div className="py-12 text-center text-muted-foreground text-sm">
                No transactions recorded yet to generate monthly summaries.
              </div>
            ) : (
              <div className="space-y-6">
                {availableMonths.map((mKey) => {
                  const mEntries = monthlyGroups[mKey] || [];
                  const mDr = mEntries.reduce((s, e) => s + (e.debit || 0), 0);
                  const mCr = mEntries.reduce((s, e) => s + (e.credit || 0), 0);
                  const mNet = mDr - mCr;

                  return (
                    <div
                      key={mKey}
                      className="rounded-lg border border-border/80 p-4 bg-card space-y-3"
                    >
                      <div className="flex items-center justify-between border-b border-border pb-2">
                        <div>
                          <h3 className="font-bold text-base text-foreground">
                            {mKey} Ledger Summary
                          </h3>
                          <p className="text-xs text-muted-foreground">
                            {mEntries.length} total entries recorded
                          </p>
                        </div>
                        <div className="flex gap-4 text-xs font-mono">
                          <div>
                            <span className="text-muted-foreground">Total Dr: </span>
                            <span className="font-bold text-emerald-700">{inr(mDr)}</span>
                          </div>
                          <div>
                            <span className="text-muted-foreground">Total Cr: </span>
                            <span className="font-bold text-amber-700">{inr(mCr)}</span>
                          </div>
                          <div>
                            <span className="text-muted-foreground">Net Position: </span>
                            <span className="font-extrabold text-foreground">{inr(Math.abs(mNet))}</span>
                          </div>
                        </div>
                      </div>

                      <Table>
                        <TableHeader className="bg-muted/30">
                          <TableRow>
                            <TableHead className="w-28">Date</TableHead>
                            <TableHead className="w-32">Voucher</TableHead>
                            <TableHead>Particulars</TableHead>
                            <TableHead className="text-right">Debit (₹)</TableHead>
                            <TableHead className="text-right">Credit (₹)</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {mEntries.map((e) => (
                            <TableRow key={e._id || e.voucher}>
                              <TableCell className="num text-muted-foreground text-xs">
                                {e.date}
                              </TableCell>
                              <TableCell className="num font-semibold text-primary">
                                {e.voucher}
                              </TableCell>
                              <TableCell className="text-foreground font-medium">
                                {e.particulars}
                              </TableCell>
                              <TableCell className="num text-right font-medium">
                                {e.debit ? inr(e.debit) : "—"}
                              </TableCell>
                              <TableCell className="num text-right font-medium">
                                {e.credit ? inr(e.credit) : "—"}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  );
                })}
              </div>
            )}
          </Panel>
        </TabsContent>

        {/* --- TAB 3: TRIAL BALANCE --- */}
        <TabsContent value="trial" className="mt-4">
          <Panel title="Trial Balance (Double-Entry Balanced Verification)">
            <div className="overflow-x-auto rounded-lg border border-border/70">
              <Table>
                <TableHeader className="bg-muted/40">
                  <TableRow>
                    <TableHead>Voucher / Ledger Type</TableHead>
                    <TableHead className="text-right">Total Debit (₹)</TableHead>
                    <TableHead className="text-right">Total Credit (₹)</TableHead>
                    <TableHead className="text-right">Voucher Count</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {[
                    "Journal Voucher",
                    "Receipt Voucher",
                    "Payment Voucher",
                    "Contra Voucher",
                  ].map((type) => {
                    const entries = ledgerList.filter(
                      (e) => e.voucherType === type || (!e.voucherType && type === "Journal Voucher")
                    );
                    const dr = entries.reduce((s, e) => s + (e.debit || 0), 0);
                    const cr = entries.reduce((s, e) => s + (e.credit || 0), 0);
                    return (
                      <TableRow key={type} className="hover:bg-muted/30">
                        <TableCell className="font-semibold text-foreground">
                          {type}
                        </TableCell>
                        <TableCell className="num text-right font-medium">
                          {dr ? inr(dr) : "—"}
                        </TableCell>
                        <TableCell className="num text-right font-medium">
                          {cr ? inr(cr) : "—"}
                        </TableCell>
                        <TableCell className="num text-right text-muted-foreground">
                          {entries.length}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                  <TableRow className="bg-amber-50/60 dark:bg-amber-950/40 font-bold border-t-2 border-amber-300">
                    <TableCell className="font-extrabold text-foreground">
                      Total Balanced Trial Balance
                    </TableCell>
                    <TableCell className="num text-right font-extrabold text-amber-900 dark:text-amber-300">
                      {inr(totalDebit)}
                    </TableCell>
                    <TableCell className="num text-right font-extrabold text-amber-900 dark:text-amber-300">
                      {inr(totalCredit)}
                    </TableCell>
                    <TableCell className="num text-right text-muted-foreground">
                      {ledgerList.length}
                    </TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </div>
          </Panel>
        </TabsContent>
      </Tabs>
    </div>
  );
}
