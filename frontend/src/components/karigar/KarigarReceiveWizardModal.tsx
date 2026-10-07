import React, { useState, useEffect } from "react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Hammer,
  Scale,
  Boxes,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  Sparkles,
  Calculator,
  UserCheck,
  Plus,
  Coins,
  ShieldCheck,
  ChevronRight,
  Flame,
  Gem,
  Award,
  PackageCheck,
  Trash2,
  Layers,
  ListPlus,
  Table as TableIcon,
  BookmarkCheck,
} from "lucide-react";
import {
  getKarigarsApi,
  getLotsApi,
  createMultiKarigarProductionSettleApi,
  issueMetalFromInventoryApi,
  getKarigarProfileApi,
} from "@/lib/api";

const grams = (val: number | string | undefined | null) => `${Number(val || 0).toFixed(3)} g`;
const inr = (val: number | string | undefined | null) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(
    Number(val || 0)
  );

const COMMON_ITEMS = [
  "HAR",
  "LADIES RING",
  "BANGLES",
  "GOLD CHAIN",
  "KUNDAN HAR",
  "JADAU SET",
  "EARRINGS",
  "MANGALSUTRA",
  "PAYAL",
  "ANTIQUE CHOKER",
];

export interface ReceiveItemRow {
  id: string;
  itemName: string;
  stamp: string;
  baseGoldWeight: string;
  tunch: string;
  labWastage: string;
  pieces?: number | "";
  stoneWeight?: string;
  grossWeight?: string;
  finalInventoryWeight?: string;
}

interface KarigarReceiveWizardModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
  defaultKarigarId?: string;
  defaultKarigarName?: string;
  initialStep?: 1 | 2 | 3;
  initialItems?: Array<{
    id?: string;
    itemName: string;
    stamp?: string;
    baseGoldWeight?: number | string;
    tunch?: number | string;
    labWastage?: number | string;
    pieces?: number | string;
    stoneWeight?: number | string;
    grossWeight?: number | string;
    wt?: number;
    grWt?: number;
    wstg?: number;
    pc?: number;
    fine?: number;
  }>;
}

