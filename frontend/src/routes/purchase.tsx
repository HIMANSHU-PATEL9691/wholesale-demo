import { useState, useEffect } from "react";
import { toast } from "sonner";
import { ShoppingCart, Plus, Truck, Calendar, Scale, ShieldCheck, Gem, FileText, CheckCircle2, Clock, Trash2, Search, Eye } from "lucide-react";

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
} from "@/lib/api";

export function PurchasePage() {
  const [orders, setOrders] = useState<any[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [purchaseSearchQuery, setPurchaseSearchQuery] = useState("");
  const [selectedPO, setSelectedPO] = useState<any | null>(null);

  const loadData = async () => {
    const data = await getPurchaseOrdersApi();
    if (data) setOrders(data);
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

  const handleDocTypeChange = (val: string) => {
    setDocType(val);
    if (val === "Pure Bullion Fine Bar") {
      setMetalGrade("Gold 24K (99.90% Touch)");
      setTouchPct("99.9");
      setMakingRate("0");
      setHuidFee("0");
      setStoneWt("0");
      setDiamondCt("0");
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

    const poNo = `PO-26-${1185 + orders.length}`;

    const newPO = {
      no: poNo,
      date: poDate || new Date().toISOString().split("T")[0],
      supplier: supplierName,
      metal: isFineGoldPurchase
        ? `Fine Gold 999.9 (${itemCategory || "Pure Bullion Bar"})`
        : `${metalGrade.split(" ")[0]} ${metalGrade.split(" ")[1]} ${itemCategory}`,
      weight: effectiveNet,
      fineGoldWeight: fineGoldWt,
      amount: effectiveTotal,
      stage: poStatus === "Approved" ? "Received" : "Approval",
      status: poStatus,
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
            subtitle="Click on any order to view detailed items and update status."
            action={
              <Button onClick={() => setIsOpen(true)} size="sm" className="gap-1 text-xs bg-amber-600 hover:bg-amber-700 text-white font-semibold">
                <Plus className="size-3.5" /> Raise New PO
              </Button>
            }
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
                  <TableHead>Metal / Item</TableHead>
                  <TableHead className="text-right">Net Wt</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredOrders.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                      No matching purchase orders found.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredOrders.map((po) => (
                    <TableRow key={po._id || po.no}>
                      <TableCell className="num font-semibold">{po.no}</TableCell>
                      <TableCell className="font-medium">{po.supplier}</TableCell>
                      <TableCell>{po.metal}</TableCell>
                      <TableCell className="num text-right">{grams(po.weight)}</TableCell>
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
                          <Button size="sm" variant="ghost" className="h-7 text-xs font-semibold gap-1" onClick={() => setSelectedPO(po)}>
                            <Eye className="size-3.5 text-amber-600" /> View PO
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
                  ))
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

            <DialogFooter className="border-t border-border pt-3">
              <Button size="sm" variant="outline" onClick={() => setSelectedPO(null)}>
                Close
              </Button>
            </DialogFooter>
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
                      onChange={(e) => setGrossWt(e.target.value)}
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
                      onChange={(e) => setStoneWt(e.target.value)}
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
                      onChange={(e) => setDiamondCt(e.target.value)}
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
    </div>
  );
}
