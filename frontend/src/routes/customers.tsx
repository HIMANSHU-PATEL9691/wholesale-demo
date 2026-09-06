import { useState, useEffect } from "react";
import { useLocation } from "react-router-dom";
import {
  Users,
  Plus,
  Search,
  DollarSign,
  ShieldCheck,
  Eye,
  Trash2,
  Printer,
  CreditCard,
  AlertTriangle,
  Receipt,
  Phone,
  Mail,
  MapPin,
  FileText,
  UserCheck,
  Edit,
  CheckCircle2,
  Building,
  LayoutGrid,
  ListFilter,
  MessageSquare,
  Sparkles,
  ArrowUpRight,
  Filter,
  ExternalLink,
  Bell,
  Calendar,
  TrendingUp,
  Wallet,
  Landmark,
  Clock,
  Smartphone,
  Boxes,
  Layers,
  ArrowDownLeft,
  Scale,
  Package,
} from "lucide-react";
import { toast } from "sonner";

import { PageHeader, Panel, StatCard, StatusPill } from "@/components/erp/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
import { inr, grams, getNextCustomerCode } from "@/lib/erp-data";
import {
  getCustomersApi,
  createCustomerApi,
  updateCustomerApi,
  deleteCustomerApi,
  createNotificationApi,
  getInvoicesApi,
  getPurchaseOrdersApi,
  updateInvoiceApi,
  createLedgerEntryApi,
  getLedgerEntriesApi,
  deleteLedgerEntryApi,
} from "@/lib/api";

// Account Groups Master (MMI ERP)
const ACCOUNT_GROUPS = [
  "CUSTOMER",
  "SUPPLIER",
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
  "KARIGAR",
];

