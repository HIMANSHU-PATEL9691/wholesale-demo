import { useState, useEffect } from "react";
import { toast } from "sonner";
import {
  Plus,
  Gem,
  Scale,
  ShieldCheck,
  Boxes,
  Trash2,
  RefreshCw,
  Loader2,
  Search,
  Pencil,
} from "lucide-react";

import { PageHeader, Panel, StatCard } from "@/components/erp/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { grams } from "@/lib/erp-data";
import { getLotsApi, createLotApi, updateLotApi, deleteLotApi } from "@/lib/api";

export function InventoryPage() {
  const [lotList, setLotList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isOpen, setIsOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [selectedLot, setSelectedLot] = useState<any>(null);
  const [inventorySearchQuery, setInventorySearchQuery] = useState("");

  const loadData = async () => {
    setLoading(true);
    const data = await getLotsApi();
    if (data) setLotList(data);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  // Add Inventory Form State
  const [itemName, setItemName] = useState("");
  const [pieces, setPieces] = useState("1");
  const [tunch, setTunch] = useState("91.6");
  const [grossWt, setGrossWt] = useState("");
  const [lessWt, setLessWt] = useState("0");
  const [netWt, setNetWt] = useState("");
  const [remark, setRemark] = useState("");

  // Edit Inventory Form State
  const [editItemName, setEditItemName] = useState("");
  const [editPieces, setEditPieces] = useState("1");
  const [editTunch, setEditTunch] = useState("91.6");
  const [editGrossWt, setEditGrossWt] = useState("");
  const [editLessWt, setEditLessWt] = useState("0");
  const [editNetWt, setEditNetWt] = useState("");
  const [editRemark, setEditRemark] = useState("");

  // Auto-calculated Net Weight in Add Form (Gross Wt - Less Wt)
  const calculatedNetWt = Math.max(0, (Number(grossWt) || 0) - (Number(lessWt) || 0));
  const effectiveNetWt = netWt !== "" ? Number(netWt) : calculatedNetWt;
  const fineGoldWt = (effectiveNetWt * (Number(tunch) || 91.6)) / 100;

  // Auto-calculated Net Weight in Edit Form
  const editCalculatedNetWt = Math.max(0, (Number(editGrossWt) || 0) - (Number(editLessWt) || 0));
  const editEffectiveNetWt = editNetWt !== "" ? Number(editNetWt) : editCalculatedNetWt;

  // Open Edit Modal with Pre-filled Stock Lot Data
  const handleOpenEdit = (lot: any) => {
    setSelectedLot(lot);
    setEditItemName(lot.itemName || lot.metal || "");
    setEditPieces(String(lot.pieces || 1));
    setEditTunch(String(lot.tunch || 91.6));
    setEditGrossWt(String(lot.grossWeight || lot.weight || ""));
    setEditLessWt(String(lot.lessWeight || 0));
    setEditNetWt(String(lot.weight || ""));
    setEditRemark(lot.remark || "");
    setIsEditOpen(true);
  };

  // Add Inventory Handler
  const handleAddInventory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemName) {
      toast.error("Please enter Item Name");
      return;
    }
    if (!grossWt || Number(grossWt) <= 0) {
      toast.error("Please enter a valid Gross Weight");
      return;
    }

    const lotNo = `LOT-G2026-${300 + lotList.length + 1}`;
    const newLot = {
      lot: lotNo,
      itemName: itemName,
      metal: "Gold 22K",
      purity: `${tunch}%`,
      tunch: Number(tunch) || 91.6,
      grossWeight: Number(grossWt),
      lessWeight: Number(lessWt) || 0,
      weight: effectiveNetWt,
      pieces: Number(pieces) || 1,
      warehouse: "HQ Vault",
      supplier: "",
      status: "In Vault",
      remark: remark,
    };

    const saved = await createLotApi(newLot);
    const freshData = await getLotsApi();
    if (freshData) setLotList(freshData);
    else setLotList([saved || newLot, ...lotList]);

    toast.success(`Inventory Item "${itemName}" added! Net Wt: ${grams(effectiveNetWt)}`);

    // Reset Form
    setItemName("");
    setPieces("1");
    setTunch("91.6");
    setGrossWt("");
    setLessWt("0");
    setNetWt("");
    setRemark("");
    setIsOpen(false);
  };

  // Update Inventory Lot Handler
  const handleUpdateInventory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLot) return;
    if (!editItemName) {
      toast.error("Please enter Item Name");
      return;
    }

    const updatedLotObj = {
      ...selectedLot,
      itemName: editItemName,
      tunch: Number(editTunch) || 91.6,
      grossWeight: Number(editGrossWt) || editEffectiveNetWt,
      lessWeight: Number(editLessWt) || 0,
      weight: editEffectiveNetWt,
      pieces: Number(editPieces) || 1,
      remark: editRemark,
    };

    const id = selectedLot._id || selectedLot.lot;
    await updateLotApi(id, updatedLotObj);

    const freshData = await getLotsApi();
    if (freshData) setLotList(freshData);

    setIsEditOpen(false);
    toast.success(`Inventory Item updated successfully!`);
  };

  // Delete Handler
  const handleDeleteLot = async (lot: any) => {
    if (!confirm(`Delete item "${lot.itemName || lot.metal}"? This cannot be undone.`)) return;
    const id = lot._id || lot.lot;
    await deleteLotApi(id);
    const freshData = await getLotsApi();
    if (freshData) setLotList(freshData);
    else setLotList((prev) => prev.filter((l) => (l._id || l.lot) !== id));
    toast.success(`Item removed from inventory`);
  };

  // Filter lots based on live search query
  const filteredLots = lotList.filter((l) => {
    if (!inventorySearchQuery.trim()) return true;
    const q = inventorySearchQuery.toLowerCase();
    return (
      (l.itemName && l.itemName.toLowerCase().includes(q)) ||
      (l.metal && l.metal.toLowerCase().includes(q)) ||
      (l.remark && l.remark.toLowerCase().includes(q))
    );
  });

  const goldWeight = lotList
    .filter((l) => (l.metal || "").toLowerCase().includes("gold") || !l.metal)
    .reduce((s, l) => s + (l.weight || 0), 0);
  const silverWeight = lotList
    .filter((l) => (l.metal || "").toLowerCase().includes("silver"))
    .reduce((s, l) => s + (l.weight || 0), 0);

  return (
    <div className="mx-auto max-w-[1600px] space-y-6">
      <PageHeader
        eyebrow="Stock & Vault"
        title="Bullion & Jewellery Inventory"
        description="Real-time stock tracking by Item Name, Pcs, Tunch %, Gross/Less/Net Weight, and Remarks."
        actions={
          <>
            <Button variant="outline" size="sm" onClick={loadData} className="gap-1.5">
              <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} /> Refresh
            </Button>
            <Button
              size="sm"
              onClick={() => setIsOpen(true)}
              className="gap-1.5 shadow-2xs font-semibold bg-amber-600 hover:bg-amber-700 text-white"
            >
              <Plus className="size-4" />
              Add Inventory Stock
            </Button>
          </>
        }
      />

      <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total Stock Lots" value={String(lotList.length)} sub="active inventory items" tone="gold" icon={Gem} />
        <StatCard label="Gold Stock" value={grams(goldWeight)} sub="total gold weight" tone="gold" icon={Scale} />
        <StatCard label="Silver Stock" value={grams(silverWeight)} sub="total silver weight" tone="silver" icon={Boxes} />
        <StatCard label="Total Pieces (Pcs)" value={String(lotList.reduce((s, l) => s + (l.pieces || 0), 0))} sub="items in stock" icon={ShieldCheck} />
      </div>

      <Tabs defaultValue="lots" className="w-full">
        <TabsList className="bg-muted/50 p-1 border border-border/60">
          <TabsTrigger value="lots" className="text-xs font-semibold">
            Inventory List ({lotList.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="lots" className="mt-4">
          <Panel
            title="Inventory Master"
            subtitle="Tracked stock items showing S.No, Item Name, Pcs, Tunch %, Gross Wt, Less Wt, Net Wt, and Remarks"
            action={
              <Button size="sm" className="gap-1 text-xs bg-amber-600 hover:bg-amber-700 text-white font-semibold" onClick={() => setIsOpen(true)}>
                <Plus className="size-3.5" /> Add Inventory
              </Button>
            }
          >
            {/* Live Search Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div className="relative w-full sm:w-80">
                <Search className="size-4 absolute left-3 top-2.5 text-muted-foreground" />
                <Input
                  placeholder="Search by item name, tunch, remark..."
                  value={inventorySearchQuery}
                  onChange={(e) => setInventorySearchQuery(e.target.value)}
                  className="pl-9 h-9 text-xs bg-background border-border/80 shadow-2xs focus-visible:ring-amber-500"
                />
              </div>
              <div className="text-xs text-muted-foreground font-medium">
                Showing <strong className="text-foreground">{filteredLots.length}</strong> of {lotList.length} items
              </div>
            </div>

            <div className="rounded-lg border border-border/70 overflow-hidden">
              {loading ? (
                <div className="flex items-center justify-center py-16 gap-2 text-muted-foreground">
                  <Loader2 className="size-5 animate-spin" /> Loading inventory...
                </div>
              ) : (
                <Table>
                  <TableHeader className="bg-muted/40">
                    <TableRow>
                      <TableHead className="w-12">S.No</TableHead>
                      <TableHead>Item Name</TableHead>
                      <TableHead>Supplier / Karigars Source</TableHead>
                      <TableHead className="text-right">Pcs</TableHead>
                      <TableHead className="text-center">Tunch %</TableHead>
                      <TableHead className="text-right">Gross Wt (g)</TableHead>
                      <TableHead className="text-right">Less Wt (g)</TableHead>
                      <TableHead className="text-right">Net Wt (g)</TableHead>
                      <TableHead>Remark / Notes</TableHead>
                      <TableHead className="text-right w-20">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredLots.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={10} className="text-center py-10 text-muted-foreground">
                          No matching stock items found.
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredLots.map((item, index) => (
                        <TableRow key={item._id || item.lot || index} className="hover:bg-muted/30 transition-colors">
                          <TableCell className="num font-bold text-amber-700 dark:text-amber-400">{index + 1}</TableCell>
                          <TableCell className="font-semibold text-foreground">{item.itemName || item.metal}</TableCell>
                          <TableCell className="text-xs font-medium text-amber-900 dark:text-amber-300">
                            {item.supplier || "HQ Vault Stock"}
                          </TableCell>
                          <TableCell className="num text-right font-bold text-foreground">{item.pieces ?? 1}</TableCell>
                          <TableCell className="num text-center font-semibold text-amber-800 dark:text-amber-300">
                            {item.tunch ? `${item.tunch}%` : item.purity || "91.6%"}
                          </TableCell>
                          <TableCell className="num text-right font-medium text-muted-foreground">
                            {grams(item.grossWeight || item.weight)}
                          </TableCell>
                          <TableCell className="num text-right text-rose-600 dark:text-rose-400 font-medium">
                            {grams(item.lessWeight || 0)}
                          </TableCell>
                          <TableCell className="num text-right font-extrabold text-amber-900 dark:text-amber-200">
                            {grams(item.weight)}
                          </TableCell>
                          <TableCell className="text-muted-foreground text-xs italic">{item.remark || "—"}</TableCell>
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-1">
                              <Button
                                size="icon"
                                variant="ghost"
                                className="size-7 text-amber-700 hover:bg-amber-100 dark:hover:bg-amber-950"
                                onClick={() => handleOpenEdit(item)}
                                title="Edit Stock Item"
                              >
                                <Pencil className="size-3.5" />
                              </Button>
                              <Button
                                size="icon"
                                variant="ghost"
                                className="size-7 text-destructive hover:bg-destructive/10"
                                onClick={() => handleDeleteLot(item)}
                                title="Delete Stock Item"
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
              )}
            </div>
          </Panel>
        </TabsContent>
      </Tabs>

      {/* Add Inventory Stock Inward Modal Form */}
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="sm:max-w-5xl md:max-w-6xl w-[95vw] border-amber-400/50 shadow-2xl max-h-[92vh] overflow-y-auto rounded-2xl p-6">
          <form onSubmit={handleAddInventory}>
            <DialogHeader className="border-b border-border pb-3">
              <DialogTitle className="flex items-center gap-2 text-base font-bold text-amber-950 dark:text-amber-200">
                <div className="flex size-8 items-center justify-center rounded-lg bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 border border-amber-300">
                  <Gem className="size-4" />
                </div>
                Add Inventory Stock Inward
              </DialogTitle>
              <DialogDescription className="text-xs">
                Inward new stock with Item Name, Pcs, Tunch %, Gross Wt, Less Wt, Net Wt, and Remark.
              </DialogDescription>
            </DialogHeader>

            <div className="grid gap-4 py-4 text-xs">
              {/* Primary Stock Fields */}
              <div className="rounded-2xl border border-amber-300/80 bg-amber-50/50 dark:bg-amber-950/30 p-4 space-y-4 shadow-2xs">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-amber-900 dark:text-amber-300">
                  Inventory Item Details & Weight Breakdown
                </p>

                {/* All 6 fields strictly in one single line */}
                <div className="grid grid-cols-12 gap-3 items-end">
                  <div className="grid gap-1.5 col-span-12 sm:col-span-4 lg:col-span-3">
                    <Label htmlFor="i-name" className="font-bold text-foreground text-xs whitespace-nowrap">
                      Item Name <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      id="i-name"
                      placeholder="e.g. Antique Kundan Necklace"
                      value={itemName}
                      onChange={(e) => setItemName(e.target.value)}
                      className="bg-background font-semibold text-xs h-9 border-amber-200 dark:border-amber-900/50 focus:ring-2 focus:ring-amber-500/30"
                      required
                    />
                  </div>

                  <div className="grid gap-1.5 col-span-6 sm:col-span-2 lg:col-span-1">
                    <Label htmlFor="i-pcs" className="font-bold text-foreground text-xs whitespace-nowrap">
                      Pcs <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      id="i-pcs"
                      type="number"
                      min="1"
                      placeholder="1"
                      value={pieces}
                      onChange={(e) => setPieces(e.target.value)}
                      className="bg-background font-bold text-xs h-9 text-center border-amber-200 dark:border-amber-900/50 focus:ring-2 focus:ring-amber-500/30"
                      required
                    />
                  </div>

                  <div className="grid gap-1.5 col-span-6 sm:col-span-2 lg:col-span-2">
                    <Label htmlFor="g-wt" className="font-bold text-foreground text-xs whitespace-nowrap">
                      Gross Wt (g) <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      id="g-wt"
                      type="number"
                      step="0.001"
                      placeholder="0.000"
                      value={grossWt}
                      onChange={(e) => setGrossWt(e.target.value)}
                      className="bg-background font-semibold text-xs h-9 text-right font-mono border-amber-200 dark:border-amber-900/50 focus:ring-2 focus:ring-amber-500/30"
                      required
                    />
                  </div>

                  <div className="grid gap-1.5 col-span-6 sm:col-span-2 lg:col-span-2">
                    <Label htmlFor="l-wt" className="font-bold text-foreground text-xs whitespace-nowrap">
                      Less Wt (g)
                    </Label>
                    <Input
                      id="l-wt"
                      type="number"
                      step="0.001"
                      placeholder="0.000"
                      value={lessWt}
                      onChange={(e) => setLessWt(e.target.value)}
                      className="bg-background font-semibold text-xs h-9 text-right font-mono text-rose-600 dark:text-rose-400 border-amber-200 dark:border-amber-900/50 focus:ring-2 focus:ring-amber-500/30"
                    />
                  </div>

                  <div className="grid gap-1.5 col-span-6 sm:col-span-2 lg:col-span-2">
                    <Label htmlFor="n-wt" className="font-bold text-foreground text-xs whitespace-nowrap">
                      Net Wt (g)
                    </Label>
                    <Input
                      id="n-wt"
                      type="number"
                      step="0.001"
                      placeholder={calculatedNetWt > 0 ? calculatedNetWt.toFixed(3) : "0.000"}
                      value={netWt}
                      onChange={(e) => setNetWt(e.target.value)}
                      className="bg-amber-50/70 dark:bg-amber-950/40 font-extrabold text-xs h-9 text-right font-mono text-amber-900 dark:text-amber-100 border-amber-300 dark:border-amber-800"
                    />
                  </div>

                  <div className="grid gap-1.5 col-span-6 sm:col-span-2 lg:col-span-2">
                    <Label htmlFor="tch" className="font-bold text-foreground text-xs whitespace-nowrap">
                      Tunch % <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      id="tch"
                      type="number"
                      step="0.1"
                      placeholder="91.6"
                      value={tunch}
                      onChange={(e) => setTunch(e.target.value)}
                      className="bg-background font-bold text-xs h-9 text-center font-mono text-amber-900 dark:text-amber-200 border-amber-200 dark:border-amber-900/50 focus:ring-2 focus:ring-amber-500/30"
                      required
                    />
                  </div>
                </div>

                {/* Auto Calculated Summary */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2">
                  <div className="p-3.5 rounded-xl border border-amber-300/80 bg-amber-500/10 dark:bg-amber-950/50 flex justify-between items-center font-bold text-xs shadow-2xs">
                    <span className="text-amber-900 dark:text-amber-200 flex items-center gap-2">
                      <div className="size-2 rounded-full bg-amber-500 animate-pulse" />
                      Auto Calculated Net Wt:
                    </span>
                    <span className="num text-base font-black text-amber-950 dark:text-amber-100">{effectiveNetWt.toFixed(3)} g</span>
                  </div>

                  <div className="p-3.5 rounded-xl border border-amber-300/80 bg-amber-500/10 dark:bg-amber-950/50 flex justify-between items-center font-bold text-xs shadow-2xs">
                    <span className="text-amber-900 dark:text-amber-200 flex items-center gap-2">
                      <div className="size-2 rounded-full bg-emerald-500 animate-pulse" />
                      Fine Gold Weight:
                    </span>
                    <span className="num text-base font-black text-amber-950 dark:text-amber-100">{fineGoldWt.toFixed(3)} g Fine</span>
                  </div>
                </div>
              </div>

              {/* Remark / Notes */}
              <div className="grid gap-1.5">
                <Label htmlFor="remark" className="font-bold text-foreground text-xs">
                  Remark / Notes
                </Label>
                <Input
                  id="remark"
                  placeholder="e.g. Kundan Meena Work / Special Order Batch"
                  value={remark}
                  onChange={(e) => setRemark(e.target.value)}
                  className="bg-background text-xs h-9 border-amber-200 dark:border-amber-900/50 focus:ring-2 focus:ring-amber-500/30"
                />
              </div>
            </div>

            <DialogFooter className="border-t border-border pt-4 mt-2">
              <Button type="button" variant="outline" className="h-9 px-4 font-semibold text-xs" onClick={() => setIsOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" className="h-9 px-5 gap-2 font-bold text-xs bg-amber-600 hover:bg-amber-700 active:bg-amber-800 text-white shadow-md transition-all">
                <Gem className="size-4" /> Save Stock Inward
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Inventory Stock Lot Modal Form */}
      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent className="sm:max-w-5xl md:max-w-6xl w-[95vw] border-amber-400/50 shadow-2xl max-h-[92vh] overflow-y-auto rounded-2xl p-6">
          <form onSubmit={handleUpdateInventory}>
            <DialogHeader className="border-b border-border pb-3">
              <DialogTitle className="flex items-center gap-2 text-base font-bold text-amber-950 dark:text-amber-300">
                <Pencil className="size-4 text-amber-600" />
                Edit Inventory Item
              </DialogTitle>
              <DialogDescription className="text-xs">
                Update Item Name, Pcs, Tunch %, Gross/Less/Net weight, and Remark.
              </DialogDescription>
            </DialogHeader>

            <div className="grid gap-4 py-4 text-xs">
              <div className="rounded-2xl border border-amber-300/80 bg-amber-50/50 dark:bg-amber-950/30 p-4 space-y-4 shadow-2xs">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-amber-900 dark:text-amber-300">
                  Inventory Details & Weights
                </p>

                {/* All 6 fields strictly in one single line */}
                <div className="grid grid-cols-12 gap-3 items-end">
                  <div className="grid gap-1.5 col-span-12 sm:col-span-4 lg:col-span-3">
                    <Label htmlFor="edit-name" className="font-bold text-foreground text-xs whitespace-nowrap">
                      Item Name <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      id="edit-name"
                      placeholder="Item Name"
                      value={editItemName}
                      onChange={(e) => setEditItemName(e.target.value)}
                      className="bg-background font-semibold text-xs h-9 border-amber-200 dark:border-amber-900/50 focus:ring-2 focus:ring-amber-500/30"
                      required
                    />
                  </div>

                  <div className="grid gap-1.5 col-span-6 sm:col-span-2 lg:col-span-1">
                    <Label htmlFor="edit-pcs" className="font-bold text-foreground text-xs whitespace-nowrap">
                      Pcs <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      id="edit-pcs"
                      type="number"
                      min="1"
                      value={editPieces}
                      onChange={(e) => setEditPieces(e.target.value)}
                      className="bg-background font-bold text-xs h-9 text-center border-amber-200 dark:border-amber-900/50 focus:ring-2 focus:ring-amber-500/30"
                      required
                    />
                  </div>

                  <div className="grid gap-1.5 col-span-6 sm:col-span-2 lg:col-span-2">
                    <Label htmlFor="edit-gross" className="font-bold text-foreground text-xs whitespace-nowrap">Gross Wt (g)</Label>
                    <Input
                      id="edit-gross"
                      type="number"
                      step="0.001"
                      value={editGrossWt}
                      onChange={(e) => setEditGrossWt(e.target.value)}
                      className="bg-background font-semibold text-xs h-9 text-right font-mono border-amber-200 dark:border-amber-900/50 focus:ring-2 focus:ring-amber-500/30"
                    />
                  </div>

                  <div className="grid gap-1.5 col-span-6 sm:col-span-2 lg:col-span-2">
                    <Label htmlFor="edit-less" className="font-bold text-foreground text-xs whitespace-nowrap">Less Wt (g)</Label>
                    <Input
                      id="edit-less"
                      type="number"
                      step="0.001"
                      value={editLessWt}
                      onChange={(e) => setEditLessWt(e.target.value)}
                      className="bg-background font-semibold text-xs h-9 text-right font-mono text-rose-600 dark:text-rose-400 border-amber-200 dark:border-amber-900/50 focus:ring-2 focus:ring-amber-500/30"
                    />
                  </div>

                  <div className="grid gap-1.5 col-span-6 sm:col-span-2 lg:col-span-2">
                    <Label htmlFor="edit-net" className="font-bold text-foreground text-xs whitespace-nowrap">Net Wt (g)</Label>
                    <Input
                      id="edit-net"
                      type="number"
                      step="0.001"
                      value={editNetWt}
                      onChange={(e) => setEditNetWt(e.target.value)}
                      className="bg-amber-50/70 dark:bg-amber-950/40 font-extrabold text-xs h-9 text-right font-mono text-amber-900 dark:text-amber-100 border-amber-300 dark:border-amber-800"
                    />
                  </div>

                  <div className="grid gap-1.5 col-span-6 sm:col-span-2 lg:col-span-2">
                    <Label htmlFor="edit-touch" className="font-bold text-foreground text-xs whitespace-nowrap">Tunch %</Label>
                    <Input
                      id="edit-touch"
                      type="number"
                      step="0.1"
                      value={editTunch}
                      onChange={(e) => setEditTunch(e.target.value)}
                      className="bg-background font-bold text-xs h-9 text-center font-mono text-amber-900 dark:text-amber-200 border-amber-200 dark:border-amber-900/50 focus:ring-2 focus:ring-amber-500/30"
                    />
                  </div>
                </div>
              </div>

              {/* Remark */}
              <div className="grid gap-1.5">
                <Label htmlFor="edit-remark" className="font-bold text-foreground text-xs">
                  Remark / Notes
                </Label>
                <Input
                  id="edit-remark"
                  placeholder="Remark / Note"
                  value={editRemark}
                  onChange={(e) => setEditRemark(e.target.value)}
                  className="bg-background text-xs h-9 border-amber-200 dark:border-amber-900/50 focus:ring-2 focus:ring-amber-500/30"
                />
              </div>
            </div>

            <DialogFooter className="border-t border-border pt-4 mt-2">
              <Button type="button" variant="outline" className="h-9 px-4 font-semibold text-xs" onClick={() => setIsEditOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" className="h-9 px-5 gap-2 font-bold text-xs bg-amber-600 hover:bg-amber-700 active:bg-amber-800 text-white shadow-md transition-all">
                <Pencil className="size-4" /> Save Changes & Update
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
