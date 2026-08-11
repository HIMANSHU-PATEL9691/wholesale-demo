import { useState, useEffect } from "react";
import { toast } from "sonner";
import { ShoppingCart, Plus, Truck, Calendar, Scale, ShieldCheck, Gem, FileText, CheckCircle2, Clock, Trash2, Search, Eye, Sparkles, Hammer, Users, ArrowRight, Edit3 } from "lucide-react";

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
import { grams, inr } from "@/lib/erp-data";
import {
  getPurchaseOrdersApi,
  createPurchaseOrderApi,
  updatePurchaseOrderApi,
  deletePurchaseOrderApi,
  getKarigarsApi,
  createJobworkApi,
  getJobworksApi,
} from "@/lib/api";

export function PurchasePage() {
  const [orders, setOrders] = useState<any[]>([]);
  const [karigarList, setKarigarList] = useState<any[]>([]);
  const [jobworkList, setJobworkList] = useState<any[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [purchaseSearchQuery, setPurchaseSearchQuery] = useState("");
  const [selectedPO, setSelectedPO] = useState<any | null>(null);

  // Modal State: Issue Gold from Purchase to 3 Karigars
  const [isIssueModalOpen, setIsIssueModalOpen] = useState(false);
  const [selectedPoForIssue, setSelectedPoForIssue] = useState<any | null>(null);
  const [issueKarigar1Id, setIssueKarigar1Id] = useState("");
  const [issueKarigar2Id, setIssueKarigar2Id] = useState("");
  const [issueKarigar3Id, setIssueKarigar3Id] = useState("");
  const [issueItemName, setIssueItemName] = useState("");
  const [issueTargetPurity, setIssueTargetPurity] = useState("22K (91.6%)");
  const [issueFineGoldWeight, setIssueFineGoldWeight] = useState("");
  const [issueExpectedDate, setIssueExpectedDate] = useState("3 Days");

  // Modal State: Edit Purchase Order
  const [editingPO, setEditingPO] = useState<any | null>(null);
  const [editSupplier, setEditSupplier] = useState("");
  const [editDate, setEditDate] = useState("");
  const [editMetal, setEditMetal] = useState("");
  const [editGrossWt, setEditGrossWt] = useState("");
  const [editStoneWt, setEditStoneWt] = useState("");
  const [editDiamondCarat, setEditDiamondCarat] = useState("");
  const [editNetWt, setEditNetWt] = useState("");
  const [editTouch, setEditTouch] = useState("91.6");
  const [editRate, setEditRate] = useState("");
  const [editMaking, setEditMaking] = useState("");
  const [editHuid, setEditHuid] = useState("");
  const [editAmount, setEditAmount] = useState("");
  const [editStatus, setEditStatus] = useState("Pending");

  const calcEditNetWeight = (g: string, s: string, d: string) => {
    const gross = parseFloat(g) || 0;
    const stone = parseFloat(s) || 0;
    const diamondCt = parseFloat(d) || 0;
    const diamondGrams = diamondCt * 0.2;
    const net = Math.max(0, gross - stone - diamondGrams);
    return net > 0 ? net.toFixed(3) : "";
  };

  const handleEditGrossChange = (val: string) => {
    setEditGrossWt(val);
    const net = calcEditNetWeight(val, editStoneWt, editDiamondCarat);
    if (net) setEditNetWt(net);
  };

  const handleEditStoneChange = (val: string) => {
    setEditStoneWt(val);
    const net = calcEditNetWeight(editGrossWt, val, editDiamondCarat);
    if (net) setEditNetWt(net);
  };

  const handleEditDiamondChange = (val: string) => {
    setEditDiamondCarat(val);
    const net = calcEditNetWeight(editGrossWt, editStoneWt, val);
    if (net) setEditNetWt(net);
  };

  const handleOpenEditModal = (po: any) => {
    setEditingPO(po);
    setEditSupplier(po.supplier || "");
    setEditDate(po.date || "");
    setEditMetal(po.metal || "");
    setEditGrossWt(po.grossWeight !== undefined ? String(po.grossWeight) : String(po.weight || ""));
    setEditStoneWt(po.lessWeight !== undefined ? String(po.lessWeight) : "0");
    setEditDiamondCarat(po.diamondCarat !== undefined ? String(po.diamondCarat) : "0");
    setEditNetWt(String(po.weight || ""));
    setEditTouch(po.purity !== undefined ? String(po.purity) : "91.6");
    setEditRate(po.metalRate !== undefined ? String(po.metalRate) : "");
    setEditMaking(po.makingRate !== undefined ? String(po.makingRate) : "");
    setEditHuid(po.huidCharge !== undefined ? String(po.huidCharge) : "");
    setEditAmount(po.amount !== undefined ? String(po.amount) : "");
    setEditStatus(po.status || "Pending");
  };

  const handleSaveEditPO = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPO) return;

    const netW = parseFloat(editNetWt) || parseFloat(editGrossWt) || 0;
    if (netW <= 0) {
      toast.error("Please enter valid Net Weight");
      return;
    }

    const touchVal = parseFloat(editTouch) || 91.6;
    const fineW = Number((netW * (touchVal / 100)).toFixed(3));
    const rate = parseFloat(editRate) || 0;
    const making = parseFloat(editMaking) || 0;
    const huid = parseFloat(editHuid) || 0;

    const calcTotal = Math.round(netW * rate + netW * making + huid);
    const finalTotal = parseFloat(editAmount) > 0 ? parseFloat(editAmount) : calcTotal;

    const id = editingPO._id || editingPO.no;
    const updatedData = {
      ...editingPO,
      supplier: editSupplier,
      date: editDate,
      metal: editMetal,
      weight: netW,
      grossWeight: parseFloat(editGrossWt) || netW,
      lessWeight: parseFloat(editStoneWt) || 0,
      diamondCarat: parseFloat(editDiamondCarat) || 0,
      fineGoldWeight: fineW,
      remainingWeight: fineW - (editingPO.issuedWeight || 0),
      purity: touchVal,
      metalRate: rate,
      makingRate: making,
      huidCharge: huid,
      amount: finalTotal,
      status: editStatus,
    };

    try {
      await updatePurchaseOrderApi(id, updatedData);
      setOrders((prev) => prev.map((item) => ((item._id || item.no) === id ? updatedData : item)));
      setEditingPO(null);
      toast.success(`Purchase Order ${editingPO.no} updated successfully!`);
    } catch (error) {
      toast.error("Failed to update Purchase Order");
    }
  };

  const loadData = async () => {
    const [pData, kData, jData] = await Promise.all([
      getPurchaseOrdersApi(),
      getKarigarsApi(),
      getJobworksApi(),
    ]);
    if (pData) setOrders(pData);
    if (kData) setKarigarList(kData);
    if (jData) setJobworkList(jData);
  };

  useEffect(() => {
    loadData();
  }, []);

  // Form State for Jewellery Wholesaler PO
  const [docType, setDocType] = useState("Manufactured Ornaments");
  const [supplierName, setSupplierName] = useState("Kalyan Bullion Refinery");
  const [poDate, setPoDate] = useState(new Date().toISOString().split("T")[0]);
  const [poStartDate, setPoStartDate] = useState("");
  const [poEndDate, setPoEndDate] = useState("");
  const [metalGrade, setMetalGrade] = useState("Gold 22K (91.60% Touch)");
  const [itemCategory, setItemCategory] = useState("");
  const [poStatus, setPoStatus] = useState("Pending");

  // Weight Breakdown
  const [grossWt, setGrossWt] = useState("");
  const [stoneWt, setStoneWt] = useState("");
  const [diamondCt, setDiamondCt] = useState("");
  const [netWtInput, setNetWtInput] = useState("");
  const [touchPct, setTouchPct] = useState("91.6");

  // Pricing & Settlement
  const [metalRate, setMetalRate] = useState(""); // ₹/g
  const [makingRate, setMakingRate] = useState(""); // ₹/g
  const [huidFee, setHuidFee] = useState("");
  const [totalAmountInput, setTotalAmountInput] = useState("");
  const [settlementMode, setSettlementMode] = useState("Cash / Bank Ledger");
  const [creditTerms, setCreditTerms] = useState("Net 15 Days");
  const [targetVault, setTargetVault] = useState("HQ Vault (Rajkot)");

  const isFineGoldPurchase =
    docType === "Pure Bullion Fine Bar" ||
    metalGrade.includes("24K") ||
    metalGrade.includes("99.9");

  const calcNetWeight = (gVal: string, sVal: string, dVal: string) => {
    const g = Number(gVal) || 0;
    const s = Number(sVal) || 0;
    const dGrams = (Number(dVal) || 0) * 0.2; // 1 Carat = 0.2 Grams
    const net = Math.max(0, g - s - dGrams);
    return net > 0 ? String(Number(net.toFixed(3))) : "";
  };

  const handleGrossChange = (val: string) => {
    setGrossWt(val);
    setNetWtInput(calcNetWeight(val, stoneWt, diamondCt));
  };

  const handleStoneChange = (val: string) => {
    setStoneWt(val);
    setNetWtInput(calcNetWeight(grossWt, val, diamondCt));
  };

  const handleDiamondChange = (val: string) => {
    setDiamondCt(val);
    setNetWtInput(calcNetWeight(grossWt, stoneWt, val));
  };

  const handleDocTypeChange = (val: string) => {
    setDocType(val);
    if (val === "Pure Bullion Fine Bar") {
      setMetalGrade("Gold 24K (99.90% Touch)");
      setTouchPct("99.9");
      setMakingRate("0");
      setHuidFee("0");
      setStoneWt("0");
      setDiamondCt("0");
      setNetWtInput(calcNetWeight(grossWt, "0", "0"));
      if (!itemCategory) setItemCategory("Pure Fine Gold 999.9 Bar");
    }
  };

  // Calculations
  const calculatedNet = (() => {
    const g = Number(grossWt) || 0;
    const s = Number(stoneWt) || 0;
    const dGrams = (Number(diamondCt) || 0) * 0.2;
    return Math.max(0, g - s - dGrams);
  })();

  const effectiveNet = Number(netWtInput) > 0 ? Number(netWtInput) : calculatedNet;
  const fineGoldWt = (effectiveNet * (Number(touchPct) || (isFineGoldPurchase ? 99.9 : 91.6))) / 100;

  const baseMetalVal = isFineGoldPurchase ? fineGoldWt * (Number(metalRate) || 9021) : effectiveNet * (Number(metalRate) || 9021);
  const totalMakingVal = isFineGoldPurchase ? 0 : effectiveNet * (Number(makingRate) || 0);
  const calculatedTotal = Math.round(baseMetalVal + totalMakingVal);

  const effectiveTotal = Number(totalAmountInput) > 0 ? Number(totalAmountInput) : calculatedTotal;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveNet || effectiveNet <= 0) {
      toast.error("Please enter valid Net Weight");
      return;
    }

    const poNo = `PUR-${String(orders.length + 1).padStart(3, "0")}`;

    const newPO = {
      no: poNo,
      date: poDate || new Date().toISOString().split("T")[0],
      supplier: supplierName,
      metal: isFineGoldPurchase
        ? `Fine Gold 999.9 (${itemCategory || "Pure Bullion Bar"})`
        : `${metalGrade.split(" ")[0]} ${metalGrade.split(" ")[1]} ${itemCategory}`,
      weight: effectiveNet,
      fineGoldWeight: fineGoldWt,
      issuedWeight: 0,
      remainingWeight: fineGoldWt,
      amount: effectiveTotal,
      stage: poStatus === "Approved" ? "Received" : "Approval",
      status: poStatus,
      jobworkRefs: [],
    };

    const saved = await createPurchaseOrderApi(newPO);
    const addedItem = saved || newPO;
    setOrders([addedItem, ...orders]);

    toast.success(
      `Wholesale PO "${poNo}" generated for ${supplierName}! Net: ${grams(effectiveNet)}, Fine: ${grams(fineGoldWt)}, Total: ${inr(effectiveTotal)}`
    );

    // Reset Form
    setItemCategory("");
    setGrossWt("1500.00");
    setNetWtInput("");
    setTotalAmountInput("");
    setPoStatus("Pending");
    setIsOpen(false);
  };

  const handleOpenIssueModal = (po: any) => {
    setSelectedPoForIssue(po);
    const fineWt = po.fineGoldWeight || po.weight || 0;
    const remaining = po.remainingWeight !== undefined ? po.remainingWeight : fineWt;
    setIssueFineGoldWeight(String(remaining));
    setIssueItemName(po.metal || "22K Designer Jewellery");
    if (karigarList.length > 0) {
      setIssueKarigar1Id(karigarList[0]._id || karigarList[0].code);
      if (karigarList.length > 1) setIssueKarigar2Id(karigarList[1]._id || karigarList[1].code);
      if (karigarList.length > 2) setIssueKarigar3Id(karigarList[2]._id || karigarList[2].code);
    }
    setIsIssueModalOpen(true);
  };

  const handleIssueGoldToKarigars = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPoForIssue) return;
    if (!issueKarigar1Id) {
      toast.error("Please select at least Primary Karigar 1");
      return;
    }
    const fineVal = parseFloat(issueFineGoldWeight);
    if (!fineVal || fineVal <= 0) {
      toast.error("Please enter valid Fine Gold weight to issue");
      return;
    }

    const k1 = karigarList.find((k) => (k._id || k.code) === issueKarigar1Id);
    const k2 = karigarList.find((k) => (k._id || k.code) === issueKarigar2Id);
    const k3 = karigarList.find((k) => (k._id || k.code) === issueKarigar3Id);

    const nextJobNo = `JOB-${String(jobworkList.length + 1).padStart(3, "0")}`;
    const newJobwork = {
      jobNo: nextJobNo,
      karigarId: k1 ? (k1._id || k1.code) : issueKarigar1Id,
      karigarName: k1 ? k1.name : "Karigar 1",
      karigar1Role: "Casting & Moulding",
      karigar2Id: k2 ? (k2._id || k2.code) : "",
      karigar2Name: k2 ? k2.name : "",
      karigar2Role: k2 ? "Setting & Stone Work" : "",
      karigar3Id: k3 ? (k3._id || k3.code) : "",
      karigar3Name: k3 ? k3.name : "",
      karigar3Role: k3 ? "Polishing & Hallmarking" : "",
      purchaseRefNo: selectedPoForIssue.no,
      targetPurity: issueTargetPurity,
      itemName: issueItemName || "22K Jewellery",
      fineGoldIssued: fineVal,
      issueDate: new Date().toLocaleDateString("en-GB"),
      expectedDate: issueExpectedDate || "3 Days",
      status: "Issued / In Production",
    };

    await createJobworkApi(newJobwork);

    // Update Purchase Order issued & remaining weight
    const currentIssued = selectedPoForIssue.issuedWeight || 0;
    const totalFine = selectedPoForIssue.fineGoldWeight || selectedPoForIssue.weight || 0;
    const newIssued = currentIssued + fineVal;
    const newRemaining = Math.max(0, totalFine - newIssued);

    const updatedPoData = {
      ...selectedPoForIssue,
      issuedWeight: newIssued,
      remainingWeight: newRemaining,
      jobworkRefs: [...(selectedPoForIssue.jobworkRefs || []), nextJobNo],
    };

    const poId = selectedPoForIssue._id || selectedPoForIssue.no;
    await updatePurchaseOrderApi(poId, updatedPoData);

    setOrders((prev) =>
      prev.map((o) => ((o._id || o.no) === poId ? updatedPoData : o))
    );

    const karigarNames = [k1?.name, k2?.name, k3?.name].filter(Boolean).join(", ");
    toast.success(
      `Gold (${fineVal}g) from ${selectedPoForIssue.no} issued to 3 Karigars (${karigarNames}) under Job ${nextJobNo}!`
    );

    setIsIssueModalOpen(false);
    setSelectedPoForIssue(null);
  };

  const handleUpdateStatus = async (po: any, newStatus: string) => {
    const id = po._id || po.no;
    await updatePurchaseOrderApi(id, { ...po, status: newStatus });
    setOrders((prev) =>
      prev.map((o) => ((o._id || o.no) === id ? { ...o, status: newStatus } : o))
    );
    if (selectedPO && (selectedPO._id || selectedPO.no) === id) {
      setSelectedPO({ ...selectedPO, status: newStatus });
    }
    toast.success(`Purchase Order ${po.no} status updated to "${newStatus}"`);
  };

  const handleDeletePO = async (po: any) => {
    if (!confirm(`Are you sure you want to delete purchase order ${po.no}?`)) return;
    const id = po._id || po.no;
    await deletePurchaseOrderApi(id);
    setOrders((prev) => prev.filter((p) => (p._id || p.no) !== id));
    toast.success(`Purchase Order ${po.no} deleted successfully`);
  };

  // Filter Purchase Orders
  const filteredOrders = orders.filter((o) => {
    if (purchaseSearchQuery.trim()) {
      const q = purchaseSearchQuery.toLowerCase();
      const matchesSearch =
        (o.no && o.no.toLowerCase().includes(q)) ||
        (o.supplier && o.supplier.toLowerCase().includes(q)) ||
        (o.metal && o.metal.toLowerCase().includes(q)) ||
        (o.status && o.status.toLowerCase().includes(q));
      if (!matchesSearch) return false;
    }

    if (o.date) {
      let dIso = o.date;
      if (dIso.includes("/")) {
        const parts = dIso.split("/");
        if (parts.length === 3 && parts[2].length === 4) {
          dIso = `${parts[2]}-${parts[1].padStart(2, "0")}-${parts[0].padStart(2, "0")}`;
        }
      }
      if (poStartDate && dIso < poStartDate) return false;
      if (poEndDate && dIso > poEndDate) return false;
    }

    return true;
  });

  const totalProcurement = orders.reduce((s, o) => s + (o.amount || 0), 0);
  const totalWeight = orders.reduce((s, o) => s + (o.weight || 0), 0);
  const pendingInwardCount = orders.filter((o) => o.status === "Pending" || o.status === "Draft").length;

  return (
    <div className="mx-auto max-w-[1600px] space-y-6">
      <PageHeader
        eyebrow="Procurement"
        title="Purchase Orders & Metal Inward"
        description="Raise B2B wholesale purchase orders for Hallmarked Gold 24K/22K, Silver Bars, and Ornaments from Bullion Refineries."
        actions={
          <Button
            size="sm"
            onClick={() => setIsOpen(true)}
            className="gap-1.5 shadow-2xs font-semibold bg-amber-600 hover:bg-amber-700 text-white"
          >
            <Plus className="size-4" />
            Raise Wholesale Purchase Order
          </Button>
        }
      />

      <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Procurement Value" value={inr(totalProcurement)} sub="total PO value" tone="gold" icon={ShoppingCart} />
        <StatCard label="Metal Weight" value={grams(totalWeight)} sub="purchased metal" tone="gold" icon={Scale} />
        <StatCard label="Total POs" value={String(orders.length)} sub="active orders" icon={FileText} />
        <StatCard label="Pending Inward" value={String(pendingInwardCount)} sub="in-transit shipments" tone="silver" icon={Truck} />
      </div>

      <Tabs defaultValue="orders" className="w-full">
        <TabsList className="bg-muted/50 p-1 border border-border/60">
          <TabsTrigger value="orders" className="text-xs font-semibold">
            Purchase Orders ({orders.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="orders" className="mt-4">
          <Panel
            title="Recent Purchase Orders"
            subtitle="Click on any order to view detailed items, issue gold to 3 Karigars, or update status."
          >
            {/* Live Search & Date Range Bar for Purchase Orders */}
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div className="flex flex-wrap items-center gap-3">
                <div className="relative w-full sm:w-72">
                  <Search className="size-4 absolute left-3 top-2.5 text-muted-foreground" />
                  <Input
                    placeholder="Search by PO no, supplier, metal..."
                    value={purchaseSearchQuery}
                    onChange={(e) => setPurchaseSearchQuery(e.target.value)}
                    className="pl-9 h-9 text-xs bg-background border-border/80 shadow-2xs focus-visible:ring-amber-500"
                  />
                </div>
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground font-medium">
                  <Calendar className="size-3.5 text-amber-600 shrink-0" />
                  <span>From:</span>
                  <Input
                    type="date"
                    value={poStartDate}
                    onChange={(e) => setPoStartDate(e.target.value)}
                    className="h-9 text-xs w-36 bg-background border-border/80 rounded-lg cursor-pointer"
                  />
                </div>
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground font-medium">
                  <span>To:</span>
                  <Input
                    type="date"
                    value={poEndDate}
                    onChange={(e) => setPoEndDate(e.target.value)}
                    className="h-9 text-xs w-36 bg-background border-border/80 rounded-lg cursor-pointer"
                  />
                </div>
                {(poStartDate || poEndDate) && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => { setPoStartDate(""); setPoEndDate(""); }}
                    className="h-9 text-xs text-amber-700 hover:text-amber-900 font-semibold"
                  >
                    Clear Dates
                  </Button>
                )}
              </div>
              <div className="text-xs text-muted-foreground font-medium">
                Showing <strong className="text-foreground">{filteredOrders.length}</strong> of {orders.length} orders
              </div>
            </div>

            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>PO #</TableHead>
                  <TableHead>Supplier</TableHead>
                  <TableHead>Metal / Specification</TableHead>
                  <TableHead className="text-right">Net Wt</TableHead>
                  <TableHead className="text-right">Fine Wt</TableHead>
                  <TableHead className="text-right">Available Gold</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredOrders.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={9} className="text-center py-8 text-muted-foreground">
                      No matching purchase orders found.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredOrders.map((po) => {
                    const fineWt = po.fineGoldWeight || po.weight || 0;
                    const remaining = po.remainingWeight !== undefined ? po.remainingWeight : fineWt;
                    const issued = po.issuedWeight || 0;
                    return (
                      <TableRow key={po._id || po.no}>
                        <TableCell className="num font-semibold">{po.no}</TableCell>
                        <TableCell className="font-medium">{po.supplier}</TableCell>
                        <TableCell>{po.metal}</TableCell>
                        <TableCell className="num text-right">{grams(po.weight)}</TableCell>
                        <TableCell className="num text-right font-medium">{grams(fineWt)}</TableCell>
                        <TableCell className="num text-right">
                          <span className={`font-bold ${remaining > 0 ? "text-emerald-700 dark:text-emerald-400" : "text-muted-foreground"}`}>
                            {grams(remaining)}
                          </span>
                        </TableCell>
                        <TableCell className="num text-right font-bold text-amber-700">{inr(po.amount)}</TableCell>
                        <TableCell>
                          <Select value={po.status || "Pending"} onValueChange={(val) => handleUpdateStatus(po, val)}>
                            <SelectTrigger className="h-7 text-xs border-0 bg-transparent p-0 w-auto shadow-none focus:ring-0 focus:outline-hidden">
                              <SelectValue>
                                <StatusPill status={po.status} />
                              </SelectValue>
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="Approved">Approved</SelectItem>
                              <SelectItem value="Pending">Pending</SelectItem>
                              <SelectItem value="Received">Received</SelectItem>
                              <SelectItem value="Completed">Completed</SelectItem>
                            </SelectContent>
                          </Select>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1">
                            {remaining > 0 && (
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 text-xs font-semibold gap-1 text-amber-800 dark:text-amber-300 border-amber-300 bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/60"
                                onClick={() => handleOpenIssueModal(po)}
                              >
                                <Sparkles className="size-3.5 text-amber-600" /> Issue to Karigars
                              </Button>
                            )}
                            <Button size="sm" variant="ghost" className="h-7 text-xs font-semibold gap-1" onClick={() => setSelectedPO(po)}>
                              <Eye className="size-3.5 text-amber-600" /> View
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 text-xs font-semibold gap-1 text-blue-700 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/50"
                              onClick={() => handleOpenEditModal(po)}
                              title="Edit Purchase Order"
                            >
                              <Edit3 className="size-3.5" /> Edit
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              className="size-7 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                              onClick={() => handleDeletePO(po)}
                              title="Delete PO"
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
          </Panel>
        </TabsContent>
      </Tabs>

      {/* View PO Details Modal */}
      <Dialog open={Boolean(selectedPO)} onOpenChange={(open) => !open && setSelectedPO(null)}>
        {selectedPO && (
          <DialogContent className="sm:max-w-md border-amber-500/30 shadow-2xl rounded-2xl">
            <DialogHeader className="border-b border-border pb-3">
              <DialogTitle className="flex items-center justify-between text-base font-bold">
                <span>Purchase Order Details — {selectedPO.no}</span>
                <StatusPill status={selectedPO.status} />
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                Supplier B2B Procurement Voucher & Metal Inward Status
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3 py-3 text-xs">
              <div className="grid grid-cols-2 gap-2 bg-muted/40 p-3 rounded-xl border border-border/80">
                <div>
                  <p className="text-[11px] text-muted-foreground font-medium">Supplier Ref</p>
                  <p className="font-bold text-foreground">{selectedPO.supplier}</p>
                </div>
                <div>
                  <p className="text-[11px] text-muted-foreground font-medium">PO Date</p>
                  <p className="font-bold text-foreground">{selectedPO.date}</p>
                </div>
                <div>
                  <p className="text-[11px] text-muted-foreground font-medium">Metal Specification</p>
                  <p className="font-bold text-foreground">{selectedPO.metal}</p>
                </div>
                <div>
                  <p className="text-[11px] text-muted-foreground font-medium">Net Weight</p>
                  <p className="font-bold text-amber-700 dark:text-amber-300">{grams(selectedPO.weight)}</p>
                </div>
                <div>
                  <p className="text-[11px] text-muted-foreground font-medium">Fine Gold Weight</p>
                  <p className="font-bold text-amber-700 dark:text-amber-300">{grams(selectedPO.fineGoldWeight || selectedPO.weight)}</p>
                </div>
                <div>
                  <p className="text-[11px] text-muted-foreground font-medium">Total Amount</p>
                  <p className="font-bold text-emerald-600 text-sm">{inr(selectedPO.amount)}</p>
                </div>
              </div>

              <div className="grid gap-1.5 pt-2">
                <Label className="font-semibold text-foreground">Update PO Status</Label>
                <Select value={selectedPO.status || "Pending"} onValueChange={(val) => handleUpdateStatus(selectedPO, val)}>
                  <SelectTrigger className="h-9 bg-background text-xs font-semibold rounded-lg">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Approved">Approved (Ready for Inward)</SelectItem>
                    <SelectItem value="Pending">Pending (Awaiting Refinery Dispatch)</SelectItem>
                    <SelectItem value="Received">Received (In HQ Vault)</SelectItem>
                    <SelectItem value="Completed">Completed (Settled)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <DialogFooter className="border-t border-border pt-3 flex justify-between items-center w-full">
              <Button
                size="sm"
                variant="outline"
                className="gap-1 border-blue-300 text-blue-700 hover:bg-blue-50 dark:text-blue-300 dark:hover:bg-blue-950"
                onClick={() => {
                  const target = selectedPO;
                  setSelectedPO(null);
                  handleOpenEditModal(target);
                }}
              >
                <Edit3 className="size-3.5" /> Edit Order
              </Button>
              <Button size="sm" variant="outline" onClick={() => setSelectedPO(null)}>
                Close
              </Button>
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>

      {/* Edit Purchase Order Modal Form */}
      <Dialog open={Boolean(editingPO)} onOpenChange={(open) => !open && setEditingPO(null)}>
        {editingPO && (
          <DialogContent className="sm:max-w-2xl border-blue-500/30 shadow-2xl max-h-[90vh] overflow-y-auto">
            <form onSubmit={handleSaveEditPO}>
              <DialogHeader className="border-b border-border pb-3">
                <DialogTitle className="flex items-center gap-2 text-lg font-bold text-foreground">
                  <Edit3 className="size-5 text-blue-600 dark:text-blue-400" />
                  Edit Purchase Order — {editingPO.no}
                </DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground">
                  Update supplier, weights, rates, charges, and status for Purchase Order {editingPO.no}.
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4 py-3 text-xs">
                {/* Supplier & Date */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="grid gap-1">
                    <Label className="font-semibold text-foreground">Supplier Name *</Label>
                    <Input
                      placeholder="e.g. Kalyan Bullion Refinery"
                      value={editSupplier}
                      onChange={(e) => setEditSupplier(e.target.value)}
                      className="bg-background font-medium"
                      required
                    />
                  </div>
                  <div className="grid gap-1">
                    <Label className="font-semibold text-foreground">PO Date *</Label>
                    <Input
                      type="date"
                      value={editDate}
                      onChange={(e) => setEditDate(e.target.value)}
                      className="bg-background"
                      required
                    />
                  </div>
                </div>

                {/* Metal & Status */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="grid gap-1">
                    <Label className="font-semibold text-foreground">Metal / Specification *</Label>
                    <Input
                      placeholder="e.g. Fine Gold 999.9 (Pure Bullion Bar)"
                      value={editMetal}
                      onChange={(e) => setEditMetal(e.target.value)}
                      className="bg-background font-medium"
                      required
                    />
                  </div>
                  <div className="grid gap-1">
                    <Label className="font-semibold text-foreground">Order Status</Label>
                    <Select value={editStatus} onValueChange={setEditStatus}>
                      <SelectTrigger className="bg-background">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Approved">Approved (Ready for Inward)</SelectItem>
                        <SelectItem value="Pending">Pending (Awaiting Dispatch)</SelectItem>
                        <SelectItem value="Received">Received (In HQ Vault)</SelectItem>
                        <SelectItem value="Completed">Completed (Settled)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {/* Weight Breakdown */}
                <div className="rounded-xl border border-border/80 bg-muted/30 p-3 space-y-3">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-blue-700 dark:text-blue-300 flex items-center gap-1.5">
                    <Scale className="size-3.5" /> Weight & Purity Calculations
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div className="grid gap-1">
                      <Label className="text-[11px] text-foreground font-semibold">Gross Wt (g)</Label>
                      <Input
                        type="number"
                        step="0.001"
                        placeholder="0.000"
                        value={editGrossWt}
                        onChange={(e) => handleEditGrossChange(e.target.value)}
                        className="bg-background"
                      />
                    </div>
                    <div className="grid gap-1">
                      <Label className="text-[11px] text-foreground font-semibold">Stone Wt (g)</Label>
                      <Input
                        type="number"
                        step="0.001"
                        placeholder="0.000"
                        value={editStoneWt}
                        onChange={(e) => handleEditStoneChange(e.target.value)}
                        className="bg-background text-rose-600 dark:text-rose-400 font-medium"
                      />
                    </div>
                    <div className="grid gap-1">
                      <Label className="text-[11px] text-foreground font-semibold">Diamond (Ct)</Label>
                      <Input
                        type="number"
                        step="0.01"
                        placeholder="0.00"
                        value={editDiamondCarat}
                        onChange={(e) => handleEditDiamondChange(e.target.value)}
                        className="bg-background text-cyan-600 dark:text-cyan-400 font-medium"
                      />
                    </div>
                    <div className="grid gap-1">
                      <Label className="text-[11px] text-foreground font-semibold">Net Weight (g) *</Label>
                      <Input
                        type="number"
                        step="0.001"
                        placeholder="0.000"
                        value={editNetWt}
                        onChange={(e) => setEditNetWt(e.target.value)}
                        className="bg-background font-bold text-amber-700 dark:text-amber-300 border-amber-300"
                        required
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div className="grid gap-1">
                      <Label className="text-[11px] text-foreground font-semibold">Touch / Purity (%)</Label>
                      <Input
                        type="number"
                        step="0.01"
                        placeholder="91.6"
                        value={editTouch}
                        onChange={(e) => setEditTouch(e.target.value)}
                        className="bg-background"
                      />
                    </div>
                    <div className="grid gap-1">
                      <Label className="text-[11px] text-muted-foreground font-semibold">Calculated Fine Gold (g)</Label>
                      <Input
                        readOnly
                        value={grams((parseFloat(editNetWt) || 0) * ((parseFloat(editTouch) || 91.6) / 100))}
                        className="bg-muted font-bold text-amber-800 dark:text-amber-200 cursor-not-allowed"
                      />
                    </div>
                  </div>
                </div>

                {/* Financial Rates & Total Amount */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div className="grid gap-1">
                    <Label className="text-[11px] font-semibold text-foreground">Metal Rate (₹/g)</Label>
                    <Input
                      type="number"
                      placeholder="9840"
                      value={editRate}
                      onChange={(e) => setEditRate(e.target.value)}
                      className="bg-background"
                    />
                  </div>
                  <div className="grid gap-1">
                    <Label className="text-[11px] font-semibold text-foreground">Making (₹/g)</Label>
                    <Input
                      type="number"
                      placeholder="150"
                      value={editMaking}
                      onChange={(e) => setEditMaking(e.target.value)}
                      className="bg-background"
                    />
                  </div>
                  <div className="grid gap-1">
                    <Label className="text-[11px] font-semibold text-foreground">HUID Fee (₹)</Label>
                    <Input
                      type="number"
                      placeholder="60"
                      value={editHuid}
                      onChange={(e) => setEditHuid(e.target.value)}
                      className="bg-background"
                    />
                  </div>
                  <div className="grid gap-1">
                    <Label className="text-[11px] font-semibold text-foreground">Total PO Amount (₹)</Label>
                    <Input
                      type="number"
                      placeholder="Override Total"
                      value={editAmount}
                      onChange={(e) => setEditAmount(e.target.value)}
                      className="bg-background font-bold text-emerald-600 dark:text-emerald-400"
                    />
                  </div>
                </div>
              </div>

              <DialogFooter className="border-t border-border pt-3 flex justify-end gap-2">
                <Button size="sm" type="button" variant="outline" onClick={() => setEditingPO(null)}>
                  Cancel
                </Button>
                <Button size="sm" type="submit" className="bg-blue-600 hover:bg-blue-700 text-white font-semibold gap-1">
                  <CheckCircle2 className="size-4" /> Save Changes
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        )}
      </Dialog>

      {/* New Purchase Order Modal Form */}
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="sm:max-w-2xl border-amber-200/40 shadow-xl max-h-[90vh] overflow-y-auto">
          <form onSubmit={handleSave}>
            <DialogHeader className="border-b border-border pb-3">
              <DialogTitle className="flex items-center gap-2 text-base font-semibold">
                <div className="flex size-7 items-center justify-center rounded-md bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300">
                  <ShoppingCart className="size-4" />
                </div>
                Raise B2B Wholesale Purchase Order
              </DialogTitle>
              <DialogDescription className="text-xs">
                Issue a gold bar / ornament purchase order to Bullion Refineries or Wholesalers.
              </DialogDescription>
            </DialogHeader>

            <div className="grid gap-4 py-4 text-xs">
              {/* Document Type & Supplier */}
              <div className="rounded-lg border border-border/80 bg-muted/20 p-3 space-y-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Document Type & Vendor</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="grid gap-1.5">
                    <Label htmlFor="po-doctype" className="font-semibold text-foreground">Purchase Type</Label>
                    <Select value={docType} onValueChange={handleDocTypeChange}>
                      <SelectTrigger className="w-full truncate bg-background">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Pure Bullion Fine Bar">Pure Bullion Fine Bar (24K 999.9)</SelectItem>
                        <SelectItem value="Manufactured Ornaments">Manufactured B2B Ornaments (22K/18K)</SelectItem>
                        <SelectItem value="Silver Bullion & Items">Sterling Silver Bars & Articles (925/999)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="grid gap-1.5">
                    <Label htmlFor="po-supplier" className="font-semibold text-foreground">
                      Refinery / Supplier Name <span className="text-amber-500 font-bold">*</span>
                    </Label>
                    <Select value={supplierName} onValueChange={setSupplierName}>
                      <SelectTrigger className="w-full truncate bg-background">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Kalyan Bullion Refinery">Kalyan Bullion Refinery (Surat)</SelectItem>
                        <SelectItem value="Surat Diamond Syndicate">Surat Diamond Syndicate</SelectItem>
                        <SelectItem value="Rajhans Silver Works">Rajhans Silver Works (Ahmedabad)</SelectItem>
                        <SelectItem value="Meena Manufacturing">Meena Manufacturing (Rajkot)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="grid gap-1.5">
                    <Label htmlFor="po-date" className="font-semibold text-foreground">PO Issue Date</Label>
                    <Input
                      id="po-date"
                      type="date"
                      value={poDate}
                      onChange={(e) => setPoDate(e.target.value)}
                      className="bg-background cursor-pointer"
                    />
                  </div>

                  <div className="grid gap-1.5">
                    <Label htmlFor="po-status" className="font-semibold text-foreground">Initial Order Status</Label>
                    <Select value={poStatus} onValueChange={setPoStatus}>
                      <SelectTrigger className="w-full truncate bg-background">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Approved">Approved (Ready for Inward)</SelectItem>
                        <SelectItem value="Pending">Pending (In-transit / Approval)</SelectItem>
                        <SelectItem value="Received">Received (In HQ Vault)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>

              {/* Item & Purity Specs */}
              <div className="rounded-lg border border-border/80 bg-muted/20 p-3 space-y-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Metal Grade & Specification</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="grid gap-1.5">
                    <Label htmlFor="po-grade" className="font-semibold text-foreground">Metal Grade & Purity</Label>
                    <Select value={metalGrade} onValueChange={setMetalGrade}>
                      <SelectTrigger className="w-full truncate bg-background">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Gold 24K (99.90% Touch)">Gold 24K (99.90% Touch Pure Fine)</SelectItem>
                        <SelectItem value="Gold 22K (91.60% Touch)">Gold 22K (91.60% BIS Hallmarked)</SelectItem>
                        <SelectItem value="Gold 18K (75.00% Touch)">Gold 18K (75.00% Diamond Mount)</SelectItem>
                        <SelectItem value="Silver 999 (99.90% Touch)">Silver 999 (99.90% Pure Bar)</SelectItem>
                        <SelectItem value="Silver 925 (92.50% Touch)">Silver 925 Sterling</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="grid gap-1.5">
                    <Label htmlFor="po-category" className="font-semibold text-foreground">Item Description / Lot Category</Label>
                    <Input
                      id="po-category"
                      placeholder="e.g. 100g Fine Bar or 22K Antique Bangles"
                      value={itemCategory}
                      onChange={(e) => setItemCategory(e.target.value)}
                      className="bg-background font-medium"
                    />
                  </div>
                </div>
              </div>

              {/* Weight Breakdown */}
              <div className="rounded-lg border border-border/80 bg-muted/20 p-3 space-y-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Weight & Tunch Breakdown</p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="grid gap-1.5">
                    <Label htmlFor="po-gross" className="font-semibold text-foreground">Gross Wt (g)</Label>
                    <Input
                      id="po-gross"
                      type="number"
                      placeholder="100.00"
                      value={grossWt}
                      onChange={(e) => handleGrossChange(e.target.value)}
                      className="bg-background font-semibold"
                    />
                  </div>

                  <div className="grid gap-1.5">
                    <Label htmlFor="po-stone" className="font-semibold text-foreground">Stone Wt (g)</Label>
                    <Input
                      id="po-stone"
                      type="number"
                      placeholder="0.00"
                      value={stoneWt}
                      onChange={(e) => handleStoneChange(e.target.value)}
                      className="bg-background font-semibold"
                    />
                  </div>

                  <div className="grid gap-1.5">
                    <Label htmlFor="po-diamond" className="font-semibold text-foreground">Diamond (Carat)</Label>
                    <Input
                      id="po-diamond"
                      type="number"
                      placeholder="0.00"
                      value={diamondCt}
                      onChange={(e) => handleDiamondChange(e.target.value)}
                      className="bg-background font-semibold"
                    />
                  </div>

                  <div className="grid gap-1.5">
                    <Label htmlFor="po-net" className="font-semibold text-foreground">Net Weight (g) *</Label>
                    <Input
                      id="po-net"
                      type="number"
                      placeholder={calculatedNet ? calculatedNet.toFixed(2) : "100.00"}
                      value={netWtInput}
                      onChange={(e) => setNetWtInput(e.target.value)}
                      className="bg-background font-bold text-amber-700"
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div className="grid gap-1.5">
                    <Label htmlFor="po-touch" className="font-semibold text-foreground">Touch / Purity %</Label>
                    <Input
                      id="po-touch"
                      type="number"
                      placeholder="91.6"
                      value={touchPct}
                      onChange={(e) => setTouchPct(e.target.value)}
                      className="bg-background font-semibold"
                    />
                  </div>

                  <div className="grid gap-1.5">
                    <Label className="font-semibold text-foreground">Calculated Fine Gold Wt</Label>
                    <div className="h-9 rounded-md border border-amber-300 bg-amber-50 dark:bg-amber-950/60 px-3 flex items-center font-bold text-amber-900 dark:text-amber-200 text-xs">
                      {grams(fineGoldWt)}
                    </div>
                  </div>
                </div>
              </div>

              {/* Rates & Valuation */}
              <div className="rounded-lg border border-border/80 bg-muted/20 p-3 space-y-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Bullion Rate & Financial Settlement</p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="grid gap-1.5">
                    <Label htmlFor="po-rate" className="font-semibold text-foreground">Metal Rate (₹ / gram)</Label>
                    <Input
                      id="po-rate"
                      type="number"
                      placeholder="9021"
                      value={metalRate}
                      onChange={(e) => setMetalRate(e.target.value)}
                      className="bg-background font-semibold"
                    />
                  </div>

                  <div className="grid gap-1.5">
                    <Label htmlFor="po-making" className="font-semibold text-foreground">Making Charge (₹ / gram)</Label>
                    <Input
                      id="po-making"
                      type="number"
                      placeholder="e.g. 480"
                      value={makingRate}
                      onChange={(e) => setMakingRate(e.target.value)}
                      className="bg-background"
                    />
                  </div>

                  <div className="grid gap-1.5">
                    <Label htmlFor="po-huid" className="font-semibold text-foreground">HUID Hallmarking Fee (₹)</Label>
                    <Input
                      id="po-huid"
                      type="number"
                      placeholder="45"
                      value={huidFee}
                      onChange={(e) => setHuidFee(e.target.value)}
                      className="bg-background"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                  <div className="grid gap-1.5">
                    <Label htmlFor="po-terms" className="font-semibold text-foreground">Payment Credit Terms</Label>
                    <Select value={creditTerms} onValueChange={setCreditTerms}>
                      <SelectTrigger className="w-full truncate bg-background">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Immediate Cash Settlement">Immediate Cash Settlement</SelectItem>
                        <SelectItem value="Net 15 Days">Net 15 Days Trade Credit</SelectItem>
                        <SelectItem value="Net 30 Days">Net 30 Days Trade Credit</SelectItem>
                        <SelectItem value="Metal Loan Return">Metal Loan Return (Fine Gold Return)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="grid gap-1.5">
                    <Label htmlFor="po-vault" className="font-semibold text-foreground">Destination Vault</Label>
                    <Select value={targetVault} onValueChange={setTargetVault}>
                      <SelectTrigger className="w-full truncate bg-background">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="HQ Vault (Rajkot)">HQ Vault (Rajkot)</SelectItem>
                        <SelectItem value="Retail Counter (Surat)">Retail Counter (Surat)</SelectItem>
                        <SelectItem value="Transit Safe (Ahmedabad)">Transit Safe (Ahmedabad)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl border border-amber-300 bg-amber-100/90 dark:bg-amber-950/60 flex items-center justify-between font-bold text-sm mt-2">
                  <span>Calculated Order Amount</span>
                  <span className="num text-lg text-amber-950 dark:text-amber-200">{inr(effectiveTotal)}</span>
                </div>
              </div>
            </div>

            <DialogFooter className="border-t border-border pt-3">
              <Button type="button" variant="outline" onClick={() => setIsOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" className="gap-1.5 font-semibold bg-amber-600 hover:bg-amber-700 text-white shadow-xs">
                <ShoppingCart className="size-4" /> Issue Purchase Order
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal: Issue Purchased Gold to Up to 3 Karigars */}
      <Dialog open={isIssueModalOpen} onOpenChange={setIsIssueModalOpen}>
        {selectedPoForIssue && (
          <DialogContent className="sm:max-w-xl border-amber-300 shadow-2xl max-h-[90vh] overflow-y-auto">
            <form onSubmit={handleIssueGoldToKarigars}>
              <DialogHeader className="border-b border-border pb-3">
                <DialogTitle className="flex items-center gap-2 text-base font-bold text-amber-900 dark:text-amber-300">
                  <div className="flex size-7 items-center justify-center rounded-md bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300">
                    <Sparkles className="size-4" />
                  </div>
                  Issue Purchased Gold to 3 Karigars — {selectedPoForIssue.no}
                </DialogTitle>
                <DialogDescription className="text-xs">
                  Dispatch fine gold from supplier purchase to up to 3 Karigars (Casting → Setting → Polishing) for manufacturing.
                </DialogDescription>
              </DialogHeader>

              <div className="grid gap-3.5 py-3 text-xs">
                {/* Purchase Ref Summary */}
                <div className="rounded-xl border border-amber-300/80 bg-amber-50/70 dark:bg-amber-950/40 p-3 space-y-1.5">
                  <div className="flex justify-between items-center text-xs">
                    <span className="font-semibold text-muted-foreground">PO Reference:</span>
                    <span className="font-bold text-foreground">{selectedPoForIssue.no} ({selectedPoForIssue.supplier})</span>
                  </div>
                  <div className="flex justify-between items-center text-xs">
                    <span className="font-semibold text-muted-foreground">Total Fine Gold Purchased:</span>
                    <span className="font-bold text-amber-800 dark:text-amber-300">{grams(selectedPoForIssue.fineGoldWeight || selectedPoForIssue.weight)}</span>
                  </div>
                  <div className="flex justify-between items-center text-xs">
                    <span className="font-semibold text-muted-foreground">Available Fine Gold:</span>
                    <span className="font-extrabold text-emerald-600 dark:text-emerald-400">
                      {grams(selectedPoForIssue.remainingWeight !== undefined ? selectedPoForIssue.remainingWeight : (selectedPoForIssue.fineGoldWeight || selectedPoForIssue.weight))}
                    </span>
                  </div>
                </div>

                {/* Item Details */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="grid gap-1">
                    <Label className="font-semibold text-foreground">Item Name / Design *</Label>
                    <Input
                      placeholder="e.g. 22K Antique Bangles & Kundan Set"
                      value={issueItemName}
                      onChange={(e) => setIssueItemName(e.target.value)}
                      className="bg-background font-medium"
                      required
                    />
                  </div>
                  <div className="grid gap-1">
                    <Label className="font-semibold text-foreground">Target Purity</Label>
                    <Select value={issueTargetPurity} onValueChange={setIssueTargetPurity}>
                      <SelectTrigger className="bg-background">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="24K (99.9%)">24K Fine Gold (99.9%)</SelectItem>
                        <SelectItem value="22K (91.6%)">22K BIS Hallmarked (91.6%)</SelectItem>
                        <SelectItem value="20K (83.3%)">20K Gold (83.3%)</SelectItem>
                        <SelectItem value="18K (75.0%)">18K Diamond Jewellery (75.0%)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="grid gap-1">
                    <Label className="font-semibold text-foreground">Fine Gold Weight to Issue (g) *</Label>
                    <Input
                      type="number"
                      step="0.001"
                      placeholder="100.000"
                      value={issueFineGoldWeight}
                      onChange={(e) => setIssueFineGoldWeight(e.target.value)}
                      className="bg-background font-bold text-amber-700 dark:text-amber-300"
                      required
                    />
                  </div>
                  <div className="grid gap-1">
                    <Label className="font-semibold text-foreground">Target Lead Time</Label>
                    <Input
                      placeholder="e.g. 3 Days / 05 Aug"
                      value={issueExpectedDate}
                      onChange={(e) => setIssueExpectedDate(e.target.value)}
                      className="bg-background"
                    />
                  </div>
                </div>

                {/* 3 Karigar Assignment Pipeline */}
                <div className="rounded-xl border border-border/80 bg-muted/30 p-3.5 space-y-3">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                    <Users className="size-3.5" /> 3-Karigar Multi-Stage Manufacturing Assignment
                  </p>

                  {/* Karigar 1 */}
                  <div className="grid gap-1 p-2 rounded-lg bg-background border border-border/60">
                    <div className="flex justify-between items-center text-[11px]">
                      <span className="font-bold text-amber-800 dark:text-amber-300">Stage 1: Primary Karigar (Casting & Moulding) *</span>
                      <Badge variant="outline" className="text-[10px] bg-amber-50 dark:bg-amber-950 text-amber-700">Required</Badge>
                    </div>
                    <Select value={issueKarigar1Id} onValueChange={setIssueKarigar1Id}>
                      <SelectTrigger className="h-8 text-xs bg-background">
                        <SelectValue placeholder="Select Karigar 1..." />
                      </SelectTrigger>
                      <SelectContent>
                        {karigarList.map((k) => (
                          <SelectItem key={k._id || k.code} value={k._id || k.code}>
                            {k.name} ({k.specialization || "Casting"})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Karigar 2 */}
                  <div className="grid gap-1 p-2 rounded-lg bg-background border border-border/60">
                    <div className="flex justify-between items-center text-[11px]">
                      <span className="font-bold text-foreground">Stage 2: Secondary Karigar (Setting / Kundan / Stone Work)</span>
                      <Badge variant="secondary" className="text-[10px]">Optional</Badge>
                    </div>
                    <Select value={issueKarigar2Id} onValueChange={setIssueKarigar2Id}>
                      <SelectTrigger className="h-8 text-xs bg-background">
                        <SelectValue placeholder="Select Karigar 2 (Optional)..." />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="">-- None (Single Karigar) --</SelectItem>
                        {karigarList.map((k) => (
                          <SelectItem key={k._id || k.code} value={k._id || k.code}>
                            {k.name} ({k.specialization || "Setting"})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Karigar 3 */}
                  <div className="grid gap-1 p-2 rounded-lg bg-background border border-border/60">
                    <div className="flex justify-between items-center text-[11px]">
                      <span className="font-bold text-foreground">Stage 3: Finishing Karigar (Polishing / Hallmarking / QC)</span>
                      <Badge variant="secondary" className="text-[10px]">Optional</Badge>
                    </div>
                    <Select value={issueKarigar3Id} onValueChange={setIssueKarigar3Id}>
                      <SelectTrigger className="h-8 text-xs bg-background">
                        <SelectValue placeholder="Select Karigar 3 (Optional)..." />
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
                  </div>
                </div>
              </div>

              <DialogFooter className="border-t border-border pt-3">
                <Button type="button" variant="outline" size="sm" onClick={() => setIsIssueModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" size="sm" className="gap-1.5 font-semibold bg-amber-600 hover:bg-amber-700 text-white shadow-xs">
                  <Sparkles className="size-4" /> Issue Gold to Karigars
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}
