import { useState, useEffect, useMemo } from "react";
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
  Printer,
  Receipt,
  CreditCard,
  Building2,
  DollarSign,
  Layers,
  ArrowRight,
  Filter,
  Coins,
  AlertCircle,
  Package,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

import { PageHeader, Panel, StatCard, StatusPill } from "@/components/erp/ui";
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
import { grams, inr } from "@/lib/erp-data";
import {
  getPurchaseOrdersApi,
  createPurchaseOrderApi,
  updatePurchaseOrderApi,
  deletePurchaseOrderApi,
  getKarigarsApi,
  createJobworkApi,
  getJobworksApi,
  getSuppliersApi,
  updateSupplierApi,
  createLedgerEntryApi,
} from "@/lib/api";

// Party Master
const PARTY_MASTER: Record<string, { address: string; phone: string; gstin: string; lastBal: number; lastGoldBal: number }> = {};

interface PurchaseItemRow {
  id: string;
  itemName: string;
  stamp: string;
  remarks: string;
  qty: number;
  unit: string;
  grossWeight: number;
  lessWeight: number;
  netWeight: number;
  tunch: number;
  wstg: number;
  goldFineWeight: number;
  silverFineWeight: number;
  rate: number;
  labourRate: number;
  on: string;
  otherCharges: number;
  discountPercent: number;
  discountAmount: number;
  total: number;
}

// Preset Item Master Lookup for Purchase Grid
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

