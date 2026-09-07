import { useState, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { toast } from "sonner";
import {
  UserCheck,
  Key,
  Eye,
  EyeOff,
  Trash2,
  Search,
  Loader2,
  Plus,
  Filter,
  Sparkles,
  Hammer,
  CheckCircle2,
  ArrowRight,
  Boxes,
  Scale,
  Receipt,
  ShoppingCart,
  Layers,
  Award,
  Users,
  Printer,
  FileSpreadsheet,
  RefreshCw,
  Minus,
  User,
  FileText,
  Building,
} from "lucide-react";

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
import {
  getKarigarsApi,
  createKarigarApi,
  updateKarigarApi,
  deleteKarigarApi,
  getKarigarLedgerApi,
  getKarigarProfileApi,
  getKarigarWipSummaryApi,
  getJobworksApi,
  createJobworkApi,
  updateJobworkApi,
  deleteJobworkApi,
  addStageChallanApi,
  settleKarigarLabourApi,
  getLotsApi,
  createLotApi,
  getPurchaseOrdersApi,
  updatePurchaseOrderApi,
  getCustomersApi,
  getKarigarVouchersApi,
  createKarigarIssueVoucherApi,
  createKarigarReceiveVoucherApi,
  getKarigarRegisterReportApi,
} from "@/lib/api";
import { grams, inr } from "@/lib/erp-data";

export function KarigarsPage() {
  const [karigarList, setKarigarList] = useState<any[]>([]);
  const [jobworkList, setJobworkList] = useState<any[]>([]);
  const [inventoryLots, setInventoryLots] = useState<any[]>([]);
  const [purchaseOrders, setPurchaseOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // User Session Detection
  const sessionStr = localStorage.getItem("aurum_user");
  const currentUser = sessionStr ? JSON.parse(sessionStr) : null;
  const isKarigarUser = currentUser?.role === "karigar";
  const loggedKarigarName = currentUser?.name || "";

  // Password Visibility Toggle
  const [visiblePasswords, setVisiblePasswords] = useState<Record<string, boolean>>({});

  // Main Suppliers List
  const [mainSuppliersList, setMainSuppliersList] = useState<any[]>([]);

  // Modals Control
  const [isCredentialOpen, setIsCredentialOpen] = useState(false);
  const [isIssueGoldOpen, setIsIssueGoldOpen] = useState(false);
  const [isReceiveItemOpen, setIsReceiveItemOpen] = useState(false);
  const [selectedJob, setSelectedJob] = useState<any | null>(null);

  // STK ISSUE M & STK RECEIVE M Modals
  const [isStkIssueModalOpen, setIsStkIssueModalOpen] = useState(false);
  const [isStkReceiveModalOpen, setIsStkReceiveModalOpen] = useState(false);

  // Dedicated Karigar Profile Modal State (Isolated Data View)
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [selectedProfileKarigar, setSelectedProfileKarigar] = useState<any>(null);
  const [profileData, setProfileData] = useState<any>({
    karigar: null,
    vouchers: [],
    jobworks: [],
    ledgerEntries: [],
    registerRows: [],
    summary: { grWtGold: 0, ntWtGold: 0, diaWeight: 0, diaPc: 0, goldFineBalance: 0 },
  });
  const [loadingProfile, setLoadingProfile] = useState(false);

  // Advanced Modals Control
  const [isStageChallanOpen, setIsStageChallanOpen] = useState(false);
  const [isLabourSettlementOpen, setIsLabourSettlementOpen] = useState(false);
  const [isLedgerModalOpen, setIsLedgerModalOpen] = useState(false);

  // Selected Karigar for Fine Metal & Cash Ledger Statement
  const [selectedKarigarLedger, setSelectedKarigarLedger] = useState<any>(null);
  const [karigarLedgerEntries, setKarigarLedgerEntries] = useState<any[]>([]);
  const [wipSummaryList, setWipSummaryList] = useState<any[]>([]);

  // Form State for Karigar Creation
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [specialization, setSpecialization] = useState("");
  const [status, setStatus] = useState("Active");

  // Sub-Supplier & Rate Contract Fields
  const [isSubSupplier, setIsSubSupplier] = useState(false);
  const [parentSupplierId, setParentSupplierId] = useState("");
  const [openingFineGold, setOpeningFineGold] = useState("");
  const [openingCash, setOpeningCash] = useState("");
  const [castingRatePerGm, setCastingRatePerGm] = useState("");
  const [settingRatePerPc, setSettingRatePerPc] = useState("");
  const [polishingRatePerGm, setPolishingRatePerGm] = useState("");

  // Stage Handover Challan Form State
  const [challanJob, setChallanJob] = useState<any>(null);
  const [challanFromKarigarId, setChallanFromKarigarId] = useState("");
  const [challanToKarigarId, setChallanToKarigarId] = useState("");
  const [challanStageRole, setChallanStageRole] = useState("");
  const [challanGrossWt, setChallanGrossWt] = useState("");
  const [challanTouch, setChallanTouch] = useState("");
  const [challanRemarks, setChallanRemarks] = useState("");

  // Labour Settlement Form State
  const [settleKarigarId, setSettleKarigarId] = useState("");
  const [settleAmount, setSettleAmount] = useState("");
  const [settleMode, setSettleMode] = useState<"CASH" | "BANK" | "FINE_GOLD">("CASH");
  const [settleFineGms, setSettleFineGms] = useState("");
  const [settleNarration, setSettleNarration] = useState("");

  // STK ISSUE M Form State
  const [vchAccount, setVchAccount] = useState("");
  const [vchSeries, setVchSeries] = useState("STK ISSUE M");
  const [vchDate, setVchDate] = useState(() => new Date().toLocaleDateString("en-GB"));
  const [vchBillNo, setVchBillNo] = useState("");
  const [vchFinal, setVchFinal] = useState(true);
  const [vchNarration, setVchNarration] = useState("");
  const [vchItems, setVchItems] = useState<any[]>([
    {
      tagNo: "",
      itemName: "",
      pc: 0,
      remarks: "",
      stamp: "",
      grossWeight: 0,
      lessWeight: 0,
      netWeight: 0,
      tunch: 0,
      wastage: 0,
      rate: 0,
      diamondWeight: 0,
      labour: 0,
      calcOn: "Wt",
      fineGold: 0,
      total: 0,
    },
  ]);

  // STK RECEIVE M Form State
  const [recAccount, setRecAccount] = useState("");
  const [recSeries, setRecSeries] = useState("STK RECEIVE M");
  const [recDate, setRecDate] = useState(() => new Date().toLocaleDateString("en-GB"));
  const [recBillNo, setRecBillNo] = useState("");
  const [recFinal, setRecFinal] = useState(true);
  const [recNarration, setRecNarration] = useState("");
  const [recItems, setRecItems] = useState<any[]>([
    {
      tagNo: "",
      itemName: "",
      pc: 0,
      remarks: "",
      stamp: "",
      grossWeight: 0,
      lessWeight: 0,
      netWeight: 0,
      tunch: 0,
      wastage: 0,
      rate: 0,
      diamondWeight: 0,
      labour: 0,
      calcOn: "Wt",
      fineGold: 0,
      total: 0,
    },
  ]);

  // KARIGAR REGISTER & STOCK REPORT STATE
  const [regParty, setRegParty] = useState("ALL");
  const [regType, setRegType] = useState("ALL");
  const [regStamp, setRegStamp] = useState("ALL");
  const [regFromDate, setRegFromDate] = useState("");
  const [regToDate, setRegToDate] = useState("");
  const [registerRows, setRegisterRows] = useState<any[]>([]);
  const [registerSummary, setRegisterSummary] = useState<any>({
    grWtGold: 0,
    ntWtGold: 0,
    diaWeight: 0,
    diaPc: 0,
    goldFineBalance: 0,
  });

  // Calculator Simulator State
  const [simPureGold, setSimPureGold] = useState("");

  // Search & Filter State
  const [searchQuery, setSearchQuery] = useState("");
  const [specFilter, setSpecFilter] = useState("ALL");

  const loadRegisterReport = async () => {
    const params: Record<string, string> = {};
    if (regParty && regParty !== "ALL") params["party"] = regParty;
    if (regType && regType !== "ALL") params["type"] = regType;
    if (regStamp && regStamp !== "ALL") params["stamp"] = regStamp;
    if (regFromDate) params["fromDate"] = regFromDate;
    if (regToDate) params["toDate"] = regToDate;

    const res = await getKarigarRegisterReportApi(params);
    if (res && res.rows) {
      setRegisterRows(res.rows);
      if (res.summary) setRegisterSummary(res.summary);
    } else {
      setRegisterRows([]);
      setRegisterSummary({
        grWtGold: 0,
        ntWtGold: 0,
        diaWeight: 0,
        diaPc: 0,
        goldFineBalance: 0,
      });
    }
  };

  const loadData = async () => {
    setLoading(true);
    const [kData, jData, lData, poData, custData, wipData] = await Promise.all([
      getKarigarsApi(),
      getJobworksApi(),
      getLotsApi(),
      getPurchaseOrdersApi(),
      getCustomersApi(),
      getKarigarWipSummaryApi(),
    ]);

    if (kData) {
      setKarigarList(kData);
    }
    if (jData) setJobworkList(jData);
    if (lData) setInventoryLots(lData);
    if (poData) setPurchaseOrders(poData);
    if (custData) setMainSuppliersList(custData.filter((c) => c.group === "SUPPLIER" || c.type === "Bullion Dealer"));
    if (wipData) setWipSummaryList(wipData);

    await loadRegisterReport();
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    loadRegisterReport();
  }, [regParty, regType, regStamp, regFromDate, regToDate]);

  // HANDLER: Open Dedicated Isolated Karigar Profile & History Drawer
  const handleOpenKarigarProfile = async (karigar: any) => {
    setSelectedProfileKarigar(karigar);
    setIsProfileModalOpen(true);
    setLoadingProfile(true);

    const id = karigar._id || karigar.code || karigar.name;
    const res = await getKarigarProfileApi(id);
    if (res) {
      setProfileData(res);
    } else {
      setProfileData({
        karigar,
        vouchers: [],
        jobworks: [],
        ledgerEntries: [],
        registerRows: [],
        summary: {
          grWtGold: karigar.goldIssued - karigar.goldReturned,
          ntWtGold: karigar.goldIssued - karigar.goldReturned,
          diaWeight: karigar.diamondBalance || 0,
          diaPc: karigar.diamondPcs || 0,
          goldFineBalance: karigar.fineGoldBalance || 0,
        },
      });
    }
    setLoadingProfile(false);
  };

  // STK ISSUE M Row Helpers
  const addVchRow = () => {
    setVchItems([
      ...vchItems,
      {
        tagNo: "",
        itemName: "",
        pc: 0,
        remarks: "",
        stamp: "",
        grossWeight: 0,
        lessWeight: 0,
        netWeight: 0,
        tunch: 0,
        wastage: 0,
        rate: 0,
        diamondWeight: 0,
        labour: 0,
        calcOn: "Wt",
        fineGold: 0,
        total: 0,
      },
    ]);
  };

  const removeVchRow = (index: number) => {
    if (vchItems.length > 1) {
      setVchItems(vchItems.filter((_, i) => i !== index));
    }
  };

  const updateVchRow = (index: number, field: string, value: any) => {
    const updated = [...vchItems];
    updated[index][field] = value;

    const gr = parseFloat(updated[index].grossWeight) || 0;
    const ls = parseFloat(updated[index].lessWeight) || 0;
    const net = Math.max(0, gr - ls);
    updated[index].netWeight = net;

    const tch = parseFloat(updated[index].tunch) || 0;
    const wst = parseFloat(updated[index].wastage) || 0;
    if (tch > 0) {
      updated[index].fineGold = parseFloat(((net * (tch + wst)) / 100).toFixed(3));
    }
    setVchItems(updated);
  };

  // STK RECEIVE M Row Helpers
  const addRecRow = () => {
    setRecItems([
      ...recItems,
      {
        tagNo: "",
        itemName: "",
        pc: 0,
        remarks: "",
        stamp: "",
        grossWeight: 0,
        lessWeight: 0,
        netWeight: 0,
        tunch: 0,
        wastage: 0,
        rate: 0,
        diamondWeight: 0,
        labour: 0,
        calcOn: "Wt",
        fineGold: 0,
        total: 0,
      },
    ]);
  };

  const removeRecRow = (index: number) => {
    if (recItems.length > 1) {
      setRecItems(recItems.filter((_, i) => i !== index));
    }
  };

  const updateRecRow = (index: number, field: string, value: any) => {
    const updated = [...recItems];
    updated[index][field] = value;

    const gr = parseFloat(updated[index].grossWeight) || 0;
    const ls = parseFloat(updated[index].lessWeight) || 0;
    const net = Math.max(0, gr - ls);
    updated[index].netWeight = net;

    const tch = parseFloat(updated[index].tunch) || 0;
    const wst = parseFloat(updated[index].wastage) || 0;
    if (tch > 0) {
      updated[index].fineGold = parseFloat(((net * (tch + wst)) / 100).toFixed(3));
    }
    setRecItems(updated);
  };

  // HANDLER: Submit STK ISSUE M Voucher
  const handleStkIssueSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vchAccount) {
      toast.error("Please select Karigar Account");
      return;
    }

    const karigar = karigarList.find((k) => k.name === vchAccount || k._id === vchAccount || k.code === vchAccount);
    const kId = karigar ? (karigar._id || karigar.code) : "KRG-001";
    const kName = karigar ? karigar.name : vchAccount;

    const voucherPayload = {
      voucherType: "ISSUE",
      series: vchSeries,
      billNo: vchBillNo || `IVL\\${Math.floor(Math.random() * 100)}`,
      date: vchDate,
      karigarId: kId,
      karigarName: kName,
      isFinalVoucher: vchFinal,
      narration: vchNarration,
      items: vchItems,
    };

    await createKarigarIssueVoucherApi(voucherPayload);
    toast.success(`STK ISSUE M Voucher ${vchBillNo} created for ${kName}!`);
    setIsStkIssueModalOpen(false);
    await loadData();
  };

  // HANDLER: Submit STK RECEIVE M Voucher
  const handleStkReceiveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recAccount) {
      toast.error("Please select Karigar Account");
      return;
    }

    const karigar = karigarList.find((k) => k.name === recAccount || k._id === recAccount || k.code === recAccount);
    const kId = karigar ? (karigar._id || karigar.code) : "KRG-001";
    const kName = karigar ? karigar.name : recAccount;

    const voucherPayload = {
      voucherType: "RECEIVE",
      series: recSeries,
      billNo: recBillNo || `RVL\\${Math.floor(Math.random() * 100)}`,
      date: recDate,
      karigarId: kId,
      karigarName: kName,
      isFinalVoucher: recFinal,
      narration: recNarration,
      items: recItems,
    };

    await createKarigarReceiveVoucherApi(voucherPayload);
    toast.success(`STK RECEIVE M Voucher ${recBillNo} created for ${kName}! Finished lots auto-saved to Vault.`);
    setIsStkReceiveModalOpen(false);
    await loadData();
  };

  // Handler: Create Karigar Login ID & Profile
  const handleCreateKarigar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !username || !password || !phone) {
      toast.error("Please fill in Name, Username, Password and Phone");
      return;
    }

    const code = isSubSupplier ? `SUB-${100 + karigarList.length + 1}` : `KRG-${100 + karigarList.length + 1}`;
    const pSupplier = mainSuppliersList.find((s) => (s._id || s.code) === parentSupplierId);

    const newKarigar = {
      code,
      name,
      username: username.trim().toLowerCase(),
      password,
      phone,
      specialization,
      status,
      goldIssued: 0,
      goldReturned: 0,
      jobCount: 0,

      isSubSupplier,
      parentSupplierId: parentSupplierId || "",
      parentSupplierName: pSupplier ? (pSupplier.name || pSupplier.firmName) : "",
      openingFineGold: parseFloat(openingFineGold) || 0,
      fineGoldBalance: parseFloat(openingFineGold) || 0,
      openingCash: parseFloat(openingCash) || 0,
      cashBalance: parseFloat(openingCash) || 0,
      labourRates: {
        castingRatePerGm: parseFloat(castingRatePerGm) || 2.0,
        settingRatePerPc: parseFloat(settingRatePerPc) || 15.0,
        polishingRatePerGm: parseFloat(polishingRatePerGm) || 1.0,
      },
    };

    const saved = await createKarigarApi(newKarigar);
    const addedItem = saved || newKarigar;
    setKarigarList([addedItem, ...karigarList]);
    toast.success(`Individual Profile & ID (${code}) created for ${name} (${username})!`);

    setName("");
    setUsername("");
    setPassword("");
    setPhone("");
    setIsCredentialOpen(false);
  };

  const handleDeleteKarigar = async (karigar: any) => {
    if (!confirm(`Delete Karigar "${karigar.name}" (${karigar.username})?`)) return;
    const id = karigar._id || karigar.code;
    await deleteKarigarApi(id);
    setKarigarList((prev) => prev.filter((k) => (k._id || k.code) !== id));
    toast.success(`Karigar "${karigar.name}" deleted`);
  };

  const handleDeleteJobwork = async (job: any) => {
    if (!confirm(`Delete Jobwork Order ${job.jobNo}?`)) return;
    const id = job._id || job.jobNo;
    await deleteJobworkApi(id);
    setJobworkList((prev) => prev.filter((j) => (j._id || j.jobNo) !== id));
    toast.success(`Jobwork Order ${job.jobNo} deleted.`);
  };

  const totalFineGoldPurchased = purchaseOrders.reduce((sum, po) => sum + (po.weight || 0), 0);
  const totalFineGoldIssuedToKarigars = karigarList.reduce((sum, k) => sum + (k.fineGoldBalance || 0), 0);
  const totalFineGoldReturnedFromKarigars = karigarList.reduce((sum, k) => sum + (k.goldReturned || 0), 0);
  const totalActiveJobs = jobworkList.filter((j) => j.status === "Issued / In Production").length;

  const filteredKarigars = karigarList.filter((k) => {
    if (isKarigarUser) {
      return (
        k.name.toLowerCase() === loggedKarigarName.toLowerCase() ||
        k.username.toLowerCase() === currentUser?.username?.toLowerCase()
      );
    }

    const matchesSearch =
      !searchQuery.trim() ||
      k.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      k.username?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      k.specialization?.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesSpec = specFilter === "ALL" || k.specialization === specFilter;

    return matchesSearch && matchesSpec;
  });

  return (
    <div className="mx-auto max-w-[1600px] space-y-5">
      <PageHeader
        title={isKarigarUser ? `Artisan Profile — ${loggedKarigarName}` : "Karigar Master Directory & Stock Register"}
        actions={
          !isKarigarUser && (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                onClick={() => setIsStkIssueModalOpen(true)}
                size="sm"
                className="gap-1.5 font-bold bg-amber-600 hover:bg-amber-700 text-white shadow-xs"
              >
                <Plus className="size-4" /> STK ISSUE M (Issue Gold/Items)
              </Button>
              <Button
                onClick={() => setIsStkReceiveModalOpen(true)}
                size="sm"
                className="gap-1.5 font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs"
              >
                <Boxes className="size-4" /> STK RECEIVE M (Receive Gold/Items)
              </Button>
              <Button
                onClick={() => setIsCredentialOpen(true)}
                size="sm"
                variant="outline"
                className="gap-1.5 font-bold border-amber-300 shadow-xs"
              >
                <User className="size-4 text-amber-600" /> Create Karigar Profile & ID
              </Button>
            </div>
          )
        }
      />

      {/* KPI Stats */}
      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Procured Fine Gold"
          value={grams(totalFineGoldPurchased)}
          sub="Fine Bullion Stock"
          tone="gold"
          icon={ShoppingCart}
        />
        <StatCard
          label="Karigar Fine Gold Balance"
          value={grams(totalFineGoldIssuedToKarigars)}
          sub={`${totalActiveJobs} Active Jobs`}
          tone="diamond"
          icon={Hammer}
        />
        <StatCard
          label="Fine Gold Returned"
          value={grams(totalFineGoldReturnedFromKarigars)}
          sub="Inwarded to Stock Vault"
          tone="platinum"
          icon={Boxes}
        />
        <StatCard
          label="Active Goldsmith Profiles"
          value={String(karigarList.filter((k) => k.status === "Active").length)}
          sub="Registered Artisans"
          tone="gold"
          icon={UserCheck}
        />
      </div>

      {/* TABS NAVIGATION */}
      <Tabs defaultValue="credentials" className="w-full">
        <TabsList className="bg-muted/60 p-1.5 border border-border/70 rounded-2xl flex flex-wrap h-auto gap-1">
          <TabsTrigger value="credentials" className="text-xs font-bold gap-1.5 rounded-xl px-4 py-2 text-muted-foreground data-[state=active]:bg-amber-600 data-[state=active]:text-white">
            <UserCheck className="size-4" /> Karigar Profiles & Master Directory ({karigarList.length})
          </TabsTrigger>
          <TabsTrigger value="register" className="text-xs font-bold gap-1.5 rounded-xl px-4 py-2 data-[state=active]:bg-amber-600 data-[state=active]:text-white">
            <Scale className="size-4" /> Karigar Stock Register & Balance Statement
          </TabsTrigger>
          <TabsTrigger value="jobwork" className="text-xs font-bold gap-1.5 rounded-xl px-4 py-2 text-muted-foreground data-[state=active]:bg-amber-600 data-[state=active]:text-white">
            <Hammer className="size-4" /> Artisan Production Tracker ({jobworkList.length})
          </TabsTrigger>
          <TabsTrigger value="calculator" className="text-xs font-bold gap-1.5 rounded-xl px-4 py-2 text-muted-foreground data-[state=active]:bg-amber-600 data-[state=active]:text-white">
            <Sparkles className="size-4" /> Gold Reconciliation Calculator
          </TabsTrigger>
        </TabsList>

        {/* TAB 1: GOLDSMITH MASTER & PROFILES DIRECTORY */}
        <TabsContent value="credentials" className="mt-4 space-y-4">
          {/* Search & Filter Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-muted/30 border border-border/70">
            <div className="relative flex-1 min-w-[240px]">
              <Search className="size-4 absolute left-3 top-2.5 text-muted-foreground pointer-events-none" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search Karigar by Name, Code, Username, Specialization..."
                className="h-9 pl-9 text-xs bg-background border-border/80 shadow-2xs focus-visible:ring-amber-500"
              />
            </div>

            <div className="flex items-center gap-2">
              <Select value={specFilter} onValueChange={setSpecFilter}>
                <SelectTrigger className="h-9 text-xs w-44 bg-background font-semibold">
                  <SelectValue placeholder="Specialization" />
                </SelectTrigger>
                <SelectContent font-semibold>
                  <SelectItem value="ALL">All Specializations</SelectItem>
                  <SelectItem value="Casting & Moulding">Casting & Moulding</SelectItem>
                  <SelectItem value="Antique Kundan">Antique Kundan</SelectItem>
                  <SelectItem value="Diamond Setting">Diamond Setting</SelectItem>
                  <SelectItem value="Polish & Finishing">Polish & Finishing</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <Panel
            title="Individual Karigar Profiles Directory"
            subtitle="Click on any Karigar to open their isolated profile, balance passbook, and stock register"
            action={
              !isKarigarUser && (
                <Button size="sm" onClick={() => setIsCredentialOpen(true)} className="h-8 text-xs gap-1 bg-amber-600 hover:bg-amber-700 text-white font-bold">
                  <Plus className="size-3.5" /> Create Karigar Profile & ID
                </Button>
              )
            }
          >
            <div className="rounded-xl border border-border/70 overflow-x-auto">
              <Table className="text-xs">
                <TableHeader className="bg-amber-500/10 font-bold">
                  <TableRow>
                    <TableHead className="w-24">Karigar ID</TableHead>
                    <TableHead>Artisan / Karigar Name</TableHead>
                    <TableHead>Username (Login ID)</TableHead>
                    <TableHead>Phone Number</TableHead>
                    <TableHead>Specialization</TableHead>
                    <TableHead className="text-right font-bold text-amber-900 dark:text-amber-300">Fine Gold Balance</TableHead>
                    <TableHead className="text-right font-bold text-blue-900 dark:text-blue-200">Diamond Wt</TableHead>
                    <TableHead className="text-right font-bold text-emerald-700">Cash Balance</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right w-44">Profile & Statement</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredKarigars.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={10} className="py-12 text-center text-muted-foreground text-sm">
                        No Karigars registered yet. Click "Create Karigar Profile & ID" to add one!
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredKarigars.map((k) => (
                      <TableRow key={k._id || k.code} className="hover:bg-amber-500/5 transition-colors text-xs cursor-pointer" onClick={() => handleOpenKarigarProfile(k)}>
                        <TableCell className="num font-black text-amber-700 dark:text-amber-400">{k.code}</TableCell>
                        <TableCell className="font-extrabold text-foreground">
                          <div className="flex items-center gap-2">
                            <div className="size-7 rounded-full bg-amber-600 text-white font-bold text-xs flex items-center justify-center shrink-0">
                              {k.name.charAt(0)}
                            </div>
                            <div>
                              <div className="font-extrabold text-amber-950 dark:text-amber-200">{k.name}</div>
                              {k.isSubSupplier && (
                                <Badge variant="outline" className="text-[9px] bg-blue-100 text-blue-900 border-blue-300 font-bold px-1 py-0">
                                  Sub-Supplier
                                </Badge>
                              )}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="font-mono text-xs font-bold text-primary">{k.username}</TableCell>
                        <TableCell className="num font-semibold">{k.phone}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className="text-[11px] font-semibold bg-amber-50 text-amber-800 border-amber-200">
                            {k.specialization || "Artisan"}
                          </Badge>
                        </TableCell>
                        <TableCell className="num text-right font-black text-amber-800 dark:text-amber-300 bg-amber-500/5">
                          {grams(k.fineGoldBalance || 0)}
                        </TableCell>
                        <TableCell className="num text-right font-bold text-blue-700 dark:text-blue-300 bg-blue-500/5">
                          {(k.diamondBalance || 0).toFixed(2)} ct ({k.diamondPcs || 0} pcs)
                        </TableCell>
                        <TableCell className="num text-right font-bold text-emerald-700">
                          {inr(k.cashBalance || 0)}
                        </TableCell>
                        <TableCell>
                          <StatusPill status={k.status || "Active"} />
                        </TableCell>
                        <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 text-[11px] font-bold gap-1 bg-amber-50 border-amber-300 text-amber-900 hover:bg-amber-100"
                              onClick={() => handleOpenKarigarProfile(k)}
                            >
                              <User className="size-3.5" /> View Profile
                            </Button>
                            {!isKarigarUser && (
                              <Button
                                size="icon"
                                variant="ghost"
                                className="size-7 text-destructive hover:bg-destructive/10"
                                onClick={() => handleDeleteKarigar(k)}
                              >
                                <Trash2 className="size-3.5" />
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </Panel>
        </TabsContent>

        {/* TAB 2: KARIGAR REGISTER & STOCK REPORT */}
        <TabsContent value="register" className="mt-4 space-y-4">
          <Panel
            title="Karigar Stock Register & Balance Statement"
            subtitle="Complete item-by-item Issue & Receive register according to Karigars"
            action={
              <div className="flex items-center gap-2">
                <Button size="sm" variant="outline" className="h-8 text-xs gap-1 font-semibold" onClick={loadRegisterReport}>
                  <RefreshCw className="size-3.5" /> Refresh
                </Button>
                <Button size="sm" variant="outline" className="h-8 text-xs gap-1 font-semibold" onClick={() => window.print()}>
                  <Printer className="size-3.5" /> Print Report
                </Button>
              </div>
            }
          >
            {/* Top Filter Bar */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 p-3.5 rounded-xl bg-amber-500/10 border border-amber-200 mb-4 text-xs font-semibold">
              <div>
                <Label className="text-[11px] font-bold text-amber-950 dark:text-amber-200">Party / Karigar Name</Label>
                <Select value={regParty} onValueChange={setRegParty}>
                  <SelectTrigger className="h-8 text-xs bg-background font-bold border-amber-300">
                    <SelectValue placeholder="All Karigars" />
                  </SelectTrigger>
                  <SelectContent font-bold>
                    <SelectItem value="ALL">ALL Party (All Karigars)</SelectItem>
                    {karigarList.map((k) => (
                      <SelectItem key={k._id || k.code} value={k.name}>
                        {k.name} ({k.code})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label className="text-[11px] font-bold text-amber-950 dark:text-amber-200">Voucher Type</Label>
                <Select value={regType} onValueChange={setRegType}>
                  <SelectTrigger className="h-8 text-xs bg-background font-bold border-amber-300">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent font-bold>
                    <SelectItem value="ALL">ALL Types (Issue & Receive)</SelectItem>
                    <SelectItem value="I">Issue Vouchers Only (I)</SelectItem>
                    <SelectItem value="R">Receive Vouchers Only (R)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label className="text-[11px] font-bold text-amber-950 dark:text-amber-200">Stamp / Purity Filter</Label>
                <Select value={regStamp} onValueChange={setRegStamp}>
                  <SelectTrigger className="h-8 text-xs bg-background font-bold border-amber-300">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent font-bold>
                    <SelectItem value="ALL">ALL Stamps</SelectItem>
                    <SelectItem value="24K">24K</SelectItem>
                    <SelectItem value="22K">22K</SelectItem>
                    <SelectItem value="18K">18K</SelectItem>
                    <SelectItem value="14K">14K</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label className="text-[11px] font-bold text-amber-950 dark:text-amber-200">From Date</Label>
                <Input
                  type="date"
                  value={regFromDate}
                  onChange={(e) => setRegFromDate(e.target.value)}
                  className="h-8 text-xs bg-background font-mono"
                />
              </div>

              <div>
                <Label className="text-[11px] font-bold text-amber-950 dark:text-amber-200">To Date</Label>
                <Input
                  type="date"
                  value={regToDate}
                  onChange={(e) => setRegToDate(e.target.value)}
                  className="h-8 text-xs bg-background font-mono"
                />
              </div>
            </div>

            {/* Register Grid */}
            <div className="rounded-xl border border-border/80 overflow-x-auto">
              <Table className="text-xs">
                <TableHeader className="bg-amber-500/20 text-[11px] uppercase font-black border-b border-amber-500/40">
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="w-20 font-extrabold text-amber-950 dark:text-amber-200 px-2 py-2">Date</TableHead>
                    <TableHead className="w-12 font-extrabold text-amber-950 dark:text-amber-200 px-1 py-2 text-center">TYPE</TableHead>
                    <TableHead className="w-20 font-extrabold px-2 py-2">Ref.no</TableHead>
                    <TableHead className="font-extrabold px-2 py-2">Party</TableHead>
                    <TableHead className="font-extrabold px-2 py-2">Item Name</TableHead>
                    <TableHead className="font-extrabold px-1.5 py-2">Stamp</TableHead>
                    <TableHead className="font-extrabold px-1.5 py-2">Tag No</TableHead>
                    <TableHead className="font-extrabold px-1.5 py-2">Remarks</TableHead>
                    <TableHead className="text-right font-extrabold px-1.5 py-2">Pc</TableHead>
                    <TableHead className="text-right font-extrabold text-amber-900 dark:text-amber-300 bg-amber-500/10 px-2 py-2">GR.Wt</TableHead>
                    <TableHead className="text-right font-extrabold px-1.5 py-2">Less</TableHead>
                    <TableHead className="text-right font-extrabold px-2 py-2">Wt</TableHead>
                    <TableHead className="text-right font-extrabold text-blue-900 dark:text-blue-200 bg-blue-500/10 px-2 py-2">Dia Wt</TableHead>
                    <TableHead className="text-right font-extrabold px-1.5 py-2">Tunch</TableHead>
                    <TableHead className="text-right font-extrabold px-1.5 py-2">Wstg</TableHead>
                    <TableHead className="text-right font-extrabold px-1.5 py-2">Lbr</TableHead>
                    <TableHead className="text-right font-extrabold text-emerald-900 dark:text-emerald-300 bg-emerald-500/10 px-2.5 py-2">Fine</TableHead>
                    <TableHead className="text-right font-extrabold px-2 py-2">Total</TableHead>
                  </TableRow>
                </TableHeader>

                <TableBody>
                  {registerRows.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={18} className="py-12 text-center text-muted-foreground text-sm">
                        No Karigar issue/receive transactions found.
                      </TableCell>
                    </TableRow>
                  ) : (
                    registerRows.map((row, idx) => (
                      <TableRow key={idx} className="hover:bg-muted/30 transition-colors font-semibold">
                        <TableCell className="num text-muted-foreground whitespace-nowrap px-2 py-1.5">{row.date}</TableCell>
                        <TableCell className="text-center px-1 py-1.5">
                          <Badge className={row.type === "I" ? "bg-amber-600 text-white font-black text-[10px] px-1.5" : "bg-emerald-600 text-white font-black text-[10px] px-1.5"}>
                            {row.type}
                          </Badge>
                        </TableCell>
                        <TableCell className="num font-bold text-amber-700 dark:text-amber-400 whitespace-nowrap px-2 py-1.5">{row.refNo}</TableCell>
                        <TableCell className="font-bold text-foreground px-2 py-1.5">{row.party}</TableCell>
                        <TableCell className="font-medium text-foreground px-2 py-1.5">{row.itemName}</TableCell>
                        <TableCell className="px-1.5 py-1.5">
                          {row.stamp ? (
                            <Badge variant="outline" className="text-[10px] font-bold bg-amber-50 text-amber-900 border-amber-300">
                              {row.stamp}
                            </Badge>
                          ) : (
                            "—"
                          )}
                        </TableCell>
                        <TableCell className="text-muted-foreground px-1.5 py-1.5">{row.tagNo || "—"}</TableCell>
                        <TableCell className="text-muted-foreground px-1.5 py-1.5">{row.remarks || "—"}</TableCell>
                        <TableCell className="num text-right font-bold px-1.5 py-1.5">{row.pc !== 0 ? row.pc : "—"}</TableCell>
                        <TableCell className="num text-right font-extrabold text-amber-900 dark:text-amber-300 bg-amber-500/5 px-2 py-1.5">
                          {row.grWt !== 0 ? row.grWt.toFixed(3) : "—"}
                        </TableCell>
                        <TableCell className="num text-right text-muted-foreground px-1.5 py-1.5">{row.less !== 0 ? row.less.toFixed(3) : "—"}</TableCell>
                        <TableCell className="num text-right font-bold px-2 py-1.5">{row.wt !== 0 ? row.wt.toFixed(3) : "—"}</TableCell>
                        <TableCell className="num text-right font-bold text-blue-700 dark:text-blue-300 bg-blue-500/5 px-2 py-1.5">
                          {row.diaWt !== 0 ? row.diaWt.toFixed(2) : "—"}
                        </TableCell>
                        <TableCell className="num text-right text-muted-foreground px-1.5 py-1.5">{row.tunch ? row.tunch.toFixed(2) : "—"}</TableCell>
                        <TableCell className="num text-right text-muted-foreground px-1.5 py-1.5">{row.wstg ? row.wstg.toFixed(2) : "—"}</TableCell>
                        <TableCell className="num text-right text-muted-foreground px-1.5 py-1.5">{row.lbr ? row.lbr.toFixed(2) : "—"}</TableCell>
                        <TableCell className="num text-right font-black text-emerald-700 dark:text-emerald-300 bg-emerald-500/5 px-2.5 py-1.5">
                          {row.fine !== 0 ? row.fine.toFixed(3) : "0.000"}
                        </TableCell>
                        <TableCell className="num text-right font-bold px-2 py-1.5">{row.total ? inr(row.total) : "—"}</TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>

                {/* BOTTOM SUMMARY FOOTER */}
                <tfoot className="bg-amber-500/20 font-black border-t-2 border-amber-500/50 text-xs">
                  <TableRow className="hover:bg-transparent">
                    <TableCell colSpan={18} className="p-3">
                      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                        <div className="p-2.5 rounded-lg bg-background border border-amber-300 shadow-2xs">
                          <span className="text-[10px] text-amber-900 dark:text-amber-300 uppercase font-bold block">Gr.Wt Gold Balance</span>
                          <span className="text-base font-extrabold font-mono text-amber-800 dark:text-amber-200">
                            {registerSummary.grWtGold ? registerSummary.grWtGold.toFixed(3) : "0.000"} g
                          </span>
                        </div>

                        <div className="p-2.5 rounded-lg bg-background border border-amber-300 shadow-2xs">
                          <span className="text-[10px] text-amber-900 dark:text-amber-300 uppercase font-bold block">Nt.Wt.Gold Balance</span>
                          <span className="text-base font-extrabold font-mono text-amber-800 dark:text-amber-200">
                            {registerSummary.ntWtGold ? registerSummary.ntWtGold.toFixed(3) : "0.000"} g
                          </span>
                        </div>

                        <div className="p-2.5 rounded-lg bg-background border border-blue-300 shadow-2xs">
                          <span className="text-[10px] text-blue-900 dark:text-blue-300 uppercase font-bold block">Dia Weight (Cl.Dia)</span>
                          <span className="text-base font-extrabold font-mono text-blue-800 dark:text-blue-200">
                            {registerSummary.diaWeight ? registerSummary.diaWeight.toFixed(2) : "0.00"} ct
                          </span>
                        </div>

                        <div className="p-2.5 rounded-lg bg-background border border-blue-300 shadow-2xs">
                          <span className="text-[10px] text-blue-900 dark:text-blue-300 uppercase font-bold block">Dia Pc (Cl.Pcs)</span>
                          <span className="text-base font-extrabold font-mono text-blue-800 dark:text-blue-200">
                            {registerSummary.diaPc || 0} pcs
                          </span>
                        </div>

                        <div className="p-2.5 rounded-lg bg-amber-600 text-white shadow-md border border-amber-400">
                          <span className="text-[10px] text-amber-100 uppercase font-bold block">Gold Fine Balance</span>
                          <span className="text-lg font-black font-mono text-amber-200">
                            {registerSummary.goldFineBalance ? registerSummary.goldFineBalance.toFixed(3) : "0.000"} g
                          </span>
                        </div>
                      </div>
                    </TableCell>
                  </TableRow>
                </tfoot>
              </Table>
            </div>
          </Panel>
        </TabsContent>

        {/* TAB 3: ARTISAN JOBWORK & PRODUCTION TRACKER */}
        <TabsContent value="jobwork" className="mt-4 space-y-4">
          <Panel
            title="Artisan Production Register"
            subtitle="Track 100% Pure Gold Issued, 3-Stage Metal Additions/Subtractions, and Pure Gold Balance"
          >
            <div className="rounded-xl border border-border/70 overflow-x-auto">
              <Table className="text-xs">
                <TableHeader className="bg-amber-500/10 text-[11px] uppercase font-black border-b border-amber-500/20">
                  <TableRow>
                    <TableHead className="w-20 font-extrabold text-amber-950 dark:text-amber-300 px-2 py-2">Voucher</TableHead>
                    <TableHead className="w-20 font-extrabold px-1.5 py-2">Date</TableHead>
                    <TableHead className="font-extrabold px-2 py-2">Karigar Team</TableHead>
                    <TableHead className="font-extrabold px-2 py-2">Ornament / Item</TableHead>
                    <TableHead className="font-extrabold px-1.5 py-2">Purity</TableHead>
                    <TableHead className="text-right font-extrabold text-amber-800 dark:text-amber-300 bg-amber-500/10 px-2 py-2">Issued Fine</TableHead>
                    <TableHead className="text-right font-extrabold text-emerald-800 dark:text-emerald-300 bg-emerald-500/10 px-2 py-2">Ret Net</TableHead>
                    <TableHead className="text-right font-extrabold text-emerald-800 dark:text-emerald-300 px-2 py-2">Ret Fine</TableHead>
                    <TableHead className="text-right font-extrabold text-blue-900 dark:text-blue-200 bg-blue-500/10 px-2 py-2">Gold Left</TableHead>
                    <TableHead className="font-extrabold px-2 py-2">Status</TableHead>
                    <TableHead className="text-right font-extrabold px-2 py-2">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {jobworkList.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={11} className="py-12 text-center text-muted-foreground text-sm">
                        No jobwork orders recorded. Use STK ISSUE M button to issue gold!
                      </TableCell>
                    </TableRow>
                  ) : (
                    jobworkList.map((job) => {
                      const issuedPure = job.pureGoldIssued || job.fineGoldIssued || 0;
                      const retNet = job.netWeight || 0;
                      const retFine = job.fineGoldReturned || 0;
                      const scrpWt = job.returnedScrapWeight || 0;
                      const scrpFine = (scrpWt * (job.returnedScrapPurity || 91.6)) / 100;
                      const goldLeft = job.originalGoldLeftWithKarigar !== undefined ? job.originalGoldLeftWithKarigar : Math.max(0, issuedPure - retFine - scrpFine);

                      return (
                        <TableRow key={job._id || job.jobNo} className="hover:bg-muted/30 transition-colors">
                          <TableCell className="num font-black text-amber-700 dark:text-amber-400 whitespace-nowrap">{job.jobNo}</TableCell>
                          <TableCell className="text-muted-foreground text-[11px] whitespace-nowrap">{job.issueDate}</TableCell>
                          <TableCell className="font-bold text-foreground">{job.karigarName}</TableCell>
                          <TableCell className="font-medium text-foreground">{job.itemName}</TableCell>
                          <TableCell>
                            <Badge variant="outline" className="text-[10px] font-bold bg-amber-100 text-amber-900 border-amber-300">
                              {job.targetPurity || "22K (91.6%)"}
                            </Badge>
                          </TableCell>
                          <TableCell className="num text-right font-extrabold text-amber-800 dark:text-amber-300 bg-amber-500/5">{grams(issuedPure)}</TableCell>
                          <TableCell className="num text-right font-extrabold text-emerald-700 dark:text-emerald-300 bg-emerald-500/5">{retNet ? grams(retNet) : "—"}</TableCell>
                          <TableCell className="num text-right font-bold text-emerald-600">{retFine ? grams(retFine) : "—"}</TableCell>
                          <TableCell className="num text-right font-bold bg-blue-500/5">
                            {job.status === "Completed & Inwarded" ? (
                              <Badge variant="outline" className="bg-blue-100 text-blue-900 border-blue-400 font-mono font-black text-[11px]">
                                {grams(goldLeft)}
                              </Badge>
                            ) : (
                              <span className="text-amber-600 font-bold text-[11px]">In Production</span>
                            )}
                          </TableCell>
                          <TableCell>
                            <StatusPill status={job.status || "Issued / In Production"} />
                          </TableCell>
                          <TableCell className="text-right">
                            <Button size="icon" variant="ghost" className="size-7 text-destructive hover:bg-destructive/10" onClick={() => handleDeleteJobwork(job)}>
                              <Trash2 className="size-3.5" />
                            </Button>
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

        {/* TAB 4: GOLD RECONCILIATION CALCULATOR */}
        <TabsContent value="calculator" className="mt-4 space-y-4">
          <Panel
            title="Gold Reconciliation Calculator"
            subtitle="Calculate 3-Stage metal transformations and original pure gold balance left with Karigars"
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-5 space-y-4 p-4 rounded-2xl bg-muted/20 border border-amber-500/20">
                <h4 className="font-extrabold text-sm text-amber-900 dark:text-amber-300 flex items-center gap-2">
                  <Sparkles className="size-4 text-amber-600" /> Multi-Karigar Workflow Parameters
                </h4>
                <div className="p-3 rounded-xl bg-card border border-amber-300 space-y-2">
                  <Label className="text-[11px] font-semibold">100% Pure Gold Issued (gms)</Label>
                  <Input type="number" step="0.001" value={simPureGold} onChange={(e) => setSimPureGold(e.target.value)} className="h-8 text-xs font-bold font-mono text-amber-800" />
                </div>
              </div>
              <div className="lg:col-span-7 space-y-4">
                <div className="p-5 rounded-2xl bg-gradient-to-br from-amber-600 via-amber-700 to-amber-900 text-white shadow-xl space-y-4">
                  <div className="flex items-center justify-between border-b border-amber-400/30 pb-3">
                    <h3 className="font-extrabold text-sm uppercase tracking-wide text-white">Pure Gold Balance & Reconciliation Summary</h3>
                  </div>
                  <div className="p-4 rounded-xl bg-amber-950/80 border-2 border-amber-400 flex items-center justify-between">
                    <span className="text-xs uppercase font-extrabold text-amber-200">Pure Gold Balance</span>
                    <span className="text-2xl font-black font-mono text-amber-300">{grams(parseFloat(simPureGold) || 0)}</span>
                  </div>
                </div>
              </div>
            </div>
          </Panel>
        </TabsContent>
      </Tabs>

      {/* DEDICATED INDIVIDUAL KARIGAR PROFILE & ISOLATED STATEMENT MODAL */}
      <Dialog open={isProfileModalOpen} onOpenChange={setIsProfileModalOpen}>
        <DialogContent className="sm:max-w-5xl border-amber-400 shadow-2xl max-h-[92vh] overflow-y-auto">
          {selectedProfileKarigar && (
            <div className="space-y-4 text-xs">
              <DialogHeader className="border-b border-border pb-3">
                <DialogTitle className="flex items-center justify-between text-base font-bold">
                  <div className="flex items-center gap-2.5">
                    <div className="size-10 rounded-full bg-amber-600 text-white font-extrabold text-sm flex items-center justify-center shadow-md">
                      {selectedProfileKarigar.name.charAt(0)}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-lg font-black text-amber-950 dark:text-amber-200">{selectedProfileKarigar.name}</span>
                        <Badge className="bg-amber-600 text-white font-mono font-bold text-xs">{selectedProfileKarigar.code}</Badge>
                        {selectedProfileKarigar.isSubSupplier && (
                          <Badge variant="outline" className="bg-blue-100 text-blue-900 border-blue-300 font-bold text-[10px]">Sub-Supplier</Badge>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground font-normal">
                        Username ID: <strong className="text-primary font-mono">{selectedProfileKarigar.username}</strong> | Phone: <strong>{selectedProfileKarigar.phone}</strong> | Spec: <strong>{selectedProfileKarigar.specialization}</strong>
                      </p>
                    </div>
                  </div>
                  <Button size="sm" variant="outline" className="h-8 text-xs gap-1 font-bold border-amber-300" onClick={() => window.print()}>
                    <Printer className="size-3.5" /> Print Individual Passbook
                  </Button>
                </DialogTitle>
              </DialogHeader>

              {/* Individual Karigar Isolated Balances Cards */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-300 shadow-2xs">
                  <span className="text-[10px] text-amber-900 dark:text-amber-300 font-bold uppercase block">Fine Gold Balance</span>
                  <span className="text-lg font-black font-mono text-amber-800 dark:text-amber-200">
                    {grams(profileData.summary?.goldFineBalance !== undefined ? profileData.summary.goldFineBalance : (selectedProfileKarigar.fineGoldBalance || 0))}
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-blue-500/10 border border-blue-300 shadow-2xs">
                  <span className="text-[10px] text-blue-900 dark:text-blue-300 font-bold uppercase block">Diamond Wt Balance</span>
                  <span className="text-lg font-black font-mono text-blue-800 dark:text-blue-200">
                    {(profileData.summary?.diaWeight !== undefined ? profileData.summary.diaWeight : (selectedProfileKarigar.diamondBalance || 0)).toFixed(2)} ct
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-purple-500/10 border border-purple-300 shadow-2xs">
                  <span className="text-[10px] text-purple-900 dark:text-purple-300 font-bold uppercase block">Diamond Pcs Balance</span>
                  <span className="text-lg font-black font-mono text-purple-800 dark:text-purple-200">
                    {profileData.summary?.diaPc !== undefined ? profileData.summary.diaPc : (selectedProfileKarigar.diamondPcs || 0)} pcs
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-300 shadow-2xs">
                  <span className="text-[10px] text-emerald-900 dark:text-emerald-300 font-bold uppercase block">Cash Balance</span>
                  <span className="text-lg font-black font-mono text-emerald-700 dark:text-emerald-200">
                    {inr(selectedProfileKarigar.cashBalance || 0)}
                  </span>
                </div>
              </div>

              {/* Sub-Tabs for Isolated Profile View */}
              <Tabs defaultValue="stock-register" className="w-full">
                <TabsList className="bg-muted/50 p-1 border border-border rounded-xl">
                  <TabsTrigger value="stock-register" className="text-xs font-bold gap-1">
                    <Scale className="size-3.5" /> Isolated Stock Register ({profileData.registerRows?.length || 0})
                  </TabsTrigger>
                  <TabsTrigger value="ledger" className="text-xs font-bold gap-1">
                    <Receipt className="size-3.5" /> Financial & Metal Ledger ({profileData.ledgerEntries?.length || 0})
                  </TabsTrigger>
                  <TabsTrigger value="jobworks" className="text-xs font-bold gap-1">
                    <Hammer className="size-3.5" /> Production Jobworks ({profileData.jobworks?.length || 0})
                  </TabsTrigger>
                </TabsList>

                {/* Sub-Tab 1: Isolated Stock Register */}
                <TabsContent value="stock-register" className="mt-3">
                  <div className="rounded-xl border border-border/80 overflow-x-auto">
                    <Table className="text-xs">
                      <TableHeader className="bg-amber-500/10 text-[11px] uppercase font-bold">
                        <TableRow>
                          <TableHead>Date</TableHead>
                          <TableHead>TYPE</TableHead>
                          <TableHead>Ref.no</TableHead>
                          <TableHead>Item Name</TableHead>
                          <TableHead>Stamp</TableHead>
                          <TableHead className="text-right">Pc</TableHead>
                          <TableHead className="text-right">GR.Wt</TableHead>
                          <TableHead className="text-right">Wt</TableHead>
                          <TableHead className="text-right">Dia Wt</TableHead>
                          <TableHead className="text-right">Tunch</TableHead>
                          <TableHead className="text-right">Wstg</TableHead>
                          <TableHead className="text-right font-extrabold text-amber-900 dark:text-amber-300">Fine Gold</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {loadingProfile ? (
                          <TableRow>
                            <TableCell colSpan={12} className="py-8 text-center text-muted-foreground">
                              <Loader2 className="size-4 animate-spin inline mr-2" /> Loading {selectedProfileKarigar.name}'s isolated register...
                            </TableCell>
                          </TableRow>
                        ) : profileData.registerRows?.length === 0 ? (
                          <TableRow>
                            <TableCell colSpan={12} className="py-8 text-center text-muted-foreground">
                              No voucher history for {selectedProfileKarigar.name}.
                            </TableCell>
                          </TableRow>
                        ) : (
                          profileData.registerRows?.map((r: any, idx: number) => (
                            <TableRow key={idx}>
                              <TableCell className="text-muted-foreground">{r.date}</TableCell>
                              <TableCell>
                                <Badge className={r.type === "I" ? "bg-amber-600 text-white font-bold text-[10px]" : "bg-emerald-600 text-white font-bold text-[10px]"}>
                                  {r.type}
                                </Badge>
                              </TableCell>
                              <TableCell className="font-bold text-amber-700">{r.refNo}</TableCell>
                              <TableCell className="font-medium">{r.itemName}</TableCell>
                              <TableCell>{r.stamp || "—"}</TableCell>
                              <TableCell className="num text-right">{r.pc || "—"}</TableCell>
                              <TableCell className="num text-right">{r.grWt ? r.grWt.toFixed(3) : "—"}</TableCell>
                              <TableCell className="num text-right font-bold">{r.wt ? r.wt.toFixed(3) : "—"}</TableCell>
                              <TableCell className="num text-right text-blue-700 font-bold">{r.diaWt ? r.diaWt.toFixed(2) : "—"}</TableCell>
                              <TableCell className="num text-right text-muted-foreground">{r.tunch ? r.tunch.toFixed(2) : "—"}</TableCell>
                              <TableCell className="num text-right text-muted-foreground">{r.wstg ? r.wstg.toFixed(2) : "—"}</TableCell>
                              <TableCell className="num text-right font-black text-amber-800 dark:text-amber-300">{r.fine ? r.fine.toFixed(3) : "0.000"}</TableCell>
                            </TableRow>
                          ))
                        )}
                      </TableBody>
                    </Table>
                  </div>
                </TabsContent>

                {/* Sub-Tab 2: Isolated Ledger Entries */}
                <TabsContent value="ledger" className="mt-3">
                  <div className="rounded-xl border border-border overflow-x-auto">
                    <Table className="text-xs">
                      <TableHeader className="bg-muted/40 font-bold">
                        <TableRow>
                          <TableHead>Date</TableHead>
                          <TableHead>Voucher</TableHead>
                          <TableHead>Particulars</TableHead>
                          <TableHead className="text-right">Debit</TableHead>
                          <TableHead className="text-right">Credit</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {profileData.ledgerEntries?.length === 0 ? (
                          <TableRow>
                            <TableCell colSpan={5} className="py-8 text-center text-muted-foreground">
                              No ledger transactions recorded for {selectedProfileKarigar.name}.
                            </TableCell>
                          </TableRow>
                        ) : (
                          profileData.ledgerEntries?.map((e: any, idx: number) => (
                            <TableRow key={idx}>
                              <TableCell className="text-muted-foreground">{e.date}</TableCell>
                              <TableCell className="font-bold text-amber-700">{e.vno || e.voucher}</TableCell>
                              <TableCell className="font-medium">{e.particulars}</TableCell>
                              <TableCell className="num text-right font-bold text-rose-600">{e.debit ? (e.debit > 100 ? inr(e.debit) : grams(e.debit)) : "—"}</TableCell>
                              <TableCell className="num text-right font-bold text-emerald-600">{e.credit ? (e.credit > 100 ? inr(e.credit) : grams(e.credit)) : "—"}</TableCell>
                            </TableRow>
                          ))
                        )}
                      </TableBody>
                    </Table>
                  </div>
                </TabsContent>

                {/* Sub-Tab 3: Isolated Jobwork Orders */}
                <TabsContent value="jobworks" className="mt-3">
                  <div className="rounded-xl border border-border overflow-x-auto">
                    <Table className="text-xs">
                      <TableHeader className="bg-amber-500/10 font-bold">
                        <TableRow>
                          <TableHead>Job No</TableHead>
                          <TableHead>Date</TableHead>
                          <TableHead>Item Name</TableHead>
                          <TableHead>Target Purity</TableHead>
                          <TableHead className="text-right">Issued Fine</TableHead>
                          <TableHead className="text-right">Returned Fine</TableHead>
                          <TableHead>Status</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {profileData.jobworks?.length === 0 ? (
                          <TableRow>
                            <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">
                              No jobwork orders assigned to {selectedProfileKarigar.name}.
                            </TableCell>
                          </TableRow>
                        ) : (
                          profileData.jobworks?.map((j: any) => (
                            <TableRow key={j._id || j.jobNo}>
                              <TableCell className="font-bold text-amber-700">{j.jobNo}</TableCell>
                              <TableCell className="text-muted-foreground">{j.issueDate}</TableCell>
                              <TableCell className="font-medium">{j.itemName}</TableCell>
                              <TableCell>{j.targetPurity}</TableCell>
                              <TableCell className="num text-right font-bold text-amber-800">{grams(j.fineGoldIssued || 0)}</TableCell>
                              <TableCell className="num text-right font-bold text-emerald-700">{j.fineGoldReturned ? grams(j.fineGoldReturned) : "—"}</TableCell>
                              <TableCell>
                                <StatusPill status={j.status || "Issued / In Production"} />
                              </TableCell>
                            </TableRow>
                          ))
                        )}
                      </TableBody>
                    </Table>
                  </div>
                </TabsContent>
              </Tabs>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* DIALOG 1: STK ISSUE M MODAL — ONE LOOK FULL PAGE VIEW (NO SCROLLBARS) */}
      <Dialog open={isStkIssueModalOpen} onOpenChange={setIsStkIssueModalOpen}>
        <DialogContent className="max-w-[99vw] w-[99vw] sm:max-w-[99vw] max-h-[96vh] border-amber-400 shadow-2xl flex flex-col overflow-hidden p-3.5 sm:p-4 bg-background">
          <form onSubmit={handleStkIssueSubmit} className="flex flex-col justify-between overflow-hidden gap-2.5">
            <div className="space-y-2.5">
              <DialogHeader className="border-b border-border pb-2">
                <DialogTitle className="flex items-center justify-between text-base font-extrabold text-amber-950 dark:text-amber-200">
                  <div className="flex items-center gap-2">
                    <div className="flex size-8 items-center justify-center rounded-lg bg-amber-600 text-white shadow-xs">
                      <Hammer className="size-4" />
                    </div>
                    <span>ISSUE VOUCHER (STK ISSUE M)</span>
                  </div>
                  <Badge className="bg-amber-600 text-white text-xs font-mono font-extrabold px-2.5 py-0.5">Group # KARIGAR</Badge>
                </DialogTitle>
                <DialogDescription className="text-xs font-medium">
                  Issue fine gold bullion, ornaments, and diamonds to Karigar. (One-Look View — No Scrollbars)
                </DialogDescription>
              </DialogHeader>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 p-2.5 rounded-xl bg-amber-500/10 border border-amber-300 text-xs">
                <div>
                  <Label className="font-extrabold text-amber-950 dark:text-amber-200 text-[11px]">Account (Karigar) *</Label>
                  <Select value={vchAccount} onValueChange={setVchAccount}>
                    <SelectTrigger className="h-8 text-xs bg-background font-bold border-amber-300">
                      <SelectValue placeholder="Select Karigar..." />
                    </SelectTrigger>
                    <SelectContent font-bold>
                      {karigarList.map((k) => (
                        <SelectItem key={k._id || k.code} value={k.name}>
                          {k.name} ({k.code})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label className="font-extrabold text-muted-foreground text-[11px]">Group #</Label>
                  <Input value="KARIGAR" disabled className="h-8 text-xs font-bold bg-muted" />
                </div>

                <div>
                  <Label className="font-extrabold text-amber-950 dark:text-amber-200 text-[11px]">Series</Label>
                  <Input value={vchSeries} onChange={(e) => setVchSeries(e.target.value)} onFocus={(e) => e.target.select()} className="h-8 text-xs font-mono font-bold" />
                </div>

                <div>
                  <Label className="font-extrabold text-amber-950 dark:text-amber-200 text-[11px]">Date</Label>
                  <Input value={vchDate} onChange={(e) => setVchDate(e.target.value)} onFocus={(e) => e.target.select()} className="h-8 text-xs font-mono font-bold" />
                </div>

                <div>
                  <Label className="font-extrabold text-amber-950 dark:text-amber-200 text-[11px]">Bill No</Label>
                  <Input value={vchBillNo} onChange={(e) => setVchBillNo(e.target.value)} onFocus={(e) => e.target.select()} placeholder="e.g. IVL\101" className="h-8 text-xs font-mono font-bold text-amber-800" />
                </div>
              </div>

              {/* TABLE CONTAINER: NO INTERNAL SCROLLBARS */}
              <div className="rounded-xl border border-amber-300 overflow-hidden">
                <Table className="w-full text-xs">
                  <TableHeader className="bg-amber-500/20 font-black text-[11px] uppercase border-b border-amber-400">
                    <TableRow className="hover:bg-transparent">
                      <TableHead className="w-[8%] px-1 py-1.5 text-center">Tag.No</TableHead>
                      <TableHead className="w-[16%] px-1 py-1.5">Item Name</TableHead>
                      <TableHead className="w-[5%] px-1 py-1.5 text-right">Pc</TableHead>
                      <TableHead className="w-[11%] px-1 py-1.5">Remarks</TableHead>
                      <TableHead className="w-[7%] px-1 py-1.5">Stamp</TableHead>
                      <TableHead className="w-[8%] px-1 py-1.5 text-right">Wt.</TableHead>
                      <TableHead className="w-[7%] px-1 py-1.5 text-right">Less</TableHead>
                      <TableHead className="w-[8%] px-1 py-1.5 text-right">Net.Wt</TableHead>
                      <TableHead className="w-[6%] px-1 py-1.5 text-right">Tunch</TableHead>
                      <TableHead className="w-[6%] px-1 py-1.5 text-right">Wstg</TableHead>
                      <TableHead className="w-[7%] px-1 py-1.5 text-right">Dia.Wt</TableHead>
                      <TableHead className="w-[10%] px-1 py-1.5 text-right font-black text-amber-900 dark:text-amber-300">Fine</TableHead>
                      <TableHead className="w-[4%] px-0 py-1.5 text-center"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {vchItems.map((row, idx) => (
                      <TableRow key={idx} className="hover:bg-amber-500/5 transition-colors">
                        <TableCell className="p-1">
                          <Input value={row.tagNo} onChange={(e) => updateVchRow(idx, "tagNo", e.target.value)} onFocus={(e) => e.target.select()} className="h-8 text-xs font-mono font-bold px-1.5" placeholder="Tag#" />
                        </TableCell>
                        <TableCell className="p-1">
                          <Input value={row.itemName} onChange={(e) => updateVchRow(idx, "itemName", e.target.value)} onFocus={(e) => e.target.select()} className="h-8 text-xs font-extrabold px-1.5" placeholder="Fine Gold / Item" />
                        </TableCell>
                        <TableCell className="p-1">
                          <Input type="number" value={row.pc === 0 ? "" : row.pc} onChange={(e) => updateVchRow(idx, "pc", e.target.value)} onFocus={(e) => e.target.select()} placeholder="0" className="h-8 text-xs font-mono text-right font-bold px-1" />
                        </TableCell>
                        <TableCell className="p-1">
                          <Input value={row.remarks} onChange={(e) => updateVchRow(idx, "remarks", e.target.value)} onFocus={(e) => e.target.select()} placeholder="Remarks" className="h-8 text-xs px-1.5" />
                        </TableCell>
                        <TableCell className="p-1">
                          <Input value={row.stamp} onChange={(e) => updateVchRow(idx, "stamp", e.target.value)} onFocus={(e) => e.target.select()} className="h-8 text-xs font-bold px-1" placeholder="24K" />
                        </TableCell>
                        <TableCell className="p-1">
                          <Input type="number" step="0.001" value={row.grossWeight === 0 ? "" : row.grossWeight} onChange={(e) => updateVchRow(idx, "grossWeight", e.target.value)} onFocus={(e) => e.target.select()} placeholder="0.000" className="h-8 text-xs font-mono text-right font-extrabold text-amber-900 border-amber-300 px-1" />
                        </TableCell>
                        <TableCell className="p-1">
                          <Input type="number" step="0.001" value={row.lessWeight === 0 ? "" : row.lessWeight} onChange={(e) => updateVchRow(idx, "lessWeight", e.target.value)} onFocus={(e) => e.target.select()} placeholder="0.000" className="h-8 text-xs font-mono text-right font-bold px-1" />
                        </TableCell>
                        <TableCell className="p-1">
                          <Input type="number" step="0.001" value={row.netWeight === 0 ? "" : row.netWeight} readOnly className="h-8 text-xs font-mono text-right font-black bg-muted text-amber-950 px-1" />
                        </TableCell>
                        <TableCell className="p-1">
                          <Input type="number" step="0.1" value={row.tunch === 0 ? "" : row.tunch} onChange={(e) => updateVchRow(idx, "tunch", e.target.value)} onFocus={(e) => e.target.select()} placeholder="99.9" className="h-8 text-xs font-mono text-right font-bold px-1" />
                        </TableCell>
                        <TableCell className="p-1">
                          <Input type="number" step="0.1" value={row.wastage === 0 ? "" : row.wastage} onChange={(e) => updateVchRow(idx, "wastage", e.target.value)} onFocus={(e) => e.target.select()} placeholder="0.0" className="h-8 text-xs font-mono text-right font-bold px-1" />
                        </TableCell>
                        <TableCell className="p-1">
                          <Input type="number" step="0.01" value={row.diamondWeight === 0 ? "" : row.diamondWeight} onChange={(e) => updateVchRow(idx, "diamondWeight", e.target.value)} onFocus={(e) => e.target.select()} placeholder="0.00" className="h-8 text-xs font-mono text-right text-blue-700 font-extrabold px-1" />
                        </TableCell>
                        <TableCell className="p-1">
                          <Input type="number" step="0.001" value={row.fineGold === 0 ? "" : row.fineGold} onChange={(e) => updateVchRow(idx, "fineGold", e.target.value)} onFocus={(e) => e.target.select()} placeholder="0.000" className="h-8 text-xs font-mono text-right font-black text-amber-900 bg-amber-100/60 border-amber-400 px-1" />
                        </TableCell>
                        <TableCell className="p-0.5 text-center">
                          <Button type="button" size="icon" variant="ghost" className="size-6 text-destructive hover:bg-destructive/10" onClick={() => removeVchRow(idx)}>
                            <Minus className="size-3.5" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              <div className="flex flex-wrap justify-between items-center gap-2">
                <Button type="button" size="sm" variant="outline" className="h-8 text-xs gap-1 font-extrabold border-amber-400 text-amber-900 hover:bg-amber-100" onClick={addVchRow}>
                  <Plus className="size-3.5" /> Add Item Line
                </Button>

                {(() => {
                  const totGross = vchItems.reduce((sum, r) => sum + (parseFloat(r.grossWeight) || 0), 0);
                  const totFine = vchItems.reduce((sum, r) => sum + (parseFloat(r.fineGold) || 0), 0);
                  const totDia = vchItems.reduce((sum, r) => sum + (parseFloat(r.diamondWeight) || 0), 0);

                  return (
                    <div className="flex flex-wrap items-center gap-3.5 text-xs font-bold p-2 rounded-xl bg-amber-500/10 border border-amber-300">
                      <span>Total Gross Wt: <span className="font-mono text-amber-950 font-black">{totGross.toFixed(3)}g</span></span>
                      <span>Total Dia Wt: <span className="font-mono text-blue-900 font-black">{totDia.toFixed(2)}ct</span></span>
                      <span className="text-xs sm:text-sm bg-amber-600 text-white px-2.5 py-0.5 rounded-lg font-black shadow-2xs">
                        Fine Gold Issued: {totFine.toFixed(3)}g
                      </span>
                    </div>
                  );
                })()}
              </div>
            </div>

            <DialogFooter className="border-t border-border pt-2.5">
              <Button type="button" variant="outline" className="h-9 text-xs font-bold" onClick={() => setIsStkIssueModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" className="h-9 text-xs gap-2 font-black bg-amber-600 hover:bg-amber-700 text-white shadow-sm px-5">
                <Hammer className="size-4" /> Save Issue Voucher (STK ISSUE M)
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* DIALOG 2: STK RECEIVE M MODAL — ONE LOOK FULL PAGE VIEW (NO SCROLLBARS) */}
      <Dialog open={isStkReceiveModalOpen} onOpenChange={setIsStkReceiveModalOpen}>
        <DialogContent className="max-w-[99vw] w-[99vw] sm:max-w-[99vw] max-h-[96vh] border-emerald-400 shadow-2xl flex flex-col overflow-hidden p-3.5 sm:p-4 bg-background">
          <form onSubmit={handleStkReceiveSubmit} className="flex flex-col justify-between overflow-hidden gap-2.5">
            <div className="space-y-2.5">
              <DialogHeader className="border-b border-border pb-2">
                <DialogTitle className="flex items-center justify-between text-base font-extrabold text-emerald-950 dark:text-emerald-200">
                  <div className="flex items-center gap-2">
                    <div className="flex size-8 items-center justify-center rounded-lg bg-emerald-600 text-white shadow-xs">
                      <Boxes className="size-4" />
                    </div>
                    <span>RECEIVE VOUCHER (STK RECEIVE M)</span>
                  </div>
                  <Badge className="bg-emerald-600 text-white text-xs font-mono font-extrabold px-2.5 py-0.5">Group # KARIGAR</Badge>
                </DialogTitle>
                <DialogDescription className="text-xs font-medium">
                  Receive finished ornaments, scrap gold, and diamonds from Karigar. (One-Look View — No Scrollbars)
                </DialogDescription>
              </DialogHeader>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-300 text-xs">
                <div>
                  <Label className="font-extrabold text-emerald-950 dark:text-emerald-200 text-[11px]">Account (Karigar) *</Label>
                  <Select value={recAccount} onValueChange={setRecAccount}>
                    <SelectTrigger className="h-8 text-xs bg-background font-bold border-emerald-300">
                      <SelectValue placeholder="Select Karigar..." />
                    </SelectTrigger>
                    <SelectContent font-bold>
                      {karigarList.map((k) => (
                        <SelectItem key={k._id || k.code} value={k.name}>
                          {k.name} ({k.code})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label className="font-extrabold text-muted-foreground text-[11px]">Group #</Label>
                  <Input value="KARIGAR" disabled className="h-8 text-xs font-bold bg-muted" />
                </div>

                <div>
                  <Label className="font-extrabold text-emerald-950 dark:text-emerald-200 text-[11px]">Series</Label>
                  <Input value={recSeries} onChange={(e) => setRecSeries(e.target.value)} onFocus={(e) => e.target.select()} className="h-8 text-xs font-mono font-bold" />
                </div>

                <div>
                  <Label className="font-extrabold text-emerald-950 dark:text-emerald-200 text-[11px]">Date</Label>
                  <Input value={recDate} onChange={(e) => setRecDate(e.target.value)} onFocus={(e) => e.target.select()} className="h-8 text-xs font-mono font-bold" />
                </div>

                <div>
                  <Label className="font-extrabold text-emerald-950 dark:text-emerald-200 text-[11px]">Bill No</Label>
                  <Input value={recBillNo} onChange={(e) => setRecBillNo(e.target.value)} onFocus={(e) => e.target.select()} placeholder="e.g. RVL\101" className="h-8 text-xs font-mono font-bold text-emerald-800" />
                </div>
              </div>

              {/* TABLE CONTAINER: NO INTERNAL SCROLLBARS */}
              <div className="rounded-xl border border-emerald-300 overflow-hidden">
                <Table className="w-full text-xs">
                  <TableHeader className="bg-emerald-500/20 font-black text-[11px] uppercase border-b border-emerald-400">
                    <TableRow className="hover:bg-transparent">
                      <TableHead className="w-[8%] px-1 py-1.5 text-center">Tag.No</TableHead>
                      <TableHead className="w-[16%] px-1 py-1.5">Item Name</TableHead>
                      <TableHead className="w-[5%] px-1 py-1.5 text-right">Pc</TableHead>
                      <TableHead className="w-[11%] px-1 py-1.5">Remarks</TableHead>
                      <TableHead className="w-[7%] px-1 py-1.5">Stamp</TableHead>
                      <TableHead className="w-[8%] px-1 py-1.5 text-right">Wt.</TableHead>
                      <TableHead className="w-[7%] px-1 py-1.5 text-right">Less</TableHead>
                      <TableHead className="w-[8%] px-1 py-1.5 text-right">Net.Wt</TableHead>
                      <TableHead className="w-[6%] px-1 py-1.5 text-right">Tunch</TableHead>
                      <TableHead className="w-[6%] px-1 py-1.5 text-right">Wstg</TableHead>
                      <TableHead className="w-[7%] px-1 py-1.5 text-right">Dia.Wt</TableHead>
                      <TableHead className="w-[10%] px-1 py-1.5 text-right font-black text-emerald-900 dark:text-emerald-300">Fine</TableHead>
                      <TableHead className="w-[4%] px-0 py-1.5 text-center"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {recItems.map((row, idx) => (
                      <TableRow key={idx} className="hover:bg-emerald-500/5 transition-colors">
                        <TableCell className="p-1">
                          <Input value={row.tagNo} onChange={(e) => updateRecRow(idx, "tagNo", e.target.value)} onFocus={(e) => e.target.select()} className="h-8 text-xs font-mono font-bold px-1.5" placeholder="Tag#" />
                        </TableCell>
                        <TableCell className="p-1">
                          <Input value={row.itemName} onChange={(e) => updateRecRow(idx, "itemName", e.target.value)} onFocus={(e) => e.target.select()} className="h-8 text-xs font-extrabold px-1.5" placeholder="GOLD RING / Item" />
                        </TableCell>
                        <TableCell className="p-1">
                          <Input type="number" value={row.pc === 0 ? "" : row.pc} onChange={(e) => updateRecRow(idx, "pc", e.target.value)} onFocus={(e) => e.target.select()} placeholder="0" className="h-8 text-xs font-mono text-right font-bold px-1" />
                        </TableCell>
                        <TableCell className="p-1">
                          <Input value={row.remarks} onChange={(e) => updateRecRow(idx, "remarks", e.target.value)} onFocus={(e) => e.target.select()} placeholder="Remarks" className="h-8 text-xs px-1.5" />
                        </TableCell>
                        <TableCell className="p-1">
                          <Input value={row.stamp} onChange={(e) => updateRecRow(idx, "stamp", e.target.value)} onFocus={(e) => e.target.select()} className="h-8 text-xs font-bold px-1" placeholder="18K" />
                        </TableCell>
                        <TableCell className="p-1">
                          <Input type="number" step="0.001" value={row.grossWeight === 0 ? "" : row.grossWeight} onChange={(e) => updateRecRow(idx, "grossWeight", e.target.value)} onFocus={(e) => e.target.select()} placeholder="0.000" className="h-8 text-xs font-mono text-right font-extrabold text-emerald-900 border-emerald-300 px-1" />
                        </TableCell>
                        <TableCell className="p-1">
                          <Input type="number" step="0.001" value={row.lessWeight === 0 ? "" : row.lessWeight} onChange={(e) => updateRecRow(idx, "lessWeight", e.target.value)} onFocus={(e) => e.target.select()} placeholder="0.000" className="h-8 text-xs font-mono text-right font-bold px-1" />
                        </TableCell>
                        <TableCell className="p-1">
                          <Input type="number" step="0.001" value={row.netWeight === 0 ? "" : row.netWeight} readOnly className="h-8 text-xs font-mono text-right font-black bg-muted text-emerald-950 px-1" />
                        </TableCell>
                        <TableCell className="p-1">
                          <Input type="number" step="0.1" value={row.tunch === 0 ? "" : row.tunch} onChange={(e) => updateRecRow(idx, "tunch", e.target.value)} onFocus={(e) => e.target.select()} placeholder="80.0" className="h-8 text-xs font-mono text-right font-bold px-1" />
                        </TableCell>
                        <TableCell className="p-1">
                          <Input type="number" step="0.1" value={row.wastage === 0 ? "" : row.wastage} onChange={(e) => updateRecRow(idx, "wastage", e.target.value)} onFocus={(e) => e.target.select()} placeholder="0.0" className="h-8 text-xs font-mono text-right font-bold px-1" />
                        </TableCell>
                        <TableCell className="p-1">
                          <Input type="number" step="0.01" value={row.diamondWeight === 0 ? "" : row.diamondWeight} onChange={(e) => updateRecRow(idx, "diamondWeight", e.target.value)} onFocus={(e) => e.target.select()} placeholder="0.00" className="h-8 text-xs font-mono text-right text-blue-700 font-extrabold px-1" />
                        </TableCell>
                        <TableCell className="p-1">
                          <Input type="number" step="0.001" value={row.fineGold === 0 ? "" : row.fineGold} onChange={(e) => updateRecRow(idx, "fineGold", e.target.value)} onFocus={(e) => e.target.select()} placeholder="0.000" className="h-8 text-xs font-mono text-right font-black text-emerald-900 bg-emerald-100/60 border-emerald-400 px-1" />
                        </TableCell>
                        <TableCell className="p-0.5 text-center">
                          <Button type="button" size="icon" variant="ghost" className="size-6 text-destructive hover:bg-destructive/10" onClick={() => removeRecRow(idx)}>
                            <Minus className="size-3.5" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              <div className="flex flex-wrap justify-between items-center gap-2">
                <Button type="button" size="sm" variant="outline" className="h-8 text-xs gap-1 font-extrabold border-emerald-400 text-emerald-900 hover:bg-emerald-100" onClick={addRecRow}>
                  <Plus className="size-3.5" /> Add Item Line
                </Button>

                {(() => {
                  const targetK = karigarList.find((k) => k.name === recAccount);
                  const lastBal = targetK ? (targetK.fineGoldBalance || 0) : 0;
                  const totNet = recItems.reduce((sum, r) => sum + (parseFloat(r.netWeight) || 0), 0);
                  const totFineRet = recItems.reduce((sum, r) => sum + (parseFloat(r.fineGold) || 0), 0);
                  const totDiaRet = recItems.reduce((sum, r) => sum + (parseFloat(r.diamondWeight) || 0), 0);
                  const netBal = lastBal - totFineRet;
                  const opDia = targetK ? (targetK.diamondBalance || 0) : 0;
                  const clDia = opDia - totDiaRet;

                  return (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-bold p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-300">
                      <div>
                        <span className="text-[10px] text-muted-foreground block">Last Fine Bal</span>
                        <span className="font-mono text-amber-900 font-black">{lastBal.toFixed(3)}g</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-muted-foreground block">Fine Returned</span>
                        <span className="font-mono text-emerald-800 font-black">-{totFineRet.toFixed(3)}g</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-muted-foreground block">Closing Fine Bal</span>
                        <span className="font-mono text-blue-900 text-sm font-black">{netBal.toFixed(3)}g</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-muted-foreground block">Cl.Dia Wt</span>
                        <span className="font-mono text-purple-900 font-black">{clDia.toFixed(2)}ct</span>
                      </div>
                    </div>
                  );
                })()}
              </div>
            </div>

            <DialogFooter className="border-t border-border pt-2.5">
              <Button type="button" variant="outline" className="h-9 text-xs font-bold" onClick={() => setIsStkReceiveModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" className="h-9 text-xs gap-2 font-black bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm px-5">
                <Boxes className="size-4" /> Save Receive Voucher (STK RECEIVE M)
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* DIALOG 3: Create Karigar Credentials & ID Profile */}
      <Dialog open={isCredentialOpen} onOpenChange={setIsCredentialOpen}>
        <DialogContent className="sm:max-w-md border-amber-200 shadow-2xl">
          <form onSubmit={handleCreateKarigar}>
            <DialogHeader className="border-b border-border pb-3">
              <DialogTitle className="flex items-center gap-2 text-base font-bold">
                <div className="flex size-8 items-center justify-center rounded-lg bg-amber-600 text-white shadow-xs">
                  <User className="size-4" />
                </div>
                Create Karigar Profile & Login ID
              </DialogTitle>
            </DialogHeader>

            <div className="grid gap-3.5 py-3 text-xs">
              <div className="grid gap-1.5">
                <Label className="font-semibold">Goldsmith / Karigar Name *</Label>
                <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Tapan Soni" required />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="grid gap-1.5">
                  <Label className="font-semibold">Username (Login ID) *</Label>
                  <Input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="tapan.soni" required />
                </div>
                <div className="grid gap-1.5">
                  <Label className="font-semibold">Password *</Label>
                  <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="grid gap-1.5">
                  <Label className="font-semibold">Phone Number *</Label>
                  <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="e.g. 9826012345" required />
                </div>
                <div className="grid gap-1.5">
                  <Label className="font-semibold">Specialization</Label>
                  <Select value={specialization} onValueChange={setSpecialization}>
                    <SelectTrigger className="bg-background">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent font-semibold>
                      <SelectItem value="Casting & Moulding">Casting & Moulding</SelectItem>
                      <SelectItem value="Antique Kundan">Antique Kundan</SelectItem>
                      <SelectItem value="Diamond Setting">Diamond Setting</SelectItem>
                      <SelectItem value="Polish & Finishing">Polish & Finishing</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>

            <DialogFooter className="border-t border-border pt-3">
              <Button type="button" variant="outline" onClick={() => setIsCredentialOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" className="gap-1.5 font-bold bg-amber-600 hover:bg-amber-700 text-white">
                <Plus className="size-4" /> Create Profile & ID
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
