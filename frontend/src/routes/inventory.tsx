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
  Layers,
  CheckCircle2,
  X,
  PlusCircle,
  Hammer,
  FileSpreadsheet,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

import { PageHeader, Panel, StatCard } from "@/components/erp/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { UniversalLedger } from "@/components/ledger/UniversalLedger";
import { Checkbox } from "@/components/ui/checkbox";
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
import { grams } from "@/lib/erp-data";
import {
  getLotsApi,
  createLotApi,
  updateLotApi,
  deleteLotApi,
  getInventoryLedgerApi,
  deleteStockMovementApi,
  getProductStockLedgerApi,
  createStockAdjustmentApi,
  createStockTransferApi,
  getStockTransfersApi,
  receiveStockTransferApi,
  getStockValuationApi,
  getLowStockItemsApi,
  getDeadStockItemsApi,
  getLocationsApi,
  createLocationApi,
  recalculateInventoryApi,
  importOpeningStockApi,
  getAuditLogApi,
  getKarigarsApi,
  issueMetalFromInventoryApi,
} from "@/lib/api";
import { KarigarReceiveWizardModal } from "@/components/karigar/KarigarReceiveWizardModal";
import {
  exportInventoryToExcel,
  exportInventoryToPdf,
  exportStockLedgerToExcel,
  exportStockLedgerToPdf,
} from "@/lib/inventoryExport";

