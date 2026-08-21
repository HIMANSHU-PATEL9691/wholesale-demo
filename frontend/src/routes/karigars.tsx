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
  deleteKarigarApi,
  getJobworksApi,
  createJobworkApi,
  updateJobworkApi,
  deleteJobworkApi,
  getLotsApi,
  createLotApi,
  getPurchaseOrdersApi,
  updatePurchaseOrderApi,
} from "@/lib/api";
import { grams, inr } from "@/lib/erp-data";

export function KarigarsPage() {
  const [karigarList, setKarigarList] = useState<any[]>([]);
  const [jobworkList, setJobworkList] = useState<any[]>([]);
  const [inventoryLots, setInventoryLots] = useState<any[]>([]);
  const [purchaseOrders, setPurchaseOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // User Session Detection (Karigar vs Admin)
  const sessionStr = localStorage.getItem("aurum_user");
  const currentUser = sessionStr ? JSON.parse(sessionStr) : null;
  const isKarigarUser = currentUser?.role === "karigar";
  const loggedKarigarName = currentUser?.name || "";

  // Password Visibility Toggle per Karigar
  const [visiblePasswords, setVisiblePasswords] = useState<Record<string, boolean>>({});

  // Modals Control
  const [isCredentialOpen, setIsCredentialOpen] = useState(false);
  const [isIssueGoldOpen, setIsIssueGoldOpen] = useState(false);
  const [isReceiveItemOpen, setIsReceiveItemOpen] = useState(false);
  const [selectedJob, setSelectedJob] = useState<any | null>(null);

  // Form State for Karigar Creation
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [specialization, setSpecialization] = useState("Casting & Moulding");
  const [status, setStatus] = useState("Active");

  // Form State for Step 2: Issue Fine Gold to Karigar (Support up to 3 Karigars + Purchase Ref)
  const [issueKarigarId, setIssueKarigarId] = useState("");
  const [issueKarigar2Id, setIssueKarigar2Id] = useState("");
  const [issueKarigar3Id, setIssueKarigar3Id] = useState("");
  const [karigar1Role, setKarigar1Role] = useState("Casting & Moulding");
  const [karigar1Instruction, setKarigar1Instruction] = useState("");
  const [karigar2Role, setKarigar2Role] = useState("Setting & Stone Work");
  const [karigar2Instruction, setKarigar2Instruction] = useState("");
  const [karigar3Role, setKarigar3Role] = useState("Polishing & Hallmarking");
  const [karigar3Instruction, setKarigar3Instruction] = useState("");
  const [issuePurchaseRefNo, setIssuePurchaseRefNo] = useState("");
  const [issueTargetPurity, setIssueTargetPurity] = useState("22K (91.6%)");
  const [issueItemName, setIssueItemName] = useState("");
  const [issueFineGold, setIssueFineGold] = useState("");
  const [issueExpectedDate, setIssueExpectedDate] = useState("3 Days");

  // Form State for Step 3: Receive Manufactured Item & Save to Inventory
  const [retPieces, setRetPieces] = useState("1");
  const [retGrossWt, setRetGrossWt] = useState("");
  const [retLessWt, setRetLessWt] = useState("0");
  const [retTouch, setRetTouch] = useState("91.6");
  const [retLabour, setRetLabour] = useState("2.5");
  const [retWarehouse, setRetWarehouse] = useState("HQ Vault (Rajkot)");

  // Search & Filter State
  const [searchQuery, setSearchQuery] = useState("");
  const [specFilter, setSpecFilter] = useState("ALL");

  const loadData = async () => {
    setLoading(true);
    const [kData, jData, lData, poData] = await Promise.all([
      getKarigarsApi(),
      getJobworksApi(),
      getLotsApi(),
      getPurchaseOrdersApi(),
    ]);

    if (kData) setKarigarList(kData);
    if (jData) setJobworkList(jData);
    if (lData) setInventoryLots(lData);
    if (poData) setPurchaseOrders(poData);
    
    if (kData && kData.length > 0) {
      setIssueKarigarId(kData[0]._id || kData[0].code);
      if (kData.length > 1) setIssueKarigar2Id(kData[1]._id || kData[1].code);
      if (kData.length > 2) setIssueKarigar3Id(kData[2]._id || kData[2].code);
    }
    setLoading(false);
  };

  const location = useLocation();

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    const handleCustomOpen = (e: any) => {
      if (e.detail === "new_jobwork") setIsIssueGoldOpen(true);
      else if (e.detail === "new_karigar") setIsCredentialOpen(true);
    };
    window.addEventListener("open-app-form", handleCustomOpen);

    if (location.search.includes("new_job=1")) {
      setIsIssueGoldOpen(true);
    } else if (location.search.includes("new=1")) {
      setIsCredentialOpen(true);
    }
    return () => window.removeEventListener("open-app-form", handleCustomOpen);
  }, [location.search]);

  const togglePassword = (id: string) => {
    setVisiblePasswords((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  // Handler: Create Karigar Login ID
  const handleCreateKarigar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !username || !password || !phone) {
      toast.error("Please fill in Name, Username, Password and Phone");
      return;
    }

    const code = `KRG-${100 + karigarList.length + 1}`;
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
    };

    const saved = await createKarigarApi(newKarigar);
    const addedItem = saved || newKarigar;
    setKarigarList([addedItem, ...karigarList]);
    toast.success(`Karigar login credentials created for ${name} (${username})!`);

    // Reset Form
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

  // STEP 2: Issue Fine Gold to 3 Karigars for Manufacturing
  const handleIssueGoldSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!issueKarigarId || !issueItemName || !issueFineGold || parseFloat(issueFineGold) <= 0) {
      toast.error("Please select Primary Karigar 1, Item Name, and enter valid Fine Gold weight");
      return;
    }

    const k1 = karigarList.find((k) => (k._id || k.code) === issueKarigarId || k.name.toLowerCase() === issueKarigarId.toLowerCase());
    const k2 = issueKarigar2Id ? karigarList.find((k) => (k._id || k.code) === issueKarigar2Id || k.name.toLowerCase() === issueKarigar2Id.toLowerCase()) : null;
    const k3 = issueKarigar3Id ? karigarList.find((k) => (k._id || k.code) === issueKarigar3Id || k.name.toLowerCase() === issueKarigar3Id.toLowerCase()) : null;

    const nextJobNo = `JOB-${String(jobworkList.length + 1).padStart(3, "0")}`;
    const fineGoldVal = parseFloat(issueFineGold);

    const newJobwork = {
      jobNo: nextJobNo,
      karigarId: k1 ? (k1._id || k1.code) : issueKarigarId,
      karigarName: k1 ? k1.name : "Karigar 1",
      karigar1Role: karigar1Role || "Casting & Moulding",
      karigar1Instruction: karigar1Instruction || "",
      karigar2Id: k2 ? (k2._id || k2.code) : "",
      karigar2Name: k2 ? k2.name : "",
      karigar2Role: karigar2Role || "Setting & Stone Work",
      karigar2Instruction: karigar2Instruction || "",
      karigar3Id: k3 ? (k3._id || k3.code) : "",
      karigar3Name: k3 ? k3.name : "",
      karigar3Role: karigar3Role || "Polishing & Hallmarking",
      karigar3Instruction: karigar3Instruction || "",
      purchaseRefNo: issuePurchaseRefNo,
      targetPurity: issueTargetPurity,
      itemName: issueItemName,
      fineGoldIssued: fineGoldVal,
      issueDate: new Date().toLocaleDateString("en-GB"),
      expectedDate: issueExpectedDate || "3 Days",
      status: "Issued / In Production",
    };

    const saved = await createJobworkApi(newJobwork);
    const addedJob = saved || newJobwork;
    setJobworkList([addedJob, ...jobworkList]);

    // Update Karigar goldIssued in local list for assigned Karigars
    setKarigarList((prev) =>
      prev.map((k) => {
        const kId = k._id || k.code;
        const matchesAny =
          kId === (k1?._id || k1?.code) ||
          kId === (k2?._id || k2?.code) ||
          kId === (k3?._id || k3?.code);
        return matchesAny
          ? { ...k, goldIssued: (k.goldIssued || 0) + fineGoldVal, jobCount: (k.jobCount || 0) + 1 }
          : k;
      })
    );

    // If linked to a Purchase Order, update PO issuedWeight & remainingWeight
    if (issuePurchaseRefNo) {
      const targetPo = purchaseOrders.find((p) => p.no === issuePurchaseRefNo);
      if (targetPo) {
        const currentIssued = targetPo.issuedWeight || 0;
        const totalFine = targetPo.fineGoldWeight || targetPo.weight || 0;
        const newIssued = currentIssued + fineGoldVal;
        const newRemaining = Math.max(0, totalFine - newIssued);
        const updatedPo = {
          ...targetPo,
          issuedWeight: newIssued,
          remainingWeight: newRemaining,
          jobworkRefs: [...(targetPo.jobworkRefs || []), nextJobNo],
        };
        await updatePurchaseOrderApi(targetPo._id || targetPo.no, updatedPo);
        setPurchaseOrders((prev) => prev.map((p) => (p.no === issuePurchaseRefNo ? updatedPo : p)));
      }
    }

    const teamNames = [k1?.name, k2?.name, k3?.name].filter(Boolean).join(", ");
    toast.success(`Fine Gold (${fineGoldVal.toFixed(3)}g) issued to 3 Karigars (${teamNames}) for ${issueTargetPurity} ${issueItemName}!`);

    // Reset Form
    setIssueItemName("");
    setIssueFineGold("");
    setIssuePurchaseRefNo("");
    setIsIssueGoldOpen(false);
  };

  // STEP 3: Receive Manufactured Finished Item & Auto-Save into Inventory Vault
  const handleOpenReceiveModal = (job: any) => {
    setSelectedJob(job);
    setRetGrossWt("");
    setRetLessWt("0");

    // Default Touch based on Target Purity
    if (job.targetPurity?.includes("18K")) setRetTouch("75.0");
    else if (job.targetPurity?.includes("20K")) setRetTouch("83.3");
    else if (job.targetPurity?.includes("24K")) setRetTouch("99.5");
    else setRetTouch("91.6"); // 22K

    setIsReceiveItemOpen(true);
  };

  const handleReceiveAndSaveToInventory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedJob) return;

    const gross = parseFloat(retGrossWt) || 0;
    const less = parseFloat(retLessWt) || 0;
    const net = Math.max(0, gross - less);
    const touch = parseFloat(retTouch) || 91.6;
    const pcs = parseInt(retPieces, 10) || 1;
    const lbr = parseFloat(retLabour) || 0;

    if (gross <= 0) {
      toast.error("Please enter valid Gross Weight");
      return;
    }

    const fineReturned = (net * touch) / 100;
    const wastageLoss = Math.max(0, (selectedJob.fineGoldIssued || 0) - fineReturned);

    const karigarTeamStr = [selectedJob.karigarName, selectedJob.karigar2Name, selectedJob.karigar3Name].filter(Boolean).join(" → ");

    // 1. AUTO-SAVE FINISHED MANUFACTURED ITEM INTO INVENTORY VAULT (as Lot)
    const nextLotNo = `LOT-KAR-${202600 + inventoryLots.length + 1}`;
    const newInventoryLot = {
      lot: nextLotNo,
      itemName: selectedJob.itemName,
      metal: `Gold ${selectedJob.targetPurity?.split(" ")[0] || "22K"}`,
      purity: `${touch}% (${selectedJob.targetPurity?.split(" ")[0] || "22K"})`,
      tunch: touch,
      weight: net,
      grossWeight: gross,
      lessWeight: less,
      pieces: pcs,
      warehouse: retWarehouse,
      supplier: selectedJob.purchaseRefNo ? `PO ${selectedJob.purchaseRefNo} (${karigarTeamStr})` : `Jobwork (${karigarTeamStr})`,
      status: "In Vault",
      remark: `Manufactured by 3 Karigars: ${karigarTeamStr} (Touch: ${touch}%, Lbr: ${lbr}%)${selectedJob.purchaseRefNo ? ` [Ref: ${selectedJob.purchaseRefNo}]` : ""}`,
    };

    const savedLot = await createLotApi(newInventoryLot);
    const createdLotId = savedLot?._id || nextLotNo;
    setInventoryLots([savedLot || newInventoryLot, ...inventoryLots]);

    // 2. UPDATE JOBWORK STATUS TO COMPLETED & INWARDED
    const updatedJobData = {
      ...selectedJob,
      pieces: pcs,
      grossWeight: gross,
      lessWeight: less,
      netWeight: net,
      touchPurity: touch,
      labourPercentage: lbr,
      fineGoldReturned: fineReturned,
      wastage: wastageLoss,
      returnDate: new Date().toLocaleDateString("en-GB"),
      status: "Completed & Inwarded",
      savedLotId: createdLotId,
    };

    await updateJobworkApi(selectedJob._id || selectedJob.jobNo, updatedJobData);

    setJobworkList((prev) =>
      prev.map((j) => ((j._id || j.jobNo) === (selectedJob._id || selectedJob.jobNo) ? updatedJobData : j))
    );

    // 3. UPDATE KARIGAR RETURNED GOLD STATS
    setKarigarList((prev) =>
      prev.map((k) => {
        const kId = k._id || k.code;
        const matchesAny =
          kId === selectedJob.karigarId ||
          kId === selectedJob.karigar2Id ||
          kId === selectedJob.karigar3Id ||
          k.name.toLowerCase() === selectedJob.karigarName?.toLowerCase();
        return matchesAny ? { ...k, goldReturned: (k.goldReturned || 0) + fineReturned } : k;
      })
    );

    toast.success(
      `Finished manufactured items (${pcs} pcs, ${net.toFixed(3)}g) auto-saved to Inventory Stock Vault as Lot ${nextLotNo}!`
    );

    setIsReceiveItemOpen(false);
    setSelectedJob(null);
  };

  const handleDeleteJobwork = async (job: any) => {
    if (!confirm(`Delete Jobwork Order ${job.jobNo}?`)) return;
    const id = job._id || job.jobNo;
    await deleteJobworkApi(id);
    setJobworkList((prev) => prev.filter((j) => (j._id || j.jobNo) !== id));
    toast.success(`Jobwork Order ${job.jobNo} deleted.`);
  };

  // Total Fine Gold Purchased from Suppliers
  const totalFineGoldPurchased = purchaseOrders.reduce((sum, po) => sum + (po.weight || 0), 0);
  const totalFineGoldIssuedToKarigars = jobworkList.reduce((sum, j) => sum + (j.fineGoldIssued || 0), 0);
  const totalFineGoldReturnedFromKarigars = jobworkList.reduce((sum, j) => sum + (j.fineGoldReturned || 0), 0);
  const totalActiveJobs = jobworkList.filter((j) => j.status === "Issued / In Production").length;

  // Filter Karigar Directory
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
    <div className="mx-auto max-w-[1600px] space-y-6">
      <PageHeader
        title={isKarigarUser ? `Artisan Portal — ${loggedKarigarName}` : "Karigar Artisans & Jobworks"}
        actions={

          !isKarigarUser && (
            <div className="flex flex-wrap items-center gap-2">
              <Button asChild size="sm" variant="outline" className="font-semibold text-xs border-amber-300 text-amber-800 bg-amber-50 hover:bg-amber-100 dark:bg-amber-950 dark:text-amber-300">
                <Link to="/purchase">
                  <ShoppingCart className="size-4 mr-1 text-amber-600" /> Step 1: Purchase Fine Gold
                </Link>
              </Button>
              <Button
                onClick={() => setIsIssueGoldOpen(true)}
                size="sm"
                className="gap-1.5 font-semibold bg-amber-600 hover:bg-amber-700 text-white shadow-xs"
              >
                <Sparkles className="size-4" /> Step 2: Issue Gold to Karigar
              </Button>
            </div>
          )
        }
      />

      {/* KPI Stats */}
      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Procured Fine Gold (Step 1)"
          value={grams(totalFineGoldPurchased)}
          sub="Purchased Fine Bullion Stock"
          tone="gold"
          icon={ShoppingCart}
        />
        <StatCard
          label="Fine Gold Issued (Step 2)"
          value={grams(totalFineGoldIssuedToKarigars)}
          sub={`${totalActiveJobs} Jobs currently in production`}
          tone="diamond"
          icon={Hammer}
        />
        <StatCard
          label="Fine Gold Returned (Step 3)"
          value={grams(totalFineGoldReturnedFromKarigars)}
          sub="Manufactured Items Inwarded to Vault"
          tone="platinum"
          icon={Boxes}
        />
        <StatCard
          label="Active Goldsmiths"
          value={String(karigarList.filter((k) => k.status === "Active").length)}
          sub="registered goldsmith artisans"
          tone="gold"
          icon={UserCheck}
        />
      </div>

      {/* VISUAL 3-STEP WHOLESALER JOBWORK FLOW STEPPER BAR */}
      <div className="rounded-3xl border border-amber-500/20 bg-gradient-to-br from-amber-500/10 via-card to-background p-5 space-y-4 shadow-xs">
        <div className="flex items-center justify-between border-b border-amber-500/20 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="size-8 rounded-xl bg-amber-600 text-white font-black flex items-center justify-center text-sm shadow-xs">
              <Layers className="size-4" />
            </div>
            <div>
              <h3 className="font-extrabold text-sm text-foreground uppercase tracking-wide">
                Authentic B2B Jewelry Wholesale 3-Step Production Workflow
              </h3>
              <p className="text-xs text-muted-foreground">
                Follow the 3 sequential steps from raw bullion procurement to finished inventory stock lot generation
              </p>
            </div>
          </div>
          <Badge className="bg-amber-600 text-white font-bold text-xs px-2.5 py-0.5">
            ERP Wholesale Workflow
          </Badge>
        </div>

        <div className="grid gap-4 grid-cols-1 md:grid-cols-3">
          {/* STEP 1 */}
          <div className="p-4 rounded-2xl bg-card border border-amber-300/70 space-y-2 shadow-2xs relative">
            <div className="flex items-center justify-between text-xs font-bold text-amber-900 dark:text-amber-300">
              <span className="flex items-center gap-1.5">
                <span className="size-5 rounded-full bg-amber-600 text-white font-bold text-[11px] flex items-center justify-center">1</span>
                STEP 1: Purchase Fine Gold (999.9)
              </span>
              <ShoppingCart className="size-4 text-amber-600" />
            </div>
            <p className="text-xs text-muted-foreground font-medium">
              Purchase 999.9 Fine Gold Bullion from Supplier Refineries in Procurement.
            </p>
            <Button asChild size="sm" variant="outline" className="w-full h-8 text-xs font-bold border-amber-300 text-amber-900 hover:bg-amber-100">
              <Link to="/purchase" className="flex items-center justify-center gap-1">
                Go to Purchase Procurement <ArrowRight className="size-3.5" />
              </Link>
            </Button>
          </div>

          {/* STEP 2 */}
          <div className="p-4 rounded-2xl bg-card border border-amber-500/70 space-y-2 shadow-2xs relative">
            <div className="flex items-center justify-between text-xs font-bold text-amber-900 dark:text-amber-300">
              <span className="flex items-center gap-1.5">
                <span className="size-5 rounded-full bg-amber-600 text-white font-bold text-[11px] flex items-center justify-center">2</span>
                STEP 2: Issue Gold to Karigar
              </span>
              <Hammer className="size-4 text-amber-600" />
            </div>
            <p className="text-xs text-muted-foreground font-medium">
              Issue Fine Gold for making <strong>18K, 20K, 22K or 24K</strong> ornaments.
            </p>
            <Button
              onClick={() => setIsIssueGoldOpen(true)}
              size="sm"
              className="w-full h-8 text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white"
            >
              + Issue Fine Gold to Karigar
            </Button>
          </div>

          {/* STEP 3 */}
          <div className="p-4 rounded-2xl bg-card border border-emerald-500/70 space-y-2 shadow-2xs relative">
            <div className="flex items-center justify-between text-xs font-bold text-emerald-800 dark:text-emerald-300">
              <span className="flex items-center gap-1.5">
                <span className="size-5 rounded-full bg-emerald-600 text-white font-bold text-[11px] flex items-center justify-center">3</span>
                STEP 3: Receive & Auto-Save Stock
              </span>
              <Boxes className="size-4 text-emerald-600" />
            </div>
            <p className="text-xs text-muted-foreground font-medium">
              Receive finished items and <strong>Auto-Save to Inventory Stock Vault</strong>.
            </p>
            {jobworkList.some((j) => j.status === "Issued / In Production") ? (
              <Button
                onClick={() => {
                  const pendingJob = jobworkList.find((j) => j.status === "Issued / In Production");
                  if (pendingJob) handleOpenReceiveModal(pendingJob);
                }}
                size="sm"
                className="w-full h-8 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white gap-1"
              >
                <Boxes className="size-3.5" /> Step 3: Refill Gold & Inward Item
              </Button>
            ) : (
              <Button asChild size="sm" variant="outline" className="w-full h-8 text-xs font-bold border-emerald-400 text-emerald-800 hover:bg-emerald-100 dark:text-emerald-300">
                <Link to="/inventory" className="flex items-center justify-center gap-1">
                  View Inwarded Inventory Lots <ArrowRight className="size-3.5" />
                </Link>
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* TABS: JOBWORK PRODUCTION TRACKER & CREDENTIALS MASTER */}
      <Tabs defaultValue="jobwork" className="w-full">
        <TabsList className="bg-muted/60 p-1.5 border border-border/70 rounded-2xl flex flex-wrap h-auto gap-1">
          <TabsTrigger value="jobwork" className="text-xs font-bold gap-1.5 rounded-xl px-4 py-2 data-[state=active]:bg-amber-600 data-[state=active]:text-white">
            <Hammer className="size-4" /> Karigar Production & Jobwork Tracker ({jobworkList.length})
          </TabsTrigger>
          <TabsTrigger value="credentials" className="text-xs font-bold gap-1.5 rounded-xl px-4 py-2 text-muted-foreground data-[state=active]:bg-amber-600 data-[state=active]:text-white">
            <UserCheck className="size-4" /> Goldsmith Master & Credentials ({karigarList.length})
          </TabsTrigger>
        </TabsList>

        {/* TAB 1: JOBWORK PRODUCTION TRACKER */}
        <TabsContent value="jobwork" className="mt-4 space-y-4">
          <Panel
            title="Karigar Jobwork Production Orders (18K, 20K, 22K, 24K)"
            subtitle="Track issued fine gold weight, target ornament purity grade, in-progress casting status, and inward finished items directly into Inventory Vault"
            action={
              !isKarigarUser && (
                <Button
                  onClick={() => setIsIssueGoldOpen(true)}
                  size="sm"
                  className="h-8 text-xs gap-1 bg-amber-600 hover:bg-amber-700 text-white font-semibold shadow-xs"
                >
                  <Plus className="size-3.5" /> New Jobwork Issue
                </Button>
              )
            }
          >
            <div className="overflow-x-auto rounded-xl border border-border/70">
              {loading ? (
                <div className="flex items-center justify-center py-12 text-muted-foreground text-sm gap-2">
                  <Loader2 className="size-4 animate-spin" /> Loading jobwork production orders...
                </div>
              ) : (
                <Table>
                  <TableHeader className="bg-muted/40 text-[11px] uppercase font-extrabold">
                    <TableRow>
                      <TableHead className="w-28 font-bold">Job No</TableHead>
                      <TableHead className="font-bold">Karigar Artisan</TableHead>
                      <TableHead className="font-bold">Target Purity</TableHead>
                      <TableHead className="font-bold">Item Description</TableHead>
                      <TableHead className="text-right font-bold text-amber-700">Issued Fine Gold</TableHead>
                      <TableHead className="font-bold">Issue Date</TableHead>
                      <TableHead className="text-right font-bold text-emerald-700">Returned Net Wt</TableHead>
                      <TableHead className="font-bold">Status</TableHead>
                      <TableHead className="text-right font-bold w-36">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {jobworkList.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={9} className="py-12 text-center text-muted-foreground text-sm">
                          No active Karigar jobwork orders. Click "+ New Jobwork Issue" to start Step 2!
                        </TableCell>
                      </TableRow>
                    ) : (
                      jobworkList.map((job) => (
                        <TableRow key={job._id || job.jobNo} className="hover:bg-muted/30 transition-colors text-xs">
                          <TableCell className="num font-black text-amber-700 dark:text-amber-400">{job.jobNo}</TableCell>
                          <TableCell className="font-bold text-foreground">
                            <div className="space-y-1">
                              <div className="flex items-center gap-1.5 font-bold text-amber-900 dark:text-amber-300">
                                <span className="size-5 rounded-full bg-amber-600 text-white font-bold text-[10px] flex items-center justify-center shrink-0">1</span>
                                <span>{job.karigarName}</span>
                                <span className="text-[10px] text-muted-foreground">({job.karigar1Role || "Casting"})</span>
                              </div>
                              {job.karigar2Name && (
                                <div className="flex items-center gap-1.5 text-[11px] text-blue-700 dark:text-blue-300 font-semibold">
                                  <span className="size-4 rounded-full bg-blue-600 text-white font-bold text-[9px] flex items-center justify-center shrink-0">2</span>
                                  <span>{job.karigar2Name}</span>
                                  <span className="text-[10px] text-muted-foreground">({job.karigar2Role || "Setting"})</span>
                                </div>
                              )}
                              {job.karigar3Name && (
                                <div className="flex items-center gap-1.5 text-[11px] text-purple-700 dark:text-purple-300 font-semibold">
                                  <span className="size-4 rounded-full bg-purple-600 text-white font-bold text-[9px] flex items-center justify-center shrink-0">3</span>
                                  <span>{job.karigar3Name}</span>
                                  <span className="text-[10px] text-muted-foreground">({job.karigar3Role || "Polishing"})</span>
                                </div>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline" className="text-[10px] font-bold bg-amber-100 text-amber-900 border-amber-300">
                              {job.targetPurity || "22K (91.6%)"}
                            </Badge>
                          </TableCell>
                          <TableCell className="font-medium text-foreground">{job.itemName}</TableCell>
                          <TableCell className="num text-right font-extrabold text-amber-800 dark:text-amber-300">
                            {grams(job.fineGoldIssued || 0)}
                          </TableCell>
                          <TableCell className="text-muted-foreground text-[11px] font-medium">{job.issueDate}</TableCell>
                          <TableCell className="num text-right font-bold text-emerald-600">
                            {job.netWeight ? grams(job.netWeight) : "—"}
                          </TableCell>
                          <TableCell>
                            <StatusPill status={job.status || "Issued / In Production"} />
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              {job.status === "Issued / In Production" ? (
                                <Button
                                  size="sm"
                                  className="h-7 text-[11px] px-2.5 font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg shadow-2xs gap-1"
                                  onClick={() => handleOpenReceiveModal(job)}
                                >
                                  <Boxes className="size-3" /> Receive & Save to Stock
                                </Button>
                              ) : (
                                <Badge className="bg-emerald-600 text-white font-bold text-[10px] px-2 py-0.5">
                                  Saved in Inventory
                                </Badge>
                              )}
                              {!isKarigarUser && (
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  className="size-7 text-destructive hover:bg-destructive/10"
                                  onClick={() => handleDeleteJobwork(job)}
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
              )}
            </div>
          </Panel>
        </TabsContent>

        {/* TAB 2: CREDENTIALS MASTER & GOLDSMITH DIRECTORY */}
        <TabsContent value="credentials" className="mt-4 space-y-4">
          {/* Search & Filter Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-muted/30 border border-border/70">
            <div className="relative flex-1 min-w-[240px]">
              <Search className="size-4 absolute left-3 top-2.5 text-muted-foreground pointer-events-none" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by Karigar name, login ID, specialization..."
                className="h-9 pl-9 text-xs bg-background border-border/80 shadow-2xs focus-visible:ring-amber-500"
              />
            </div>

            <div className="flex items-center gap-2">
              <Select value={specFilter} onValueChange={setSpecFilter}>
                <SelectTrigger className="h-9 text-xs w-44 bg-background">
                  <SelectValue placeholder="Specialization" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Specializations</SelectItem>
                  <SelectItem value="Casting & Moulding">Casting & Moulding</SelectItem>
                  <SelectItem value="Antique Kundan">Antique Kundan</SelectItem>
                  <SelectItem value="Diamond Setting">Diamond Setting</SelectItem>
                  <SelectItem value="Melting & Refining">Melting & Refining</SelectItem>
                  <SelectItem value="Nakshi & Temple Work">Nakshi & Temple Work</SelectItem>
                  <SelectItem value="Polish & Finishing">Polish & Finishing</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <Panel
            title="Karigar Login Credentials & Profile Master"
            subtitle="Secure directory of login IDs, passwords, contact phone numbers, and specializations"
            action={
              !isKarigarUser && (
                <Button
                  size="sm"
                  onClick={() => setIsCredentialOpen(true)}
                  className="h-8 text-xs gap-1 bg-amber-600 hover:bg-amber-700 text-white font-semibold shadow-xs"
                >
                  <Plus className="size-3.5" /> Create Credential
                </Button>
              )
            }
          >
            <div className="overflow-x-auto rounded-lg border border-border/70">
              <Table>
                <TableHeader className="bg-muted/40">
                  <TableRow>
                    <TableHead>Code</TableHead>
                    <TableHead>Goldsmith Name</TableHead>
                    <TableHead>Username (Login ID)</TableHead>
                    <TableHead>Password</TableHead>
                    <TableHead>Phone Number</TableHead>
                    <TableHead>Specialization</TableHead>
                    <TableHead className="text-right">Total Gold Issued</TableHead>
                    <TableHead className="text-right">Total Gold Returned</TableHead>
                    <TableHead>Status</TableHead>
                    {!isKarigarUser && <TableHead className="text-right w-14">Action</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredKarigars.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={10} className="py-12 text-center text-muted-foreground text-sm">
                        No Karigars registered yet. Click "Create Credential" to add one!
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredKarigars.map((k) => (
                      <TableRow key={k._id || k.code} className="hover:bg-muted/30 transition-colors text-xs">
                        <TableCell className="num font-bold text-amber-700 dark:text-amber-400">{k.code}</TableCell>
                        <TableCell className="font-semibold text-foreground flex items-center gap-2">
                          <div className="size-7 rounded-full bg-amber-600 text-white font-bold text-xs flex items-center justify-center shrink-0">
                            {k.name.charAt(0)}
                          </div>
                          {k.name}
                        </TableCell>
                        <TableCell className="font-mono text-xs font-bold text-primary">{k.username}</TableCell>
                        <TableCell className="font-mono text-xs">
                          <div className="flex items-center gap-1.5">
                            <span>{visiblePasswords[k._id || k.code] ? k.password : "••••••••"}</span>
                            <Button
                              size="icon"
                              variant="ghost"
                              className="size-5 text-muted-foreground hover:text-foreground"
                              onClick={() => togglePassword(k._id || k.code)}
                            >
                              {visiblePasswords[k._id || k.code] ? <EyeOff className="size-3" /> : <Eye className="size-3" />}
                            </Button>
                          </div>
                        </TableCell>
                        <TableCell className="num font-semibold">{k.phone}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className="text-[11px] font-semibold bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950 dark:text-amber-300">
                            {k.specialization || "Artisan"}
                          </Badge>
                        </TableCell>
                        <TableCell className="num text-right font-bold text-amber-700">{grams(k.goldIssued || 0)}</TableCell>
                        <TableCell className="num text-right font-bold text-emerald-600">{grams(k.goldReturned || 0)}</TableCell>
                        <TableCell>
                          <StatusPill status={k.status || "Active"} />
                        </TableCell>
                        {!isKarigarUser && (
                          <TableCell className="text-right">
                            <Button
                              size="icon"
                              variant="ghost"
                              className="size-7 text-destructive hover:bg-destructive/10"
                              onClick={() => handleDeleteKarigar(k)}
                            >
                              <Trash2 className="size-3.5" />
                            </Button>
                          </TableCell>
                        )}
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </Panel>
        </TabsContent>
      </Tabs>

      {/* MODAL 1: Create Karigar Credential Modal */}
      <Dialog open={isCredentialOpen} onOpenChange={setIsCredentialOpen}>
        <DialogContent className="sm:max-w-md border-amber-200/60 shadow-2xl">
          <form onSubmit={handleCreateKarigar}>
            <DialogHeader className="border-b border-border pb-3">
              <DialogTitle className="flex items-center gap-2 text-base font-bold">
                <div className="flex size-8 items-center justify-center rounded-lg bg-amber-600 text-white shadow-xs">
                  <Key className="size-4" />
                </div>
                Create Karigar Login Credentials
              </DialogTitle>
              <DialogDescription className="text-xs">
                Generate login access ID & password for goldsmith artisans to log into their Karigar App.
              </DialogDescription>
            </DialogHeader>

            <div className="grid gap-3.5 py-3 text-xs">
              <div className="grid gap-1.5">
                <Label htmlFor="krg-name" className="font-semibold">
                  Goldsmith / Karigar Name <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="krg-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Bhavesh Soni"
                  className="bg-background"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="grid gap-1.5">
                  <Label htmlFor="krg-user" className="font-semibold">
                    Username (Login ID) <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="krg-user"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="e.g. bhavesh.soni"
                    className="bg-background font-mono"
                    required
                  />
                </div>

                <div className="grid gap-1.5">
                  <Label htmlFor="krg-pass" className="font-semibold">
                    Password <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="krg-pass"
                    type="text"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="e.g. Pass@123"
                    className="bg-background font-mono"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="grid gap-1.5">
                  <Label htmlFor="krg-phone" className="font-semibold">
                    Phone Number <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="krg-phone"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="e.g. 9826012345"
                    className="bg-background font-mono"
                    required
                  />
                </div>

                <div className="grid gap-1.5">
                  <Label htmlFor="krg-spec" className="font-semibold">Specialization</Label>
                  <Select value={specialization} onValueChange={setSpecialization}>
                    <SelectTrigger id="krg-spec" className="bg-background">
                      <SelectValue placeholder="Select Specialization" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Casting & Moulding">Casting & Moulding</SelectItem>
                      <SelectItem value="Antique Kundan">Antique Kundan</SelectItem>
                      <SelectItem value="Diamond Setting">Diamond Setting</SelectItem>
                      <SelectItem value="Melting & Refining">Melting & Refining</SelectItem>
                      <SelectItem value="Nakshi & Temple Work">Nakshi & Temple Work</SelectItem>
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
              <Button type="submit" className="gap-1.5 font-semibold bg-amber-600 hover:bg-amber-700 text-white shadow-xs">
                <Plus className="size-4" /> Create Credentials
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* MODAL 2: STEP 2 - Issue Fine Gold to Up to 3 Karigars for Manufacturing */}
      <Dialog open={isIssueGoldOpen} onOpenChange={setIsIssueGoldOpen}>
        <DialogContent className="sm:max-w-xl border-amber-300 shadow-2xl max-h-[90vh] overflow-y-auto">
          <form onSubmit={handleIssueGoldSubmit}>
            <DialogHeader className="border-b border-border pb-3">
              <DialogTitle className="flex items-center gap-2 text-base font-bold text-amber-950 dark:text-amber-200">
                <div className="flex size-8 items-center justify-center rounded-lg bg-amber-600 text-white shadow-xs">
                  <Sparkles className="size-4" />
                </div>
                Step 2: Issue Fine Gold to 3 Karigars
              </DialogTitle>
              <DialogDescription className="text-xs">
                Issue purchased fine gold to up to 3 Karigars (Casting → Setting → Polishing) for manufacturing finished ornaments.
              </DialogDescription>
            </DialogHeader>

            <div className="grid gap-3 py-3 text-xs">
              {/* Optional Purchase Order Linking */}
              <div className="grid gap-1 bg-amber-50 dark:bg-amber-950/40 p-2.5 rounded-xl border border-amber-300">
                <Label className="font-bold text-amber-900 dark:text-amber-200">Link Gold from Purchase Order (Optional)</Label>
                <Select value={issuePurchaseRefNo} onValueChange={(val) => {
                  setIssuePurchaseRefNo(val);
                  const po = purchaseOrders.find((p) => p.no === val);
                  if (po) {
                    const fineWt = po.fineGoldWeight || po.weight || 0;
                    const remaining = po.remainingWeight !== undefined ? po.remainingWeight : fineWt;
                    setIssueFineGold(String(remaining));
                    setIssueItemName(po.metal || "");
                  }
                }}>
                  <SelectTrigger className="h-8 text-xs bg-background">
                    <SelectValue placeholder="Choose Purchase Order..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">-- Vault Direct Gold --</SelectItem>
                    {purchaseOrders.map((p) => {
                      const remaining = p.remainingWeight !== undefined ? p.remainingWeight : (p.fineGoldWeight || p.weight || 0);
                      return (
                        <SelectItem key={p._id || p.no} value={p.no}>
                          {p.no} ({p.supplier}) — Avail Fine: {remaining}g
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
              </div>

              {/* 3-Stage Karigar Work Assignment Pipeline */}
              <div className="rounded-xl border border-amber-300/80 bg-amber-500/10 p-3 space-y-3">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
                  <Users className="size-4 text-amber-600" /> 3-Stage Work Assignment Form (Casting → Setting → Polishing)
                </p>

                {/* Stage 1 Karigar */}
                <div className="p-2.5 rounded-lg bg-background border border-amber-200/90 space-y-2">
                  <div className="flex justify-between items-center text-[11px]">
                    <span className="font-bold text-amber-900 dark:text-amber-300">Stage 1: Primary Casting & Moulding Karigar *</span>
                    <Badge className="bg-amber-600 text-white text-[10px]">Primary Stage</Badge>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <Select value={issueKarigarId} onValueChange={setIssueKarigarId}>
                      <SelectTrigger className="h-8 text-xs bg-background font-semibold">
                        <SelectValue placeholder="Select Stage 1 Karigar..." />
                      </SelectTrigger>
                      <SelectContent>
                        {karigarList.map((k) => (
                          <SelectItem key={k._id || k.code} value={k._id || k.code}>
                            {k.name} ({k.specialization || "Casting"})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Input
                      placeholder="Role (e.g. Casting & Raw Moulding)"
                      value={karigar1Role}
                      onChange={(e) => setKarigar1Role(e.target.value)}
                      className="h-8 text-xs bg-background font-medium"
                    />
                  </div>
                  <Input
                    placeholder="Stage 1 Instructions (e.g. Melt & mould 22K raw gold into bangle die)"
                    value={karigar1Instruction}
                    onChange={(e) => setKarigar1Instruction(e.target.value)}
                    className="h-8 text-xs bg-background"
                  />
                </div>

                {/* Stage 2 Karigar */}
                <div className="p-2.5 rounded-lg bg-background border border-border/80 space-y-2">
                  <div className="flex justify-between items-center text-[11px]">
                    <span className="font-bold text-foreground">Stage 2: Secondary Setting & Stone Work Karigar</span>
                    <Badge variant="outline" className="text-[10px]">Stage 2</Badge>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <Select value={issueKarigar2Id} onValueChange={setIssueKarigar2Id}>
                      <SelectTrigger className="h-8 text-xs bg-background font-semibold">
                        <SelectValue placeholder="Select Stage 2 Karigar (Optional)..." />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="">-- None (Single Karigar Job) --</SelectItem>
                        {karigarList.map((k) => (
                          <SelectItem key={k._id || k.code} value={k._id || k.code}>
                            {k.name} ({k.specialization || "Setting"})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Input
                      placeholder="Role (e.g. Setting & Stone Work)"
                      value={karigar2Role}
                      onChange={(e) => setKarigar2Role(e.target.value)}
                      className="h-8 text-xs bg-background font-medium"
                    />
                  </div>
                  <Input
                    placeholder="Stage 2 Instructions (e.g. Fix Kundan glass & CZ diamonds onto mounting)"
                    value={karigar2Instruction}
                    onChange={(e) => setKarigar2Instruction(e.target.value)}
                    className="h-8 text-xs bg-background"
                  />
                </div>

                {/* Stage 3 Karigar */}
                <div className="p-2.5 rounded-lg bg-background border border-border/80 space-y-2">
                  <div className="flex justify-between items-center text-[11px]">
                    <span className="font-bold text-foreground">Stage 3: Finishing & Polishing Karigar</span>
                    <Badge variant="outline" className="text-[10px]">Stage 3</Badge>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <Select value={issueKarigar3Id} onValueChange={setIssueKarigar3Id}>
                      <SelectTrigger className="h-8 text-xs bg-background font-semibold">
                        <SelectValue placeholder="Select Stage 3 Karigar (Optional)..." />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="">-- None (No 3rd Stage) --</SelectItem>
                        {karigarList.map((k) => (
                          <SelectItem key={k._id || k.code} value={k._id || k.code}>
                            {k.name} ({k.specialization || "Polishing"})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Input
                      placeholder="Role (e.g. Polishing & Hallmarking)"
                      value={karigar3Role}
                      onChange={(e) => setKarigar3Role(e.target.value)}
                      className="h-8 text-xs bg-background font-medium"
                    />
                  </div>
                  <Input
                    placeholder="Stage 3 Instructions (e.g. Gloss buffing, 916 BIS HUID stamping & inspection)"
                    value={karigar3Instruction}
                    onChange={(e) => setKarigar3Instruction(e.target.value)}
                    className="h-8 text-xs bg-background"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="grid gap-1.5">
                  <Label htmlFor="target-purity" className="font-bold text-amber-900 dark:text-amber-300">
                    Target Metal Purity Grade <span className="text-destructive">*</span>
                  </Label>
                  <Select value={issueTargetPurity} onValueChange={setIssueTargetPurity}>
                    <SelectTrigger id="target-purity" className="bg-background font-bold text-amber-800 border-amber-300">
                      <SelectValue placeholder="Select Purity" />
                    </SelectTrigger>
                    <SelectContent font-bold>
                      <SelectItem value="18K (75.0%)">18K (75.0% Touch)</SelectItem>
                      <SelectItem value="20K (83.3%)">20K (83.3% Touch)</SelectItem>
                      <SelectItem value="22K (91.6%)">22K (91.6% Touch)</SelectItem>
                      <SelectItem value="24K (99.5%)">24K (99.5% Touch)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="grid gap-1.5">
                  <Label htmlFor="issue-fine-wt" className="font-bold text-foreground">
                    Issued Fine Gold (gms) <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="issue-fine-wt"
                    type="number"
                    step="0.001"
                    value={issueFineGold}
                    onChange={(e) => setIssueFineGold(e.target.value)}
                    placeholder="e.g. 250.000"
                    className="bg-background font-bold font-mono text-amber-800"
                    required
                  />
                </div>
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="issue-item" className="font-bold text-foreground">
                  Ornaments / Design Description <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="issue-item"
                  value={issueItemName}
                  onChange={(e) => setIssueItemName(e.target.value)}
                  placeholder="e.g. Antique Temple Necklace & Bangles Set"
                  className="bg-background font-semibold"
                  required
                />
              </div>
            </div>

            <DialogFooter className="border-t border-border pt-3">
              <Button type="button" variant="outline" onClick={() => setIsIssueGoldOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" className="gap-1.5 font-bold bg-amber-600 hover:bg-amber-700 text-white shadow-xs">
                <Sparkles className="size-4" /> Issue Fine Gold & Generate Job Voucher
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* MODAL 3: STEP 3 - Receive Finished Item & Auto-Save to Inventory Vault */}
      <Dialog open={isReceiveItemOpen} onOpenChange={setIsReceiveItemOpen}>
        <DialogContent className="sm:max-w-lg border-emerald-300 shadow-2xl">
          {selectedJob && (
            <form onSubmit={handleReceiveAndSaveToInventory}>
              <DialogHeader className="border-b border-border pb-3">
                <DialogTitle className="flex items-center gap-2 text-base font-bold text-emerald-950 dark:text-emerald-200">
                  <div className="flex size-8 items-center justify-center rounded-lg bg-emerald-600 text-white shadow-xs">
                    <Boxes className="size-4" />
                  </div>
                  Step 3: Receive Manufactured Items & Auto-Save to Inventory Stock
                </DialogTitle>
                <DialogDescription className="text-xs">
                  Inward completed manufactured ornaments from <strong>{selectedJob.karigarName}</strong> ({selectedJob.targetPurity}) directly into Inventory Vault.
                </DialogDescription>
              </DialogHeader>

              <div className="grid gap-3.5 py-3 text-xs">
                <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-200/80 flex items-center justify-between text-xs font-bold text-amber-900 dark:text-amber-200">
                  <span>Job No: {selectedJob.jobNo}</span>
                  <span>Target: {selectedJob.targetPurity}</span>
                  <span>Issued Fine: {grams(selectedJob.fineGoldIssued)}</span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="grid gap-1.5">
                    <Label htmlFor="ret-pcs" className="font-bold text-foreground">Total Pieces (Pcs)</Label>
                    <Input
                      id="ret-pcs"
                      type="number"
                      value={retPieces}
                      onChange={(e) => setRetPieces(e.target.value)}
                      className="bg-background font-bold font-mono"
                      required
                    />
                  </div>

                  <div className="grid gap-1.5">
                    <Label htmlFor="ret-gross" className="font-bold text-foreground">
                      Gross Weight (gms) <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      id="ret-gross"
                      type="number"
                      step="0.001"
                      value={retGrossWt}
                      onChange={(e) => setRetGrossWt(e.target.value)}
                      placeholder="e.g. 265.500"
                      className="bg-background font-bold font-mono"
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div className="grid gap-1.5">
                    <Label htmlFor="ret-less" className="font-bold text-foreground">Less Wt (Stones)</Label>
                    <Input
                      id="ret-less"
                      type="number"
                      step="0.001"
                      value={retLessWt}
                      onChange={(e) => setRetLessWt(e.target.value)}
                      className="bg-background font-mono"
                    />
                  </div>

                  <div className="grid gap-1.5">
                    <Label htmlFor="ret-touch" className="font-bold text-amber-900 dark:text-amber-300">Touch Purity %</Label>
                    <Input
                      id="ret-touch"
                      type="number"
                      step="0.1"
                      value={retTouch}
                      onChange={(e) => setRetTouch(e.target.value)}
                      className="bg-background font-bold font-mono text-amber-800"
                      required
                    />
                  </div>

                  <div className="grid gap-1.5">
                    <Label htmlFor="ret-labour" className="font-bold text-foreground">Labour %</Label>
                    <Input
                      id="ret-labour"
                      type="number"
                      step="0.1"
                      value={retLabour}
                      onChange={(e) => setRetLabour(e.target.value)}
                      className="bg-background font-mono"
                    />
                  </div>
                </div>

                {/* Calculation Summary */}
                {(() => {
                  const grs = parseFloat(retGrossWt) || 0;
                  const lss = parseFloat(retLessWt) || 0;
                  const nt = Math.max(0, grs - lss);
                  const tch = parseFloat(retTouch) || 91.6;
                  const fineRet = (nt * tch) / 100;
                  const wst = Math.max(0, (selectedJob.fineGoldIssued || 0) - fineRet);

                  return (
                    <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-300/80 space-y-1.5 text-xs font-semibold text-emerald-950 dark:text-emerald-200">
                      <div className="flex items-center justify-between">
                        <span>Net Weight:</span>
                        <span className="font-extrabold font-mono text-sm">{grams(nt)}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span>Fine Gold Returned:</span>
                        <span className="font-extrabold font-mono text-emerald-700 dark:text-emerald-300">{grams(fineRet)} Fine</span>
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                        <span>Melting Loss / Wastage:</span>
                        <span className="font-mono text-rose-600 font-bold">{grams(wst)}</span>
                      </div>
                    </div>
                  );
                })()}

                <div className="grid gap-1.5">
                  <Label htmlFor="ret-vault" className="font-bold text-foreground">Destination Vault / Warehouse Location</Label>
                  <Select value={retWarehouse} onValueChange={setRetWarehouse}>
                    <SelectTrigger id="ret-vault" className="bg-background font-semibold">
                      <SelectValue placeholder="Select Destination Safe" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="HQ Vault (Rajkot)">HQ Vault (Rajkot)</SelectItem>
                      <SelectItem value="Main Showroom Safe (Surat)">Main Showroom Safe (Surat)</SelectItem>
                      <SelectItem value="Mumbai Transit Safe">Mumbai Transit Safe</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <DialogFooter className="border-t border-border pt-3">
                <Button type="button" variant="outline" onClick={() => setIsReceiveItemOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" className="gap-1.5 font-extrabold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs">
                  <Boxes className="size-4" /> Save Finished Lot into Inventory Vault
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
