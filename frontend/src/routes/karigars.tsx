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
  updateKarigarApi,
  deleteKarigarApi,
  getKarigarLedgerApi,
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

  // Main Suppliers List for Sub-Supplier Association
  const [mainSuppliersList, setMainSuppliersList] = useState<any[]>([]);

  // Modals Control
  const [isCredentialOpen, setIsCredentialOpen] = useState(false);
  const [isIssueGoldOpen, setIsIssueGoldOpen] = useState(false);
  const [isReceiveItemOpen, setIsReceiveItemOpen] = useState(false);
  const [selectedJob, setSelectedJob] = useState<any | null>(null);

  // Advanced MMI Modals Control
  const [isStageChallanOpen, setIsStageChallanOpen] = useState(false);
  const [isLabourSettlementOpen, setIsLabourSettlementOpen] = useState(false);
  const [isLedgerModalOpen, setIsLedgerModalOpen] = useState(false);

  // Selected Karigar for Fine Metal & Cash Ledger Statement
  const [selectedKarigarLedger, setSelectedKarigarLedger] = useState<any>(null);
  const [karigarLedgerEntries, setKarigarLedgerEntries] = useState<any[]>([]);
  const [wipSummaryList, setWipSummaryList] = useState<any[]>([]);

  // Form State for Karigar Creation / Sub-Supplier Creation
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [specialization, setSpecialization] = useState("Casting & Moulding");
  const [status, setStatus] = useState("Active");

  // Sub-Supplier & Rate Contract Fields
  const [isSubSupplier, setIsSubSupplier] = useState(false);
  const [parentSupplierId, setParentSupplierId] = useState("");
  const [openingFineGold, setOpeningFineGold] = useState("0.000");
  const [openingCash, setOpeningCash] = useState("0.00");
  const [castingRatePerGm, setCastingRatePerGm] = useState("2.0");
  const [settingRatePerPc, setSettingRatePerPc] = useState("15.0");
  const [polishingRatePerGm, setPolishingRatePerGm] = useState("1.0");

  // Stage Handover Challan Form State
  const [challanJob, setChallanJob] = useState<any>(null);
  const [challanFromKarigarId, setChallanFromKarigarId] = useState("");
  const [challanToKarigarId, setChallanToKarigarId] = useState("");
  const [challanStageRole, setChallanStageRole] = useState("Casting to Setting");
  const [challanGrossWt, setChallanGrossWt] = useState("");
  const [challanTouch, setChallanTouch] = useState("91.6");
  const [challanRemarks, setChallanRemarks] = useState("");

  // Labour Settlement Form State
  const [settleKarigarId, setSettleKarigarId] = useState("");
  const [settleAmount, setSettleAmount] = useState("");
  const [settleMode, setSettleMode] = useState<"CASH" | "BANK" | "FINE_GOLD">("CASH");
  const [settleFineGms, setSettleFineGms] = useState("");
  const [settleNarration, setSettleNarration] = useState("Labour settlement");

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

  // MMI Multi-Karigar Stage Fields (Step 2 Issue)
  const [stage1MetalAdded, setStage1MetalAdded] = useState("9.160"); // Alloy metal added in Stage 1 (gms)
  const [stage1Labour, setStage1Labour] = useState("2.0"); // Stage 1 Labour (%)
  const [stage2MetalAdded, setStage2MetalAdded] = useState("15.000"); // Metal/stones added in Stage 2 (gms)
  const [stage2Labour, setStage2Labour] = useState("1.5"); // Stage 2 Labour (%)
  const [stage3GramsSubtracted, setStage3GramsSubtracted] = useState("5.000"); // Subtracted scrap/filing in Stage 3 (gms)
  const [stage3MetalAdded, setStage3MetalAdded] = useState("1.500"); // Polish metal added in Stage 3 (gms)
  const [stage3Labour, setStage3Labour] = useState("1.0"); // Stage 3 Labour (%)

  // Form State for Step 3: Receive Manufactured Item & Save to Inventory + MMI Scrap Reconciliation
  const [retPieces, setRetPieces] = useState("1");
  const [retGrossWt, setRetGrossWt] = useState("");
  const [retLessWt, setRetLessWt] = useState("0");
  const [retTouch, setRetTouch] = useState("91.6");
  const [retLabour, setRetLabour] = useState("2.5");
  const [retWarehouse, setRetWarehouse] = useState("HQ Vault (Rajkot)");
  const [retScrapWt, setRetScrapWt] = useState("0"); // Returned scrap/filing dust weight (gms)
  const [retScrapTouch, setRetScrapTouch] = useState("91.6"); // Touch purity of scrap (%)

  // Interactive MMI Live Calculator Simulator State
  const [simPureGold, setSimPureGold] = useState("100.000");
  const [simTargetPurity, setSimTargetPurity] = useState("22K (91.6%)");
  const [simStage1Metal, setSimStage1Metal] = useState("9.160");
  const [simStage1Labour, setSimStage1Labour] = useState("2.0");
  const [simStage2Metal, setSimStage2Metal] = useState("15.000");
  const [simStage2Labour, setSimStage2Labour] = useState("1.5");
  const [simStage3Sub, setSimStage3Sub] = useState("5.000");
  const [simStage3Metal, setSimStage3Metal] = useState("1.500");
  const [simStage3Labour, setSimStage3Labour] = useState("1.0");
  const [simScrapRet, setSimScrapRet] = useState("5.000");
  const [simScrapTouch, setSimScrapTouch] = useState("91.6");

  // Search & Filter State
  const [searchQuery, setSearchQuery] = useState("");
  const [specFilter, setSpecFilter] = useState("ALL");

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

    if (kData) setKarigarList(kData);
    if (jData) setJobworkList(jData);
    if (lData) setInventoryLots(lData);
    if (poData) setPurchaseOrders(poData);
    if (custData) setMainSuppliersList(custData.filter((c) => c.group === "SUPPLIER" || c.type === "Bullion Dealer"));
    if (wipData) setWipSummaryList(wipData);
    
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
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Enter" || e.key === "Insert") {
        const activeModal = document.querySelector('[role="dialog"]');
        if (!activeModal) {
          if (e.target && (e.target as HTMLElement).tagName === "TEXTAREA") return;
          e.preventDefault();
          setIsIssueGoldOpen(true);
        }
      }
    };
    window.addEventListener("open-app-form", handleCustomOpen);
    window.addEventListener("keydown", handleKeyDown);

    if (location.search.includes("new_job=1")) {
      setIsIssueGoldOpen(true);
    } else if (location.search.includes("new=1")) {
      setIsCredentialOpen(true);
    }
    return () => {
      window.removeEventListener("open-app-form", handleCustomOpen);
      window.removeEventListener("keydown", handleKeyDown);
    };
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

      // Sub-Supplier & Balances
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
    toast.success(`${isSubSupplier ? "Sub-Supplier" : "Karigar"} login credentials created for ${name} (${username})!`);

    // Reset Form
    setName("");
    setUsername("");
    setPassword("");
    setPhone("");
    setIsSubSupplier(false);
    setParentSupplierId("");
    setOpeningFineGold("0.000");
    setOpeningCash("0.00");
    setIsCredentialOpen(false);
  };

  const handleDeleteKarigar = async (karigar: any) => {
    if (!confirm(`Delete Karigar "${karigar.name}" (${karigar.username})?`)) return;
    const id = karigar._id || karigar.code;
    await deleteKarigarApi(id);
    setKarigarList((prev) => prev.filter((k) => (k._id || k.code) !== id));
    toast.success(`Karigar "${karigar.name}" deleted`);
  };

  // Handler: Open Fine Gold & Cash Ledger Statement Modal for Karigar / Sub-Supplier
  const handleOpenLedger = async (karigar: any) => {
    setSelectedKarigarLedger(karigar);
    const id = karigar._id || karigar.code;
    const res = await getKarigarLedgerApi(id);
    if (res && res.entries) {
      setKarigarLedgerEntries(res.entries);
    } else {
      setKarigarLedgerEntries([]);
    }
    setIsLedgerModalOpen(true);
  };

  // Handler: Submit Inter-Karigar Stage Handover Challan
  const handleStageChallanSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!challanJob || !challanToKarigarId || !challanGrossWt) {
      toast.error("Please select Receiver Karigar / Sub-Supplier and Gross Weight");
      return;
    }

    const fromK = karigarList.find((k) => (k._id || k.code) === (challanFromKarigarId || challanJob.karigarId));
    const toK = karigarList.find((k) => (k._id || k.code) === challanToKarigarId);

    const grossVal = parseFloat(challanGrossWt) || 0;
    const touchVal = parseFloat(challanTouch) || 91.6;
    const fineEquiv = (grossVal * touchVal) / 100;

    const challanData = {
      fromKarigarId: fromK ? (fromK._id || fromK.code) : challanJob.karigarId,
      fromKarigarName: fromK ? fromK.name : challanJob.karigarName,
      toKarigarId: toK ? (toK._id || toK.code) : challanToKarigarId,
      toKarigarName: toK ? toK.name : "Sub-Supplier",
      stageRole: challanStageRole,
      grossWeightSent: grossVal,
      netWeightSent: grossVal,
      touchPurity: touchVal,
      fineGoldEquivalent: fineEquiv,
      remarks: challanRemarks,
    };

    const res = await addStageChallanApi(challanJob._id || challanJob.jobNo, challanData);
    if (res && res.job) {
      setJobworkList((prev) => prev.map((j) => (j._id === challanJob._id || j.jobNo === challanJob.jobNo ? res.job : j)));
      toast.success(`Handover Challan generated! Transferred ${grossVal}g (${fineEquiv.toFixed(3)}g Fine) to ${toK?.name || "Sub-Supplier"}`);
      setIsStageChallanOpen(false);
      setChallanGrossWt("");
      setChallanRemarks("");
    }
  };

  // Handler: Submit Karigar Labour & Metal Settlement
  const handleLabourSettlementSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settleKarigarId) {
      toast.error("Please select a Karigar / Sub-Supplier");
      return;
    }

    const settlementData = {
      karigarId: settleKarigarId,
      amount: parseFloat(settleAmount) || 0,
      mode: settleMode,
      fineGoldGms: parseFloat(settleFineGms) || 0,
      narration: settleNarration,
    };

    const res = await settleKarigarLabourApi(settlementData);
    if (res && res.karigar) {
      setKarigarList((prev) => prev.map((k) => (k._id === res.karigar._id ? res.karigar : k)));
      toast.success(`Labour settlement recorded for ${res.karigar.name}!`);
      setIsLabourSettlementOpen(false);
      setSettleAmount("");
      setSettleFineGms("");
    }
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
    const s1Metal = parseFloat(stage1MetalAdded) || 0;
    const s1Lbr = parseFloat(stage1Labour) || 0;
    const s2Metal = parseFloat(stage2MetalAdded) || 0;
    const s2Lbr = parseFloat(stage2Labour) || 0;
    const s3Sub = parseFloat(stage3GramsSubtracted) || 0;
    const s3Metal = parseFloat(stage3MetalAdded) || 0;
    const s3Lbr = parseFloat(stage3Labour) || 0;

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
      pureGoldIssued: fineGoldVal,
      stage1MetalAdded: s1Metal,
      stage1Labour: s1Lbr,
      stage2MetalAdded: s2Metal,
      stage2Labour: s2Lbr,
      stage3GramsSubtracted: s3Sub,
      stage3MetalAdded: s3Metal,
      stage3Labour: s3Lbr,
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
    setRetScrapWt("0");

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
    const scrapWt = parseFloat(retScrapWt) || 0;
    const scrapTouch = parseFloat(retScrapTouch) || 91.6;

    if (gross <= 0) {
      toast.error("Please enter valid Gross Weight");
      return;
    }

    const fineReturned = (net * touch) / 100;
    const scrapFine = (scrapWt * scrapTouch) / 100;
    const initialPure = selectedJob.pureGoldIssued || selectedJob.fineGoldIssued || 0;
    const originalGoldLeft = Math.max(0, initialPure - fineReturned - scrapFine);
    const wastageLoss = Math.max(0, initialPure - fineReturned);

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

    // 2. UPDATE JOBWORK STATUS TO COMPLETED & INWARDED WITH MMI RECONCILIATION
    const updatedJobData = {
      ...selectedJob,
      pieces: pcs,
      grossWeight: gross,
      lessWeight: less,
      netWeight: net,
      touchPurity: touch,
      labourPercentage: lbr,
      fineGoldReturned: fineReturned,
      returnedScrapWeight: scrapWt,
      returnedScrapPurity: scrapTouch,
      originalGoldLeftWithKarigar: originalGoldLeft,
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
    <div className="mx-auto max-w-[1600px] space-y-5">
      <PageHeader
        title={isKarigarUser ? `Artisan Portal — ${loggedKarigarName}` : "Karigar Jobwork & Goldsmith Register"}
        actions={
          !isKarigarUser && (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                onClick={() => setIsIssueGoldOpen(true)}
                size="sm"
                className="gap-1.5 font-semibold bg-amber-600 hover:bg-amber-700 text-white shadow-xs"
              >
                <Sparkles className="size-4" /> Issue Gold to Karigar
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
          label="Fine Gold Issued"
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
          label="Active Goldsmiths"
          value={String(karigarList.filter((k) => k.status === "Active").length)}
          sub="Registered Artisans"
          tone="gold"
          icon={UserCheck}
        />
      </div>

      {/* TABS: JOBWORK PRODUCTION TRACKER, MMI CALCULATOR & CREDENTIALS MASTER */}
      <Tabs defaultValue="jobwork" className="w-full">
        <TabsList className="bg-muted/60 p-1.5 border border-border/70 rounded-2xl flex flex-wrap h-auto gap-1">
          <TabsTrigger value="jobwork" className="text-xs font-bold gap-1.5 rounded-xl px-4 py-2 data-[state=active]:bg-amber-600 data-[state=active]:text-white">
            <Hammer className="size-4" /> Karigar Production & Jobwork Tracker ({jobworkList.length})
          </TabsTrigger>
          <TabsTrigger value="mmi-calculator" className="text-xs font-bold gap-1.5 rounded-xl px-4 py-2 text-muted-foreground data-[state=active]:bg-amber-600 data-[state=active]:text-white">
            <Scale className="size-4" /> MMI Karigar System Live Calculator & Ledger
          </TabsTrigger>
          <TabsTrigger value="credentials" className="text-xs font-bold gap-1.5 rounded-xl px-4 py-2 text-muted-foreground data-[state=active]:bg-amber-600 data-[state=active]:text-white">
            <UserCheck className="size-4" /> Goldsmith Master & Credentials ({karigarList.length})
          </TabsTrigger>
        </TabsList>

        {/* TAB 1: JOBWORK PRODUCTION TRACKER (MMI SOFTWARE FORMAT) */}
        <TabsContent value="jobwork" className="mt-4 space-y-4">
          <Panel
            title="Karigar Jobwork Register"
            subtitle="Track 100% Pure Gold Issued, 3-Stage Metal Additions/Subtractions, and MMI Pure Gold Balance"
            action={
              !isKarigarUser && (
                <div className="flex items-center gap-2">
                  <Button
                    onClick={() => setIsIssueGoldOpen(true)}
                    size="sm"
                    className="h-8 text-xs gap-1 bg-amber-600 hover:bg-amber-700 text-white font-semibold shadow-xs"
                  >
                    <Plus className="size-3.5" /> Issue Gold
                  </Button>
                </div>
              )
            }
          >
            {/* Filter Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-muted/30 border border-border/70 mb-4">
              <div className="relative flex-1 min-w-[240px]">
                <Search className="size-4 absolute left-3 top-2.5 text-muted-foreground pointer-events-none" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by Job No, Karigar Name, Item Name..."
                  className="h-9 pl-9 text-xs bg-background border-border/80 shadow-2xs focus-visible:ring-amber-500"
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Select value={specFilter} onValueChange={setSpecFilter}>
                  <SelectTrigger className="h-9 text-xs w-44 bg-background">
                    <SelectValue placeholder="Filter by Status / Stage" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">All Production Jobs</SelectItem>
                    <SelectItem value="Issued / In Production">Issued / In Production</SelectItem>
                    <SelectItem value="Completed & Inwarded">Completed & Inwarded</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="rounded-xl border border-border/70">
              {loading ? (
                <div className="flex items-center justify-center py-12 text-muted-foreground text-sm gap-2">
                  <Loader2 className="size-4 animate-spin" /> Loading MMI jobwork register...
                </div>
              ) : (
                <Table className="text-xs">
                  <TableHeader className="bg-amber-500/10 text-[11px] uppercase font-black border-b border-amber-500/20">
                    <TableRow className="hover:bg-transparent">
                      <TableHead className="w-20 font-extrabold text-amber-950 dark:text-amber-300 px-2 py-2">Voucher</TableHead>
                      <TableHead className="w-20 font-extrabold px-1.5 py-2">Date</TableHead>
                      <TableHead className="font-extrabold px-2 py-2">Karigar Team</TableHead>
                      <TableHead className="font-extrabold px-2 py-2">Ornament / Item</TableHead>
                      <TableHead className="font-extrabold px-1.5 py-2">Purity</TableHead>
                      <TableHead className="text-right font-extrabold text-amber-800 dark:text-amber-300 bg-amber-500/10 px-2 py-2">Issued Fine</TableHead>
                      <TableHead className="text-right font-extrabold text-muted-foreground px-1.5 py-2">Stg 1 (+g)</TableHead>
                      <TableHead className="text-right font-extrabold text-muted-foreground px-1.5 py-2">Stg 2 (+g)</TableHead>
                      <TableHead className="text-right font-extrabold text-rose-700 px-1.5 py-2">Stg 3 (-g)</TableHead>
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
                        <TableCell colSpan={14} className="py-12 text-center text-muted-foreground text-sm">
                          No MMI jobwork orders recorded. Click "+ New Jobwork Issue" to start!
                        </TableCell>
                      </TableRow>
                    ) : (
                      jobworkList
                        .filter((j) => {
                          if (specFilter === "ALL") return true;
                          return j.status === specFilter;
                        })
                        .filter((j) => {
                          if (!searchQuery.trim()) return true;
                          const q = searchQuery.toLowerCase();
                          return (
                            j.jobNo?.toLowerCase().includes(q) ||
                            j.karigarName?.toLowerCase().includes(q) ||
                            j.itemName?.toLowerCase().includes(q)
                          );
                        })
                        .map((job) => {
                          const issuedPure = job.pureGoldIssued || job.fineGoldIssued || 0;
                          const retNet = job.netWeight || 0;
                          const retFine = job.fineGoldReturned || 0;
                          const scrpWt = job.returnedScrapWeight || 0;
                          const scrpFine = (scrpWt * (job.returnedScrapPurity || 91.6)) / 100;
                          const goldLeft = job.originalGoldLeftWithKarigar !== undefined ? job.originalGoldLeftWithKarigar : Math.max(0, issuedPure - retFine - scrpFine);

                          return (
                            <TableRow key={job._id || job.jobNo} className="hover:bg-muted/30 transition-colors">
                              <TableCell className="num font-black text-amber-700 dark:text-amber-400 whitespace-nowrap">
                                {job.jobNo}
                              </TableCell>
                              <TableCell className="text-muted-foreground text-[11px] whitespace-nowrap">
                                {job.issueDate}
                              </TableCell>
                              <TableCell className="font-bold text-foreground">
                                <div className="space-y-1">
                                  <div className="flex items-center gap-1.5 font-bold text-amber-900 dark:text-amber-300">
                                    <span className="size-4.5 rounded-full bg-amber-600 text-white font-bold text-[9px] flex items-center justify-center shrink-0">1</span>
                                    <span>{job.karigarName}</span>
                                    <span className="text-[10px] text-muted-foreground font-normal">({job.karigar1Role || "Casting"})</span>
                                  </div>
                                  {job.karigar2Name && (
                                    <div className="flex items-center gap-1.5 text-[11px] text-blue-700 dark:text-blue-300 font-semibold">
                                      <span className="size-4 rounded-full bg-blue-600 text-white font-bold text-[8px] flex items-center justify-center shrink-0">2</span>
                                      <span>{job.karigar2Name}</span>
                                      <span className="text-[10px] text-muted-foreground font-normal">({job.karigar2Role || "Setting"})</span>
                                    </div>
                                  )}
                                  {job.karigar3Name && (
                                    <div className="flex items-center gap-1.5 text-[11px] text-purple-700 dark:text-purple-300 font-semibold">
                                      <span className="size-4 rounded-full bg-purple-600 text-white font-bold text-[8px] flex items-center justify-center shrink-0">3</span>
                                      <span>{job.karigar3Name}</span>
                                      <span className="text-[10px] text-muted-foreground font-normal">({job.karigar3Role || "Polishing"})</span>
                                    </div>
                                  )}
                                </div>
                              </TableCell>
                              <TableCell className="font-medium text-foreground">{job.itemName}</TableCell>
                              <TableCell>
                                <Badge variant="outline" className="text-[10px] font-bold bg-amber-100 text-amber-900 border-amber-300">
                                  {job.targetPurity || "22K (91.6%)"}
                                </Badge>
                              </TableCell>
                              <TableCell className="num text-right font-extrabold text-amber-800 dark:text-amber-300 bg-amber-500/5">
                                {grams(issuedPure)}
                              </TableCell>
                              <TableCell className="num text-right text-muted-foreground font-semibold">
                                {job.stage1MetalAdded ? grams(job.stage1MetalAdded) : "—"}
                              </TableCell>
                              <TableCell className="num text-right text-muted-foreground font-semibold">
                                {job.stage2MetalAdded ? grams(job.stage2MetalAdded) : "—"}
                              </TableCell>
                              <TableCell className="num text-right text-rose-600 font-bold">
                                {job.stage3GramsSubtracted ? `-${grams(job.stage3GramsSubtracted)}` : "—"}
                              </TableCell>
                              <TableCell className="num text-right font-extrabold text-emerald-700 dark:text-emerald-300 bg-emerald-500/5">
                                {retNet ? grams(retNet) : "—"}
                              </TableCell>
                              <TableCell className="num text-right font-bold text-emerald-600">
                                {retFine ? grams(retFine) : "—"}
                              </TableCell>
                              <TableCell className="num text-right font-bold bg-blue-500/5">
                                {job.status === "Completed & Inwarded" ? (
                                  <Badge variant="outline" className="bg-blue-100 text-blue-900 border-blue-400 font-mono font-black text-[11px] shadow-2xs">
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
                                <div className="flex items-center justify-end gap-1">
                                  {job.status === "Issued / In Production" ? (
                                    <>
                                      <Button
                                        size="sm"
                                        className="h-7 text-[11px] px-2 font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg shadow-2xs gap-1"
                                        onClick={() => handleOpenReceiveModal(job)}
                                      >
                                        <Boxes className="size-3" /> Receive
                                      </Button>
                                      <Button
                                        size="sm"
                                        variant="outline"
                                        className="h-7 text-[11px] px-2 font-bold border-blue-300 text-blue-800 hover:bg-blue-50 dark:text-blue-300 dark:hover:bg-blue-950 rounded-lg shadow-2xs gap-1"
                                        onClick={() => {
                                          setChallanJob(job);
                                          setIsStageChallanOpen(true);
                                        }}
                                      >
                                        <ArrowRight className="size-3" /> Pass Slips
                                      </Button>
                                    </>
                                  ) : (
                                    <Badge className="bg-emerald-600 text-white font-bold text-[10px] px-1.5 py-0.5">
                                      Inwarded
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
                          );
                        })
                    )}
                  </TableBody>

                  {/* MMI REGISTER FOOTER SUMMARY TOTALS */}
                  {jobworkList.length > 0 && (() => {
                    const totIssued = jobworkList.reduce((sum, j) => sum + (j.pureGoldIssued || j.fineGoldIssued || 0), 0);
                    const totStg1 = jobworkList.reduce((sum, j) => sum + (j.stage1MetalAdded || 0), 0);
                    const totStg2 = jobworkList.reduce((sum, j) => sum + (j.stage2MetalAdded || 0), 0);
                    const totStg3Sub = jobworkList.reduce((sum, j) => sum + (j.stage3GramsSubtracted || 0), 0);
                    const totRetNet = jobworkList.reduce((sum, j) => sum + (j.netWeight || 0), 0);
                    const totRetFine = jobworkList.reduce((sum, j) => sum + (j.fineGoldReturned || 0), 0);
                    const totGoldLeft = jobworkList.reduce((sum, j) => {
                      if (j.status === "Completed & Inwarded") {
                        const scrpWt = j.returnedScrapWeight || 0;
                        const scrpFine = (scrpWt * (j.returnedScrapPurity || 91.6)) / 100;
                        const issued = j.pureGoldIssued || j.fineGoldIssued || 0;
                        return sum + (j.originalGoldLeftWithKarigar !== undefined ? j.originalGoldLeftWithKarigar : Math.max(0, issued - (j.fineGoldReturned || 0) - scrpFine));
                      }
                      return sum;
                    }, 0);

                    return (
                      <tfoot className="bg-amber-500/10 font-black border-t-2 border-amber-500/40 text-xs">
                        <TableRow className="hover:bg-transparent">
                          <TableCell colSpan={5} className="font-extrabold uppercase text-amber-950 dark:text-amber-200">
                            MMI Jobwork Register Summary Totals ({jobworkList.length} Jobs)
                          </TableCell>
                          <TableCell className="num text-right font-black text-amber-900 dark:text-amber-300 text-sm">
                            {grams(totIssued)}
                          </TableCell>
                          <TableCell className="num text-right font-bold text-muted-foreground">
                            {grams(totStg1)}
                          </TableCell>
                          <TableCell className="num text-right font-bold text-muted-foreground">
                            {grams(totStg2)}
                          </TableCell>
                          <TableCell className="num text-right font-bold text-rose-700">
                            -{grams(totStg3Sub)}
                          </TableCell>
                          <TableCell className="num text-right font-black text-emerald-800 dark:text-emerald-300 text-sm">
                            {grams(totRetNet)}
                          </TableCell>
                          <TableCell className="num text-right font-black text-emerald-700 dark:text-emerald-300">
                            {grams(totRetFine)}
                          </TableCell>
                          <TableCell className="num text-right font-black text-blue-900 dark:text-blue-200 text-sm bg-blue-500/15">
                            {grams(totGoldLeft)}
                          </TableCell>
                          <TableCell colSpan={2}></TableCell>
                        </TableRow>
                      </tfoot>
                    );
                  })()}
                </Table>
              )}
            </div>
          </Panel>
        </TabsContent>

        {/* TAB: MMI KARIGAR SYSTEM LIVE CALCULATOR & GOLD LEDGER */}
        <TabsContent value="mmi-calculator" className="mt-4 space-y-4">
          <Panel
            title="MMI Gold Reconciliation Calculator"
            subtitle="Calculate 3-Stage metal transformations and original pure gold balance left with Karigars"
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left Column: Interactive Simulation Inputs (5 cols) */}
              <div className="lg:col-span-5 space-y-4 p-4 rounded-2xl bg-muted/20 border border-amber-500/20">
                <h4 className="font-extrabold text-sm text-amber-900 dark:text-amber-300 flex items-center gap-2">
                  <Sparkles className="size-4 text-amber-600" /> Multi-Karigar Workflow Parameters
                </h4>

                {/* Initial 100% Pure Gold Issued */}
                <div className="p-3 rounded-xl bg-card border border-amber-300 space-y-2">
                  <div className="flex justify-between items-center text-xs font-bold text-amber-900 dark:text-amber-300">
                    <span>1. Initial 100% Pure Gold Issued (999.9 Bullion)</span>
                    <Badge className="bg-amber-600 text-white text-[10px]">100% Pure</Badge>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <Label className="text-[11px] font-semibold">Pure Gold Wt (gms)</Label>
                      <Input
                        type="number"
                        step="0.001"
                        value={simPureGold}
                        onChange={(e) => setSimPureGold(e.target.value)}
                        className="h-8 text-xs font-bold font-mono text-amber-800"
                      />
                    </div>
                    <div>
                      <Label className="text-[11px] font-semibold">Target Purity Grade</Label>
                      <Select value={simTargetPurity} onValueChange={setSimTargetPurity}>
                        <SelectTrigger className="h-8 text-xs font-bold bg-background">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent font-bold>
                          <SelectItem value="18K (75.0%)">18K (75.0% Touch)</SelectItem>
                          <SelectItem value="20K (83.3%)">20K (83.3% Touch)</SelectItem>
                          <SelectItem value="22K (91.6%)">22K (91.6% Touch)</SelectItem>
                          <SelectItem value="24K (99.5%)">24K (99.5% Touch)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>

                {/* Stage 1 (Karigar 1) */}
                <div className="p-3 rounded-xl bg-card border border-border space-y-2">
                  <div className="flex justify-between items-center text-xs font-bold text-foreground">
                    <span className="flex items-center gap-1">
                      <span className="size-4 rounded-full bg-amber-600 text-white font-bold text-[9px] flex items-center justify-center">1</span>
                      Stage 1: Karigar 1 (Casting & Moulding)
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <Label className="text-[11px] font-medium">+ Alloy Metal Added (gms)</Label>
                      <Input
                        type="number"
                        step="0.001"
                        value={simStage1Metal}
                        onChange={(e) => setSimStage1Metal(e.target.value)}
                        className="h-8 text-xs font-mono"
                      />
                    </div>
                    <div>
                      <Label className="text-[11px] font-medium">Stage 1 Labour (%)</Label>
                      <Input
                        type="number"
                        step="0.1"
                        value={simStage1Labour}
                        onChange={(e) => setSimStage1Labour(e.target.value)}
                        className="h-8 text-xs font-mono"
                      />
                    </div>
                  </div>
                </div>

                {/* Stage 2 (Karigar 2) */}
                <div className="p-3 rounded-xl bg-card border border-border space-y-2">
                  <div className="flex justify-between items-center text-xs font-bold text-foreground">
                    <span className="flex items-center gap-1">
                      <span className="size-4 rounded-full bg-blue-600 text-white font-bold text-[9px] flex items-center justify-center">2</span>
                      Stage 2: Karigar 2 (Setting & Assembly)
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <Label className="text-[11px] font-medium">+ Extra Metal/Stones (gms)</Label>
                      <Input
                        type="number"
                        step="0.001"
                        value={simStage2Metal}
                        onChange={(e) => setSimStage2Metal(e.target.value)}
                        className="h-8 text-xs font-mono"
                      />
                    </div>
                    <div>
                      <Label className="text-[11px] font-medium">Stage 2 Labour (%)</Label>
                      <Input
                        type="number"
                        step="0.1"
                        value={simStage2Labour}
                        onChange={(e) => setSimStage2Labour(e.target.value)}
                        className="h-8 text-xs font-mono"
                      />
                    </div>
                  </div>
                </div>

                {/* Stage 3 (Karigar 3) */}
                <div className="p-3 rounded-xl bg-card border border-border space-y-2">
                  <div className="flex justify-between items-center text-xs font-bold text-foreground">
                    <span className="flex items-center gap-1">
                      <span className="size-4 rounded-full bg-purple-600 text-white font-bold text-[9px] flex items-center justify-center">3</span>
                      Stage 3: Karigar 3 (Scraping & Polishing)
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <Label className="text-[11px] font-medium">- Subtracted Scrap (g)</Label>
                      <Input
                        type="number"
                        step="0.001"
                        value={simStage3Sub}
                        onChange={(e) => setSimStage3Sub(e.target.value)}
                        className="h-8 text-xs font-mono text-rose-600 font-bold"
                      />
                    </div>
                    <div>
                      <Label className="text-[11px] font-medium">+ Polish Metal (g)</Label>
                      <Input
                        type="number"
                        step="0.001"
                        value={simStage3Metal}
                        onChange={(e) => setSimStage3Metal(e.target.value)}
                        className="h-8 text-xs font-mono"
                      />
                    </div>
                    <div>
                      <Label className="text-[11px] font-medium">Labour (%)</Label>
                      <Input
                        type="number"
                        step="0.1"
                        value={simStage3Labour}
                        onChange={(e) => setSimStage3Labour(e.target.value)}
                        className="h-8 text-xs font-mono"
                      />
                    </div>
                  </div>
                </div>

                {/* Scrap Returned */}
                <div className="p-3 rounded-xl bg-card border border-border space-y-2">
                  <div className="flex justify-between items-center text-xs font-bold text-foreground">
                    <span>Returned Scrap / Filing Dust</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <Label className="text-[11px] font-medium">Scrap Returned Wt (g)</Label>
                      <Input
                        type="number"
                        step="0.001"
                        value={simScrapRet}
                        onChange={(e) => setSimScrapRet(e.target.value)}
                        className="h-8 text-xs font-mono"
                      />
                    </div>
                    <div>
                      <Label className="text-[11px] font-medium">Scrap Touch %</Label>
                      <Input
                        type="number"
                        step="0.1"
                        value={simScrapTouch}
                        onChange={(e) => setSimScrapTouch(e.target.value)}
                        className="h-8 text-xs font-mono"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Column: Live MMI Reconciliation Results (7 cols) */}
              <div className="lg:col-span-7 space-y-4">
                {(() => {
                  const pGold = parseFloat(simPureGold) || 0;
                  const s1Metal = parseFloat(simStage1Metal) || 0;
                  const s1Lbr = parseFloat(simStage1Labour) || 0;
                  const s2Metal = parseFloat(simStage2Metal) || 0;
                  const s2Lbr = parseFloat(simStage2Labour) || 0;
                  const s3Sub = parseFloat(simStage3Sub) || 0;
                  const s3Metal = parseFloat(simStage3Metal) || 0;
                  const s3Lbr = parseFloat(simStage3Labour) || 0;
                  const scrpWt = parseFloat(simScrapRet) || 0;
                  const scrpTch = parseFloat(simScrapTouch) || 91.6;

                  // Touch purity based on target
                  let defaultTouch = 91.6;
                  if (simTargetPurity.includes("18K")) defaultTouch = 75.0;
                  else if (simTargetPurity.includes("20K")) defaultTouch = 83.3;
                  else if (simTargetPurity.includes("24K")) defaultTouch = 99.5;

                  // Stage 1 output
                  const stage1Gross = pGold + s1Metal;
                  const stage1Touch = stage1Gross > 0 ? (pGold / stage1Gross) * 100 : 100;

                  // Stage 2 output
                  const stage2Gross = stage1Gross + s2Metal;

                  // Stage 3 output
                  const stage3Gross = Math.max(0, stage2Gross - s3Sub + s3Metal);

                  // Fine gold in finished item
                  const fineInFinished = (stage3Gross * defaultTouch) / 100;

                  // Fine gold in returned scrap
                  const fineInScrap = (scrpWt * scrpTch) / 100;

                  // Original Pure Gold Left with Karigars
                  const originalGoldLeft = Math.max(0, pGold - fineInFinished - fineInScrap);

                  const totalLabourPct = s1Lbr + s2Lbr + s3Lbr;

                  return (
                    <div className="space-y-4">
                      {/* Step-by-Step Transformation Flow */}
                      <div className="grid gap-3 grid-cols-1 md:grid-cols-3">
                        <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-300 space-y-1">
                          <Badge className="bg-amber-600 text-white text-[10px]">Stage 1 Output</Badge>
                          <p className="text-xs font-bold text-amber-900 dark:text-amber-300">Casting Ornament</p>
                          <div className="text-xs font-mono font-extrabold">{grams(stage1Gross)} Gross</div>
                          <div className="text-[10px] text-muted-foreground">Touch: {stage1Touch.toFixed(1)}% | Lbr: {s1Lbr}%</div>
                        </div>

                        <div className="p-3 rounded-2xl bg-blue-500/10 border border-blue-300 space-y-1">
                          <Badge className="bg-blue-600 text-white text-[10px]">Stage 2 Output</Badge>
                          <p className="text-xs font-bold text-blue-900 dark:text-blue-300">Assembled Product</p>
                          <div className="text-xs font-mono font-extrabold">{grams(stage2Gross)} Gross</div>
                          <div className="text-[10px] text-muted-foreground">+ {grams(s2Metal)} Metal/Stones | Lbr: {s2Lbr}%</div>
                        </div>

                        <div className="p-3 rounded-2xl bg-purple-500/10 border border-purple-300 space-y-1">
                          <Badge className="bg-purple-600 text-white text-[10px]">Stage 3 Output</Badge>
                          <p className="text-xs font-bold text-purple-900 dark:text-purple-300">Finished Ornament</p>
                          <div className="text-xs font-mono font-extrabold">{grams(stage3Gross)} Gross</div>
                          <div className="text-[10px] text-muted-foreground">- {grams(s3Sub)} Scrap + {grams(s3Metal)} Polish</div>
                        </div>
                      </div>

                      {/* MMI Pure Gold Ledger Summary Card */}
                      <div className="p-5 rounded-2xl bg-gradient-to-br from-amber-600 via-amber-700 to-amber-900 text-white shadow-xl space-y-4">
                        <div className="flex items-center justify-between border-b border-amber-400/30 pb-3">
                          <div className="flex items-center gap-2">
                            <Scale className="size-5 text-amber-300" />
                            <h3 className="font-extrabold text-sm uppercase tracking-wide text-white">
                              MMI Pure Gold Balance & Reconciliation Summary
                            </h3>
                          </div>
                          <Badge className="bg-amber-300 text-amber-950 font-black text-xs">
                            MMI System Logic
                          </Badge>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-semibold">
                          <div className="p-2.5 rounded-xl bg-amber-950/40 border border-amber-400/20">
                            <span className="text-[10px] text-amber-200 uppercase font-bold block">100% Pure Gold Issued</span>
                            <span className="text-base font-extrabold font-mono text-amber-300">{grams(pGold)}</span>
                          </div>
                          <div className="p-2.5 rounded-xl bg-amber-950/40 border border-amber-400/20">
                            <span className="text-[10px] text-amber-200 uppercase font-bold block">Fine Gold in Item</span>
                            <span className="text-base font-extrabold font-mono text-emerald-300">{grams(fineInFinished)}</span>
                          </div>
                          <div className="p-2.5 rounded-xl bg-amber-950/40 border border-amber-400/20">
                            <span className="text-[10px] text-amber-200 uppercase font-bold block">Fine Gold in Scrap</span>
                            <span className="text-base font-extrabold font-mono text-amber-300">{grams(fineInScrap)}</span>
                          </div>
                          <div className="p-2.5 rounded-xl bg-amber-950/40 border border-amber-400/20">
                            <span className="text-[10px] text-amber-200 uppercase font-bold block">Total Labour Charged</span>
                            <span className="text-base font-extrabold font-mono text-purple-200">{totalLabourPct.toFixed(1)}%</span>
                          </div>
                        </div>

                        {/* ORIGINAL PURE GOLD LEFT WITH KARIGAR */}
                        <div className="p-4 rounded-xl bg-amber-950/80 border-2 border-amber-400 flex flex-wrap items-center justify-between gap-2 shadow-inner">
                          <div>
                            <span className="text-xs uppercase font-extrabold tracking-wider text-amber-200 block">
                              Original Pure Gold Left with Karigar(s)
                            </span>
                            <p className="text-[11px] text-amber-100/80">
                              Formula: Initial Pure Gold Issued ({grams(pGold)}) - Fine Gold in Item ({grams(fineInFinished)}) - Fine Gold in Scrap ({grams(fineInScrap)})
                            </p>
                          </div>
                          <div className="text-right">
                            <span className="text-2xl font-black font-mono text-amber-300 drop-shadow-md">
                              {grams(originalGoldLeft)}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </div>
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
            title="Karigar Master Directory"
            subtitle="Directory of goldsmith logins, phone numbers, and specializations"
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
            <div className="rounded-lg border border-border/70">
              <Table>
                <TableHeader className="bg-muted/40">
                  <TableRow>
                    <TableHead>Code</TableHead>
                    <TableHead>Goldsmith / Sub-Supplier Name</TableHead>
                    <TableHead>Username (Login ID)</TableHead>
                    <TableHead>Phone Number</TableHead>
                    <TableHead>Specialization</TableHead>
                    <TableHead className="text-right">Fine Gold Balance</TableHead>
                    <TableHead className="text-right">Cash Balance</TableHead>
                    <TableHead>Status</TableHead>
                    {!isKarigarUser && <TableHead className="text-right w-36">Actions</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredKarigars.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={9} className="py-12 text-center text-muted-foreground text-sm">
                        No Karigars registered yet. Click "Create Credential" to add one!
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredKarigars.map((k) => (
                      <TableRow key={k._id || k.code} className="hover:bg-muted/30 transition-colors text-xs">
                        <TableCell className="num font-bold text-amber-700 dark:text-amber-400">{k.code}</TableCell>
                        <TableCell className="font-semibold text-foreground">
                          <div className="flex items-center gap-2">
                            <div className="size-7 rounded-full bg-amber-600 text-white font-bold text-xs flex items-center justify-center shrink-0">
                              {k.name.charAt(0)}
                            </div>
                            <div>
                              <div className="font-bold">{k.name}</div>
                              {k.isSubSupplier && (
                                <Badge variant="outline" className="text-[9px] bg-blue-100 text-blue-900 border-blue-300 font-bold px-1 py-0">
                                  Sub-Supplier {k.parentSupplierName ? `(${k.parentSupplierName})` : ""}
                                </Badge>
                              )}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="font-mono text-xs font-bold text-primary">{k.username}</TableCell>
                        <TableCell className="num font-semibold">{k.phone}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className="text-[11px] font-semibold bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950 dark:text-amber-300">
                            {k.specialization || "Artisan"}
                          </Badge>
                        </TableCell>
                        <TableCell className="num text-right font-extrabold text-amber-800 dark:text-amber-300 bg-amber-500/5">
                          {grams(k.fineGoldBalance || 0)}
                        </TableCell>
                        <TableCell className="num text-right font-bold text-emerald-700 dark:text-emerald-300">
                          {inr(k.cashBalance || 0)}
                        </TableCell>
                        <TableCell>
                          <StatusPill status={k.status || "Active"} />
                        </TableCell>
                        {!isKarigarUser && (
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-1">
                              <Button
                                size="icon"
                                variant="outline"
                                className="size-7 text-amber-700 hover:bg-amber-50 border-amber-300"
                                title="View Metal & Cash Ledger Statement"
                                onClick={() => handleOpenLedger(k)}
                              >
                                <Scale className="size-3.5" />
                              </Button>
                              <Button
                                size="icon"
                                variant="outline"
                                className="size-7 text-emerald-700 hover:bg-emerald-50 border-emerald-300"
                                title="Settle Labour Charges"
                                onClick={() => {
                                  setSettleKarigarId(k._id || k.code);
                                  setIsLabourSettlementOpen(true);
                                }}
                              >
                                <Receipt className="size-3.5" />
                              </Button>
                              <Button
                                size="icon"
                                variant="ghost"
                                className="size-7 text-destructive hover:bg-destructive/10"
                                title="Delete Karigar"
                                onClick={() => handleDeleteKarigar(k)}
                              >
                                <Trash2 className="size-3.5" />
                              </Button>
                            </div>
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
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <Label className="text-[10px] font-semibold text-muted-foreground">+ Stage 1 Alloy Metal Added (gms)</Label>
                      <Input
                        type="number"
                        step="0.001"
                        placeholder="e.g. 9.160"
                        value={stage1MetalAdded}
                        onChange={(e) => setStage1MetalAdded(e.target.value)}
                        className="h-7 text-xs font-mono"
                      />
                    </div>
                    <div>
                      <Label className="text-[10px] font-semibold text-muted-foreground">Stage 1 Labour (%)</Label>
                      <Input
                        type="number"
                        step="0.1"
                        placeholder="e.g. 2.0"
                        value={stage1Labour}
                        onChange={(e) => setStage1Labour(e.target.value)}
                        className="h-7 text-xs font-mono"
                      />
                    </div>
                  </div>
                  <Input
                    placeholder="Stage 1 Instructions (e.g. Melt 100% gold & add alloy to make 22K bangle die)"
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
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <Label className="text-[10px] font-semibold text-muted-foreground">+ Extra Metal / Stones (gms)</Label>
                      <Input
                        type="number"
                        step="0.001"
                        placeholder="e.g. 15.000"
                        value={stage2MetalAdded}
                        onChange={(e) => setStage2MetalAdded(e.target.value)}
                        className="h-7 text-xs font-mono"
                      />
                    </div>
                    <div>
                      <Label className="text-[10px] font-semibold text-muted-foreground">Stage 2 Labour (%)</Label>
                      <Input
                        type="number"
                        step="0.1"
                        placeholder="e.g. 1.5"
                        value={stage2Labour}
                        onChange={(e) => setStage2Labour(e.target.value)}
                        className="h-7 text-xs font-mono"
                      />
                    </div>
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
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <Label className="text-[10px] font-semibold text-rose-700">- Scrap Subtracted (g)</Label>
                      <Input
                        type="number"
                        step="0.001"
                        placeholder="e.g. 5.000"
                        value={stage3GramsSubtracted}
                        onChange={(e) => setStage3GramsSubtracted(e.target.value)}
                        className="h-7 text-xs font-mono text-rose-600 font-bold"
                      />
                    </div>
                    <div>
                      <Label className="text-[10px] font-semibold text-muted-foreground">+ Polish Metal (g)</Label>
                      <Input
                        type="number"
                        step="0.001"
                        placeholder="e.g. 1.500"
                        value={stage3MetalAdded}
                        onChange={(e) => setStage3MetalAdded(e.target.value)}
                        className="h-7 text-xs font-mono"
                      />
                    </div>
                    <div>
                      <Label className="text-[10px] font-semibold text-muted-foreground">Labour (%)</Label>
                      <Input
                        type="number"
                        step="0.1"
                        placeholder="e.g. 1.0"
                        value={stage3Labour}
                        onChange={(e) => setStage3Labour(e.target.value)}
                        className="h-7 text-xs font-mono"
                      />
                    </div>
                  </div>
                  <Input
                    placeholder="Stage 3 Instructions (e.g. Gloss buffing, scrap filing & BIS 916 HUID stamping)"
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

                {/* Returned Scrap / Filing Dust Inputs */}
                <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-300 grid grid-cols-2 gap-3">
                  <div className="grid gap-1.5">
                    <Label htmlFor="ret-scrap-wt" className="font-bold text-amber-900 dark:text-amber-300">Returned Scrap Wt (gms)</Label>
                    <Input
                      id="ret-scrap-wt"
                      type="number"
                      step="0.001"
                      value={retScrapWt}
                      onChange={(e) => setRetScrapWt(e.target.value)}
                      placeholder="e.g. 5.000"
                      className="bg-background font-mono font-bold"
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <Label htmlFor="ret-scrap-tch" className="font-bold text-amber-900 dark:text-amber-300">Scrap Touch %</Label>
                    <Input
                      id="ret-scrap-tch"
                      type="number"
                      step="0.1"
                      value={retScrapTouch}
                      onChange={(e) => setRetScrapTouch(e.target.value)}
                      className="bg-background font-mono font-bold text-amber-800"
                    />
                  </div>
                </div>

                {/* MMI Calculation Summary */}
                {(() => {
                  const grs = parseFloat(retGrossWt) || 0;
                  const lss = parseFloat(retLessWt) || 0;
                  const nt = Math.max(0, grs - lss);
                  const tch = parseFloat(retTouch) || 91.6;
                  const fineRet = (nt * tch) / 100;
                  const scrpWt = parseFloat(retScrapWt) || 0;
                  const scrpTch = parseFloat(retScrapTouch) || 91.6;
                  const scrpFine = (scrpWt * scrpTch) / 100;
                  const initPure = selectedJob.pureGoldIssued || selectedJob.fineGoldIssued || 0;
                  const origGoldLeft = Math.max(0, initPure - fineRet - scrpFine);
                  const wst = Math.max(0, initPure - fineRet);

                  return (
                    <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-300 space-y-2 text-xs font-semibold text-emerald-950 dark:text-emerald-200">
                      <div className="flex items-center justify-between">
                        <span>Net Weight Inwarded:</span>
                        <span className="font-extrabold font-mono text-sm">{grams(nt)}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span>Fine Gold in Finished Item:</span>
                        <span className="font-extrabold font-mono text-emerald-700 dark:text-emerald-300">{grams(fineRet)}</span>
                      </div>
                      {scrpWt > 0 && (
                        <div className="flex items-center justify-between text-amber-900 dark:text-amber-300">
                          <span>Fine Gold in Returned Scrap:</span>
                          <span className="font-extrabold font-mono">{grams(scrpFine)}</span>
                        </div>
                      )}
                      <div className="flex items-center justify-between pt-1 border-t border-emerald-300/60 font-extrabold">
                        <span className="text-blue-900 dark:text-blue-200 uppercase tracking-wide">MMI Original Gold Left with Karigar:</span>
                        <span className="font-mono text-blue-700 dark:text-blue-300 text-sm bg-blue-100 dark:bg-blue-950/80 px-2 py-0.5 rounded-md border border-blue-300">{grams(origGoldLeft)}</span>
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

      {/* MODAL 4: Inter-Karigar Stage Handover Challan Modal */}
      <Dialog open={isStageChallanOpen} onOpenChange={setIsStageChallanOpen}>
        <DialogContent className="sm:max-w-lg border-blue-300 shadow-2xl">
          {challanJob && (
            <form onSubmit={handleStageChallanSubmit}>
              <DialogHeader className="border-b border-border pb-3">
                <DialogTitle className="flex items-center gap-2 text-base font-bold text-blue-950 dark:text-blue-200">
                  <div className="flex size-8 items-center justify-center rounded-lg bg-blue-600 text-white shadow-xs">
                    <ArrowRight className="size-4" />
                  </div>
                  Inter-Karigar / Sub-Supplier Stage Handover Challan
                </DialogTitle>
                <DialogDescription className="text-xs">
                  Generate official metal handover challan when transferring gold from one artisan/sub-supplier to another.
                </DialogDescription>
              </DialogHeader>

              <div className="grid gap-3.5 py-3 text-xs">
                <div className="p-2.5 rounded-xl bg-blue-500/10 border border-blue-200 flex items-center justify-between font-bold text-blue-900 dark:text-blue-200">
                  <span>Job No: {challanJob.jobNo}</span>
                  <span>Item: {challanJob.itemName}</span>
                  <span>Issued Pure: {grams(challanJob.pureGoldIssued || challanJob.fineGoldIssued)}</span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="grid gap-1.5">
                    <Label className="font-bold text-foreground">From Karigar (Current Holder)</Label>
                    <Input
                      value={challanJob.karigarName}
                      disabled
                      className="bg-muted font-bold"
                    />
                  </div>

                  <div className="grid gap-1.5">
                    <Label className="font-bold text-foreground">
                      To Karigar / Sub-Supplier <span className="text-destructive">*</span>
                    </Label>
                    <Select value={challanToKarigarId} onValueChange={setChallanToKarigarId}>
                      <SelectTrigger className="bg-background font-semibold">
                        <SelectValue placeholder="Select Receiver Artisan" />
                      </SelectTrigger>
                      <SelectContent>
                        {karigarList.map((k) => (
                          <SelectItem key={k._id || k.code} value={k._id || k.code}>
                            {k.name} ({k.specialization}) {k.isSubSupplier ? "[Sub-Supplier]" : ""}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div className="grid gap-1.5">
                    <Label className="font-bold text-foreground">Stage Role / Process</Label>
                    <Input
                      value={challanStageRole}
                      onChange={(e) => setChallanStageRole(e.target.value)}
                      placeholder="e.g. Setting to Polish"
                      className="bg-background font-medium"
                    />
                  </div>

                  <div className="grid gap-1.5">
                    <Label className="font-bold text-foreground">
                      Gross Wt Sent (gms) <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      type="number"
                      step="0.001"
                      value={challanGrossWt}
                      onChange={(e) => setChallanGrossWt(e.target.value)}
                      placeholder="e.g. 102.500"
                      className="bg-background font-bold font-mono"
                      required
                    />
                  </div>

                  <div className="grid gap-1.5">
                    <Label className="font-bold text-foreground">Touch Purity %</Label>
                    <Input
                      type="number"
                      step="0.1"
                      value={challanTouch}
                      onChange={(e) => setChallanTouch(e.target.value)}
                      className="bg-background font-bold font-mono"
                    />
                  </div>
                </div>

                <div className="grid gap-1.5">
                  <Label className="font-bold text-foreground">Remarks / Handover Instructions</Label>
                  <Input
                    value={challanRemarks}
                    onChange={(e) => setChallanRemarks(e.target.value)}
                    placeholder="e.g. Handle with care, 20 stones attached"
                    className="bg-background"
                  />
                </div>
              </div>

              <DialogFooter className="border-t border-border pt-3">
                <Button type="button" variant="outline" onClick={() => setIsStageChallanOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" className="gap-1.5 font-bold bg-blue-600 hover:bg-blue-700 text-white shadow-xs">
                  <ArrowRight className="size-4" /> Issue Handover Transfer Challan
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* MODAL 5: Karigar Labour & Fine Metal Settlement Modal */}
      <Dialog open={isLabourSettlementOpen} onOpenChange={setIsLabourSettlementOpen}>
        <DialogContent className="sm:max-w-md border-amber-300 shadow-2xl">
          <form onSubmit={handleLabourSettlementSubmit}>
            <DialogHeader className="border-b border-border pb-3">
              <DialogTitle className="flex items-center gap-2 text-base font-bold text-amber-950 dark:text-amber-200">
                <div className="flex size-8 items-center justify-center rounded-lg bg-amber-600 text-white shadow-xs">
                  <Receipt className="size-4" />
                </div>
                Karigar Labour & Metal Settlement Dock
              </DialogTitle>
              <DialogDescription className="text-xs">
                Settle Karigar / Sub-Supplier labour charges via Cash, Bank Transfer, or Fine Gold Deduction.
              </DialogDescription>
            </DialogHeader>

            <div className="grid gap-3.5 py-3 text-xs">
              <div className="grid gap-1.5">
                <Label className="font-bold text-foreground">
                  Select Karigar / Sub-Supplier <span className="text-destructive">*</span>
                </Label>
                <Select value={settleKarigarId} onValueChange={setSettleKarigarId}>
                  <SelectTrigger className="bg-background font-semibold">
                    <SelectValue placeholder="Select Artisan" />
                  </SelectTrigger>
                  <SelectContent>
                    {karigarList.map((k) => (
                      <SelectItem key={k._id || k.code} value={k._id || k.code}>
                        {k.name} ({k.code}) — Cash: {inr(k.cashBalance || 0)} | Fine: {grams(k.fineGoldBalance || 0)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="grid gap-1.5">
                  <Label className="font-bold text-foreground">Settlement Mode</Label>
                  <Select value={settleMode} onValueChange={(v: any) => setSettleMode(v)}>
                    <SelectTrigger className="bg-background font-semibold">
                      <SelectValue placeholder="Select Mode" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="CASH">Cash Payment (INR)</SelectItem>
                      <SelectItem value="BANK">Bank Transfer (INR)</SelectItem>
                      <SelectItem value="FINE_GOLD">Fine Gold Deduction (Gms)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {settleMode === "FINE_GOLD" ? (
                  <div className="grid gap-1.5">
                    <Label className="font-bold text-amber-900 dark:text-amber-300">Fine Gold Paid (gms)</Label>
                    <Input
                      type="number"
                      step="0.001"
                      value={settleFineGms}
                      onChange={(e) => setSettleFineGms(e.target.value)}
                      placeholder="e.g. 1.250"
                      className="bg-background font-bold font-mono text-amber-700"
                      required
                    />
                  </div>
                ) : (
                  <div className="grid gap-1.5">
                    <Label className="font-bold text-foreground">Cash Amount (INR)</Label>
                    <Input
                      type="number"
                      value={settleAmount}
                      onChange={(e) => setSettleAmount(e.target.value)}
                      placeholder="e.g. 5000"
                      className="bg-background font-bold font-mono"
                      required
                    />
                  </div>
                )}
              </div>

              <div className="grid gap-1.5">
                <Label className="font-bold text-foreground">Narration / Voucher Remarks</Label>
                <Input
                  value={settleNarration}
                  onChange={(e) => setSettleNarration(e.target.value)}
                  placeholder="e.g. Labour paid for job JOB-001 casting"
                  className="bg-background"
                />
              </div>
            </div>

            <DialogFooter className="border-t border-border pt-3">
              <Button type="button" variant="outline" onClick={() => setIsLabourSettlementOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" className="gap-1.5 font-bold bg-amber-600 hover:bg-amber-700 text-white shadow-xs">
                <Receipt className="size-4" /> Record Settlement Voucher
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* MODAL 6: Karigar Fine Gold & Cash Ledger Statement Drawer */}
      <Dialog open={isLedgerModalOpen} onOpenChange={setIsLedgerModalOpen}>
        <DialogContent className="sm:max-w-2xl border-amber-300 shadow-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader className="border-b border-border pb-3">
            <DialogTitle className="flex items-center justify-between text-base font-bold">
              <div className="flex items-center gap-2 text-amber-950 dark:text-amber-200">
                <div className="flex size-8 items-center justify-center rounded-lg bg-amber-600 text-white shadow-xs">
                  <Scale className="size-4" />
                </div>
                <span>Fine Metal & Cash Ledger Statement</span>
              </div>
              {selectedKarigarLedger && (
                <Badge variant="outline" className="bg-amber-100 text-amber-900 font-bold border-amber-300">
                  {selectedKarigarLedger.name} ({selectedKarigarLedger.code})
                </Badge>
              )}
            </DialogTitle>
          </DialogHeader>

          {selectedKarigarLedger && (
            <div className="space-y-4 py-2 text-xs">
              <div className="grid grid-cols-3 gap-3 p-3 rounded-xl bg-amber-500/10 border border-amber-200 font-bold">
                <div>
                  <span className="text-muted-foreground text-[10px] uppercase block">Fine Gold Balance</span>
                  <span className="text-sm font-mono text-amber-800 dark:text-amber-300">{grams(selectedKarigarLedger.fineGoldBalance || 0)}</span>
                </div>
                <div>
                  <span className="text-muted-foreground text-[10px] uppercase block">Cash Balance</span>
                  <span className="text-sm font-mono text-emerald-700 dark:text-emerald-300">{inr(selectedKarigarLedger.cashBalance || 0)}</span>
                </div>
                <div>
                  <span className="text-muted-foreground text-[10px] uppercase block">Type / Role</span>
                  <span className="text-sm text-foreground">{selectedKarigarLedger.isSubSupplier ? "Sub-Supplier" : "Primary Karigar"}</span>
                </div>
              </div>

              <div className="rounded-xl border border-border overflow-hidden">
                <Table className="text-xs">
                  <TableHeader className="bg-muted/40 font-bold">
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Voucher</TableHead>
                      <TableHead>Particulars</TableHead>
                      <TableHead className="text-right">Debit</TableHead>
                      <TableHead className="text-right">Credit</TableHead>
                      <TableHead className="text-right">Balance</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {karigarLedgerEntries.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">
                          No ledger transactions found for {selectedKarigarLedger.name}.
                        </TableCell>
                      </TableRow>
                    ) : (
                      karigarLedgerEntries.map((e, idx) => (
                        <TableRow key={e._id || idx}>
                          <TableCell className="text-muted-foreground whitespace-nowrap">{e.date || "—"}</TableCell>
                          <TableCell className="font-bold text-amber-700">{e.vno || e.voucher || "—"}</TableCell>
                          <TableCell className="font-medium text-foreground">{e.particulars}</TableCell>
                          <TableCell className="num text-right font-bold text-rose-600">{e.debit ? (e.debit > 100 ? inr(e.debit) : grams(e.debit)) : "—"}</TableCell>
                          <TableCell className="num text-right font-bold text-emerald-600">{e.credit ? (e.credit > 100 ? inr(e.credit) : grams(e.credit)) : "—"}</TableCell>
                          <TableCell className="num text-right font-extrabold text-foreground">{e.balance ? (e.balance > 100 ? inr(e.balance) : grams(e.balance)) : "—"}</TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