const inr = (val: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(val || 0);

// Item Master Specs Lookup Dictionary (MMI ERP)
const ITEM_MASTER_DEFAULTS: Record<string, { stamp: string; tunch: number; wstg: number; unit: string }> = {
  BENGAL: { stamp: "22K", tunch: 92.0, wstg: 4.0, unit: "Gm" },
  "LADIES RING": { stamp: "22K", tunch: 92.0, wstg: 4.5, unit: "Gm" },
  "GOLD CHAIN": { stamp: "22K", tunch: 91.6, wstg: 3.0, unit: "Gm" },
  "KUNDAN HAR": { stamp: "22K", tunch: 91.6, wstg: 8.0, unit: "Gm" },
  "24K FINE GOLD BAR": { stamp: "24K", tunch: 100.0, wstg: 0.0, unit: "Gm" },
  "SILVER PAYAL": { stamp: "925", tunch: 92.5, wstg: 0.0, unit: "Gm" },
  "TEMPLE JADAU RING": { stamp: "22K", tunch: 91.6, wstg: 5.0, unit: "Gm" },
  BANGLES: { stamp: "22K", tunch: 92.0, wstg: 4.0, unit: "Gm" },
};

// OPEN.STOCK Voucher Item Row Interface (MMI ERP Screenshots 1 & 2)
interface OpenStockRow {
  id: string;
  itemName: string;
  stamp: string; // 22K, 24K, 18K
  unit: string; // Gm, Pc, Kg
  pc?: number | ""; // Optional Pieces
  grossWeight: number;
  lessWeight: number;
  netWeight: number; // Gross - Less
  tunch: number; // Touch % (e.g. 92.00)
  wstg: number; // Wastage % (e.g. 4.00, 4.50)
  rate: number; // Rate per gram
  labourRate: number;
  labourOn: string; // Wt / Pc
  otherCharges: number;
  goldFineWeight: number; // Formula: Net.Wt * ((Tunch + Wstg) / 100)
  silverFineWeight: number;
  total: number;
}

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



  // OPEN.STOCK Opening Stock Voucher Modal State
  const [isOpenStockModalOpen, setIsOpenStockModalOpen] = useState(false);
  const [openStockDate, setOpenStockDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [openStockBillNo, setOpenStockBillNo] = useState("");
  const [openStockNarration, setOpenStockNarration] = useState("");
  const [openStockWarehouse, setOpenStockWarehouse] = useState("");


  // Print Popup inside OPEN.STOCK
  const [isOpenStockPrintOpen, setIsOpenStockPrintOpen] = useState(false);

  // Initial Clean Row for Manual Data Entry
  const [openStockRows, setOpenStockRows] = useState<OpenStockRow[]>([
    {
      id: "1",
      itemName: "",
      stamp: "",
      unit: "Gm",
      pc: "",
      grossWeight: 0,
      lessWeight: 0,
      netWeight: 0,
      tunch: 0,
      wstg: 0,
      rate: 0,
      labourRate: 0,
      labourOn: "Wt",
      otherCharges: 0,
      goldFineWeight: 0,
      silverFineWeight: 0,
      total: 0,
    },
  ]);

  // Dialog States
  const [isAddProductOpen, setIsAddProductOpen] = useState(false);
  const [isEditProductOpen, setIsEditProductOpen] = useState(false);
  const [isAdjustmentOpen, setIsAdjustmentOpen] = useState(false);
  const [isTransferOpen, setIsTransferOpen] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [isDetailOpen, setIsDetailOpen] = useState(false);

  // Issue Pure Metal & Receive Finished Goods from Karigar
  const [isIssueMetalOpen, setIsIssueMetalOpen] = useState(false);
  const [isReceiveFromKarigarOpen, setIsReceiveFromKarigarOpen] = useState(false);
  const [karigarList, setKarigarList] = useState<any[]>([]);
  const [issueMetalForm, setIssueMetalForm] = useState<any>({
    lotId: "",
    karigarId: "",
    weightIssued: "",
    piecesIssued: "1",
    itemName: "",
    targetPurity: "22K (91.6%)",
    expectedDate: "",
    remarks: "",
  });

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
    ratePerGram: 0,
    pieces: 1,
    openingQuantity: 1,
    openingGrossWeight: 0,
    openingNetWeight: 0,
    openingValue: 0,
    reorderLevel: 5,
    minimumStock: 1,
    locationId: "",
    warehouse: "",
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
    fromLocationId: "",
    fromLocationName: "",
    toLocationId: "SHOWROOM_01",
    toLocationName: "Main Showroom - Jaipur",
    quantity: 1,
    grossWeight: 0,
    netWeight: 0,
    remarks: "",
  });

  const [editProduct, setEditProduct] = useState<any>({
    _id: "",
    lot: "",
    itemName: "",
    category: "Gold Jewellery",
    stamp: "22K",
    unit: "Gm",
    pieces: 0,
    grossWeight: 0,
    lessWeight: 0,
    weight: 0,
    tunch: 91.6,
    wstg: 0,
    ratePerGram: 0,
    labourRate: 0,
    labourOn: "Wt",
    otherCharges: 0,
    warehouse: "",
    remark: "",
  });

  // Inline Location Editing in Stock Table
  const [editingLocationLotId, setEditingLocationLotId] = useState<string | null>(null);
  const [inlineLocationVal, setInlineLocationVal] = useState<string>("");

  const handleSaveInlineLocation = async (lotId: string) => {
    const val = inlineLocationVal.trim();
    setEditingLocationLotId(null);
    try {
      await updateLotApi(lotId, {
        warehouse: val,
        locationId: val ? val.toUpperCase().replace(/\s+/g, "_") : "",
      });
      toast.success(val ? `Location updated to "${val}"` : "Location cleared");
      fetchData();
    } catch (err) {
      toast.error("Failed to update location");
    }
  };

  // Inline Rate Editing in Stock Table
  const [editingRateLotId, setEditingRateLotId] = useState<string | null>(null);
  const [inlineRateVal, setInlineRateVal] = useState<string>("");

  const handleSaveInlineRate = async (lotId: string, item: any) => {
    const val = Number(inlineRateVal) || 0;
    setEditingRateLotId(null);
    try {
      const gr = item.currentGrossWeight !== undefined && item.currentGrossWeight !== null ? Number(item.currentGrossWeight) : Number(item.grossWeight || 0);
      const less = Number(item.lessWeight) || 0;
      const net = item.currentNetWeight !== undefined && item.currentNetWeight !== null ? Number(item.currentNetWeight) : (item.weight !== undefined ? Number(item.weight) : Math.max(0, gr - less));
      const lbr = Number(item.labourRate) || 0;
      const lbrOn = item.labourOn || "Wt";
      const pc = Number(item.pieces) || 0;
      const lbrAmt = lbrOn === "Pc" ? (pc > 0 ? pc : 1) * lbr : (lbrOn === "%" ? (net * val * lbr) / 100 : net * lbr);
      const other = Number(item.otherCharges) || 0;
      const newStockVal = val > 0 ? Math.round(net * val + (lbr > 0 ? lbrAmt : 0) + other) : (other > 0 ? other : 0);

      await updateLotApi(lotId, {
        ratePerGram: val,
        currentStockValue: newStockVal,
        openingValue: newStockVal,
      });
      toast.success(val > 0 ? `Rate updated to ₹${val.toLocaleString("en-IN")}/g` : "Rate cleared");
      fetchData();
    } catch (err) {
      toast.error("Failed to update rate");
    }
  };

  const [importCsvText, setImportCsvText] = useState("");

  const fetchData = async () => {
    setLoading(true);
    try {
      const [lots, ledger, locs, trfs, val, low, dead, logs, karigars] = await Promise.all([
        getLotsApi(),
        getInventoryLedgerApi(),
        getLocationsApi(),
        getStockTransfersApi(),
        getStockValuationApi(),
        getLowStockItemsApi(),
        getDeadStockItemsApi(90),
        getAuditLogApi(),
        getKarigarsApi(),
      ]);

      setLotList(lots || []);
      setLedgerMovements(ledger || []);
      setLocations(locs || []);
      setTransfers(trfs || []);
      setValuationData(val);
      setLowStockList(low || []);
      setDeadStockList(dead || []);
      setAuditLogs(logs || []);
      setKarigarList(karigars || []);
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

  useEffect(() => {
    const handleCustomOpen = (e: any) => {
      setIsOpenStockModalOpen(true);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Enter" || e.key === "Insert") {
        const activeModal = document.querySelector('[role="dialog"]');
        if (!activeModal) {
          if (e.target && (e.target as HTMLElement).tagName === "TEXTAREA") return;
          e.preventDefault();
          setIsOpenStockModalOpen(true);
        }
      }
    };

    window.addEventListener("open-app-form", handleCustomOpen);
    window.addEventListener("keydown", handleKeyDown);

    const search = location.search;
    if (search.includes("new=1") || search.includes("open_stock=1")) {
      setIsOpenStockModalOpen(true);
    } else if (search.includes("action=adjustment")) {
      setIsAdjustmentOpen(true);
    } else if (search.includes("action=transfer")) {
      setIsTransferOpen(true);
    }

    return () => {
      window.removeEventListener("open-app-form", handleCustomOpen);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [location.search]);

  // Recalculate Open Stock Row Calculations + Auto Fetch Specs from Item Master
  const handleOpenStockRowChange = (id: string, field: keyof OpenStockRow, val: any) => {
    setOpenStockRows((prev) =>
      prev.map((row) => {
        if (row.id !== id) return row;
        const updated = { ...row, [field]: val };

        // Item Master Auto-Fetch on Item Name entry or default fallbacks
        if (field === "itemName" && typeof val === "string") {
          const upperName = val.toUpperCase().trim();
          const masterPreset = ITEM_MASTER_DEFAULTS[upperName];
          const matchedLot = lotList.find((l) => l.itemName && l.itemName.toUpperCase() === upperName);

          if (masterPreset) {
            updated.stamp = masterPreset.stamp;
            updated.tunch = masterPreset.tunch;
            updated.wstg = masterPreset.wstg;
            updated.unit = masterPreset.unit;
          } else if (matchedLot) {
            if (matchedLot.stamp || matchedLot.purity) updated.stamp = matchedLot.stamp || matchedLot.purity;
            if (matchedLot.tunch) updated.tunch = matchedLot.tunch;
            if (matchedLot.wstg !== undefined) updated.wstg = matchedLot.wstg;
            const isFine = (updated.itemName || "").toLowerCase().includes("fine");
            if (!updated.stamp) updated.stamp = isFine ? "24K" : "22K";
            if (!updated.unit) updated.unit = "Gm";
            if (!updated.tunch) updated.tunch = isFine || updated.stamp === "24K" ? 99.9 : 91.6;
            if (!updated.labourOn) updated.labourOn = "Wt";
          }
        }

        // Direct final Less Weight subtraction (do NOT multiply by pc)
        const gr = Number(updated.grossWeight) || 0;
        const less = Number(updated.lessWeight) || 0;
        const net = Math.max(0, gr - less);

        const isFine = (updated.itemName || "").toLowerCase().includes("fine") || updated.stamp === "24K";
        const tunch = Number(updated.tunch) > 0 ? Number(updated.tunch) : (isFine ? 99.9 : 91.6);
        const wstg = Number(updated.wstg) || 0;
        const totalTouch = tunch + wstg;

        // MMI Formula: Gold Fine = Net.Wt * ((Tunch + Wstg) / 100)
        const fineGold = (net * totalTouch) / 100;
        const fineSilver = (updated.unit || "Gm").includes("Silver") ? (net * totalTouch) / 100 : 0;

        const pc = Number(updated.pc) || 0;
        const rate = Number(updated.rate) || 0;
        const lbr = Number(updated.labourRate) || 0;
        const other = Number(updated.otherCharges) || 0;

        const lineLabour = (updated.labourOn || "Wt") === "Pc" ? (pc > 0 ? pc : 1) * lbr : net * lbr;
        const totalVal = Math.round(net * rate + lineLabour + other);

        updated.stamp = updated.stamp || "22K";
        updated.unit = updated.unit || "Gm";
        updated.tunch = tunch;
        updated.labourOn = updated.labourOn || "Wt";
        updated.netWeight = parseFloat(net.toFixed(3));
        updated.goldFineWeight = parseFloat(fineGold.toFixed(3));
        updated.silverFineWeight = parseFloat(fineSilver.toFixed(3));
        updated.total = totalVal;

        return updated;
      })
    );
  };

  // Helper to focus a grid cell by row and col index
  const focusGridCell = (rIdx: number, cIdx: number) => {
    setTimeout(() => {
      const target = document.querySelector(`[data-grid-r="${rIdx}"][data-grid-c="${cIdx}"]`) as HTMLElement;
      if (target) {
        target.focus();
        if ("select" in target && typeof (target as any).select === "function") {
          (target as any).select();
        }
      }
    }, 50);
  };

  // Grid Keyboard Navigation Handler (Enter, Arrows, Shortcuts)
  const handleGridKeyDown = (e: React.KeyboardEvent, rIdx: number, cIdx: number) => {
    // Ctrl+S or Cmd+S to Save Voucher
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
      e.preventDefault();
      handleSaveOpenStockVoucher();
      return;
    }

    // Alt+A or Insert to Add Row
    if ((e.altKey && e.key.toLowerCase() === "a") || e.key === "Insert") {
      e.preventDefault();
      handleAddOpenStockRow();
      focusGridCell(openStockRows.length, 0);
      return;
    }

    // Enter Key Navigation
    if (e.key === "Enter") {
      e.preventDefault();
      const maxCols = 9; // 0:itemName, 1:stamp, 2:unit, 3:pc, 4:grossWeight, 5:lessWeight, 6:tunch, 7:wstg, 8:rate, 9:labourRate

      if (cIdx < maxCols) {
        // Move to next cell in current row
        focusGridCell(rIdx, cIdx + 1);
      } else {
        // Last cell in row
        if (rIdx < openStockRows.length - 1) {
          // Move to first cell of next row
          focusGridCell(rIdx + 1, 0);
        } else {
          // Last cell of last row -> Auto-add new row and focus item name!
          handleAddOpenStockRow();
          focusGridCell(openStockRows.length, 0);
        }
      }
      return;
    }

    // Arrow Down Navigation
    if (e.key === "ArrowDown") {
      if (rIdx < openStockRows.length - 1) {
        e.preventDefault();
        focusGridCell(rIdx + 1, cIdx);
      }
      return;
    }

    // Arrow Up Navigation
    if (e.key === "ArrowUp") {
      if (rIdx > 0) {
        e.preventDefault();
        focusGridCell(rIdx - 1, cIdx);
      }
      return;
    }
  };

  // Add Row to Open Stock Grid
  const handleAddOpenStockRow = () => {
    const newId = String(Date.now());
    setOpenStockRows((prev) => [
      ...prev,
      {
        id: newId,
        itemName: "",
        stamp: "22K",
        unit: "Gm",
        pc: "",
        grossWeight: 0,
        lessWeight: 0,
        netWeight: 0,
        tunch: 91.6,
        wstg: 0,
        rate: 0,
        labourRate: 0,
        labourOn: "Wt",
        otherCharges: 0,
        goldFineWeight: 0,
        silverFineWeight: 0,
        total: 0,
      },
    ]);
  };

  // Delete Open Stock Row
  const handleDeleteOpenStockRow = (id: string) => {
    if (openStockRows.length <= 1) {
      toast.error("At least one row is required in Opening Stock");
      return;
    }
    setOpenStockRows((prev) => prev.filter((r) => r.id !== id));
  };

  // Summary Metrics for Open Stock
  const totalOpenStockGrossWt = openStockRows.reduce((sum, r) => sum + (Number(r.grossWeight) || 0), 0);
  const totalOpenStockGoldFine = openStockRows.reduce((sum, r) => sum + (Number(r.goldFineWeight) || 0), 0);
  const totalOpenStockPieces = openStockRows.reduce((sum, r) => sum + (Number(r.pc) || 0), 0);
  const totalOpenStockValue = openStockRows.reduce((sum, r) => sum + (Number(r.total) || 0), 0);

  // Save OPEN.STOCK Voucher
  const handleSaveOpenStockVoucher = async () => {
    if (openStockRows.length === 0) {
      toast.error("Opening stock grid is empty");
      return;
    }

    const selectedWarehouseName = openStockWarehouse ? openStockWarehouse.trim() : "";
    const matchedLocObj = locations.find((l) => l.name?.toLowerCase() === selectedWarehouseName.toLowerCase());
    const selectedLocationId = matchedLocObj ? matchedLocObj.locationId : (selectedWarehouseName ? selectedWarehouseName.toUpperCase().replace(/\s+/g, "_") : "");

    if (selectedWarehouseName && !matchedLocObj) {
      createLocationApi({ name: selectedWarehouseName, locationId: selectedLocationId, type: "Warehouse" }).catch(() => {});
    }

    try {
      const lotPromises = openStockRows.map(async (row, idx) => {
        const lotCode = `LOT-OPEN-${openStockBillNo}-${String(idx + 1).padStart(2, "0")}`;
        const pcsVal = row.pc === "" || row.pc === undefined ? 0 : Number(row.pc);
        const lotPayload = {
          lot: lotCode,
          sku: lotCode,
          barcode: lotCode,
          itemName: row.itemName,
          category: row.itemName.toLowerCase().includes("gold") ? "Bullion" : "Gold Jewellery",
          metal: row.itemName.toLowerCase().includes("silver") ? "Silver" : "Gold",
          purity: row.stamp,
          stamp: row.stamp,
          tunch: row.tunch,
          wstg: row.wstg,
          grossWeight: row.grossWeight,
          weight: row.netWeight,
          lessWeight: row.lessWeight,
          goldFineWeight: row.goldFineWeight,
          silverFineWeight: row.silverFineWeight,
          ratePerGram: Number(row.rate) || 0,
          labourRate: Number(row.labourRate) || 0,
          labourOn: row.labourOn,
          otherCharges: Number(row.otherCharges) || 0,
          pieces: pcsVal,
          openingQuantity: pcsVal,
          openingGrossWeight: row.grossWeight,
          openingNetWeight: row.netWeight,
          openingValue: Number(row.total) || 0,
          currentStockValue: Number(row.total) || 0,
          status: "In Stock",
          warehouse: selectedWarehouseName,
          locationId: selectedLocationId,
          remark: `OPEN.STOCK Voucher Bill No #${openStockBillNo} (${openStockDate})`,
        };
        return createLotApi(lotPayload);
      });


      await Promise.all(lotPromises);
      toast.success(
        `OPEN.STOCK Voucher #${openStockBillNo} saved! Total Fine Gold: ${grams(totalOpenStockGoldFine)}, Gross Wt: ${grams(totalOpenStockGrossWt)}`
      );
      setIsOpenStockModalOpen(false);
      fetchData();
    } catch (err) {
      toast.error("Failed to save Opening Stock voucher");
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

  const handleDeleteMovement = async (id: string) => {
    if (!confirm("Are you sure you want to delete this stock ledger entry?")) return;
    try {
      await deleteStockMovementApi(id);
      toast.success("Stock ledger entry deleted successfully!");
      fetchData();
    } catch (err: any) {
      toast.error(err.message || "Failed to delete stock ledger entry");
    }
  };

  // Open Edit Product Modal
  const handleOpenEditProduct = (item: any) => {
    const curPcs = item.pieces !== undefined ? Number(item.pieces) : (item.openingQuantity !== undefined ? Number(item.openingQuantity) : 0);
    const curNet = item.currentNetWeight !== undefined && item.currentNetWeight !== null ? Number(item.currentNetWeight) : (item.weight !== undefined ? Number(item.weight) : 0);
    const isOut = item.status === "Out of Stock" || curNet <= 0;

    const gr = Number(item.grossWeight) > 0 ? Number(item.grossWeight) : (Number(item.openingGrossWeight) || 0);
    const less = Number(item.lessWeight) || 0;
    const net = item.weight !== undefined && Number(item.weight) > 0
      ? Number(item.weight)
      : (item.openingNetWeight !== undefined && Number(item.openingNetWeight) > 0
          ? Number(item.openingNetWeight)
          : Math.max(0, gr - less));
    const pcs = Number(item.pieces) >= 0 ? Number(item.pieces) : (Number(item.openingQuantity) >= 0 ? Number(item.openingQuantity) : 0);

    let rawStamp = String(item.stamp || item.purity || "").toUpperCase();
    let stampVal = "22K";
    if (rawStamp.includes("24K") || rawStamp.includes("99.9") || rawStamp.includes("99.5") || item.itemName?.toLowerCase().includes("fine")) {
      stampVal = "24K";
    } else if (rawStamp.includes("18K") || rawStamp.includes("750") || rawStamp.includes("75")) {
      stampVal = "18K";
    } else if (rawStamp.includes("14K") || rawStamp.includes("585") || rawStamp.includes("58")) {
      stampVal = "14K";
    } else if (rawStamp.includes("925") || rawStamp.includes("SILVER")) {
      stampVal = "925";
    } else {
      stampVal = "22K";
    }

    const tunchVal =
      item.tunch !== undefined && item.tunch !== null && !isNaN(Number(item.tunch)) && Number(item.tunch) > 0
        ? Number(item.tunch)
        : stampVal === "24K"
        ? 99.9
        : stampVal === "18K"
        ? 75.0
        : stampVal === "14K"
        ? 58.5
        : stampVal === "925"
        ? 92.5
        : 91.6;

    const categoryVal =
      item.category ||
      (item.itemName?.toLowerCase().includes("fine") || stampVal === "24K" ? "Bullion" : "Gold Jewellery");

    setEditProduct({
      _id: item._id,
      lot: item.lot || "",
      itemName: item.itemName || "",
      category: categoryVal,
      stamp: stampVal,
      unit: item.unit || (stampVal === "925" ? "Silver" : "Gm"),
      pieces: pcs,
      grossWeight: gr,
      lessWeight: less,
      weight: net,
      tunch: tunchVal,
      wstg: Number(item.wstg) || 0,
      ratePerGram: Number(item.ratePerGram) || 0,
      labourRate: Number(item.labourRate) || 0,
      labourOn: item.labourOn || "Wt",
      otherCharges: Number(item.otherCharges) || 0,
      warehouse: item.warehouse || "",
      remark: item.remark || "",
      isRestocking: isOut,
    });
    setIsEditProductOpen(true);
  };

  // Save Edited Product / Inventory Lot
  const handleSaveEditProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editProduct.itemName || !editProduct.itemName.trim()) {
      toast.error("Please enter Item Name");
      return;
    }

    try {
      const gr = Number(editProduct.grossWeight) || 0;
      const less = Number(editProduct.lessWeight) || 0;
      const net = Math.max(0, gr - less);
      const tunch = Number(editProduct.tunch) || 91.6;
      const wstg = Number(editProduct.wstg) || 0;
      const totalTouch = tunch + wstg;

      const goldFine = (net * totalTouch) / 100;
      const silverFine = (editProduct.unit || "Gm").includes("Silver") ? (net * totalTouch) / 100 : 0;
      const pc = editProduct.pieces === "" || editProduct.pieces === undefined ? 0 : Number(editProduct.pieces);
      const rate = Number(editProduct.ratePerGram) || 0;
      const lbr = Number(editProduct.labourRate) || 0;
      const other = Number(editProduct.otherCharges) || 0;

      const lineLabour = editProduct.labourOn === "Pc" ? (pc > 0 ? pc : 1) * lbr : net * lbr;
      const totalVal = (rate > 0 || lbr > 0 || other > 0) ? Math.round(net * rate + lineLabour + other) : 0;

      const isRestocking = Boolean(editProduct.isRestocking);
      const isNowInStock = net > 0 || pc > 0;

      const updatePayload = {
        itemName: editProduct.itemName,
        category: editProduct.category,
        stamp: editProduct.stamp,
        purity: editProduct.stamp,
        unit: editProduct.unit,
        pieces: pc,
        availableQuantity: pc,
        openingQuantity: editProduct.openingQuantity || pc,
        grossWeight: gr,
        currentGrossWeight: gr,
        openingGrossWeight: gr,
        lessWeight: less,
        weight: net,
        currentNetWeight: net,
        openingNetWeight: net,
        tunch,
        wstg,
        goldFineWeight: parseFloat(goldFine.toFixed(3)),
        silverFineWeight: parseFloat(silverFine.toFixed(3)),
        ratePerGram: rate,
        labourRate: lbr,
        labourOn: editProduct.labourOn,
        otherCharges: other,
        currentStockValue: totalVal,
        openingValue: totalVal,
        warehouse: editProduct.warehouse,
        locationId: editProduct.locationId,
        remark: editProduct.remark,
        status: isNowInStock ? "In Stock" : "Out of Stock",
      };

      await updateLotApi(editProduct._id || editProduct.lot, updatePayload);
      if (isRestocking && isNowInStock) {
        toast.success(`Inventory Lot #${editProduct.lot} restocked successfully with ${pc} pcs (${grams(net)})!`);
      } else {
        toast.success(`Inventory Lot #${editProduct.lot} updated successfully!`);
      }
      setIsEditProductOpen(false);
      fetchData();
    } catch (err: any) {
      toast.error(err.message || "Failed to update inventory lot");
    }
  };



  // Helper to reliably resolve Touch % and Karat label from lot
  const resolveLotTouch = (l?: any): { touch: number; label: string } => {
    if (!l) return { touch: 99.5, label: "24K (99.5%)" };
    let t = Number(l.tunch);
    const str = String(l.stamp || l.purity || "").trim();
    if (!t || isNaN(t) || t <= 0) {
      if (/\b24k\b/i.test(str) || (l.itemName || "").toLowerCase().includes("fine")) t = 99.5;
      else if (/\b22k\b/i.test(str)) t = 91.6;
      else if (/\b20k\b/i.test(str)) t = 83.3;
      else if (/\b18k\b/i.test(str)) t = 75.0;
      else if (/\b14k\b/i.test(str)) t = 58.5;
      else {
        const numMatch = str.match(/([0-9]+(\.[0-9]+)?)/);
        t = numMatch && numMatch[1] ? parseFloat(numMatch[1]) : ((l.itemName || "").toLowerCase().includes("fine") ? 99.5 : 91.6);
      }
    }
    let label = `${t}%`;
    if (t >= 99) label = `24K (${t}%)`;
    else if (t >= 91) label = `22K (${t}%)`;
    else if (t >= 83) label = `20K (${t}%)`;
    else if (t >= 75) label = `18K (${t}%)`;
    else if (t >= 58) label = `14K (${t}%)`;
    return { touch: t, label };
  };

  // Open Issue Metal Modal with optional pre-filled lot
  const handleOpenIssueMetalModal = (lotItem?: any) => {
    const defaultLot = lotItem || lotList[0];
    const defaultName = defaultLot ? (defaultLot.itemName || "Fine Gold Bar") : "Fine Gold Bar";
    const purityInfo = resolveLotTouch(defaultLot);

    setIssueMetalForm({
      lotId: defaultLot ? String(defaultLot._id || defaultLot.lot) : (lotList[0]?._id || ""),
      karigarId: karigarList[0]?._id || karigarList[0]?.code || "",
      weightIssued: defaultLot ? String(defaultLot.currentNetWeight ?? defaultLot.weight ?? "") : "",
      piecesIssued: "1",
      itemName: defaultName,
      targetPurity: purityInfo.label,
      expectedDate: "",
      remarks: "",
    });
    setIsIssueMetalOpen(true);
  };

  // Submit Issue Pure Metal to Karigar Form
  const handleIssueMetalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!issueMetalForm.lotId || !issueMetalForm.karigarId || !issueMetalForm.weightIssued) {
      toast.error("Please select Stock Lot, Karigar, and Weight to Issue");
      return;
    }

    const selectedK = karigarList.find((k) => (k._id || k.code) === issueMetalForm.karigarId);
    const selectedL = lotList.find((l) => (l._id || l.lot) === issueMetalForm.lotId);

    try {
      const res = await issueMetalFromInventoryApi({
        lotId: issueMetalForm.lotId,
        karigarId: issueMetalForm.karigarId,
        karigarName: selectedK ? selectedK.name : "Karigar",
        weightIssued: Number(issueMetalForm.weightIssued),
        piecesIssued: Number(issueMetalForm.piecesIssued) || 1,
        itemName: issueMetalForm.itemName || selectedL?.itemName || "Fine Gold Bar",
        targetPurity: issueMetalForm.targetPurity,
        expectedDate: issueMetalForm.expectedDate,
        remarks: issueMetalForm.remarks,
      });

      if (res && res.jobwork) {
        toast.success(
          `Pure Metal ${issueMetalForm.weightIssued}g issued to ${selectedK?.name}! Stock deducted from Lot #${selectedL?.lot}. Job #${res.jobwork.jobNo} created.`
        );
        setIsIssueMetalOpen(false);
        fetchData();
      } else {
        toast.error("Failed to issue metal");
      }
    } catch (err: any) {
      toast.error(err.message || "Error issuing metal to Karigar");
    }
  };

  // Summary Metrics
  const totalProducts = lotList.length;
  const totalPieces = lotList.reduce((s, item) => {
    const net = item.currentNetWeight !== undefined && item.currentNetWeight !== null ? Number(item.currentNetWeight) : Number(item.weight || 0);
    if (net <= 0) return s;
    return s + Math.max(0, Number(item.pieces) || 0);
  }, 0);
  const totalGrossWeight = lotList.reduce((s, item) => {
    const net = item.currentNetWeight !== undefined && item.currentNetWeight !== null ? Number(item.currentNetWeight) : Number(item.weight || 0);
    if (net <= 0) return s;
    const gr = item.currentGrossWeight !== undefined && item.currentGrossWeight !== null ? Number(item.currentGrossWeight) : Number(item.grossWeight || 0);
    return s + Math.max(0, gr);
  }, 0);
  const totalNetWeight = lotList.reduce((s, item) => {
    const net = item.currentNetWeight !== undefined && item.currentNetWeight !== null ? Number(item.currentNetWeight) : Number(item.weight || 0);
    if (net <= 0) return s;
    return s + Math.max(0, net);
  }, 0);
  const totalGoldFineSum = lotList.reduce((s, item) => {
    const net = item.currentNetWeight !== undefined && item.currentNetWeight !== null ? Number(item.currentNetWeight) : Number(item.weight || 0);
    if (net <= 0) return s;
    if (item.goldFineWeight !== undefined && item.goldFineWeight !== null && Number(item.goldFineWeight) > 0) {
      return s + Number(item.goldFineWeight);
    }
    const isFine = (item.itemName || "").toLowerCase().includes("fine") || item.stamp === "24K" || item.purity === "24K";
    const tunch = Number(item.tunch) > 0 ? Number(item.tunch) : (isFine ? 99.9 : 91.6);
    const wstg = Number(item.wstg) || 0;
    return s + (net * (tunch + wstg)) / 100;
  }, 0);
  const totalValuation = valuationData?.totalValuation || lotList.reduce((s, item) => {
    const net = item.currentNetWeight !== undefined && item.currentNetWeight !== null ? Number(item.currentNetWeight) : Number(item.weight || 0);
    if (net <= 0) return s;
    if (item.currentStockValue !== undefined && item.currentStockValue !== null && Number(item.currentStockValue) > 0) {
      return s + Number(item.currentStockValue);
    }
    const rate = Number(item.ratePerGram) || 0;
    return s + (rate > 0 ? Math.round(net * rate) : 0);
  }, 0);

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

  // 15 items per page pagination state
  const PAGE_SIZE = 15;
  const [stockPage, setStockPage] = useState(1);
  const [movementPage, setMovementPage] = useState(1);
  const [transferPage, setTransferPage] = useState(1);

  useEffect(() => {
    setStockPage(1);
  }, [searchQuery, categoryFilter, locationFilter, statusFilter]);

  const totalStockPages = Math.ceil(filteredLots.length / PAGE_SIZE) || 1;
  const safeStockPage = Math.min(stockPage, totalStockPages);
  const pagedLots = filteredLots.slice((safeStockPage - 1) * PAGE_SIZE, safeStockPage * PAGE_SIZE);

  const totalMovementPages = Math.ceil(ledgerMovements.length / PAGE_SIZE) || 1;
  const safeMovementPage = Math.min(movementPage, totalMovementPages);
  const pagedMovements = ledgerMovements.slice((safeMovementPage - 1) * PAGE_SIZE, safeMovementPage * PAGE_SIZE);

  const totalTransferPages = Math.ceil(transfers.length / PAGE_SIZE) || 1;
  const safeTransferPage = Math.min(transferPage, totalTransferPages);
  const pagedTransfers = transfers.slice((safeTransferPage - 1) * PAGE_SIZE, safeTransferPage * PAGE_SIZE);

  // Export Handlers for Inventory Stock & Ledger (Excel & PDF)
  const handleExportStockExcel = () => {
    try {
      const exportList = filteredLots.length > 0 ? filteredLots : lotList;
      if (exportList.length === 0) {
        toast.error("No inventory stock items available to export");
        return;
      }
      exportInventoryToExcel(exportList);
      toast.success(`Exported ${exportList.length} inventory stock lots to Excel!`);
    } catch (err) {
      console.error("Excel export error:", err);
      toast.error("Failed to export Excel file");
    }
  };

  const handleExportStockPdf = () => {
    try {
      const exportList = filteredLots.length > 0 ? filteredLots : lotList;
      if (exportList.length === 0) {
        toast.error("No inventory stock items available to export");
        return;
      }
      exportInventoryToPdf(exportList);
      toast.success(`Exported ${exportList.length} inventory stock lots to PDF!`);
    } catch (err) {
      console.error("PDF export error:", err);
      toast.error("Failed to export PDF file");
    }
  };

  const handleExportLedgerExcel = () => {
    try {
      if (ledgerMovements.length === 0) {
        toast.error("No stock ledger movements available to export");
        return;
      }
      exportStockLedgerToExcel(ledgerMovements);
      toast.success(`Exported ${ledgerMovements.length} stock ledger entries to Excel!`);
    } catch (err) {
      console.error("Excel export error:", err);
      toast.error("Failed to export Excel file");
    }
  };

  const handleExportLedgerPdf = () => {
    try {
      if (ledgerMovements.length === 0) {
        toast.error("No stock ledger movements available to export");
        return;
      }
      exportStockLedgerToPdf(ledgerMovements);
      toast.success(`Exported ${ledgerMovements.length} stock ledger entries to PDF!`);
    } catch (err) {
      console.error("PDF export error:", err);
      toast.error("Failed to export PDF file");
    }
  };

  return (
    <div className="mx-auto max-w-[1600px] space-y-6">
      {/* Page Header */}
      <PageHeader
        title="Vault Stock & Inventory"
        description="Manage inventory stock lots, barcode tags, and vault locations."
        actions={
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              onClick={() => setIsOpenStockModalOpen(true)}
              className="gap-1.5 font-bold bg-amber-600 hover:bg-amber-700 text-white text-xs shadow-sm"
            >
              <Layers className="size-3.5" /> OPEN.STOCK
            </Button>
          </div>
        }
      />

      {/* KPI Cards */}
      <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Calculated Gold Fine Weight"
          value={grams(totalGoldFineSum)}
          sub="net.wt × (tunch + wstg)"
          tone="gold"
          icon={Scale}
        />
        <StatCard
          label="Total Stock Net Wt"
          value={grams(totalNetWeight)}
          sub={`fine gold: ${grams(totalGoldFineSum)}`}
          tone="gold"
          icon={Boxes}
        />
        <StatCard
          label="Total Stock Gross Wt"
          value={grams(totalGrossWeight)}
          sub={`net wt: ${grams(totalNetWeight)}`}
          tone="silver"
          icon={Gem}
        />
        <StatCard
          label="Total Stock Pieces"
          value={String(totalPieces)}
          sub={`across ${totalProducts} inventory lots`}
          tone="gold"
          icon={Barcode}
        />
      </div>

      {/* Main Tabs */}
      <Tabs defaultValue="current_stock" value={activeTab} onValueChange={setActiveTab} className="w-full">
        <div className="flex flex-wrap items-center justify-between gap-3 bg-card border border-border/70 p-2.5 rounded-xl">
          <TabsList className="bg-muted/60 p-1 border border-border/60">
            <TabsTrigger value="current_stock" className="text-xs font-semibold">
              Current Stock ({lotList.length})
            </TabsTrigger>
            <TabsTrigger value="ledger" className="text-xs font-semibold">
              Stock Ledger Logs ({ledgerMovements.length})
            </TabsTrigger>
            <TabsTrigger value="transfers" className="text-xs font-semibold">
              Vault Transfers ({transfers.length})
            </TabsTrigger>
          </TabsList>

          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={activeTab === "ledger" ? handleExportLedgerExcel : handleExportStockExcel}
              className="h-8 text-xs gap-1.5 font-bold border-emerald-500/80 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 shadow-2xs"
              title="Download Data as Excel (.xlsx)"
            >
              <FileSpreadsheet className="size-3.5 text-emerald-600 dark:text-emerald-400" /> Export Excel
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={activeTab === "ledger" ? handleExportLedgerPdf : handleExportStockPdf}
              className="h-8 text-xs gap-1.5 font-bold border-rose-500/80 text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 shadow-2xs"
              title="Download Data as PDF (.pdf)"
            >
              <FileText className="size-3.5 text-rose-600 dark:text-rose-400" /> Export PDF
            </Button>
            <Button
              size="sm"
              onClick={() => setIsOpenStockModalOpen(true)}
              className="gap-1 font-bold bg-amber-600 hover:bg-amber-700 text-white text-xs shadow-2xs"
            >
              <Plus className="size-3.5" /> OPEN.STOCK Entry
            </Button>
          </div>
        </div>

        {/* TAB 1: CURRENT STOCK */}
        <TabsContent value="current_stock" className="mt-3">
          <Panel
            title="Jewellery Inventory Lots & Master Stock"
            subtitle="View, edit, and audit inventory lots with Tunch %, Wastage %, and Gold Fine Weight."
          >
            {/* Search & Filter Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div className="flex flex-wrap items-center gap-3">
                <div className="relative w-full sm:w-80">
                  <Search className="size-4 absolute left-3 top-2.5 text-muted-foreground" />
                  <Input
                    placeholder="Search lot, SKU, item name, barcode..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-9 h-9 text-xs bg-background border-border/80 focus-visible:ring-amber-500"
                  />
                </div>
                <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                  <SelectTrigger className="h-9 text-xs bg-background w-44">
                    <SelectValue placeholder="Category" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">All Categories</SelectItem>
                    <SelectItem value="Gold Jewellery">Gold Jewellery</SelectItem>
                    <SelectItem value="Silver Jewellery">Silver Jewellery</SelectItem>
                    <SelectItem value="Diamond Jewellery">Diamond Jewellery</SelectItem>
                    <SelectItem value="Bullion">Bullion</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex items-center gap-2">
                <div className="text-xs text-muted-foreground font-medium mr-1">
                  Showing <strong className="text-foreground">{filteredLots.length}</strong> of {lotList.length} items
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleExportStockExcel}
                  className="h-8 text-xs gap-1.5 font-bold border-emerald-500/80 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/30"
                  title="Download Current Stock as Excel (.xlsx)"
                >
                  <FileSpreadsheet className="size-3.5 text-emerald-600 dark:text-emerald-400" /> Excel
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleExportStockPdf}
                  className="h-8 text-xs gap-1.5 font-bold border-rose-500/80 text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                  title="Download Current Stock as PDF (.pdf)"
                >
                  <FileText className="size-3.5 text-rose-600 dark:text-rose-400" /> PDF
                </Button>
              </div>
            </div>

            <div className="rounded-xl border border-border/80 shadow-2xs">
              <Table className="w-full text-[11px]">
                <TableHeader className="bg-amber-500/10 dark:bg-amber-950/30">
                  <TableRow className="border-b border-border/80">
                    <TableHead className="w-8 text-center font-bold px-1.5 py-2">#</TableHead>
                    <TableHead className="font-bold px-2 py-2">Item & Lot</TableHead>
                    <TableHead className="font-bold px-1.5 py-2">Category</TableHead>
                    <TableHead className="font-bold px-1.5 py-2">Stamp</TableHead>
                    <TableHead className="text-right font-bold px-1.5 py-2">Pcs</TableHead>
                    <TableHead className="text-right font-bold px-1.5 py-2">Gross (g)</TableHead>
                    <TableHead className="text-right font-bold px-1.5 py-2">Less (g)</TableHead>
                    <TableHead className="text-right font-bold px-1.5 py-2">Net (g)</TableHead>
                    <TableHead className="text-right font-bold px-1.5 py-2">Tunch</TableHead>
                    <TableHead className="text-right font-extrabold text-amber-800 dark:text-amber-300 px-1.5 py-2">Fine Gold</TableHead>
                    <TableHead className="text-right font-bold px-1.5 py-2">Rate (₹)</TableHead>
                    <TableHead className="text-right font-bold px-1.5 py-2">Labour</TableHead>
                    <TableHead className="text-right font-bold px-1.5 py-2">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredLots.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={13} className="text-center py-10 text-muted-foreground">
                        No stock items found. Click <strong>"OPEN.STOCK"</strong> to record opening stock.
                      </TableCell>
                    </TableRow>
                  ) : (
                    pagedLots.map((item, idx) => {
                      const curPcs = item.pieces !== undefined ? Number(item.pieces) : (item.openingQuantity !== undefined ? Number(item.openingQuantity) : 0);
                      const curGross = item.currentGrossWeight !== undefined && item.currentGrossWeight !== null ? Number(item.currentGrossWeight) : Number(item.grossWeight || 0);
                      const less = Number(item.lessWeight) || 0;
                      const curNet = item.currentNetWeight !== undefined && item.currentNetWeight !== null ? Number(item.currentNetWeight) : (item.weight !== undefined ? Number(item.weight) : Math.max(0, curGross - less));

                      const isOut = item.status === "Out of Stock" || curNet <= 0;
                      const pcs = curPcs;
                      const stamp = item.stamp || item.purity || "22K";
                      const gr = curGross;
                      const net = curNet;
                      const isFine = (item.itemName || "").toLowerCase().includes("fine") || stamp === "24K" || item.purity === "24K";
                      const tunch = Number(item.tunch) > 0 ? Number(item.tunch) : (isFine ? 99.9 : 91.6);
                      const wstg = Number(item.wstg) || 0;
                      const effTunch = tunch + wstg;
                      const fineGold = isOut || net <= 0
                        ? 0
                        : (item.goldFineWeight !== undefined && item.goldFineWeight !== null && Number(item.goldFineWeight) > 0
                          ? Number(item.goldFineWeight)
                          : (net * effTunch) / 100);
                      const rate = Number(item.ratePerGram) || 0;
                      const lbr = Number(item.labourRate) || 0;
                      const lbrOn = item.labourOn || "Wt";
                      const lbrAmt = lbrOn === "Pc" ? (pcs > 0 ? pcs : 1) * lbr : (lbrOn === "%" ? (net * rate * lbr) / 100 : net * lbr);
                      const calculatedVal = (item.currentStockValue !== undefined && item.currentStockValue !== null && Number(item.currentStockValue) > 0)
                        ? Number(item.currentStockValue)
                        : (rate > 0 ? Math.round(net * rate + (lbr > 0 ? lbrAmt : 0) + (Number(item.otherCharges) || 0)) : 0);
                      const val = isOut || net <= 0 ? 0 : calculatedVal;

                      return (
                        <TableRow key={item._id || item.lot} className={`hover:bg-muted/40 transition-colors border-b border-border/40 ${isOut ? "opacity-60 bg-slate-50/50 dark:bg-slate-900/20" : ""}`}>
                          <TableCell className="text-center font-bold text-[11px] text-muted-foreground px-1.5 py-1.5">{(safeStockPage - 1) * PAGE_SIZE + idx + 1}</TableCell>
                          <TableCell className="px-2 py-1.5">
                            <div className="flex flex-col">
                              <div className="flex items-center gap-1.5">
                                <span className="font-extrabold text-foreground text-[11px] leading-tight">{item.itemName}</span>
                                {isOut && (
                                  <Badge variant="outline" className="bg-rose-50 dark:bg-rose-950 text-rose-700 dark:text-rose-300 border-rose-300 text-[9px] px-1 py-0 h-4 font-bold">
                                    Sold / Out of Stock
                                  </Badge>
                                )}
                              </div>
                              <span className="text-[10px] text-muted-foreground leading-tight">{item.lot}</span>
                            </div>
                          </TableCell>
                          <TableCell className="px-1.5 py-1.5">
                            <Badge variant="outline" className="bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border-slate-300 font-semibold text-[10px] px-1 py-0">
                              {item.category || "Jewellery"}
                            </Badge>
                          </TableCell>
                          <TableCell className="px-1.5 py-1.5">
                            <Badge variant="outline" className="bg-amber-50 text-amber-900 border-amber-300 font-bold text-[10px] px-1 py-0">
                              {stamp}
                            </Badge>
                          </TableCell>
                          <TableCell className="num text-right font-bold text-[11px] px-1.5 py-1.5">{pcs !== undefined ? pcs : 0}</TableCell>
                          <TableCell className="num text-right font-semibold text-[11px] px-1.5 py-1.5">{grams(gr)}</TableCell>
                          <TableCell className="num text-right font-semibold text-[11px] text-slate-700 dark:text-slate-300 px-1.5 py-1.5">{grams(less)}</TableCell>
                          <TableCell className="num text-right font-bold text-[11px] text-amber-950 dark:text-amber-100 px-1.5 py-1.5">{grams(net)}</TableCell>
                          <TableCell className="num text-right text-[11px] px-1.5 py-1.5">
                            {tunch}%
                          </TableCell>
                          <TableCell className="num text-right font-extrabold text-amber-800 dark:text-amber-300 text-[11px] px-1.5 py-1.5">
                            {grams(fineGold)}
                          </TableCell>
                          <TableCell className="num text-right font-semibold text-[11px] px-1.5 py-1.5">
                            {editingRateLotId === (item._id || item.lot) ? (
                              <Input
                                autoFocus
                                type="number"
                                value={inlineRateVal}
                                onChange={(e) => setInlineRateVal(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") handleSaveInlineRate(item._id || item.lot, item);
                                  if (e.key === "Escape") setEditingRateLotId(null);
                                }}
                                onBlur={() => handleSaveInlineRate(item._id || item.lot, item)}
                                className="h-6 text-[11px] w-24 px-1 py-0 bg-background font-semibold text-right border-amber-400 ml-auto"
                                placeholder="0"
                              />
                            ) : (
                              <button
                                type="button"
                                className="cursor-pointer hover:text-amber-800 dark:hover:text-amber-300 flex items-center gap-1 ml-auto group/rate font-semibold transition-colors"
                                onClick={() => {
                                  setEditingRateLotId(item._id || item.lot);
                                  setInlineRateVal(item.ratePerGram ? String(item.ratePerGram) : "");
                                }}
                                title="Click to enter/edit rate manually"
                              >
                                <span>{rate ? inr(rate) : "—"}</span>
                                <Pencil className="size-2.5 opacity-0 group-hover/rate:opacity-100 text-amber-600" />
                              </button>
                            )}
                          </TableCell>
                          <TableCell className="num text-right text-[11px] px-1.5 py-1.5">
                            {lbr > 0 ? (lbrOn === "%" ? `${lbr}%` : `₹${lbr}/${lbrOn === "Pc" ? "pc" : "g"}`) : "—"}
                          </TableCell>
                          <TableCell className="text-right px-1.5 py-1.5 whitespace-nowrap">
                            <div className="flex items-center justify-end gap-1">
                              {isOut && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-6 px-2 text-[10px] font-bold text-amber-700 dark:text-amber-300 hover:text-amber-800 hover:bg-amber-50 dark:hover:bg-slate-800 border-amber-300 dark:border-amber-700/50 gap-1 shadow-2xs"
                                  title="Restock this sold-out item"
                                  onClick={() => handleOpenEditProduct(item)}
                                >
                                  <Plus className="size-3 text-amber-600" /> Restock
                                </Button>
                              )}
                              <Button size="icon" variant="ghost" className="size-6 text-muted-foreground hover:text-foreground" title="View Details" onClick={() => handleOpenProductDetail(item)}>
                                <Eye className="size-3.5" />
                              </Button>
                              <Button size="icon" variant="ghost" className="size-6 text-amber-700 hover:text-amber-800 hover:bg-amber-50 dark:hover:bg-slate-800" title={isOut ? "Restock / Edit Item" : "Edit Lot"} onClick={() => handleOpenEditProduct(item)}>
                                <Pencil className="size-3.5" />
                              </Button>
                              <Button size="icon" variant="ghost" className="size-6 text-muted-foreground hover:text-destructive" title="Delete Lot" onClick={() => handleDeleteProduct(item._id, item.lot)}>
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

              {/* Stock Lots 15-Item Pagination Controls */}
              {filteredLots.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t border-border bg-muted/20">
                  <div className="text-xs text-muted-foreground font-semibold">
                    Showing <span className="font-bold text-foreground">{(safeStockPage - 1) * PAGE_SIZE + 1}</span> to{" "}
                    <span className="font-bold text-foreground">{Math.min(safeStockPage * PAGE_SIZE, filteredLots.length)}</span> of{" "}
                    <span className="font-bold text-foreground">{filteredLots.length}</span> items (15 per page)
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 px-3 text-xs font-bold gap-1"
                      onClick={() => setStockPage((p) => Math.max(1, p - 1))}
                      disabled={safeStockPage <= 1}
                    >
                      <ChevronLeft className="size-4" /> Previous
                    </Button>
                    <div className="text-xs font-bold px-2.5 py-1 rounded bg-muted text-foreground border border-border">
                      Page {safeStockPage} of {totalStockPages}
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 px-3 text-xs font-bold gap-1"
                      onClick={() => setStockPage((p) => Math.min(totalStockPages, p + 1))}
                      disabled={safeStockPage >= totalStockPages}
                    >
                      Next <ChevronRight className="size-4" />
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </Panel>
        </TabsContent>

        {/* TAB 2: STOCK LEDGER LOGS */}
        <TabsContent value="ledger" className="mt-3 space-y-6">
          <UniversalLedger module="INVENTORY" title="Live Inventory Stock Ledger" subtitle="Complete stock movement history derived directly from actual database transactions." />

          <Panel
            title="Stock Movements Audit Log"
            subtitle="Detailed audit trail of all active stock inward, outward, and adjustments."
            action={
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleExportLedgerExcel}
                  className="h-8 text-xs gap-1.5 font-bold border-emerald-500/80 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/30"
                  title="Export Stock Ledger to Excel"
                >
                  <FileSpreadsheet className="size-3.5 text-emerald-600 dark:text-emerald-400" /> Excel
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleExportLedgerPdf}
                  className="h-8 text-xs gap-1.5 font-bold border-rose-500/80 text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                  title="Export Stock Ledger to PDF"
                >
                  <FileText className="size-3.5 text-rose-600 dark:text-rose-400" /> PDF
                </Button>
              </div>
            }
          >
            <div className="rounded-xl border border-border/80 overflow-hidden shadow-2xs">
              <Table className="w-full text-[11px]">
                <TableHeader className="bg-amber-500/10 dark:bg-amber-950/30">
                  <TableRow className="border-b border-border/80">
                    <TableHead className="font-bold px-2 py-2">Date</TableHead>
                    <TableHead className="font-bold px-1.5 py-2">Type</TableHead>
                    <TableHead className="font-bold px-1.5 py-2">Ref ID</TableHead>
                    <TableHead className="font-bold px-2 py-2">Item & Tag / Lot</TableHead>
                    <TableHead className="text-right font-bold px-1.5 py-2">Purity / Touch</TableHead>
                    <TableHead className="text-right font-bold px-1.5 py-2">Qty</TableHead>
                    <TableHead className="text-right font-bold px-1.5 py-2">Gross (g)</TableHead>
                    <TableHead className="text-right font-bold px-1.5 py-2">Net (g)</TableHead>
                    <TableHead className="text-right font-extrabold text-amber-800 dark:text-amber-300 px-1.5 py-2">Fine Gold (g)</TableHead>
                    <TableHead className="text-right font-bold px-1.5 py-2">Value (₹)</TableHead>
                    <TableHead className="font-bold px-2 py-2">Remarks</TableHead>
                    <TableHead className="text-right font-bold px-2 py-2">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {ledgerMovements.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={12} className="py-10 text-center text-muted-foreground text-xs font-semibold">
                        No active stock ledger entries recorded.
                      </TableCell>
                    </TableRow>
                  ) : (
                    pagedMovements.map((m: any, i: number) => {
                      const isFineItem = (m.itemName || "").toLowerCase().includes("fine");
                      const resolvedTunch = m.tunch !== undefined && m.tunch !== null && Number(m.tunch) > 0
                        ? Number(m.tunch)
                        : (isFineItem ? 99.9 : 91.6);
                      const fineWt = m.goldFineWeight !== undefined && m.goldFineWeight !== null && Number(m.goldFineWeight) > 0
                        ? Number(m.goldFineWeight)
                        : ((Number(m.netWeight) || 0) * resolvedTunch) / 100;
                      return (
                        <TableRow key={m._id || i} className="hover:bg-muted/40">
                          <TableCell className="font-semibold text-xs px-2 py-2 whitespace-nowrap">
                            {m.createdAt ? new Date(m.createdAt).toLocaleDateString("en-IN") : (m.date ? new Date(m.date).toLocaleDateString("en-IN") : "—")}
                          </TableCell>
                          <TableCell className="px-1.5 py-2 whitespace-nowrap">
                            <Badge className={m.movementType === "PURCHASE" || m.movementType === "INWARD" || m.movementType === "OPENING" || m.movementType === "KARIGAR_RESTOCK" ? "bg-emerald-100 text-emerald-900 border-emerald-300 font-bold" : "bg-amber-100 text-amber-900 border-amber-300 font-bold"}>
                              {m.movementType}
                            </Badge>
                          </TableCell>
                          <TableCell className="font-mono text-xs font-bold text-amber-950 dark:text-amber-200 px-1.5 py-2 whitespace-nowrap">
                            {m.referenceId || "—"}
                          </TableCell>
                          <TableCell className="px-2 py-2">
                            <div className="font-bold text-foreground text-xs">{m.itemName || "Stock Item"}</div>
                            {m.lotCode && (
                              <div className="text-[10px] text-amber-700 dark:text-amber-400 font-mono font-semibold">
                                Lot: {m.lotCode}
                              </div>
                            )}
                          </TableCell>
                          <TableCell className="num text-right font-bold text-xs px-1.5 py-2 whitespace-nowrap">
                            {resolvedTunch ? `${resolvedTunch}%` : "—"}
                          </TableCell>
                          <TableCell className="num text-right font-bold text-xs px-1.5 py-2 whitespace-nowrap">
                            {m.quantity ?? 1}
                          </TableCell>
                          <TableCell className="num text-right text-xs font-semibold px-1.5 py-2 whitespace-nowrap">
                            {grams(m.grossWeight || m.netWeight || 0)}
                          </TableCell>
                          <TableCell className="num text-right text-xs font-bold text-amber-900 dark:text-amber-200 px-1.5 py-2 whitespace-nowrap">
                            {grams(m.netWeight || 0)}
                          </TableCell>
                          <TableCell className="num text-right text-xs font-extrabold text-amber-700 dark:text-amber-400 px-1.5 py-2 whitespace-nowrap">
                            {grams(fineWt)}
                          </TableCell>
                          <TableCell className="num text-right font-bold text-xs px-1.5 py-2 whitespace-nowrap">
                            {inr(m.totalValue || 0)}
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground px-2 py-2 max-w-[200px] truncate" title={m.remarks}>
                            {m.remarks || "—"}
                          </TableCell>
                          <TableCell className="text-right px-2 py-2">
                            <Button
                              size="icon"
                              variant="ghost"
                              className="size-7 text-destructive hover:bg-destructive/10"
                              title="Delete Ledger Entry"
                              onClick={() => handleDeleteMovement(m._id)}
                            >
                              <Trash2 className="size-3.5" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>

              {/* Movements Audit Log 15-Item Pagination Controls */}
              {ledgerMovements.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t border-border bg-muted/20">
                  <div className="text-xs text-muted-foreground font-semibold">
                    Showing <span className="font-bold text-foreground">{(safeMovementPage - 1) * PAGE_SIZE + 1}</span> to{" "}
                    <span className="font-bold text-foreground">{Math.min(safeMovementPage * PAGE_SIZE, ledgerMovements.length)}</span> of{" "}
                    <span className="font-bold text-foreground">{ledgerMovements.length}</span> movements (15 per page)
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 px-3 text-xs font-bold gap-1"
                      onClick={() => setMovementPage((p) => Math.max(1, p - 1))}
                      disabled={safeMovementPage <= 1}
                    >
                      <ChevronLeft className="size-4" /> Previous
                    </Button>
                    <div className="text-xs font-bold px-2.5 py-1 rounded bg-muted text-foreground border border-border">
                      Page {safeMovementPage} of {totalMovementPages}
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 px-3 text-xs font-bold gap-1"
                      onClick={() => setMovementPage((p) => Math.min(totalMovementPages, p + 1))}
                      disabled={safeMovementPage >= totalMovementPages}
                    >
                      Next <ChevronRight className="size-4" />
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </Panel>
        </TabsContent>

        {/* TAB 3: TRANSFERS */}
        <TabsContent value="transfers" className="mt-3">
          <Panel title="Vault Transfers" subtitle="Track stock movements across HQ Vaults and Showrooms.">
            <div className="rounded-xl border border-border/80 overflow-hidden shadow-2xs">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Transfer ID</TableHead>
                    <TableHead>From Location</TableHead>
                    <TableHead>To Location</TableHead>
                    <TableHead className="text-right">Net Wt</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {transfers.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} className="py-10 text-center text-muted-foreground text-xs font-semibold">
                        No vault transfers recorded yet.
                      </TableCell>
                    </TableRow>
                  ) : (
                    pagedTransfers.map((t, i) => (
                      <TableRow key={i}>
                        <TableCell className="font-bold text-xs">{t.transferId || `TRF-${(safeTransferPage - 1) * PAGE_SIZE + i + 1}`}</TableCell>
                        <TableCell className="text-xs">{t.fromLocationName || "HQ Vault"}</TableCell>
                        <TableCell className="text-xs">{t.toLocationName || "Showroom"}</TableCell>
                        <TableCell className="num text-right text-xs font-bold">{grams(t.netWeight)}</TableCell>
                        <TableCell><Badge>{t.status || "Completed"}</Badge></TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>

              {/* Transfers 15-Item Pagination Controls */}
              {transfers.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t border-border bg-muted/20">
                  <div className="text-xs text-muted-foreground font-semibold">
                    Showing <span className="font-bold text-foreground">{(safeTransferPage - 1) * PAGE_SIZE + 1}</span> to{" "}
                    <span className="font-bold text-foreground">{Math.min(safeTransferPage * PAGE_SIZE, transfers.length)}</span> of{" "}
                    <span className="font-bold text-foreground">{transfers.length}</span> transfers (15 per page)
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 px-3 text-xs font-bold gap-1"
                      onClick={() => setTransferPage((p) => Math.max(1, p - 1))}
                      disabled={safeTransferPage <= 1}
                    >
                      <ChevronLeft className="size-4" /> Previous
                    </Button>
                    <div className="text-xs font-bold px-2.5 py-1 rounded bg-muted text-foreground border border-border">
                      Page {safeTransferPage} of {totalTransferPages}
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 px-3 text-xs font-bold gap-1"
                      onClick={() => setTransferPage((p) => Math.min(totalTransferPages, p + 1))}
                      disabled={safeTransferPage >= totalTransferPages}
                    >
                      Next <ChevronRight className="size-4" />
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </Panel>
        </TabsContent>
      </Tabs>

      {/* ========================================================================= */}
      {/* ========================================================================= */}
      {/* MODAL 1: OPEN.STOCK OPENING STOCK VOUCHER FORM */}
      <Dialog open={isOpenStockModalOpen} onOpenChange={setIsOpenStockModalOpen}>
        <DialogContent className="max-w-[99vw] w-[99vw] h-[94vh] max-h-[94vh] border-amber-400 dark:border-slate-800 shadow-2xl rounded-2xl p-4 sm:p-5 bg-white dark:bg-slate-950 flex flex-col justify-between overflow-hidden">
          <div className="flex flex-col h-full justify-between gap-3 overflow-hidden">
            {/* Window Header */}
            <div className="flex flex-wrap items-center justify-between border-b border-amber-200 dark:border-slate-800 pb-3 gap-3 pr-8 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="flex size-10 items-center justify-center rounded-xl bg-amber-600 text-white font-black shadow-sm">
                  <Layers className="size-5" />
                </div>
                <div>
                  <h3 className="text-lg font-black text-amber-950 dark:text-amber-100 tracking-tight">
                    OPEN.STOCK — Opening Stock Entry Voucher
                  </h3>
                  <p className="text-xs text-muted-foreground font-medium">Jewellery Opening Stock & Gold Fine Calculation</p>
                </div>
              </div>

              {/* Header Date & Bill No & Location */}
              <div className="flex flex-wrap items-center gap-3 text-xs bg-amber-50/80 dark:bg-slate-900 px-3.5 py-1.5 rounded-xl border border-amber-300 dark:border-slate-800 shadow-2xs">
                <div className="flex items-center gap-2">
                  <Label className="font-black text-amber-950 dark:text-amber-100">Date</Label>
                  <Input
                    type="date"
                    value={openStockDate}
                    onChange={(e) => setOpenStockDate(e.target.value)}
                    className="h-7 text-xs bg-white dark:bg-slate-950 font-semibold cursor-pointer w-36 border-amber-300 shadow-none"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <Label className="font-black text-amber-950 dark:text-amber-100">Bill No</Label>
                  <Input
                    value={openStockBillNo}
                    onChange={(e) => setOpenStockBillNo(e.target.value)}
                    className="h-7 text-xs bg-white dark:bg-slate-950 font-black w-24 text-center border-amber-300 shadow-none"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <Label className="font-black text-amber-950 dark:text-amber-100 whitespace-nowrap">Vault / Location</Label>
                  <Input
                    type="text"
                    value={openStockWarehouse}
                    onChange={(e) => setOpenStockWarehouse(e.target.value)}
                    placeholder="Enter location..."
                    className="h-7 text-xs bg-white dark:bg-slate-950 font-bold w-52 border-amber-300 placeholder:font-normal placeholder:text-muted-foreground/60 shadow-none"
                    list="open-stock-locations-list"
                  />
                  <datalist id="open-stock-locations-list">
                    {locations.map((loc) => (
                      <option key={loc._id || loc.locationId} value={loc.name} />
                    ))}
                  </datalist>
                </div>
              </div>
            </div>

            {/* OPEN.STOCK Interactive Multi-Row Grid (Spreadsheet Grid) */}
            <div className="flex-1 rounded-xl border border-amber-300 dark:border-slate-800 bg-white dark:bg-slate-950 overflow-hidden shadow-xs flex flex-col min-h-0">
              <div className="bg-amber-100/90 dark:bg-slate-900 px-4 py-2 border-b border-amber-300 dark:border-slate-800 flex justify-between items-center shrink-0">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-black text-amber-950 dark:text-amber-100 uppercase tracking-wider">
                    Opening Stock Items Grid
                  </span>
                  <span className="text-[11px] font-bold text-amber-800 dark:text-amber-300 bg-amber-200/70 dark:bg-slate-800 px-2 py-0.5 rounded-md">
                    {openStockRows.length} Items
                  </span>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleAddOpenStockRow}
                  className="h-7 text-xs font-black gap-1.5 border-amber-400 text-amber-950 dark:text-amber-100 bg-amber-50 hover:bg-amber-100 dark:bg-slate-950 shadow-2xs"
                >
                  <Plus className="size-4" /> Add Row
                </Button>
              </div>

              <div className="overflow-y-auto flex-1">
                <Table className="w-full border-collapse">
                  <TableHeader className="sticky top-0 z-10 bg-amber-100 dark:bg-slate-900 text-[11px] font-black border-b border-amber-300 dark:border-slate-800 shadow-2xs">
                    <TableRow>
                      <TableHead className="w-12 text-center font-black p-1 border-r border-amber-300 dark:border-slate-800 text-amber-950 dark:text-amber-100">S.No</TableHead>
                      <TableHead className="min-w-[160px] font-black p-1 border-r border-amber-300 dark:border-slate-800 text-amber-950 dark:text-amber-100">Item Name</TableHead>
                      <TableHead className="w-[80px] font-black p-1 border-r border-amber-300 dark:border-slate-800 text-amber-950 dark:text-amber-100">Stamp</TableHead>
                      <TableHead className="w-[75px] font-black p-1 border-r border-amber-300 dark:border-slate-800 text-amber-950 dark:text-amber-100">Unit</TableHead>
                      <TableHead className="w-[60px] text-center font-black p-1 border-r border-amber-300 dark:border-slate-800 text-amber-950 dark:text-amber-100">Pc</TableHead>
                      <TableHead className="w-[95px] text-right font-black p-1 border-r border-amber-300 dark:border-slate-800 text-amber-950 dark:text-amber-100">Gr.Wt. (g)</TableHead>
                      <TableHead className="w-[75px] text-right font-black p-1 border-r border-amber-300 dark:border-slate-800 text-amber-950 dark:text-amber-100">Less</TableHead>
                      <TableHead className="w-[95px] text-right font-black text-amber-950 bg-amber-200/80 dark:bg-amber-950/80 p-1 border-r border-amber-300 dark:border-slate-800">Net.Wt. (g)</TableHead>
                      <TableHead className="w-[75px] text-right font-black p-1 border-r border-amber-300 dark:border-slate-800 text-amber-950 dark:text-amber-100">Tunch</TableHead>
                      <TableHead className="w-[75px] text-right font-black p-1 border-r border-amber-300 dark:border-slate-800 text-amber-950 dark:text-amber-100">Wstg</TableHead>
                      <TableHead className="w-[90px] text-right font-black p-1 border-r border-amber-300 dark:border-slate-800 text-amber-950 dark:text-amber-100">Rate (₹)</TableHead>
                      <TableHead className="w-[75px] text-right font-black p-1 border-r border-amber-300 dark:border-slate-800 text-amber-950 dark:text-amber-100">Lbr.</TableHead>
                      <TableHead className="w-[70px] text-center font-black p-1 border-r border-amber-300 dark:border-slate-800 text-amber-950 dark:text-amber-100">On</TableHead>
                      <TableHead className="w-[110px] text-right font-black text-amber-950 bg-amber-200/90 dark:bg-amber-950/80 p-1 border-r border-amber-300 dark:border-slate-800">
                        Gold Fine (g)
                      </TableHead>
                      <TableHead className="w-[100px] text-right font-black text-amber-950 bg-amber-300/80 dark:bg-amber-900/80 p-1 border-r border-amber-300 dark:border-slate-800">Total (₹)</TableHead>
                      <TableHead className="w-10 text-center font-black p-1">Act</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody className="text-xs">
                    {openStockRows.map((row, idx) => (
                      <TableRow key={row.id} className="hover:bg-amber-50/70 dark:hover:bg-slate-800/50 border-b border-amber-200 dark:border-slate-800">
                        <TableCell className="p-0 border-r border-amber-200 dark:border-slate-800 text-center font-bold text-muted-foreground">{idx + 1}</TableCell>
                        <TableCell className="p-0 border-r border-amber-200 dark:border-slate-800">
                          <input
                            list="mmi-item-master-list"
                            data-grid-r={idx}
                            data-grid-c={0}
                            value={row.itemName}
                            onChange={(e) => handleOpenStockRowChange(row.id, "itemName", e.target.value)}
                            onKeyDown={(e) => handleGridKeyDown(e, idx, 0)}
                            className="w-full h-7 px-1.5 text-xs font-extrabold bg-transparent border-0 rounded-none focus:bg-amber-100/80 uppercase"
                            placeholder="Select or Type Item..."
                          />
                          <datalist id="mmi-item-master-list">
                            {Array.from(
                              new Set([
                                "BENGAL",
                                "LADIES RING",
                                "GOLD CHAIN",
                                "KUNDAN HAR",
                                "24K FINE GOLD BAR",
                                "SILVER PAYAL",
                                "TEMPLE JADAU RING",
                                "BANGLES",
                                ...lotList.map((l) => l.itemName?.toUpperCase()).filter(Boolean),
                              ])
                            ).map((name) => (
                              <option key={name} value={name} />
                            ))}
                          </datalist>
                        </TableCell>
                        <TableCell className="p-0 border-r border-amber-200 dark:border-slate-800">
                          <select
                            value={row.stamp}
                            onChange={(e) => handleOpenStockRowChange(row.id, "stamp", e.target.value)}
                            data-grid-r={idx}
                            data-grid-c={1}
                            onKeyDown={(e) => handleGridKeyDown(e, idx, 1)}
                            className="w-full h-7 px-1 text-xs font-bold bg-transparent border-0 rounded-none focus:bg-amber-100/80 cursor-pointer text-center"
                          >
                            <option value="24K">24K</option>
                            <option value="22K">22K</option>
                            <option value="20K">20K</option>
                            <option value="18K">18K</option>
                          </select>
                        </TableCell>
                        <TableCell className="p-0 border-r border-amber-200 dark:border-slate-800">
                          <input
                            value={row.unit || "Gm"}
                            onChange={(e) => handleOpenStockRowChange(row.id, "unit", e.target.value)}
                            data-grid-r={idx}
                            data-grid-c={2}
                            onKeyDown={(e) => handleGridKeyDown(e, idx, 2)}
                            className="w-full h-7 px-1 text-xs font-semibold bg-transparent border-0 rounded-none focus:bg-amber-100/80 text-center"
                            placeholder="Gm"
                          />
                        </TableCell>
                        <TableCell className="p-0 border-r border-amber-200 dark:border-slate-800">
                          <input
                            data-grid-r={idx}
                            data-grid-c={3}
                            type="number"
                            min="0"
                            placeholder="—"
                            value={row.pc === 0 || row.pc === "" || row.pc === undefined ? "" : row.pc}
                            onChange={(e) => handleOpenStockRowChange(row.id, "pc", e.target.value === "" ? "" : Number(e.target.value))}
                            onKeyDown={(e) => handleGridKeyDown(e, idx, 3)}
                            className="w-full h-7 px-1 text-xs text-center font-bold bg-transparent border-0 rounded-none focus:bg-amber-100/80 placeholder:text-muted-foreground/30"
                          />
                        </TableCell>
                        <TableCell className="p-0 border-r border-amber-200 dark:border-slate-800">
                          <input
                            data-grid-r={idx}
                            data-grid-c={4}
                            type="number"
                            step="0.001"
                            placeholder="0.000"
                            value={row.grossWeight || ""}
                            onChange={(e) => handleOpenStockRowChange(row.id, "grossWeight", Number(e.target.value))}
                            onKeyDown={(e) => handleGridKeyDown(e, idx, 4)}
                            className="w-full h-7 px-1 text-xs text-right font-extrabold bg-transparent border-0 rounded-none focus:bg-amber-100/80"
                          />
                        </TableCell>
                        <TableCell className="p-0 border-r border-amber-200 dark:border-slate-800">
                          <input
                            data-grid-r={idx}
                            data-grid-c={5}
                            type="number"
                            step="0.001"
                            placeholder="0.000"
                            value={row.lessWeight || ""}
                            onChange={(e) => handleOpenStockRowChange(row.id, "lessWeight", Number(e.target.value))}
                            onKeyDown={(e) => handleGridKeyDown(e, idx, 5)}
                            className="w-full h-7 px-1 text-xs text-right font-bold bg-transparent border-0 rounded-none focus:bg-amber-100/80"
                          />
                        </TableCell>
                        <TableCell className="p-1 border-r border-amber-300 dark:border-slate-800 text-right font-black text-amber-950 bg-amber-100/70 dark:bg-slate-900 text-xs">
                          {row.netWeight.toFixed(3)}
                        </TableCell>
                        <TableCell className="p-0 border-r border-amber-200 dark:border-slate-800">
                          <input
                            data-grid-r={idx}
                            data-grid-c={6}
                            type="number"
                            step="0.01"
                            value={row.tunch}
                            onChange={(e) => handleOpenStockRowChange(row.id, "tunch", Number(e.target.value))}
                            onKeyDown={(e) => handleGridKeyDown(e, idx, 6)}
                            className="w-full h-7 px-1 text-xs text-right font-bold bg-transparent border-0 rounded-none focus:bg-amber-100/80"
                          />
                        </TableCell>
                        <TableCell className="p-0 border-r border-amber-200 dark:border-slate-800">
                          <input
                            data-grid-r={idx}
                            data-grid-c={7}
                            type="number"
                            step="0.01"
                            value={row.wstg}
                            onChange={(e) => handleOpenStockRowChange(row.id, "wstg", Number(e.target.value))}
                            onKeyDown={(e) => handleGridKeyDown(e, idx, 7)}
                            className="w-full h-7 px-1 text-xs text-right font-bold bg-transparent border-0 rounded-none focus:bg-amber-100/80"
                          />
                        </TableCell>
                        <TableCell className="p-0 border-r border-amber-200 dark:border-slate-800">
                          <input
                            data-grid-r={idx}
                            data-grid-c={8}
                            type="number"
                            value={row.rate || ""}
                            onChange={(e) => handleOpenStockRowChange(row.id, "rate", Number(e.target.value))}
                            onKeyDown={(e) => handleGridKeyDown(e, idx, 8)}
                            className="w-full h-7 px-1 text-xs text-right font-extrabold bg-transparent border-0 rounded-none focus:bg-amber-100/80"
                            placeholder="0"
                          />
                        </TableCell>
                        <TableCell className="p-0 border-r border-amber-200 dark:border-slate-800">
                          <input
                            data-grid-r={idx}
                            data-grid-c={9}
                            type="number"
                            value={row.labourRate || ""}
                            onChange={(e) => handleOpenStockRowChange(row.id, "labourRate", Number(e.target.value))}
                            onKeyDown={(e) => handleGridKeyDown(e, idx, 9)}
                            className="w-full h-7 px-1 text-xs text-right font-bold bg-transparent border-0 rounded-none focus:bg-amber-100/80"
                            placeholder="0"
                          />
                        </TableCell>
                        <TableCell className="p-0 border-r border-amber-200 dark:border-slate-800">
                          <input
                            value={row.labourOn || "Wt"}
                            onChange={(e) => handleOpenStockRowChange(row.id, "labourOn", e.target.value)}
                            data-grid-r={idx}
                            data-grid-c={10}
                            onKeyDown={(e) => handleGridKeyDown(e, idx, 10)}
                            className="w-full h-7 px-1 text-xs font-semibold bg-transparent border-0 rounded-none focus:bg-amber-100/80 text-center"
                            placeholder="Wt"
                          />
                        </TableCell>
                        {/* CALCULATED GOLD FINE (Gold Fine = Net.Wt * (Tunch + Wstg) / 100) */}
                        <TableCell className="p-1 border-r border-amber-300 dark:border-slate-800 text-right font-black text-amber-950 dark:text-amber-200 bg-amber-200/80 dark:bg-amber-950/60 text-xs">
                          {row.goldFineWeight.toFixed(3)}
                        </TableCell>
                        <TableCell className="p-1 border-r border-amber-300 dark:border-slate-800 text-right font-black text-amber-950 bg-amber-300/80 dark:bg-amber-900 text-xs">
                          {row.total.toLocaleString("en-IN")}
                        </TableCell>
                        <TableCell className="p-0 text-center">
                          <button
                            type="button"
                            onClick={() => handleDeleteOpenStockRow(row.id)}
                            className="text-muted-foreground hover:text-destructive p-1"
                          >
                            <X className="size-4" />
                          </button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>

            {/* Bottom Summary Display Bar */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 bg-amber-100/80 dark:bg-slate-900 p-3 rounded-xl border border-amber-300 dark:border-slate-800 text-xs shrink-0">
              <div className="sm:col-span-8 flex flex-wrap items-center gap-3 font-bold text-amber-950 dark:text-amber-100">
                <div className="bg-white dark:bg-slate-950 px-3.5 py-1.5 rounded-lg border border-amber-300 shadow-2xs flex items-center gap-2">
                  <span className="text-muted-foreground">Fine:</span>
                  <strong className="text-amber-800 dark:text-amber-300 text-sm font-black">{totalOpenStockGoldFine.toFixed(3)} g</strong>
                </div>
                <div className="bg-white dark:bg-slate-950 px-3.5 py-1.5 rounded-lg border border-amber-300 shadow-2xs flex items-center gap-2">
                  <span className="text-muted-foreground">T-G.W.-G:</span>
                  <strong className="text-foreground">{totalOpenStockGrossWt.toFixed(3)} g</strong>
                </div>
                <div className="bg-white dark:bg-slate-950 px-3.5 py-1.5 rounded-lg border border-amber-300 shadow-2xs flex items-center gap-2">
                  <span className="text-muted-foreground">No.:</span>
                  <strong className="text-foreground">{totalOpenStockPieces}</strong>
                </div>
                <div className="bg-white dark:bg-slate-950 px-3.5 py-1.5 rounded-lg border border-amber-300 shadow-2xs flex items-center gap-2">
                  <span className="text-muted-foreground">Rows:</span>
                  <strong className="text-foreground">{openStockRows.length}</strong>
                </div>
              </div>

              <div className="sm:col-span-4 flex items-center justify-end font-black text-sm text-amber-950 dark:text-amber-100 bg-white dark:bg-slate-950 px-4 py-1.5 rounded-lg border border-amber-300 shadow-2xs">
                Total Value: {inr(totalOpenStockValue)}
              </div>
            </div>

            {/* Action Buttons */}
            <DialogFooter className="border-t border-amber-200 dark:border-slate-800 pt-3 flex flex-row justify-between items-center w-full shrink-0">
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setIsOpenStockPrintOpen(true)}
                  className="gap-1.5 font-bold border-amber-300 text-amber-950 dark:text-amber-100 bg-white dark:bg-slate-950 hover:bg-amber-50"
                >
                  <Printer className="size-4" /> Print Options
                </Button>
              </div>

              <div className="flex gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setIsOpenStockModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="button" size="sm" onClick={handleSaveOpenStockVoucher} className="font-extrabold bg-amber-600 hover:bg-amber-700 text-white shadow-xs gap-1.5">
                  <CheckCircle2 className="size-4" /> Save OPEN.STOCK Voucher
                </Button>
              </div>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>

      {/* OPEN.STOCK Print Options Sub-Modal (Screenshot 2) */}
      <Dialog open={isOpenStockPrintOpen} onOpenChange={setIsOpenStockPrintOpen}>
        <DialogContent className="sm:max-w-md border-amber-400 p-5 rounded-2xl">
          <DialogHeader className="border-b border-border pb-2">
            <DialogTitle className="text-sm font-bold flex items-center gap-2">
              <Printer className="size-4 text-amber-600" /> Print Options — OPEN.STOCK
            </DialogTitle>
          </DialogHeader>

          <div className="py-3 space-y-3 text-xs">
            <div className="flex justify-center gap-3">
              <Button size="sm" variant="outline" className="font-bold">List Format</Button>
              <Button size="sm" variant="outline" className="font-bold">Series Format</Button>
            </div>
            <div className="grid gap-2 border-t border-border pt-2">
              <Label className="font-semibold">Format Type</Label>
              <Select defaultValue="General">
                <SelectTrigger className="h-8 text-xs bg-background">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="General">General Stock Voucher</SelectItem>
                  <SelectItem value="Detailed">Detailed Tag / Fine Breakdown</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <DialogFooter className="flex justify-end gap-2 border-t border-border pt-2">
            <Button size="sm" variant="outline" onClick={() => setIsOpenStockPrintOpen(false)}>Close</Button>
            <Button size="sm" className="bg-amber-600 text-white font-bold" onClick={() => { window.print(); setIsOpenStockPrintOpen(false); }}>
              1.Printer / Send
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>



      {/* VIEW PRODUCT DETAIL MODAL */}
      <Dialog open={isDetailOpen} onOpenChange={setIsDetailOpen}>
        {selectedLot && (
          <DialogContent className="sm:max-w-md border-amber-400 rounded-2xl p-5 text-xs">
            <DialogHeader className="border-b border-border pb-2">
              <DialogTitle className="font-bold text-base">{selectedLot.itemName}</DialogTitle>
              <DialogDescription>Lot Code: {selectedLot.lot}</DialogDescription>
            </DialogHeader>

            <div className="grid grid-cols-2 gap-2 bg-muted/40 p-3 rounded-xl border border-border">
              <div>
                <p className="text-muted-foreground">Purity / Stamp:</p>
                <p className="font-bold text-amber-700">{selectedLot.stamp || selectedLot.purity}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Tunch + Wstg:</p>
                <p className="font-bold">{selectedLot.tunch || 91.6}% {selectedLot.wstg ? `+ ${selectedLot.wstg}%` : ""}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Net Weight:</p>
                <p className="font-bold">{grams(selectedLot.weight)}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Gold Fine Wt:</p>
                <p className="font-bold text-amber-800">{grams(selectedLot.goldFineWeight || ((selectedLot.weight || 0) * ((selectedLot.tunch || 91.6) / 100)))}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Vault / Location:</p>
                <p className="font-bold text-amber-900 dark:text-amber-300">{selectedLot.warehouse || "—"}</p>
              </div>
            </div>

            <DialogFooter className="border-t border-border pt-2">
              <Button size="sm" onClick={() => setIsDetailOpen(false)}>Close</Button>
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>

      {/* EDIT PRODUCT / INVENTORY LOT MODAL */}
      <Dialog open={isEditProductOpen} onOpenChange={setIsEditProductOpen}>
        <DialogContent className="sm:max-w-xl border-amber-400 rounded-2xl p-5 text-xs max-h-[90vh] overflow-y-auto">
          <DialogHeader className="border-b border-border pb-2">
            <DialogTitle className="font-extrabold text-base text-amber-900 dark:text-amber-300 flex items-center gap-2">
              <Pencil className="size-4" /> {editProduct.isRestocking ? "Restock / Edit Inventory Item" : "Edit Inventory Item / Stock Lot"}
            </DialogTitle>
            <DialogDescription>
              Lot Code: <strong className="text-foreground">{editProduct.lot}</strong>
            </DialogDescription>
          </DialogHeader>

          {editProduct.isRestocking && (
            <div className="bg-amber-500/10 border border-amber-500/30 text-amber-900 dark:text-amber-200 p-2.5 rounded-xl text-xs flex items-center justify-between mt-2">
              <div className="flex items-center gap-2">
                <RefreshCw className="size-4 text-amber-600 shrink-0" />
                <div>
                  <strong className="font-bold">Item is currently Sold Out:</strong> Enter the restocked pieces and weight below. Saving will restore this item to "In Stock".
                </div>
              </div>
              <Badge className="bg-amber-600 text-white text-[10px] whitespace-nowrap">Restock Mode</Badge>
            </div>
          )}

          <form onSubmit={handleSaveEditProduct} className="space-y-4 pt-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="font-bold">Item Name *</Label>
                <Input
                  required
                  value={editProduct.itemName}
                  onChange={(e) => setEditProduct({ ...editProduct, itemName: e.target.value })}
                  placeholder="e.g. CHAIN, RING, BANGLES"
                  className="h-8 text-xs font-semibold"
                />
              </div>

              <div className="space-y-1">
                <Label className="font-bold">Category</Label>
                <Select
                  value={editProduct.category}
                  onValueChange={(val) => setEditProduct({ ...editProduct, category: val })}
                >
                  <SelectTrigger className="h-8 text-xs font-semibold">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Gold Jewellery">Gold Jewellery</SelectItem>
                    <SelectItem value="Silver Jewellery">Silver Jewellery</SelectItem>
                    <SelectItem value="Diamond Jewellery">Diamond Jewellery</SelectItem>
                    <SelectItem value="Bullion">Bullion</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label className="font-bold">Stamp / Purity</Label>
                <Select
                  value={editProduct.stamp}
                  onValueChange={(val) => {
                    let defaultTunch = editProduct.tunch;
                    if (val === "24K" && editProduct.stamp !== "24K") defaultTunch = 99.9;
                    else if (val === "22K" && editProduct.stamp !== "22K") defaultTunch = 91.6;
                    else if (val === "18K" && editProduct.stamp !== "18K") defaultTunch = 75.0;
                    else if (val === "14K" && editProduct.stamp !== "14K") defaultTunch = 58.5;
                    else if (val === "925" && editProduct.stamp !== "925") defaultTunch = 92.5;

                    setEditProduct({ ...editProduct, stamp: val, tunch: defaultTunch });
                  }}
                >
                  <SelectTrigger className="h-8 text-xs font-semibold">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="24K">24K (99.9% / 99.5%)</SelectItem>
                    <SelectItem value="22K">22K (91.6%)</SelectItem>
                    <SelectItem value="18K">18K (75.0%)</SelectItem>
                    <SelectItem value="14K">14K (58.5%)</SelectItem>
                    <SelectItem value="925">925 Silver</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label className="font-bold flex items-center justify-between">
                  <span>Pieces (Pc)</span>
                  <span className="text-[10px] text-muted-foreground font-normal">Optional</span>
                </Label>
                <Input
                  type="number"
                  min="0"
                  placeholder="Optional (e.g. 1)"
                  value={editProduct.pieces === 0 || editProduct.pieces === "" || editProduct.pieces === undefined ? "" : editProduct.pieces}
                  onChange={(e) => setEditProduct({ ...editProduct, pieces: e.target.value === "" ? 0 : Number(e.target.value) })}
                  className="h-8 text-xs font-bold"
                />
              </div>

              <div className="space-y-1">
                <Label className="font-bold">Gross Wt (g)</Label>
                <Input
                  type="number"
                  step="0.001"
                  value={editProduct.grossWeight || ""}
                  onChange={(e) => {
                    const gr = Number(e.target.value);
                    const less = editProduct.lessWeight || 0;
                    setEditProduct({
                      ...editProduct,
                      grossWeight: gr,
                      weight: Math.max(0, gr - less),
                    });
                  }}
                  className="h-8 text-xs font-bold"
                />
              </div>

              <div className="space-y-1">
                <Label className="font-bold">Less Weight (g)</Label>
                <Input
                  type="number"
                  step="0.001"
                  value={editProduct.lessWeight || ""}
                  onChange={(e) => {
                    const less = Number(e.target.value);
                    const gr = editProduct.grossWeight || 0;
                    setEditProduct({
                      ...editProduct,
                      lessWeight: less,
                      weight: Math.max(0, gr - less),
                    });
                  }}
                  className="h-8 text-xs font-bold"
                />
              </div>

              <div className="space-y-1 bg-amber-50 dark:bg-slate-900 p-2 rounded-lg border border-amber-200">
                <Label className="font-extrabold text-amber-900 dark:text-amber-300">Net Weight (Calculated)</Label>
                <div className="text-sm font-black text-amber-950 dark:text-amber-200">
                  {grams(Math.max(0, (editProduct.grossWeight || 0) - (editProduct.lessWeight || 0)))}
                </div>
              </div>

              <div className="space-y-1">
                <Label className="font-bold">Tunch (%)</Label>
                <Input
                  type="number"
                  step="0.1"
                  value={editProduct.tunch}
                  onChange={(e) => setEditProduct({ ...editProduct, tunch: Number(e.target.value) })}
                  className="h-8 text-xs font-bold"
                />
              </div>

              <div className="space-y-1">
                <Label className="font-bold">Wastage (%)</Label>
                <Input
                  type="number"
                  step="0.1"
                  value={editProduct.wstg}
                  onChange={(e) => setEditProduct({ ...editProduct, wstg: Number(e.target.value) })}
                  className="h-8 text-xs font-bold"
                />
              </div>

              <div className="space-y-1">
                <Label className="font-bold">Rate per Gram (₹)</Label>
                <Input
                  type="number"
                  value={editProduct.ratePerGram || ""}
                  onChange={(e) => setEditProduct({ ...editProduct, ratePerGram: Number(e.target.value) })}
                  className="h-8 text-xs font-bold"
                />
              </div>

              <div className="space-y-1">
                <Label className="font-bold">Labour Rate</Label>
                <Input
                  type="number"
                  value={editProduct.labourRate || ""}
                  onChange={(e) => setEditProduct({ ...editProduct, labourRate: Number(e.target.value) })}
                  className="h-8 text-xs font-bold"
                />
              </div>

              <div className="space-y-1">
                <Label className="font-bold">Labour On</Label>
                <Select
                  value={editProduct.labourOn}
                  onValueChange={(val) => setEditProduct({ ...editProduct, labourOn: val })}
                >
                  <SelectTrigger className="h-8 text-xs font-semibold">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Wt">Per Gram Weight</SelectItem>
                    <SelectItem value="Pc">Per Piece</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label className="font-bold">Vault / Location</Label>
                <Input
                  type="text"
                  value={editProduct.warehouse || ""}
                  onChange={(e) => {
                    const val = e.target.value;
                    const loc = locations.find((l) => l.name?.toLowerCase() === val.trim().toLowerCase());
                    setEditProduct({
                      ...editProduct,
                      warehouse: val,
                      locationId: loc ? loc.locationId : (val.trim() ? val.trim().toUpperCase().replace(/\s+/g, "_") : ""),
                    });
                  }}
                  placeholder="Enter location manually..."
                  className="h-8 text-xs font-semibold"
                  list="edit-locations-datalist"
                />
                <datalist id="edit-locations-datalist">
                  {locations.map((loc) => (
                    <option key={loc._id || loc.locationId} value={loc.name} />
                  ))}
                </datalist>
              </div>
            </div>


            <DialogFooter className="border-t border-border pt-3 flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setIsEditProductOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" className="font-extrabold bg-amber-600 hover:bg-amber-700 text-white">
                <CheckCircle2 className="size-4 mr-1" /> {editProduct.isRestocking ? "Restock & Save Item" : "Update Inventory Item"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* DIALOG: ISSUE PURE METAL FROM INVENTORY TO KARIGAR */}
      <Dialog open={isIssueMetalOpen} onOpenChange={setIsIssueMetalOpen}>
        <DialogContent className="sm:max-w-lg border-purple-400 shadow-2xl bg-background">
          <form onSubmit={handleIssueMetalSubmit} className="space-y-4 text-xs">
            <DialogHeader className="border-b border-border pb-3">
              <DialogTitle className="flex items-center gap-2 text-base font-extrabold text-purple-950 dark:text-purple-200">
                <div className="size-8 rounded-lg bg-purple-600 text-white flex items-center justify-center font-bold">
                  <Hammer className="size-4" />
                </div>
                <span>Issue Pure Metal Stock to Karigar</span>
              </DialogTitle>
              <DialogDescription className="text-xs">
                Select pure gold lot from Inventory, deduct stock weight, and issue jobwork to Karigar.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3">
              <div>
                <Label className="font-extrabold text-xs">Select Inventory Stock Lot *</Label>
                <Select
                  value={issueMetalForm.lotId}
                  onValueChange={(val) => {
                    const l = lotList.find((item) => String(item._id || item.lot) === val);
                    const purityInfo = resolveLotTouch(l);
                    setIssueMetalForm({
                      ...issueMetalForm,
                      lotId: val,
                      weightIssued: l ? String(l.currentNetWeight ?? l.weight ?? "") : issueMetalForm.weightIssued,
                      itemName: l ? (l.itemName || "Fine Gold Bar") : issueMetalForm.itemName,
                      targetPurity: purityInfo.label,
                    });
                  }}
                >
                  <SelectTrigger className="h-9 text-xs font-bold border-purple-300">
                    <SelectValue placeholder="Select pure gold lot..." />
                  </SelectTrigger>
                  <SelectContent className="font-bold">
                    {lotList
                      .filter((l) => {
                        const net = l.currentNetWeight !== undefined && l.currentNetWeight !== null ? Number(l.currentNetWeight) : Number(l.weight || 0);
                        return net > 0 || (l.pieces || 0) > 0 || (l.goldFineWeight || 0) > 0;
                      })
                      .map((l) => {
                        const availNet = l.currentNetWeight !== undefined && l.currentNetWeight !== null ? Number(l.currentNetWeight) : Number(l.weight || 0);
                        return (
                          <SelectItem key={l._id || l.lot} value={String(l._id || l.lot)}>
                            {l.lot} — {l.itemName} (Available: {availNet}g, {l.stamp || l.purity || '24K'})
                          </SelectItem>
                        );
                      })}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label className="font-extrabold text-xs">Select Artisan / Karigar *</Label>
                <Select
                  value={issueMetalForm.karigarId}
                  onValueChange={(val) => setIssueMetalForm({ ...issueMetalForm, karigarId: val })}
                >
                  <SelectTrigger className="h-9 text-xs font-bold border-purple-300">
                    <SelectValue placeholder="Select Karigar..." />
                  </SelectTrigger>
                  <SelectContent className="font-bold">
                    {karigarList.map((k) => (
                      <SelectItem key={k._id || k.code} value={String(k._id || k.code)}>
                        {k.name} ({k.code}) — Bal: {grams(k.fineGoldBalance || 0)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="font-extrabold text-xs">Weight to Issue (gms) *</Label>
                  <Input
                    type="number"
                    step="0.001"
                    placeholder="e.g. 50.000"
                    value={issueMetalForm.weightIssued}
                    onChange={(e) => setIssueMetalForm({ ...issueMetalForm, weightIssued: e.target.value })}
                    className="h-9 text-xs font-mono font-extrabold text-purple-900 border-purple-300"
                  />
                </div>

                <div>
                  <Label className="font-extrabold text-xs">Pieces to Deduct</Label>
                  <Input
                    type="number"
                    value={issueMetalForm.piecesIssued}
                    onChange={(e) => setIssueMetalForm({ ...issueMetalForm, piecesIssued: e.target.value })}
                    className="h-9 text-xs font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="font-extrabold text-xs">Finished Item to Make</Label>
                  <Input
                    placeholder="e.g. 22K Designer Bangle"
                    value={issueMetalForm.itemName}
                    onChange={(e) => setIssueMetalForm({ ...issueMetalForm, itemName: e.target.value })}
                    className="h-9 text-xs font-bold"
                  />
                </div>

                <div>
                  <Label className="font-extrabold text-xs">Target Purity</Label>
                  <div className="flex items-center gap-1.5">
                    <Input
                      placeholder="e.g. 24K (99.5%) or 91.6"
                      value={issueMetalForm.targetPurity}
                      onChange={(e) => setIssueMetalForm({ ...issueMetalForm, targetPurity: e.target.value })}
                      className="h-9 text-xs font-bold flex-1"
                    />
                    <Select
                      onValueChange={(val) => setIssueMetalForm({ ...issueMetalForm, targetPurity: val })}
                    >
                      <SelectTrigger className="h-9 w-28 text-xs font-semibold px-2 bg-muted/40 shrink-0">
                        <SelectValue placeholder="Quick Pick" />
                      </SelectTrigger>
                      <SelectContent className="font-bold">
                        <SelectItem value="24K (99.5%)">24K (99.5%)</SelectItem>
                        <SelectItem value="22K (91.6%)">22K (91.6%)</SelectItem>
                        <SelectItem value="20K (83.3%)">20K (83.3%)</SelectItem>
                        <SelectItem value="18K (75.0%)">18K (75.0%)</SelectItem>
                        <SelectItem value="14K (58.5%)">14K (58.5%)</SelectItem>
                        <SelectItem value="99.9%">99.9% Pure</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>

              {/* LIVE FINE GOLD CALCULATION BANNER */}
              {(() => {
                const selectedLot = lotList.find((item) => String(item._id || item.lot) === issueMetalForm.lotId);
                const pInfo = resolveLotTouch(selectedLot);
                const numMatch = (issueMetalForm.targetPurity || "").match(/([0-9]+(\.[0-9]+)?)/);
                const activeTouch = numMatch ? parseFloat(numMatch[1]) : pInfo.touch;
                const grossVal = Number(issueMetalForm.weightIssued) || 0;
                const fineVal = parseFloat(((grossVal * activeTouch) / 100).toFixed(3));

                if (grossVal <= 0) return null;
                return (
                  <div className="rounded-lg bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-800 p-2.5 flex items-center justify-between text-xs">
                    <div>
                      <span className="text-muted-foreground font-semibold">Fine Gold Issued to Karigar:</span>
                      <div className="font-extrabold text-purple-900 dark:text-purple-200 font-mono text-sm">
                        {fineVal.toFixed(3)} g Fine
                      </div>
                    </div>
                    <div className="text-right text-[11px] text-muted-foreground">
                      <div>Gross: <strong className="text-foreground">{grossVal.toFixed(3)}g</strong> @ <strong className="text-purple-700 dark:text-purple-300">{activeTouch}% Touch</strong></div>
                      <div className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold">
                        Purity Auto-derived from Stock Lot
                      </div>
                    </div>
                  </div>
                );
              })()}

              <div>
                <Label className="font-extrabold text-xs">Remarks / Instructions</Label>
                <Input
                  placeholder="e.g. Make 2 pcs Antique Bangles with Gloss finish"
                  value={issueMetalForm.remarks}
                  onChange={(e) => setIssueMetalForm({ ...issueMetalForm, remarks: e.target.value })}
                  className="h-9 text-xs font-medium"
                />
              </div>
            </div>

            <DialogFooter className="border-t border-border pt-3 flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setIsIssueMetalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" className="font-extrabold bg-purple-600 hover:bg-purple-700 text-white">
                <Hammer className="size-4 mr-1" /> Deduct Stock & Issue to Karigar
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* 3-STEP KARIGAR RECEIPT & INVENTORY INWARD WIZARD */}
      <KarigarReceiveWizardModal
        open={isReceiveFromKarigarOpen}
        onOpenChange={setIsReceiveFromKarigarOpen}
        onSuccess={fetchData}
      />
    </div>
  );
}