export function CustomersPage() {
  const [customerList, setCustomerList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // View Mode & Filters
  const [viewMode, setViewMode] = useState<"table" | "grid">("table");
  const [activeTab, setActiveTab] = useState("all"); // 'all', 'customers', 'suppliers', 'karigars'
  const [q, setQ] = useState("");

  const [invoiceList, setInvoiceList] = useState<any[]>([]);
  const [purchaseList, setPurchaseList] = useState<any[]>([]);
  const [ledgerList, setLedgerList] = useState<any[]>([]);

  // Selected party for actions & Item Movement Drawer
  const [selectedParty, setSelectedParty] = useState<any | null>(null);
  const [isItemLedgerOpen, setIsItemLedgerOpen] = useState(false);
  const [itemLedgerTab, setItemLedgerTab] = useState("all");

  // State: MMI Accounts Info Master Form Modal
  const [isAccountModalOpen, setIsAccountModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<"ADD" | "EDIT">("ADD");

  // Form State: MMI Party Master (Screenshot 2, 3, 4, 5)
  const [acNo, setAcNo] = useState("");
  const [name, setName] = useState("");
  const [group, setGroup] = useState("CUSTOMER");
  const [address, setAddress] = useState("");
  const [locationStr, setLocationStr] = useState("");
  const [city, setCity] = useState("Surat");
  const [state, setState] = useState("Gujarat");
  const [country, setCountry] = useState("India");
  const [pin, setPin] = useState("");
  const [phone, setPhone] = useState("");
  const [mobile, setMobile] = useState("");
  const [email, setEmail] = useState("");
  const [gstin, setGstin] = useState("");
  const [pan, setPan] = useState("");
  const [remarks, setRemarks] = useState("");

  // Triple Opening Balance State (MMI Screenshot 3, 4, 5)
  const [goldFineOpening, setGoldFineOpening] = useState("0.000");
  const [goldFineType, setGoldFineType] = useState<"Dr" | "Cr">("Dr");
  const [silverFineOpening, setSilverFineOpening] = useState("0.000");
  const [silverFineType, setSilverFineType] = useState<"Dr" | "Cr">("Dr");
  const [cashAmountOpening, setCashAmountOpening] = useState("0.00");
  const [cashAmountType, setCashAmountType] = useState<"Dr" | "Cr">("Dr");
  const [balDate, setBalDate] = useState(new Date().toISOString().split("T")[0]);
  const [profitPercent, setProfitPercent] = useState("0.00");

  // Entry Modals (Metal Jama/Udhar & Cash Money Jama/Udhar)
  const [isMetalOpen, setIsMetalOpen] = useState(false);
  const [metalType, setMetalType] = useState("Jama (Credit Gold Received)");
  const [grossWeight, setGrossWeight] = useState("");
  const [purity, setPurity] = useState("99.90");
  const [metalNotes, setMetalNotes] = useState("");
  const [metalDate, setMetalDate] = useState<string>(new Date().toISOString().split("T")[0] || "");

  const [isMoneyOpen, setIsMoneyOpen] = useState(false);
  const [moneyType, setMoneyType] = useState("Jama (Credit Payment Received)");
  const [moneyAmount, setMoneyAmount] = useState("");
  const [moneyMode, setMoneyMode] = useState("RTGS / NEFT");
  const [moneyRef, setMoneyRef] = useState("");
  const [moneyNotes, setMoneyNotes] = useState("");
  const [moneyDate, setMoneyDate] = useState<string>(new Date().toISOString().split("T")[0] || "");

  const loadData = async () => {
    setLoading(true);
    const [custData, invData, purData, ledData] = await Promise.all([
      getCustomersApi(),
      getInvoicesApi(),
      getPurchaseOrdersApi(),
      getLedgerEntriesApi(),
    ]);
    setCustomerList(custData || []);
    setInvoiceList(invData || []);
    setPurchaseList(purData || []);
    setLedgerList(ledData || []);
    setLoading(false);
  };

  const location = useLocation();

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    const handleCustomOpen = (e: any) => {
      if (e.detail === "new_customer") {
        handleOpenAddModal("CUSTOMER");
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Enter" || e.key === "Insert") {
        const activeModal = document.querySelector('[role="dialog"]');
        if (!activeModal) {
          if (e.target && (e.target as HTMLElement).tagName === "TEXTAREA") return;
          e.preventDefault();
          handleOpenAddModal("CUSTOMER");
        }
      }
    };
    window.addEventListener("open-app-form", handleCustomOpen);
    window.addEventListener("keydown", handleKeyDown);

    if (location.search.includes("new=1")) {
      handleOpenAddModal("CUSTOMER");
    }
    return () => {
      window.removeEventListener("open-app-form", handleCustomOpen);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [location.search]);

  // Open Add Account Master Modal
  const handleOpenAddModal = (defaultGroup: string = "CUSTOMER") => {
    setModalMode("ADD");
    setSelectedParty(null);
    setName("");
    setGroup(defaultGroup);
    const nextNo = String(1001 + customerList.length);
    setAcNo(nextNo);
    setAddress("");
    setLocationStr("");
    setCity("Surat");
    setState("Gujarat");
    setCountry("India");
    setPin("");
    setPhone("");
    setMobile("");
    setEmail("");
    setGstin("");
    setPan("");
    setRemarks("");

    setGoldFineOpening("0.000");
    setGoldFineType("Dr");
    setSilverFineOpening("0.000");
    setSilverFineType("Dr");
    setCashAmountOpening("0.00");
    setCashAmountType("Dr");
    setBalDate(new Date().toISOString().split("T")[0]);
    setProfitPercent("0.00");

    setIsAccountModalOpen(true);
  };

  // Open Edit Account Master Modal
  const handleOpenEditModal = (party: any) => {
    setModalMode("EDIT");
    setSelectedParty(party);
    setName(party.name || "");
    setGroup(party.group || "CUSTOMER");
    setAcNo(party.acNo || party.code || "1001");
    setAddress(party.address || "");
    setCity(party.city || "Surat");
    setState(party.state || "Gujarat");
    setPhone(party.phone || "");
    setEmail(party.email || "");
    setGstin(party.gstin || "");
    setPan(party.pan || "");
    setRemarks(party.notes || "");

    const op = party.openingBalance || {};
    setGoldFineOpening(String(op.goldFine || party.goldBalance || "0.000"));
    setGoldFineType(op.goldFineType || "Dr");
    setSilverFineOpening(String(op.silverFine || "0.000"));
    setSilverFineType(op.silverFineType || "Dr");
    setCashAmountOpening(String(op.amount || party.outstanding || "0.00"));
    setCashAmountType(op.amountType || "Dr");
    setBalDate(op.balDate || new Date().toISOString().split("T")[0]);
    setProfitPercent(String(op.profitPercent || "0.00"));

    setIsAccountModalOpen(true);
  };

  // Save MMI Account Master
  const handleSaveAccountMaster = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error("Please enter Account Name");
      return;
    }

    const goldFineVal = Number(goldFineOpening) || 0;
    const silverFineVal = Number(silverFineOpening) || 0;
    const cashAmtVal = Number(cashAmountOpening) || 0;

    const partyPayload = {
      code: acNo ? `AC-${acNo}` : getNextCustomerCode(customerList),
      acNo: acNo || "1001",
      name: name.trim(),
      type: group === "SUPPLIER" ? "Supplier" : group === "KARIGAR" ? "Karigar" : "Customer",
      group: group,
      city: city || "Surat",
      state: state || "Gujarat",
      phone: phone || mobile,
      email: email,
      gstin: gstin,
      pan: pan,
      address: address,
      notes: remarks,
      credit: 5000000,
      outstanding: cashAmountType === "Dr" ? cashAmtVal : -cashAmtVal,
      goldBalance: goldFineType === "Dr" ? goldFineVal : -goldFineVal,
      openingBalance: {
        goldFine: goldFineVal,
        goldFineType: goldFineType,
        silverFine: silverFineVal,
        silverFineType: silverFineType,
        amount: cashAmtVal,
        amountType: cashAmountType,
        balDate: balDate,
        profitPercent: Number(profitPercent) || 0,
      },
    };

    try {
      if (modalMode === "EDIT" && selectedParty) {
        const id = selectedParty._id || selectedParty.code;
        await updateCustomerApi(id, partyPayload);
        setCustomerList((prev) => prev.map((c) => ((c._id || c.code) === id ? { ...c, ...partyPayload } : c)));
        toast.success(`Account Master "${name}" updated successfully!`);
      } else {
        const saved = await createCustomerApi(partyPayload);
        setCustomerList([saved || partyPayload, ...customerList]);
        toast.success(`Account Master "${name}" (${group}) created successfully!`);
      }
      setIsAccountModalOpen(false);
    } catch (err: any) {
      toast.error(err?.message || "Failed to save Account Master");
    }
  };

  // Delete Party
  const handleDeleteParty = async (party: any) => {
    if (!confirm(`Are you sure you want to delete Account Master "${party.name}"?`)) return;
    const id = party._id || party.code;
    await deleteCustomerApi(id);
    setCustomerList((prev) => prev.filter((c) => (c._id || c.code) !== id));
    toast.success(`Account "${party.name}" deleted successfully`);
  };

  // Save Metal Entry (Jama / Udhar)
  const handleSaveMetalEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedParty || !grossWeight || Number(grossWeight) <= 0) {
      toast.error("Please enter valid fine gold weight");
      return;
    }
    const grossWt = Number(grossWeight);
    const pur = Number(purity) || 100;
    const fineWt = (grossWt * pur) / 100;
    const isJama = metalType.includes("Jama");

    const currentGoldBal = selectedParty.goldBalance || 0;
    const newGoldBal = isJama ? currentGoldBal - fineWt : currentGoldBal + fineWt;

    try {
      await updateCustomerApi(selectedParty._id || selectedParty.code, { goldBalance: newGoldBal });

      const vnum = `GLD-${Date.now().toString().slice(-6)}`;
      await createLedgerEntryApi({
        vno: vnum,
        voucher: vnum,
        date: metalDate || new Date().toISOString().split("T")[0],
        party: selectedParty.name,
        account: selectedParty.name,
        particulars: `Fine Gold ${isJama ? "Jama (Credit Deposit)" : "Udhar (Debit Issue)"} - ${grossWt}g @ ${pur}% (${fineWt.toFixed(3)}g fine) ${metalNotes ? `- ${metalNotes}` : ""}`,
        debit: isJama ? 0 : fineWt,
        credit: isJama ? fineWt : 0,
        balance: newGoldBal,
        voucherType: "Gold Metal Ledger",
      });

      await loadData();
      setIsMetalOpen(false);
      setGrossWeight("");
      toast.success(`Fine Gold ${isJama ? "Credit (Jama)" : "Debit (Udhar)"} of ${fineWt.toFixed(3)}g recorded for ${selectedParty.name}`);
    } catch (err: any) {
      toast.error("Failed to save Fine Gold entry");
    }
  };

  // Save Money Entry (Jama / Udhar)
  const handleSaveMoneyEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedParty || !moneyAmount || Number(moneyAmount) <= 0) {
      toast.error("Please enter valid money amount");
      return;
    }
    const amt = Number(moneyAmount);
    const isJama = moneyType.includes("Jama");
    const currentCash = selectedParty.outstanding || 0;
    const newCashBal = isJama ? currentCash - amt : currentCash + amt;

    try {
      await updateCustomerApi(selectedParty._id || selectedParty.code, { outstanding: newCashBal });

      const vnum = `CSH-${Date.now().toString().slice(-6)}`;
      await createLedgerEntryApi({
        vno: vnum,
        voucher: vnum,
        date: moneyDate || new Date().toISOString().split("T")[0],
        party: selectedParty.name,
        account: selectedParty.name,
        particulars: `Money ${isJama ? "Jama (Credit Received)" : "Udhar (Debit Charge)"} via ${moneyMode} ${moneyRef ? `- Ref: ${moneyRef}` : ""} ${moneyNotes ? `(${moneyNotes})` : ""}`,
        debit: isJama ? 0 : amt,
        credit: isJama ? amt : 0,
        balance: newCashBal,
        voucherType: "Cash Money Ledger",
      });

      await loadData();
      setIsMoneyOpen(false);
      setMoneyAmount("");
      toast.success(`Money ${isJama ? "Jama" : "Udhar"} of ${inr(amt)} recorded for ${selectedParty.name}`);
    } catch (err: any) {
      toast.error("Failed to save Money entry");
    }
  };

  // Filter Party Directory
  const filteredParties = customerList.filter((c) => {
    const groupUpper = (c.group || "").toUpperCase();
    const typeUpper = (c.type || "").toUpperCase();

    if (activeTab === "customers" && !groupUpper.includes("CUSTOMER") && !typeUpper.includes("CUSTOMER") && typeUpper !== "WHOLESALER" && typeUpper !== "RETAILER") return false;
    if (activeTab === "suppliers" && !groupUpper.includes("SUPPLIER") && !typeUpper.includes("SUPPLIER")) return false;
    if (activeTab === "karigars" && !groupUpper.includes("KARIGAR") && !typeUpper.includes("KARIGAR")) return false;

    if (q.trim()) {
      const search = q.toLowerCase();
      const match =
        (c.name && c.name.toLowerCase().includes(search)) ||
        (c.phone && c.phone.toLowerCase().includes(search)) ||
        (c.city && c.city.toLowerCase().includes(search)) ||
        (c.group && c.group.toLowerCase().includes(search)) ||
        (c.gstin && c.gstin.toLowerCase().includes(search));
      if (!match) return false;
    }

    return true;
  });

  // Calculate party-wise Item Movements ("Kis Customer/Supplier Ko Kitna Item Diya Ya Liya")
  const getPartyItemMovements = (partyName: string) => {
    if (!partyName) return { itemsGiven: [], itemsTaken: [], totalGivenWt: 0, totalTakenWt: 0, totalGivenVal: 0, totalTakenVal: 0 };
    const pLower = partyName.toLowerCase().trim();

    // Items Given (Diya / Sold / Sales Invoices)
    const itemsGiven: any[] = [];
    invoiceList.forEach((inv) => {
      if ((inv.customerName || inv.customer || "").toLowerCase().trim() === pLower) {
        if (inv.items && inv.items.length > 0) {
          inv.items.forEach((item: any) => {
            itemsGiven.push({
              type: "ITEM GIVEN (DIYA / SALE)",
              date: inv.date || inv.createdAt?.split("T")[0] || "2026-08-22",
              vno: inv.invoiceNo || inv.no || "INV-001",
              itemName: item.itemName || "Jewellery Item",
              purity: item.purity || inv.purity || "22K (916)",
              qty: item.pieces || item.qty || 1,
              grossWeight: item.grossWeight || item.weight || 0,
              fineWeight: item.netWeight || item.fineGoldWeight || item.weight || 0,
              rate: item.rate || inv.metalRate || 0,
              totalAmount: item.total || item.amount || (item.qty * item.rate) || 0,
            });
          });
        } else {
          itemsGiven.push({
            type: "ITEM GIVEN (DIYA / SALE)",
            date: inv.date || inv.createdAt?.split("T")[0] || "2026-08-22",
            vno: inv.invoiceNo || inv.no || "INV-001",
            itemName: inv.itemName || "Custom Gold Ornament",
            purity: inv.purity || "22K (916)",
            qty: inv.pieces || 1,
            grossWeight: inv.weight || 0,
            fineWeight: inv.fineGoldWeight || inv.weight || 0,
            rate: inv.metalRate || 0,
            totalAmount: inv.totalAmount || inv.amount || 0,
          });
        }
      }
    });

    // Items Taken (Liya / Purchased / Inward Vouchers)
    const itemsTaken: any[] = [];
    purchaseList.forEach((po) => {
      if ((po.supplier || "").toLowerCase().trim() === pLower) {
        if (po.items && po.items.length > 0) {
          po.items.forEach((item: any) => {
            itemsTaken.push({
              type: "ITEM TAKEN (LIYA / PURCHASE)",
              date: po.date || po.createdAt?.split("T")[0] || "2026-08-22",
              vno: po.no || "PUR-001",
              itemName: item.itemName || "Inward Bullion Item",
              purity: item.remarks || po.purity || "24K (999.9)",
              qty: item.qty || 1,
              grossWeight: item.qty || 0,
              fineWeight: item.qty || 0,
              rate: item.rate || 0,
              totalAmount: item.total || 0,
            });
          });
        } else {
          itemsTaken.push({
            type: "ITEM TAKEN (LIYA / PURCHASE)",
            date: po.date || po.createdAt?.split("T")[0] || "2026-08-22",
            vno: po.no || "PUR-001",
            itemName: po.itemName || "Pure Fine Gold Bar 24K",
            purity: po.purity || "24K (999.9)",
            qty: po.pieces || 1,
            grossWeight: po.weight || 0,
            fineWeight: po.fineGoldWeight || po.weight || 0,
            rate: po.rate || 9840,
            totalAmount: po.amount || 0,
          });
        }
      }
    });

    const totalGivenWt = itemsGiven.reduce((s, i) => s + (i.fineWeight || 0), 0);
    const totalTakenWt = itemsTaken.reduce((s, i) => s + (i.fineWeight || 0), 0);
    const totalGivenVal = itemsGiven.reduce((s, i) => s + (i.totalAmount || 0), 0);
    const totalTakenVal = itemsTaken.reduce((s, i) => s + (i.totalAmount || 0), 0);

    return { itemsGiven, itemsTaken, totalGivenWt, totalTakenWt, totalGivenVal, totalTakenVal };
  };

  const totalCustomerCount = customerList.filter((c) => (c.group || "").includes("CUSTOMER") || c.type === "Customer" || c.type === "Wholesaler" || c.type === "Retailer").length;
  const totalSupplierCount = customerList.filter((c) => (c.group || "").includes("SUPPLIER") || c.type === "Supplier").length;
  const totalOutstandingCash = customerList.reduce((s, c) => s + (c.outstanding || 0), 0);
  const totalOutstandingGold = customerList.reduce((s, c) => s + (c.goldBalance || 0), 0);

  return (
    <div className="mx-auto max-w-[1600px] space-y-6">
      {/* Top Header */}
      <PageHeader
        title="Party Accounts & Customer Dues"
        description="Manage customer party directory, outstanding cash/fine balances, and ledger movement."
        actions={
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              onClick={() => handleOpenAddModal("SUPPLIER")}
              variant="outline"
              className="gap-1.5 font-bold border-amber-300 text-amber-900 bg-amber-50 dark:bg-amber-950 dark:text-amber-300"
            >
              <Plus className="size-4" /> + Add Supplier Master
            </Button>
            <Button
              size="sm"
              onClick={() => handleOpenAddModal("CUSTOMER")}
              className="gap-1.5 font-bold bg-amber-600 hover:bg-amber-700 text-white shadow-sm"
            >
              <Plus className="size-4" /> + Add Customer Master
            </Button>
          </div>
        }
      />

      {/* KPI Stats Cards */}
      <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Customer Accounts"
          value={String(totalCustomerCount)}
          sub="active buyers & retail ledgers"
          tone="gold"
          icon={Users}
        />
        <StatCard
          label="Total Supplier Accounts"
          value={String(totalSupplierCount)}
          sub="refineries & bullion vendors"
          tone="gold"
          icon={Building}
        />
        <StatCard
          label="Total Fine Gold Receivable (Dr)"
          value={grams(totalOutstandingGold)}
          sub="fine gold pending from parties"
          tone="gold"
          icon={Scale}
        />
        <StatCard
          label="Total Cash Balance Receivable"
          value={inr(totalOutstandingCash)}
          sub="net ledger cash outstanding"
          tone="silver"
          icon={Wallet}
        />
      </div>

      {/* Directory & Tabs */}
      <Tabs defaultValue="all" value={activeTab} onValueChange={setActiveTab} className="w-full">
        <div className="flex flex-wrap items-center justify-between gap-3 bg-card border border-border/70 p-2.5 rounded-xl">
          <TabsList className="bg-muted/60 p-1 border border-border/60">
            <TabsTrigger value="all" className="text-xs font-semibold">
              All Accounts ({customerList.length})
            </TabsTrigger>
            <TabsTrigger value="customers" className="text-xs font-semibold">
              Customers ({totalCustomerCount})
            </TabsTrigger>
            <TabsTrigger value="suppliers" className="text-xs font-semibold">
              Suppliers ({totalSupplierCount})
            </TabsTrigger>
            <TabsTrigger value="karigars" className="text-xs font-semibold">
              Karigars & Others
            </TabsTrigger>
          </TabsList>

          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant={viewMode === "table" ? "default" : "outline"}
              className="h-8 text-xs font-bold gap-1"
              onClick={() => setViewMode("table")}
            >
              <FileText className="size-3.5" /> Table View
            </Button>
            <Button
              size="sm"
              variant={viewMode === "grid" ? "default" : "outline"}
              className="h-8 text-xs font-bold gap-1"
              onClick={() => setViewMode("grid")}
            >
              <LayoutGrid className="size-3.5" /> Grid Cards
            </Button>
          </div>
        </div>

        <TabsContent value={activeTab} className="mt-3">
          <Panel
            title="Party Accounts Directory"
          >
            {/* Search Filter */}
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div className="relative w-full sm:w-80">
                <Search className="size-4 absolute left-3 top-2.5 text-muted-foreground" />
                <Input
                  placeholder="Search by party name, city, phone, GSTIN..."
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  className="pl-9 h-9 text-xs bg-background border-border/80 focus-visible:ring-amber-500"
                />
              </div>
              <div className="text-xs text-muted-foreground font-medium">
                Showing <strong className="text-foreground">{filteredParties.length}</strong> of {customerList.length} accounts
              </div>
            </div>

            {viewMode === "table" ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-12 text-center">S.No</TableHead>
                    <TableHead>Account Name & Group</TableHead>
                    <TableHead>A/c No & City</TableHead>
                    <TableHead>Contact & GSTIN</TableHead>
                    <TableHead className="text-right">Gold Fine Bal (g)</TableHead>
                    <TableHead className="text-right">Cash Amount Bal (₹)</TableHead>
                    <TableHead className="text-right">Item Log & Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredParties.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center py-10 text-muted-foreground">
                        No party accounts found. Click <strong>"+ Add Customer Master"</strong> or <strong>"+ Add Supplier Master"</strong>.
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredParties.map((party, idx) => {
                      const goldBal = party.goldBalance || 0;
                      const cashBal = party.outstanding || 0;
                      const isSupplier = (party.group || "").includes("SUPPLIER");

                      return (
                        <TableRow key={party._id || party.code} className="hover:bg-muted/40 transition-colors">
                          <TableCell className="num font-bold text-center text-xs">{idx + 1}</TableCell>
                          <TableCell>
                            <div className="flex flex-col">
                              <span className="font-extrabold text-foreground text-xs flex items-center gap-1.5">
                                {party.name}
                                {isSupplier ? (
                                  <Badge className="bg-amber-100 text-amber-800 border-amber-300 text-[10px]">
                                    SUPPLIER
                                  </Badge>
                                ) : (
                                  <Badge className="bg-blue-100 text-blue-800 border-blue-300 text-[10px]">
                                    CUSTOMER
                                  </Badge>
                                )}
                              </span>
                              <span className="text-[11px] text-muted-foreground font-medium">
                                Group: {party.group || "CUSTOMER"}
                              </span>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-col text-xs">
                              <span className="font-bold text-foreground">A/c: {party.acNo || party.code}</span>
                              <span className="text-muted-foreground">{party.city}, {party.state}</span>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-col text-xs">
                              <span className="font-semibold text-foreground">{party.phone || "No Phone"}</span>
                              <span className="text-muted-foreground text-[11px]">GST: {party.gstin || "N/A"}</span>
                            </div>
                          </TableCell>
                          <TableCell className="num text-right font-extrabold text-xs">
                            <span className={goldBal > 0 ? "text-amber-700 dark:text-amber-300" : goldBal < 0 ? "text-emerald-600" : "text-muted-foreground"}>
                              {grams(Math.abs(goldBal))} {goldBal >= 0 ? "Dr" : "Cr"}
                            </span>
                          </TableCell>
                          <TableCell className="num text-right font-extrabold text-xs">
                            <span className={cashBal > 0 ? "text-amber-700 dark:text-amber-300" : cashBal < 0 ? "text-emerald-600" : "text-muted-foreground"}>
                              {inr(Math.abs(cashBal))} {cashBal >= 0 ? "Dr" : "Cr"}
                            </span>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-1">
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 text-xs font-extrabold gap-1 border-amber-400 text-amber-900 bg-amber-50 dark:bg-amber-950 dark:text-amber-300"
                                onClick={() => {
                                  setSelectedParty(party);
                                  setIsItemLedgerOpen(true);
                                }}
                                title="Kis customer/supplier ko kitna item diya ya liya"
                              >
                                <Boxes className="size-3.5" /> Item Log (Diya/Liya)
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-7 text-xs font-semibold gap-1 text-blue-700"
                                onClick={() => handleOpenEditModal(party)}
                              >
                                <Edit className="size-3.5" /> Edit
                              </Button>
                              <Button
                                size="icon"
                                variant="ghost"
                                className="size-7 text-muted-foreground hover:text-destructive"
                                onClick={() => handleDeleteParty(party)}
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
            ) : (
              /* Grid View */
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredParties.map((party) => {
                  const goldBal = party.goldBalance || 0;
                  const cashBal = party.outstanding || 0;
                  const isSupplier = (party.group || "").includes("SUPPLIER");

                  return (
                    <div
                      key={party._id || party.code}
                      className="p-4 rounded-2xl border border-border/80 bg-background shadow-xs hover:border-amber-400 transition-all space-y-3"
                    >
                      <div className="flex justify-between items-start">
                        <div>
                          <h4 className="font-extrabold text-foreground text-sm flex items-center gap-1.5">
                            {party.name}
                          </h4>
                          <span className="text-xs text-muted-foreground">A/c No: {party.acNo || party.code} • {party.city}</span>
                        </div>
                        <Badge className={isSupplier ? "bg-amber-100 text-amber-800" : "bg-blue-100 text-blue-800"}>
                          {isSupplier ? "SUPPLIER" : "CUSTOMER"}
                        </Badge>
                      </div>

                      <div className="grid grid-cols-2 gap-2 bg-muted/40 p-2.5 rounded-xl border border-border/60 text-xs">
                        <div>
                          <p className="text-[11px] text-muted-foreground font-semibold">Fine Gold Bal</p>
                          <p className="font-extrabold text-amber-700 dark:text-amber-300">
                            {grams(Math.abs(goldBal))} {goldBal >= 0 ? "Dr" : "Cr"}
                          </p>
                        </div>
                        <div>
                          <p className="text-[11px] text-muted-foreground font-semibold">Cash Amount Bal</p>
                          <p className="font-extrabold text-foreground">
                            {inr(Math.abs(cashBal))} {cashBal >= 0 ? "Dr" : "Cr"}
                          </p>
                        </div>
                      </div>

                      <div className="flex justify-between items-center pt-1 border-t border-border/60">
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 text-xs font-bold gap-1 border-amber-300 text-amber-900 bg-amber-50"
                          onClick={() => {
                            setSelectedParty(party);
                            setIsItemLedgerOpen(true);
                          }}
                        >
                          <Boxes className="size-3.5" /> Item Log (Diya/Liya)
                        </Button>
                        <div className="flex gap-1">
                          <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => handleOpenEditModal(party)}>
                            Edit
                          </Button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Panel>
        </TabsContent>
      </Tabs>

      {/* ========================================================================= */}
      {/* MODAL 1: MMI ACCOUNTS INFO MASTER FORM (Screenshots 2, 3, 4, 5)             */}
      {/* ========================================================================= */}
      <Dialog open={isAccountModalOpen} onOpenChange={setIsAccountModalOpen}>
        <DialogContent className="sm:max-w-4xl border-amber-400 shadow-2xl max-h-[92vh] overflow-y-auto rounded-2xl p-6">
          <form onSubmit={handleSaveAccountMaster}>
            <DialogHeader className="border-b border-border pb-3">
              <DialogTitle className="flex items-center gap-2 text-base font-extrabold text-amber-900 dark:text-amber-200">
                <Building className="size-5 text-amber-600" />
                Accounts Info — {modalMode === "ADD" ? "Create Account Master" : `Modify ${name}`}
              </DialogTitle>
              <DialogDescription className="text-xs">
                Customer & Supplier Account Master with Triple Balances (Gold Fine, Silver Fine, Cash Amount).
              </DialogDescription>
            </DialogHeader>

            <div className="py-4 space-y-4 text-xs">
              {/* Row 1: Account Name, Group, A/c No */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 bg-muted/40 p-3 rounded-xl border border-border/80">
                <div className="sm:col-span-6 grid gap-1">
                  <Label className="font-extrabold text-foreground">
                    Account Name <span className="text-amber-500 font-bold">*</span>
                  </Label>
                  <Input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. SANMATI JEWELLRS or RS GOLD"
                    className="bg-background font-bold text-xs"
                    required
                  />
                </div>

                <div className="sm:col-span-4 grid gap-1">
                  <Label className="font-extrabold text-foreground">
                    Group <span className="text-amber-500 font-bold">*</span>
                  </Label>
                  <Select value={group} onValueChange={setGroup}>
                    <SelectTrigger className="bg-background font-bold text-xs h-9">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {ACCOUNT_GROUPS.map((g) => (
                        <SelectItem key={g} value={g}>
                          {g}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="sm:col-span-2 grid gap-1">
                  <Label className="font-extrabold text-foreground">A/c No</Label>
                  <Input
                    value={acNo}
                    onChange={(e) => setAcNo(e.target.value)}
                    placeholder="1001"
                    className="bg-background font-bold text-xs"
                  />
                </div>
              </div>

              {/* TRIPLE OPENING BALANCE BOX (MMI Screenshot 3, 4, 5) */}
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

              {/* Tabs for Personal, Tax & Bank Info */}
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
                        placeholder="Surat"
                        className="bg-background"
                      />
                    </div>
                    <div className="grid gap-1">
                      <Label className="font-semibold text-foreground">Phone</Label>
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
                        placeholder="party@example.com"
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
                        placeholder="24AAAAA0000A1Z5"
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
                  <div className="grid gap-1">
                    <Label className="font-semibold text-foreground">Remarks / Notes</Label>
                    <Input
                      value={remarks}
                      onChange={(e) => setRemarks(e.target.value)}
                      placeholder="Special instructions or party remarks..."
                      className="bg-background"
                    />
                  </div>
                </TabsContent>
              </Tabs>
            </div>

            <DialogFooter className="border-t border-border pt-3 flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setIsAccountModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" className="font-bold bg-amber-600 hover:bg-amber-700 text-white">
                <CheckCircle2 className="size-4 mr-1" /> Save Account Master
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ========================================================================= */}
      {/* MODAL 2: ITEM MOVEMENT LEDGER ("Kis Customer/Supplier Ko Kitna Item Diya Ya Liya") */}
      {/* ========================================================================= */}
      <Dialog open={isItemLedgerOpen} onOpenChange={setIsItemLedgerOpen}>
        {selectedParty && (
          <DialogContent className="sm:max-w-5xl border-amber-400 shadow-2xl max-h-[92vh] overflow-y-auto rounded-2xl p-6">
            {(() => {
              const { itemsGiven, itemsTaken, totalGivenWt, totalTakenWt, totalGivenVal, totalTakenVal } = getPartyItemMovements(selectedParty.name);
              const goldBal = selectedParty.goldBalance || 0;
              const cashBal = selectedParty.outstanding || 0;

              return (
                <div className="space-y-4 text-xs">
                  <DialogHeader className="border-b border-border pb-3">
                    <DialogTitle className="flex items-center justify-between">
                      <span className="flex items-center gap-2 text-base font-extrabold text-foreground">
                        <Boxes className="size-5 text-amber-600" />
                        Item Movement Ledger — {selectedParty.name}
                      </span>
                      <Badge className={selectedParty.group === "SUPPLIER" ? "bg-amber-100 text-amber-800" : "bg-blue-100 text-blue-800"}>
                        {selectedParty.group || "CUSTOMER"}
                      </Badge>
                    </DialogTitle>
                    <DialogDescription className="text-xs">
                      Complete item-wise log of every item given (diya) or taken (liya) for {selectedParty.name}.
                    </DialogDescription>
                  </DialogHeader>

                  {/* Summary Card for Fine Gold & Cash Balances */}
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 bg-amber-50/80 dark:bg-amber-950/40 p-3.5 rounded-xl border border-amber-300">
                    <div>
                      <p className="text-[11px] text-muted-foreground font-semibold">Fine Gold Balance (Dr/Cr)</p>
                      <p className="text-base font-extrabold text-amber-900 dark:text-amber-200">
                        {grams(Math.abs(goldBal))} {goldBal >= 0 ? "Dr" : "Cr"}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-muted-foreground font-semibold">Cash Amount Balance (Dr/Cr)</p>
                      <p className="text-base font-extrabold text-foreground">
                        {inr(Math.abs(cashBal))} {cashBal >= 0 ? "Dr" : "Cr"}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-muted-foreground font-semibold">Items Given (Diya / Sales)</p>
                      <p className="text-sm font-bold text-amber-800">{itemsGiven.length} Item(s) ({grams(totalGivenWt)})</p>
                    </div>
                    <div>
                      <p className="text-[11px] text-muted-foreground font-semibold">Items Taken (Liya / Inward)</p>
                      <p className="text-sm font-bold text-emerald-700">{itemsTaken.length} Item(s) ({grams(totalTakenWt)})</p>
                    </div>
                  </div>

                  {/* Tabs: All Movements vs Items Given vs Items Taken */}
                  <Tabs defaultValue="all" value={itemLedgerTab} onValueChange={setItemLedgerTab}>
                    <TabsList className="bg-muted/50 p-1 border border-border/60">
                      <TabsTrigger value="all" className="text-xs font-semibold">
                        All Item Movements ({itemsGiven.length + itemsTaken.length})
                      </TabsTrigger>
                      <TabsTrigger value="given" className="text-xs font-semibold">
                        Items Given (Diya / Sales) ({itemsGiven.length})
                      </TabsTrigger>
                      <TabsTrigger value="taken" className="text-xs font-semibold">
                        Items Taken (Liya / Purchase) ({itemsTaken.length})
                      </TabsTrigger>
                    </TabsList>

                    <TabsContent value="all" className="mt-3">
                      <Table>
                        <TableHeader className="bg-muted/60 text-[11px]">
                          <TableRow>
                            <TableHead className="w-12 text-center">S.No</TableHead>
                            <TableHead>Type</TableHead>
                            <TableHead>Date & Ref No</TableHead>
                            <TableHead>Item Specification</TableHead>
                            <TableHead>Purity</TableHead>
                            <TableHead className="text-right">Qty</TableHead>
                            <TableHead className="text-right">Net Fine Wt</TableHead>
                            <TableHead className="text-right">Total Amount (₹)</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {[...itemsGiven, ...itemsTaken].length === 0 ? (
                            <TableRow>
                              <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                                No item movement transactions recorded for this party yet.
                              </TableCell>
                            </TableRow>
                          ) : (
                            [...itemsGiven, ...itemsTaken].map((item, i) => (
                              <TableRow key={i}>
                                <TableCell className="text-center font-bold text-muted-foreground">{i + 1}</TableCell>
                                <TableCell>
                                  <Badge className={item.type.includes("GIVEN") ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-800"}>
                                    {item.type}
                                  </Badge>
                                </TableCell>
                                <TableCell>
                                  <div className="flex flex-col">
                                    <span className="font-semibold text-foreground">{item.date}</span>
                                    <span className="text-[11px] text-muted-foreground">{item.vno}</span>
                                  </div>
                                </TableCell>
                                <TableCell className="font-bold text-foreground">{item.itemName}</TableCell>
                                <TableCell>{item.purity}</TableCell>
                                <TableCell className="num text-right font-semibold">{item.qty}</TableCell>
                                <TableCell className="num text-right font-extrabold text-amber-800">{grams(item.fineWeight)}</TableCell>
                                <TableCell className="num text-right font-extrabold text-foreground">{inr(item.totalAmount)}</TableCell>
                              </TableRow>
                            ))
                          )}
                        </TableBody>
                      </Table>
                    </TabsContent>

                    <TabsContent value="given" className="mt-3">
                      <Table>
                        <TableHeader className="bg-muted/60 text-[11px]">
                          <TableRow>
                            <TableHead className="w-12 text-center">S.No</TableHead>
                            <TableHead>Date & Invoice No</TableHead>
                            <TableHead>Item Name</TableHead>
                            <TableHead>Purity</TableHead>
                            <TableHead className="text-right">Qty</TableHead>
                            <TableHead className="text-right">Net Fine Wt</TableHead>
                            <TableHead className="text-right">Total Amount (₹)</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {itemsGiven.length === 0 ? (
                            <TableRow>
                              <TableCell colSpan={7} className="text-center py-6 text-muted-foreground">
                                No items given (sold) to this customer/party yet.
                              </TableCell>
                            </TableRow>
                          ) : (
                            itemsGiven.map((item, i) => (
                              <TableRow key={i}>
                                <TableCell className="text-center font-bold">{i + 1}</TableCell>
                                <TableCell>{item.date} ({item.vno})</TableCell>
                                <TableCell className="font-bold text-foreground">{item.itemName}</TableCell>
                                <TableCell>{item.purity}</TableCell>
                                <TableCell className="num text-right">{item.qty}</TableCell>
                                <TableCell className="num text-right font-bold text-amber-800">{grams(item.fineWeight)}</TableCell>
                                <TableCell className="num text-right font-bold">{inr(item.totalAmount)}</TableCell>
                              </TableRow>
                            ))
                          )}
                        </TableBody>
                      </Table>
                    </TabsContent>

                    <TabsContent value="taken" className="mt-3">
                      <Table>
                        <TableHeader className="bg-muted/60 text-[11px]">
                          <TableRow>
                            <TableHead className="w-12 text-center">S.No</TableHead>
                            <TableHead>Date & Purchase Voucher No</TableHead>
                            <TableHead>Item Name</TableHead>
                            <TableHead>Specification</TableHead>
                            <TableHead className="text-right">Qty</TableHead>
                            <TableHead className="text-right">Fine Wt</TableHead>
                            <TableHead className="text-right">Total Amount (₹)</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {itemsTaken.length === 0 ? (
                            <TableRow>
                              <TableCell colSpan={7} className="text-center py-6 text-muted-foreground">
                                No items taken (purchased) from this supplier/party yet.
                              </TableCell>
                            </TableRow>
                          ) : (
                            itemsTaken.map((item, i) => (
                              <TableRow key={i}>
                                <TableCell className="text-center font-bold">{i + 1}</TableCell>
                                <TableCell>{item.date} ({item.vno})</TableCell>
                                <TableCell className="font-bold text-foreground">{item.itemName}</TableCell>
                                <TableCell>{item.purity}</TableCell>
                                <TableCell className="num text-right">{item.qty}</TableCell>
                                <TableCell className="num text-right font-bold text-emerald-700">{grams(item.fineWeight)}</TableCell>
                                <TableCell className="num text-right font-bold">{inr(item.totalAmount)}</TableCell>
                              </TableRow>
                            ))
                          )}
                        </TableBody>
                      </Table>
                    </TabsContent>
                  </Tabs>

                  <DialogFooter className="border-t border-border pt-3">
                    <Button size="sm" onClick={() => setIsItemLedgerOpen(false)}>
                      Close Ledger
                    </Button>
                  </DialogFooter>
                </div>
              );
            })()}
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}
