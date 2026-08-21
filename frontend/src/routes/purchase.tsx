import { useState, useEffect } from "react";
import { useLocation } from "react-router-dom";
import { toast } from "sonner";
import {
  ShoppingCart,
  Plus,
  Truck,
  Calendar,
  Scale,
  ShieldCheck,
  FileText,
  CheckCircle2,
  Trash2,
  Search,
  Eye,
  Sparkles,
  Users,
  Edit3,
  X,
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

  // Modal State: Issue Pure Gold to Karigars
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
  const [editFineWt, setEditFineWt] = useState("");
  const [editRate, setEditRate] = useState("");
  const [editAmount, setEditAmount] = useState("");
  const [editStatus, setEditStatus] = useState("Pending");

  // New PO Form State (Strictly Pure Fine Gold 24K 999.9)
  const [supplierName, setSupplierName] = useState("Kalyan Bullion Refinery");
  const [poDate, setPoDate] = useState(new Date().toISOString().split("T")[0]);
  const [poStartDate, setPoStartDate] = useState("");
  const [poEndDate, setPoEndDate] = useState("");
  const [poStatus, setPoStatus] = useState("Approved");

  // Pure Gold Inputs
  const [pureGoldWeight, setPureGoldWeight] = useState("");
  const [metalRate, setMetalRate] = useState("9840"); // ₹/g for Pure Fine Gold
  const [totalAmountInput, setTotalAmountInput] = useState("");
  const [creditTerms, setCreditTerms] = useState("Immediate Cash Settlement");
  const [targetVault, setTargetVault] = useState("HQ Vault (Rajkot)");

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

  const location = useLocation();

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    const handleCustomOpen = (e: any) => {
      if (e.detail === "new_po") setIsOpen(true);
    };
    window.addEventListener("open-app-form", handleCustomOpen);

    if (location.search.includes("new=1")) {
      setIsOpen(true);
    }
    return () => window.removeEventListener("open-app-form", handleCustomOpen);
  }, [location.search]);

  // Calculations for New Pure Gold PO
  const wtVal = Number(pureGoldWeight) || 0;
  const rateVal = Number(metalRate) || 0;
  const calculatedTotal = Math.round(wtVal * rateVal);
  const effectiveTotal = Number(totalAmountInput) > 0 ? Number(totalAmountInput) : calculatedTotal;

  // New PO Submit
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!wtVal || wtVal <= 0) {
      toast.error("Please enter valid Pure Fine Gold Weight");
      return;
    }

    const poNo = `PUR-${String(orders.length + 1).padStart(3, "0")}`;

    const newPO = {
      no: poNo,
      date: poDate || new Date().toISOString().split("T")[0],
      supplier: supplierName,
      metal: "Pure Fine Gold 24K (999.9 Bar)",
      weight: wtVal,
      fineGoldWeight: wtVal,
      issuedWeight: 0,
      remainingWeight: wtVal,
      metalRate: rateVal,
      amount: effectiveTotal,
      stage: poStatus === "Approved" ? "Received" : "Approval",
      status: poStatus,
      jobworkRefs: [],
    };

    const saved = await createPurchaseOrderApi(newPO);
    const addedItem = saved || newPO;
    setOrders([addedItem, ...orders]);

    toast.success(
      `Pure Gold PO "${poNo}" created for ${supplierName}! Pure Gold: ${grams(wtVal)}, Total: ${inr(effectiveTotal)}`
    );

    // Reset Form
    setPureGoldWeight("");
    setTotalAmountInput("");
    setPoStatus("Approved");
    setIsOpen(false);
  };

  // Edit PO Handlers
  const handleOpenEditModal = (po: any) => {
    setEditingPO(po);
    setEditSupplier(po.supplier || "");
    setEditDate(po.date || "");
    setEditFineWt(String(po.fineGoldWeight || po.weight || ""));
    setEditRate(po.metalRate !== undefined ? String(po.metalRate) : "9840");
    setEditAmount(po.amount !== undefined ? String(po.amount) : "");
    setEditStatus(po.status || "Pending");
  };

  const handleSaveEditPO = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPO) return;

    const fineW = parseFloat(editFineWt) || 0;
    if (fineW <= 0) {
      toast.error("Please enter valid Pure Fine Gold weight");
      return;
    }

    const rate = parseFloat(editRate) || 0;
    const calcTotal = Math.round(fineW * rate);
    const finalTotal = parseFloat(editAmount) > 0 ? parseFloat(editAmount) : calcTotal;

    const id = editingPO._id || editingPO.no;
    const updatedData = {
      ...editingPO,
      supplier: editSupplier,
      date: editDate,
      metal: "Pure Fine Gold 24K (999.9 Bar)",
      weight: fineW,
      fineGoldWeight: fineW,
      remainingWeight: fineW - (editingPO.issuedWeight || 0),
      metalRate: rate,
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

  // Issue Pure Gold to Karigars Modal
  const handleOpenIssueModal = (po: any) => {
    setSelectedPoForIssue(po);
    const fineWt = po.fineGoldWeight || po.weight || 0;
    const remaining = po.remainingWeight !== undefined ? po.remainingWeight : fineWt;
    setIssueFineGoldWeight(String(remaining));
    setIssueItemName("22K Jewellery Manufacturing");
    if (karigarList.length > 0) {
      setIssueKarigar1Id(karigarList[0]._id || karigarList[0].code);
      if (karigarList.length > 1) setIssueKarigar2Id(karigarList[1]._id || karigarList[1].code);
      if (karigarList.length > 2) setIssueKarigar3Id(karigarList[3]?._id || karigarList[2].code);
    }
    setIsIssueModalOpen(true);
  };

  const handleIssueGoldToKarigars = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPoForIssue) return;
    if (!issueKarigar1Id) {
      toast.error("Please select Primary Karigar 1");
      return;
    }
    const fineVal = parseFloat(issueFineGoldWeight);
    if (!fineVal || fineVal <= 0) {
      toast.error("Please enter valid Fine Gold weight to issue");
      return;
    }

    const currentRemaining = selectedPoForIssue.remainingWeight !== undefined 
      ? selectedPoForIssue.remainingWeight 
      : (selectedPoForIssue.fineGoldWeight || selectedPoForIssue.weight || 0);

    if (fineVal > currentRemaining) {
      toast.error(`Cannot issue more than available fine gold (${grams(currentRemaining)})`);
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
      itemName: issueItemName || "Custom Jewellery Work",
      fineGoldIssued: fineVal,
      issueDate: new Date().toLocaleDateString("en-GB"),
      expectedDate: issueExpectedDate || "3 Days",
      status: "Issued / In Production",
    };

    await createJobworkApi(newJobwork);

    // Update PO issued and remaining weights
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
      `Pure Gold (${fineVal}g) from ${selectedPoForIssue.no} issued to Karigar(s) (${karigarNames}) under Job ${nextJobNo}!`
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
  const totalPureGoldWeight = orders.reduce((s, o) => s + (o.fineGoldWeight || o.weight || 0), 0);
  const availableGoldForKarigar = orders.reduce(
    (s, o) => s + (o.remainingWeight !== undefined ? o.remainingWeight : (o.fineGoldWeight || o.weight || 0)),
    0
  );
  const pendingInwardCount = orders.filter((o) => o.status === "Pending" || o.status === "Draft").length;

  return (
    <div className="mx-auto max-w-[1600px] space-y-6">
      <PageHeader
        title="Inward Purchase & Lot Management"
        actions={

          <Button
            size="sm"
            onClick={() => setIsOpen(true)}
            className="gap-1.5 shadow-2xs font-semibold bg-amber-600 hover:bg-amber-700 text-white"
          >
            <Plus className="size-4" />
            Raise Pure Gold Purchase Order
          </Button>
        }
      />

      <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total Procurement Value" value={inr(totalProcurement)} sub="total PO value" tone="gold" icon={ShoppingCart} />
        <StatCard label="Pure Gold Purchased" value={grams(totalPureGoldWeight)} sub="24K 999.9 fine gold" tone="gold" icon={Scale} />
        <StatCard label="Available Gold for Karigar" value={grams(availableGoldForKarigar)} sub="unallocated fine gold" tone="gold" icon={Sparkles} />
        <StatCard label="Pending Inward POs" value={String(pendingInwardCount)} sub="in-transit shipments" tone="silver" icon={Truck} />
      </div>

      <Tabs defaultValue="orders" className="w-full">
        <TabsList className="bg-muted/50 p-1 border border-border/60">
          <TabsTrigger value="orders" className="text-xs font-semibold">
            Pure Gold Purchase Orders ({orders.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="orders" className="mt-4">
          <Panel
            title="Pure Fine Gold Purchase Orders"
            subtitle="Direct 24K fine gold purchase vouchers. Click 'Issue to Karigars' to dispatch gold directly for jobwork."
          >
            {/* Live Search & Date Range Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div className="flex flex-wrap items-center gap-3">
                <div className="relative w-full sm:w-72">
                  <Search className="size-4 absolute left-3 top-2.5 text-muted-foreground" />
                  <Input
                    placeholder="Search by PO no, refinery, status..."
                    value={purchaseSearchQuery}
                    onChange={(e) => setPurchaseSearchQuery(e.target.value)}
                    className="pl-9 h-9 text-xs bg-background border-border/80 shadow-2xs focus-visible:ring-amber-500"
                  />
                </div>
                <div className="flex items-center gap-1.5 bg-background border border-border/80 rounded-lg px-2.5 py-1.5 shadow-2xs hover:border-amber-500/50 transition-colors">
                  <Calendar className="size-3.5 text-amber-600 shrink-0" />
                  <span className="text-xs font-semibold text-muted-foreground">From</span>
                  <Input
                    type="date"
                    value={poStartDate}
                    onChange={(e) => setPoStartDate(e.target.value)}
                    className="h-6 text-xs w-32 bg-transparent border-0 p-0 shadow-none focus-visible:ring-0 cursor-pointer"
                  />
                  <span className="text-xs font-semibold text-muted-foreground px-0.5">To</span>
                  <Input
                    type="date"
                    value={poEndDate}
                    onChange={(e) => setPoEndDate(e.target.value)}
                    className="h-6 text-xs w-32 bg-transparent border-0 p-0 shadow-none focus-visible:ring-0 cursor-pointer"
                  />
                  {(poStartDate || poEndDate) && (
                    <button
                      type="button"
                      onClick={() => {
                        setPoStartDate("");
                        setPoEndDate("");
                      }}
                      className="ml-1 text-muted-foreground hover:text-foreground p-0.5 rounded-md hover:bg-muted/80 transition-colors"
                      title="Clear date filter"
                    >
                      <X className="size-3" />
                    </button>
                  )}
                </div>
              </div>
              <div className="text-xs text-muted-foreground font-medium">
                Showing <strong className="text-foreground">{filteredOrders.length}</strong> of {orders.length} orders
              </div>
            </div>

            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-14">S.No</TableHead>
                  <TableHead>Refinery / Supplier</TableHead>
                  <TableHead>Specification</TableHead>
                  <TableHead className="text-right">Pure Gold Wt</TableHead>
                  <TableHead className="text-right">Available Gold</TableHead>
                  <TableHead className="text-right">Fine Rate (₹/g)</TableHead>
                  <TableHead className="text-right">Total Amount</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredOrders.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={9} className="text-center py-8 text-muted-foreground">
                      No purchase orders found.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredOrders.map((po, idx) => {
                    const fineWt = po.fineGoldWeight || po.weight || 0;
                    const remaining = po.remainingWeight !== undefined ? po.remainingWeight : fineWt;
                    const rate = po.metalRate || (po.weight ? Math.round(po.amount / po.weight) : 9840);
                    return (
                      <TableRow key={po._id || po.no}>
                        <TableCell className="num font-bold text-center">{idx + 1}</TableCell>
                        <TableCell className="font-semibold text-foreground">{po.supplier}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className="bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border-amber-300">
                            {po.metal || "Pure Fine Gold 24K (999.9)"}
                          </Badge>
                        </TableCell>
                        <TableCell className="num text-right font-bold text-amber-700 dark:text-amber-300">
                          {grams(fineWt)}
                        </TableCell>
                        <TableCell className="num text-right">
                          <span className={`font-bold ${remaining > 0 ? "text-emerald-700 dark:text-emerald-400" : "text-muted-foreground"}`}>
                            {grams(remaining)}
                          </span>
                        </TableCell>
                        <TableCell className="num text-right font-medium text-muted-foreground">
                          ₹{rate.toLocaleString("en-IN")}
                        </TableCell>
                        <TableCell className="num text-right font-bold text-amber-800 dark:text-amber-300">
                          {inr(po.amount)}
                        </TableCell>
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
                            {remaining > 0 ? (
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 text-xs font-semibold gap-1 text-amber-900 dark:text-amber-300 border-amber-300 bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/60"
                                onClick={() => handleOpenIssueModal(po)}
                              >
                                <Sparkles className="size-3.5 text-amber-600" /> Give to Karigar
                              </Button>
                            ) : (
                              <Badge variant="secondary" className="text-[10px] bg-muted text-muted-foreground">
                                Fully Issued
                              </Badge>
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
                <span>Pure Gold PO Details — {selectedPO.no}</span>
                <StatusPill status={selectedPO.status} />
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                Refinery Pure Fine Gold Procurement Voucher
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3 py-3 text-xs">
              <div className="grid grid-cols-2 gap-2 bg-muted/40 p-3 rounded-xl border border-border/80">
                <div>
                  <p className="text-[11px] text-muted-foreground font-medium">Bullion Refinery</p>
                  <p className="font-bold text-foreground">{selectedPO.supplier}</p>
                </div>
                <div>
                  <p className="text-[11px] text-muted-foreground font-medium">PO Issue Date</p>
                  <p className="font-bold text-foreground">{selectedPO.date}</p>
                </div>
                <div>
                  <p className="text-[11px] text-muted-foreground font-medium">Metal Specification</p>
                  <p className="font-bold text-amber-700 dark:text-amber-300">{selectedPO.metal || "Pure Fine Gold 24K (999.9)"}</p>
                </div>
                <div>
                  <p className="text-[11px] text-muted-foreground font-medium">Pure Gold Weight</p>
                  <p className="font-bold text-amber-700 dark:text-amber-300">{grams(selectedPO.fineGoldWeight || selectedPO.weight)}</p>
                </div>
                <div>
                  <p className="text-[11px] text-muted-foreground font-medium">Available for Karigar</p>
                  <p className="font-bold text-emerald-600 dark:text-emerald-400">
                    {grams(selectedPO.remainingWeight !== undefined ? selectedPO.remainingWeight : (selectedPO.fineGoldWeight || selectedPO.weight))}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-muted-foreground font-medium">Total Amount</p>
                  <p className="font-bold text-emerald-600 text-sm">{inr(selectedPO.amount)}</p>
                </div>
              </div>

              <div className="grid gap-1.5 pt-2">
                <Label className="font-semibold text-foreground">Update Order Status</Label>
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
          <DialogContent className="sm:max-w-md border-blue-500/30 shadow-2xl">
            <form onSubmit={handleSaveEditPO}>
              <DialogHeader className="border-b border-border pb-3">
                <DialogTitle className="flex items-center gap-2 text-base font-bold text-foreground">
                  <Edit3 className="size-5 text-blue-600 dark:text-blue-400" />
                  Edit Pure Gold PO — {editingPO.no}
                </DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground">
                  Update refinery supplier, pure gold weight, metal rate, and status.
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-3 py-3 text-xs">
                <div className="grid gap-1">
                  <Label className="font-semibold text-foreground">Refinery / Supplier Name *</Label>
                  <Input
                    placeholder="e.g. Kalyan Bullion Refinery"
                    value={editSupplier}
                    onChange={(e) => setEditSupplier(e.target.value)}
                    className="bg-background font-medium"
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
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

                  <div className="grid gap-1">
                    <Label className="font-semibold text-foreground">Order Status</Label>
                    <Select value={editStatus} onValueChange={setEditStatus}>
                      <SelectTrigger className="bg-background">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Approved">Approved</SelectItem>
                        <SelectItem value="Pending">Pending</SelectItem>
                        <SelectItem value="Received">Received</SelectItem>
                        <SelectItem value="Completed">Completed</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="rounded-xl border border-amber-300/80 bg-amber-50/50 dark:bg-amber-950/30 p-3 space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="grid gap-1">
                      <Label className="font-semibold text-foreground">Pure Gold Wt (g) *</Label>
                      <Input
                        type="number"
                        step="0.001"
                        placeholder="500.000"
                        value={editFineWt}
                        onChange={(e) => setEditFineWt(e.target.value)}
                        className="bg-background font-bold text-amber-800 dark:text-amber-200"
                        required
                      />
                    </div>

                    <div className="grid gap-1">
                      <Label className="font-semibold text-foreground">Metal Rate (₹/g)</Label>
                      <Input
                        type="number"
                        placeholder="9840"
                        value={editRate}
                        onChange={(e) => setEditRate(e.target.value)}
                        className="bg-background font-semibold"
                      />
                    </div>
                  </div>

                  <div className="grid gap-1 pt-1">
                    <Label className="font-semibold text-foreground">Total PO Amount (₹)</Label>
                    <Input
                      type="number"
                      placeholder="Auto-calculated"
                      value={editAmount}
                      onChange={(e) => setEditAmount(e.target.value)}
                      className="bg-background font-bold text-emerald-600 dark:text-emerald-400"
                    />
                    <p className="text-[10px] text-muted-foreground">
                      Calculated Total: ₹{Math.round((parseFloat(editFineWt) || 0) * (parseFloat(editRate) || 0)).toLocaleString("en-IN")}
                    </p>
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

      {/* New Pure Gold Purchase Order Modal Form */}
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="sm:max-w-xl border-amber-300 shadow-2xl">
          <form onSubmit={handleSave}>
            <DialogHeader className="border-b border-border pb-3">
              <DialogTitle className="flex items-center gap-2 text-base font-bold text-amber-900 dark:text-amber-200">
                <div className="flex size-7 items-center justify-center rounded-md bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300">
                  <ShoppingCart className="size-4" />
                </div>
                Raise Pure Fine Gold Purchase Order
              </DialogTitle>
              <DialogDescription className="text-xs">
                Direct B2B purchase of 100% Pure Fine Gold 24K (999.9) from Bullion Refineries to give straight to Karigars.
              </DialogDescription>
            </DialogHeader>

            <div className="grid gap-3.5 py-3 text-xs">
              {/* Vendor & Status */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="grid gap-1.5">
                  <Label htmlFor="po-supplier" className="font-semibold text-foreground">
                    Bullion Refinery / Vendor <span className="text-amber-500 font-bold">*</span>
                  </Label>
                  <Select value={supplierName} onValueChange={setSupplierName}>
                    <SelectTrigger className="w-full bg-background font-medium">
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

                <div className="grid grid-cols-2 gap-2">
                  <div className="grid gap-1.5">
                    <Label htmlFor="po-date" className="font-semibold text-foreground">PO Date</Label>
                    <Input
                      id="po-date"
                      type="date"
                      value={poDate}
                      onChange={(e) => setPoDate(e.target.value)}
                      className="bg-background cursor-pointer"
                    />
                  </div>

                  <div className="grid gap-1.5">
                    <Label htmlFor="po-status" className="font-semibold text-foreground">Initial Status</Label>
                    <Select value={poStatus} onValueChange={setPoStatus}>
                      <SelectTrigger className="bg-background">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Approved">Approved</SelectItem>
                        <SelectItem value="Pending">Pending</SelectItem>
                        <SelectItem value="Received">Received</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>

              {/* Pure Gold Details Card */}
              <div className="rounded-xl border border-amber-300 bg-amber-50/60 dark:bg-amber-950/40 p-3.5 space-y-3">
                <div className="flex justify-between items-center">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-amber-900 dark:text-amber-300 flex items-center gap-1.5">
                    <Scale className="size-3.5 text-amber-600" /> Pure Fine Gold Procurement (24K 999.9)
                  </p>
                  <Badge variant="outline" className="bg-amber-100 dark:bg-amber-900/80 text-amber-900 dark:text-amber-200 border-amber-400 font-bold">
                    99.90% Pure Fine
                  </Badge>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="grid gap-1.5">
                    <Label htmlFor="po-pure-wt" className="font-semibold text-foreground">
                      Pure Gold Weight (Grams) <span className="text-amber-500 font-bold">*</span>
                    </Label>
                    <Input
                      id="po-pure-wt"
                      type="number"
                      step="0.001"
                      placeholder="e.g. 500.000"
                      value={pureGoldWeight}
                      onChange={(e) => setPureGoldWeight(e.target.value)}
                      className="bg-background font-bold text-amber-800 dark:text-amber-200 border-amber-300 text-sm"
                      required
                    />
                  </div>

                  <div className="grid gap-1.5">
                    <Label htmlFor="po-rate" className="font-semibold text-foreground">
                      Pure Gold Rate (₹ / Gram)
                    </Label>
                    <Input
                      id="po-rate"
                      type="number"
                      placeholder="9840"
                      value={metalRate}
                      onChange={(e) => setMetalRate(e.target.value)}
                      className="bg-background font-semibold"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div className="grid gap-1.5">
                    <Label htmlFor="po-terms" className="font-semibold text-foreground">Payment Settlement Terms</Label>
                    <Select value={creditTerms} onValueChange={setCreditTerms}>
                      <SelectTrigger className="bg-background">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Immediate Cash Settlement">Immediate Cash Settlement</SelectItem>
                        <SelectItem value="Net 15 Days">Net 15 Days Trade Credit</SelectItem>
                        <SelectItem value="Net 30 Days">Net 30 Days Trade Credit</SelectItem>
                        <SelectItem value="Metal Loan Return">Metal Loan Return (Fine Return)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="grid gap-1.5">
                    <Label htmlFor="po-vault" className="font-semibold text-foreground">Destination Vault</Label>
                    <Select value={targetVault} onValueChange={setTargetVault}>
                      <SelectTrigger className="bg-background">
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

                <div className="p-3 rounded-xl border border-amber-300 bg-amber-100 dark:bg-amber-950/80 flex items-center justify-between font-bold text-xs mt-2">
                  <span className="text-amber-950 dark:text-amber-200">Calculated Purchase Order Total</span>
                  <span className="num text-base text-amber-950 dark:text-amber-200 font-extrabold">{inr(effectiveTotal)}</span>
                </div>
              </div>
            </div>

            <DialogFooter className="border-t border-border pt-3">
              <Button type="button" variant="outline" onClick={() => setIsOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" className="gap-1.5 font-semibold bg-amber-600 hover:bg-amber-700 text-white shadow-xs">
                <ShoppingCart className="size-4" /> Issue Pure Gold PO
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal: Give Purchased Gold Directly to Karigars */}
      <Dialog open={isIssueModalOpen} onOpenChange={setIsIssueModalOpen}>
        {selectedPoForIssue && (
          <DialogContent className="sm:max-w-xl border-amber-300 shadow-2xl max-h-[90vh] overflow-y-auto">
            <form onSubmit={handleIssueGoldToKarigars}>
              <DialogHeader className="border-b border-border pb-3">
                <DialogTitle className="flex items-center gap-2 text-base font-bold text-amber-900 dark:text-amber-300">
                  <div className="flex size-7 items-center justify-center rounded-md bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300">
                    <Sparkles className="size-4" />
                  </div>
                  Give Fine Gold to Karigar(s) — {selectedPoForIssue.no}
                </DialogTitle>
                <DialogDescription className="text-xs">
                  Issue pure gold directly from purchase order {selectedPoForIssue.no} to Karigars for work.
                </DialogDescription>
              </DialogHeader>

              <div className="grid gap-3.5 py-3 text-xs">
                {/* Purchase Ref Summary */}
                <div className="rounded-xl border border-amber-300/80 bg-amber-50/70 dark:bg-amber-950/40 p-3 space-y-1.5">
                  <div className="flex justify-between items-center text-xs">
                    <span className="font-semibold text-muted-foreground">Bullion Supplier / Refinery:</span>
                    <span className="font-bold text-foreground">{selectedPoForIssue.supplier}</span>
                  </div>
                  <div className="flex justify-between items-center text-xs">
                    <span className="font-semibold text-muted-foreground">Total Pure Fine Gold Purchased:</span>
                    <span className="font-bold text-amber-800 dark:text-amber-300">
                      {grams(selectedPoForIssue.fineGoldWeight || selectedPoForIssue.weight)}
                    </span>
                  </div>
                  <div className="flex justify-between items-center text-xs">
                    <span className="font-semibold text-muted-foreground">Available Fine Gold Balance:</span>
                    <span className="font-extrabold text-emerald-600 dark:text-emerald-400">
                      {grams(selectedPoForIssue.remainingWeight !== undefined ? selectedPoForIssue.remainingWeight : (selectedPoForIssue.fineGoldWeight || selectedPoForIssue.weight))}
                    </span>
                  </div>
                </div>

                {/* Jobwork Item & Purity Specs */}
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
                    <Label className="font-semibold text-foreground">Target Manufacturing Purity</Label>
                    <Select value={issueTargetPurity} onValueChange={setIssueTargetPurity}>
                      <SelectTrigger className="bg-background">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="24K (99.9%)">24K Fine Gold (99.9%)</SelectItem>
                        <SelectItem value="22K (91.6%)">22K BIS Hallmarked (91.6%)</SelectItem>
                        <SelectItem value="20K (83.3%)">20K Gold (83.3%)</SelectItem>
                        <SelectItem value="18K (75.0%)">18K Diamond Mount (75.0%)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="grid gap-1">
                    <Label className="font-semibold text-foreground">Pure Gold Weight to Issue (g) *</Label>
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
                      placeholder="e.g. 3 Days"
                      value={issueExpectedDate}
                      onChange={(e) => setIssueExpectedDate(e.target.value)}
                      className="bg-background"
                    />
                  </div>
                </div>

                {/* Karigar Selection */}
                <div className="rounded-xl border border-border/80 bg-muted/30 p-3.5 space-y-3">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                    <Users className="size-3.5" /> Assign Karigar Pipeline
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
                      <span className="font-bold text-foreground">Stage 2: Secondary Karigar (Setting / Kundan Work)</span>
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
                      <span className="font-bold text-foreground">Stage 3: Finishing Karigar (Polishing & Hallmarking)</span>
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
                  <Sparkles className="size-4" /> Issue Gold to Karigar
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}