export function KarigarReceiveWizardModal({
  open,
  onOpenChange,
  onSuccess,
  defaultKarigarId,
  defaultKarigarName,
  initialStep = 1,
  initialItems = [],
}: KarigarReceiveWizardModalProps) {
  // Stepper State: 1 (Goldsmith) | 2 (Stone Setter) | 3 (Polisher & Inward)
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3>(initialStep || 1);
  const [loading, setLoading] = useState(false);
  const [karigarList, setKarigarList] = useState<any[]>([]);
  const [lotList, setLotList] = useState<any[]>([]);

  // MODE: "single" (single item receive) vs "bulk" (multiple items receive)
  const [receiveMode, setReceiveMode] = useState<"single" | "bulk">("single");

  // STEP 1 STATE: 1st Karigar (Goldsmith / Ghadai / Dhalaai)
  const [selectedKarigar1Id, setSelectedKarigar1Id] = useState<string>("");
  const [isIssueMode, setIsIssueMode] = useState(false);
  const [issueLotId, setIssueLotId] = useState("");
  const [issueItemName, setIssueItemName] = useState("");
  const [issueGrossWeight, setIssueGrossWeight] = useState("");
  const [issueTunch, setIssueTunch] = useState("");
  const [isIssuingMetal, setIsIssuingMetal] = useState(false);
  const [issueSuccessNote, setIssueSuccessNote] = useState<string | null>(null);

  // Single Item State
  const [itemName, setItemName] = useState("");
  const [stamp, setStamp] = useState("22K");
  const [baseGoldWeight, setBaseGoldWeight] = useState("");
  const [tunch, setTunch] = useState("");
  const [labourWastagePercent, setLabourWastagePercent] = useState("");

  // Bulk / Multi-Items Table State
  const [bulkItems, setBulkItems] = useState<ReceiveItemRow[]>([
    {
      id: "item-1",
      itemName: "",
      stamp: "22K",
      baseGoldWeight: "",
      tunch: "",
      labWastage: "",
      pieces: 1,
      stoneWeight: "",
      grossWeight: "",
    },
  ]);

  // STEP 2 STATE: 2nd Karigar (Jadau / Stone Setter / Stoning)
  const [selectedKarigar2Id, setSelectedKarigar2Id] = useState<string>("");
  const [actualGrossWeight, setActualGrossWeight] = useState("");
  const [stoneMinaWeight, setStoneMinaWeight] = useState("");
  const [k2CreditMode, setK2CreditMode] = useState<"gross_difference" | "fine_equivalent">("gross_difference");

  // STEP 3 STATE: 3rd Karigar (Polisher / Finisher) & Inventory Inward
  const [selectedKarigar3Id, setSelectedKarigar3Id] = useState<string>("");
  const [k3TotalWeight, setK3TotalWeight] = useState("");
  const [labourType, setLabourType] = useState<"percentage_metal" | "rate_per_gram">("percentage_metal");
  const [labourRate, setLabourRate] = useState("");
  const [labourFineMg, setLabourFineMg] = useState("");
  const [pieces, setPieces] = useState<number | "">("");
  const [warehouse, setWarehouse] = useState("HQ Vault");
  const [narration, setNarration] = useState("");

  const [savedProfileItems, setSavedProfileItems] = useState<any[]>([]);
  const [loadingSavedItems, setLoadingSavedItems] = useState(false);
  const [isPreSavedK1Items, setIsPreSavedK1Items] = useState<boolean>(
    Boolean(initialItems && initialItems.length > 0 && (initialStep || 1) >= 2)
  );

  // Helper to load items into state and optionally navigate to Step 2
  const handleLoadSavedItems = (itemsToLoad: any[], proceedToStep2: boolean = true) => {
    if (!itemsToLoad || itemsToLoad.length === 0) return;

    setIsPreSavedK1Items(true);
    setActualGrossWeight("");
    setStoneMinaWeight("");
    setSelectedKarigar2Id("");
    setSelectedKarigar3Id("");
    setK3TotalWeight("");
    setLabourRate("");
    setLabourFineMg("");

    if (itemsToLoad.length === 1) {
      setReceiveMode("single");
      const it = itemsToLoad[0];
      const baseWeightVal = String(Math.abs(it.wt !== undefined && it.wt !== null ? it.wt : (it.grWt || it.baseGoldWeight || 0)));
      setItemName(it.itemName || "");
      setStamp(it.stamp || "22K");
      setBaseGoldWeight(baseWeightVal);
      setTunch(String(it.tunch !== undefined && it.tunch !== null ? it.tunch : ""));
      setLabourWastagePercent(String(it.wstg !== undefined && it.wstg !== null ? it.wstg : (it.labWastage || "")));
      setPieces(it.pc ? Number(it.pc) : (it.pieces ? Number(it.pieces) : 1));
      setBulkItems([
        {
          id: "item-1",
          itemName: it.itemName || "",
          stamp: it.stamp || "22K",
          baseGoldWeight: baseWeightVal,
          tunch: String(it.tunch !== undefined && it.tunch !== null ? it.tunch : ""),
          labWastage: String(it.wstg !== undefined && it.wstg !== null ? it.wstg : (it.labWastage || "")),
          pieces: it.pc ? Number(it.pc) : (it.pieces ? Number(it.pieces) : 1),
          stoneWeight: String(it.stoneWeight || ""),
          grossWeight: baseWeightVal,
          finalInventoryWeight: "",
        },
      ]);
    } else {
      setReceiveMode("bulk");
      setBulkItems(
        itemsToLoad.map((it, idx) => {
          const baseWeightVal = String(Math.abs(it.wt !== undefined && it.wt !== null ? it.wt : (it.grWt || it.baseGoldWeight || 0)));
          return {
            id: it.id || `item-${idx + 1}`,
            itemName: it.itemName || "",
            stamp: it.stamp || "22K",
            baseGoldWeight: baseWeightVal,
            tunch: String(it.tunch !== undefined && it.tunch !== null ? it.tunch : ""),
            labWastage: String(it.wstg !== undefined && it.wstg !== null ? it.wstg : (it.labWastage || "")),
            pieces: it.pc ? Number(it.pc) : (it.pieces ? Number(it.pieces) : 1),
            stoneWeight: String(it.stoneWeight || ""),
            grossWeight: baseWeightVal,
            finalInventoryWeight: "",
          };
        })
      );
    }

    if (proceedToStep2) {
      setCurrentStep(2);
      toast.success(`Loaded ${itemsToLoad.length} item(s) from Karigar profile! Now select Karigar 2 for Jadau setting.`);
    } else {
      toast.success(`Loaded ${itemsToLoad.length} item(s) into table.`);
    }
  };

  const resetWizard = () => {
    const k1 = defaultKarigarId || "";
    setSelectedKarigar1Id(k1);
    setSelectedKarigar2Id("");
    setSelectedKarigar3Id("");
    setActualGrossWeight("");
    setStoneMinaWeight("");
    setK3TotalWeight("");
    setLabourRate("");
    setLabourFineMg("");

    if (initialItems && initialItems.length > 0) {
      setIsPreSavedK1Items((initialStep || 1) >= 2);
      handleLoadSavedItems(initialItems, (initialStep || 1) >= 2);
      if (initialStep) setCurrentStep(initialStep);
    } else {
      setIsPreSavedK1Items(false);
      setCurrentStep(1);
      setReceiveMode("single");
      setItemName("");
      setStamp("22K");
      setBaseGoldWeight("");
      setTunch("");
      setLabourWastagePercent("");
      setBulkItems([
        {
          id: "item-1",
          itemName: "",
          stamp: "22K",
          baseGoldWeight: "",
          tunch: "",
          labWastage: "",
          pieces: 1,
          stoneWeight: "",
          grossWeight: "",
        },
      ]);
    }
    setActualGrossWeight("");
    setStoneMinaWeight("");
    setK3TotalWeight("");
    setLabourRate("");
    setLabourFineMg("");
    setPieces("");
    setIssueLotId("");
    setIssueItemName("");
    setIssueGrossWeight("");
    setIssueTunch("");
    setIssueSuccessNote(null);
    setIsIssueMode(false);
  };

  // Load Karigars & Lots on open
  useEffect(() => {
    if (open) {
      resetWizard();
      loadInitialData();
    }
  }, [open, defaultKarigarId, initialStep, initialItems?.length]);

  // When selectedKarigar1Id changes, check for pre-saved receive items in their profile
  useEffect(() => {
    if (!selectedKarigar1Id) {
      setSavedProfileItems([]);
      return;
    }

    let active = true;
    (async () => {
      setLoadingSavedItems(true);
      try {
        const profile = await getKarigarProfileApi(selectedKarigar1Id);
        if (!active) return;
        if (profile && Array.isArray(profile.registerRows)) {
          // Filter Receive rows ("R")
          const rRows = profile.registerRows.filter((r: any) => r.type === "R");
          setSavedProfileItems(rRows);
        } else {
          setSavedProfileItems([]);
        }
      } catch (err) {
        console.warn("[Saved Items Load Error]", err);
      } finally {
        if (active) setLoadingSavedItems(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [selectedKarigar1Id]);

  const loadInitialData = async () => {
    setLoading(true);
    try {
      const [kRes, lRes] = await Promise.all([getKarigarsApi(), getLotsApi()]);
      const kList = kRes || [];
      setKarigarList(kList);
      setLotList(lRes || []);

      let k1 = defaultKarigarId || "";
      if (!k1 && defaultKarigarName) {
        const found = kList.find((k: any) => k.name === defaultKarigarName);
        if (found) k1 = String(found._id || found.code);
      }
      if (k1) setSelectedKarigar1Id(k1);
    } catch (err) {
      console.error(err);
      toast.error("Failed to load Karigar & Stock data");
    } finally {
      setLoading(false);
    }
  };

  const karigar1 = karigarList.find((k) => String(k._id || k.code) === selectedKarigar1Id);
  const karigar2 = karigarList.find((k) => String(k._id || k.code) === selectedKarigar2Id);
  const karigar3 = karigarList.find((k) => String(k._id || k.code) === selectedKarigar3Id);

  // Available Pure Gold lots from inventory for Quick Issue
  const pureMetalLots = lotList.filter((l) => {
    const net = l.currentNetWeight !== undefined && l.currentNetWeight !== null ? Number(l.currentNetWeight) : Number(l.weight || 0);
    return net > 0;
  });

  // Calculations for Step 1 Issue
  const issueGross = Number(issueGrossWeight) || 0;
  const issueTch = Number(issueTunch) || 99.5;
  const issueFineGold = (issueGross > 0 && issueTch > 0) ? parseFloat(((issueGross * issueTch) / 100).toFixed(3)) : 0;

  // Single Item Calculations
  const singleBaseWt = Number(baseGoldWeight) || 0;
  const singleTch = Number(tunch) || 0;
  const singleLab = Number(labourWastagePercent) || 0;
  const singleEffectiveTouch = singleTch + singleLab;
  const singleFineGoldCredit = (singleBaseWt > 0 && singleEffectiveTouch > 0) ? parseFloat(((singleBaseWt * singleEffectiveTouch) / 100).toFixed(3)) : 0;

  // Bulk Items Pre-Calculations
  const rawBulkBaseWt = parseFloat(bulkItems.reduce((sum, r) => sum + (Number(r.baseGoldWeight) || 0), 0).toFixed(3));
  const enteredActualGross = Number(actualGrossWeight) || 0;
  const batchExtraStone = enteredActualGross > rawBulkBaseWt ? parseFloat((enteredActualGross - rawBulkBaseWt).toFixed(3)) : 0;

  // Bulk Items Detailed Calculations
  const bulkCalculatedRows = bulkItems.map((it) => {
    const bWt = Number(it.baseGoldWeight) || 0;
    const tch = Number(it.tunch) || 0;
    const lab = Number(it.labWastage) || 0;
    const eff = tch + lab;
    const fine = (bWt > 0 && eff > 0) ? parseFloat(((bWt * eff) / 100).toFixed(3)) : 0;

    // 1. Gross Weight per item with stones (from row input or base weight)
    let grs = Number(it.grossWeight) > 0 ? Number(it.grossWeight) : bWt;

    // 2. Stone Weight per item (Gross Wt - Base Wt)
    let stn = 0;
    if (Number(it.stoneWeight) > 0) {
      stn = Number(it.stoneWeight);
    } else if (grs > bWt) {
      stn = parseFloat((grs - bWt).toFixed(3));
    } else if (batchExtraStone > 0 && rawBulkBaseWt > 0) {
      stn = parseFloat(((batchExtraStone * bWt) / rawBulkBaseWt).toFixed(3));
      grs = parseFloat((bWt + stn).toFixed(3));
    }

    // 3. Step 3 Final Inventory Weight per item (distributes total batch weight proportionally if not individually entered)
    let finalInvGross = grs;
    if (it.finalInventoryWeight !== undefined && it.finalInventoryWeight !== "" && Number(it.finalInventoryWeight) > 0) {
      finalInvGross = Number(it.finalInventoryWeight);
    } else if (Number(k3TotalWeight) > 0) {
      const incomingBatchGross = enteredActualGross > 0 ? enteredActualGross : bulkItems.reduce((s, r) => s + (Number(r.grossWeight) || Number(r.baseGoldWeight) || 0), 0);
      if (incomingBatchGross > 0) {
        finalInvGross = parseFloat(((Number(k3TotalWeight) * grs) / incomingBatchGross).toFixed(3));
      }
    }

    const itemNetGold = Math.max(0, parseFloat((finalInvGross - stn).toFixed(3)));
    const itemEffTouch = eff > 0 ? eff : (tch || 84);
    const itemFineGold = parseFloat(((itemNetGold * itemEffTouch) / 100).toFixed(3));
    const itemPolishDiff = parseFloat((grs - finalInvGross).toFixed(3));

    return {
      ...it,
      baseGoldWeightNum: bWt,
      tunchNum: tch,
      labWastageNum: lab,
      effectiveTouch: eff,
      fineGold: fine,
      stoneWeightNum: stn,
      grossWeightNum: grs,
      finalInventoryGrossNum: finalInvGross,
      itemNetGold,
      itemFineGold,
      itemPolishDiff,
      piecesNum: Number(it.pieces) || 1,
    };
  });

  const bulkTotalBaseWt = parseFloat(bulkCalculatedRows.reduce((sum, r) => sum + r.baseGoldWeightNum, 0).toFixed(3));
  const bulkTotalFineGold = parseFloat(bulkCalculatedRows.reduce((sum, r) => sum + r.fineGold, 0).toFixed(3));
  const bulkTotalPieces = bulkCalculatedRows.reduce((sum, r) => sum + r.piecesNum, 0);
  const bulkTotalStoneWt = parseFloat(bulkCalculatedRows.reduce((sum, r) => sum + r.stoneWeightNum, 0).toFixed(3));
  const bulkTotalGrossWt = parseFloat(bulkCalculatedRows.reduce((sum, r) => sum + r.grossWeightNum, 0).toFixed(3));
  const bulkTotalFinalInvGross = parseFloat(bulkCalculatedRows.reduce((sum, r) => sum + r.finalInventoryGrossNum, 0).toFixed(3));
  const bulkTotalFinalNetGold = parseFloat(bulkCalculatedRows.reduce((sum, r) => sum + r.itemNetGold, 0).toFixed(3));
  const bulkTotalInvFineGold = parseFloat(bulkCalculatedRows.reduce((sum, r) => sum + r.itemFineGold, 0).toFixed(3));

  // Unified Active Values (Single vs Bulk)
  const isBulk = receiveMode === "bulk";
  const baseWt = isBulk ? bulkTotalBaseWt : singleBaseWt;
  const k1FineGoldCredit = isBulk ? bulkTotalFineGold : singleFineGoldCredit;
  const tchVal = isBulk ? 0 : singleTch;
  const labWstgVal = isBulk ? 0 : singleLab;
  const effectiveTouch = isBulk ? 0 : singleEffectiveTouch;

  // Step 2 Calculations (Stone / Setter)
  const singleGrossWt = Number(actualGrossWeight) || 0;
  const grossWt = isBulk
    ? (Number(actualGrossWeight) > 0 ? Number(actualGrossWeight) : (bulkTotalGrossWt > 0 ? bulkTotalGrossWt : bulkTotalBaseWt))
    : singleGrossWt;
  const extraWeight = (grossWt > 0 && baseWt > 0)
    ? parseFloat(Math.max(0, grossWt - baseWt).toFixed(3))
    : (isBulk ? bulkTotalStoneWt : 0);
  const k2FineCredit = k2CreditMode === "fine_equivalent"
    ? ((extraWeight > 0 && singleEffectiveTouch > 0) ? parseFloat(((extraWeight * singleEffectiveTouch) / 100).toFixed(3)) : extraWeight)
    : extraWeight;

  // Step 3 Calculations (Polish Labour, Weight Difference & Left Amount)
  const incomingK3Weight = grossWt > 0 ? grossWt : baseWt;
  const k3NewGrossWt = isBulk
    ? (bulkTotalFinalInvGross > 0 ? bulkTotalFinalInvGross : (Number(k3TotalWeight) > 0 ? Number(k3TotalWeight) : incomingK3Weight))
    : (Number(k3TotalWeight) > 0 ? Number(k3TotalWeight) : incomingK3Weight);
  const k3WeightDiff = (incomingK3Weight > 0 && k3NewGrossWt > 0)
    ? parseFloat((incomingK3Weight - k3NewGrossWt).toFixed(3))
    : 0;

  const lbrRateNum = Number(labourRate) || 0;
  const calculatedLabourFine = (k3NewGrossWt > 0 && lbrRateNum > 0)
    ? parseFloat(((k3NewGrossWt * lbrRateNum) / 100).toFixed(3))
    : 0;
  const k3GrossFineCredit = Number(labourFineMg) > 0
    ? parseFloat((Number(labourFineMg) / 1000).toFixed(3))
    : calculatedLabourFine;

  const k3LeftCredit = parseFloat((k3GrossFineCredit - k3WeightDiff).toFixed(3));
  const k3FineCredit = k3LeftCredit;
  const k3LeftMg = Math.round(k3LeftCredit * 1000);

  // Bulk row manipulation helpers
  const handleAddBulkRow = (presetName?: string) => {
    const newId = `item-${Date.now()}-${bulkItems.length + 1}`;
    setBulkItems([
      ...bulkItems,
      {
        id: newId,
        itemName: presetName || "",
        stamp: "22K",
        baseGoldWeight: "",
        tunch: "",
        labWastage: "",
        pieces: 1,
        stoneWeight: "",
        grossWeight: "",
        finalInventoryWeight: "",
      },
    ]);
  };

  const handleUpdateBulkRow = (id: string, field: keyof ReceiveItemRow, value: any) => {
    setBulkItems((prev) => {
      const updatedList = prev.map((it) => {
        if (it.id !== id) return it;
        const updated = { ...it, [field]: value };
        if (field === "grossWeight") {
          const b = Number(it.baseGoldWeight) || 0;
          const g = Number(value) || 0;
          if (g >= b && b > 0) {
            updated.stoneWeight = (g - b).toFixed(3);
          } else if (g > 0) {
            updated.stoneWeight = "0.000";
          }
        } else if (field === "stoneWeight") {
          const b = Number(it.baseGoldWeight) || 0;
          const s = Number(value) || 0;
          if (b > 0) {
            updated.grossWeight = (b + s).toFixed(3);
          }
        } else if (field === "baseGoldWeight") {
          const b = Number(value) || 0;
          const s = Number(it.stoneWeight) || 0;
          const g = Number(it.grossWeight) || 0;
          if (g > b) {
            updated.stoneWeight = (g - b).toFixed(3);
          } else if (b > 0) {
            updated.grossWeight = (b + s).toFixed(3);
          }
        }
        return updated;
      });

      if (field === "grossWeight" || field === "stoneWeight" || field === "baseGoldWeight") {
        const sumGross = updatedList.reduce((sum, r) => {
          const b = Number(r.baseGoldWeight) || 0;
          const g = Number(r.grossWeight) || 0;
          const s = Number(r.stoneWeight) || 0;
          return sum + (g > 0 ? g : (b + s));
        }, 0);
        if (sumGross > 0) {
          setActualGrossWeight(sumGross.toFixed(3));
          const totalBase = updatedList.reduce((sum, r) => sum + (Number(r.baseGoldWeight) || 0), 0);
          if (sumGross >= totalBase) {
            setStoneMinaWeight((sumGross - totalBase).toFixed(3));
          }
        }
      }

      if (field === "finalInventoryWeight") {
        const sumFinal = updatedList.reduce((sum, r) => {
          const w = Number(r.finalInventoryWeight) > 0 ? Number(r.finalInventoryWeight) : (Number(r.grossWeight) || Number(r.baseGoldWeight) || 0);
          return sum + w;
        }, 0);
        if (sumFinal > 0) {
          setK3TotalWeight(sumFinal.toFixed(3));
        }
      }
      return updatedList;
    });
  };

  const handleRemoveBulkRow = (id: string) => {
    if (bulkItems.length <= 1) {
      toast.error("At least one item is required in the list");
      return;
    }
    setBulkItems((prev) => prev.filter((it) => it.id !== id));
  };

  // Quick Issue in Step 1
  const handlePerformQuickIssue = async () => {
    if (!selectedKarigar1Id || issueGross <= 0) {
      toast.error("Please enter valid weight to issue to 1st Karigar");
      return;
    }
    setIsIssuingMetal(true);
    try {
      await issueMetalFromInventoryApi({
        lotId: issueLotId || (pureMetalLots[0] ? String(pureMetalLots[0]._id || pureMetalLots[0].lot) : ""),
        karigarId: selectedKarigar1Id,
        karigarName: karigar1?.name || "Karigar 1",
        weightIssued: issueGross,
        piecesIssued: 0,
        itemName: issueItemName || "24K Pure Gold Bar",
        targetPurity: `${issueTch}% (24K Pure)`,
        remarks: `Issued 24K pure gold before receiving finished jewellery (Step 1)`,
      });

      toast.success(
        `Issued ${grams(issueGross)} pure gold (${grams(issueFineGold)} Fine) to ${karigar1?.name}! Debited to ${karigar1?.name}'s Khata.`
      );
      setIssueSuccessNote(
        `Issued ${grams(issueGross)} @ ${issueTch}% (${grams(issueFineGold)} Fine Gold). ${karigar1?.name}'s khata debited successfully.`
      );
      const updatedKarigars = await getKarigarsApi();
      setKarigarList(updatedKarigars || []);
      setIsIssueMode(false);
    } catch (err: any) {
      toast.error(err.message || "Failed to issue metal");
    } finally {
      setIsIssuingMetal(false);
    }
  };

  // Step 1 to Step 2 Transition
  const handleProceedToStep2 = () => {
    if (!selectedKarigar1Id) {
      toast.error("Please select 1st Karigar (Goldsmith / Ghadai)");
      return;
    }
    if (isBulk) {
      const invalid = bulkCalculatedRows.find((r) => !r.itemName.trim() || r.baseGoldWeightNum <= 0);
      if (invalid) {
        toast.error("Please ensure all items have an Item Name and valid Base Weight");
        return;
      }
      if (bulkTotalBaseWt <= 0) {
        toast.error("Please enter base weight for items");
        return;
      }
    } else {
      if (!itemName || !itemName.trim()) {
        toast.error("Please enter Item Name (e.g. HAR)");
        return;
      }
      if (singleBaseWt <= 0) {
        toast.error("Please enter base gold weight");
        return;
      }
    }
    setCurrentStep(2);
  };

  // Step 2 to Step 3 Transition
  const handleProceedToStep3 = () => {
    if (!selectedKarigar2Id) {
      toast.error("Please select 2nd Karigar (Stone Setter / Jadayi)");
      return;
    }
    if (grossWt <= 0) {
      toast.error("Please enter total gross weight with stones");
      return;
    }
    setCurrentStep(3);
  };

  // Save in Karigar Profile Only (Allows user to hold the items in Karigar profile & continue Jadau / Polish later)
  const handleSaveToKarigarProfile = async (stageNumber: 1 | 2 = 1) => {
    if (!karigar1) {
      toast.error("Please select 1st Karigar (Goldsmith)");
      return;
    }
    if (stageNumber === 1 && baseWt <= 0) {
      toast.error("Please enter valid base gold weight for items");
      return;
    }
    if (stageNumber === 2) {
      if (!selectedKarigar2Id) {
        toast.error("Please select 2nd Karigar (Stone Setter / Jadayi)");
        return;
      }
      if (grossWt <= 0) {
        toast.error("Please enter gross weight with stone setting");
        return;
      }
    }

    setLoading(true);
    try {
      const finalGross = grossWt > 0 ? grossWt : baseWt;
      const finalExtra = extraWeight > 0 ? extraWeight : 0;

      let itemsPayload: any[] = [];
      if (isBulk) {
        const totalItemsBase = bulkTotalBaseWt || 1;
        itemsPayload = bulkCalculatedRows.map((r, idx) => {
          const itemStn = r.stoneWeightNum > 0 ? r.stoneWeightNum : (finalExtra > 0 ? parseFloat(((finalExtra * r.baseGoldWeightNum) / totalItemsBase).toFixed(3)) : 0);
          const itemGrs = parseFloat((r.baseGoldWeightNum + itemStn).toFixed(3));
          const itemEff = r.effectiveTouch > 0 ? r.effectiveTouch : ((r.tunchNum || 0) + (r.labWastageNum || 0));
          const itemFine = r.fineGold > 0 ? r.fineGold : parseFloat(((r.baseGoldWeightNum * itemEff) / 100).toFixed(3));

          return {
            itemName: r.itemName.toUpperCase().trim(),
            stamp: r.stamp || "22K",
            category: "Gold Jewellery",
            baseGoldWeight: r.baseGoldWeightNum,
            tunch: r.tunchNum,
            labWastage: r.labWastageNum,
            effectiveTouch: itemEff,
            fineGold: itemFine,
            pieces: r.piecesNum || 1,
            stoneWeight: itemStn,
            grossWeight: itemGrs,
            netWeight: r.baseGoldWeightNum,
            remarks: `Bulk Production Item #${idx + 1}: ${r.itemName} (${r.baseGoldWeightNum}g @ ${r.tunchNum}T + ${r.labWastageNum}% Lab)`,
          };
        });
      } else {
        const invEffTouch = singleEffectiveTouch > 0 ? singleEffectiveTouch : (singleTch + singleLab);
        const invFineGold = singleFineGoldCredit > 0 ? singleFineGoldCredit : parseFloat(((singleBaseWt * invEffTouch) / 100).toFixed(3));
        itemsPayload = [
          {
            itemName: (itemName || "GOLD ORNAMENT").toUpperCase().trim(),
            stamp: stamp || "22K",
            category: "Gold Jewellery",
            baseGoldWeight: singleBaseWt,
            tunch: singleTch || 0,
            labWastage: singleLab || 0,
            effectiveTouch: invEffTouch,
            fineGold: invFineGold,
            pieces: pieces === "" || pieces === undefined ? 1 : Number(pieces),
            stoneWeight: finalExtra,
            grossWeight: finalGross,
            netWeight: singleBaseWt,
            remarks: `Single Production: ${itemName}`,
          },
        ];
      }

      const payload = {
        saveOnlyStage: stageNumber,
        skipStage1Credit: isPreSavedK1Items,
        alreadyReceivedFromK1: isPreSavedK1Items,
        startStage: isPreSavedK1Items ? 2 : 1,
        date: new Date().toISOString().split("T")[0],
        series: "STK RECEIVE M",
        itemName: isBulk ? `LOT-BULK (${itemsPayload.length} Items)` : (itemName || "GOLD ORNAMENT").toUpperCase().trim(),
        stamp: stamp || "22K",
        category: "Gold Jewellery",
        pieces: isBulk ? bulkTotalPieces : (pieces === "" || pieces === undefined ? 1 : Number(pieces)),
        narration: narration || `Karigar ${stageNumber === 1 ? '1' : '1 & 2'} Saved: ${itemsPayload.length} item(s) saved in ${karigar1?.name || "Karigar"} profile (${grams(baseWt)} base ➔ ${grams(k1FineGoldCredit)} fine gold credited)`,
        items: itemsPayload,

        karigar1: {
          karigarId: selectedKarigar1Id,
          karigarName: karigar1?.name,
          baseGoldWeight: baseWt,
          tunch: tchVal || 0,
          labWastage: labWstgVal || 0,
          effectiveTouch: effectiveTouch || 0,
          fineGold: k1FineGoldCredit,
          role: "Goldsmith (Ghadai)",
        },

        karigar2: stageNumber === 2 && selectedKarigar2Id ? {
          karigarId: selectedKarigar2Id,
          karigarName: karigar2?.name,
          incomingWeight: baseWt,
          totalGrossWeight: grossWt,
          stoneWeight: finalExtra,
          fineGoldCredit: k2FineCredit > 0 ? k2FineCredit : finalExtra,
          creditMode: k2CreditMode,
          role: "Stone / Jadau Setting",
        } : undefined,
      };

      const res: any = await createMultiKarigarProductionSettleApi(payload);
      toast.success(
        res?.message ||
        `Saved successfully in ${karigar1?.name}'s profile! ${grams(k1FineGoldCredit)} Fine Gold credited. You can continue adding Jadau & Polish whenever ready.`
      );

      onSuccess?.();
      onOpenChange(false);
      resetWizard();
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || "Failed to save item in Karigar profile");
    } finally {
      setLoading(false);
    }
  };

  // Final Submission: Settle all 3 Karigars & Inward Lots to Inventory for Sale
  const handleCompleteAndInward = async () => {
    if (!karigar1) {
      toast.error("Please select 1st Karigar (Goldsmith)");
      return;
    }
    if (!selectedKarigar3Id) {
      toast.error("Please select 3rd Karigar (Polisher / Finisher)");
      return;
    }

    setLoading(true);
    try {
      const finalGross = Number(k3TotalWeight) > 0 ? Number(k3TotalWeight) : (grossWt > 0 ? grossWt : baseWt);
      const finalExtra = extraWeight > 0 ? extraWeight : 0;
      const finalNet = Math.max(0, parseFloat((finalGross - finalExtra).toFixed(3)));
      const finalLabRate = lbrRateNum > 0 ? lbrRateNum : 0;
      const finalLabFine = k3LeftCredit;

      // Prepare items array with separate accurate weights & tunch
      let itemsPayload: any[] = [];
      if (isBulk) {
        itemsPayload = bulkCalculatedRows.map((r, idx) => {
          const itemStn = r.stoneWeightNum;
          const itemFinalGrs = r.finalInventoryGrossNum > 0 ? r.finalInventoryGrossNum : r.grossWeightNum;
          const itemNet = Math.max(0, parseFloat((itemFinalGrs - itemStn).toFixed(3)));
          const itemEff = r.effectiveTouch > 0 ? r.effectiveTouch : ((r.tunchNum || 0) + (r.labWastageNum || 0));
          const itemFine = parseFloat(((itemNet * itemEff) / 100).toFixed(3));

          return {
            itemName: r.itemName.toUpperCase().trim(),
            stamp: r.stamp || "22K",
            category: "Gold Jewellery",
            baseGoldWeight: r.baseGoldWeightNum,
            tunch: r.tunchNum,
            labWastage: r.labWastageNum,
            effectiveTouch: itemEff,
            fineGold: itemFine,
            pieces: r.piecesNum || 1,
            stoneWeight: itemStn,
            grossWeight: itemFinalGrs,
            netWeight: itemNet,
            remarks: `Bulk Item #${idx + 1}: ${r.itemName} (${itemFinalGrs}g Gross, ${itemStn}g Stones, ${itemNet}g Net @ ${itemEff}% Tunch = ${itemFine}g Fine)`,
          };
        });
      } else {
        const invEffTouch = singleEffectiveTouch > 0 ? singleEffectiveTouch : (singleTch + singleLab);
        const invFineGold = parseFloat(((finalNet * invEffTouch) / 100).toFixed(3));
        itemsPayload = [
          {
            itemName: (itemName || "GOLD ORNAMENT").toUpperCase().trim(),
            stamp: stamp || "22K",
            category: "Gold Jewellery",
            baseGoldWeight: singleBaseWt,
            tunch: singleTch || 0,
            labWastage: singleLab || 0,
            effectiveTouch: invEffTouch,
            fineGold: invFineGold,
            pieces: pieces === "" || pieces === undefined ? 1 : Number(pieces),
            stoneWeight: finalExtra,
            grossWeight: finalGross,
            netWeight: finalNet,
            remarks: `Single Production: ${itemName} (${finalGross}g Gross, ${finalExtra}g Stones, ${finalNet}g Net @ ${invEffTouch}% Tunch)`,
          },
        ];
      }

      const payload = {
        skipStage1Credit: isPreSavedK1Items,
        alreadyReceivedFromK1: isPreSavedK1Items,
        startStage: isPreSavedK1Items ? 2 : 1,
        date: new Date().toISOString().split("T")[0],
        series: "STK RECEIVE M",
        itemName: isBulk ? `LOT-BULK (${itemsPayload.length} Items)` : (itemName || "GOLD ORNAMENT").toUpperCase().trim(),
        stamp: stamp || "22K",
        category: "Gold Jewellery",
        pieces: isBulk ? bulkTotalPieces : (pieces === "" || pieces === undefined ? 1 : Number(pieces)),
        destinationVault: warehouse || "HQ Vault",
        narration: narration || `Multi-Karigar Jewellery Production (${itemsPayload.length} Items): K1 (${karigar1?.name}): ${grams(baseWt)} Base ➔ ${grams(k1FineGoldCredit)} Fine Credited | K2 (${karigar2?.name || "None"}): +${grams(finalExtra)} Stone | K3 (${karigar3?.name || "None"}): Polish Left ${grams(finalLabFine)} Fine`,
        items: itemsPayload,

        karigar1: {
          karigarId: selectedKarigar1Id,
          karigarName: karigar1?.name,
          baseGoldWeight: baseWt,
          tunch: tchVal || 0,
          labWastage: labWstgVal || 0,
          effectiveTouch: effectiveTouch || 0,
          fineGold: k1FineGoldCredit,
          role: "Goldsmith (Ghadai)",
        },

        karigar2: selectedKarigar2Id ? {
          karigarId: selectedKarigar2Id,
          karigarName: karigar2?.name,
          incomingWeight: baseWt,
          totalGrossWeight: grossWt,
          stoneWeight: finalExtra,
          fineGoldCredit: k2FineCredit > 0 ? k2FineCredit : finalExtra,
          creditMode: k2CreditMode,
          role: "Stone / Jadau Setting",
        } : undefined,

        karigar3: selectedKarigar3Id ? {
          karigarId: selectedKarigar3Id,
          karigarName: karigar3?.name,
          incomingWeight: incomingK3Weight,
          newTotalWeight: finalGross,
          itemWeight: finalGross,
          weightDifference: k3WeightDiff,
          labourPercent: finalLabRate,
          grossLabourFineGold: k3GrossFineCredit,
          labourFineGold: finalLabFine,
          role: "Polishing & Finishing",
        } : undefined,

        finalInventory: {
          grossWeight: finalGross,
          stoneWeight: finalExtra,
          netWeight: finalNet,
          warehouse: warehouse || "HQ Vault",
          pieces: isBulk ? bulkTotalPieces : (pieces === "" || pieces === undefined ? 1 : Number(pieces)),
          status: "In Stock",
        },
      };

      const res = await createMultiKarigarProductionSettleApi(payload);

      toast.success(
        `Successfully produced ${itemsPayload.length} item(s) (${grams(finalGross)})! Credited K1 (${grams(k1FineGoldCredit)} Fine)${karigar2 ? `, K2 (+${grams(finalExtra)} Stone)` : ""}${karigar3 ? `, K3 (${(finalLabFine * 1000).toFixed(0)}mg Polish Credit)` : ""}. Added tunch-wise to Inventory!`
      );

      onSuccess?.();
      onOpenChange(false);
      resetWizard();
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || "Failed to settle multi-karigar production");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl w-[96vw] max-h-[94vh] flex flex-col p-0 overflow-hidden border border-amber-300 dark:border-slate-800 rounded-2xl bg-background shadow-2xl">
        {/* MODAL HEADER WITH 3-STAGE MULTI-KARIGAR STEPPER */}
        <div className="bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-transparent border-b border-amber-200 dark:border-slate-800 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
            <div className="flex items-center gap-2.5">
              <div className="size-9 rounded-xl bg-amber-600 text-white flex items-center justify-center font-bold shadow-sm">
                <Hammer className="size-5" />
              </div>
              <div>
                <DialogTitle className="text-base sm:text-lg font-black text-amber-950 dark:text-amber-100 flex items-center gap-2">
                  <span>Multi-Karigar Jewellery Production & Settlement</span>
                  <Badge className="bg-amber-600 hover:bg-amber-600 text-white text-[10px] font-bold">
                    3-Karigar Pipeline
                  </Badge>
                </DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground font-medium">
                  Karigar 1 (Fine Gold) ➔ Karigar 2 (Stone Setting) ➔ Karigar 3 (Polish Lab) ➔ Inventory (Tunch-wise Stock Inward)
                </DialogDescription>
              </div>
            </div>

            {karigar1 && (
              <div className="bg-white dark:bg-slate-900 border border-amber-200 dark:border-slate-800 px-3 py-1.5 rounded-xl shadow-2xs text-xs flex items-center gap-2">
                <UserCheck className="size-3.5 text-amber-600" />
                <span className="font-bold text-foreground">K1: {karigar1.name}</span>
                <span className="text-muted-foreground">| Bal:</span>
                <strong className="text-amber-700 dark:text-amber-400 font-mono">
                  {grams(karigar1.fineGoldBalance || 0)}
                </strong>
              </div>
            )}
          </div>

          {/* STEPPER PROGRESS TABS */}
          <div className="grid grid-cols-3 gap-2 text-xs font-bold pt-1">
            {/* Step 1 Button */}
            <button
              type="button"
              onClick={() => setCurrentStep(1)}
              className={`flex items-center gap-2 p-2.5 rounded-xl border transition-all text-left ${
                currentStep === 1
                  ? "bg-amber-600 text-white border-amber-600 shadow-sm"
                  : currentStep > 1
                  ? "bg-amber-50 dark:bg-slate-900 text-amber-950 dark:text-amber-200 border-amber-300 dark:border-slate-700"
                  : "bg-muted/40 text-muted-foreground border-transparent"
              }`}
            >
              <div
                className={`size-6 rounded-lg flex items-center justify-center text-xs font-black shrink-0 ${
                  currentStep === 1
                    ? "bg-white text-amber-600"
                    : currentStep > 1
                    ? "bg-emerald-600 text-white"
                    : "bg-muted text-muted-foreground"
                }`}
              >
                {currentStep > 1 ? <CheckCircle2 className="size-3.5" /> : "1"}
              </div>
              <div className="truncate">
                <div className="text-[11px] uppercase tracking-wider opacity-80 leading-tight">Step 1: Karigar 1 (Goldsmith)</div>
                <div className="truncate text-xs font-extrabold leading-tight">
                  {k1FineGoldCredit > 0
                    ? `${isBulk ? `${bulkItems.length} Items (${baseWt}g)` : `${itemName || "Item"} (${baseWt}g)`} ➔ ${k1FineGoldCredit.toFixed(3)}g Fine`
                    : "Item Return ➔ Fine Credit"}
                </div>
              </div>
            </button>

            {/* Step 2 Button */}
            <button
              type="button"
              onClick={() => {
                if (selectedKarigar1Id && baseWt > 0) setCurrentStep(2);
              }}
              className={`flex items-center gap-2 p-2.5 rounded-xl border transition-all text-left ${
                currentStep === 2
                  ? "bg-amber-600 text-white border-amber-600 shadow-sm"
                  : currentStep > 2
                  ? "bg-amber-50 dark:bg-slate-900 text-amber-950 dark:text-amber-200 border-amber-300 dark:border-slate-700"
                  : "bg-muted/40 text-muted-foreground border-transparent"
              }`}
            >
              <div
                className={`size-6 rounded-lg flex items-center justify-center text-xs font-black shrink-0 ${
                  currentStep === 2
                    ? "bg-white text-amber-600"
                    : currentStep > 2
                    ? "bg-emerald-600 text-white"
                    : "bg-muted text-muted-foreground"
                }`}
              >
                {currentStep > 2 ? <CheckCircle2 className="size-3.5" /> : "2"}
              </div>
              <div className="truncate">
                <div className="text-[11px] uppercase tracking-wider opacity-80 leading-tight">Step 2: Karigar 2 (Jadau)</div>
                <div className="truncate text-xs font-extrabold leading-tight">
                  {extraWeight > 0
                    ? `${grossWt}g Total ➔ +${extraWeight.toFixed(3)}g Stone`
                    : "Stone Setting ➔ Extra Weight"}
                </div>
              </div>
            </button>

            {/* Step 3 Button */}
            <button
              type="button"
              onClick={() => {
                if (selectedKarigar1Id && baseWt > 0 && grossWt > 0) setCurrentStep(3);
              }}
              className={`flex items-center gap-2 p-2.5 rounded-xl border transition-all text-left ${
                currentStep === 3
                  ? "bg-amber-600 text-white border-amber-600 shadow-sm"
                  : "bg-muted/40 text-muted-foreground border-transparent"
              }`}
            >
              <div
                className={`size-6 rounded-lg flex items-center justify-center text-xs font-black shrink-0 ${
                  currentStep === 3
                    ? "bg-white text-amber-600"
                    : "bg-muted text-muted-foreground"
                }`}
              >
                3
              </div>
              <div className="truncate">
                <div className="text-[11px] uppercase tracking-wider opacity-80 leading-tight">Step 3: Karigar 3 & Inventory</div>
                <div className="truncate text-xs font-extrabold leading-tight">
                  {k3FineCredit > 0
                    ? `Polish Lab ${(k3FineCredit * 1000).toFixed(0)}mg ➔ Save Lot`
                    : "Polish Lab ➔ Inward Lot"}
                </div>
              </div>
            </button>
          </div>
        </div>

        {/* STEP CONTENT CONTAINER */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          {/* ========================================================================= */}
          {/* STEP 1: 1ST KARIGAR (GOLDSMITH / GHADAI) */}
          {/* ========================================================================= */}
          {currentStep === 1 && (
            <div className="space-y-4">
              <div className="bg-amber-500/10 border border-amber-400/40 rounded-xl p-3 text-xs flex flex-wrap items-center justify-between gap-2 text-amber-950 dark:text-amber-200">
                <div className="flex items-center gap-2">
                  <Coins className="size-4 text-amber-600 shrink-0" />
                  <span>
                    <strong>(1) Karigar 1 (Goldsmith / Ghadai):</strong> Issue pure metal to Karigar 1 khata or select an artisan who already holds metal.
                  </span>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setIsIssueMode(!isIssueMode)}
                  className="h-7 text-xs font-bold gap-1 border-amber-400 text-amber-900 bg-white dark:bg-slate-900 shadow-2xs"
                >
                  <Plus className="size-3" /> {isIssueMode ? "Hide Quick Issue" : "⚡ Issue Pure Gold Now"}
                </Button>
              </div>

              {issueSuccessNote && (
                <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 p-3 rounded-xl text-xs flex items-center gap-2 font-semibold">
                  <CheckCircle2 className="size-4 text-emerald-600 shrink-0" />
                  <span>{issueSuccessNote}</span>
                </div>
              )}

              {/* 1st Karigar Selection Card */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-muted/30 p-4 rounded-xl border border-border">
                <div className="space-y-1.5">
                  <Label className="font-extrabold text-xs">
                    Select 1st Karigar (Goldsmith / Ghadai) <span className="text-destructive">*</span>
                  </Label>
                  <Select value={selectedKarigar1Id} onValueChange={setSelectedKarigar1Id}>
                    <SelectTrigger className="h-9 text-xs font-bold bg-background border-amber-300">
                      <SelectValue placeholder="Choose 1st karigar..." />
                    </SelectTrigger>
                    <SelectContent>
                      {karigarList.map((k) => (
                        <SelectItem key={k._id || k.code} value={String(k._id || k.code)}>
                          <div className="flex items-center justify-between gap-3 w-full font-bold">
                            <span>{k.name} ({k.code})</span>
                            <span className="text-amber-700 text-xs font-mono">
                              Bal: {grams(k.fineGoldBalance || 0)}
                            </span>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {karigar1 && (
                  <div className="bg-white dark:bg-slate-900 border border-border rounded-lg p-3 text-xs flex items-center justify-between">
                    <div>
                      <div className="text-muted-foreground font-semibold">Current Fine Balance (Metal in Hand):</div>
                      <div className="text-lg font-black text-amber-700 dark:text-amber-400 font-mono">
                        {grams(karigar1.fineGoldBalance || 0)}
                      </div>
                    </div>
                    <div className="text-right text-[11px] text-muted-foreground">
                      <div>Karigar Code: <strong>{karigar1.code}</strong></div>
                      <div>Speciality: <strong>{karigar1.specialization || "Goldsmith / Casting"}</strong></div>
                    </div>
                  </div>
                )}
              </div>

              {/* SAVED PROFILE ITEMS BANNER (READY FOR STEP 2 JADAU / STEP 3 POLISH) */}
              {savedProfileItems.length > 0 && (
                <div className="bg-gradient-to-r from-amber-500/15 via-amber-500/5 to-amber-500/10 border border-amber-300 dark:border-amber-700/60 rounded-xl p-3.5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Sparkles className="size-4 text-amber-600 shrink-0 animate-pulse" />
                      <div>
                        <div className="font-black text-xs text-amber-950 dark:text-amber-100 flex items-center gap-1.5">
                          <span>Pre-Saved Items in {karigar1?.name}'s Profile</span>
                          <Badge className="bg-amber-600 text-white font-bold text-[10px]">
                            {savedProfileItems.length} Available for Step 2 Jadau
                          </Badge>
                        </div>
                        <p className="text-[11px] text-muted-foreground font-medium">
                          These items were saved in Karigar 1's profile. You can load them directly to continue Jadau & Polish!
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => handleLoadSavedItems(savedProfileItems, false)}
                        className="h-7 text-xs border-amber-400 text-amber-900 dark:text-amber-200 font-bold bg-white dark:bg-slate-900"
                      >
                        Load to Table
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => handleLoadSavedItems(savedProfileItems, true)}
                        className="h-7 text-xs px-3 bg-amber-600 hover:bg-amber-700 text-white font-black gap-1 shadow-sm"
                      >
                        ⚡ Load All & Go to Step 2 (Jadau) <ArrowRight className="size-3.5" />
                      </Button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 max-h-48 overflow-y-auto pr-1">
                    {savedProfileItems.map((item, idx) => (
                      <div
                        key={idx}
                        className="bg-white dark:bg-slate-900 border border-amber-200 dark:border-slate-800 rounded-lg p-2.5 text-xs flex items-center justify-between shadow-2xs hover:border-amber-400 transition-colors"
                      >
                        <div>
                          <div className="font-black text-foreground uppercase">{item.itemName}</div>
                          <div className="text-[10px] text-muted-foreground">
                            {item.stamp || "22K"} | Wt: <strong className="text-foreground">{Math.abs(item.wt || item.grWt || 0).toFixed(3)}g</strong> | Tunch: <strong className="text-amber-700">{item.tunch || 84}%</strong>
                          </div>
                        </div>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => handleLoadSavedItems([item], true)}
                          className="h-6 text-[11px] px-2 text-amber-700 dark:text-amber-400 hover:bg-amber-100 dark:hover:bg-slate-800 font-bold shrink-0"
                          title="Send this item to Step 2: Jadau"
                        >
                          Send ➔
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Optional Quick Metal Issue Section */}
              {isIssueMode && (
                <div className="bg-amber-50/70 dark:bg-slate-900/60 p-4 rounded-xl border-2 border-dashed border-amber-300 dark:border-slate-700 space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="font-extrabold text-xs text-amber-950 dark:text-amber-200 flex items-center gap-1.5">
                      <Flame className="size-3.5 text-amber-600" /> Issue Pure Metal from Inventory to 1st Karigar Khata
                    </h4>
                    <span className="text-[11px] text-muted-foreground">Deducts pure vault stock & adds to Karigar khata</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
                    <div>
                      <Label className="font-bold text-xs">Stock Vault Lot</Label>
                      <Select value={issueLotId} onValueChange={(val) => {
                        setIssueLotId(val);
                        const sel = lotList.find((l) => String(l._id || l.lot) === val);
                        if (sel) {
                          setIssueItemName(sel.itemName || "24K Fine Gold Bar");
                          setIssueGrossWeight(String(sel.currentNetWeight ?? sel.weight ?? ""));
                          setIssueTunch(String(sel.tunch || 99.5));
                        }
                      }}>
                        <SelectTrigger className="h-8 text-xs bg-background font-semibold">
                          <SelectValue placeholder="Pick stock lot..." />
                        </SelectTrigger>
                        <SelectContent>
                          {pureMetalLots.map((l) => (
                            <SelectItem key={l._id || l.lot} value={String(l._id || l.lot)}>
                              {l.lot} — {l.itemName} ({l.currentNetWeight ?? l.weight}g)
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div>
                      <Label className="font-bold text-xs">Metal Name</Label>
                      <Input
                        value={issueItemName}
                        onChange={(e) => setIssueItemName(e.target.value)}
                        placeholder="e.g. 24K Pure Gold Bar"
                        className="h-8 text-xs font-bold bg-background"
                      />
                    </div>

                    <div>
                      <Label className="font-bold text-xs">Weight to Issue (g)</Label>
                      <Input
                        type="number"
                        step="0.001"
                        value={issueGrossWeight}
                        onChange={(e) => setIssueGrossWeight(e.target.value)}
                        placeholder="e.g. 90.000"
                        className="h-8 text-xs font-mono font-bold bg-background text-right"
                      />
                    </div>

                    <div>
                      <Label className="font-bold text-xs">Tunch (%)</Label>
                      <Input
                        type="number"
                        step="0.1"
                        value={issueTunch}
                        onChange={(e) => setIssueTunch(e.target.value)}
                        placeholder="e.g. 99.5"
                        className="h-8 text-xs font-mono font-bold bg-background text-right"
                      />
                    </div>
                  </div>

                  {/* Calculated Fine Gold Preview for Issue */}
                  <div className="flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-slate-950 p-2.5 rounded-lg border border-amber-300">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="text-muted-foreground font-semibold">Fine Gold Debited to {karigar1?.name || "Karigar"}:</span>
                      <strong className="text-sm font-mono text-amber-700 dark:text-amber-400 font-black">
                        {grams(issueFineGold)}
                      </strong>
                      <span className="text-[11px] text-muted-foreground">({issueGross || 0}g × {issueTch || 0}%)</span>
                    </div>

                    <Button
                      type="button"
                      size="sm"
                      disabled={isIssuingMetal || issueGross <= 0}
                      onClick={handlePerformQuickIssue}
                      className="h-7 text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white gap-1"
                    >
                      <CheckCircle2 className="size-3.5" /> Confirm & Issue to Karigar 1 Khata
                    </Button>
                  </div>
                </div>
              )}

              {/* RECEIVE JEWELLERY SECTION: MODE TOGGLE (SINGLE vs BULK) */}
              <div className="space-y-3 pt-1">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2">
                  <div className="text-xs font-extrabold text-foreground flex items-center gap-2">
                    <span>Receive Jewellery Items from 1st Karigar:</span>
                    <span className="text-[11px] text-muted-foreground font-normal">Formula: Base Wt × (Tunch + Lab)% = Fine Gold Credited</span>
                  </div>

                  {/* Mode Switcher Buttons */}
                  <div className="flex items-center gap-1 bg-muted/60 p-1 rounded-xl border border-border">
                    <button
                      type="button"
                      onClick={() => setReceiveMode("single")}
                      className={`px-3 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                        receiveMode === "single"
                          ? "bg-amber-600 text-white shadow-xs"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      <Layers className="size-3.5" /> Single Item
                    </button>
                    <button
                      type="button"
                      onClick={() => setReceiveMode("bulk")}
                      className={`px-3 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                        receiveMode === "bulk"
                          ? "bg-amber-600 text-white shadow-xs"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      <TableIcon className="size-3.5" /> Bulk / Multi-Items Table ({bulkItems.length})
                    </button>
                  </div>
                </div>

                {/* SINGLE ITEM MODE */}
                {receiveMode === "single" && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 bg-muted/30 p-4 rounded-xl border border-border text-xs">
                      {/* Item Name */}
                      <div className="space-y-1.5 lg:col-span-2">
                        <Label className="font-extrabold text-xs">
                          Item Name <span className="text-destructive">*</span>
                        </Label>
                        <Input
                          list="common-jewellery-items"
                          value={itemName}
                          onChange={(e) => setItemName(e.target.value)}
                          placeholder="e.g. HAR"
                          className="h-9 text-xs font-extrabold uppercase bg-background"
                        />
                        <datalist id="common-jewellery-items">
                          {COMMON_ITEMS.map((item) => (
                            <option key={item} value={item} />
                          ))}
                        </datalist>
                      </div>

                      {/* Stamp */}
                      <div className="space-y-1.5">
                        <Label className="font-extrabold text-xs">Stamp / Purity</Label>
                        <Select value={stamp} onValueChange={setStamp}>
                          <SelectTrigger className="h-9 text-xs font-bold bg-background">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="22K">22K (84T / 91.6%)</SelectItem>
                            <SelectItem value="24K">24K (99.5%)</SelectItem>
                            <SelectItem value="20K">20K (83.3%)</SelectItem>
                            <SelectItem value="18K">18K (75.0%)</SelectItem>
                            <SelectItem value="14K">14K (58.5%)</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      {/* Base Gold Weight */}
                      <div className="space-y-1.5">
                        <Label className="font-extrabold text-xs">
                          Base Weight (g) <span className="text-destructive">*</span>
                        </Label>
                        <Input
                          type="number"
                          step="0.001"
                          value={baseGoldWeight}
                          onChange={(e) => setBaseGoldWeight(e.target.value)}
                          placeholder="e.g. 100.000"
                          className="h-9 text-xs font-mono font-extrabold text-right bg-background"
                        />
                      </div>

                      {/* Tunch (%) */}
                      <div className="space-y-1.5">
                        <Label className="font-extrabold text-xs">
                          Tunch (%) <span className="text-destructive">*</span>
                        </Label>
                        <Input
                          type="number"
                          step="0.1"
                          value={tunch}
                          onChange={(e) => setTunch(e.target.value)}
                          placeholder="e.g. 84"
                          className="h-9 text-xs font-mono font-extrabold text-right bg-background"
                        />
                      </div>
                    </div>

                    {/* Lab / Wastage Input & Interactive Live Calculation */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="bg-amber-50 dark:bg-slate-900 p-3.5 rounded-xl border border-amber-300 dark:border-slate-800 space-y-1">
                        <Label className="font-extrabold text-xs text-amber-950 dark:text-amber-100">
                          Lab / Wastage Allowance (%)
                        </Label>
                        <div className="flex items-center gap-2">
                          <Input
                            type="number"
                            step="0.1"
                            value={labourWastagePercent}
                            onChange={(e) => setLabourWastagePercent(e.target.value)}
                            placeholder="e.g. 3"
                            className="h-9 text-xs font-mono font-black text-right bg-white dark:bg-slate-950 border-amber-300"
                          />
                          <span className="font-extrabold text-xs text-muted-foreground">%</span>
                        </div>
                        <p className="text-[10px] text-muted-foreground">Tanka / chhejan allowance</p>
                      </div>

                      <div className="bg-amber-100/60 dark:bg-slate-900 p-3.5 rounded-xl border border-amber-300 dark:border-slate-800 space-y-1 sm:col-span-2">
                        <Label className="font-extrabold text-xs text-amber-950 dark:text-amber-100">
                          Effective Touch Formula:
                        </Label>
                        <div className="text-sm font-black text-amber-900 dark:text-amber-200 flex items-center gap-2">
                          <span>{singleTch || 0}% (Tunch)</span>
                          <span>+</span>
                          <span>{singleLab || 0}% (Lab)</span>
                          <span>=</span>
                          <Badge className="bg-amber-600 text-white font-mono text-sm px-2">
                            {singleEffectiveTouch > 0 ? singleEffectiveTouch.toFixed(2) : "0.00"}% Effective Touch
                          </Badge>
                        </div>
                        <p className="text-[11px] text-muted-foreground font-semibold">
                          Fine Gold Credited = Base Weight ({singleBaseWt || 0}g) × {singleEffectiveTouch > 0 ? singleEffectiveTouch.toFixed(2) : "0.00"}%
                        </p>
                      </div>
                    </div>

                    {/* Quick Item chips */}
                    <div className="flex flex-wrap items-center gap-1.5 text-xs pt-1">
                      <span className="text-muted-foreground text-[11px] font-semibold">Quick Items:</span>
                      {COMMON_ITEMS.slice(0, 6).map((item) => (
                        <Button
                          key={item}
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setItemName(item)}
                          className="h-6 text-[11px] font-bold px-2 py-0 border-amber-300 bg-white dark:bg-slate-900"
                        >
                          {item}
                        </Button>
                      ))}
                    </div>
                  </div>
                )}

                {/* BULK / MULTI-ITEMS TABLE MODE */}
                {receiveMode === "bulk" && (
                  <div className="space-y-3">
                    <div className="border border-border rounded-xl overflow-hidden bg-background">
                      <div className="overflow-x-auto max-h-60">
                        <table className="w-full text-xs text-left border-collapse">
                          <thead className="bg-muted/80 text-muted-foreground font-extrabold uppercase text-[10px] sticky top-0 z-10 border-b border-border">
                            <tr>
                              <th className="p-2.5 w-8 text-center">#</th>
                              <th className="p-2.5 min-w-[140px]">Item Name</th>
                              <th className="p-2.5 w-24">Stamp</th>
                              <th className="p-2.5 w-28 text-right">Base Wt (g) *</th>
                              <th className="p-2.5 w-24 text-right">Tunch (%)</th>
                              <th className="p-2.5 w-20 text-right">Lab (%)</th>
                              <th className="p-2.5 w-24 text-center">Eff Touch</th>
                              <th className="p-2.5 w-28 text-right">Fine Gold (g)</th>
                              <th className="p-2.5 w-12 text-center">Action</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-border">
                            {bulkItems.map((row, idx) => {
                              const bWt = Number(row.baseGoldWeight) || 0;
                              const tch = Number(row.tunch) || 0;
                              const lab = Number(row.labWastage) || 0;
                              const eff = tch + lab;
                              const fine = (bWt > 0 && eff > 0) ? ((bWt * eff) / 100).toFixed(3) : "0.000";

                              return (
                                <tr key={row.id} className="hover:bg-muted/30 transition-colors">
                                  <td className="p-2 text-center font-bold text-muted-foreground">{idx + 1}</td>
                                  <td className="p-2">
                                    <Input
                                      value={row.itemName}
                                      onChange={(e) => handleUpdateBulkRow(row.id, "itemName", e.target.value.toUpperCase())}
                                      placeholder="e.g. HAR"
                                      className="h-8 text-xs font-extrabold uppercase bg-background"
                                    />
                                  </td>
                                  <td className="p-2">
                                    <Select
                                      value={row.stamp}
                                      onValueChange={(val) => handleUpdateBulkRow(row.id, "stamp", val)}
                                    >
                                      <SelectTrigger className="h-8 text-xs font-bold bg-background">
                                        <SelectValue />
                                      </SelectTrigger>
                                      <SelectContent>
                                        <SelectItem value="22K">22K</SelectItem>
                                        <SelectItem value="24K">24K</SelectItem>
                                        <SelectItem value="20K">20K</SelectItem>
                                        <SelectItem value="18K">18K</SelectItem>
                                        <SelectItem value="14K">14K</SelectItem>
                                      </SelectContent>
                                    </Select>
                                  </td>
                                  <td className="p-2">
                                    <Input
                                      type="number"
                                      step="0.001"
                                      value={row.baseGoldWeight}
                                      onChange={(e) => handleUpdateBulkRow(row.id, "baseGoldWeight", e.target.value)}
                                      placeholder="0.000"
                                      className="h-8 text-xs font-mono font-bold text-right bg-background"
                                    />
                                  </td>
                                  <td className="p-2">
                                    <Input
                                      type="number"
                                      step="0.1"
                                      value={row.tunch}
                                      onChange={(e) => handleUpdateBulkRow(row.id, "tunch", e.target.value)}
                                      placeholder="0.0"
                                      className="h-8 text-xs font-mono font-bold text-right bg-background"
                                    />
                                  </td>
                                  <td className="p-2">
                                    <Input
                                      type="number"
                                      step="0.1"
                                      value={row.labWastage}
                                      onChange={(e) => handleUpdateBulkRow(row.id, "labWastage", e.target.value)}
                                      placeholder="0.0"
                                      className="h-8 text-xs font-mono font-bold text-right bg-background"
                                    />
                                  </td>
                                  <td className="p-2 text-center">
                                    <span className="font-mono font-bold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-slate-900 px-2 py-0.5 rounded border border-amber-200 text-xs">
                                      {eff > 0 ? eff.toFixed(1) : "0.0"}%
                                    </span>
                                  </td>
                                  <td className="p-2 text-right">
                                    <span className="font-mono font-black text-amber-900 dark:text-amber-200 text-xs">
                                      {fine} g
                                    </span>
                                  </td>
                                  <td className="p-2 text-center">
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="sm"
                                      disabled={bulkItems.length <= 1}
                                      onClick={() => handleRemoveBulkRow(row.id)}
                                      className="h-7 w-7 p-0 text-rose-600 hover:text-rose-700 hover:bg-rose-50"
                                    >
                                      <Trash2 className="size-3.5" />
                                    </Button>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>

                      {/* Bulk Controls & Quick Add Chips */}
                      <div className="p-2.5 bg-muted/40 border-t border-border flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => handleAddBulkRow()}
                            className="h-7 text-xs font-bold gap-1 bg-background border-amber-400 text-amber-900"
                          >
                            <ListPlus className="size-3.5 text-amber-600" /> + Add Row
                          </Button>
                          <span className="text-muted-foreground text-[11px] font-semibold ml-2">Quick Add:</span>
                          {COMMON_ITEMS.slice(0, 5).map((preset) => (
                            <Button
                              key={preset}
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => handleAddBulkRow(preset)}
                              className="h-6 text-[10.5px] font-bold px-2 py-0 border-amber-300 bg-background"
                            >
                              + {preset}
                            </Button>
                          ))}
                        </div>

                        <div className="text-xs font-bold text-muted-foreground">
                          Total Rows: <strong className="text-foreground">{bulkItems.length}</strong>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* LIVE FINE GOLD CREDIT SUMMARY CARD FOR KARIGAR 1 */}
                <div className="bg-gradient-to-r from-amber-500/20 via-amber-500/10 to-transparent border-2 border-amber-400 dark:border-amber-700/80 rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs uppercase font-extrabold tracking-wider text-muted-foreground">
                        Fine Gold Credited to Karigar 1 ({karigar1?.name || "K1"}) Khata:
                      </span>
                      {isBulk && (
                        <Badge className="bg-amber-600 text-white font-bold text-[10px]">
                          {bulkItems.length} Items Total
                        </Badge>
                      )}
                    </div>
                    <div className="text-2xl sm:text-3xl font-black font-mono text-amber-900 dark:text-amber-300">
                      {grams(k1FineGoldCredit)} Fine Gold
                    </div>
                    <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                      {k1FineGoldCredit > 0 ? (
                        `✓ ${baseWt}g Total Base Metal ➔ ${k1FineGoldCredit.toFixed(3)}g Fine Gold credited to ${karigar1?.name || "Karigar 1"}'s profile & stock register!`
                      ) : (
                        "Enter Base Weight & Tunch to calculate Fine Gold credit"
                      )}
                    </div>
                  </div>

                  <div className="text-right space-y-1 bg-white/80 dark:bg-slate-950/80 p-3 rounded-xl border border-amber-300 dark:border-slate-800 text-xs">
                    <div>1st Karigar: <strong className="text-foreground">{karigar1?.name || "—"}</strong></div>
                    <div>Current Balance: <strong className="text-amber-700 font-mono">{grams(karigar1?.fineGoldBalance || 0)}</strong></div>
                    <div className="text-emerald-700 dark:text-emerald-400 font-extrabold">
                      After Credit: {grams((karigar1?.fineGoldBalance || 0) - k1FineGoldCredit)}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* STEP 2: 2ND KARIGAR (JADAU / STONE SETTER) */}
          {/* ========================================================================= */}
          {currentStep === 2 && (
            <div className="space-y-4">
              <div className="bg-amber-500/10 border border-amber-400/40 rounded-xl p-3 text-xs text-amber-950 dark:text-amber-200 flex items-center gap-2">
                <Gem className="size-4 text-amber-600 shrink-0" />
                <span>
                  <strong>(2) Karigar 2 Handover & Stone Setting:</strong> Pass {isBulk ? `${bulkItems.length} items (${baseWt}g base gold)` : `${itemName || "Item"} (${baseWt}g base)`} to 2nd Karigar (Jadayi / Stone Setter). Enter new total weight with stones. The extra stone weight will be credited to 2nd Karigar's khata!
                </span>
              </div>

              {/* 2nd Karigar Selection Card */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-muted/30 p-4 rounded-xl border border-border">
                <div className="space-y-1.5">
                  <Label className="font-extrabold text-xs">
                    Select 2nd Karigar (Jadau / Stone Setter) <span className="text-destructive">*</span>
                  </Label>
                  <Select value={selectedKarigar2Id} onValueChange={setSelectedKarigar2Id}>
                    <SelectTrigger className="h-9 text-xs font-bold bg-background border-amber-300">
                      <SelectValue placeholder="Choose 2nd karigar..." />
                    </SelectTrigger>
                    <SelectContent>
                      {karigarList.map((k) => (
                        <SelectItem key={k._id || k.code} value={String(k._id || k.code)}>
                          <div className="flex items-center justify-between gap-3 w-full font-bold">
                            <span>{k.name} ({k.code})</span>
                            <span className="text-amber-700 text-xs font-mono">
                              Bal: {grams(k.fineGoldBalance || 0)}
                            </span>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {karigar2 && (
                  <div className="bg-white dark:bg-slate-900 border border-border rounded-lg p-3 text-xs flex items-center justify-between">
                    <div>
                      <div className="text-muted-foreground font-semibold">2nd Karigar Current Balance:</div>
                      <div className="text-lg font-black text-amber-700 dark:text-amber-400 font-mono">
                        {grams(karigar2.fineGoldBalance || 0)}
                      </div>
                    </div>
                    <div className="text-right text-[11px] text-muted-foreground">
                      <div>Karigar Code: <strong>{karigar2.code}</strong></div>
                      <div>Speciality: <strong>{karigar2.specialization || "Stone Setting / Jadau"}</strong></div>
                    </div>
                  </div>
                )}
              </div>

              {/* Multi-Item Stones Breakdown Table (if Bulk mode) */}
              {isBulk && (
                <div className="border border-border rounded-xl overflow-hidden bg-background p-3 space-y-2">
                  <div className="text-xs font-bold text-foreground flex items-center justify-between">
                    <span>Items Stone / Setting Details:</span>
                    <span className="text-[11px] text-muted-foreground">Enter stone weight per item or set total weight below</span>
                  </div>
                  <div className="overflow-x-auto max-h-48">
                    <table className="w-full text-xs text-left border-collapse">
                      <thead className="bg-muted/70 text-muted-foreground font-extrabold uppercase text-[10px]">
                        <tr>
                          <th className="p-2">Item Name</th>
                          <th className="p-2 text-right">Base Wt (g)</th>
                          <th className="p-2 w-36 text-right">Total Wt with Stones (g) *</th>
                          <th className="p-2 text-right">Extra Stone Wt (+g)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {bulkItems.map((it) => {
                          const bWt = Number(it.baseGoldWeight) || 0;
                          const gVal = it.grossWeight !== undefined && it.grossWeight !== "" ? it.grossWeight : (Number(it.stoneWeight) > 0 ? String((bWt + Number(it.stoneWeight)).toFixed(3)) : "");
                          const gNum = Number(gVal) || bWt;
                          const extraStn = gNum > bWt ? parseFloat((gNum - bWt).toFixed(3)) : (Number(it.stoneWeight) || 0);

                          return (
                            <tr key={it.id}>
                              <td className="p-2 font-bold">{it.itemName} ({it.stamp})</td>
                              <td className="p-2 text-right font-mono text-muted-foreground">{bWt.toFixed(3)} g</td>
                              <td className="p-2">
                                <Input
                                  type="number"
                                  step="0.001"
                                  value={gVal}
                                  onChange={(e) => handleUpdateBulkRow(it.id, "grossWeight", e.target.value)}
                                  placeholder={bWt > 0 ? bWt.toFixed(3) : "0.000"}
                                  className="h-7 text-xs font-mono font-black text-right bg-background border-emerald-400 text-emerald-950 dark:text-emerald-100"
                                />
                              </td>
                              <td className="p-2 text-right font-mono font-bold text-emerald-700 dark:text-emerald-400">
                                +{extraStn.toFixed(3)} g
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Weight Comparison & Input */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-muted/30 p-4 rounded-xl border border-border text-xs">
                {/* Incoming Base Gold from Karigar 1 */}
                <div className="space-y-1.5 bg-amber-50 dark:bg-slate-900 p-3 rounded-lg border border-amber-200">
                  <Label className="font-extrabold text-xs text-amber-900 dark:text-amber-300">
                    Incoming Base Gold (from K1)
                  </Label>
                  <div className="text-lg font-black font-mono text-amber-950 dark:text-amber-100">
                    {grams(baseWt)}
                  </div>
                  <p className="text-[10px] text-muted-foreground">Received from {karigar1?.name || "1st Karigar"}</p>
                </div>

                {/* New Total Gross Weight with Stones */}
                <div className="space-y-1.5">
                  <Label className="font-extrabold text-xs">
                    New Total Weight with Stones (g) <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    type="number"
                    step="0.001"
                    value={actualGrossWeight || (isBulk && bulkTotalGrossWt > 0 ? String(bulkTotalGrossWt) : "")}
                    onChange={(e) => {
                      const val = e.target.value;
                      setActualGrossWeight(val);
                      const g = Number(val) || 0;
                      if (g >= baseWt && baseWt > 0) {
                        setStoneMinaWeight((g - baseWt).toFixed(3));
                      } else {
                        setStoneMinaWeight("");
                      }
                    }}
                    placeholder={baseWt > 0 ? (baseWt + 5).toFixed(3) : "e.g. 105.000"}
                    className="h-9 text-xs font-mono font-black text-right bg-background border-amber-400 text-amber-950 dark:text-amber-100"
                  />
                  <p className="text-[10px] text-muted-foreground">e.g. 105g with stones</p>
                </div>

                {/* Calculated Stone / Extra Weight */}
                <div className="space-y-1.5 bg-emerald-50 dark:bg-slate-900 p-3 rounded-lg border border-emerald-300 dark:border-emerald-800">
                  <Label className="font-extrabold text-xs text-emerald-900 dark:text-emerald-300">
                    Extra Stone / Setting Weight (+g)
                  </Label>
                  <div className="text-lg font-black font-mono text-emerald-700 dark:text-emerald-400">
                    +{grams(extraWeight)}
                  </div>
                  <p className="text-[10px] text-muted-foreground">
                    {grossWt > 0 ? `${grossWt}g - ${baseWt}g = +${extraWeight}g` : "Difference from base weight"}
                  </p>
                </div>
              </div>

              {/* Karigar 2 Khata Credit Highlight Box */}
              <div className="bg-gradient-to-r from-emerald-500/20 via-emerald-500/10 to-transparent border-2 border-emerald-400 dark:border-emerald-700/80 rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1">
                  <span className="text-xs uppercase font-extrabold tracking-wider text-muted-foreground">
                    Extra Weight Credited to 2nd Karigar ({karigar2?.name || "K2"}) Khata:
                  </span>
                  <div className="text-2xl sm:text-3xl font-black font-mono text-emerald-800 dark:text-emerald-300">
                    +{grams(k2FineCredit)} Credited
                  </div>
                  <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                    {extraWeight > 0 ? (
                      `✓ ${grossWt}g - ${baseWt}g = ${extraWeight.toFixed(3)}g added to 2nd Karigar's khata!`
                    ) : (
                      "Enter new total weight with stones to calculate Karigar 2 credit"
                    )}
                  </div>
                </div>

                <div className="text-right space-y-1 bg-white/80 dark:bg-slate-950/80 p-3 rounded-xl border border-emerald-300 dark:border-slate-800 text-xs">
                  <div>2nd Karigar: <strong className="text-foreground">{karigar2?.name || "—"}</strong></div>
                  <div>Current Balance: <strong className="text-amber-700 font-mono">{grams(karigar2?.fineGoldBalance || 0)}</strong></div>
                  <div className="text-emerald-700 dark:text-emerald-400 font-extrabold">
                    After Credit: {grams((karigar2?.fineGoldBalance || 0) - k2FineCredit)}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* STEP 3: 3RD KARIGAR (POLISHER) & TUNCH-WISE INVENTORY INWARD */}
          {/* ========================================================================= */}
          {currentStep === 3 && (
            <div className="space-y-4">
              <div className="bg-amber-500/10 border border-amber-400/40 rounded-xl p-3 text-xs text-amber-950 dark:text-amber-200 flex items-center gap-2">
                <Award className="size-4 text-amber-600 shrink-0" />
                <span>
                  <strong>(3) Karigar 3 Polishing & Inventory Inward:</strong> Studded items ({incomingK3Weight > 0 ? `${incomingK3Weight}g incoming` : "items"}) go to 3rd Karigar for polishing. Enter new total weight after polishing to deduct difference & calculate net left credit for 3rd Karigar. All items will be saved <strong>tunch-wise</strong> into Inventory ready for sale!
                </span>
              </div>

              {/* 3rd Karigar Selection Card */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-muted/30 p-4 rounded-xl border border-border">
                <div className="space-y-1.5">
                  <Label className="font-extrabold text-xs">
                    Select 3rd Karigar (Polisher / Finisher) <span className="text-destructive">*</span>
                  </Label>
                  <Select value={selectedKarigar3Id} onValueChange={setSelectedKarigar3Id}>
                    <SelectTrigger className="h-9 text-xs font-bold bg-background border-amber-300">
                      <SelectValue placeholder="Choose 3rd karigar..." />
                    </SelectTrigger>
                    <SelectContent>
                      {karigarList.map((k) => (
                        <SelectItem key={k._id || k.code} value={String(k._id || k.code)}>
                          <div className="flex items-center justify-between gap-3 w-full font-bold">
                            <span>{k.name} ({k.code})</span>
                            <span className="text-amber-700 text-xs font-mono">
                              Bal: {grams(k.fineGoldBalance || 0)}
                            </span>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {karigar3 && (
                  <div className="bg-white dark:bg-slate-900 border border-border rounded-lg p-3 text-xs flex items-center justify-between">
                    <div>
                      <div className="text-muted-foreground font-semibold">3rd Karigar Current Balance:</div>
                      <div className="text-lg font-black text-amber-700 dark:text-amber-400 font-mono">
                        {grams(karigar3.fineGoldBalance || 0)}
                      </div>
                    </div>
                    <div className="text-right text-[11px] text-muted-foreground">
                      <div>Karigar Code: <strong>{karigar3.code}</strong></div>
                      <div>Speciality: <strong>{karigar3.specialization || "Polishing & Finishing"}</strong></div>
                    </div>
                  </div>
                )}
              </div>

              {/* Multi-Item Polishing & Final Inventory Weight Table (Step 3) */}
              {isBulk && (
                <div className="border border-border rounded-xl overflow-hidden bg-background p-3 space-y-2">
                  <div className="text-xs font-bold text-foreground flex items-center justify-between">
                    <span className="flex items-center gap-1.5 font-black text-amber-950 dark:text-amber-200">
                      <PackageCheck className="size-4 text-emerald-600" /> Items Polishing & Final Inventory Weight (Separate per Item):
                    </span>
                    <span className="text-[11px] text-muted-foreground">
                      Enter final inventory weight per item after polish (or set total below)
                    </span>
                  </div>
                  <div className="overflow-x-auto max-h-56">
                    <table className="w-full text-xs text-left border-collapse">
                      <thead className="bg-muted/70 text-muted-foreground font-extrabold uppercase text-[10px]">
                        <tr>
                          <th className="p-2">Item Name</th>
                          <th className="p-2 text-right">Base Wt</th>
                          <th className="p-2 text-right">Stones (+g)</th>
                          <th className="p-2 text-right">K2 Gross</th>
                          <th className="p-2 w-36 text-right">Final Inventory Wt (g) *</th>
                          <th className="p-2 text-right">Polish Diff</th>
                          <th className="p-2 text-right">Net Gold Wt</th>
                          <th className="p-2 text-right">Eff. Touch</th>
                          <th className="p-2 text-right font-black text-amber-800 dark:text-amber-300">Fine Gold</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {bulkCalculatedRows.map((it) => (
                          <tr key={it.id} className="hover:bg-muted/30">
                            <td className="p-2 font-bold text-foreground">{it.itemName} ({it.stamp})</td>
                            <td className="p-2 text-right font-mono text-muted-foreground">{it.baseGoldWeightNum.toFixed(3)}g</td>
                            <td className="p-2 text-right font-mono text-emerald-700">+{it.stoneWeightNum.toFixed(3)}g</td>
                            <td className="p-2 text-right font-mono font-semibold">{it.grossWeightNum.toFixed(3)}g</td>
                            <td className="p-2">
                              <Input
                                type="number"
                                step="0.001"
                                value={it.finalInventoryWeight || ""}
                                onChange={(e) => handleUpdateBulkRow(it.id, "finalInventoryWeight", e.target.value)}
                                placeholder={it.grossWeightNum.toFixed(3)}
                                className="h-7 text-xs font-mono font-black text-right bg-background border-emerald-400 text-emerald-950 dark:text-emerald-100"
                              />
                            </td>
                            <td className={`p-2 text-right font-mono font-bold ${it.itemPolishDiff > 0 ? "text-rose-600" : "text-muted-foreground"}`}>
                              {it.itemPolishDiff !== 0 ? `${it.itemPolishDiff > 0 ? '-' : '+'}${Math.abs(it.itemPolishDiff).toFixed(3)}g` : "0.000g"}
                            </td>
                            <td className="p-2 text-right font-mono font-bold">{it.itemNetGold.toFixed(3)}g</td>
                            <td className="p-2 text-right font-bold text-amber-700">{it.effectiveTouch.toFixed(2)}%</td>
                            <td className="p-2 text-right font-mono font-black text-amber-900 dark:text-amber-300">
                              {it.itemFineGold.toFixed(3)}g
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Weight Comparison, New Total Weight & Polish Labour Calculation */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 bg-muted/30 p-4 rounded-xl border border-border text-xs">
                {/* 1. Incoming Weight for Polishing (from K2) */}
                <div className="space-y-1.5 bg-amber-50 dark:bg-slate-900 p-2.5 rounded-lg border border-amber-200">
                  <Label className="font-extrabold text-xs text-amber-900 dark:text-amber-300">
                    Incoming Weight (from K2)
                  </Label>
                  <div className="text-lg font-black font-mono text-amber-950 dark:text-amber-100">
                    {grams(incomingK3Weight)}
                  </div>
                  <p className="text-[10px] text-muted-foreground">Received from {karigar2?.name || "2nd Karigar"}</p>
                </div>

                {/* 2. New Total Weight (after Polishing / Finished) */}
                <div className="space-y-1.5 bg-emerald-50/50 dark:bg-slate-900 p-2.5 rounded-lg border border-emerald-300 dark:border-emerald-800">
                  <Label className="font-extrabold text-xs text-emerald-950 dark:text-emerald-300 flex items-center justify-between">
                    <span>New Total Weight (g) *</span>
                    <span className="text-[9px] font-bold text-emerald-700 bg-emerald-100 dark:bg-emerald-950/80 px-1 rounded">For Inventory</span>
                  </Label>
                  <Input
                    type="number"
                    step="0.001"
                    value={k3TotalWeight || (isBulk && bulkTotalFinalInvGross > 0 ? String(bulkTotalFinalInvGross) : "")}
                    onChange={(e) => setK3TotalWeight(e.target.value)}
                    placeholder={incomingK3Weight > 0 ? incomingK3Weight.toFixed(3) : "e.g. 20.300"}
                    className="h-9 text-xs font-mono font-black text-right bg-background border-emerald-400 text-emerald-950 dark:text-emerald-100"
                  />
                  <p className="text-[10px] text-emerald-700 font-semibold">Weight going to inventory for sale</p>
                </div>

                {/* 3. Polishing Difference (Deducted) */}
                <div className="space-y-1.5 bg-rose-50/50 dark:bg-slate-900 p-2.5 rounded-lg border border-rose-300 dark:border-rose-900">
                  <Label className="font-extrabold text-xs text-rose-900 dark:text-rose-300">
                    Difference (Polish Loss / Deduct)
                  </Label>
                  <div className={`text-lg font-black font-mono ${k3WeightDiff > 0 ? "text-rose-700 dark:text-rose-400" : "text-slate-600 dark:text-slate-400"}`}>
                    {k3WeightDiff > 0 ? `-${grams(k3WeightDiff)}` : k3WeightDiff < 0 ? `+${grams(Math.abs(k3WeightDiff))}` : "0.000 g"}
                  </div>
                  <p className="text-[10px] text-muted-foreground">
                    {k3WeightDiff > 0 ? `${incomingK3Weight}g - ${k3NewGrossWt}g = ${k3WeightDiff}g deducted` : "Weight difference deducted"}
                  </p>
                </div>

                {/* 4. Polish Labour Rate (%) or Fine Override */}
                <div className="space-y-1.5">
                  <Label className="font-extrabold text-xs">Polish Lab Rate (%)</Label>
                  <div className="flex items-center gap-1.5">
                    <Input
                      type="number"
                      step="0.01"
                      value={labourRate}
                      onChange={(e) => {
                        const r = e.target.value;
                        setLabourRate(r);
                        if (r && k3NewGrossWt > 0) {
                          const mg = Math.round(k3NewGrossWt * (Number(r) || 0) * 10);
                          setLabourFineMg(String(mg));
                        } else {
                          setLabourFineMg("");
                        }
                      }}
                      placeholder="e.g. 0.6"
                      className="h-9 text-xs font-mono font-extrabold text-right bg-background"
                    />
                    <span className="font-bold text-xs text-muted-foreground">%</span>
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                    <span>Gross: {(k3GrossFineCredit * 1000).toFixed(0)}mg</span>
                    <Input
                      type="number"
                      step="1"
                      value={labourFineMg}
                      onChange={(e) => setLabourFineMg(e.target.value)}
                      placeholder="mg"
                      className="h-6 w-16 text-[10.5px] font-mono font-bold text-right p-1"
                    />
                  </div>
                </div>
              </div>

              {/* 3rd Karigar Khata Credit Card */}
              <div className="bg-gradient-to-r from-amber-500/20 via-amber-500/10 to-transparent border-2 border-amber-400 dark:border-amber-700/80 rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-3">
                    <span className="text-xs uppercase font-extrabold tracking-wider text-muted-foreground">
                      3rd Karigar ({karigar3?.name || "K3"}) Khata Settlement Breakdown:
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <span className="bg-rose-100 dark:bg-rose-950/60 border border-rose-300 text-rose-800 dark:text-rose-300 px-2 py-0.5 rounded-md font-bold font-mono">
                      Deducted: {k3WeightDiff > 0 ? `-${grams(k3WeightDiff)}` : "0.000g"} (Dr)
                    </span>
                    <span className="bg-emerald-100 dark:bg-emerald-950/60 border border-emerald-300 text-emerald-800 dark:text-emerald-300 px-2 py-0.5 rounded-md font-bold font-mono">
                      Work Added: +{grams(k3GrossFineCredit)} ({(k3GrossFineCredit * 1000).toFixed(0)}mg Cr)
                    </span>
                  </div>
                  <div className="text-2xl sm:text-3xl font-black font-mono text-amber-900 dark:text-amber-300">
                    Net Left: {k3LeftCredit < 0 ? `-${grams(Math.abs(k3LeftCredit))}` : `+${grams(k3LeftCredit)}`} ({Math.abs(k3LeftMg)} mg)
                  </div>
                  <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                    {k3WeightDiff > 0 ? (
                      `✓ Polishing diff ${grams(k3WeightDiff)} debited/deducted & work ${grams(k3GrossFineCredit)} credited to ${karigar3?.name || "K3"}'s profile passbook.`
                    ) : k3GrossFineCredit > 0 ? (
                      `✓ ${k3NewGrossWt}g × ${lbrRateNum}% = ${(k3GrossFineCredit * 1000).toFixed(0)}mg Fine Gold polish labour credited.`
                    ) : (
                      "Enter New Total Weight and Polish Lab Rate to calculate Karigar 3 credit"
                    )}
                  </div>
                </div>

                <div className="text-right space-y-1 bg-white/80 dark:bg-slate-950/80 p-3 rounded-xl border border-amber-300 dark:border-slate-800 text-xs">
                  <div>3rd Karigar: <strong className="text-foreground">{karigar3?.name || "—"}</strong></div>
                  <div>Current Balance: <strong className="text-amber-700 font-mono">{grams(karigar3?.fineGoldBalance || 0)}</strong></div>
                  <div className="text-emerald-700 dark:text-emerald-400 font-extrabold">
                    New Khata Balance: {grams((karigar3?.fineGoldBalance || 0) + (k3WeightDiff - k3GrossFineCredit))}
                  </div>
                </div>
              </div>

              {/* Destination Vault Selection */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-1">
                <div className="space-y-1.5">
                  <Label className="font-bold flex items-center justify-between text-xs">
                    <span>Pieces (Pc)</span>
                    <span className="text-[10px] text-muted-foreground font-normal">Optional</span>
                  </Label>
                  <Input
                    type="number"
                    min="0"
                    placeholder={isBulk ? `${bulkTotalPieces} Pcs` : "1"}
                    value={pieces === 0 || pieces === "" || pieces === undefined ? "" : pieces}
                    onChange={(e) => setPieces(e.target.value === "" ? "" : Number(e.target.value))}
                    className="h-9 text-xs font-mono text-center font-bold bg-background"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="font-bold text-xs">Destination Vault</Label>
                  <Select value={warehouse} onValueChange={setWarehouse}>
                    <SelectTrigger className="h-9 text-xs font-bold bg-background">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="HQ Vault">HQ Vault (Central)</SelectItem>
                      <SelectItem value="Showroom">Showroom Display</SelectItem>
                      <SelectItem value="Karigar Vault">Karigar Vault</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Master Summary Card with Tunch-wise Inventory Preview */}
              <div className="bg-gradient-to-r from-emerald-500/15 via-emerald-500/5 to-transparent border-2 border-emerald-400 dark:border-emerald-700/80 rounded-2xl p-4 sm:p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="size-4 text-emerald-600" />
                    <span className="text-xs uppercase font-black text-emerald-950 dark:text-emerald-300">
                      Final Production Settlement & Tunch-Wise Inventory Inward
                    </span>
                  </div>
                  <Badge className="bg-emerald-600 text-white font-bold text-xs">
                    Status: In Stock (Ready for Sale)
                  </Badge>
                </div>

                {/* 3 Karigar Settlements Summary Pills */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                  <div className="bg-white/80 dark:bg-slate-900/80 p-2.5 rounded-xl border border-amber-200">
                    <div className="text-[11px] text-muted-foreground font-semibold">🔨 1st Karigar (Goldsmith)</div>
                    <div className="font-extrabold text-foreground truncate">{karigar1?.name || "K1 (Select)"}</div>
                    <div className="text-xs font-mono font-bold text-amber-700">
                      Credited: {k1FineGoldCredit > 0 ? grams(k1FineGoldCredit) : "0.000 g"} Fine
                    </div>
                  </div>

                  <div className="bg-white/80 dark:bg-slate-900/80 p-2.5 rounded-xl border border-emerald-200">
                    <div className="text-[11px] text-muted-foreground font-semibold">💎 2nd Karigar (Jadau)</div>
                    <div className="font-extrabold text-foreground truncate">{karigar2?.name || "K2 (Select)"}</div>
                    <div className="text-xs font-mono font-bold text-emerald-700">
                      Credited: {extraWeight > 0 ? `+${grams(extraWeight)}` : "0.000 g"} Stone
                    </div>
                  </div>

                  <div className="bg-white/80 dark:bg-slate-900/80 p-2.5 rounded-xl border border-indigo-200">
                    <div className="text-[11px] text-muted-foreground font-semibold">✨ 3rd Karigar (Polish)</div>
                    <div className="font-extrabold text-foreground truncate">{karigar3?.name || "K3 (Select)"}</div>
                    <div className="text-xs font-mono font-bold text-indigo-700">
                      Credited: {k3LeftMg} mg ({grams(k3LeftCredit)}) Left
                    </div>
                  </div>
                </div>

                {/* TUNCH-WISE INVENTORY LOTS PREVIEW */}
                <div className="bg-white dark:bg-slate-950 p-3 rounded-xl border border-border text-xs space-y-2">
                  <div className="flex items-center justify-between font-bold text-foreground">
                    <span className="flex items-center gap-1.5">
                      <PackageCheck className="size-4 text-emerald-600" />
                      <span>Creating Inventory Lots ({isBulk ? `${bulkItems.length} Individual Lots` : "1 Lot"}):</span>
                    </span>
                    <span className="text-[11px] text-muted-foreground font-normal">Vault: <strong>{warehouse}</strong></span>
                  </div>

                  {isBulk ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                      {bulkCalculatedRows.map((r) => (
                        <div key={r.id} className="p-2.5 rounded-lg border border-amber-200 bg-amber-50/40 dark:bg-slate-900/60 text-xs flex items-center justify-between shadow-2xs">
                          <div>
                            <strong className="text-foreground uppercase">{r.itemName}</strong> ({r.stamp})
                            <div className="text-[10px] text-muted-foreground">
                              Final Gross: <strong className="text-foreground">{r.finalInventoryGrossNum.toFixed(3)}g</strong>
                              {r.stoneWeightNum > 0 ? ` (Stones: +${r.stoneWeightNum.toFixed(3)}g | Net: ${r.itemNetGold.toFixed(3)}g)` : ` (Net: ${r.itemNetGold.toFixed(3)}g)`}
                            </div>
                            <div className="text-[10px] text-amber-800 dark:text-amber-300 font-bold">
                              Tunch: {r.effectiveTouch.toFixed(2)}% ({r.tunchNum}% + {r.labWastageNum}% Lab)
                            </div>
                          </div>
                          <div className="text-right font-mono font-black text-amber-900 dark:text-amber-300 text-sm">
                            {r.itemFineGold.toFixed(3)}g Fine
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-[11px] text-muted-foreground">
                      Adding Finished Lot: <strong className="text-foreground">{(itemName || "ITEM").toUpperCase()}</strong> ({stamp}, {k3NewGrossWt > 0 ? grams(k3NewGrossWt) : "0.000g"} Gross, {singleEffectiveTouch > 0 ? `${singleEffectiveTouch}%` : `${singleTch}%`} Tunch, {grams(parseFloat(((Math.max(0, k3NewGrossWt - extraWeight) * (singleEffectiveTouch || singleTch || 84)) / 100).toFixed(3)))} Fine Gold)
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* MODAL FOOTER NAVIGATION */}
        <DialogFooter className="p-4 border-t border-amber-200 dark:border-slate-800 bg-muted/20 flex flex-row items-center justify-between gap-2">
          <div>
            {currentStep > 1 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setCurrentStep((currentStep - 1) as any)}
                className="gap-1 font-bold text-xs"
              >
                <ArrowLeft className="size-3.5" /> Back to Step {currentStep - 1}
              </Button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onOpenChange(false)}
              className="text-xs"
            >
              Cancel
            </Button>

            {currentStep === 1 && (
              <>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={loading || !selectedKarigar1Id || baseWt <= 0}
                  onClick={() => handleSaveToKarigarProfile(1)}
                  className="border-amber-400 bg-amber-50 hover:bg-amber-100 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200 dark:border-amber-700 font-bold gap-1.5 text-xs shadow-sm"
                >
                  <BookmarkCheck className="size-3.5 text-amber-600" /> Save in Karigar Profile (Finish Later)
                </Button>

                <Button
                  type="button"
                  size="sm"
                  disabled={!selectedKarigar1Id || baseWt <= 0}
                  onClick={handleProceedToStep2}
                  className="bg-amber-600 hover:bg-amber-700 text-white font-extrabold gap-1 text-xs shadow-sm"
                >
                  Proceed to Step 2: 2nd Karigar (Jadau) <ArrowRight className="size-3.5" />
                </Button>
              </>
            )}

            {currentStep === 2 && (
              <>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={loading || !selectedKarigar2Id || grossWt <= 0}
                  onClick={() => handleSaveToKarigarProfile(2)}
                  className="border-amber-400 bg-amber-50 hover:bg-amber-100 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200 dark:border-amber-700 font-bold gap-1.5 text-xs shadow-sm"
                >
                  <BookmarkCheck className="size-3.5 text-amber-600" /> Save after Jadau (Polish Later)
                </Button>

                <Button
                  type="button"
                  size="sm"
                  disabled={!selectedKarigar2Id || grossWt <= 0}
                  onClick={handleProceedToStep3}
                  className="bg-amber-600 hover:bg-amber-700 text-white font-extrabold gap-1 text-xs shadow-sm"
                >
                  Proceed to Step 3: 3rd Karigar & Inward <ArrowRight className="size-3.5" />
                </Button>
              </>
            )}

            {currentStep === 3 && (
              <Button
                type="button"
                size="sm"
                disabled={loading || !selectedKarigar3Id || (grossWt <= 0 && baseWt <= 0)}
                onClick={handleCompleteAndInward}
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-black gap-1.5 text-xs shadow-sm"
              >
                <CheckCircle2 className="size-4" /> Save All 3 Khatas & Add to Inventory for Sale
              </Button>
            )}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
