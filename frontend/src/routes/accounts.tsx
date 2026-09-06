import React, { useState, useEffect } from "react";
import { useLocation } from "react-router-dom";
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
  Plus,
  Users,
  Sparkles,
  BookOpen,
  Scale,
  Receipt,
  Building,
  CheckCircle2,
  Printer,
} from "lucide-react";

import { PageHeader, Panel, StatCard } from "@/components/erp/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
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
import { inr } from "@/lib/erp-data";
import {
  getLedgerEntriesApi,
  createLedgerEntryApi,
  deleteLedgerEntryApi,
  getInvoicesApi,
  getCustomersApi,
  getPurchaseOrdersApi,
  getKarigarsApi,
  getLotsApi,
} from "@/lib/api";

export function AccountsPage() {
  const [ledgerList, setLedgerList] = useState<any[]>([]);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [purchases, setPurchases] = useState<any[]>([]);
  const [karigars, setKarigars] = useState<any[]>([]);
  const [lots, setLots] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isNewVoucherOpen, setIsNewVoucherOpen] = useState(false);

  // New Voucher Form State
  const [voucherType, setVoucherType] = useState("Receipt Voucher");
  const [particulars, setParticulars] = useState("");
  const [partyName, setPartyName] = useState("");
  const [debit, setDebit] = useState("");
  const [credit, setCredit] = useState("");
  const [goldWeight, setGoldWeight] = useState("");
  const [remarks, setRemarks] = useState("");

  // Filters State
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedPartyFilter, setSelectedPartyFilter] = useState<string>("ALL");
  const [selectedHead, setSelectedHead] = useState<string>("all");

  const location = useLocation();

  const loadData = async () => {
    setLoading(true);
    const [ledData, invData, custData, purData, karData, lotData] = await Promise.all([
      getLedgerEntriesApi(),
      getInvoicesApi(),
      getCustomersApi(),
      getPurchaseOrdersApi(),
      getKarigarsApi(),
      getLotsApi(),
    ]);

    if (ledData) setLedgerList(ledData);
    if (invData) setInvoices(invData);
    if (custData) setCustomers(custData);
    if (purData) setPurchases(purData);
    if (karData) setKarigars(karData);
    if (lotData) setLots(lotData);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    const handleCustomOpen = (e: any) => {
      if (e.detail === "new_voucher") setIsNewVoucherOpen(true);
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Enter" || e.key === "Insert") {
        const activeModal = document.querySelector('[role="dialog"]');
        if (!activeModal) {
          if (e.target && (e.target as HTMLElement).tagName === "TEXTAREA") return;
          e.preventDefault();
          setIsNewVoucherOpen(true);
        }
      }
    };
    window.addEventListener("open-app-form", handleCustomOpen);
    window.addEventListener("keydown", handleKeyDown);

    if (location.search.includes("new=1")) {
      setIsNewVoucherOpen(true);
    }
    return () => {
      window.removeEventListener("open-app-form", handleCustomOpen);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [location.search]);

  const handleCreateVoucher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!particulars.trim()) {
      toast.error("Please enter particulars / account title");
      return;
    }
    const newEntry = {
      voucher: `VOUCH-${Date.now().toString().slice(-6)}`,
      date: new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }),
      voucherType,
      party: partyName || particulars,
      particulars: partyName ? `${particulars} (${partyName})` : particulars,
      debit: Number(debit) || 0,
      credit: Number(credit) || 0,
      goldWeight: Number(goldWeight) || 0,
      remarks,
    };
    const res = await createLedgerEntryApi(newEntry);
    if (res) {
      toast.success(`Voucher ${newEntry.voucher} created successfully!`);
      setIsNewVoucherOpen(false);
      setParticulars("");
      setPartyName("");
      setDebit("");
      setCredit("");
      setGoldWeight("");
      setRemarks("");
      loadData();
    }
  };

  const handleDeleteEntry = async (entry: any) => {
    if (!window.confirm(`Delete voucher "${entry.voucher}"? This cannot be undone.`)) return;
    const id = entry._id || entry.voucher;
    await deleteLedgerEntryApi(id);
    toast.success(`Voucher "${entry.voucher}" deleted`);
    loadData();
  };

  // Combine live system transactions into unified financial ledger
  const masterLedgerStream: any[] = [];

  // 1. Manual Vouchers
  ledgerList.forEach((e) => {
    masterLedgerStream.push({
      _id: e._id,
      date: e.date || "—",
      voucher: e.voucher || "VOUCHER",
      voucherType: e.voucherType || "Journal Voucher",
      party: e.party || e.particulars || "General Account",
      particulars: e.particulars || "Journal Entry",
      debit: Number(e.debit || 0),
      credit: Number(e.credit || 0),
      goldWeight: Number(e.goldWeight || 0),
      source: "Voucher",
    });
  });

  // 2. Invoices (Sales)
  invoices.forEach((inv) => {
    const billNo = inv.no || inv.billNo || "INV-0001";
    const totalAmt = Number(inv.total || inv.subtotal || 0);
    const paidAmt = Number((inv.cashAmount || 0) + (inv.onlineAmount || 0));
    const party = inv.partyName || inv.party || "Retailer Customer";

    // Sales Debit Entry
    masterLedgerStream.push({
      _id: `inv-dr-${inv._id || billNo}`,
      date: inv.date || "—",
      voucher: billNo,
      voucherType: "Sales Invoice",
      party,
      particulars: `Wholesale Sales Invoice — ${inv.items?.length || 1} Jewellery items`,
      debit: totalAmt,
      credit: 0,
      goldWeight: 0,
      source: "Invoice",
    });

    // Receipt Credit Entry (if paid)
    if (paidAmt > 0) {
      masterLedgerStream.push({
        _id: `inv-cr-${inv._id || billNo}`,
        date: inv.date || "—",
        voucher: `RCPT-${billNo}`,
        voucherType: "Receipt Voucher",
        party,
        particulars: `Payment Received against Bill #${billNo}`,
        debit: 0,
        credit: paidAmt,
        goldWeight: 0,
        source: "Invoice",
      });
    }
  });

  // 3. Purchase Orders
  purchases.forEach((po) => {
    const poNo = po.poNo || po.no || "PUR-0001";
    const totalAmt = Number(po.totalAmount || po.amount || 0);
    const party = po.supplierName || po.supplier || "Bullion Supplier";

    masterLedgerStream.push({
      _id: `pur-${po._id || poNo}`,
      date: po.date || "—",
      voucher: poNo,
      voucherType: "Purchase Order",
      party,
      particulars: `Pure Gold Purchase Inward — ${po.purity || "22K"} (${po.weight || 0}g)`,
      debit: 0,
      credit: totalAmt,
      goldWeight: Number(po.weight || 0),
      source: "Purchase",
    });
  });

  // Sort Chronologically
  masterLedgerStream.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  // Filtered List
  const filteredList = masterLedgerStream.filter((item) => {
    const matchesSearch =
      !searchQuery.trim() ||
      item.voucher?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.particulars?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.party?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.voucherType?.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesParty =
      selectedPartyFilter === "ALL" ||
      item.party?.toLowerCase().trim() === selectedPartyFilter.toLowerCase().trim();

    const matchesHead =
      selectedHead === "all" ||
      item.voucherType?.toLowerCase().includes(selectedHead.toLowerCase()) ||
      item.particulars?.toLowerCase().includes(selectedHead.toLowerCase());

    return matchesSearch && matchesParty && matchesHead;
  });

  // Financial Stats Summary
  const totalDebit = masterLedgerStream.reduce((s, e) => s + (e.debit || 0), 0);
  const totalCredit = masterLedgerStream.reduce((s, e) => s + (e.credit || 0), 0);
  const totalGoldReceivable = masterLedgerStream.reduce((s, e) => s + (e.goldWeight || 0), 0);
  const netBalance = totalDebit - totalCredit;

  // Extract Unique Party Names
  const allPartyNames = Array.from(
    new Set([
      ...customers.map((c) => c.name),
      ...karigars.map((k) => k.name),
      ...masterLedgerStream.map((l) => l.party).filter(Boolean),
    ])
  );

  return (
    <div className="mx-auto max-w-[1600px] space-y-6">
      <PageHeader
        title="Accounts & General Ledger"
        actions={
          <Button
            onClick={() => setIsNewVoucherOpen(true)}
            size="sm"
            className="gap-1.5 shadow-2xs font-semibold bg-amber-600 hover:bg-amber-700 text-white"
          >
            <Plus className="size-3.5" /> Post Daily Voucher (Alt+L)
          </Button>
        }
      />

      {/* Top Financial KPI Stat Cards */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Sales & Debit Posted"
          value={inr(totalDebit)}
          sub={`${masterLedgerStream.length} transactions recorded`}
          tone="gold"
          icon={Landmark}
        />
        <StatCard
          label="Total Receipts & Credit Posted"
          value={inr(totalCredit)}
          sub="Cash, RTGS & Purchase Bills"
          tone="diamond"
          icon={ArrowUpRight}
        />
        <StatCard
          label="Net Balance Position"
          value={inr(Math.abs(netBalance))}
          sub={netBalance >= 0 ? "Dr (Asset / Receivable Dues)" : "Cr (Liability / Payable Dues)"}
          tone="platinum"
          icon={ArrowDownLeft}
        />
        <StatCard
          label="Fine Gold Weight Ledger"
          value={`${totalGoldReceivable.toFixed(2)} g`}
          sub="Total Pure Gold Inward & Metal"
          tone="gold"
          icon={Sparkles}
        />
      </div>

      {/* Main Multi-Module Accounting Tabs Suite */}
      <Tabs defaultValue="daily" className="w-full">
        <TabsList className="bg-amber-500/10 p-1 border border-amber-200 rounded-2xl flex flex-wrap h-auto gap-1">
          <TabsTrigger value="daily" className="text-xs font-bold gap-1.5 rounded-xl px-4 py-1.5 data-[state=active]:bg-amber-600 data-[state=active]:text-white">
            <CalendarIcon className="size-3.5" /> Daily Day Book ({filteredList.length})
          </TabsTrigger>
          <TabsTrigger value="party-ledger" className="text-xs font-bold gap-1.5 rounded-xl px-4 py-1.5 text-muted-foreground data-[state=active]:bg-amber-600 data-[state=active]:text-white">
            <Users className="size-3.5" /> Party Account Khatta
          </TabsTrigger>
          <TabsTrigger value="gold-ledger" className="text-xs font-bold gap-1.5 rounded-xl px-4 py-1.5 text-muted-foreground data-[state=active]:bg-amber-600 data-[state=active]:text-white">
            <Sparkles className="size-3.5" /> Fine Gold Metal Ledger
          </TabsTrigger>
          <TabsTrigger value="account-books" className="text-xs font-bold gap-1.5 rounded-xl px-4 py-1.5 text-muted-foreground data-[state=active]:bg-amber-600 data-[state=active]:text-white">
            <BookOpen className="size-3.5" /> Account Books & Groups
          </TabsTrigger>
          <TabsTrigger value="trial" className="text-xs font-bold gap-1.5 rounded-xl px-4 py-1.5 text-muted-foreground data-[state=active]:bg-amber-600 data-[state=active]:text-white">
            <Scale className="size-3.5" /> Trial Balance & Profit
          </TabsTrigger>
        </TabsList>

        {/* --- TAB 1: DAILY DAY BOOK --- */}
        <TabsContent value="daily" className="mt-4 space-y-4">
          <Panel
            title="Daily Day Book"
            action={
              <div className="flex flex-wrap items-center gap-2">
                <Input
                  placeholder="Search voucher, party or description..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="h-8 text-xs w-56 font-medium"
                />
                <Select value={selectedHead} onValueChange={setSelectedHead}>
                  <SelectTrigger className="h-8 text-xs w-40 font-semibold">
                    <SelectValue placeholder="All Voucher Types" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Voucher Types</SelectItem>
                    <SelectItem value="Sales">Sales Invoices</SelectItem>
                    <SelectItem value="Receipt">Receipt Vouchers</SelectItem>
                    <SelectItem value="Payment">Payment Vouchers</SelectItem>
                    <SelectItem value="Purchase">Purchase Orders</SelectItem>
                    <SelectItem value="Journal">Journal Vouchers</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            }
          >
            <div className="rounded-2xl border border-amber-200/80 bg-card shadow-xs">
              {loading ? (
                <div className="flex items-center justify-center py-16 gap-2 text-muted-foreground">
                  <Loader2 className="size-5 animate-spin text-amber-600" /> Loading Master Day Book...
                </div>
              ) : (
                <Table>
                  <TableHeader className="bg-amber-50 dark:bg-amber-950 text-[11px] font-extrabold text-muted-foreground uppercase">
                    <TableRow>
                      <TableHead className="w-24 font-extrabold">DATE</TableHead>
                      <TableHead className="w-28 font-extrabold">VOUCHER #</TableHead>
                      <TableHead className="w-36 font-extrabold">TYPE</TableHead>
                      <TableHead className="font-extrabold">PARTY / ACCOUNT NAME</TableHead>
                      <TableHead className="font-extrabold">PARTICULARS & REMARKS</TableHead>
                      <TableHead className="text-right font-extrabold text-amber-800">DEBIT (₹)</TableHead>
                      <TableHead className="text-right font-extrabold text-emerald-700">CREDIT (₹)</TableHead>
                      <TableHead className="text-right w-14 font-extrabold">DEL</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody className="text-xs">
                    {filteredList.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={8} className="py-12 text-center text-muted-foreground">
                          No accounting ledger entries found matching your query.
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredList.map((e, idx) => (
                        <TableRow key={e._id || idx} className="hover:bg-amber-500/5 transition-colors">
                          <TableCell className="num text-muted-foreground font-mono">{e.date}</TableCell>
                          <TableCell className="num font-black text-amber-900 dark:text-amber-300">{e.voucher}</TableCell>
                          <TableCell>
                            <Badge
                              variant="outline"
                              className={`text-[10px] font-bold px-2 py-0.5 ${
                                e.voucherType?.includes("Sales")
                                  ? "bg-amber-100 text-amber-900 border-amber-300"
                                  : e.voucherType?.includes("Receipt")
                                  ? "bg-emerald-100 text-emerald-800 border-emerald-300"
                                  : e.voucherType?.includes("Purchase")
                                  ? "bg-blue-100 text-blue-800 border-blue-300"
                                  : "bg-purple-100 text-purple-800 border-purple-300"
                              }`}
                            >
                              {e.voucherType}
                            </Badge>
                          </TableCell>
                          <TableCell className="font-bold text-foreground">{e.party}</TableCell>
                          <TableCell className="text-muted-foreground max-w-[260px] truncate" title={e.particulars}>
                            {e.particulars}
                          </TableCell>
                          <TableCell className="num text-right font-black text-amber-900 dark:text-amber-300">
                            {e.debit ? inr(e.debit) : "—"}
                          </TableCell>
                          <TableCell className="num text-right font-black text-emerald-600">
                            {e.credit ? inr(e.credit) : "—"}
                          </TableCell>
                          <TableCell className="text-right">
                            {e.source === "Voucher" && (
                              <Button
                                size="icon"
                                variant="ghost"
                                className="size-7 text-muted-foreground hover:text-rose-600 hover:bg-rose-50"
                                onClick={() => handleDeleteEntry(e)}
                                title="Delete Voucher"
                              >
                                <Trash2 className="size-3.5" />
                              </Button>
                            )}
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

        {/* --- TAB 2: PARTY ACCOUNT KHATTA --- */}
        <TabsContent value="party-ledger" className="mt-4 space-y-4">
          <Panel
            title="Individual Party Ledger"
            action={
              <div className="flex items-center gap-2">
                <Label className="text-xs font-bold text-muted-foreground uppercase">Select Party:</Label>
                <Select value={selectedPartyFilter} onValueChange={setSelectedPartyFilter}>
                  <SelectTrigger className="h-8 text-xs w-64 font-bold bg-amber-50 dark:bg-amber-950 border-amber-300">
                    <SelectValue placeholder="All Party Accounts" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">All Party Accounts (Combined)</SelectItem>
                    {allPartyNames.map((name) => (
                      <SelectItem key={name} value={name}>
                        {name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            }
          >
            <div className="rounded-2xl border border-amber-200/80 bg-card text-xs shadow-xs">
              <Table>
                <TableHeader className="bg-amber-50 dark:bg-amber-950 text-[11px] font-extrabold text-muted-foreground uppercase">
                  <TableRow>
                    <TableHead className="w-24 font-extrabold">DATE</TableHead>
                    <TableHead className="w-28 font-extrabold">VOUCHER #</TableHead>
                    <TableHead className="w-36 font-extrabold">TRANSACTION TYPE</TableHead>
                    <TableHead className="font-extrabold">PARTY NAME</TableHead>
                    <TableHead className="font-extrabold">PARTICULARS</TableHead>
                    <TableHead className="text-right font-extrabold text-rose-700">UDHAR (DEBIT ₹)</TableHead>
                    <TableHead className="text-right font-extrabold text-emerald-700">JAMA (CREDIT ₹)</TableHead>
                    <TableHead className="text-right font-extrabold">RUNNING DUES (₹)</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(() => {
                    const partyList = masterLedgerStream.filter(
                      (item) => selectedPartyFilter === "ALL" || item.party?.toLowerCase().trim() === selectedPartyFilter.toLowerCase().trim()
                    );

                    if (partyList.length === 0) {
                      return (
                        <TableRow>
                          <TableCell colSpan={8} className="py-12 text-center text-muted-foreground">
                            No ledger transactions recorded for selected party "{selectedPartyFilter}".
                          </TableCell>
                        </TableRow>
                      );
                    }

                    let runningBal = 0;
                    const chronList = [...partyList].reverse();

                    return chronList.map((e, idx) => {
                      runningBal += Number(e.debit || 0) - Number(e.credit || 0);
                      return (
                        <TableRow key={idx} className="hover:bg-amber-500/5 transition-colors">
                          <TableCell className="num text-muted-foreground font-mono">{e.date}</TableCell>
                          <TableCell className="num font-black text-amber-900 dark:text-amber-300">{e.voucher}</TableCell>
                          <TableCell className="font-semibold text-foreground">{e.voucherType}</TableCell>
                          <TableCell className="font-bold text-foreground">{e.party}</TableCell>
                          <TableCell className="text-muted-foreground">{e.particulars}</TableCell>
                          <TableCell className="num text-right font-bold text-rose-700">{e.debit ? inr(e.debit) : "—"}</TableCell>
                          <TableCell className="num text-right font-bold text-emerald-700">{e.credit ? inr(e.credit) : "—"}</TableCell>
                          <TableCell className="num text-right font-black text-foreground">{inr(Math.abs(runningBal))} {runningBal >= 0 ? "Dr" : "Cr"}</TableCell>
                        </TableRow>
                      );
                    });
                  })()}
                </TableBody>
              </Table>
            </div>
          </Panel>
        </TabsContent>

        {/* --- TAB 3: FINE GOLD METAL LEDGER --- */}
        <TabsContent value="gold-ledger" className="mt-4 space-y-4">
          <Panel title="Fine Gold Metal Ledger (Fine Weight Jama / Udhar)">
            <div className="rounded-2xl border border-amber-200/80 bg-card text-xs shadow-xs">
              <Table>
                <TableHeader className="bg-amber-50 dark:bg-amber-950 text-[11px] font-extrabold text-muted-foreground uppercase">
                  <TableRow>
                    <TableHead className="w-24 font-extrabold">DATE</TableHead>
                    <TableHead className="w-28 font-extrabold">VOUCHER #</TableHead>
                    <TableHead className="font-extrabold">PARTY ACCOUNT</TableHead>
                    <TableHead className="font-extrabold">GOLD PARTICULARS & PURITY</TableHead>
                    <TableHead className="text-right font-extrabold text-amber-800">FINE GOLD INWARD (g)</TableHead>
                    <TableHead className="text-right font-extrabold text-rose-700">FINE GOLD OUTWARD (g)</TableHead>
                    <TableHead className="text-right font-extrabold">FINE GOLD BALANCE (g)</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(() => {
                    const goldEntries = masterLedgerStream.filter((e) => (e.goldWeight || 0) > 0 || e.voucherType?.includes("Gold"));
                    if (goldEntries.length === 0) {
                      return (
                        <TableRow>
                          <TableCell colSpan={7} className="py-12 text-center text-muted-foreground">
                            No fine gold metal weight transactions recorded yet.
                          </TableCell>
                        </TableRow>
                      );
                    }

                    let runningGold = 0;
                    return goldEntries.map((e, idx) => {
                      runningGold += Number(e.goldWeight || 0);
                      return (
                        <TableRow key={idx} className="hover:bg-amber-500/5 transition-colors">
                          <TableCell className="num text-muted-foreground font-mono">{e.date}</TableCell>
                          <TableCell className="num font-black text-amber-900 dark:text-amber-300">{e.voucher}</TableCell>
                          <TableCell className="font-bold text-foreground">{e.party}</TableCell>
                          <TableCell className="text-muted-foreground">{e.particulars}</TableCell>
                          <TableCell className="num text-right font-bold text-emerald-600">{(e.goldWeight || 0).toFixed(3)} g</TableCell>
                          <TableCell className="num text-right font-semibold text-muted-foreground">0.000 g</TableCell>
                          <TableCell className="num text-right font-black text-amber-900 dark:text-amber-200">{runningGold.toFixed(3)} g</TableCell>
                        </TableRow>
                      );
                    });
                  })()}
                </TableBody>
              </Table>
            </div>
          </Panel>
        </TabsContent>

        {/* --- TAB 4: ACCOUNT BOOKS & GROUPS --- */}
        <TabsContent value="account-books" className="mt-4 space-y-4">
          <Panel title="Account Books & Ledger Group Balances">
            <div className="grid gap-3 grid-cols-1 md:grid-cols-2 lg:grid-cols-3">
              {[
                { book: "Cash in Hand (Cash Book)", type: "Asset", debit: masterLedgerStream.reduce((s, e) => s + (e.voucherType === "Receipt Voucher" ? e.credit : 0), 0), credit: masterLedgerStream.reduce((s, e) => s + (e.voucherType === "Payment Voucher" ? e.debit : 0), 0) },
                { book: "Bank Accounts (HDFC / ICICI)", type: "Asset", debit: masterLedgerStream.reduce((s, e) => s + (e.voucherType === "Receipt Voucher" ? e.credit : 0), 0), credit: 0 },
                { book: "Sundry Debtors (Retailers)", type: "Asset / Dues", debit: customers.reduce((s, c) => s + (c.outstanding || 0), 0), credit: 0 },
                { book: "Sundry Creditors (Suppliers & Karigars)", type: "Liability", debit: 0, credit: purchases.reduce((s, p) => s + (p.totalAmount || p.amount || 0), 0) },
                { book: "Sales Account (Revenue)", type: "Income", debit: 0, credit: invoices.reduce((s, i) => s + (i.total || i.subtotal || 0), 0) },
                { book: "GST Output Tax Payable (3%)", type: "Tax Duty", debit: 0, credit: invoices.reduce((s, i) => s + (i.gst || (i.total ? i.total * 0.03 : 0)), 0) },
              ].map((b, idx) => (
                <div key={idx} className="p-4 rounded-2xl border border-amber-200/80 bg-card space-y-2 shadow-2xs">
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-sm text-foreground">{b.book}</span>
                    <Badge variant="outline" className="text-[10px] font-bold bg-amber-100 text-amber-900 border-amber-300">
                      {b.type}
                    </Badge>
                  </div>
                  <div className="flex items-center justify-between text-xs pt-1 border-t border-border/60">
                    <span className="text-muted-foreground">Debit: <strong className="text-emerald-600">{inr(b.debit)}</strong></span>
                    <span className="text-muted-foreground">Credit: <strong className="text-amber-700">{inr(b.credit)}</strong></span>
                  </div>
                  <div className="text-right font-black text-sm text-amber-900 dark:text-amber-300 pt-1">
                    Balance: {inr(Math.abs(b.debit - b.credit))} {b.debit >= b.credit ? "Dr" : "Cr"}
                  </div>
                </div>
              ))}
            </div>
          </Panel>
        </TabsContent>

        {/* --- TAB 5: TRIAL BALANCE & PROFIT & LOSS --- */}
        <TabsContent value="trial" className="mt-4 space-y-4">
          <Panel title="Trial Balance Statement (Double-Entry Verification)">
            <div className="rounded-2xl border border-amber-200/80 bg-card text-xs shadow-xs">
              <Table>
                <TableHeader className="bg-amber-50 dark:bg-amber-950 text-[11px] font-extrabold text-muted-foreground uppercase">
                  <TableRow>
                    <TableHead className="font-extrabold">LEDGER VOUCHER ACCOUNT HEAD</TableHead>
                    <TableHead className="text-right font-extrabold text-amber-800">TOTAL DEBIT (DEBIT ₹)</TableHead>
                    <TableHead className="text-right font-extrabold text-emerald-700">TOTAL CREDIT (CREDIT ₹)</TableHead>
                    <TableHead className="text-right font-extrabold">TOTAL VOUCHERS</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {[
                    "Sales Invoice",
                    "Receipt Voucher",
                    "Purchase Order",
                    "Journal Voucher",
                    "Payment Voucher",
                  ].map((type) => {
                    const entries = masterLedgerStream.filter((e) => e.voucherType === type);
                    const dr = entries.reduce((s, e) => s + (e.debit || 0), 0);
                    const cr = entries.reduce((s, e) => s + (e.credit || 0), 0);
                    return (
                      <TableRow key={type} className="hover:bg-amber-500/5 transition-colors">
                        <TableCell className="font-bold text-foreground">{type}</TableCell>
                        <TableCell className="num text-right font-extrabold text-amber-900 dark:text-amber-300">{dr ? inr(dr) : "—"}</TableCell>
                        <TableCell className="num text-right font-extrabold text-emerald-600">{cr ? inr(cr) : "—"}</TableCell>
                        <TableCell className="num text-right font-semibold text-muted-foreground">{entries.length}</TableCell>
                      </TableRow>
                    );
                  })}
                  <TableRow className="bg-amber-100/80 dark:bg-amber-950 font-black border-t-2 border-amber-400">
                    <TableCell className="font-black text-amber-950 dark:text-amber-100">
                      TOTAL BALANCED TRIAL BALANCE
                    </TableCell>
                    <TableCell className="num text-right font-black text-amber-950 dark:text-amber-100 text-sm">
                      {inr(totalDebit)}
                    </TableCell>
                    <TableCell className="num text-right font-black text-amber-950 dark:text-amber-100 text-sm">
                      {inr(totalCredit)}
                    </TableCell>
                    <TableCell className="num text-right font-black text-amber-950 dark:text-amber-100">
                      {masterLedgerStream.length}
                    </TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </div>
          </Panel>
        </TabsContent>
      </Tabs>

      {/* Post New Voucher Modal */}
      <Dialog open={isNewVoucherOpen} onOpenChange={setIsNewVoucherOpen}>
        <DialogContent className="sm:max-w-md border-amber-200 shadow-2xl p-6">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-extrabold text-amber-950 dark:text-amber-200">
              <Landmark className="size-5 text-amber-600" />
              Post Daily Accounting Voucher (Alt+L)
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateVoucher} className="space-y-4 py-2 text-xs">
            <div>
              <Label className="text-[11px] font-extrabold uppercase text-muted-foreground">Voucher Type</Label>
              <Select value={voucherType} onValueChange={setVoucherType}>
                <SelectTrigger className="mt-1 font-semibold">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Receipt Voucher">Receipt Voucher (Cash / RTGS Inward)</SelectItem>
                  <SelectItem value="Payment Voucher">Payment Voucher (Cash Outward)</SelectItem>
                  <SelectItem value="Journal Voucher">Journal Voucher (General Adjustment)</SelectItem>
                  <SelectItem value="Contra Voucher">Contra Voucher (Bank / Cash Transfer)</SelectItem>
                  <SelectItem value="Gold Metal Ledger">Fine Gold Metal Ledger Entry</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label className="text-[11px] font-extrabold uppercase text-muted-foreground">Particulars / Account Title *</Label>
              <Input
                value={particulars}
                onChange={(e) => setParticulars(e.target.value)}
                placeholder="e.g., Sales Receipt / Making Labour Charge"
                required
                className="mt-1 font-medium"
              />
            </div>

            <div>
              <Label className="text-[11px] font-extrabold uppercase text-muted-foreground">Party Account Name (Customer/Karigar/Supplier)</Label>
              <Input
                value={partyName}
                onChange={(e) => setPartyName(e.target.value)}
                placeholder="e.g., Shree Krishna Jewellers"
                className="mt-1 font-medium"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-[11px] font-extrabold uppercase text-muted-foreground">Debit (₹)</Label>
                <Input
                  type="number"
                  value={debit}
                  onChange={(e) => setDebit(e.target.value)}
                  placeholder="0.00"
                  className="mt-1 font-mono font-bold"
                />
              </div>
              <div>
                <Label className="text-[11px] font-extrabold uppercase text-muted-foreground">Credit (₹)</Label>
                <Input
                  type="number"
                  value={credit}
                  onChange={(e) => setCredit(e.target.value)}
                  placeholder="0.00"
                  className="mt-1 font-mono font-bold"
                />
              </div>
            </div>

            <div>
              <Label className="text-[11px] font-extrabold uppercase text-muted-foreground">Fine Gold Weight (g) [Optional]</Label>
              <Input
                type="number"
                step="0.001"
                value={goldWeight}
                onChange={(e) => setGoldWeight(e.target.value)}
                placeholder="0.000 g"
                className="mt-1 font-mono font-bold text-amber-700"
              />
            </div>

            <div>
              <Label className="text-[11px] font-extrabold uppercase text-muted-foreground">Remarks / Reference</Label>
              <Input
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="e.g., UTR / RTGS #HDFC009912"
                className="mt-1"
              />
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t">
              <Button type="button" variant="outline" size="sm" onClick={() => setIsNewVoucherOpen(false)}>
                Cancel (Esc)
              </Button>
              <Button type="submit" size="sm" className="bg-amber-600 hover:bg-amber-700 text-white font-bold">
                Post Voucher (Ctrl+Enter)
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
