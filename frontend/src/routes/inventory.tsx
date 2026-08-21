import { useState, useEffect, useMemo } from "react";
import { useLocation } from "react-router-dom";
import { toast } from "sonner";
import {
  Plus,
  Gem,
  Scale,
  Boxes,
  Trash2,
  RefreshCw,
  Loader2,
  Search,
  Pencil,
  Printer,
  History,
  Barcode,
  ArrowLeftRight,
  DollarSign,
  AlertTriangle,
  Building2,
  Upload,
  Eye,
  SlidersHorizontal,
  FileText,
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
import {
  getLotsApi,
  createLotApi,
  updateLotApi,
  deleteLotApi,
  getInventoryLedgerApi,
  getProductStockLedgerApi,
  createStockAdjustmentApi,
  createStockTransferApi,
  getStockTransfersApi,
  receiveStockTransferApi,
  getStockValuationApi,
  getLowStockItemsApi,
  getDeadStockItemsApi,
  getLocationsApi,
  recalculateInventoryApi,
  importOpeningStockApi,
  getAuditLogApi,
} from "@/lib/api";

const inr = (val: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(val || 0);

export function InventoryPage() {
  const [activeTab, setActiveTab] = useState("current_stock");

  // Main Data States
  const [lotList, setLotList] = useState<any[]>([]);
  const [ledgerMovements, setLedgerMovements] = useState<any[]>([]);
  const [locations, setLocations] = useState<any[]>([]);
  const [transfers, setTransfers] = useState<any[]>([]);
  const [valuationData, setValuationData] = useState<any>(null);
  const [lowStockList, setLowStockList] = useState<any[]>([]);
  const [deadStockList, setDeadStockList] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Dialog States
  const [isAddProductOpen, setIsAddProductOpen] = useState(false);
  const [isEditProductOpen, setIsEditProductOpen] = useState(false);
  const [isAdjustmentOpen, setIsAdjustmentOpen] = useState(false);
  const [isTransferOpen, setIsTransferOpen] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [isTagModalOpen, setIsTagModalOpen] = useState(false);

  const [selectedLot, setSelectedLot] = useState<any>(null);
  const [productDetail, setProductDetail] = useState<any>(null);

  // Search & Filter States
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [locationFilter, setLocationFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");

  // Form States
  const [newProduct, setNewProduct] = useState<any>({
    lot: "",
    sku: "",
    barcode: "",
    itemName: "",
    category: "Gold Jewellery",
    subCategory: "Necklace",
    metal: "Gold",
    purity: "916 (22K)",
    tunch: 91.6,
    grossWeight: 0,
    weight: 0,
    lessWeight: 0,
    stoneWeight: 0,
    stoneType: "",
    stoneQuantity: 0,
    makingCharge: 0,
    makingChargeType: "Per Gram",
    ratePerGram: 7200,
    pieces: 1,
    openingQuantity: 1,
    openingGrossWeight: 0,
    openingNetWeight: 0,
    openingValue: 0,
    reorderLevel: 5,
    minimumStock: 1,
    locationId: "MAIN_VAULT",
    warehouse: "HQ Vault (Rajkot)",
    material: "",
    plating: "",
    baseMetal: "",
    remark: "",
  });

  const [adjustmentForm, setAdjustmentForm] = useState<any>({
    productId: "",
    physicalQuantity: 0,
    physicalGrossWeight: 0,
    physicalNetWeight: 0,
    reason: "Physical Count Correction",
    remarks: "",
  });

  const [transferForm, setTransferForm] = useState<any>({
    productId: "",
    fromLocationId: "MAIN_VAULT",
    fromLocationName: "HQ Vault (Rajkot)",
    toLocationId: "SHOWROOM_01",
    toLocationName: "Main Showroom - Jaipur",
    quantity: 1,
    grossWeight: 0,
    netWeight: 0,
    remarks: "",
  });

  const [importCsvText, setImportCsvText] = useState("");

  const fetchData = async () => {
    setLoading(true);
    try {
      const [lots, ledger, locs, trfs, val, low, dead, logs] = await Promise.all([
        getLotsApi(),
        getInventoryLedgerApi(),
        getLocationsApi(),
        getStockTransfersApi(),
        getStockValuationApi(),
        getLowStockItemsApi(),
        getDeadStockItemsApi(90),
        getAuditLogApi(),
      ]);

      setLotList(lots || []);
      setLedgerMovements(ledger || []);
      setLocations(locs || []);
      setTransfers(trfs || []);
      setValuationData(val);
      setLowStockList(low || []);
      setDeadStockList(dead || []);
      setAuditLogs(logs || []);
    } catch (err) {
      console.error("[Inventory Fetch Error]", err);
      toast.error("Failed to load inventory data");
    } finally {
      setLoading(false);
    }
  };

  const location = useLocation();

  useEffect(() => {
    fetchData();
  }, []);

  // Auto-open forms from URL query params & CustomEvent (shortcut key triggers)
  useEffect(() => {
    const handleCustomOpen = (e: any) => {
      const formId = e.detail;
      if (formId === "new_product") setIsAddProductOpen(true);
      else if (formId === "new_adjustment") setIsAdjustmentOpen(true);
      else if (formId === "new_transfer") setIsTransferOpen(true);
    };

    window.addEventListener("open-app-form", handleCustomOpen);

    const search = location.search;
    if (search.includes("new=1")) {
      setIsAddProductOpen(true);
    } else if (search.includes("action=adjustment")) {
      setIsAdjustmentOpen(true);
    } else if (search.includes("action=transfer")) {
      setIsTransferOpen(true);
    }

    return () => window.removeEventListener("open-app-form", handleCustomOpen);
  }, [location.search]);

  // Form Submission via Keyboard (Ctrl + Enter or Ctrl + S)
  useEffect(() => {
    const handleFormKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && (e.key === "Enter" || e.key.toLowerCase() === "s")) {
        e.preventDefault();
        if (isAddProductOpen) handleCreateProduct();
        else if (isEditProductOpen) handleUpdateProduct();
        else if (isAdjustmentOpen) handleAdjustmentSubmit();
        else if (isTransferOpen) handleTransferSubmit();
        else if (isImportOpen) handleCsvImport();
      }
    };
    window.addEventListener("keydown", handleFormKeyDown);
    return () => window.removeEventListener("keydown", handleFormKeyDown);
  }, [isAddProductOpen, isEditProductOpen, isAdjustmentOpen, isTransferOpen, isImportOpen, newProduct, selectedLot, adjustmentForm, transferForm, importCsvText]);

  // Summary Metrics
  const totalProducts = lotList.length;
  const totalPieces = lotList.reduce((s, item) => s + (Number(item.pieces) || 0), 0);
  const totalGrossWeight = lotList.reduce((s, item) => s + (Number(item.currentGrossWeight || item.grossWeight) || 0), 0);
  const totalNetWeight = lotList.reduce((s, item) => s + (Number(item.currentNetWeight || item.weight) || 0), 0);
  const totalValuation = valuationData?.totalValuation || lotList.reduce((s, item) => s + (Number(item.currentStockValue) || ((Number(item.ratePerGram) || 0) * (Number(item.weight) || 0))), 0);

  // Filtered Stock Items
  const filteredLots = useMemo(() => {
    return lotList.filter((item) => {
      const matchesSearch =
        !searchQuery ||
        (item.itemName && item.itemName.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (item.lot && item.lot.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (item.sku && item.sku.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (item.barcode && item.barcode.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (item.category && item.category.toLowerCase().includes(searchQuery.toLowerCase()));

      const matchesCategory = categoryFilter === "ALL" || item.category === categoryFilter;
      const matchesLocation = locationFilter === "ALL" || item.locationId === locationFilter;
      const matchesStatus = statusFilter === "ALL" || item.status === statusFilter;

      return matchesSearch && matchesCategory && matchesLocation && matchesStatus;
    });
  }, [lotList, searchQuery, categoryFilter, locationFilter, statusFilter]);

  // Handlers
  const handleCreateProduct = async () => {
    if (!newProduct.itemName) {
      toast.error("Product name is required");
      return;
    }
    try {
      const created = await createLotApi(newProduct);
      if (created) {
        toast.success(`Product ${created.lot || created.itemName} created!`);
        setIsAddProductOpen(false);
        fetchData();
      }
    } catch (err: any) {
      toast.error(err.message || "Error creating product");
    }
  };

  const handleUpdateProduct = async () => {
    if (!selectedLot) return;
    try {
      const updated = await updateLotApi(selectedLot._id, selectedLot);
      if (updated) {
        toast.success("Product updated successfully");
        setIsEditProductOpen(false);
        fetchData();
      }
    } catch (err: any) {
      toast.error(err.message || "Error updating product");
    }
  };

  const handleDeleteProduct = async (id: string, lotCode: string) => {
    if (!confirm(`Are you sure you want to delete ${lotCode}?`)) return;
    try {
      await deleteLotApi(id);
      toast.success("Product deleted");
      fetchData();
    } catch (err: any) {
      toast.error(err.message || "Error deleting product");
    }
  };

  const handleAdjustmentSubmit = async () => {
    if (!adjustmentForm.productId) {
      toast.error("Please select a product for adjustment");
      return;
    }
    try {
      await createStockAdjustmentApi(adjustmentForm);
      toast.success("Stock adjustment confirmed!");
      setIsAdjustmentOpen(false);
      fetchData();
    } catch (err: any) {
      toast.error(err.message || "Error performing adjustment");
    }
  };

  const handleTransferSubmit = async () => {
    if (!transferForm.productId) {
      toast.error("Please select a product to transfer");
      return;
    }
    try {
      await createStockTransferApi(transferForm);
      toast.success("Stock Transfer dispatched");
      setIsTransferOpen(false);
      fetchData();
    } catch (err: any) {
      toast.error(err.message || "Error initiating transfer");
    }
  };

  const handleReceiveTransfer = async (transferId: string) => {
    try {
      await receiveStockTransferApi(transferId);
      toast.success("Stock Transfer received");
      fetchData();
    } catch (err: any) {
      toast.error(err.message || "Error receiving transfer");
    }
  };

  const handleRecalculate = async () => {
    try {
      const res = await recalculateInventoryApi();
      toast.success(`Recalculated ${res.processed} items!`);
      fetchData();
    } catch (err: any) {
      toast.error(err.message || "Failed to recalculate");
    }
  };

  const handleCsvImport = async () => {
    if (!importCsvText.trim()) {
      toast.error("Paste CSV text to import");
      return;
    }
    try {
      const lines = importCsvText.trim().split("\n");
      const items: any[] = [];
      lines.forEach((line, idx) => {
        if (idx === 0 && line.toLowerCase().includes("sku")) return;
        const parts = line.split(",").map((p) => p.trim());
        if (parts.length >= 3) {
          items.push({
            sku: parts[0],
            barcode: parts[0],
            itemName: parts[1],
            category: parts[2] || "Gold Jewellery",
            openingQuantity: Number(parts[3] || 1),
            openingGrossWeight: Number(parts[4] || 0),
            openingNetWeight: Number(parts[5] || 0),
            ratePerGram: Number(parts[6] || 7200),
          });
        }
      });
      const res = await importOpeningStockApi(items);
      toast.success(res.message || "Imported successfully");
      setIsImportOpen(false);
      setImportCsvText("");
      fetchData();
    } catch (err: any) {
      toast.error(err.message || "CSV import error");
    }
  };

  const handleOpenProductDetail = async (item: any) => {
    setSelectedLot(item);
    setIsDetailOpen(true);
    try {
      const res = await getProductStockLedgerApi(item._id);
      setProductDetail(res);
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="mx-auto max-w-[1600px] space-y-4">
      <PageHeader
        title="Inventory Stock & Barcode Tags"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="outline" onClick={handleRecalculate} className="h-9 text-xs border-border bg-background shadow-2xs hover:bg-muted">
              <RefreshCw className="size-3.5 mr-1 text-muted-foreground" />
              Recalculate
            </Button>
            <Button size="sm" variant="outline" onClick={() => setIsImportOpen(true)} className="h-9 text-xs border-border bg-background shadow-2xs hover:bg-muted">
              <Upload className="size-3.5 mr-1 text-muted-foreground" />
              Import CSV
            </Button>
            <Button size="sm" variant="outline" onClick={() => setIsAdjustmentOpen(true)} className="h-9 text-xs border-border bg-background shadow-2xs hover:bg-muted">
              <SlidersHorizontal className="size-3.5 mr-1 text-muted-foreground" />
              Adjust
            </Button>
            <Button size="sm" variant="outline" onClick={() => setIsTransferOpen(true)} className="h-9 text-xs border-border bg-background shadow-2xs hover:bg-muted">
              <ArrowLeftRight className="size-3.5 mr-1 text-muted-foreground" />
              Transfer
            </Button>
            <Button size="sm" onClick={() => setIsAddProductOpen(true)} className="h-9 text-xs font-semibold bg-amber-600 hover:bg-amber-700 text-white shadow-2xs">
              <Plus className="size-3.5 mr-1" />
              New Product
            </Button>
          </div>
        }
      />

      {/* KPI Cards Bar */}
      <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-6">
        <StatCard label="Total Products" value={String(totalProducts)} icon={Boxes} tone="gold" />
        <StatCard label="Stock Quantity" value={`${totalPieces} Pcs`} icon={Gem} tone="gold" />
        <StatCard label="Gross Weight" value={grams(totalGrossWeight)} icon={Scale} tone="gold" />
        <StatCard label="Net Weight" value={grams(totalNetWeight)} icon={Scale} tone="gold" />
        <StatCard label="Stock Valuation" value={inr(totalValuation)} icon={DollarSign} tone="gold" />
        <StatCard label="Low Stock Alerts" value={String(lowStockList.length)} icon={AlertTriangle} tone="silver" />
      </div>

      {/* Main Software Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="bg-muted/60 p-1 border border-border/80 rounded-lg flex flex-wrap gap-1">
          <TabsTrigger value="current_stock" className="text-xs font-semibold px-3 py-1.5 data-[state=active]:bg-amber-500 data-[state=active]:text-slate-950 data-[state=active]:shadow-2xs">
            <Boxes className="size-3.5 mr-1" /> Current Stock
          </TabsTrigger>
          <TabsTrigger value="stock_ledger" className="text-xs font-semibold px-3 py-1.5 data-[state=active]:bg-amber-500 data-[state=active]:text-slate-950 data-[state=active]:shadow-2xs">
            <History className="size-3.5 mr-1" /> Movement Ledger
          </TabsTrigger>
          <TabsTrigger value="valuation" className="text-xs font-semibold px-3 py-1.5 data-[state=active]:bg-amber-500 data-[state=active]:text-slate-950 data-[state=active]:shadow-2xs">
            <DollarSign className="size-3.5 mr-1" /> Stock Valuation
          </TabsTrigger>
          <TabsTrigger value="transfers" className="text-xs font-semibold px-3 py-1.5 data-[state=active]:bg-amber-500 data-[state=active]:text-slate-950 data-[state=active]:shadow-2xs">
            <ArrowLeftRight className="size-3.5 mr-1" /> Transfers
          </TabsTrigger>
          <TabsTrigger value="low_dead_stock" className="text-xs font-semibold px-3 py-1.5 data-[state=active]:bg-amber-500 data-[state=active]:text-slate-950 data-[state=active]:shadow-2xs">
            <AlertTriangle className="size-3.5 mr-1" /> Low & Dead Stock
          </TabsTrigger>
          <TabsTrigger value="locations" className="text-xs font-semibold px-3 py-1.5 data-[state=active]:bg-amber-500 data-[state=active]:text-slate-950 data-[state=active]:shadow-2xs">
            <Building2 className="size-3.5 mr-1" /> Locations
          </TabsTrigger>
          <TabsTrigger value="audit_log" className="text-xs font-semibold px-3 py-1.5 data-[state=active]:bg-amber-500 data-[state=active]:text-slate-950 data-[state=active]:shadow-2xs">
            <FileText className="size-3.5 mr-1" /> Audit Log
          </TabsTrigger>
        </TabsList>

        {/* TAB 1: CURRENT STOCK TABLE */}
        <TabsContent value="current_stock" className="mt-4">
          <Panel title="Current Inventory Items">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="relative w-full sm:w-80">
                <Search className="size-4 absolute left-3 top-2.5 text-muted-foreground" />
                <Input
                  placeholder="Scan barcode, SKU, or name..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9 h-9 text-xs bg-background border-border/80 shadow-2xs focus-visible:ring-amber-500"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="h-9 rounded-md border border-border/80 bg-background px-3 py-1 text-xs text-foreground font-medium shadow-2xs focus:outline-none focus:ring-1 focus:ring-amber-500"
                >
                  <option value="ALL">All Categories</option>
                  <option value="Gold Jewellery">Gold Jewellery</option>
                  <option value="Silver Ornaments">Silver Ornaments</option>
                  <option value="Diamond Studded">Diamond Studded</option>
                  <option value="Imitation Jewellery">Imitation Jewellery</option>
                  <option value="Bullion Bar">Bullion Bar</option>
                </select>

                <select
                  value={locationFilter}
                  onChange={(e) => setLocationFilter(e.target.value)}
                  className="h-9 rounded-md border border-border/80 bg-background px-3 py-1 text-xs text-foreground font-medium shadow-2xs focus:outline-none focus:ring-1 focus:ring-amber-500"
                >
                  <option value="ALL">All Locations</option>
                  {locations.map((loc) => (
                    <option key={loc.locationId} value={loc.locationId}>
                      {loc.name}
                    </option>
                  ))}
                </select>

                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="h-9 rounded-md border border-border/80 bg-background px-3 py-1 text-xs text-foreground font-medium shadow-2xs focus:outline-none focus:ring-1 focus:ring-amber-500"
                >
                  <option value="ALL">All Stock Status</option>
                  <option value="In Stock">In Stock</option>
                  <option value="Low Stock">Low Stock</option>
                  <option value="Out of Stock">Out of Stock</option>
                </select>
              </div>
            </div>

            {loading ? (
              <div className="flex justify-center p-8">
                <Loader2 className="size-6 animate-spin text-amber-500" />
              </div>
            ) : filteredLots.length === 0 ? (
              <div className="text-center py-10 text-muted-foreground text-xs font-medium">
                No inventory items found matching filters.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-md border border-border/60">
                <Table className="text-xs">
                  <TableHeader className="bg-muted/50">
                    <TableRow className="border-border/60">
                      <TableHead className="font-semibold text-muted-foreground">SKU / Barcode</TableHead>
                      <TableHead className="font-semibold text-muted-foreground">Product Name</TableHead>
                      <TableHead className="font-semibold text-muted-foreground">Category / Metal</TableHead>
                      <TableHead className="font-semibold text-muted-foreground text-right">Quantity</TableHead>
                      <TableHead className="font-semibold text-muted-foreground text-right">Gross Wt</TableHead>
                      <TableHead className="font-semibold text-muted-foreground text-right">Net Wt</TableHead>
                      <TableHead className="font-semibold text-muted-foreground text-right">Stock Value</TableHead>
                      <TableHead className="font-semibold text-muted-foreground">Location</TableHead>
                      <TableHead className="font-semibold text-muted-foreground">Status</TableHead>
                      <TableHead className="font-semibold text-muted-foreground text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredLots.map((item) => {
                      const netW = Number(item.currentNetWeight || item.weight) || 0;
                      const val = Number(item.currentStockValue) || (item.ratePerGram ? item.ratePerGram * netW : 0);
                      const isLow = (item.pieces || 0) <= (item.reorderLevel || 5);
                      const isOut = (item.pieces || 0) <= 0;

                      return (
                        <TableRow key={item._id} className="border-border/60 hover:bg-muted/30 transition-colors">
                          <TableCell className="font-mono font-semibold text-amber-600 dark:text-amber-400">{item.sku || item.lot}</TableCell>
                          <TableCell className="font-semibold text-foreground">{item.itemName}</TableCell>
                          <TableCell className="text-muted-foreground font-medium">
                            {item.category} • {item.metal || "Gold"} {item.purity ? `(${item.purity})` : ""}
                          </TableCell>
                          <TableCell className="text-right font-bold text-foreground">{item.pieces || 0}</TableCell>
                          <TableCell className="text-right font-mono text-foreground/80">{grams(item.currentGrossWeight || item.grossWeight)}</TableCell>
                          <TableCell className="text-right font-mono font-semibold text-amber-700 dark:text-amber-300">{grams(netW)}</TableCell>
                          <TableCell className="text-right font-semibold text-emerald-600 dark:text-emerald-400">{inr(val)}</TableCell>
                          <TableCell className="text-muted-foreground font-medium">{item.warehouse || "HQ Vault"}</TableCell>
                          <TableCell>
                            <Badge className={isOut ? "bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950 dark:text-rose-300" : isLow ? "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950 dark:text-amber-300" : "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950 dark:text-emerald-300"}>
                              {isOut ? "Out of Stock" : isLow ? "Low Stock" : "In Stock"}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-1">
                              <Button size="icon" variant="ghost" className="size-7 text-muted-foreground hover:text-amber-600" onClick={() => handleOpenProductDetail(item)} title="View Detail">
                                <Eye className="size-3.5" />
                              </Button>
                              <Button size="icon" variant="ghost" className="size-7 text-muted-foreground hover:text-amber-600" onClick={() => { setSelectedLot(item); setIsTagModalOpen(true); }} title="Print Barcode Tag">
                                <Barcode className="size-3.5" />
                              </Button>
                              <Button size="icon" variant="ghost" className="size-7 text-muted-foreground hover:text-sky-600" onClick={() => { setSelectedLot({ ...item }); setIsEditProductOpen(true); }} title="Edit Product">
                                <Pencil className="size-3.5" />
                              </Button>
                              <Button size="icon" variant="ghost" className="size-7 text-muted-foreground hover:text-rose-600" onClick={() => handleDeleteProduct(item._id, item.lot)} title="Delete Product">
                                <Trash2 className="size-3.5" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </Panel>
        </TabsContent>

        {/* TAB 2: CENTRALIZED MOVEMENT LEDGER */}
        <TabsContent value="stock_ledger" className="mt-4">
          <Panel title="Stock Movement Accounting Ledger">
            <div className="overflow-x-auto rounded-md border border-border/60">
              <Table className="text-xs">
                <TableHeader className="bg-muted/50">
                  <TableRow className="border-border/60">
                    <TableHead className="font-semibold text-muted-foreground">Date</TableHead>
                    <TableHead className="font-semibold text-muted-foreground">Type</TableHead>
                    <TableHead className="font-semibold text-muted-foreground">Reference</TableHead>
                    <TableHead className="font-semibold text-muted-foreground">Product / SKU</TableHead>
                    <TableHead className="font-semibold text-muted-foreground">Location</TableHead>
                    <TableHead className="font-semibold text-muted-foreground text-right">In Qty</TableHead>
                    <TableHead className="font-semibold text-muted-foreground text-right">Out Qty</TableHead>
                    <TableHead className="font-bold text-amber-600 dark:text-amber-400 text-right">Closing Qty</TableHead>
                    <TableHead className="font-semibold text-muted-foreground text-right">Net Wt In</TableHead>
                    <TableHead className="font-semibold text-muted-foreground text-right">Net Wt Out</TableHead>
                    <TableHead className="font-bold text-amber-600 dark:text-amber-400 text-right">Closing Net Wt</TableHead>
                    <TableHead className="font-semibold text-muted-foreground text-right">Value</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {ledgerMovements.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={12} className="text-center py-8 text-muted-foreground font-medium">No stock movements recorded yet.</TableCell>
                    </TableRow>
                  ) : (
                    ledgerMovements.map((mov) => {
                      const isIn = ["OPENING", "PURCHASE", "STOCK_IN", "SALE_RETURN", "ADJUSTMENT_IN", "TRANSFER_IN", "FOUND"].includes(mov.movementType);
                      return (
                        <TableRow key={mov._id || mov.movementId} className="border-border/60 hover:bg-muted/30">
                          <TableCell className="text-muted-foreground whitespace-nowrap">{new Date(mov.date || mov.createdAt).toLocaleDateString("en-IN")}</TableCell>
                          <TableCell>
                            <Badge className={isIn ? "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950 dark:text-emerald-300" : "bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950 dark:text-rose-300"}>
                              {mov.movementType}
                            </Badge>
                          </TableCell>
                          <TableCell className="font-mono text-foreground font-medium">{mov.referenceId || "Direct"}</TableCell>
                          <TableCell className="font-semibold text-foreground">{mov.productName || mov.sku}</TableCell>
                          <TableCell className="text-muted-foreground font-medium">{mov.locationName || "HQ Vault"}</TableCell>
                          <TableCell className="text-right font-semibold text-emerald-600 dark:text-emerald-400">{mov.quantityIn || 0}</TableCell>
                          <TableCell className="text-right font-semibold text-rose-600 dark:text-rose-400">{mov.quantityOut || 0}</TableCell>
                          <TableCell className="text-right font-bold text-amber-600 dark:text-amber-400 bg-amber-50/50 dark:bg-amber-950/20">{mov.closingQty ?? mov.quantityIn}</TableCell>
                          <TableCell className="text-right font-mono text-emerald-600 dark:text-emerald-400">{mov.netWeightIn ? grams(mov.netWeightIn) : "-"}</TableCell>
                          <TableCell className="text-right font-mono text-rose-600 dark:text-rose-400">{mov.netWeightOut ? grams(mov.netWeightOut) : "-"}</TableCell>
                          <TableCell className="text-right font-bold text-amber-600 dark:text-amber-400 bg-amber-50/50 dark:bg-amber-950/20">{grams(mov.closingNetWt ?? mov.netWeightIn)}</TableCell>
                          <TableCell className="text-right font-semibold text-foreground">{inr(mov.totalValue || 0)}</TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </div>
          </Panel>
        </TabsContent>

        {/* TAB 3: VALUATION REPORT */}
        <TabsContent value="valuation" className="mt-4">
          <Panel title="Stock Valuation (Weighted Average Cost Method)">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 mb-4">
              <div className="bg-background p-3.5 rounded-lg border border-border/80 shadow-2xs">
                <div className="text-xs font-semibold text-muted-foreground">Total Stock Valuation</div>
                <div className="text-xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">{inr(totalValuation)}</div>
              </div>
              <div className="bg-background p-3.5 rounded-lg border border-border/80 shadow-2xs">
                <div className="text-xs font-semibold text-muted-foreground">Total Stock Quantity</div>
                <div className="text-xl font-bold text-amber-600 dark:text-amber-400 mt-1">{totalPieces} Pcs</div>
              </div>
              <div className="bg-background p-3.5 rounded-lg border border-border/80 shadow-2xs">
                <div className="text-xs font-semibold text-muted-foreground">Total Net Weight</div>
                <div className="text-xl font-bold text-sky-600 dark:text-sky-400 mt-1">{grams(totalNetWeight)}</div>
              </div>
            </div>

            <div className="overflow-x-auto rounded-md border border-border/60">
              <Table className="text-xs">
                <TableHeader className="bg-muted/50">
                  <TableRow className="border-border/60">
                    <TableHead className="font-semibold text-muted-foreground">SKU / Lot</TableHead>
                    <TableHead className="font-semibold text-muted-foreground">Product Name</TableHead>
                    <TableHead className="font-semibold text-muted-foreground">Category</TableHead>
                    <TableHead className="font-semibold text-muted-foreground text-right">Quantity</TableHead>
                    <TableHead className="font-semibold text-muted-foreground text-right">Net Weight</TableHead>
                    <TableHead className="font-semibold text-muted-foreground text-right">Avg Rate / Gram</TableHead>
                    <TableHead className="font-bold text-emerald-600 dark:text-emerald-400 text-right">Total Valuation</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {lotList.map((item) => {
                    const netW = Number(item.currentNetWeight || item.weight) || 0;
                    const rate = Number(item.ratePerGram) || (item.currentStockValue && netW ? item.currentStockValue / netW : 0);
                    const val = Number(item.currentStockValue) || rate * netW;
                    return (
                      <TableRow key={item._id} className="border-border/60 hover:bg-muted/30">
                        <TableCell className="font-mono font-semibold text-amber-600 dark:text-amber-400">{item.sku || item.lot}</TableCell>
                        <TableCell className="font-semibold text-foreground">{item.itemName}</TableCell>
                        <TableCell className="text-muted-foreground font-medium">{item.category}</TableCell>
                        <TableCell className="text-right font-medium">{item.pieces || 0}</TableCell>
                        <TableCell className="text-right font-mono">{grams(netW)}</TableCell>
                        <TableCell className="text-right font-mono">{inr(rate)} /g</TableCell>
                        <TableCell className="text-right font-bold text-emerald-600 dark:text-emerald-400">{inr(val)}</TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </Panel>
        </TabsContent>

        {/* TAB 4: TRANSFERS */}
        <TabsContent value="transfers" className="mt-4">
          <Panel title="Multi-Location Stock Transfer History">
            <div className="overflow-x-auto rounded-md border border-border/60">
              <Table className="text-xs">
                <TableHeader className="bg-muted/50">
                  <TableRow className="border-border/60">
                    <TableHead className="font-semibold text-muted-foreground">Transfer #</TableHead>
                    <TableHead className="font-semibold text-muted-foreground">Date</TableHead>
                    <TableHead className="font-semibold text-muted-foreground">From Location</TableHead>
                    <TableHead className="font-semibold text-muted-foreground">To Location</TableHead>
                    <TableHead className="font-semibold text-muted-foreground text-right">Total Qty</TableHead>
                    <TableHead className="font-semibold text-muted-foreground text-right">Total Net Wt</TableHead>
                    <TableHead className="font-semibold text-muted-foreground">Status</TableHead>
                    <TableHead className="font-semibold text-muted-foreground text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {transfers.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={8} className="text-center py-8 text-muted-foreground font-medium">No stock transfers recorded.</TableCell>
                    </TableRow>
                  ) : (
                    transfers.map((trf) => (
                      <TableRow key={trf._id} className="border-border/60 hover:bg-muted/30">
                        <TableCell className="font-mono font-semibold text-amber-600 dark:text-amber-400">{trf.transferNumber}</TableCell>
                        <TableCell className="text-muted-foreground">{new Date(trf.date || trf.createdAt).toLocaleDateString("en-IN")}</TableCell>
                        <TableCell className="font-medium text-foreground">{trf.fromLocationName}</TableCell>
                        <TableCell className="font-medium text-foreground">{trf.toLocationName}</TableCell>
                        <TableCell className="text-right font-bold">{trf.totalQuantity}</TableCell>
                        <TableCell className="text-right font-mono">{grams(trf.totalNetWeight)}</TableCell>
                        <TableCell>
                          <Badge className={trf.status === "RECEIVED" ? "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950 dark:text-emerald-300" : "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950 dark:text-amber-300 animate-pulse"}>
                            {trf.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          {trf.status === "SENT" && (
                            <Button size="sm" className="h-7 text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-semibold" onClick={() => handleReceiveTransfer(trf._id)}>
                              Receive Stock
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </Panel>
        </TabsContent>

        {/* TAB 5: LOW & DEAD STOCK */}
        <TabsContent value="low_dead_stock" className="mt-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Panel title="Low Stock Alerts">
              <div className="space-y-2">
                {lowStockList.length === 0 ? (
                  <div className="text-muted-foreground text-xs py-6 text-center font-medium">No low stock items. Everything is healthy!</div>
                ) : (
                  lowStockList.map((item) => (
                    <div key={item._id} className="flex items-center justify-between bg-background p-3 rounded-lg border border-border/80 shadow-2xs text-xs">
                      <div>
                        <div className="font-semibold text-foreground">{item.itemName}</div>
                        <div className="text-muted-foreground font-mono text-[11px]">{item.sku} • Reorder: {item.reorderLevel}</div>
                      </div>
                      <div className="text-right">
                        <span className="text-rose-600 dark:text-rose-400 font-bold">{item.pieces || 0} Pcs left</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </Panel>

            <Panel title="Dead Stock (> 90 Days No Sales)">
              <div className="space-y-2">
                {deadStockList.length === 0 ? (
                  <div className="text-muted-foreground text-xs py-6 text-center font-medium">No dead stock detected. Fast moving inventory!</div>
                ) : (
                  deadStockList.map((item) => (
                    <div key={item._id} className="flex items-center justify-between bg-background p-3 rounded-lg border border-border/80 shadow-2xs text-xs">
                      <div>
                        <div className="font-semibold text-foreground">{item.itemName}</div>
                        <div className="text-muted-foreground font-mono text-[11px]">{item.sku} • {item.pieces} Pcs in vault</div>
                      </div>
                      <div className="text-right">
                        <Badge className="bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-950 dark:text-rose-300">{item.daysUnsold || 90}+ days idle</Badge>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </Panel>
          </div>
        </TabsContent>

        {/* TAB 6: LOCATIONS MASTER */}
        <TabsContent value="locations" className="mt-4">
          <Panel title="Store & Vault Locations Master">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {locations.map((loc) => (
                <div key={loc.locationId} className="bg-background p-4 rounded-lg border border-border/80 shadow-2xs text-xs space-y-1.5">
                  <div className="font-bold text-amber-600 dark:text-amber-400 flex items-center justify-between">
                    <span>{loc.name}</span>
                    {loc.isDefault && <Badge className="bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950 dark:text-amber-300 text-[10px]">Default</Badge>}
                  </div>
                  <div className="text-foreground font-medium">Type: {loc.type}</div>
                  <div className="text-muted-foreground">City: {loc.city || "Jaipur"}</div>
                  <div className="text-muted-foreground">Contact: {loc.contactPerson || "Manager"}</div>
                </div>
              ))}
            </div>
          </Panel>
        </TabsContent>

        {/* TAB 7: AUDIT LOG */}
        <TabsContent value="audit_log" className="mt-4">
          <Panel title="Inventory Action Audit Trail">
            <div className="overflow-x-auto rounded-md border border-border/60">
              <Table className="text-xs">
                <TableHeader className="bg-muted/50">
                  <TableRow className="border-border/60">
                    <TableHead className="font-semibold text-muted-foreground">Date</TableHead>
                    <TableHead className="font-semibold text-muted-foreground">User</TableHead>
                    <TableHead className="font-semibold text-muted-foreground">Action</TableHead>
                    <TableHead className="font-semibold text-muted-foreground">Product / SKU</TableHead>
                    <TableHead className="font-semibold text-muted-foreground">Previous State</TableHead>
                    <TableHead className="font-semibold text-muted-foreground">New State</TableHead>
                    <TableHead className="font-semibold text-muted-foreground">Reference</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {auditLogs.map((log) => (
                    <TableRow key={log._id} className="border-border/60 hover:bg-muted/30">
                      <TableCell className="text-muted-foreground whitespace-nowrap">{new Date(log.date || log.createdAt).toLocaleString("en-IN")}</TableCell>
                      <TableCell className="font-semibold text-foreground">{log.user || "Admin"}</TableCell>
                      <TableCell><Badge className="bg-muted text-foreground border-border">{log.action}</Badge></TableCell>
                      <TableCell className="font-mono text-amber-600 dark:text-amber-400 font-semibold">{log.productName || log.sku}</TableCell>
                      <TableCell className="text-muted-foreground">{log.previousValue}</TableCell>
                      <TableCell className="text-foreground font-medium">{log.newValue}</TableCell>
                      <TableCell className="text-muted-foreground">{log.reference}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </Panel>
        </TabsContent>
      </Tabs>

      {/* DIALOG 1: ADD PRODUCT / OPENING STOCK */}
      <Dialog open={isAddProductOpen} onOpenChange={setIsAddProductOpen}>
        <DialogContent className="bg-background border-border text-foreground max-w-xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-amber-600 dark:text-amber-400 text-base font-bold flex items-center gap-2">
              <Plus className="size-4" /> Add Inventory Product Master & Opening Stock
            </DialogTitle>
          </DialogHeader>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <Label>Product Name *</Label>
              <Input value={newProduct.itemName} onChange={(e) => setNewProduct({ ...newProduct, itemName: e.target.value })} placeholder="e.g. Royal Gold Necklace 22K" className="bg-background border-border mt-1 h-9" />
            </div>
            <div>
              <Label>SKU / Lot Code (Auto if empty)</Label>
              <Input value={newProduct.sku} onChange={(e) => setNewProduct({ ...newProduct, sku: e.target.value })} placeholder="e.g. NECK-001" className="bg-background border-border mt-1 h-9 font-mono" />
            </div>
            <div>
              <Label>Category</Label>
              <select value={newProduct.category} onChange={(e) => setNewProduct({ ...newProduct, category: e.target.value })} className="w-full rounded-md border border-border bg-background px-3 py-1.5 mt-1 h-9 text-xs">
                <option>Gold Jewellery</option>
                <option>Silver Ornaments</option>
                <option>Diamond Studded</option>
                <option>Imitation Jewellery</option>
                <option>Bullion Bar</option>
              </select>
            </div>
            <div>
              <Label>Metal & Purity</Label>
              <div className="flex gap-2 mt-1">
                <Input value={newProduct.metal} onChange={(e) => setNewProduct({ ...newProduct, metal: e.target.value })} placeholder="Gold" className="bg-background border-border h-9" />
                <Input value={newProduct.purity} onChange={(e) => setNewProduct({ ...newProduct, purity: e.target.value })} placeholder="916 (22K)" className="bg-background border-border h-9" />
              </div>
            </div>

            <div>
              <Label>Opening Pieces (Qty)</Label>
              <Input type="number" value={newProduct.pieces} onChange={(e) => setNewProduct({ ...newProduct, pieces: Number(e.target.value), openingQuantity: Number(e.target.value) })} className="bg-background border-border mt-1 h-9 font-bold text-amber-600 dark:text-amber-400" />
            </div>
            <div>
              <Label>Rate Per Gram (₹)</Label>
              <Input type="number" value={newProduct.ratePerGram} onChange={(e) => setNewProduct({ ...newProduct, ratePerGram: Number(e.target.value) })} className="bg-background border-border mt-1 h-9 font-bold text-emerald-600 dark:text-emerald-400" />
            </div>
            <div>
              <Label>Gross Weight (grams)</Label>
              <Input type="number" value={newProduct.grossWeight} onChange={(e) => setNewProduct({ ...newProduct, grossWeight: Number(e.target.value), openingGrossWeight: Number(e.target.value) })} className="bg-background border-border mt-1 h-9" />
            </div>
            <div>
              <Label>Net Weight (grams)</Label>
              <Input type="number" value={newProduct.weight} onChange={(e) => setNewProduct({ ...newProduct, weight: Number(e.target.value), openingNetWeight: Number(e.target.value) })} className="bg-background border-border mt-1 h-9" />
            </div>

            {newProduct.category === "Imitation Jewellery" && (
              <>
                <div>
                  <Label>Plating / Polish</Label>
                  <Input value={newProduct.plating} onChange={(e) => setNewProduct({ ...newProduct, plating: e.target.value })} placeholder="18K Gold Plated / Matte" className="bg-background border-border mt-1 h-9" />
                </div>
                <div>
                  <Label>Base Metal / Material</Label>
                  <Input value={newProduct.baseMetal} onChange={(e) => setNewProduct({ ...newProduct, baseMetal: e.target.value })} placeholder="Brass / Copper / Zinc" className="bg-background border-border mt-1 h-9" />
                </div>
              </>
            )}

            <div>
              <Label>Reorder Alert Level</Label>
              <Input type="number" value={newProduct.reorderLevel} onChange={(e) => setNewProduct({ ...newProduct, reorderLevel: Number(e.target.value) })} className="bg-background border-border mt-1 h-9" />
            </div>
            <div>
              <Label>Storage Location</Label>
              <select value={newProduct.locationId} onChange={(e) => setNewProduct({ ...newProduct, locationId: e.target.value })} className="w-full rounded-md border border-border bg-background px-3 py-1.5 mt-1 h-9 text-xs">
                {locations.map((loc) => (
                  <option key={loc.locationId} value={loc.locationId}>
                    {loc.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <DialogFooter className="mt-4">
            <Button variant="outline" size="sm" onClick={() => setIsAddProductOpen(false)}>Cancel</Button>
            <Button size="sm" onClick={handleCreateProduct} className="bg-amber-600 hover:bg-amber-700 text-white font-semibold">Save Product</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* DIALOG 2: STOCK ADJUSTMENT */}
      <Dialog open={isAdjustmentOpen} onOpenChange={setIsAdjustmentOpen}>
        <DialogContent className="bg-background border-border text-foreground max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-amber-600 dark:text-amber-400 flex items-center gap-2 text-base font-bold">
              <SlidersHorizontal className="size-4" /> Physical Stock Adjustment
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 text-xs">
            <div>
              <Label>Select Product *</Label>
              <select
                value={adjustmentForm.productId}
                onChange={(e) => setAdjustmentForm({ ...adjustmentForm, productId: e.target.value })}
                className="w-full rounded-md border border-border bg-background px-3 py-1.5 mt-1 h-9 text-xs"
              >
                <option value="">-- Choose Product --</option>
                {lotList.map((item) => (
                  <option key={item._id} value={item._id}>
                    {item.itemName} ({item.sku}) - System Qty: {item.pieces || 0}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label>Physical Counted Quantity *</Label>
              <Input
                type="number"
                value={adjustmentForm.physicalQuantity}
                onChange={(e) => setAdjustmentForm({ ...adjustmentForm, physicalQuantity: Number(e.target.value) })}
                className="bg-background border-border mt-1 h-9 font-bold text-amber-600 dark:text-amber-400"
              />
            </div>
            <div>
              <Label>Reason *</Label>
              <select
                value={adjustmentForm.reason}
                onChange={(e) => setAdjustmentForm({ ...adjustmentForm, reason: e.target.value })}
                className="w-full rounded-md border border-border bg-background px-3 py-1.5 mt-1 h-9 text-xs"
              >
                <option>Physical Count Correction</option>
                <option>Damage</option>
                <option>Missing Stock</option>
                <option>Found Stock</option>
                <option>Data Correction</option>
                <option>Opening Correction</option>
                <option>Other</option>
              </select>
            </div>
            <div>
              <Label>Remarks / Audit Note</Label>
              <Input
                value={adjustmentForm.remarks}
                onChange={(e) => setAdjustmentForm({ ...adjustmentForm, remarks: e.target.value })}
                placeholder="Audit note"
                className="bg-background border-border mt-1 h-9"
              />
            </div>
          </div>
          <DialogFooter className="mt-4">
            <Button variant="outline" size="sm" onClick={() => setIsAdjustmentOpen(false)}>Cancel</Button>
            <Button size="sm" onClick={handleAdjustmentSubmit} className="bg-amber-600 hover:bg-amber-700 text-white font-semibold">Confirm Adjustment</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* DIALOG 3: STOCK TRANSFER */}
      <Dialog open={isTransferOpen} onOpenChange={setIsTransferOpen}>
        <DialogContent className="bg-background border-border text-foreground max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-amber-600 dark:text-amber-400 flex items-center gap-2 text-base font-bold">
              <ArrowLeftRight className="size-4" /> Inter-Location Stock Transfer
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 text-xs">
            <div>
              <Label>Product *</Label>
              <select
                value={transferForm.productId}
                onChange={(e) => setTransferForm({ ...transferForm, productId: e.target.value })}
                className="w-full rounded-md border border-border bg-background px-3 py-1.5 mt-1 h-9 text-xs"
              >
                <option value="">-- Choose Product --</option>
                {lotList.map((item) => (
                  <option key={item._id} value={item._id}>
                    {item.itemName} ({item.sku})
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label>From Location</Label>
                <select
                  value={transferForm.fromLocationId}
                  onChange={(e) => {
                    const loc = locations.find((l) => l.locationId === e.target.value);
                    setTransferForm({ ...transferForm, fromLocationId: e.target.value, fromLocationName: loc?.name || e.target.value });
                  }}
                  className="w-full rounded-md border border-border bg-background px-2.5 py-1.5 mt-1 h-9 text-xs"
                >
                  {locations.map((loc) => (
                    <option key={loc.locationId} value={loc.locationId}>
                      {loc.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <Label>To Location</Label>
                <select
                  value={transferForm.toLocationId}
                  onChange={(e) => {
                    const loc = locations.find((l) => l.locationId === e.target.value);
                    setTransferForm({ ...transferForm, toLocationId: e.target.value, toLocationName: loc?.name || e.target.value });
                  }}
                  className="w-full rounded-md border border-border bg-background px-2.5 py-1.5 mt-1 h-9 text-xs"
                >
                  {locations.map((loc) => (
                    <option key={loc.locationId} value={loc.locationId}>
                      {loc.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <Label>Quantity (Pcs)</Label>
              <Input
                type="number"
                value={transferForm.quantity}
                onChange={(e) => setTransferForm({ ...transferForm, quantity: Number(e.target.value) })}
                className="bg-background border-border mt-1 h-9 font-bold text-amber-600 dark:text-amber-400"
              />
            </div>
          </div>
          <DialogFooter className="mt-4">
            <Button variant="outline" size="sm" onClick={() => setIsTransferOpen(false)}>Cancel</Button>
            <Button size="sm" onClick={handleTransferSubmit} className="bg-amber-600 hover:bg-amber-700 text-white font-semibold">Dispatch Transfer</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* DIALOG 4: CSV IMPORT */}
      <Dialog open={isImportOpen} onOpenChange={setIsImportOpen}>
        <DialogContent className="bg-background border-border text-foreground max-w-md">
          <DialogHeader>
            <DialogTitle className="text-amber-600 dark:text-amber-400 flex items-center gap-2 text-base font-bold">
              <Upload className="size-4" /> Bulk CSV Opening Stock Import
            </DialogTitle>
            <DialogDescription className="text-muted-foreground text-xs">
              CSV Format: <code className="text-amber-600 dark:text-amber-400 font-mono">SKU, ProductName, Category, Qty, GrossWt, NetWt, Rate</code>
            </DialogDescription>
          </DialogHeader>

          <textarea
            rows={6}
            value={importCsvText}
            onChange={(e) => setImportCsvText(e.target.value)}
            placeholder={`SKU-001, Royal Gold Ring, Gold Jewellery, 10, 50, 45, 7200\nSKU-002, Diamond Pendant, Diamond Studded, 5, 20, 18, 9500`}
            className="w-full rounded-md border border-border bg-background p-3 text-xs font-mono text-foreground focus:outline-none focus:ring-1 focus:ring-amber-500"
          />

          <DialogFooter className="mt-3">
            <Button variant="outline" size="sm" onClick={() => setIsImportOpen(false)}>Cancel</Button>
            <Button size="sm" onClick={handleCsvImport} className="bg-amber-600 hover:bg-amber-700 text-white font-semibold">Import Products</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* DIALOG 5: BARCODE PRINT TAG */}
      {selectedLot && (
        <Dialog open={isTagModalOpen} onOpenChange={setIsTagModalOpen}>
          <DialogContent className="bg-background border-border text-foreground max-w-xs text-center">
            <DialogHeader>
              <DialogTitle className="text-amber-600 dark:text-amber-400 text-sm font-bold">Jewellery Barcode Tag</DialogTitle>
            </DialogHeader>
            <div className="p-3 bg-white text-slate-950 rounded font-sans space-y-1 my-2 border border-slate-200 shadow-2xs">
              <div className="font-extrabold text-xs uppercase">{selectedLot.itemName}</div>
              <div className="font-mono text-[11px] text-slate-700">SKU: {selectedLot.sku || selectedLot.lot}</div>
              <div className="font-bold text-[11px] text-amber-800">{selectedLot.metal} {selectedLot.purity} • G: {grams(selectedLot.currentGrossWeight || selectedLot.grossWeight)} • N: {grams(selectedLot.currentNetWeight || selectedLot.weight)}</div>
              <div className="flex justify-center py-1">
                <Barcode className="h-10 w-40 text-slate-950" />
              </div>
              <div className="font-mono text-[9px] text-slate-500">* {selectedLot.barcode || selectedLot.sku || selectedLot.lot} *</div>
            </div>
            <DialogFooter>
              <Button size="sm" onClick={() => window.print()} className="w-full bg-amber-600 hover:bg-amber-700 text-white gap-1.5 text-xs font-semibold">
                <Printer className="size-3.5" /> Print Tag
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
export default InventoryPage;