export function PurchasePage() {
  const [orders, setOrders] = useState<any[]>([]);
  const [karigarList, setKarigarList] = useState<any[]>([]);
  const [jobworkList, setJobworkList] = useState<any[]>([]);
  const [customerList, setCustomerList] = useState<any[]>([]);

  // State: MMI Series Modal Selection Popup
  const [isSeriesModalOpen, setIsSeriesModalOpen] = useState(false);
  const [selectedSeries, setSelectedSeries] = useState<"RD PURCHASE" | "URD PURCHASE">("RD PURCHASE");

  // State: Main MMI Purchase Voucher Form Modal
  const [isVoucherModalOpen, setIsVoucherModalOpen] = useState(false);

  // Voucher Form State
  const [voucherDate, setVoucherDate] = useState(new Date().toISOString().split("T")[0]);
  const [seriesType, setSeriesType] = useState<string>("PURCHASE M");
  const [billNo, setBillNo] = useState("");
  const [supplierName, setSupplierName] = useState("");
  const [narration, setNarration] = useState("");
  const [isFinalVoucher, setIsFinalVoucher] = useState(true);

  // Sub-Modal 5: Metal Paid / Receipt State (Screenshots 3 & 4)
  const [isMetalPaidModalOpen, setIsMetalPaidModalOpen] = useState(false);
  const [metalPaidMode, setMetalPaidMode] = useState<"Receipt" | "Payment">("Payment");
  const [metalPaidType, setMetalPaidType] = useState<"GOLD" | "SILVER">("GOLD");
  const [metalPaidGrWt, setMetalPaidGrWt] = useState<number>(350);
  const [metalPaidTunch, setMetalPaidTunch] = useState<number>(100);
  const [metalPaidRate, setMetalPaidRate] = useState<number>(0);
  const [metalPaidAmount, setMetalPaidAmount] = useState<number>(0);
  const [metalPaidPc, setMetalPaidPc] = useState<number>(1);
  const [metalPaidNarration, setMetalPaidNarration] = useState("");
  const [metalPaidList, setMetalPaidList] = useState<any[]>([]);

  // Sub-Modal 6: Gold Bhav State (Screenshot 5)
  const [isGoldBhavModalOpen, setIsGoldBhavModalOpen] = useState(false);
  const [goldBhavType, setGoldBhavType] = useState<"1.Sale" | "2.Purchase">("1.Sale");
  const [goldBhavWeight, setGoldBhavWeight] = useState<number>(0.3);
  const [goldBhavTunch, setGoldBhavTunch] = useState<number>(0);
  const [goldBhavRate, setGoldBhavRate] = useState<number>(6400);
  const [goldBhavNarration, setGoldBhavNarration] = useState("");
  const [goldBhavList, setGoldBhavList] = useState<any[]>([]);

  // Dynamic Multi-Item Table State
  const [items, setItems] = useState<PurchaseItemRow[]>([
    {
      id: "1",
      itemName: "",
      stamp: "",
      remarks: "",
      qty: 0,
      unit: "Gm",
      grossWeight: 0,
      lessWeight: 0,
      netWeight: 0,
      tunch: 0,
      wstg: 0,
      goldFineWeight: 0,
      silverFineWeight: 0,
      rate: 0,
      labourRate: 0,
      on: "Wt",
      otherCharges: 0,
      discountPercent: 0,
      discountAmount: 0,
      total: 0,
    },
  ]);

  // Sundry Charges State
  const [packingPercent, setPackingPercent] = useState<number>(0);
  const [packingAmount, setPackingAmount] = useState<number>(0);
  const [freightPercent, setFreightPercent] = useState<number>(0);
  const [freightAmount, setFreightAmount] = useState<number>(0);
  const [insurancePercent, setInsurancePercent] = useState<number>(0);
  const [insuranceAmount, setInsuranceAmount] = useState<number>(0);
  const [roundOffAmount, setRoundOffAmount] = useState<number>(0);

  // Active MMI Settlement Dock Inline Form Action ("1" through "0" or null)
  const [activeDockAction, setActiveDockAction] = useState<"1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9" | "0" | null>(null);

  // Quick Payment Dock State inside Voucher Form (Buttons 1-Receipt & 2-Payment)
  const [isPaymentDockOpen, setIsPaymentDockOpen] = useState(false);
  const [paymentMode, setPaymentMode] = useState<"CASH" | "BANK" | "CHEQUE" | "ONLINE">("CASH");
  const [paymentAccount, setPaymentAccount] = useState("CASH");
  const [paymentAmountInput, setPaymentAmountInput] = useState<string>("");
  const [paymentParticulars, setPaymentParticulars] = useState("Purchase Invoice Payment");
  const [paymentList, setPaymentList] = useState<any[]>([]);

  // Purchase Inward Entry Mode: STANDARD vs FINE_GOLD
  const [inwardEntryMode, setInwardEntryMode] = useState<"STANDARD" | "FINE_GOLD">("STANDARD");

  // Fine Gold Quick Purchase Form State
  const [fgItemName, setFgItemName] = useState<string>("24K FINE GOLD BAR");
  const [fgStamp, setFgStamp] = useState<string>("24K");
  const [fgAmount, setFgAmount] = useState<number | "">("");
  const [fgRate, setFgRate] = useState<number | "">("");
  const [fgRemarks, setFgRemarks] = useState<string>("");

  // 1-Receipt Sub-Modal State
  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState(false);
  const [receiptAmount, setReceiptAmount] = useState<number>(0);
  const [receiptMode, setReceiptMode] = useState<"CASH" | "BANK" | "CHEQUE" | "ONLINE">("CASH");
  const [receiptAccount, setReceiptAccount] = useState("CASH");
  const [receiptNarration, setReceiptNarration] = useState("");
  const [receiptList, setReceiptList] = useState<any[]>([]);

  // 3-Adjust Sub-Modal State
  const [isAdjustModalOpen, setIsAdjustModalOpen] = useState(false);
  const [adjustVoucherNo, setAdjustVoucherNo] = useState("");
  const [adjustAmount, setAdjustAmount] = useState<number>(0);
  const [adjustFineWt, setAdjustFineWt] = useState<number>(0);
  const [adjustNarration, setAdjustNarration] = useState("");
  const [adjustList, setAdjustList] = useState<any[]>([]);

  // 4-Metal Rcpt Sub-Modal State
  const [isMetalRcptModalOpen, setIsMetalRcptModalOpen] = useState(false);
  const [metalRcptType, setMetalRcptType] = useState<"GOLD" | "SILVER">("GOLD");
  const [metalRcptGrWt, setMetalRcptGrWt] = useState<number>(0);
  const [metalRcptTunch, setMetalRcptTunch] = useState<number>(100);
  const [metalRcptRate, setMetalRcptRate] = useState<number>(0);
  const [metalRcptPc, setMetalRcptPc] = useState<number>(1);
  const [metalRcptNarration, setMetalRcptNarration] = useState("");
  const [metalRcptList, setMetalRcptList] = useState<any[]>([]);

  // 7-Silv Bhav Sub-Modal State
  const [isSilvBhavModalOpen, setIsSilvBhavModalOpen] = useState(false);
  const [silvBhavType, setSilvBhavType] = useState<"1.Sale" | "2.Purchase">("1.Sale");
  const [silvBhavWeight, setSilvBhavWeight] = useState<number>(0);
  const [silvBhavRate, setSilvBhavRate] = useState<number>(75000);
  const [silvBhavNarration, setSilvBhavNarration] = useState("");
  const [silvBhavList, setSilvBhavList] = useState<any[]>([]);

  // 8-Transfer Sub-Modal State
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [transferTargetParty, setTransferTargetParty] = useState("A.K.TRADERS");
  const [transferAmount, setTransferAmount] = useState<number>(0);
  const [transferGoldFine, setTransferGoldFine] = useState<number>(0);
  const [transferSilverFine, setTransferSilverFine] = useState<number>(0);
  const [transferNarration, setTransferNarration] = useState("");
  const [transferList, setTransferList] = useState<any[]>([]);

  // 9-Bal. Adjust Sub-Modal State
  const [isBalAdjustModalOpen, setIsBalAdjustModalOpen] = useState(false);
  const [balAdjustGoldFine, setBalAdjustGoldFine] = useState<number>(0);
  const [balAdjustSilvFine, setBalAdjustSilvFine] = useState<number>(0);
  const [balAdjustCash, setBalAdjustCash] = useState<number>(0);
  const [balAdjustType, setBalAdjustType] = useState<"CREDIT" | "DEBIT">("CREDIT");
  const [balAdjustNarration, setBalAdjustNarration] = useState("");
  const [balAdjustList, setBalAdjustList] = useState<any[]>([]);

  // 0-Commision Sub-Modal State
  const [isCommisionModalOpen, setIsCommisionModalOpen] = useState(false);
  const [commisionBroker, setCommisionBroker] = useState("Direct Broker");
  const [commisionPercent, setCommisionPercent] = useState<number>(1);
  const [commisionAmount, setCommisionAmount] = useState<number>(0);
  const [commisionNarration, setCommisionNarration] = useState("");
  const [commisionList, setCommisionList] = useState<any[]>([]);

  // Filtering & View States
  const [activeTab, setActiveTab] = useState("all");
  const [purchaseSearchQuery, setPurchaseSearchQuery] = useState("");
  const [poStartDate, setPoStartDate] = useState("");
  const [poEndDate, setPoEndDate] = useState("");
  const PAGE_SIZE = 15;
  const [purchasePage, setPurchasePage] = useState(1);

  useEffect(() => {
    setPurchasePage(1);
  }, [purchaseSearchQuery, activeTab, poStartDate, poEndDate]);

  // Modals for Detail / Edit / Print / Issue to Karigar
  const [editingOrder, setEditingOrder] = useState<any | null>(null);
  const [selectedPO, setSelectedPO] = useState<any | null>(null);
  const [selectedPoForPrint, setSelectedPoForPrint] = useState<any | null>(null);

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

  const loadData = async () => {
    const [pData, kData, jData, sData] = await Promise.all([
      getPurchaseOrdersApi(),
      getKarigarsApi(),
      getJobworksApi(),
      getSuppliersApi(),
    ]);
    if (pData) setOrders(pData);
    if (kData) setKarigarList(kData);
    if (jData) setJobworkList(jData);
    if (sData && Array.isArray(sData)) {
      setCustomerList(sData);
    }
  };

  const location = useLocation();

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    const handleCustomOpen = (e: any) => {
      if (e.detail === "new_po") setIsSeriesModalOpen(true);
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Enter" || e.key === "Insert") {
        const activeModal = document.querySelector('[role="dialog"]');
        if (!activeModal) {
          if (e.target && (e.target as HTMLElement).tagName === "TEXTAREA") return;
          e.preventDefault();
          setIsSeriesModalOpen(true);
        }
      }
    };
    window.addEventListener("open-app-form", handleCustomOpen);
    window.addEventListener("keydown", handleKeyDown);

    if (location.search.includes("new=1")) {
      setIsSeriesModalOpen(true);
    }
    return () => {
      window.removeEventListener("open-app-form", handleCustomOpen);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [location.search]);

  // Supplier Options extracted exclusively from database supplier accounts
  const supplierOptions = useMemo(() => {
    if (!customerList || customerList.length === 0) return [];

    return customerList.map((c: any) => ({
      id: c.id || c._id || c.code || c.name,
      name: c.name,
      firmName: c.firmName || "",
      city: c.city || "",
    }));
  }, [customerList]);

  // Selected Party / Supplier Info lookup from DB customerList with fallback to PARTY_MASTER
  const selectedPartyInfo = useMemo(() => {
    const matchedDb = (customerList || []).find(
      (c) => c.name === supplierName || c.firmName === supplierName || c.id === supplierName || c._id === supplierName
    );
    if (matchedDb) {
      const fullAddress = [matchedDb.address, matchedDb.city, matchedDb.state]
        .filter(Boolean)
        .join(", ");
      return {
        address: fullAddress || matchedDb.address || "Address not specified",
        phone: matchedDb.phone || matchedDb.mobile || "N/A",
        gstin: matchedDb.gstin || "N/A",
        lastBal: Number(
          matchedDb.outstanding ??
            (typeof matchedDb.openingBalance === "number"
              ? matchedDb.openingBalance
              : matchedDb.openingBalance?.amount) ??
            matchedDb.cashAmountOpening ??
            0
        ) || 0,
        lastGoldBal: Number(
          matchedDb.fineGoldBalance ??
            matchedDb.goldFineOpening ??
            matchedDb.openingBalance?.goldFine ??
            0
        ) || 0,
      };
    }
    return (
      PARTY_MASTER[supplierName] || {
        address: "",
        phone: "",
        gstin: "",
        lastBal: 0,
        lastGoldBal: 0,
      }
    );
  }, [customerList, supplierName]);

  // Calculations for Item Table
  const totalItemQty = items.reduce((sum, item) => sum + (Number(item.qty) || 0), 0);
  const itemSubtotal = items.reduce((sum, item) => sum + (Number(item.total) || 0), 0);

  // Auto calculation for Sundry amounts if % is set
  useEffect(() => {
    if (insurancePercent > 0 && itemSubtotal > 0) {
      setInsuranceAmount(parseFloat(((itemSubtotal * insurancePercent) / 100).toFixed(2)));
    }
  }, [insurancePercent, itemSubtotal]);

  useEffect(() => {
    if (packingPercent > 0 && itemSubtotal > 0) {
      setPackingAmount(parseFloat(((itemSubtotal * packingPercent) / 100).toFixed(2)));
    }
  }, [packingPercent, itemSubtotal]);

  useEffect(() => {
    if (freightPercent > 0 && itemSubtotal > 0) {
      setFreightAmount(parseFloat(((itemSubtotal * freightPercent) / 100).toFixed(2)));
    }
  }, [freightPercent, itemSubtotal]);

  // Auto-sync Fine Gold form directly to purchase items in FINE_GOLD mode
  useEffect(() => {
    if (inwardEntryMode === "FINE_GOLD") {
      const amt = Number(fgAmount) || 0;
      const rate = Number(fgRate) || 0;
      const calcFine = amt > 0 && rate > 0 ? amt / rate : 0;
      const purity = fgStamp === "22K" ? 0.916 : fgStamp === "20K" ? 0.835 : fgStamp === "18K" ? 0.75 : 1.0;
      const calcGross = calcFine / purity;

      setItems([
        {
          id: "fg-main-row",
          itemName: fgItemName.trim() || "24K FINE GOLD BAR",
          stamp: fgStamp,
          remarks: fgRemarks || (rate > 0 ? `Fine Gold @ ₹${rate}/g` : "Fine Gold Purchase"),
          qty: 1,
          unit: "Gm",
          grossWeight: parseFloat(calcGross.toFixed(3)),
          lessWeight: 0,
          netWeight: parseFloat(calcGross.toFixed(3)),
          tunch: parseFloat((purity * 100).toFixed(1)),
          wstg: 0,
          goldFineWeight: parseFloat(calcFine.toFixed(3)),
          silverFineWeight: 0,
          rate: rate,
          labourRate: 0,
          on: "Wt",
          otherCharges: 0,
          discountPercent: 0,
          discountAmount: 0,
          total: amt,
        },
      ]);
    }
  }, [inwardEntryMode, fgItemName, fgStamp, fgAmount, fgRate, fgRemarks]);

  // Total Gross Wt & Fine Wt Sums
  const totalGrossWt = items.reduce((sum, i) => sum + (Number(i.grossWeight) || 0), 0);
  const totalGoldFine = items.reduce((sum, i) => sum + (Number(i.goldFineWeight) || 0), 0);

  // Total Sundry Charges
  const totalSundry = (Number(packingAmount) || 0) + (Number(freightAmount) || 0) + (Number(insuranceAmount) || 0) + (Number(roundOffAmount) || 0);

  // Tax Calculation (No GST)
  const taxableBase = itemSubtotal + totalSundry;
  const cgstAmount = 0;
  const sgstAmount = 0;
  const totalTax = 0;

  // Bill Totals & Settlement Dock Cash/Gold Adjustments
  const billTotal = taxableBase + totalTax;
  const lastBalance = selectedPartyInfo.lastBal;
  const lastGoldBalance = selectedPartyInfo.lastGoldBal || 0;
  const metalPaidWeight = metalPaidList.reduce((sum, m) => sum + (Number(m.fineWeight) || 0), 0);
  const closingGoldBalance = lastGoldBalance + totalGoldFine - metalPaidWeight;

  const currentPaidAmount = paymentList.length > 0 
    ? Number(paymentList[0]?.amount || 0) 
    : (paymentAmountInput !== "" ? Number(paymentAmountInput) : 0);

  const totalSettlementCash =
    (receiptList[0]?.amount || 0) +
    currentPaidAmount +
    (adjustList[0]?.amount || 0) +
    (goldBhavList[0]?.value || 0) +
    (silvBhavList[0]?.value || 0) -
    (transferList[0]?.amount || 0) +
    (balAdjustList[0]?.cashAmount || 0) -
    (commisionList[0]?.amount || 0);

  const closingBalance = lastBalance + billTotal - totalSettlementCash;

  // Add Fine Gold Item Row using Quick Amount-to-Fine Form
  const handleAddFineGoldQuickRow = () => {
    const amt = Number(fgAmount) || 0;
    const rate = Number(fgRate) || 0;
    if (!amt || amt <= 0) {
      toast.error("Please enter a valid Purchase Amount (₹)");
      return;
    }
    if (!rate || rate <= 0) {
      toast.error("Please enter Today's Metal Rate (₹/g)");
      return;
    }

    const calcFine = amt / rate;
    const purity = fgStamp === "22K" ? 0.916 : fgStamp === "20K" ? 0.835 : fgStamp === "18K" ? 0.75 : 1.0;
    const calcGross = calcFine / purity;

    const newId = String(Date.now());
    const newRow: PurchaseItemRow = {
      id: newId,
      itemName: fgItemName.trim() || "24K FINE GOLD BAR",
      stamp: fgStamp,
      remarks: fgRemarks || `Fine Gold Purchase @ ₹${rate}/g`,
      qty: 1,
      unit: "Gm",
      grossWeight: parseFloat(calcGross.toFixed(3)),
      lessWeight: 0,
      netWeight: parseFloat(calcGross.toFixed(3)),
      tunch: parseFloat((purity * 100).toFixed(1)),
      wstg: 0,
      goldFineWeight: parseFloat(calcFine.toFixed(3)),
      silverFineWeight: 0,
      rate: rate,
      labourRate: 0,
      on: "Wt",
      otherCharges: 0,
      discountPercent: 0,
      discountAmount: 0,
      total: amt,
    };

    setItems((prev) => {
      if (prev.length === 1 && !prev[0]?.itemName && prev[0]?.grossWeight === 0 && prev[0]?.total === 0) {
        return [newRow];
      }
      return [...prev, newRow];
    });

    toast.success(`Added ${calcFine.toFixed(3)}g Fine Gold item to purchase voucher!`);
    setFgAmount("");
  };

  // Update item row field
  // Recalculate Purchase Item Row Calculations + Item Master Auto-Fetch
  const handleItemChange = (id: string, field: keyof PurchaseItemRow, val: any) => {
    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const updated = { ...item, [field]: val };

        // Item Master Auto-Fetch on Item Name entry
        if (field === "itemName" && typeof val === "string") {
          const upperName = val.toUpperCase().trim();
          const masterPreset = ITEM_MASTER_DEFAULTS[upperName];
          if (masterPreset) {
            updated.stamp = masterPreset.stamp;
            updated.tunch = masterPreset.tunch;
            updated.wstg = masterPreset.wstg;
            updated.unit = masterPreset.unit;
          }
        }

        // Amount-to-Fine Gold calculation mode or direct total/rate entry without weight
        if ((field === "total" || field === "rate") && (inwardEntryMode === "FINE_GOLD" || (Number(updated.grossWeight) === 0 && Number(updated.total) > 0))) {
          const rate = Number(updated.rate) || 0;
          const totalAmt = Number(updated.total) || 0;
          if (rate > 0 && totalAmt > 0) {
            const fineG = totalAmt / rate;
            const purity = updated.stamp === "22K" ? 0.916 : updated.stamp === "20K" ? 0.835 : updated.stamp === "18K" ? 0.75 : 1.0;
            const wt = fineG / purity;
            updated.goldFineWeight = parseFloat(fineG.toFixed(3));
            updated.netWeight = parseFloat(wt.toFixed(3));
            updated.grossWeight = parseFloat(wt.toFixed(3));
            updated.tunch = parseFloat((purity * 100).toFixed(1));
            return updated;
          }
        }

        const gr = Number(updated.grossWeight) || 0;
        const less = Number(updated.lessWeight) || 0;
        const net = Math.max(0, gr - less);

        const tunch = Number(updated.tunch) || 0;
        const wstg = Number(updated.wstg) || 0;
        const totalTouch = tunch + wstg;

        // MMI Formula: Gold Fine = Net.Wt * ((Tunch + Wstg) / 100)
        const fineGold = (net * totalTouch) / 100;
        const fineSilver = updated.unit.includes("Silver") ? (net * totalTouch) / 100 : 0;

        const qty = Number(updated.qty) || 1;
        const rate = Number(updated.rate) || 0;
        const lbr = Number(updated.labourRate) || 0;
        const other = Number(updated.otherCharges) || 0;

        const lineLabour = updated.on === "Pc" ? qty * lbr : net * lbr;
        const lineTot = field === "total" ? Number(val) : Math.round(net * rate + lineLabour + other);

        updated.netWeight = parseFloat(net.toFixed(3));
        updated.goldFineWeight = parseFloat(fineGold.toFixed(3));
        updated.silverFineWeight = parseFloat(fineSilver.toFixed(3));
        updated.total = lineTot;

        return updated;
      })
    );
  };

  // Focus Purchase Grid Cell by Row & Column
  const focusPurchaseCell = (rIdx: number, cIdx: number) => {
    setTimeout(() => {
      const target = document.querySelector(`[data-po-r="${rIdx}"][data-po-c="${cIdx}"]`) as HTMLElement;
      if (target) {
        target.focus();
        if ("select" in target && typeof (target as any).select === "function") {
          (target as any).select();
        }
      }
    }, 50);
  };

  // Keyboard Navigation Handler for Purchase Voucher Item Grid
  const handlePurchaseGridKeyDown = (e: React.KeyboardEvent, rIdx: number, cIdx: number) => {
    const maxCols = 8; // 0:itemName, 1:stamp, 2:remarks, 3:qty, 4:grossWeight, 5:lessWeight, 6:tunch, 7:wstg, 8:rate
    const inputEl = e.target as HTMLInputElement;

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
      e.preventDefault();
      handleSaveVoucher();
      return;
    }

    if ((e.altKey && e.key.toLowerCase() === "a") || e.key === "Insert") {
      e.preventDefault();
      handleAddItemRow();
      focusPurchaseCell(items.length, 0);
      return;
    }

    // Arrow Up
    if (e.key === "ArrowUp") {
      e.preventDefault();
      if (rIdx > 0) {
        focusPurchaseCell(rIdx - 1, cIdx);
      }
      return;
    }

    // Arrow Down
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (rIdx < items.length - 1) {
        focusPurchaseCell(rIdx + 1, cIdx);
      } else {
        handleAddItemRow();
        focusPurchaseCell(items.length, cIdx);
      }
      return;
    }

    // Arrow Left or Backspace (Back Arrow action when at start of input)
    if (e.key === "ArrowLeft" || (e.key === "Backspace" && (!inputEl.value || inputEl.selectionStart === 0))) {
      if (e.key === "ArrowLeft" && inputEl.selectionStart !== null && inputEl.selectionStart > 0 && inputEl.selectionStart === inputEl.selectionEnd) {
        return; // Allow natural text cursor movement left inside input
      }
      e.preventDefault();
      if (cIdx > 0) {
        focusPurchaseCell(rIdx, cIdx - 1);
      } else if (rIdx > 0) {
        focusPurchaseCell(rIdx - 1, maxCols);
      }
      return;
    }

    // Arrow Right or Enter
    if (e.key === "ArrowRight" || e.key === "Enter") {
      if (e.key === "ArrowRight" && inputEl.selectionStart !== null && inputEl.selectionStart < (inputEl.value?.length || 0)) {
        return; // Allow natural text cursor movement right inside input
      }
      e.preventDefault();
      if (cIdx < maxCols) {
        focusPurchaseCell(rIdx, cIdx + 1);
      } else if (rIdx < items.length - 1) {
        focusPurchaseCell(rIdx + 1, 0);
      } else {
        handleAddItemRow();
        focusPurchaseCell(items.length, 0);
      }
      return;
    }
  };

  // Add Item Row (Starts Clean for Manual Entry)
  const handleAddItemRow = () => {
    const newId = String(Date.now());
    setItems((prev) => [
      ...prev,
      {
        id: newId,
        itemName: "",
        stamp: "",
        remarks: "",
        qty: 0,
        unit: "Gm",
        grossWeight: 0,
        lessWeight: 0,
        netWeight: 0,
        tunch: 0,
        wstg: 0,
        goldFineWeight: 0,
        silverFineWeight: 0,
        rate: 0,
        labourRate: 0,
        on: "Wt",
        otherCharges: 0,
        discountPercent: 0,
        discountAmount: 0,
        total: 0,
      },
    ]);
  };

  // Delete Item Row
  const handleDeleteItemRow = (id: string) => {
    if (items.length <= 1) {
      toast.error("At least one item row is required");
      return;
    }
    setItems((prev) => prev.filter((i) => i.id !== id));
  };

  // Start New Purchase Voucher Entry
  const handleOpenNewVoucher = () => {
    setEditingOrder(null);
    setSeriesType("PURCHASE M");
    const nextBillNo = String(orders.length + 1);
    setBillNo(nextBillNo);
    setSupplierName("");
    setNarration("");
    setIsFinalVoucher(true);
    setPackingAmount(0);
    setFreightAmount(0);
    setInsuranceAmount(0);
    setRoundOffAmount(0);
    setMetalPaidList([]);
    setGoldBhavList([]);
    setIsPaymentDockOpen(false);
    setPaymentAmountInput("");
    setItems([
      {
        id: "1",
        itemName: "",
        stamp: "",
        remarks: "",
        qty: 0,
        unit: "Gm",
        grossWeight: 0,
        lessWeight: 0,
        netWeight: 0,
        tunch: 0,
        wstg: 0,
        goldFineWeight: 0,
        silverFineWeight: 0,
        rate: 0,
        labourRate: 0,
        on: "Wt",
        otherCharges: 0,
        discountPercent: 0,
        discountAmount: 0,
        total: 0,
      },
    ]);
    setIsVoucherModalOpen(true);
  };

  // Open Edit Purchase Voucher Modal
  const handleOpenEditVoucher = (order: any) => {
    setEditingOrder(order);
    setVoucherDate(order.date || new Date().toISOString().split("T")[0]);
    setSeriesType(order.series || order.seriesType || "PURCHASE M");
    setBillNo(order.billNo || "");
    setSupplierName(order.supplier || order.supplierName || "");
    setNarration(order.narration || "");
    setIsFinalVoucher(typeof order.isFinalVoucher === "boolean" ? order.isFinalVoucher : true);

    if (Array.isArray(order.items) && order.items.length > 0) {
      setItems(
        order.items.map((i: any, idx: number) => ({
          id: String(i.id || i._id || idx + 1),
          itemName: i.itemName || "",
          stamp: i.stamp || "",
          remarks: i.remarks || "",
          qty: Number(i.qty || i.pieces || 1),
          unit: i.unit || "Gm",
          grossWeight: Number(i.grossWeight || i.weight || 0),
          lessWeight: Number(i.lessWeight || 0),
          netWeight: Number(i.netWeight || (Number(i.grossWeight || 0) - Number(i.lessWeight || 0))),
          tunch: Number(i.tunch || 0),
          wstg: Number(i.wstg || 0),
          goldFineWeight: Number(i.goldFineWeight || i.fineGoldWeight || 0),
          silverFineWeight: Number(i.silverFineWeight || 0),
          rate: Number(i.rate || 0),
          labourRate: Number(i.labourRate || 0),
          on: i.on || "Wt",
          otherCharges: Number(i.otherCharges || 0),
          discountPercent: Number(i.discountPercent || 0),
          discountAmount: Number(i.discountAmount || 0),
          total: Number(i.total || 0),
        }))
      );
    } else {
      setItems([
        {
          id: "1",
          itemName: order.itemName || "Inward Item",
          stamp: order.purity || "22K",
          remarks: "",
          qty: Number(order.pieces || order.quantity || 1),
          unit: "Gm",
          grossWeight: Number(order.grossWeight || order.weight || 0),
          lessWeight: Number(order.lessWeight || 0),
          netWeight: Number(order.netWeight || order.weight || 0),
          tunch: Number(order.tunch || 91.6),
          wstg: Number(order.wstg || 0),
          goldFineWeight: Number(order.fineGoldWeight || 0),
          silverFineWeight: 0,
          rate: Number(order.rate || 0),
          labourRate: 0,
          on: "Wt",
          otherCharges: 0,
          discountPercent: 0,
          discountAmount: 0,
          total: Number(order.amount || 0),
        },
      ]);
    }

    setPackingAmount(order.sundryCharges?.packing || 0);
    setFreightAmount(order.sundryCharges?.freight || 0);
    setInsuranceAmount(order.sundryCharges?.insurance || 0);
    setRoundOffAmount(order.sundryCharges?.roundOff || 0);

    setMetalPaidList(order.metalPaidDetails || []);
    setGoldBhavList(order.goldBhavDetails || []);

    if (order.paymentDetails) {
      setIsPaymentDockOpen(true);
      setPaymentAmountInput(String(order.paymentDetails.paidAmount || ""));
      setPaymentMode(order.paymentDetails.paymentMode || "CASH");
      setPaymentAccount(order.paymentDetails.paymentAccount || "CASH");
      setPaymentParticulars(order.paymentDetails.paymentRemarks || "Purchase Invoice Payment");
    } else {
      setIsPaymentDockOpen(false);
      setPaymentAmountInput("");
    }

    setIsVoucherModalOpen(true);
  };

  // Save Purchase Voucher
  const handleSaveVoucher = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!supplierName) {
      toast.error("Please select a Party / Supplier A/C Name");
      return;
    }
    if (items.length === 0 || billTotal <= 0) {
      toast.error("Voucher must contain at least one item with valid amount");
      return;
    }

    const checkPayAmt = paymentList.length > 0
      ? Number(paymentList[0].amount || 0)
      : (paymentAmountInput !== "" ? Number(paymentAmountInput) : 0);

    if (checkPayAmt > billTotal && billTotal > 0) {
      toast.error(`Check the amount! Payment amount (${inr(checkPayAmt)}) cannot exceed the Total Bill Amount (${inr(billTotal)})`);
      return;
    }

    const resolvedPaid = checkPayAmt;
    const resolvedPending = Math.max(0, billTotal - resolvedPaid);
    const resolvedStatus: "PAID" | "PARTIAL" | "UNPAID" =
      resolvedPaid >= billTotal && billTotal > 0
        ? "PAID"
        : resolvedPaid > 0
        ? "PARTIAL"
        : "UNPAID";

    const voucherNo = editingOrder ? editingOrder.no : `PUR-${String(orders.length + 1).padStart(3, "0")}`;

    const voucherPayload = {
      no: voucherNo,
      series: seriesType,
      date: voucherDate,
      billNo: billNo || "259",
      supplier: supplierName,
      partyDetails: {
        address: selectedPartyInfo.address,
        phone: selectedPartyInfo.phone,
        gstin: selectedPartyInfo.gstin,
      },
      narration: narration || "Purchase Voucher",
      isFinalVoucher: isFinalVoucher,
      items: items.map((i) => ({
        itemName: i.itemName,
        stamp: i.stamp,
        remarks: i.remarks,
        qty: i.qty,
        unit: i.unit,
        grossWeight: i.grossWeight,
        lessWeight: i.lessWeight,
        netWeight: i.netWeight,
        tunch: i.tunch,
        wstg: i.wstg,
        goldFineWeight: i.goldFineWeight,
        silverFineWeight: i.silverFineWeight,
        rate: i.rate,
        labourRate: i.labourRate,
        on: i.on,
        otherCharges: i.otherCharges,
        discountPercent: i.discountPercent,
        discountAmount: i.discountAmount,
        total: i.total,
      })),
      metalPaidDetails: metalPaidList,
      goldBhavDetails: goldBhavList,
      itemName: items.map((i) => i.itemName).filter(Boolean).join(", ") || "General Jewellery Purchase",
      metal: items[0]?.itemName?.toLowerCase().includes("gold") ? "Pure Gold 24K" : "General Goods",
      weight: totalGrossWt,
      fineGoldWeight: totalGoldFine,
      remainingWeight: totalGoldFine,
      pieces: totalItemQty,
      rate: items[0]?.rate || 0,
      amount: billTotal,
      sundryCharges: {
        packing: packingAmount,
        freight: freightAmount,
        insurance: insuranceAmount,
        roundOff: roundOffAmount,
      },
      taxDetails: {
        cgst: cgstAmount,
        sgst: sgstAmount,
        igst: 0,
        totalTax: totalTax,
      },
      previousBalance: lastBalance,
      closingBalance: closingBalance,
      paidAmount: resolvedPaid,
      pendingAmount: resolvedPending,
      paymentStatus: resolvedStatus,
      paymentMode: paymentMode,
      paymentDetails: {
        paidAmount: resolvedPaid,
        paymentMode: paymentMode,
        paymentAccount: paymentAccount,
        paymentRemarks: paymentParticulars || (resolvedPaid >= billTotal ? "Full Payment Settlement" : resolvedPaid > 0 ? "Partial Payment" : "Pending / Unpaid"),
      },
      stage: editingOrder?.stage || "Received",
      status: editingOrder?.status || "Approved",
      jobworkRefs: editingOrder?.jobworkRefs || [],
    };

    try {
      if (editingOrder) {
        const editId = editingOrder._id || editingOrder.no;
        const updated = await updatePurchaseOrderApi(editId, voucherPayload);
        const finalEntry = updated || { ...editingOrder, ...voucherPayload };
        setOrders((prev) =>
          prev.map((o) => ((o._id || o.no) === editId ? finalEntry : o))
        );
        toast.success(`Purchase Voucher "${voucherNo}" updated & ledger settled!`);
      } else {
        const saved = await createPurchaseOrderApi(voucherPayload);
        const finalEntry = saved || voucherPayload;
        setOrders([finalEntry, ...orders]);
        toast.success(
          `Purchase Voucher "${voucherNo}" saved! Total: ${inr(billTotal)}, Paid: ${inr(resolvedPaid)}, Pending: ${inr(resolvedPending)}`
        );
      }

      await loadData();
      setIsVoucherModalOpen(false);
      setIsPaymentDockOpen(false);
      setEditingOrder(null);
    } catch (err) {
      toast.error(editingOrder ? "Failed to update purchase voucher" : "Failed to save purchase voucher");
    }
  };

  // Delete Voucher
  const handleDeleteVoucher = async (po: any) => {
    if (!confirm(`Are you sure you want to delete purchase voucher ${po.no}?`)) return;
    const id = po._id || po.no;
    await deletePurchaseOrderApi(id);
    setOrders((prev) => prev.filter((p) => (p._id || p.no) !== id));
    toast.success(`Purchase Voucher ${po.no} deleted and stock updated`);
    await loadData();
  };

  const handlePrintPurchaseVoucher = (po: any) => {
    const billAmt = Number(po.amount) || 0;
    const paidAmt = Number(po.paidAmount !== undefined ? po.paidAmount : (po.paymentDetails?.paidAmount ?? 0)) || 0;
    const pendingAmt = Number(po.pendingAmount !== undefined ? po.pendingAmount : Math.max(0, billAmt - paidAmt)) || 0;
    const isFullyPaid = paidAmt >= billAmt && billAmt > 0;
    const payMode = po.paymentMode || po.paymentDetails?.paymentMode || "CASH";

    const itemsArr = po.items && po.items.length > 0 ? po.items : [
      {
        itemName: po.itemName || "24K FINE GOLD BAR",
        stamp: po.purity || "24K",
        qty: po.pieces || 1,
        grossWeight: po.weight || 0,
        lessWeight: 0,
        netWeight: po.weight || 0,
        tunch: 100,
        goldFineWeight: po.fineGoldWeight || po.weight || 0,
        rate: po.rate || (po.weight > 0 ? Math.round(billAmt / po.weight) : 0),
        total: billAmt,
      },
    ];

    const totalNetWeight = itemsArr.reduce((s: number, i: any) => s + (Number(i.netWeight) || Number(i.grossWeight) || 0), 0);
    const totalFineGold = itemsArr.reduce((s: number, i: any) => s + (Number(i.goldFineWeight) || Number(i.fineGoldWeight) || 0), 0) || Number(po.fineGoldWeight || 0);

    const itemsHtml = itemsArr
      .map(
        (item: any, idx: number) => `
        <tr>
          <td style="padding: 7px 6px; border: 1px solid #cbd5e1; text-align: center;">${idx + 1}</td>
          <td style="padding: 7px 6px; border: 1px solid #cbd5e1; font-weight: 700;">
            ${item.itemName || "Inward Jewellery Item"}
            <span style="display: block; font-size: 10px; color: #b45309; font-weight: 600;">Stamp: ${item.stamp || "22K"}</span>
          </td>
          <td style="padding: 7px 6px; border: 1px solid #cbd5e1; text-align: center; font-weight: 600;">${item.qty || 1}</td>
          <td style="padding: 7px 6px; border: 1px solid #cbd5e1; text-align: right;">${Number(item.grossWeight || 0).toFixed(3)} g</td>
          <td style="padding: 7px 6px; border: 1px solid #cbd5e1; text-align: right; color: #64748b;">${Number(item.lessWeight || 0).toFixed(3)} g</td>
          <td style="padding: 7px 6px; border: 1px solid #cbd5e1; text-align: right; font-weight: 700;">${Number(item.netWeight || item.grossWeight || 0).toFixed(3)} g</td>
          <td style="padding: 7px 6px; border: 1px solid #cbd5e1; text-align: center; color: #b45309; font-weight: 700;">${item.tunch || 91.6}%</td>
          <td style="padding: 7px 6px; border: 1px solid #cbd5e1; text-align: right; font-weight: 800; color: #78350f;">${Number(item.goldFineWeight || item.goldFine || 0).toFixed(3)} g</td>
          <td style="padding: 7px 6px; border: 1px solid #cbd5e1; text-align: right;">₹${Number(item.rate || 0).toLocaleString("en-IN")}</td>
          <td style="padding: 7px 6px; border: 1px solid #cbd5e1; text-align: right; font-weight: 800;">₹${Number(item.total || 0).toLocaleString("en-IN")}</td>
        </tr>
      `
      )
      .join("");

    const htmlContent = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>Purchase Inward Bill #${po.no || "PO-001"}</title>
          <style>
            * { box-sizing: border-box; }
            body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; padding: 20px; color: #0f172a; max-width: 860px; margin: 0 auto; background: #ffffff; line-height: 1.4; }
            .header-bar { border-bottom: 2px solid #0f172a; padding-bottom: 12px; display: flex; justify-content: space-between; align-items: flex-start; }
            .brand-name { font-size: 24px; font-weight: 900; letter-spacing: 0.5px; color: #0f172a; text-transform: uppercase; }
            .brand-sub { font-size: 11px; font-weight: 700; color: #b45309; margin-top: 2px; }
            .brand-address { font-size: 11px; color: #64748b; margin-top: 3px; }
            .invoice-tag { background: #0f172a; color: #fbbf24; padding: 4px 14px; font-weight: 900; font-size: 12px; border-radius: 4px; display: inline-block; letter-spacing: 0.5px; }
            .meta-box { margin-top: 6px; font-size: 11.5px; text-align: right; }
            .meta-box span { font-weight: 700; color: #0f172a; }
            .party-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-top: 14px; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 8px; padding: 12px; }
            .party-col h4 { margin: 0 0 4px 0; font-size: 11px; text-transform: uppercase; color: #64748b; font-weight: 700; }
            .party-col p { margin: 2px 0; font-size: 12px; }
            .status-badge { display: inline-block; padding: 4px 10px; border-radius: 6px; font-weight: 800; font-size: 11px; margin-top: 4px; }
            .status-paid { background: #dcfce7; color: #166534; border: 1px solid #86efac; }
            .status-pending { background: #fee2e2; color: #991b1b; border: 1px solid #fca5a5; }
            table { width: 100%; border-collapse: collapse; margin-top: 16px; font-size: 11px; }
            th { background: #0f172a; color: #ffffff; padding: 8px 6px; font-weight: 700; text-transform: uppercase; font-size: 10.5px; border: 1px solid #0f172a; }
            .summary-container { margin-top: 16px; display: grid; grid-template-columns: 1.2fr 1fr; gap: 16px; }
            .settlement-card { background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 8px; padding: 12px; font-size: 11.5px; }
            .settlement-row { display: flex; justify-content: space-between; padding: 4px 0; border-bottom: 1px dashed #e2e8f0; }
            .settlement-row:last-child { border-bottom: none; }
            .settlement-total { font-size: 14px; font-weight: 900; color: #0f172a; border-top: 2px solid #0f172a; margin-top: 6px; padding-top: 6px; }
            .signatures-box { margin-top: 40px; display: flex; justify-content: space-between; align-items: flex-end; padding-top: 20px; }
            .sign-line { border-top: 1px solid #0f172a; width: 220px; text-align: center; font-size: 11px; font-weight: 700; padding-top: 6px; }
            @media print {
              body { padding: 0; }
              @page { margin: 12mm; }
            }
          </style>
        </head>
        <body>
          <div class="header-bar">
            <div>
              <div class="brand-name">ANKIT JEWELLERS</div>
              <div class="brand-sub">WHOLESALE & RETAIL BULLION DEALERS • 24K 999.9 GOLD SPECIFICATIONS</div>
              <div class="brand-address">Station Road, Sarafa Bazaar • Mob: +91 98290-12345 • GSTIN: 08AAACJ1234F1Z5</div>
            </div>
            <div>
              <div class="invoice-tag">TAX INVOICE / PURCHASE BILL</div>
              <div class="meta-box">
                <div>Voucher No: <span>${po.no}</span></div>
                <div>Vendor Bill No: <span>${po.billNo || "1"}</span></div>
                <div>Date: <span>${po.date}</span></div>
                <div>Series: <span>${po.series || "PURCHASE M"}</span></div>
              </div>
            </div>
          </div>

          <div class="party-grid">
            <div class="party-col">
              <h4>Supplier / Vendor Account Details:</h4>
              <p><strong>Name:</strong> ${po.supplier}</p>
              <p><strong>Contact:</strong> ${po.partyDetails?.phone || "N/A"}</p>
              <p><strong>Address:</strong> ${po.partyDetails?.address || "Registered Bullion Vendor"}</p>
              <p><strong>GSTIN:</strong> ${po.partyDetails?.gstin || "URD"}</p>
            </div>
            <div class="party-col" style="text-align: right;">
              <h4>Payment Settlement Status:</h4>
              <div>
                ${
                  isFullyPaid
                    ? `<span class="status-badge status-paid">✓ FULL PAYMENT SETTLED (${payMode})</span>`
                    : pendingAmt > 0 && paidAmt > 0
                    ? `<span class="status-badge status-pending">⚠️ PARTIAL PAYMENT (Pending: ₹${pendingAmt.toLocaleString("en-IN")})</span>`
                    : `<span class="status-badge status-pending">❌ UNPAID / PAYMENT PENDING: ₹${billAmt.toLocaleString("en-IN")}</span>`
                }
              </div>
              <p style="margin-top: 6px;"><strong>Payment Mode:</strong> ${payMode}</p>
              <p><strong>Payment Remarks:</strong> ${po.paymentDetails?.paymentRemarks || (isFullyPaid ? "Amount Settled in Full" : "Pending Settlement")}</p>
            </div>
          </div>

          <table>
            <thead>
              <tr>
                <th style="width: 35px;">S.No</th>
                <th>Item Specification</th>
                <th style="text-align: center; width: 45px;">Pcs</th>
                <th style="text-align: right;">Gross Wt</th>
                <th style="text-align: right;">Less Wt</th>
                <th style="text-align: right;">Net Wt</th>
                <th style="text-align: center; width: 60px;">Tunch</th>
                <th style="text-align: right;">Fine Gold</th>
                <th style="text-align: right;">Rate (₹/g)</th>
                <th style="text-align: right;">Total (₹)</th>
              </tr>
            </thead>
            <tbody>
              ${itemsHtml}
            </tbody>
            <tfoot>
              <tr style="background: #f1f5f9; font-weight: 800; border-top: 2px solid #0f172a;">
                <td colspan="3" style="padding: 7px; text-align: right;">TOTAL:</td>
                <td style="padding: 7px; text-align: right;">${totalNetWeight.toFixed(3)} g</td>
                <td style="padding: 7px; text-align: right; color: #64748b;">0.000 g</td>
                <td style="padding: 7px; text-align: right; font-weight: 900;">${totalNetWeight.toFixed(3)} g</td>
                <td style="padding: 7px; text-align: center;">—</td>
                <td style="padding: 7px; text-align: right; color: #78350f; font-weight: 900;">${totalFineGold.toFixed(3)} g</td>
                <td style="padding: 7px; text-align: right;">—</td>
                <td style="padding: 7px; text-align: right; font-size: 13px; font-weight: 900;">₹${billAmt.toLocaleString("en-IN")}</td>
              </tr>
            </tfoot>
          </table>

          <div class="summary-container">
            <div style="font-size: 11px; color: #475569; padding: 6px;">
              <p><strong>Remarks / Narration:</strong> ${po.narration || "Purchase Inward Voucher"}</p>
              <p><strong>Fine Gold Credit:</strong> ${totalFineGold.toFixed(3)} g credited to Supplier's Metal Ledger.</p>
              <p style="margin-top: 12px; font-size: 10px; color: #64748b;">
                * System generated purchase settlement receipt by Aurum ERP. Computerized record, does not require physical stamp if digitally signed.
              </p>
            </div>

            <div class="settlement-card">
              <div class="settlement-row">
                <span>Subtotal Value:</span>
                <strong>₹${billAmt.toLocaleString("en-IN")}</strong>
              </div>
              <div class="settlement-row">
                <span>Taxes & Sundry Charges:</span>
                <span>₹0.00</span>
              </div>
              <div class="settlement-row settlement-total">
                <span>BILL TOTAL AMOUNT (₹):</span>
                <span>₹${billAmt.toLocaleString("en-IN")}</span>
              </div>
              <div class="settlement-row" style="color: #166534; font-weight: 800; font-size: 12.5px; margin-top: 4px;">
                <span>AMOUNT PAID (भुगतान किया):</span>
                <span>₹${paidAmt.toLocaleString("en-IN")} (${payMode})</span>
              </div>
              <div class="settlement-row" style="font-weight: 900; font-size: 13px; ${pendingAmt > 0 ? "color: #b91c1c;" : "color: #15803d;"}">
                <span>BALANCE DUE (शेष बाकी):</span>
                <span>${pendingAmt === 0 ? "₹0.00 (NIL / SETTLED)" : `₹${pendingAmt.toLocaleString("en-IN")} (PENDING)`}</span>
              </div>
            </div>
          </div>

          <div class="signatures-box">
            <div class="sign-line">
              Supplier / Party Signature
            </div>
            <div class="sign-line">
              For ANKIT JEWELLERS<br />(Authorised Signatory)
            </div>
          </div>
        </body>
      </html>
    `;

    // Print voucher directly on the current page via invisible iframe without opening a new tab
    let iframe = document.getElementById("print-purchase-frame") as HTMLIFrameElement | null;
    if (!iframe) {
      iframe = document.createElement("iframe");
      iframe.id = "print-purchase-frame";
      iframe.style.position = "fixed";
      iframe.style.right = "0";
      iframe.style.bottom = "0";
      iframe.style.width = "0";
      iframe.style.height = "0";
      iframe.style.border = "none";
      iframe.style.visibility = "hidden";
      document.body.appendChild(iframe);
    }

    const doc = iframe.contentWindow?.document;
    if (doc && iframe.contentWindow) {
      doc.open();
      doc.write(htmlContent);
      doc.close();
      setTimeout(() => {
        try {
          iframe?.contentWindow?.focus();
          iframe?.contentWindow?.print();
        } catch (e) {
          console.error("Print error:", e);
        }
      }, 300);
    }
  };

  // Filter Purchase Orders
  const filteredOrders = orders.filter((o) => {
    if (activeTab === "rd" && o.series !== "RD PURCHASE") return false;
    if (activeTab === "urd" && o.series !== "URD PURCHASE") return false;
    if (activeTab === "bullion" && !o.metal?.toLowerCase().includes("gold") && !o.itemName?.toLowerCase().includes("gold")) return false;

    if (purchaseSearchQuery.trim()) {
      const q = purchaseSearchQuery.toLowerCase();
      const matchesSearch =
        (o.no && o.no.toLowerCase().includes(q)) ||
        (o.billNo && o.billNo.toLowerCase().includes(q)) ||
        (o.supplier && o.supplier.toLowerCase().includes(q)) ||
        (o.series && o.series.toLowerCase().includes(q)) ||
        (o.itemName && o.itemName.toLowerCase().includes(q));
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

  // Sort newest orders on top
  const sortedOrders = [...filteredOrders].sort((a, b) => {
    const dateComp = (b.date || "").localeCompare(a.date || "");
    if (dateComp !== 0) return dateComp;
    return (b.no || "").localeCompare(a.no || "");
  });

  const totalPurchasePages = Math.ceil(sortedOrders.length / PAGE_SIZE) || 1;
  const safePurchasePage = Math.min(Math.max(1, purchasePage), totalPurchasePages);
  const pagedOrders = sortedOrders.slice((safePurchasePage - 1) * PAGE_SIZE, safePurchasePage * PAGE_SIZE);

  const totalProcurementVal = orders.reduce((s, o) => s + (o.amount || 0), 0);
  const totalRdCount = orders.filter((o) => o.series === "RD PURCHASE" || !o.series).length;
  const totalUrdCount = orders.filter((o) => o.series === "URD PURCHASE").length;
  const totalFineGoldWt = orders.reduce((s, o) => s + (o.fineGoldWeight || 0), 0);

  return (
    <div className="mx-auto max-w-[1600px] space-y-6">
      {/* Top Header */}
      <PageHeader
        title="Purchase Inward Management"
        description="Inward purchase vouchers and bullion procurement."
        actions={
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              onClick={() => {
                setInwardEntryMode("FINE_GOLD");
                handleOpenNewVoucher();
              }}
              variant="outline"
              className="gap-1.5 shadow-xs font-bold border-amber-500 text-amber-950 bg-amber-50 hover:bg-amber-100 dark:bg-amber-950 dark:text-amber-100 dark:border-amber-700"
            >
              <Sparkles className="size-4 text-amber-600" />
              + Fine Gold Purchase (Amount ➔ Fine)
            </Button>
            <Button
              size="sm"
              onClick={() => {
                setInwardEntryMode("STANDARD");
                handleOpenNewVoucher();
              }}
              className="gap-2 shadow-xs font-bold bg-amber-600 hover:bg-amber-700 text-white"
            >
              <Plus className="size-4" />
              + New Purchase Voucher
            </Button>
          </div>
        }
      />

      {/* KPI Stats Cards */}
      <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Procurement Value"
          value={inr(totalProcurementVal)}
          sub="across all purchase vouchers"
          tone="gold"
          icon={ShoppingCart}
        />
        <StatCard
          label="Total Purchases Count"
          value={String(orders.length)}
          sub="inward purchase vouchers"
          tone="gold"
          icon={ShieldCheck}
        />
        <StatCard
          label="Active Suppliers"
          value={String(new Set(orders.map((o: any) => (o.supplier || "").trim().toLowerCase()).filter(Boolean)).size)}
          sub="registered vendor accounts"
          tone="silver"
          icon={FileText}
        />
        <StatCard
          label="Pure Fine Gold Procured"
          value={grams(totalFineGoldWt)}
          sub="24K 999.9 fine gold"
          tone="gold"
          icon={Scale}
        />
      </div>

      {/* Purchase Vouchers List Table Panel */}
      <Tabs defaultValue="all" value={activeTab} onValueChange={setActiveTab} className="w-full">
        <div className="flex flex-wrap items-center justify-between gap-3 bg-card border border-border/70 p-2.5 rounded-xl">
          <TabsList className="bg-muted/60 p-1 border border-border/60">
            <TabsTrigger value="all" className="text-xs font-semibold">
              All Vouchers ({orders.length})
            </TabsTrigger>
            <TabsTrigger value="purchase-ledger" className="text-xs font-semibold">
              Universal Purchase Ledger
            </TabsTrigger>
            <TabsTrigger value="bullion" className="text-xs font-semibold">
              Bullion & Gold POs
            </TabsTrigger>
          </TabsList>

          <Button
            size="sm"
            onClick={handleOpenNewVoucher}
            className="gap-1.5 font-bold bg-amber-600 hover:bg-amber-700 text-white text-xs"
          >
            <Plus className="size-3.5" /> Quick Voucher Entry
          </Button>
        </div>

        <TabsContent value="purchase-ledger" className="mt-3">
          <UniversalLedger module="PURCHASE" title="Universal Purchase Live Ledger" subtitle="Complete Inward Purchase History derived directly from actual database transactions." />
        </TabsContent>

        <TabsContent value={activeTab} className="mt-3">
          <Panel
            title="Purchase Vouchers Directory"
            subtitle="View, print, and audit all inward purchase vouchers and supplier bills."
          >
            {/* Search and Filters */}
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div className="flex flex-wrap items-center gap-3">
                <div className="relative w-full sm:w-80">
                  <Search className="size-4 absolute left-3 top-2.5 text-muted-foreground" />
                  <Input
                    placeholder="Search by Voucher No, Bill No, Supplier, Item..."
                    value={purchaseSearchQuery}
                    onChange={(e) => setPurchaseSearchQuery(e.target.value)}
                    className="pl-9 h-9 text-xs bg-background border-border/80 focus-visible:ring-amber-500"
                  />
                </div>
                <div className="flex items-center gap-1.5 bg-background border border-border/80 rounded-lg px-2.5 py-1.5 shadow-2xs">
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
                Showing <strong className="text-foreground">{sortedOrders.length > 0 ? (safePurchasePage - 1) * PAGE_SIZE + 1 : 0}</strong> to <strong className="text-foreground">{Math.min(safePurchasePage * PAGE_SIZE, sortedOrders.length)}</strong> of <strong className="text-foreground">{sortedOrders.length}</strong> vouchers
              </div>
            </div>

            <div className="rounded-xl border border-border/80 shadow-2xs">
              <Table className="w-full text-xs">
                <TableHeader className="bg-amber-500/10 dark:bg-amber-950/30">
                  <TableRow className="border-b border-border/80">
                    <TableHead className="w-12 text-center font-bold">S.No</TableHead>
                    <TableHead className="font-bold">Voucher No & Series</TableHead>
                    <TableHead className="font-bold">Date & Bill No</TableHead>
                    <TableHead className="font-bold">Supplier / A/C Name</TableHead>
                    <TableHead className="font-bold">Items & Stamp Details</TableHead>
                    <TableHead className="text-right font-bold">Total Pc</TableHead>
                    <TableHead className="text-right font-bold">Gross Wt (g)</TableHead>
                    <TableHead className="text-right font-bold">Less Wt (g)</TableHead>
                    <TableHead className="text-right font-bold">Net Wt (g)</TableHead>
                    <TableHead className="text-right font-extrabold text-amber-800 dark:text-amber-300">Gold Fine (g)</TableHead>
                    <TableHead className="text-right font-extrabold">Total Amount (₹)</TableHead>
                    <TableHead className="font-bold">Status</TableHead>
                    <TableHead className="text-right font-bold">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pagedOrders.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={13} className="text-center py-10 text-muted-foreground">
                        No purchase vouchers found. Click <strong>"+ New Purchase Voucher"</strong> to add one.
                      </TableCell>
                    </TableRow>
                  ) : (
                    pagedOrders.map((po, idx) => {
                      const sNo = (safePurchasePage - 1) * PAGE_SIZE + idx + 1;
                      const series = po.series || "RD PURCHASE";
                      const isUrd = series === "URD PURCHASE";

                      const itemsArr = po.items && po.items.length ? po.items : [];
                      const totalPcs = itemsArr.reduce((s: number, i: any) => s + (Number(i.qty) || Number(i.pc) || 1), 0) || (po.quantity || 1);
                      const totalGross = itemsArr.reduce((s: number, i: any) => s + (Number(i.grossWeight) || 0), 0) || (po.grossWeight || 0);
                      const totalLess = itemsArr.reduce((s: number, i: any) => s + (Number(i.lessWeight) || 0), 0) || (po.lessWeight || 0);
                      const totalNet = itemsArr.reduce((s: number, i: any) => s + (Number(i.netWeight || (Number(i.grossWeight || 0) - Number(i.lessWeight || 0))) || 0), 0) || (po.netWeight || Math.max(0, totalGross - totalLess));

                      const calculatedFineGold = itemsArr.reduce((s: number, i: any) => {
                        const lineNet = Number(i.netWeight || (Number(i.grossWeight || 0) - Number(i.lessWeight || 0))) || 0;
                        const lineTunch = Number(i.tunch) || 91.6;
                        const lineWstg = Number(i.wstg) || 0;
                        return s + (i.goldFineWeight || (lineNet * (lineTunch + lineWstg)) / 100);
                      }, 0);

                      const fineGold = po.fineGoldWeight || calculatedFineGold || (totalNet * 0.916);

                      const stampsList = Array.from(new Set(itemsArr.map((i: any) => i.stamp || i.purity || "22K").filter(Boolean)));
                      const itemNamesList = itemsArr.length
                        ? itemsArr.map((i: any) => i.itemName).join(", ")
                        : po.itemName || "General Goods";

                      return (
                        <TableRow key={po._id || po.no} className="hover:bg-muted/40 transition-colors border-b border-border/40">
                          <TableCell className="num font-bold text-center text-xs text-muted-foreground">{sNo}</TableCell>
                          <TableCell>
                            <div className="flex flex-col">
                              <span className="font-extrabold text-foreground text-xs">{po.no}</span>
                              <Badge
                                variant="outline"
                                className={`w-fit text-[10px] font-bold mt-0.5 ${isUrd
                                    ? "bg-purple-50 text-purple-700 border-purple-300 dark:bg-purple-950 dark:text-purple-300"
                                    : "bg-blue-50 text-blue-700 border-blue-300 dark:bg-blue-950 dark:text-blue-300"
                                  }`}
                              >
                                {series}
                              </Badge>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-col text-xs">
                              <span className="font-semibold text-foreground">{po.date}</span>
                              <span className="text-muted-foreground text-[11px]">Bill No: {po.billNo || "N/A"}</span>
                            </div>
                          </TableCell>
                          <TableCell className="font-bold text-foreground text-xs">{po.supplier}</TableCell>
                          <TableCell>
                            <div className="flex flex-col gap-0.5 max-w-xs">
                              <span className="text-xs font-semibold text-foreground truncate" title={itemNamesList}>
                                {itemNamesList}
                              </span>
                              {stampsList.length > 0 && (
                                <div className="flex flex-wrap gap-1 mt-0.5">
                                  {stampsList.map((st: any, sIdx: number) => (
                                    <Badge key={sIdx} variant="outline" className="text-[9px] px-1 py-0 bg-amber-50 text-amber-900 border-amber-300 font-bold">
                                      {st}
                                    </Badge>
                                  ))}
                                </div>
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="num text-right font-bold text-xs">{totalPcs}</TableCell>
                          <TableCell className="num text-right font-semibold text-xs">{grams(totalGross)}</TableCell>
                          <TableCell className="num text-right font-semibold text-xs text-slate-700 dark:text-slate-300">{grams(totalLess)}</TableCell>
                          <TableCell className="num text-right font-bold text-xs text-amber-950 dark:text-amber-100">{grams(totalNet)}</TableCell>
                          <TableCell className="num text-right font-extrabold text-amber-800 dark:text-amber-300 text-xs">
                            {grams(fineGold)}
                          </TableCell>
                          <TableCell className="num text-right">
                            <span className="font-extrabold text-foreground text-sm block">{inr(po.amount)}</span>
                            {(() => {
                              const billAmt = Number(po.amount) || 0;
                              const paidAmt = Number(po.paidAmount !== undefined ? po.paidAmount : (po.paymentDetails?.paidAmount ?? 0)) || 0;
                              const pendingAmt = Number(po.pendingAmount !== undefined ? po.pendingAmount : Math.max(0, billAmt - paidAmt)) || 0;
                              if (paidAmt >= billAmt && billAmt > 0) {
                                return (
                                  <span className="inline-flex items-center gap-1 text-[10px] font-black text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 px-1.5 py-0.5 rounded border border-emerald-300 mt-0.5">
                                    ✓ Full Paid
                                  </span>
                                );
                              } else if (paidAmt > 0) {
                                return (
                                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 px-1.5 py-0.5 rounded border border-amber-300 mt-0.5">
                                    Paid: {inr(paidAmt)} | Due: {inr(pendingAmt)}
                                  </span>
                                );
                              } else {
                                return (
                                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60 px-1.5 py-0.5 rounded border border-rose-300 mt-0.5">
                                    ⚠️ Due: {inr(billAmt)}
                                  </span>
                                );
                              }
                            })()}
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-col gap-1 items-start">
                              <StatusPill status={po.status || "Approved"} />
                              {(() => {
                                const billAmt = Number(po.amount) || 0;
                                const paidAmt = Number(po.paidAmount !== undefined ? po.paidAmount : (po.paymentDetails?.paidAmount ?? 0)) || 0;
                                return paidAmt >= billAmt && billAmt > 0 ? (
                                  <Badge variant="outline" className="text-[9px] font-extrabold bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 border-emerald-300">
                                    Settled
                                  </Badge>
                                ) : (
                                  <Badge variant="outline" className="text-[9px] font-extrabold bg-rose-50 text-rose-700 dark:bg-rose-950 dark:text-rose-300 border-rose-300">
                                    Pending
                                  </Badge>
                                );
                              })()}
                            </div>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-1">
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-7 text-xs font-semibold gap-1 text-amber-700 dark:text-amber-300 hover:bg-amber-50"
                                onClick={() => setSelectedPO(po)}
                              >
                                <Eye className="size-3.5" /> View
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-7 text-xs font-semibold gap-1 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50"
                                onClick={() => handleOpenEditVoucher(po)}
                              >
                                <Edit3 className="size-3.5" /> Edit
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-7 text-xs font-semibold gap-1 text-blue-700 dark:text-blue-300 hover:bg-blue-50"
                                onClick={() => setSelectedPoForPrint(po)}
                              >
                                <Printer className="size-3.5" /> Print
                              </Button>
                              <Button
                                size="icon"
                                variant="ghost"
                                className="size-7 text-muted-foreground hover:text-destructive"
                                onClick={() => handleDeleteVoucher(po)}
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

              {/* Purchase Orders 15-Item Pagination Controls */}
              <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t border-border bg-muted/20">
                <div className="text-xs text-muted-foreground font-semibold">
                  Showing <span className="font-bold text-foreground">{sortedOrders.length > 0 ? (safePurchasePage - 1) * PAGE_SIZE + 1 : 0}</span> to{" "}
                  <span className="font-bold text-foreground">{Math.min(safePurchasePage * PAGE_SIZE, sortedOrders.length)}</span> of{" "}
                  <span className="font-bold text-foreground">{sortedOrders.length}</span> vouchers (15 per page)
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-8 px-3 text-xs font-bold gap-1"
                    onClick={() => setPurchasePage((p) => Math.max(1, p - 1))}
                    disabled={safePurchasePage <= 1}
                  >
                    <ChevronLeft className="size-4" /> Previous
                  </Button>
                  <div className="text-xs font-bold px-2.5 py-1 rounded bg-muted text-foreground border border-border">
                    Page {safePurchasePage} of {totalPurchasePages}
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-8 px-3 text-xs font-bold gap-1"
                    onClick={() => setPurchasePage((p) => Math.min(totalPurchasePages, p + 1))}
                    disabled={safePurchasePage >= totalPurchasePages}
                  >
                    Next <ChevronRight className="size-4" />
                  </Button>
                </div>
              </div>
            </div>
          </Panel>
        </TabsContent>
      </Tabs>

      {/* MODAL 1: MMI SERIES SELECTION POPUP (Screenshot 1)                          */}
      {/* ========================================================================= */}
      <Dialog open={isSeriesModalOpen} onOpenChange={setIsSeriesModalOpen}>
        <DialogContent className="sm:max-w-md border-amber-400 shadow-2xl rounded-2xl">
          <DialogHeader className="border-b border-border pb-3">
            <DialogTitle className="flex items-center gap-2 text-base font-bold text-amber-900 dark:text-amber-200">
              <div className="flex size-7 items-center justify-center rounded-md bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300">
                <Layers className="size-4" />
              </div>
              Select Purchase Voucher Series
            </DialogTitle>
            <DialogDescription className="text-xs">
              Choose the purchase voucher category matching your supplier invoice type.
            </DialogDescription>
          </DialogHeader>

          <div className="py-4 space-y-3">
            <div
              onClick={() => setSelectedSeries("RD PURCHASE")}
              className={`p-4 rounded-xl border-2 cursor-pointer transition-all flex items-center justify-between ${selectedSeries === "RD PURCHASE"
                  ? "border-amber-500 bg-amber-50/80 dark:bg-amber-950/60 shadow-md"
                  : "border-border hover:border-amber-300 bg-background"
                }`}
            >
              <div className="flex items-center gap-3">
                <div className="flex size-10 items-center justify-center rounded-full bg-blue-100 text-blue-700 font-bold">
                  RD
                </div>
                <div>
                  <h4 className="font-bold text-foreground text-sm">RD PURCHASE</h4>
                  <p className="text-xs text-muted-foreground">
                    Registered Supplier Purchase (Standard inward voucher & metal settlement)
                  </p>
                </div>
              </div>
              {selectedSeries === "RD PURCHASE" && <CheckCircle2 className="size-5 text-amber-600 shrink-0" />}
            </div>

            <div
              onClick={() => setSelectedSeries("URD PURCHASE")}
              className={`p-4 rounded-xl border-2 cursor-pointer transition-all flex items-center justify-between ${selectedSeries === "URD PURCHASE"
                  ? "border-amber-500 bg-amber-50/80 dark:bg-amber-950/60 shadow-md"
                  : "border-border hover:border-amber-300 bg-background"
                }`}
            >
              <div className="flex items-center gap-3">
                <div className="flex size-10 items-center justify-center rounded-full bg-purple-100 text-purple-700 font-bold">
                  URD
                </div>
                <div>
                  <h4 className="font-bold text-foreground text-sm">URD PURCHASE</h4>
                  <p className="text-xs text-muted-foreground">
                    Direct Purchase (Direct inward from vendors)
                  </p>
                </div>
              </div>
              {selectedSeries === "URD PURCHASE" && <CheckCircle2 className="size-5 text-amber-600 shrink-0" />}
            </div>
          </div>

          <DialogFooter className="border-t border-border pt-3 flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setIsSeriesModalOpen(false)}>
              Cancel
            </Button>
            <Button
              type="button"
              onClick={() => {
                setSeriesType(selectedSeries);
                setIsSeriesModalOpen(false);
                setIsVoucherModalOpen(true);
              }}
              className="font-bold bg-amber-600 hover:bg-amber-700 text-white gap-1.5"
            >
              Continue to Voucher Entry <ArrowRight className="size-4" />
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ========================================================================= */}
      {/* MODAL 2: FULL MMI PURCHASE VOUCHER FORM (Screenshots 2, 3, 4)               */}
      {/* ========================================================================= */}
      {/* ========================================================================= */}
      {/* MODAL 2: FULL MMI PURCHASE VOUCHER FORM (Screenshots 2, 3, 4)               */}
      {/* ========================================================================= */}
      <Dialog open={isVoucherModalOpen} onOpenChange={(open) => { setIsVoucherModalOpen(open); if (!open) setEditingOrder(null); }}>
        <DialogContent className="max-w-[98vw] xl:max-w-[1580px] w-full border-amber-400 shadow-2xl max-h-[92vh] overflow-y-auto p-3.5 sm:p-4 rounded-2xl bg-background scrollbar-thin">
          <form onSubmit={handleSaveVoucher} className="space-y-3">
            {/* Window Header */}
            <div className="flex items-center justify-between border-b border-amber-200 dark:border-slate-800 pb-1.5 shrink-0 pr-8">
              <div className="flex items-center gap-2">
                <div className="flex size-7 items-center justify-center rounded-lg bg-amber-600 text-white font-bold">
                  <ShoppingCart className="size-3.5" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-foreground flex items-center gap-2">
                    {editingOrder ? `Edit Purchase Voucher (#${editingOrder.no})` : "Purchase Voucher"}
                    <Badge
                      className={`${seriesType === "URD PURCHASE"
                          ? "bg-purple-100 text-purple-800 border-purple-300 py-0 text-[10px]"
                          : "bg-blue-100 text-blue-800 border-blue-300 py-0 text-[10px]"
                        }`}
                    >
                      {seriesType}
                    </Badge>
                  </h3>
                  <p className="text-[11px] text-muted-foreground">Inward Voucher & Ledger Settlement</p>
                </div>
              </div>
            </div>

            {/* Voucher Header Bar (Date, Series, Bill No, Supplier, Narration) */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 bg-amber-50/70 dark:bg-slate-900 p-2 rounded-xl border border-amber-200 dark:border-slate-800 text-xs shrink-0">
              {/* Date */}
              <div className="grid gap-0.5 sm:col-span-2">
                <Label className="font-bold text-amber-950 dark:text-amber-100 text-[11px]">Date</Label>
                <Input
                  type="date"
                  value={voucherDate}
                  onChange={(e) => setVoucherDate(e.target.value)}
                  className="bg-white dark:bg-slate-950 font-semibold h-7 text-xs cursor-pointer border-amber-300"
                />
              </div>

              {/* Series Selector */}
              <div className="grid gap-0.5 sm:col-span-2">
                <Label className="font-bold text-amber-950 dark:text-amber-100 text-[11px]">Series</Label>
                <Select
                  value={seriesType}
                  onValueChange={(val: any) => setSeriesType(val)}
                >
                  <SelectTrigger className="bg-white dark:bg-slate-950 h-7 text-xs font-bold border-amber-300">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="PURCHASE M">PURCHASE M</SelectItem>
                    <SelectItem value="PURCHASE">PURCHASE</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Bill No */}
              <div className="grid gap-0.5 sm:col-span-2">
                <Label className="font-bold text-amber-950 dark:text-amber-100 text-[11px]">Bill No.</Label>
                <Input
                  value={billNo}
                  onChange={(e) => setBillNo(e.target.value)}
                  className="bg-white dark:bg-slate-950 font-extrabold h-7 text-xs border-amber-300 text-center"
                  placeholder="1"
                />
              </div>

              {/* A/C Name (Supplier) */}
              <div className="grid gap-0.5 sm:col-span-6">
                <Label className="font-bold text-amber-950 dark:text-amber-100 text-[11px]">
                  A/C Name (Supplier / Party) <span className="text-amber-500 font-bold">*</span>
                </Label>
                <Select value={supplierName} onValueChange={setSupplierName}>
                  <SelectTrigger className="bg-white dark:bg-slate-950 h-7 text-xs font-bold border-amber-300">
                    <SelectValue placeholder="Select Supplier..." />
                  </SelectTrigger>
                  <SelectContent>
                    {supplierOptions.length === 0 ? (
                      <div className="p-3 text-center text-xs text-muted-foreground font-semibold">
                        No registered suppliers found. Please add a supplier in Supplier Masters first.
                      </div>
                    ) : (
                      supplierOptions.map((sup: any) => (
                        <SelectItem key={sup.id} value={sup.name}>
                          <div className="flex items-center justify-between w-full gap-2">
                            <span>{sup.name} {sup.firmName ? `(${sup.firmName})` : ""}</span>
                            {sup.city && (
                              <span className="text-[10px] text-muted-foreground font-normal">
                                ({sup.city})
                              </span>
                            )}
                          </div>
                        </SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
              </div>

              {/* Party Details Card Box */}
              {(selectedPartyInfo.address || selectedPartyInfo.phone) && (
                <div className="sm:col-span-8 bg-white dark:bg-slate-950 border border-amber-300/80 p-1.5 rounded-lg text-[11px] space-y-0.5 text-muted-foreground">
                  <p className="font-bold text-amber-950 dark:text-amber-100">{selectedPartyInfo.address}</p>
                  {selectedPartyInfo.phone && (
                    <p>
                      Ph #: <strong>{selectedPartyInfo.phone}</strong>
                    </p>
                  )}
                </div>
              )}


            </div>

            {/* Purchase Entry Mode Toggle Tabs */}
            <div className="flex items-center justify-between bg-amber-500/10 p-1.5 border border-amber-300 rounded-xl gap-2">
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  variant={inwardEntryMode === "STANDARD" ? "default" : "outline"}
                  onClick={() => setInwardEntryMode("STANDARD")}
                  className={`h-7 text-xs font-bold gap-1.5 ${
                    inwardEntryMode === "STANDARD"
                      ? "bg-amber-600 text-white hover:bg-amber-700"
                      : "border-amber-300 text-amber-950 dark:text-amber-100 hover:bg-amber-100 dark:hover:bg-slate-800"
                  }`}
                >
                  <Package className="size-3.5" /> Standard Items (Weight & Tunch)
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={inwardEntryMode === "FINE_GOLD" ? "default" : "outline"}
                  onClick={() => setInwardEntryMode("FINE_GOLD")}
                  className={`h-7 text-xs font-bold gap-1.5 ${
                    inwardEntryMode === "FINE_GOLD"
                      ? "bg-amber-600 text-white hover:bg-amber-700"
                      : "border-amber-400 text-amber-950 dark:text-amber-100 bg-amber-100/50 hover:bg-amber-200 dark:hover:bg-slate-800"
                  }`}
                >
                  <Sparkles className="size-3.5 text-amber-600" /> Fine Gold Purchase (Amount ➔ Fine Wt)
                </Button>
              </div>
              <span className="text-[11px] font-bold text-amber-900 dark:text-amber-200 hidden sm:inline">
                {inwardEntryMode === "FINE_GOLD"
                  ? "Enter Amount (₹) + Rate (₹/g) to calculate Fine Gold (g)"
                  : "Enter Weight & Tunch % to calculate Fine Gold (g)"}
              </span>
            </div>

            {/* Purchase Item Entry Area: Renders ONLY ONE Form based on selected mode */}
            <div className="border border-amber-300 dark:border-slate-800 rounded-xl overflow-hidden bg-white dark:bg-slate-950 flex flex-col shrink-0 shadow-xs">
              {inwardEntryMode === "FINE_GOLD" ? (
                /* ONLY FINE GOLD FORM (Single Form) */
                <div className="bg-gradient-to-r from-amber-50 via-amber-100/70 to-amber-50 dark:from-slate-900 dark:via-amber-950/40 dark:to-slate-900 p-4 space-y-3">
                  <div className="flex items-center justify-between border-b border-amber-300/80 pb-2">
                    <div className="flex items-center gap-2">
                      <Sparkles className="size-4 text-amber-600 animate-pulse" />
                      <h4 className="text-xs font-black text-amber-950 dark:text-amber-100 uppercase tracking-wide">
                        Fine Gold Purchase Form (Amount ₹ ➔ Fine Wt g)
                      </h4>
                    </div>
                    <Badge className="bg-amber-600 text-white font-extrabold text-[10px]">Auto Fine Wt Calculator</Badge>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                    {/* Item Name */}
                    <div className="sm:col-span-3 grid gap-1">
                      <Label className="text-[11px] font-bold text-amber-950 dark:text-amber-100">Item Name</Label>
                      <Input
                        list="fine-gold-item-presets"
                        value={fgItemName}
                        onChange={(e) => setFgItemName(e.target.value)}
                        placeholder="24K FINE GOLD BAR"
                        className="h-8 text-xs font-extrabold bg-white dark:bg-slate-950 border-amber-300"
                      />
                      <datalist id="fine-gold-item-presets">
                        <option value="24K FINE GOLD BAR" />
                        <option value="99.50 FINE GOLD LAGG" />
                        <option value="99.99 PURE GOLD BAR" />
                        <option value="OLD GOLD FINE" />
                        <option value="22K FINE GOLD" />
                      </datalist>
                    </div>

                    {/* Stamp */}
                    <div className="sm:col-span-2 grid gap-1">
                      <Label className="text-[11px] font-bold text-amber-950 dark:text-amber-100">Stamp / Purity</Label>
                      <select
                        value={fgStamp}
                        onChange={(e) => setFgStamp(e.target.value)}
                        className="h-8 text-xs font-bold bg-white dark:bg-slate-950 border border-amber-300 rounded-md px-2 text-amber-950 dark:text-amber-100"
                      >
                        <option value="18K">18K (75.0%)</option>
                        <option value="20K">20K (83.5%)</option>
                        <option value="22K">22K (91.6%)</option>
                        <option value="24K">24K (99.9%)</option>
                        <option value="995">24K (99.5%)</option>
                      </select>
                    </div>

                    {/* Total Amount ₹ */}
                    <div className="sm:col-span-2 grid gap-1">
                      <Label className="text-[11px] font-bold text-amber-950 dark:text-amber-100">Total Amount (₹) *</Label>
                      <Input
                        type="number"
                        value={fgAmount}
                        onChange={(e) => setFgAmount(e.target.value === "" ? "" : Number(e.target.value))}
                        placeholder="e.g. 500000"
                        className="h-8 text-xs font-black bg-white dark:bg-slate-950 border-amber-400 text-amber-950 dark:text-amber-100"
                      />
                    </div>

                    {/* Metal Rate ₹/g */}
                    <div className="sm:col-span-2 grid gap-1">
                      <Label className="text-[11px] font-bold text-amber-950 dark:text-amber-100">Day's Metal Rate (₹/g) *</Label>
                      <Input
                        type="number"
                        value={fgRate}
                        onChange={(e) => setFgRate(e.target.value === "" ? "" : Number(e.target.value))}
                        placeholder="e.g. 7500"
                        className="h-8 text-xs font-black bg-white dark:bg-slate-950 border-amber-400 text-amber-950 dark:text-amber-100"
                      />
                    </div>

                    {/* Calculated Fine Gold Output Badge */}
                    <div className="sm:col-span-3 bg-amber-500/20 border-2 border-amber-400 p-1.5 rounded-lg flex flex-col justify-center items-center h-8">
                      <span className="text-[9px] font-extrabold uppercase text-amber-900 dark:text-amber-300">CALCULATED FINE GOLD</span>
                      <span className="text-xs font-black text-amber-950 dark:text-amber-100">
                        {Number(fgAmount) > 0 && Number(fgRate) > 0
                          ? `${(Number(fgAmount) / Number(fgRate)).toFixed(3)} g`
                          : "0.000 g"}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center pt-1">
                    <div className="sm:col-span-8 grid gap-1">
                      <Label className="text-[11px] font-bold text-amber-950 dark:text-amber-100">Item Remarks / Details</Label>
                      <Input
                        value={fgRemarks}
                        onChange={(e) => setFgRemarks(e.target.value)}
                        placeholder="e.g. Fine gold bar purchase from supplier"
                        className="h-7 text-xs bg-white dark:bg-slate-950 border-amber-300"
                      />
                    </div>
                    <div className="sm:col-span-4 flex items-center justify-end">
                      <span className="text-[11px] text-amber-900 dark:text-amber-300 font-semibold bg-amber-200/50 px-2 py-1 rounded">
                        Formula: <strong className="font-extrabold text-amber-950 dark:text-amber-100">Fine Wt = Amount ÷ Rate</strong>
                      </span>
                    </div>
                  </div>
                </div>
              ) : (
                /* ONLY STANDARD ITEMS GRID */
              <div className="border border-amber-300 dark:border-slate-800 rounded-xl overflow-hidden bg-white dark:bg-slate-950 flex flex-col max-h-[220px] shrink-0 shadow-xs">
                <div className="bg-amber-100/90 dark:bg-slate-900 px-3 py-1 border-b border-amber-300 dark:border-slate-800 flex justify-between items-center shrink-0">
                  <span className="text-[11px] font-black text-amber-950 dark:text-amber-100 uppercase tracking-wider">
                    Inward Items Grid (Standard Mode)
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleAddItemRow}
                    className="h-6 text-[11px] font-bold gap-1 border-amber-300 text-amber-950 dark:text-amber-100 bg-amber-50 hover:bg-amber-100 shadow-2xs"
                  >
                    <Plus className="size-3" /> Add Row
                  </Button>
                </div>

                <div className="overflow-x-auto overflow-y-auto max-h-[175px] flex-1">
                  <Table className="w-full text-xs border-collapse">
                    <TableHeader className="bg-amber-100/90 dark:bg-slate-900 sticky top-0 text-[11px] font-black z-10">
                      <TableRow className="border-b border-amber-300 dark:border-slate-800">
                        <TableHead className="w-[50px] min-w-[50px] text-center font-black p-1 border-r border-amber-300 dark:border-slate-800 text-amber-950 dark:text-amber-100">Type</TableHead>
                        <TableHead className="w-[150px] min-w-[140px] font-black p-1 border-r border-amber-300 dark:border-slate-800 text-amber-950 dark:text-amber-100">Item Name</TableHead>
                        <TableHead className="w-[65px] min-w-[60px] font-black p-1 border-r border-amber-300 dark:border-slate-800 text-amber-950 dark:text-amber-100">Stamp</TableHead>
                        <TableHead className="w-[90px] min-w-[85px] font-black p-1 border-r border-amber-300 dark:border-slate-800 text-amber-950 dark:text-amber-100">Remarks</TableHead>
                        <TableHead className="w-[45px] min-w-[40px] text-center font-black p-1 border-r border-amber-300 dark:border-slate-800 text-amber-950 dark:text-amber-100">Pc</TableHead>
                        <TableHead className="w-[85px] min-w-[80px] text-right font-black p-1 border-r border-amber-300 dark:border-slate-800 text-amber-950 dark:text-amber-100">Gr.Wt.</TableHead>
                        <TableHead className="w-[75px] min-w-[70px] text-right font-black p-1 border-r border-amber-300 dark:border-slate-800 text-amber-950 dark:text-amber-100">Less</TableHead>
                        <TableHead className="w-[85px] min-w-[80px] text-right font-black text-amber-950 bg-amber-200/80 dark:bg-amber-950/80 p-1 border-r border-amber-300 dark:border-slate-800">Net.Wt.</TableHead>
                        <TableHead className="w-[60px] min-w-[55px] font-black p-1 border-r border-amber-300 dark:border-slate-800 text-amber-950 dark:text-amber-100">Unit</TableHead>
                        <TableHead className="w-[65px] min-w-[60px] text-right font-black p-1 border-r border-amber-300 dark:border-slate-800 text-amber-950 dark:text-amber-100">Tunch</TableHead>
                        <TableHead className="w-[65px] min-w-[60px] text-right font-black p-1 border-r border-amber-300 dark:border-slate-800 text-amber-950 dark:text-amber-100">Wstg</TableHead>
                        <TableHead className="w-[95px] min-w-[90px] text-right font-black p-1 border-r border-amber-300 dark:border-slate-800 text-amber-950 dark:text-amber-100">Rate (₹)</TableHead>
                        <TableHead className="w-[75px] min-w-[70px] text-right font-black p-1 border-r border-amber-300 dark:border-slate-800 text-amber-950 dark:text-amber-100">Lbr.</TableHead>
                        <TableHead className="w-[55px] min-w-[50px] text-center font-black p-1 border-r border-amber-300 dark:border-slate-800 text-amber-950 dark:text-amber-100">On</TableHead>
                        <TableHead className="w-[70px] min-w-[65px] text-right font-black p-1 border-r border-amber-300 dark:border-slate-800 text-amber-950 dark:text-amber-100">Other</TableHead>
                        <TableHead className="w-[95px] min-w-[90px] text-right font-black text-amber-950 bg-amber-200/90 dark:bg-amber-950/80 p-1 border-r border-amber-300 dark:border-slate-800">
                          Fine (g)
                        </TableHead>
                        <TableHead className="w-[105px] min-w-[100px] text-right font-black text-amber-950 bg-amber-300/80 dark:bg-amber-900/80 p-1 border-r border-amber-300 dark:border-slate-800">Total (₹)</TableHead>
                        <TableHead className="w-[35px] min-w-[35px] text-center font-black p-1">Act</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody className="text-xs">
                      {items.map((row, idx) => (
                        <TableRow key={row.id} className="hover:bg-slate-100/70 dark:hover:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800">
                          <TableCell className="p-0 border-r border-slate-200 dark:border-slate-800 text-center font-extrabold text-slate-700">P</TableCell>
                          <TableCell className="p-0 border-r border-slate-200 dark:border-slate-800">
                            <input
                              list="mmi-purchase-item-list"
                              data-po-r={idx}
                              data-po-c={0}
                              value={row.itemName}
                              onChange={(e) => handleItemChange(row.id, "itemName", e.target.value)}
                              onKeyDown={(e) => handlePurchaseGridKeyDown(e, idx, 0)}
                              className="w-full h-7 px-1.5 text-xs font-extrabold bg-transparent border-0 rounded-none focus:bg-slate-200/80 uppercase"
                              placeholder="BENGAL"
                            />
                            <datalist id="mmi-purchase-item-list">
                              {Object.keys(ITEM_MASTER_DEFAULTS).map((name) => (
                                <option key={name} value={name} />
                              ))}
                            </datalist>
                          </TableCell>
                          <TableCell className="p-0 border-r border-slate-200 dark:border-slate-800">
                            <select
                              value={
                                ["18K", "20K", "22K", "24K", "925"].includes(String(row.stamp || "").toUpperCase())
                                  ? String(row.stamp || "").toUpperCase()
                                  : row.stamp === "18"
                                  ? "18K"
                                  : row.stamp === "20"
                                  ? "20K"
                                  : row.stamp === "22" || row.stamp === "916"
                                  ? "22K"
                                  : row.stamp === "24"
                                  ? "24K"
                                  : row.stamp || "22K"
                              }
                              onChange={(e) => handleItemChange(row.id, "stamp", e.target.value)}
                              data-po-r={idx}
                              data-po-c={1}
                              onKeyDown={(e) => handlePurchaseGridKeyDown(e, idx, 1)}
                              className="w-full h-7 px-1 text-xs font-bold bg-transparent border-0 rounded-none focus:bg-slate-200/80 cursor-pointer text-center"
                            >
                              <option value="18K">18K</option>
                              <option value="20K">20K</option>
                              <option value="22K">22K</option>
                              <option value="24K">24K</option>
                              <option value="925">925</option>
                            </select>
                          </TableCell>
                          <TableCell className="p-0 border-r border-slate-200 dark:border-slate-800">
                            <input
                              data-po-r={idx}
                              data-po-c={2}
                              value={row.remarks}
                              onChange={(e) => handleItemChange(row.id, "remarks", e.target.value)}
                              onKeyDown={(e) => handlePurchaseGridKeyDown(e, idx, 2)}
                              className="w-full h-7 px-1.5 text-xs bg-transparent border-0 rounded-none focus:bg-slate-200/80"
                              placeholder="Remarks"
                            />
                          </TableCell>
                          <TableCell className="p-0 border-r border-slate-200 dark:border-slate-800">
                            <input
                              data-po-r={idx}
                              data-po-c={3}
                              type="number"
                              value={row.qty}
                              onChange={(e) => handleItemChange(row.id, "qty", Number(e.target.value))}
                              onKeyDown={(e) => handlePurchaseGridKeyDown(e, idx, 3)}
                              className="w-full h-7 px-1 text-xs text-center font-bold bg-transparent border-0 rounded-none focus:bg-slate-200/80"
                            />
                          </TableCell>
                          <TableCell className="p-0 border-r border-slate-200 dark:border-slate-800">
                            <input
                              data-po-r={idx}
                              data-po-c={4}
                              type="number"
                              value={row.grossWeight}
                              onChange={(e) => handleItemChange(row.id, "grossWeight", Number(e.target.value))}
                              onKeyDown={(e) => handlePurchaseGridKeyDown(e, idx, 4)}
                              className="w-full h-7 px-1 text-xs text-right font-extrabold bg-transparent border-0 rounded-none focus:bg-slate-200/80"
                            />
                          </TableCell>
                          <TableCell className="p-0 border-r border-slate-200 dark:border-slate-800">
                            <input
                              data-po-r={idx}
                              data-po-c={5}
                              type="number"
                              value={row.lessWeight}
                              onChange={(e) => handleItemChange(row.id, "lessWeight", Number(e.target.value))}
                              onKeyDown={(e) => handlePurchaseGridKeyDown(e, idx, 5)}
                              className="w-full h-7 px-1 text-xs text-right font-bold bg-transparent border-0 rounded-none focus:bg-slate-200/80"
                            />
                          </TableCell>
                          <TableCell className="p-1 border-r border-slate-300 dark:border-slate-800 text-right font-black text-slate-950 bg-slate-100/70 dark:bg-slate-900 text-xs">
                            {row.netWeight ? row.netWeight.toFixed(3) : "0.000"}
                          </TableCell>
                          <TableCell className="p-0 border-r border-slate-200 dark:border-slate-800">
                            <select
                              value={row.unit}
                              onChange={(e) => handleItemChange(row.id, "unit", e.target.value)}
                              className="w-full h-7 px-1 text-xs font-semibold bg-transparent border-0 rounded-none focus:bg-slate-200/80 cursor-pointer"
                            >
                              <option value="Gm">Gm</option>
                              <option value="Pc">Pc</option>
                              <option value="Kg">Kg</option>
                            </select>
                          </TableCell>
                          <TableCell className="p-0 border-r border-slate-200 dark:border-slate-800">
                            <input
                              data-po-r={idx}
                              data-po-c={6}
                              type="number"
                              value={row.tunch}
                              onChange={(e) => handleItemChange(row.id, "tunch", Number(e.target.value))}
                              onKeyDown={(e) => handlePurchaseGridKeyDown(e, idx, 6)}
                              className="w-full h-7 px-1 text-xs text-right font-bold bg-transparent border-0 rounded-none focus:bg-slate-200/80"
                            />
                          </TableCell>
                          <TableCell className="p-0 border-r border-slate-200 dark:border-slate-800">
                            <input
                              data-po-r={idx}
                              data-po-c={7}
                              type="number"
                              value={row.wstg}
                              onChange={(e) => handleItemChange(row.id, "wstg", Number(e.target.value))}
                              onKeyDown={(e) => handlePurchaseGridKeyDown(e, idx, 7)}
                              className="w-full h-7 px-1 text-xs text-right font-bold bg-transparent border-0 rounded-none focus:bg-slate-200/80"
                            />
                          </TableCell>
                          <TableCell className="p-0 border-r border-slate-200 dark:border-slate-800">
                            <input
                              data-po-r={idx}
                              data-po-c={8}
                              type="number"
                              value={row.rate}
                              onChange={(e) => handleItemChange(row.id, "rate", Number(e.target.value))}
                              onKeyDown={(e) => handlePurchaseGridKeyDown(e, idx, 8)}
                              className="w-full h-7 px-1 text-xs text-right font-extrabold bg-transparent border-0 rounded-none focus:bg-slate-200/80"
                            />
                          </TableCell>
                          <TableCell className="p-0 border-r border-slate-200 dark:border-slate-800">
                            <input
                              type="number"
                              value={row.labourRate}
                              onChange={(e) => handleItemChange(row.id, "labourRate", Number(e.target.value))}
                              className="w-full h-7 px-1 text-xs text-right font-bold bg-transparent border-0 rounded-none focus:bg-slate-200/80"
                            />
                          </TableCell>
                          <TableCell className="p-0 border-r border-slate-200 dark:border-slate-800">
                            <select
                              value={row.on}
                              onChange={(e) => handleItemChange(row.id, "on", e.target.value)}
                              className="w-full h-7 px-1 text-xs font-semibold bg-transparent border-0 rounded-none focus:bg-slate-200/80 cursor-pointer"
                            >
                              <option value="Wt">Wt</option>
                              <option value="Pc">Pc</option>
                            </select>
                          </TableCell>
                          <TableCell className="p-0 border-r border-slate-200 dark:border-slate-800">
                            <input
                              type="number"
                              value={row.otherCharges}
                              onChange={(e) => handleItemChange(row.id, "otherCharges", Number(e.target.value))}
                              className="w-full h-7 px-1 text-xs text-right font-bold bg-transparent border-0 rounded-none focus:bg-slate-200/80"
                            />
                          </TableCell>
                          <TableCell className="p-1 border-r border-slate-300 dark:border-slate-800 text-right font-black text-blue-950 dark:text-blue-200 bg-blue-50/80 dark:bg-blue-950/60 text-xs">
                            {row.goldFineWeight ? row.goldFineWeight.toFixed(3) : "0.000"}
                          </TableCell>
                          <TableCell className="p-1 border-r border-slate-300 dark:border-slate-800 text-right font-black text-slate-950 bg-slate-200/90 dark:bg-slate-800 text-xs">
                            {row.total ? row.total.toLocaleString("en-IN") : "0"}
                          </TableCell>
                          <TableCell className="p-0 text-center">
                            <button
                              type="button"
                              onClick={() => handleDeleteItemRow(row.id)}
                              className="text-muted-foreground hover:text-destructive"
                            >
                              <X className="size-3.5" />
                            </button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>
            )}

              {/* Item Grid Footer Sum Row */}
              <div className="bg-amber-100/90 dark:bg-slate-900 px-4 py-2 border-t border-amber-300 dark:border-slate-800 flex justify-between items-center text-xs font-black text-amber-950 dark:text-amber-100">
                <div className="flex gap-6 items-center">
                  <span>Fine: <strong className="text-amber-800 dark:text-amber-300 text-sm">{totalGoldFine.toFixed(3)} g</strong></span>
                  <span>T-G.W.-G: <strong className="text-foreground">{totalGrossWt.toFixed(3)} g</strong></span>
                  <span>No.: <strong className="text-foreground">{totalItemQty}</strong></span>
                  <span>Rows: <strong className="text-foreground">{items.length}</strong></span>
                </div>
                <div className="flex gap-6 items-center">
                  <span>Subtotal: <strong className="text-amber-950 dark:text-amber-100 text-sm">{inr(itemSubtotal)}</strong></span>
                </div>
              </div>
            </div>

            {/* Bottom Split Section: 10-Action Quick Settlement Dock vs Summary Panel */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 text-xs">
              {/* Left Column: 10-Action Quick Settlement Buttons Dock */}
              <div className="lg:col-span-5 space-y-3">
                <div className="bg-amber-50/70 dark:bg-slate-900 p-3 rounded-xl border border-amber-200 dark:border-slate-800 shadow-xs space-y-2">
                  <div className="flex justify-between items-center border-b border-amber-200 dark:border-slate-800 pb-1.5">
                    <span className="font-extrabold text-amber-950 dark:text-amber-100 uppercase tracking-wider text-[11px]">
                      Settlement Dock
                    </span>
                    <span className="text-[10px] font-bold text-amber-700">10 Quick Actions</span>
                  </div>

                  {/* Settlement Dock 10 Buttons */}
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                    {[
                      { key: "1", label: "1-Receipt" },
                      { key: "2", label: "2-Payment" },
                      { key: "3", label: "3-Adjust" },
                      { key: "4", label: "4-Metal Rcpt." },
                      { key: "5", label: "5-Metal Paid" },
                      { key: "6", label: "6-Gold Bhav" },
                      { key: "7", label: "7-Silv Bhav" },
                      { key: "8", label: "8-Transfer" },
                      { key: "9", label: "9-Bal. Adjust" },
                      { key: "0", label: "0-Commision" },
                    ].map((item) => {
                      const isActive = activeDockAction === item.key;
                      return (
                        <Button
                          key={item.key}
                          type="button"
                          size="sm"
                          variant={isActive ? "default" : "outline"}
                          className={`h-8 text-[11px] font-extrabold transition-all px-1 ${isActive
                              ? "bg-amber-600 hover:bg-amber-700 text-white shadow-xs border border-amber-600"
                              : "border-amber-300 text-amber-950 dark:text-amber-100 bg-white hover:bg-amber-100 dark:bg-slate-950"
                            }`}
                          onClick={() => setActiveDockAction(isActive ? null : (item.key as any))}
                        >
                          {item.label}
                        </Button>
                      );
                    })}
                  </div>
                </div>

                {/* Active Action Summary Badges (MMI ERP Classic Styling) */}
                {receiptList.length > 0 && (
                  <div className="bg-amber-100/90 dark:bg-amber-950/80 p-2 rounded-lg border border-amber-300 text-[11px] font-bold text-amber-950 dark:text-amber-200 flex justify-between items-center">
                    <span>1-Receipt: <strong>{inr(receiptList[0]?.amount)} ({receiptList[0]?.mode})</strong></span>
                    <button type="button" onClick={() => setReceiptList([])} className="text-destructive hover:underline">Remove</button>
                  </div>
                )}
                {paymentList.length > 0 && (
                  <div className="bg-amber-100/90 dark:bg-amber-950/80 p-2 rounded-lg border border-amber-300 text-[11px] font-bold text-amber-950 dark:text-amber-200 flex justify-between items-center">
                    <span>2-Payment: <strong>{inr(paymentList[0]?.amount)} ({paymentList[0]?.mode})</strong></span>
                    <button type="button" onClick={() => setPaymentList([])} className="text-destructive hover:underline">Remove</button>
                  </div>
                )}
                {adjustList.length > 0 && (
                  <div className="bg-amber-100/90 dark:bg-amber-950/80 p-2 rounded-lg border border-amber-300 text-[11px] font-bold text-amber-950 dark:text-amber-200 flex justify-between items-center">
                    <span>3-Adjust: <strong>{inr(adjustList[0]?.amount)} (Ref: {adjustList[0]?.voucherNo})</strong></span>
                    <button type="button" onClick={() => setAdjustList([])} className="text-destructive hover:underline">Remove</button>
                  </div>
                )}
                {metalRcptList.length > 0 && (
                  <div className="bg-amber-100/90 dark:bg-amber-950/80 p-2 rounded-lg border border-amber-300 text-[11px] font-bold text-amber-950 dark:text-amber-200 flex justify-between items-center">
                    <span>4-Metal Rcpt: <strong>{metalRcptList[0]?.fineWeight?.toFixed(3)}g Pure {metalRcptList[0]?.metalType}</strong></span>
                    <button type="button" onClick={() => setMetalRcptList([])} className="text-destructive hover:underline">Remove</button>
                  </div>
                )}
                {metalPaidList.length > 0 && (
                  <div className="bg-amber-100/90 dark:bg-amber-950/80 p-2 rounded-lg border border-amber-300 text-[11px] font-bold text-amber-950 dark:text-amber-200 flex justify-between items-center">
                    <span>5-Metal Paid: <strong>{metalPaidList[0]?.fineWeight?.toFixed(3)}g Pure {metalPaidList[0]?.metalType}</strong></span>
                    <button type="button" onClick={() => setMetalPaidList([])} className="text-destructive hover:underline">Remove</button>
                  </div>
                )}
                {goldBhavList.length > 0 && (
                  <div className="bg-amber-100/90 dark:bg-amber-950/80 p-2 rounded-lg border border-amber-300 text-[11px] font-bold text-amber-950 dark:text-amber-200 flex justify-between items-center">
                    <span>6-Gold Bhav: <strong>{goldBhavList[0]?.weight}g @ ₹{goldBhavList[0]?.rate} = ₹{goldBhavList[0]?.value}</strong></span>
                    <button type="button" onClick={() => setGoldBhavList([])} className="text-destructive hover:underline">Remove</button>
                  </div>
                )}
                {silvBhavList.length > 0 && (
                  <div className="bg-amber-100/90 dark:bg-amber-950/80 p-2 rounded-lg border border-amber-300 text-[11px] font-bold text-amber-950 dark:text-amber-200 flex justify-between items-center">
                    <span>7-Silv Bhav: <strong>{silvBhavList[0]?.weight}g @ ₹{silvBhavList[0]?.rate} = {inr(silvBhavList[0]?.value)}</strong></span>
                    <button type="button" onClick={() => setSilvBhavList([])} className="text-destructive hover:underline">Remove</button>
                  </div>
                )}
                {transferList.length > 0 && (
                  <div className="bg-amber-100/90 dark:bg-amber-950/80 p-2 rounded-lg border border-amber-300 text-[11px] font-bold text-amber-950 dark:text-amber-200 flex justify-between items-center">
                    <span>8-Transfer: <strong>{inr(transferList[0]?.amount)} to {transferList[0]?.targetParty}</strong></span>
                    <button type="button" onClick={() => setTransferList([])} className="text-destructive hover:underline">Remove</button>
                  </div>
                )}
                {balAdjustList.length > 0 && (
                  <div className="bg-amber-100/90 dark:bg-amber-950/80 p-2 rounded-lg border border-amber-300 text-[11px] font-bold text-amber-950 dark:text-amber-200 flex justify-between items-center">
                    <span>9-Bal. Adjust: <strong>{inr(balAdjustList[0]?.cashAmount)} ({balAdjustList[0]?.type})</strong></span>
                    <button type="button" onClick={() => setBalAdjustList([])} className="text-destructive hover:underline">Remove</button>
                  </div>
                )}
                {commisionList.length > 0 && (
                  <div className="bg-amber-100/90 dark:bg-amber-950/80 p-2 rounded-lg border border-amber-300 text-[11px] font-bold text-amber-950 dark:text-amber-200 flex justify-between items-center">
                    <span>0-Commision: <strong>{inr(commisionList[0]?.amount)} ({commisionList[0]?.broker})</strong></span>
                    <button type="button" onClick={() => setCommisionList([])} className="text-destructive hover:underline">Remove</button>
                  </div>
                )}

                {/* Dynamic Bottom Inline Form Panel for Active Action */}
                {activeDockAction && (
                  <div className="p-3.5 rounded-xl border-2 border-amber-400 bg-amber-50/60 dark:bg-slate-900 space-y-2.5 shadow-md animate-in fade-in slide-in-from-bottom-2">
                    <div className="flex justify-between items-center border-b border-amber-300/80 pb-1.5">
                      <span className="font-extrabold text-amber-950 dark:text-amber-200 text-xs uppercase tracking-wide flex items-center gap-1.5">
                        <CreditCard className="size-4 text-amber-600" />
                        {activeDockAction === "1" && "1-Receipt (Cash / Bank Inward)"}
                        {activeDockAction === "2" && "2-Payment (Cash / Bank Outward)"}
                        {activeDockAction === "3" && "3-Adjust (Voucher Settlement)"}
                        {activeDockAction === "4" && "4-Metal Receipt (Inward Pure Metal)"}
                        {activeDockAction === "5" && "5-Metal Paid (Outward Pure Metal)"}
                        {activeDockAction === "6" && "6-Gold Bhav Rate Fixation"}
                        {activeDockAction === "7" && "7-Silver Bhav Rate Fixation"}
                        {activeDockAction === "8" && "8-Balance / Stock Transfer"}
                        {activeDockAction === "9" && "9-Balance Discount & Adjustment"}
                        {activeDockAction === "0" && "0-Brokerage / Agent Commission"}
                      </span>
                      <button
                        type="button"
                        onClick={() => setActiveDockAction(null)}
                        className="text-amber-800 dark:text-amber-300 hover:text-amber-950"
                      >
                        <X className="size-4" />
                      </button>
                    </div>

                    {/* FORM 1: RECEIPT */}
                    {activeDockAction === "1" && (
                      <div className="space-y-2 text-xs">
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <Label className="font-bold text-foreground">Mode</Label>
                            <Select value={receiptMode} onValueChange={(val: any) => setReceiptMode(val)}>
                              <SelectTrigger className="h-7 text-xs bg-background font-bold"><SelectValue /></SelectTrigger>
                              <SelectContent>
                                <SelectItem value="CASH">CASH</SelectItem>
                                <SelectItem value="BANK">BANK</SelectItem>
                                <SelectItem value="CHEQUE">CHEQUE</SelectItem>
                                <SelectItem value="ONLINE">ONLINE</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                          <div>
                            <Label className="font-bold text-foreground">Account Name</Label>
                            <Input value={receiptAccount} onChange={(e) => setReceiptAccount(e.target.value)} className="h-7 text-xs bg-background font-bold" />
                          </div>
                        </div>
                        <div>
                          <Label className="font-bold text-foreground">Receipt Amount (₹)</Label>
                          <Input type="number" value={receiptAmount || ""} onChange={(e) => setReceiptAmount(Number(e.target.value))} className="h-8 text-sm font-extrabold text-amber-900 bg-background" placeholder="0.00" />
                        </div>
                        <div>
                          <Label className="font-semibold text-foreground">Particulars</Label>
                          <Input value={receiptNarration} onChange={(e) => setReceiptNarration(e.target.value)} className="h-7 text-xs bg-background" placeholder="Receipt notes..." />
                        </div>
                        <Button type="button" size="sm" className="w-full h-7 font-bold bg-amber-600 hover:bg-amber-700 text-white" onClick={() => { setReceiptList([{ amount: receiptAmount, mode: receiptMode, account: receiptAccount, narration: receiptNarration }]); toast.success(`Receipt of ${inr(receiptAmount)} saved`); setActiveDockAction(null); }}>
                          Save Receipt
                        </Button>
                      </div>
                    )}

                    {/* FORM 2: PAYMENT */}
                    {activeDockAction === "2" && (
                      <div className="space-y-2 text-xs">
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <Label className="font-bold text-foreground">Mode</Label>
                            <Select value={paymentMode} onValueChange={(val: any) => setPaymentMode(val)}>
                              <SelectTrigger className="h-7 text-xs bg-background font-bold"><SelectValue /></SelectTrigger>
                              <SelectContent>
                                <SelectItem value="CASH">CASH</SelectItem>
                                <SelectItem value="BANK">BANK</SelectItem>
                                <SelectItem value="CHEQUE">CHEQUE</SelectItem>
                                <SelectItem value="ONLINE">ONLINE</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                          <div>
                            <Label className="font-bold text-foreground">Account Name</Label>
                            <Input value={paymentAccount} onChange={(e) => setPaymentAccount(e.target.value)} className="h-7 text-xs bg-background font-bold" />
                          </div>
                        </div>
                        <div>
                          <div className="flex justify-between items-center">
                            <Label className="font-bold text-foreground">Payment Amount (₹)</Label>
                            <span className="text-[11px] font-bold text-muted-foreground">Bill Total: {inr(billTotal)}</span>
                          </div>
                          <Input
                            type="number"
                            value={paymentAmountInput !== "" ? paymentAmountInput : (billTotal > 0 ? String(billTotal) : "")}
                            onChange={(e) => setPaymentAmountInput(e.target.value)}
                            className={`h-8 text-sm font-extrabold bg-background ${
                              Number(paymentAmountInput) > billTotal && billTotal > 0
                                ? "border-2 border-rose-500 text-rose-600 focus-visible:ring-rose-500"
                                : "text-amber-900"
                            }`}
                            placeholder="0.00"
                          />
                          {Number(paymentAmountInput) > billTotal && billTotal > 0 && (
                            <p className="text-[11px] font-bold text-rose-600 dark:text-rose-400 mt-1 flex items-center gap-1">
                              ⚠️ Check the amount! Payment cannot be more than the total bill amount ({inr(billTotal)})
                            </p>
                          )}
                        </div>
                        <div>
                          <Label className="font-semibold text-foreground">Particulars</Label>
                          <Input value={paymentParticulars} onChange={(e) => setPaymentParticulars(e.target.value)} className="h-7 text-xs bg-background" placeholder="Payment notes..." />
                        </div>
                        <Button
                          type="button"
                          size="sm"
                          className="w-full h-7 font-bold bg-amber-600 hover:bg-amber-700 text-white"
                          onClick={() => {
                            const enteredPay = Number(paymentAmountInput) || billTotal;
                            if (enteredPay > billTotal && billTotal > 0) {
                              toast.error(`Check the amount! Payment amount (${inr(enteredPay)}) cannot exceed total bill amount of ${inr(billTotal)}`);
                              return;
                            }
                            setPaymentList([{ amount: enteredPay, mode: paymentMode, account: paymentAccount, narration: paymentParticulars }]);
                            toast.success(`Payment of ${inr(enteredPay)} saved`);
                            setActiveDockAction(null);
                          }}
                        >
                          Save Payment
                        </Button>
                      </div>
                    )}

                    {/* FORM 3: ADJUST */}
                    {activeDockAction === "3" && (
                      <div className="space-y-2 text-xs">
                        <div>
                          <Label className="font-bold text-foreground">Against Voucher / Bill No.</Label>
                          <Input value={adjustVoucherNo} onChange={(e) => setAdjustVoucherNo(e.target.value)} className="h-7 text-xs bg-background font-bold" placeholder="PUR-001" />
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <Label className="font-bold text-foreground">Adjust Cash (₹)</Label>
                            <Input type="number" value={adjustAmount || ""} onChange={(e) => setAdjustAmount(Number(e.target.value))} className="h-7 text-xs bg-background font-bold" placeholder="0.00" />
                          </div>
                          <div>
                            <Label className="font-bold text-foreground">Adjust Fine Wt (g)</Label>
                            <Input type="number" value={adjustFineWt || ""} onChange={(e) => setAdjustFineWt(Number(e.target.value))} className="h-7 text-xs bg-background font-bold" placeholder="0.000" />
                          </div>
                        </div>
                        <div>
                          <Label className="font-semibold text-foreground">Remarks</Label>
                          <Input value={adjustNarration} onChange={(e) => setAdjustNarration(e.target.value)} className="h-7 text-xs bg-background" placeholder="Adjustment notes..." />
                        </div>
                        <Button type="button" size="sm" className="w-full h-7 font-bold bg-amber-600 hover:bg-amber-700 text-white" onClick={() => { setAdjustList([{ voucherNo: adjustVoucherNo, amount: adjustAmount, fineWt: adjustFineWt, narration: adjustNarration }]); toast.success(`Adjustment saved against ${adjustVoucherNo}`); setActiveDockAction(null); }}>
                          Save Adjustment
                        </Button>
                      </div>
                    )}

                    {/* FORM 4: METAL RCPT */}
                    {activeDockAction === "4" && (
                      <div className="space-y-2 text-xs">
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <Label className="font-bold text-foreground">Metal Type</Label>
                            <Select value={metalRcptType} onValueChange={(val: any) => setMetalRcptType(val)}>
                              <SelectTrigger className="h-7 text-xs bg-background font-bold"><SelectValue /></SelectTrigger>
                              <SelectContent>
                                <SelectItem value="GOLD">GOLD</SelectItem>
                                <SelectItem value="SILVER">SILVER</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                          <div>
                            <Label className="font-bold text-foreground">Gross Wt (g)</Label>
                            <Input type="number" value={metalRcptGrWt || ""} onChange={(e) => setMetalRcptGrWt(Number(e.target.value))} className="h-7 text-xs font-bold text-right bg-background" placeholder="0.000" />
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <Label className="font-bold text-foreground">Tunch (%)</Label>
                            <Input type="number" value={metalRcptTunch || ""} onChange={(e) => setMetalRcptTunch(Number(e.target.value))} className="h-7 text-xs font-bold text-right bg-background" placeholder="100.00" />
                          </div>
                          <div>
                            <Label className="font-bold text-foreground">Rate (₹/g)</Label>
                            <Input type="number" value={metalRcptRate || ""} onChange={(e) => setMetalRcptRate(Number(e.target.value))} className="h-7 text-xs font-bold text-right bg-background" placeholder="0.00" />
                          </div>
                        </div>
                        <div className="p-2 bg-amber-100/80 rounded-lg font-bold flex justify-between text-[11px]">
                          <span>Fine Wt: <strong>{((metalRcptGrWt * metalRcptTunch) / 100).toFixed(3)}g</strong></span>
                          <span>Value: <strong>{inr(metalRcptGrWt * metalRcptRate)}</strong></span>
                        </div>
                        <Button type="button" size="sm" className="w-full h-7 font-bold bg-amber-600 hover:bg-amber-700 text-white" onClick={() => { const fine = (metalRcptGrWt * metalRcptTunch) / 100; setMetalRcptList([{ metalType: metalRcptType, grossWeight: metalRcptGrWt, tunch: metalRcptTunch, fineWeight: fine, rate: metalRcptRate, narration: metalRcptNarration }]); toast.success(`Recorded Receipt of ${fine.toFixed(3)}g Pure ${metalRcptType}`); setActiveDockAction(null); }}>
                          Save Metal Receipt
                        </Button>
                      </div>
                    )}

                    {/* FORM 5: METAL PAID */}
                    {activeDockAction === "5" && (
                      <div className="space-y-2 text-xs">
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <Label className="font-bold text-foreground">Metal Type</Label>
                            <Select value={metalPaidType} onValueChange={(val: any) => setMetalPaidType(val)}>
                              <SelectTrigger className="h-7 text-xs bg-background font-bold"><SelectValue /></SelectTrigger>
                              <SelectContent>
                                <SelectItem value="GOLD">GOLD</SelectItem>
                                <SelectItem value="SILVER">SILVER</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                          <div>
                            <Label className="font-bold text-foreground">Gross Wt (g)</Label>
                            <Input type="number" value={metalPaidGrWt || ""} onChange={(e) => setMetalPaidGrWt(Number(e.target.value))} className="h-7 text-xs font-bold text-right bg-background" placeholder="350.000" />
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <Label className="font-bold text-foreground">Tunch (%)</Label>
                            <Input type="number" value={metalPaidTunch || ""} onChange={(e) => setMetalPaidTunch(Number(e.target.value))} className="h-7 text-xs font-bold text-right bg-background" placeholder="100.00" />
                          </div>
                          <div>
                            <Label className="font-bold text-foreground">Rate (₹/g)</Label>
                            <Input type="number" value={metalPaidRate || ""} onChange={(e) => setMetalPaidRate(Number(e.target.value))} className="h-7 text-xs font-bold text-right bg-background" placeholder="0.00" />
                          </div>
                        </div>
                        <div className="p-2 bg-amber-100/80 rounded-lg font-bold flex justify-between text-[11px]">
                          <span>Pure Fine: <strong>{((metalPaidGrWt * metalPaidTunch) / 100).toFixed(3)}g</strong></span>
                          <span>Value: <strong>{inr(metalPaidGrWt * metalPaidRate)}</strong></span>
                        </div>
                        <Button type="button" size="sm" className="w-full h-7 font-bold bg-amber-600 hover:bg-amber-700 text-white" onClick={() => { const fine = (metalPaidGrWt * metalPaidTunch) / 100; setMetalPaidList([{ metalType: metalPaidType, grossWeight: metalPaidGrWt, tunch: metalPaidTunch, fineWeight: fine, rate: metalPaidRate, amount: metalPaidGrWt * metalPaidRate, pieces: metalPaidPc, narration: metalPaidNarration }]); toast.success(`Recorded Payment of ${fine.toFixed(3)}g Pure ${metalPaidType}`); setActiveDockAction(null); }}>
                          Save Metal Paid
                        </Button>
                      </div>
                    )}

                    {/* FORM 6: GOLD BHAV */}
                    {activeDockAction === "6" && (
                      <div className="space-y-2 text-xs">
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <Label className="font-bold text-foreground">Bhav Type</Label>
                            <Select value={goldBhavType} onValueChange={(val: any) => setGoldBhavType(val)}>
                              <SelectTrigger className="h-7 text-xs bg-background font-bold"><SelectValue /></SelectTrigger>
                              <SelectContent>
                                <SelectItem value="1.Sale">1.Sale</SelectItem>
                                <SelectItem value="2.Purchase">2.Purchase</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                          <div>
                            <Label className="font-bold text-foreground">Weight (g)</Label>
                            <Input type="number" value={goldBhavWeight || ""} onChange={(e) => setGoldBhavWeight(Number(e.target.value))} className="h-7 text-xs font-bold text-right bg-background" placeholder="0.300" />
                          </div>
                        </div>
                        <div>
                          <Label className="font-bold text-foreground">Fixed Rate (₹/g)</Label>
                          <Input type="number" value={goldBhavRate || ""} onChange={(e) => setGoldBhavRate(Number(e.target.value))} className="h-7 text-xs font-bold text-right bg-background" placeholder="6400" />
                        </div>
                        <div className="p-2 bg-amber-100/80 rounded-lg font-bold flex justify-between text-[11px]">
                          <span>Fixed Value:</span>
                          <span className="font-extrabold text-amber-950">{inr(goldBhavWeight * goldBhavRate)}</span>
                        </div>
                        <Button type="button" size="sm" className="w-full h-7 font-bold bg-amber-600 hover:bg-amber-700 text-white" onClick={() => { const val = Math.round(goldBhavWeight * goldBhavRate); setGoldBhavList([{ type: goldBhavType, weight: goldBhavWeight, tunch: goldBhavTunch, rate: goldBhavRate, value: val, narration: goldBhavNarration }]); toast.success(`Gold Bhav Fixed: ${goldBhavWeight}g @ ₹${goldBhavRate} = ${inr(val)}`); setActiveDockAction(null); }}>
                          Save Gold Bhav
                        </Button>
                      </div>
                    )}

                    {/* FORM 7: SILVER BHAV */}
                    {activeDockAction === "7" && (
                      <div className="space-y-2 text-xs">
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <Label className="font-bold text-foreground">Bhav Type</Label>
                            <Select value={silvBhavType} onValueChange={(val: any) => setSilvBhavType(val)}>
                              <SelectTrigger className="h-7 text-xs bg-background font-bold"><SelectValue /></SelectTrigger>
                              <SelectContent>
                                <SelectItem value="1.Sale">1.Sale</SelectItem>
                                <SelectItem value="2.Purchase">2.Purchase</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                          <div>
                            <Label className="font-bold text-foreground">Weight (g)</Label>
                            <Input type="number" value={silvBhavWeight || ""} onChange={(e) => setSilvBhavWeight(Number(e.target.value))} className="h-7 text-xs font-bold text-right bg-background" placeholder="0.000" />
                          </div>
                        </div>
                        <div>
                          <Label className="font-bold text-foreground">Fixed Rate (₹/g)</Label>
                          <Input type="number" value={silvBhavRate || ""} onChange={(e) => setSilvBhavRate(Number(e.target.value))} className="h-7 text-xs font-bold text-right bg-background" placeholder="75.00" />
                        </div>
                        <div className="p-2 bg-amber-100/80 rounded-lg font-bold flex justify-between text-[11px]">
                          <span>Fixed Value:</span>
                          <span className="font-extrabold text-amber-950">{inr(silvBhavWeight * silvBhavRate)}</span>
                        </div>
                        <Button type="button" size="sm" className="w-full h-7 font-bold bg-amber-600 hover:bg-amber-700 text-white" onClick={() => { const val = Math.round(silvBhavWeight * silvBhavRate); setSilvBhavList([{ type: silvBhavType, weight: silvBhavWeight, rate: silvBhavRate, value: val, narration: silvBhavNarration }]); toast.success(`Silver Bhav Fixed: ${silvBhavWeight}g @ ₹${silvBhavRate} = ${inr(val)}`); setActiveDockAction(null); }}>
                          Save Silver Bhav
                        </Button>
                      </div>
                    )}

                    {/* FORM 8: TRANSFER */}
                    {activeDockAction === "8" && (
                      <div className="space-y-2 text-xs">
                        <div>
                          <Label className="font-bold text-foreground">Target Party / Account</Label>
                          <Select value={transferTargetParty} onValueChange={setTransferTargetParty}>
                            <SelectTrigger className="h-7 text-xs bg-background font-bold"><SelectValue /></SelectTrigger>
                            <SelectContent>
                              {Object.keys(PARTY_MASTER).map((p) => (
                                <SelectItem key={p} value={p}>{p}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div>
                          <Label className="font-bold text-foreground">Transfer Cash (₹)</Label>
                          <Input type="number" value={transferAmount || ""} onChange={(e) => setTransferAmount(Number(e.target.value))} className="h-7 text-xs font-bold text-right bg-background" placeholder="0.00" />
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <Label className="font-bold text-foreground">Gold Fine (g)</Label>
                            <Input type="number" value={transferGoldFine || ""} onChange={(e) => setTransferGoldFine(Number(e.target.value))} className="h-7 text-xs font-bold text-right bg-background" placeholder="0.000" />
                          </div>
                          <div>
                            <Label className="font-bold text-foreground">Silver Fine (g)</Label>
                            <Input type="number" value={transferSilverFine || ""} onChange={(e) => setTransferSilverFine(Number(e.target.value))} className="h-7 text-xs font-bold text-right bg-background" placeholder="0.000" />
                          </div>
                        </div>
                        <Button type="button" size="sm" className="w-full h-7 font-bold bg-amber-600 hover:bg-amber-700 text-white" onClick={() => { setTransferList([{ targetParty: transferTargetParty, amount: transferAmount, goldFine: transferGoldFine, silverFine: transferSilverFine, narration: transferNarration }]); toast.success(`Transferred balance to ${transferTargetParty}`); setActiveDockAction(null); }}>
                          Save Transfer
                        </Button>
                      </div>
                    )}

                    {/* FORM 9: BAL ADJUST */}
                    {activeDockAction === "9" && (
                      <div className="space-y-2 text-xs">
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <Label className="font-bold text-foreground">Type</Label>
                            <Select value={balAdjustType} onValueChange={(val: any) => setBalAdjustType(val)}>
                              <SelectTrigger className="h-7 text-xs bg-background font-bold"><SelectValue /></SelectTrigger>
                              <SelectContent>
                                <SelectItem value="CREDIT">CREDIT (Discount Recv)</SelectItem>
                                <SelectItem value="DEBIT">DEBIT (Discount Allowed)</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                          <div>
                            <Label className="font-bold text-foreground">Cash Adjust (₹)</Label>
                            <Input type="number" value={balAdjustCash || ""} onChange={(e) => setBalAdjustCash(Number(e.target.value))} className="h-7 text-xs font-bold text-right bg-background" placeholder="0.00" />
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <Label className="font-bold text-foreground">Gold Adjust (g)</Label>
                            <Input type="number" value={balAdjustGoldFine || ""} onChange={(e) => setBalAdjustGoldFine(Number(e.target.value))} className="h-7 text-xs font-bold text-right bg-background" placeholder="0.000" />
                          </div>
                          <div>
                            <Label className="font-bold text-foreground">Silver Adjust (g)</Label>
                            <Input type="number" value={balAdjustSilvFine || ""} onChange={(e) => setBalAdjustSilvFine(Number(e.target.value))} className="h-7 text-xs font-bold text-right bg-background" placeholder="0.000" />
                          </div>
                        </div>
                        <Button type="button" size="sm" className="w-full h-7 font-bold bg-amber-600 hover:bg-amber-700 text-white" onClick={() => { setBalAdjustList([{ type: balAdjustType, cashAmount: balAdjustCash, goldFine: balAdjustGoldFine, silverFine: balAdjustSilvFine, narration: balAdjustNarration }]); toast.success(`Balance adjustment of ${inr(balAdjustCash)} saved`); setActiveDockAction(null); }}>
                          Save Adjustment
                        </Button>
                      </div>
                    )}

                    {/* FORM 0: COMMISION */}
                    {activeDockAction === "0" && (
                      <div className="space-y-2 text-xs">
                        <div>
                          <Label className="font-bold text-foreground">Broker / Agent Name</Label>
                          <Input value={commisionBroker} onChange={(e) => setCommisionBroker(e.target.value)} className="h-7 text-xs bg-background font-bold" placeholder="Direct Broker" />
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <Label className="font-bold text-foreground">Commission (%)</Label>
                            <Input type="number" value={commisionPercent || ""} onChange={(e) => { const p = Number(e.target.value); setCommisionPercent(p); if (itemSubtotal > 0) setCommisionAmount(Math.round((itemSubtotal * p) / 100)); }} className="h-7 text-xs font-bold text-right bg-background" placeholder="1.00" />
                          </div>
                          <div>
                            <Label className="font-bold text-foreground">Amount (₹)</Label>
                            <Input type="number" value={commisionAmount || ""} onChange={(e) => setCommisionAmount(Number(e.target.value))} className="h-7 text-xs font-bold text-right bg-background" placeholder="0.00" />
                          </div>
                        </div>
                        <Button type="button" size="sm" className="w-full h-7 font-bold bg-amber-600 hover:bg-amber-700 text-white" onClick={() => { setCommisionList([{ broker: commisionBroker, percent: commisionPercent, amount: commisionAmount, narration: commisionNarration }]); toast.success(`Commission of ${inr(commisionAmount)} added`); setActiveDockAction(null); }}>
                          Save Commission
                        </Button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Right Column: Sundry Charges Grid, Taxes, & Summary Totals (MMI Screenshot 2 & 3) */}
              <div className="lg:col-span-7 bg-muted/40 p-3.5 rounded-xl border border-border/80 space-y-3">
                {/* Final Bill Summary Table */}
                <div className="space-y-1.5 text-xs">
                  <div className="flex justify-between items-center text-muted-foreground font-semibold">
                    <span>Total Pur:</span>
                    <span className="font-bold text-foreground">
                      {totalGrossWt.toFixed(3)} g Gross | {totalGoldFine.toFixed(3)} g Fine
                    </span>
                  </div>

                  {/* Fine Gold Summary Card */}
                  <div className="bg-amber-500/10 dark:bg-amber-950/40 p-2 rounded-lg border border-amber-300/60 dark:border-amber-700/50 my-1 space-y-1">
                    <div className="flex justify-between items-center text-amber-950 dark:text-amber-200">
                      <span className="font-bold text-[11px] uppercase tracking-wider">Fine Gold Pur:</span>
                      <span className="font-extrabold text-amber-900 dark:text-amber-200">{totalGoldFine.toFixed(3)} g</span>
                    </div>
                    {metalPaidList.length > 0 && (
                      <div className="flex justify-between items-center text-amber-800 dark:text-amber-300 font-semibold text-[11px]">
                        <span>Metal Paid (-):</span>
                        <span>{metalPaidList[0]?.fineWeight?.toFixed(3)} g</span>
                      </div>
                    )}
                    <div className="flex justify-between items-center text-muted-foreground text-[11px]">
                      <span>Last Gold Bal:</span>
                      <span className="font-bold">{lastGoldBalance.toFixed(3)} g</span>
                    </div>
                    <div className="flex justify-between items-center pt-1 border-t border-amber-300/40 text-xs font-black text-amber-900 dark:text-amber-100">
                      <span>NET GOLD BAL:</span>
                      <span className="text-amber-700 dark:text-amber-300 font-bold">{closingGoldBalance.toFixed(3)} g Fine</span>
                    </div>
                  </div>

                  {/* Cash Amount Summary Card */}
                  {goldBhavList.length > 0 && (
                    <div className="flex justify-between items-center text-yellow-900 dark:text-yellow-300 font-bold bg-yellow-100/60 dark:bg-yellow-950/60 px-1.5 py-0.5 rounded">
                      <span>6-Gold Bhav:</span>
                      <span>{inr(goldBhavList[0]?.value)}</span>
                    </div>
                  )}

                  <div className="flex justify-between items-center">
                    <span className="font-bold text-muted-foreground">Bill Total (₹):</span>
                    <span className="num text-base font-extrabold text-amber-900 dark:text-amber-200">{inr(billTotal)}</span>
                  </div>

                  {/* Payment Paid to Supplier (Amount Payment Flow) */}
                  <div className="bg-emerald-50/90 dark:bg-emerald-950/40 p-2.5 rounded-xl border border-emerald-300/80 dark:border-emerald-800 space-y-2 my-1 shadow-2xs">
                    <div className="flex justify-between items-center border-b border-emerald-200 dark:border-emerald-800/60 pb-1">
                      <span className="font-extrabold text-emerald-950 dark:text-emerald-300 text-[11px] uppercase tracking-wider flex items-center gap-1.5">
                        <CreditCard className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                        Amount Payment (भुगतान)
                      </span>
                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-5 text-[10px] px-1.5 font-bold border-emerald-300 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/50"
                          onClick={() => {
                            setPaymentAmountInput(String(billTotal));
                            setPaymentMode("CASH");
                          }}
                        >
                          Pay Full
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-5 text-[10px] px-1.5 font-bold text-muted-foreground hover:bg-emerald-100 dark:hover:bg-emerald-900/50"
                          onClick={() => {
                            setPaymentAmountInput("");
                            setPaymentList([]);
                          }}
                        >
                          Clear
                        </Button>
                      </div>
                    </div>

                    <div className="grid grid-cols-12 gap-2 items-center">
                      <div className="col-span-4">
                        <Label className="text-[10px] font-bold text-emerald-950 dark:text-emerald-200">Mode</Label>
                        <Select value={paymentMode} onValueChange={(val: any) => setPaymentMode(val)}>
                          <SelectTrigger className="h-7 text-xs bg-white dark:bg-slate-950 font-bold border-emerald-300 dark:border-emerald-800"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="CASH">CASH</SelectItem>
                            <SelectItem value="BANK">BANK</SelectItem>
                            <SelectItem value="CHEQUE">CHEQUE</SelectItem>
                            <SelectItem value="ONLINE">ONLINE</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="col-span-8">
                        <Label className="text-[10px] font-bold text-emerald-950 dark:text-emerald-200 flex justify-between">
                          <span>Payment Amount (₹)</span>
                          <span className="text-[9px] text-muted-foreground font-normal">Max: {inr(billTotal)}</span>
                        </Label>
                        <div className="relative mt-0.5">
                          <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[11px] text-emerald-700 dark:text-emerald-400 font-bold">₹</span>
                          <Input
                            type="number"
                            value={paymentAmountInput}
                            onChange={(e) => {
                              setPaymentAmountInput(e.target.value);
                              if (paymentList.length > 0) setPaymentList([]);
                            }}
                            className={`h-7 text-xs text-right font-extrabold pl-5 bg-white dark:bg-slate-950 rounded-lg ${
                              Number(paymentAmountInput) > billTotal && billTotal > 0
                                ? "border-2 border-rose-500 text-rose-600 focus-visible:ring-rose-500"
                                : "border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-100"
                            }`}
                            placeholder="0.00"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Validation warning banner */}
                    {Number(paymentAmountInput) > billTotal && billTotal > 0 && (
                      <div className="bg-rose-100 dark:bg-rose-950/80 border border-rose-300 dark:border-rose-800 rounded-lg p-1.5 text-[10px] font-bold text-rose-700 dark:text-rose-300 flex items-center gap-1.5 animate-pulse">
                        <AlertCircle className="size-3.5 shrink-0 text-rose-600" />
                        <span>Check the amount! Payment ({inr(Number(paymentAmountInput))}) cannot be more than bill total ({inr(billTotal)}).</span>
                      </div>
                    )}

                    <div className="pt-1 border-t border-emerald-200 dark:border-emerald-800/60 flex items-center justify-between text-[11px]">
                      <span className="text-muted-foreground font-semibold">Total Paid to Supplier:</span>
                      <strong className="text-emerald-700 dark:text-emerald-400 font-black">{inr(currentPaidAmount)}</strong>
                    </div>
                  </div>

                  <div className="flex justify-between items-center">
                    <span className="font-semibold text-muted-foreground">Last Cash Bal:</span>
                    <span className="num font-bold text-foreground">{inr(lastBalance)}</span>
                  </div>

                  <div className="flex justify-between items-center pt-1.5 border-t border-border/80 font-black text-sm">
                    <span className="text-foreground uppercase">Net Cash Balance:</span>
                    <span className={`num font-black ${closingBalance < 0 ? "text-amber-800 dark:text-amber-300" : "text-emerald-600"}`}>
                      {inr(closingBalance)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
            {/* Footer Buttons Bar (Save, Cancel, Prev, Next, Print, New, Delete) */}
            <DialogFooter className="sticky bottom-0 bg-background/95 backdrop-blur-md pt-2.5 pb-1 border-t border-border mt-3 flex flex-wrap items-center justify-between gap-2 z-20 shadow-md">
              <div className="flex gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setIsVoucherModalOpen(false)}>
                  Cancel
                </Button>
              </div>

              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setItems([
                      {
                        id: String(Date.now()),
                        itemName: "",
                        stamp: "22K",
                        remarks: "",
                        qty: 1,
                        unit: "Gm",
                        grossWeight: 0,
                        lessWeight: 0,
                        netWeight: 0,
                        tunch: 91.6,
                        wstg: 0,
                        goldFineWeight: 0,
                        silverFineWeight: 0,
                        rate: 0,
                        labourRate: 0,
                        on: "Wt",
                        otherCharges: 0,
                        discountPercent: 0,
                        discountAmount: 0,
                        total: 0,
                      },
                    ]);
                    toast.info("Form reset for new entry");
                  }}
                >
                  New
                </Button>
                <Button type="submit" size="sm" className="font-bold bg-amber-600 hover:bg-amber-700 text-white gap-1.5">
                  <CheckCircle2 className="size-4" /> {editingOrder ? "Update Voucher" : "Save Voucher"}
                </Button>
              </div>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>



      {/* ========================================================================= */}
      {/* MODAL 3: VIEW & PRINT VOUCHER INVOICE (PROPER TAX INVOICE BILL)           */}
      {/* ========================================================================= */}
      <Dialog open={Boolean(selectedPoForPrint || selectedPO)} onOpenChange={() => { setSelectedPO(null); setSelectedPoForPrint(null); }}>
        {(selectedPoForPrint || selectedPO) && (
          <DialogContent className="w-[96vw] max-w-4xl sm:max-w-4xl lg:max-w-5xl border-amber-400 shadow-2xl p-5 sm:p-6 rounded-2xl max-h-[92vh] overflow-y-auto overflow-x-hidden bg-background">
            {(() => {
              const po = selectedPoForPrint || selectedPO;
              const billAmt = Number(po.amount) || 0;
              const paidAmt = Number(po.paidAmount !== undefined ? po.paidAmount : (po.paymentDetails?.paidAmount ?? 0)) || 0;
              const pendingAmt = Number(po.pendingAmount !== undefined ? po.pendingAmount : Math.max(0, billAmt - paidAmt)) || 0;
              const isFullyPaid = paidAmt >= billAmt && billAmt > 0;
              const payMode = po.paymentMode || po.paymentDetails?.paymentMode || "CASH";

              const itemsArr = po.items && po.items.length > 0 ? po.items : [
                {
                  itemName: po.itemName || "24K FINE GOLD BAR",
                  stamp: po.purity || "24K",
                  qty: po.pieces || 1,
                  grossWeight: po.weight || 0,
                  lessWeight: 0,
                  netWeight: po.weight || 0,
                  tunch: 100,
                  goldFineWeight: po.fineGoldWeight || po.weight || 0,
                  rate: po.rate || (po.weight > 0 ? Math.round(billAmt / po.weight) : 0),
                  total: billAmt,
                },
              ];

              const totalNetWeight = itemsArr.reduce((s: number, i: any) => s + (Number(i.netWeight) || Number(i.grossWeight) || 0), 0);
              const totalFineGold = itemsArr.reduce((s: number, i: any) => s + (Number(i.goldFineWeight) || Number(i.fineGoldWeight) || 0), 0) || Number(po.fineGoldWeight || 0);

              return (
                <div className="space-y-4 text-xs">
                  {/* Shop Branding & Header with dedicated right margin for close button */}
                  <div className="flex justify-between items-start border-b border-border pb-3 pr-8 sm:pr-10">
                    <div>
                      <h2 className="text-xl font-black text-amber-950 dark:text-amber-200 tracking-tight flex items-center gap-2">
                        ANKIT JEWELLERS
                      </h2>
                      <p className="text-[11px] font-bold text-amber-700 dark:text-amber-400">
                        PURCHASE INWARD BILL & TAX INVOICE (खरीद बिल व भुगतान पावती)
                      </p>
                      <p className="text-[11px] text-muted-foreground mt-0.5">
                        Station Road, Sarafa Bazaar • GSTIN: 08AAACJ1234F1Z5 • Mob: +91 98290-12345
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="font-extrabold text-foreground text-sm block">{po.no}</span>
                      <p className="text-[11px] text-muted-foreground">Bill No: <strong>{po.billNo || "1"}</strong></p>
                      <p className="text-[11px] text-muted-foreground">Date: <strong>{po.date}</strong></p>
                      <Badge variant="outline" className="text-[10px] font-bold mt-1 bg-amber-50 text-amber-900 border-amber-300">
                        {po.series || "PURCHASE M"}
                      </Badge>
                    </div>
                  </div>

                  {/* Supplier & Settlement Status Banner */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-muted/40 p-3 rounded-xl border border-border/80">
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-bold">Supplier / Party A/C:</p>
                      <p className="font-extrabold text-foreground text-sm">{po.supplier}</p>
                      <p className="text-[11px] text-muted-foreground">{po.partyDetails?.address || "Registered Bullion Vendor"}</p>
                      <p className="text-[11px] text-muted-foreground">GSTIN: <span className="font-mono font-bold text-foreground">{po.partyDetails?.gstin || "URD"}</span></p>
                    </div>
                    <div className="sm:text-right space-y-1">
                      <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-bold">Payment Settlement:</p>
                      <div>
                        {isFullyPaid ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-black bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300">
                            ✓ FULL PAYMENT SETTLED ({payMode})
                          </span>
                        ) : pendingAmt > 0 && paidAmt > 0 ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border border-amber-300">
                            ⚠️ PARTIAL PAYMENT (Due: {inr(pendingAmt)})
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 border border-rose-300">
                            ❌ UNPAID (Due: {inr(billAmt)})
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-muted-foreground">
                        Mode: <strong>{payMode}</strong> • Particulars: {po.paymentDetails?.paymentRemarks || "Purchase settlement"}
                      </p>
                    </div>
                  </div>

                  {/* Items Table - Clean, compact, no horizontal scrollbar */}
                  <div className="rounded-xl border border-border/80 overflow-hidden bg-card shadow-2xs">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead className="bg-amber-500/10 dark:bg-amber-950/40 text-[11px] uppercase tracking-wider text-muted-foreground border-b border-border/80">
                        <tr>
                          <th className="py-2.5 px-2 text-center font-bold w-10">S.No</th>
                          <th className="py-2.5 px-3 font-bold">Item Specification</th>
                          <th className="py-2.5 px-2 text-center font-bold w-12">Pcs</th>
                          <th className="py-2.5 px-2 text-right font-bold whitespace-nowrap">Gross Wt</th>
                          <th className="py-2.5 px-2 text-right font-bold whitespace-nowrap">Less Wt</th>
                          <th className="py-2.5 px-2 text-right font-bold whitespace-nowrap">Net Wt</th>
                          <th className="py-2.5 px-2 text-center font-bold whitespace-nowrap">Tunch</th>
                          <th className="py-2.5 px-2 text-right font-extrabold whitespace-nowrap text-amber-800 dark:text-amber-300">Fine Gold</th>
                          <th className="py-2.5 px-2 text-right font-bold whitespace-nowrap">Rate (₹/g)</th>
                          <th className="py-2.5 px-3 text-right font-extrabold whitespace-nowrap text-foreground">Total (₹)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border/60 text-xs">
                        {itemsArr.map((item: any, i: number) => (
                          <tr key={i} className="hover:bg-amber-500/5 transition-colors">
                            <td className="py-2.5 px-2 font-bold text-center text-muted-foreground">{i + 1}</td>
                            <td className="py-2.5 px-3 font-bold text-foreground">
                              {item.itemName}
                              <span className="block text-[10px] text-amber-700 dark:text-amber-400 font-medium">Stamp: {item.stamp || "24K"}</span>
                            </td>
                            <td className="py-2.5 px-2 text-center font-semibold">{item.qty || 1}</td>
                            <td className="py-2.5 px-2 text-right whitespace-nowrap num">{grams(Number(item.grossWeight || 0))}</td>
                            <td className="py-2.5 px-2 text-right whitespace-nowrap num text-muted-foreground">{grams(Number(item.lessWeight || 0))}</td>
                            <td className="py-2.5 px-2 text-right whitespace-nowrap num font-bold text-foreground">{grams(Number(item.netWeight || item.grossWeight || 0))}</td>
                            <td className="py-2.5 px-2 text-center whitespace-nowrap font-bold text-amber-900 dark:text-amber-300">{item.tunch || 100}%</td>
                            <td className="py-2.5 px-2 text-right whitespace-nowrap num font-black text-amber-800 dark:text-amber-300">
                              {grams(Number(item.goldFineWeight || item.goldFine || 0))}
                            </td>
                            <td className="py-2.5 px-2 text-right whitespace-nowrap num">{inr(item.rate || 0)}</td>
                            <td className="py-2.5 px-3 text-right whitespace-nowrap num font-black text-foreground">{inr(item.total || 0)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Summary & Settlement Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-stretch">
                    <div className="bg-muted/40 p-3.5 rounded-xl border border-border/80 flex flex-col justify-between text-xs">
                      <div>
                        <p className="font-bold text-foreground mb-1.5 flex items-center gap-1.5">
                          <span className="inline-block w-2 h-2 rounded-full bg-amber-500"></span>
                          Metal Accounting Details:
                        </p>
                        <div className="space-y-1.5 pt-1">
                          <div className="flex justify-between text-muted-foreground">
                            <span>Total Net Weight:</span>
                            <strong className="text-foreground font-semibold">{grams(totalNetWeight)}</strong>
                          </div>
                          <div className="flex justify-between text-amber-900 dark:text-amber-300 font-bold">
                            <span>Pure Fine Gold (24K):</span>
                            <strong className="font-black">{grams(totalFineGold)}</strong>
                          </div>
                        </div>
                      </div>
                      <p className="text-[11px] text-muted-foreground pt-2 mt-2 border-t border-border/60">
                        {totalFineGold.toFixed(3)}g fine gold credited to supplier's metal account.
                      </p>
                    </div>

                    <div className="bg-gradient-to-br from-amber-50/70 via-white to-emerald-50/60 dark:from-slate-900 dark:to-slate-900 p-3.5 rounded-xl border border-amber-300/80 dark:border-slate-800 space-y-2 text-xs">
                      <div className="flex justify-between items-center">
                        <span className="font-semibold text-muted-foreground">Bill Total Amount:</span>
                        <span className="font-black text-foreground text-sm">{inr(billAmt)}</span>
                      </div>
                      <div className="flex justify-between items-center text-emerald-700 dark:text-emerald-400 font-bold">
                        <span>Amount Paid (भुगतान किया):</span>
                        <span className="font-black text-sm">{inr(paidAmt)} ({payMode})</span>
                      </div>
                      <div className={`flex justify-between items-center pt-2 border-t border-border font-black text-sm ${pendingAmt > 0 ? "text-rose-600 dark:text-rose-400" : "text-emerald-700 dark:text-emerald-400"}`}>
                        <span>PENDING / BALANCE DUE:</span>
                        <span>{pendingAmt === 0 ? "₹0.00 (All Cleared)" : inr(pendingAmt)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="border-t border-border pt-3.5 flex flex-wrap items-center justify-between gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      className="gap-1.5 font-bold border-amber-400 text-amber-900 dark:text-amber-200 hover:bg-amber-100"
                      onClick={() => handlePrintPurchaseVoucher(po)}
                    >
                      <Printer className="size-4" /> Print Tax Invoice Bill
                    </Button>
                    <Button
                      size="sm"
                      className="bg-amber-800 hover:bg-amber-900 text-white font-bold"
                      onClick={() => { setSelectedPO(null); setSelectedPoForPrint(null); }}
                    >
                      Close Bill Preview
                    </Button>
                  </div>
                </div>
              );
            })()}
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}
