import { useState, useEffect, useMemo } from "react";
import { useLocation } from "react-router-dom";
import {
  Users,
  Plus,
  Search,
  DollarSign,
  ShieldCheck,
  Eye,
  Trash2,
  Printer,
  CreditCard,
  AlertTriangle,
  Receipt,
  Phone,
  Mail,
  MapPin,
  FileText,
  UserCheck,
  Edit,
  CheckCircle2,
  Building,
  LayoutGrid,
  ListFilter,
  MessageSquare,
  Sparkles,
  ArrowUpRight,
  Filter,
  ExternalLink,
  Bell,
  Calendar,
  TrendingUp,
  Wallet,
  Landmark,
  Clock,
  Smartphone,
  Boxes,
  Layers,
  ArrowDownLeft,
  Scale,
  Package,
  Share2,
  XCircle,
  RotateCcw,
  BarChart3,
  FileCheck,
  Percent,
  Check,
  ArrowLeft,
  Send,
  Zap,
  Coins,
  WalletCards,
  Download,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { toast } from "sonner";

import { PageHeader, Panel, StatCard } from "@/components/erp/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { UniversalLedger } from "@/components/ledger/UniversalLedger";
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
import { inr, grams, getNextCustomerCode } from "@/lib/erp-data";
import {
  getCustomersApi,
  createCustomerApi,
  updateCustomerApi,
  deleteCustomerApi,
  getInvoicesApi,
  deleteInvoiceApi,
  getPurchaseOrdersApi,
  getLotsApi,
  createLedgerEntryApi,
  getLedgerEntriesApi,
  getCustomerKhataApi,
  createJamaVoucherApi,
  createDiyaVoucherApi,
  createGoldJamaVoucherApi,
  createGoldDiyaVoucherApi,
  createBhaavKaatVoucherApi,
  createPaymentSettlementApi,
  createGiveGoldItemVoucherApi,
  createTransactionVoucherApi,
  cancelLedgerEntryApi,
  deleteLedgerEntryApi,
  createSilverJamaVoucherApi,
  createSilverDiyaVoucherApi,
  createMixedSettlementVoucherApi,
  reverseLedgerEntryApi,
  reconcileCustomerApi,
  getCustomerStatementApi,
  getCustomerReportsApi,
} from "@/lib/api";
import { exportCustomerKhata } from "@/lib/excelExport";
import { printKhataStatement } from "@/lib/printUtils";

const ACCOUNT_GROUPS = [
  "CUSTOMER",
  "SUPPLIER",
  "ADVANCES & RECEIVABLES",
  "BANK",
  "BANK OCC A/C",
  "BRANCH/DIVISION",
  "CAPITAL",
  "CASH",
  "CURRENT ASSETS",
  "CURRENT LIABILITIES",
  "DEPOSITS (ASSETS)",
  "DEPOSITS (LIABILITIES)",
  "DUTIES & TAXES",
  "EXPENSES (DIRECT)",
  "EXPENSES (INDIRECT)",
  "FIXED ASSETS",
  "INCOMES (DIRECT)",
];

export function CustomersPage() {
  const [customerList, setCustomerList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // View Mode & Filters
  const [viewMode, setViewMode] = useState<"table" | "grid">("table");
  const [activeTab, setActiveTab] = useState("all"); // 'all', 'customers', 'suppliers', 'karigars'
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("all"); // 'all', 'Active', 'Inactive'
  const [balanceFilter, setBalanceFilter] = useState("all"); // 'all', 'lena', 'dena', 'settled'

  const [invoiceList, setInvoiceList] = useState<any[]>([]);
  const [purchaseList, setPurchaseList] = useState<any[]>([]);
  const [ledgerList, setLedgerList] = useState<any[]>([]);

  // Selected party for Detailed Customer Profile Screen (NULL BY DEFAULT!)
  const [selectedParty, setSelectedParty] = useState<any | null>(null);
  const [profileTab, setProfileTab] = useState("khata"); // 'khata', 'metal', 'invoices', 'payments', 'details'

  // Modals & Drawers
  const [isAccountModalOpen, setIsAccountModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<"ADD" | "EDIT">("ADD");

  const [khataData, setKhataData] = useState<any | null>(null);
  const [khataLoading, setKhataLoading] = useState(false);

  const [isJamaOpen, setIsJamaOpen] = useState(false);
  const [isDiyaOpen, setIsDiyaOpen] = useState(false);
  const [isTxModalOpen, setIsTxModalOpen] = useState(false);
  const [txType, setTxType] = useState("Credit Sale");

  const [isStatementOpen, setIsStatementOpen] = useState(false);
  const [statementData, setStatementData] = useState<any | null>(null);
  const [stmtStartDate, setStmtStartDate] = useState(
    new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString().split("T")[0]
  );
  const [stmtEndDate, setStmtEndDate] = useState(new Date().toISOString().split("T")[0]);

  const [isReportsOpen, setIsReportsOpen] = useState(false);
  const [reportsData, setReportsData] = useState<any | null>(null);
  const [reportTab, setReportTab] = useState("outstanding");

  // Linked Invoice View Modal
  const [isLinkedInvoiceOpen, setIsLinkedInvoiceOpen] = useState(false);
  const [selectedLinkedInvoice, setSelectedLinkedInvoice] = useState<any | null>(null);

  // Voucher Receipt/Print Preview Modal
  const [isVoucherReceiptOpen, setIsVoucherReceiptOpen] = useState(false);
  const [currentReceiptVoucher, setCurrentReceiptVoucher] = useState<any | null>(null);


  // Form State: Add/Edit Party
  const [acNo, setAcNo] = useState("");
  const [name, setName] = useState("");
  const [shopName, setShopName] = useState("");
  const [group, setGroup] = useState("CUSTOMER");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [pincode, setPincode] = useState("");
  const [phone, setPhone] = useState("");
  const [mobile, setMobile] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [email, setEmail] = useState("");
  const [gstin, setGstin] = useState("");
  const [pan, setPan] = useState("");
  const [status, setStatus] = useState<"Active" | "Inactive">("Active");
  const [creditLimit, setCreditLimit] = useState("");
  const [paymentTerms, setPaymentTerms] = useState("");
  const [notes, setNotes] = useState("");

  // Opening Balance State
  const [openingAmount, setOpeningAmount] = useState("0");
  const [openingType, setOpeningType] = useState<"Receivable" | "Payable">("Receivable");
  const [balDate, setBalDate] = useState(new Date().toISOString().split("T")[0]);

  // Form State: Jama (Receive Payment)
  const [jamaAmount, setJamaAmount] = useState("");
  const [jamaDate, setJamaDate] = useState(new Date().toISOString().split("T")[0]);
  const [jamaMode, setJamaMode] = useState("UPI / Bank Transfer");
  const [jamaRef, setJamaRef] = useState("");
  const [jamaNotes, setJamaNotes] = useState("");

  // Form State: Diya (Make Payment)
  const [diyaAmount, setDiyaAmount] = useState("");
  const [diyaDate, setDiyaDate] = useState(new Date().toISOString().split("T")[0]);
  const [diyaMode, setDiyaMode] = useState("Bank Transfer / RTGS");
  const [diyaRef, setDiyaRef] = useState("");
  const [diyaNotes, setDiyaNotes] = useState("");

  // Form State: Business Transactions
  const [txAmount, setTxAmount] = useState("");
  const [txDate, setTxDate] = useState(new Date().toISOString().split("T")[0]);
  const [txParticulars, setTxParticulars] = useState("");
  const [txInvoiceNo, setTxInvoiceNo] = useState("");
  const [txNotes, setTxNotes] = useState("");

  // Gold Khata Modals & Form State
  const [isGoldJamaOpen, setIsGoldJamaOpen] = useState(false);
  const [isGoldDiyaOpen, setIsGoldDiyaOpen] = useState(false);
  const [isBhaavKaatOpen, setIsBhaavKaatOpen] = useState(false);

  // Professional Dual-Mode Payment Settlement Modal (Amount vs Metal)
  const [isSettlementModalOpen, setIsSettlementModalOpen] = useState(false);
  const [settlementMode, setSettlementMode] = useState<"AMOUNT" | "METAL">("AMOUNT");
  const [settlementDate, setSettlementDate] = useState(new Date().toISOString().split("T")[0]);
  const [settlementPayMode, setSettlementPayMode] = useState("Cash");
  const [settlementRef, setSettlementRef] = useState("");
  const [settlementNotes, setSettlementNotes] = useState("");
  const [settlementLoading, setSettlementLoading] = useState(false);

  // AMOUNT Mode state
  const [payAmount, setPayAmount] = useState("");
  const [amountSettlementType, setAmountSettlementType] = useState<"AMOUNT_AND_GOLD" | "AMOUNT_ONLY">("AMOUNT_AND_GOLD");
  const [amountGoldRate, setAmountGoldRate] = useState("9000");
  const [amountGoldWeight, setAmountGoldWeight] = useState("");

  // METAL Mode state
  const [metalChoice, setMetalChoice] = useState<"Gold" | "Silver">("Gold");
  const [metalGrossWeight, setMetalGrossWeight] = useState("");
  const [metalTouchPercent, setMetalTouchPercent] = useState("100");
  const [metalSettlementType, setMetalSettlementType] = useState<"METAL_ONLY" | "METAL_AND_CASH">("METAL_ONLY");
  const [metalCashRate, setMetalCashRate] = useState("9000");

  // Computed values for Amount Mode
  const numPayAmount = Number(payAmount) || 0;
  const numAmountRate = Number(amountGoldRate) || 0;
  const computedEquivalentGold = useMemo(() => {
    if (amountGoldWeight && Number(amountGoldWeight) > 0) return Number(amountGoldWeight);
    if (numPayAmount > 0 && numAmountRate > 0) {
      return Math.round((numPayAmount / numAmountRate) * 1000) / 1000;
    }
    return 0;
  }, [numPayAmount, numAmountRate, amountGoldWeight]);

  // Computed values for Metal Mode
  const numMetalGross = Number(metalGrossWeight) || 0;
  const numMetalTouch = Number(metalTouchPercent) || 100;
  const computedMetalFine = useMemo(() => {
    return Math.round(((numMetalGross * numMetalTouch) / 100) * 1000) / 1000;
  }, [numMetalGross, numMetalTouch]);
  const numMetalRate = Number(metalCashRate) || 0;
  const computedMetalCashValue = useMemo(() => {
    if (computedMetalFine > 0 && numMetalRate > 0) {
      return Math.round(computedMetalFine * numMetalRate * 100) / 100;
    }
    return 0;
  }, [computedMetalFine, numMetalRate]);

  // Live Projected Balances
  const currentPartyCash = Number(selectedParty?.outstanding || 0);
  const currentPartyGold = Number(selectedParty?.goldBalance || 0);
  const currentPartySilver = Number(selectedParty?.silverBalance || 0);

  // Silver Khata Modals & Form State
  const [isSilverJamaOpen, setIsSilverJamaOpen] = useState(false);
  const [isSilverDiyaOpen, setIsSilverDiyaOpen] = useState(false);
  const [silverJamaGross, setSilverJamaGross] = useState("");
  const [silverJamaPurity, setSilverJamaPurity] = useState("100");
  const [silverJamaParticulars, setSilverJamaParticulars] = useState("Fine Silver Deposit / Silver Received");
  const [silverJamaDate, setSilverJamaDate] = useState(new Date().toISOString().split("T")[0]);
  const [silverJamaNotes, setSilverJamaNotes] = useState("");

  const [silverDiyaGross, setSilverDiyaGross] = useState("");
  const [silverDiyaPurity, setSilverDiyaPurity] = useState("100");
  const [silverDiyaParticulars, setSilverDiyaParticulars] = useState("Fine Silver Issued / Udhar");
  const [silverDiyaDate, setSilverDiyaDate] = useState(new Date().toISOString().split("T")[0]);
  const [silverDiyaNotes, setSilverDiyaNotes] = useState("");

  // Mixed Settlement State
  const [isMixedSettlementOpen, setIsMixedSettlementOpen] = useState(false);
  const [mixedCashAmount, setMixedCashAmount] = useState("");
  const [mixedPaymentMode, setMixedPaymentMode] = useState("Cash");
  const [mixedRefNo, setMixedRefNo] = useState("");
  const [mixedGoldGross, setMixedGoldGross] = useState("");
  const [mixedGoldPurity, setMixedGoldPurity] = useState("100");
  const [mixedGoldRate, setMixedGoldRate] = useState("9000");
  const [mixedSilverGross, setMixedSilverGross] = useState("");
  const [mixedSilverPurity, setMixedSilverPurity] = useState("100");
  const [mixedSilverRate, setMixedSilverRate] = useState("95");
  const [mixedDate, setMixedDate] = useState(new Date().toISOString().split("T")[0]);
  const [mixedNotes, setMixedNotes] = useState("");
  const [mixedLoading, setMixedLoading] = useState(false);

  // Reversal Action Modal State
  const [isReverseModalOpen, setIsReverseModalOpen] = useState(false);
  const [entryToReverse, setEntryToReverse] = useState<any | null>(null);
  const [reversalReason, setReversalReason] = useState("");
  const [reversalLoading, setReversalLoading] = useState(false);

  // Bhav Kaat Metal Selection
  const [bhaavMetalType, setBhaavMetalType] = useState<"Gold" | "Silver">("Gold");

  const projectedCashDeduction = useMemo(() => {
    if (settlementMode === "AMOUNT") return numPayAmount;
    return 0;
  }, [settlementMode, numPayAmount]);

  const projectedGoldDeduction = useMemo(() => {
    if (settlementMode === "METAL" && metalChoice === "Gold") return computedMetalFine;
    return 0;
  }, [settlementMode, metalChoice, computedMetalFine]);

  const projectedSilverDeduction = useMemo(() => {
    if (settlementMode === "METAL" && metalChoice === "Silver") return computedMetalFine;
    return 0;
  }, [settlementMode, metalChoice, computedMetalFine]);

  const projectedNewCash = Math.round((currentPartyCash - projectedCashDeduction) * 100) / 100;
  const projectedNewGold = Math.round((currentPartyGold - projectedGoldDeduction) * 1000) / 1000;
  const projectedNewSilver = Math.round((currentPartySilver - projectedSilverDeduction) * 1000) / 1000;

  // Form State: Gold Jama (Metal Deposit)
  const [goldJamaGross, setGoldJamaGross] = useState("");
  const [goldJamaPurity, setGoldJamaPurity] = useState("100");
  const [goldJamaParticulars, setGoldJamaParticulars] = useState("Raw Gold Deposit / Fine Gold Received");
  const [goldJamaDate, setGoldJamaDate] = useState(new Date().toISOString().split("T")[0]);
  const [goldJamaNotes, setGoldJamaNotes] = useState("");

  // Form State: Gold Diya (Metal Issue)
  const [goldDiyaGross, setGoldDiyaGross] = useState("");
  const [goldDiyaPurity, setGoldDiyaPurity] = useState("100");
  const [goldDiyaParticulars, setGoldDiyaParticulars] = useState("Fine Gold Issued / Metal Advance Given");
  const [goldDiyaDate, setGoldDiyaDate] = useState(new Date().toISOString().split("T")[0]);
  const [goldDiyaNotes, setGoldDiyaNotes] = useState("");

  // Form State: Bhaav Kaat (Rate Cut Gold <-> Cash)
  const [bhaavCashAmount, setBhaavCashAmount] = useState("");
  const [bhaavFineWeight, setBhaavFineWeight] = useState("");
  const [bhaavRatePerGram, setBhaavRatePerGram] = useState("7200");
  const [bhaavConversionType, setBhaavConversionType] = useState<"GoldToCash" | "CashToGold">("CashToGold");
  const [bhaavDate, setBhaavDate] = useState(new Date().toISOString().split("T")[0]);
  const [bhaavNotes, setBhaavNotes] = useState("");

  // Inventory Stock Lots & Give Gold Item Modal
  const [inventoryLots, setInventoryLots] = useState<any[]>([]);
  const [isGiveGoldItemOpen, setIsGiveGoldItemOpen] = useState(false);
  const [selectedLotId, setSelectedLotId] = useState("CUSTOM");

  // Detailed Gold Item Specification Viewer Modal
  const [isGoldItemDetailsOpen, setIsGoldItemDetailsOpen] = useState(false);
  const [selectedGoldItemVoucher, setSelectedGoldItemVoucher] = useState<any | null>(null);

  // Form State: Give Gold Item
  const [itemBarcode, setItemBarcode] = useState("");
  const [itemName, setItemName] = useState("");
  const [itemCategory, setItemCategory] = useState("Gold Jewellery");
  const [itemSubCategory, setItemSubCategory] = useState("Necklace");
  const [itemDesignNo, setItemDesignNo] = useState("");
  const [itemMetal, setItemMetal] = useState("Gold");
  const [itemPurity, setItemPurity] = useState("22K (916)");
  const [itemTunch, setItemTunch] = useState("91.6");
  const [itemWstg, setItemWstg] = useState("2.5");
  const [itemGrossWeight, setItemGrossWeight] = useState("");
  const [itemStoneWeight, setItemStoneWeight] = useState("0");
  const [itemNetWeight, setItemNetWeight] = useState("");
  const [itemRatePerGram, setItemRatePerGram] = useState("7200");
  const [itemMakingCharge, setItemMakingCharge] = useState("450");
  const [itemMakingChargeType, setItemMakingChargeType] = useState<"Per Gram" | "Per Piece" | "Percentage" | "Flat">("Per Gram");
  const [itemOtherCharges, setItemOtherCharges] = useState("0");
  const [itemAccountingMode, setItemAccountingMode] = useState<"Cash" | "Gold" | "Both">("Cash");
  const [itemDeductInventory, setItemDeductInventory] = useState(true);
  const [itemDate, setItemDate] = useState(new Date().toISOString().split("T")[0]);

  // 15-Item Ledger Pagination State
  const LEDGER_PAGE_SIZE = 15;
  const [khataPage, setKhataPage] = useState(1);
  const [metalPage, setMetalPage] = useState(1);
  const [invoicesPage, setInvoicesPage] = useState(1);
  const [itemNotes, setItemNotes] = useState("");

  const location = useLocation();

  const loadData = async () => {
    setLoading(true);
    const [custData, invData, purData, ledData, lotsData] = await Promise.all([
      getCustomersApi(),
      getInvoicesApi(),
      getPurchaseOrdersApi(),
      getLedgerEntriesApi(),
      getLotsApi(),
    ]);
    const customers = custData || [];
    setCustomerList(customers);
    setInvoiceList(invData || []);
    setPurchaseList(purData || []);
    setLedgerList(ledData || []);
    setInventoryLots(lotsData || []);

    if (selectedParty) {
      const refreshed = customers.find(
        (c: any) => (c._id || c.code) === (selectedParty._id || selectedParty.code)
      );
      if (refreshed) setSelectedParty(refreshed);
    }
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    const handleCustomOpen = (e: any) => {
      if (e.detail === "new_customer") {
        handleOpenAddModal("CUSTOMER");
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Enter" || e.key === "Insert") {
        const activeModal = document.querySelector('[role="dialog"]');
        if (!activeModal) {
          if (e.target && (e.target as HTMLElement).tagName === "TEXTAREA") return;
          e.preventDefault();
          handleOpenAddModal("CUSTOMER");
        }
      }
    };
    window.addEventListener("open-app-form", handleCustomOpen);
    window.addEventListener("keydown", handleKeyDown);

    if (location.search.includes("new=1")) {
      handleOpenAddModal("CUSTOMER");
    }
    return () => {
      window.removeEventListener("open-app-form", handleCustomOpen);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [location.search]);

  // Load Khata Ledger when selecting party for detailed profile
  const handleOpenPartyProfile = async (party: any) => {
    if (!party) return;
    setKhataLoading(true);
    setKhataPage(1);
    setMetalPage(1);
    setInvoicesPage(1);
    setSelectedParty(party);
    try {
      const [res, freshInvs] = await Promise.all([
        getCustomerKhataApi(party.name, party._id),
        getInvoicesApi(),
      ]);
      setKhataData(res);
      if (freshInvs) setInvoiceList(freshInvs);
      if (res) {
        setSelectedParty((prev: any) => ({
          ...prev,
          outstanding: res.netOutstanding !== undefined ? res.netOutstanding : prev?.outstanding,
          goldBalance: res.netGoldBalance !== undefined ? res.netGoldBalance : prev?.goldBalance,
          silverBalance: res.netSilverBalance !== undefined ? res.netSilverBalance : prev?.silverBalance,
        }));
      }
    } catch (err) {
      toast.error("Failed to load party Khata ledger");
    } finally {
      setKhataLoading(false);
    }
  };

  // Generate Statement
  const handleGenerateStatement = async (party = selectedParty) => {
    if (!party) return;
    try {
      const res = await getCustomerStatementApi(party.name, party._id, stmtStartDate, stmtEndDate);
      setStatementData(res);
      setIsStatementOpen(true);
    } catch (err) {
      toast.error("Failed to generate customer statement");
    }
  };

  // Open Reports Hub
  const handleOpenReports = async () => {
    try {
      const res = await getCustomerReportsApi();
      setReportsData(res);
      setIsReportsOpen(true);
    } catch (err) {
      toast.error("Failed to load financial reports");
    }
  };

  // Open Add Party Modal
  const handleOpenAddModal = (defaultGroup: string = "CUSTOMER") => {
    setModalMode("ADD");
    setName("");
    setShopName("");
    setGroup(defaultGroup);
    const nextNo = String(1001 + customerList.length);
    setAcNo(nextNo);
    setAddress("");
    setCity("");
    setState("");
    setPincode("");
    setPhone("");
    setMobile("");
    setWhatsapp("");
    setEmail("");
    setGstin("");
    setPan("");
    setStatus("Active");
    setPaymentTerms("");
    setNotes("");

    setOpeningAmount("0");
    setOpeningType("Receivable");
    setBalDate(new Date().toISOString().split("T")[0]);

    setIsAccountModalOpen(true);
  };

  // Open Edit Party Modal
  const handleOpenEditModal = (party: any) => {
    setModalMode("EDIT");
    setSelectedParty(party);
    setName(party.name || "");
    setShopName(party.shopName || "");
    setGroup(party.group || "CUSTOMER");
    setAcNo(party.acNo || party.code || "1001");
    setAddress(party.address || "");
    setCity(party.city || "");
    setState(party.state || "");
    setPincode(party.pincode || "");
    setPhone(party.phone || "");
    setMobile(party.mobile || party.phone || "");
    setWhatsapp(party.whatsapp || party.phone || "");
    setEmail(party.email || "");
    setGstin(party.gstin || "");
    setPan(party.pan || "");
    setStatus(party.status || "Active");
    setCreditLimit(String(party.creditLimit || 500000));
    setPaymentTerms(String(party.paymentTerms || 30));
    setNotes(party.notes || "");

    const op = party.openingBalance || {};
    const amt = op.amount || party.outstanding || 0;
    setOpeningAmount(String(Math.abs(amt)));
    setOpeningType(amt >= 0 ? "Receivable" : "Payable");
    setBalDate(op.balDate || new Date().toISOString().split("T")[0]);

    setIsAccountModalOpen(true);
  };

  // Save Party Account Master
  const handleSaveAccountMaster = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error("Please enter Customer / Party Name");
      return;
    }

    const opAmtVal = Number(openingAmount) || 0;

    const partyPayload = {
      code: acNo ? `AC-${acNo}` : getNextCustomerCode(customerList),
      acNo: acNo || "1001",
      name: name.trim(),
      shopName: shopName.trim(),
      type: "Customer",
      group: "CUSTOMER",
      city: city || "",
      state: state || "",
      pincode: pincode,
      address: address,
      phone: phone || mobile,
      mobile: mobile || phone,
      whatsapp: whatsapp || mobile || phone,
      email: email,
      gstin: gstin,
      pan: pan,
      status: status,
      creditLimit: Number(creditLimit) || 500000,
      paymentTerms: Number(paymentTerms) || 30,
      notes: notes,
      openingBalanceType: openingType,
      openingBalance: {
        amount: opAmtVal,
        amountType: openingType === "Receivable" ? "Dr" : "Cr",
        balDate: balDate,
      },
    };

    try {
      if (modalMode === "EDIT" && selectedParty) {
        const id = selectedParty._id || selectedParty.code;
        await updateCustomerApi(id, partyPayload);
        toast.success(`Customer profile "${name}" updated successfully!`);
      } else {
        const saved = await createCustomerApi(partyPayload);
        toast.success(`Customer profile "${name}" (${group}) created successfully!`);
      }
      await loadData();
      setIsAccountModalOpen(false);
    } catch (err: any) {
      toast.error(err?.message || "Failed to save customer profile");
    }
  };

  // Delete Party Account Master
  const handleDeleteParty = async (party: any) => {
    if (!confirm(`Are you sure you want to delete Customer Profile "${party.name}"?`)) return;
    const id = party._id || party.code;
    await deleteCustomerApi(id);
    toast.success(`Customer profile "${party.name}" deleted successfully`);
    if (selectedParty && (selectedParty._id || selectedParty.code) === id) {
      setSelectedParty(null);
    }
    await loadData();
  };

  // Submit Jama (Receive Payment) Voucher
  const handleSaveJamaVoucher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedParty || !jamaAmount || Number(jamaAmount) <= 0) {
      toast.error("Please enter a valid payment amount");
      return;
    }

    try {
      const res = await createJamaVoucherApi({
        partyName: selectedParty.name,
        partyId: selectedParty._id,
        amount: Number(jamaAmount),
        date: jamaDate,
        paymentMode: jamaMode,
        referenceNo: jamaRef,
        notes: jamaNotes,
        createdBy: "Wholesale Manager",
      });

      toast.success(`Jama Receipt Voucher #${res.voucher?.voucher} created!`);
      setCurrentReceiptVoucher(res.voucher);
      setIsJamaOpen(false);
      setJamaAmount("");
      setJamaRef("");
      setJamaNotes("");
      setIsVoucherReceiptOpen(true);
      await loadData();
      if (selectedParty) handleOpenPartyProfile(selectedParty);
    } catch (err: any) {
      toast.error(err?.message || "Failed to save Jama receipt voucher");
    }
  };

  // Submit Diya (Make Payment) Voucher
  const handleSaveDiyaVoucher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedParty || !diyaAmount || Number(diyaAmount) <= 0) {
      toast.error("Please enter a valid payment amount");
      return;
    }

    try {
      const res = await createDiyaVoucherApi({
        partyName: selectedParty.name,
        partyId: selectedParty._id,
        amount: Number(diyaAmount),
        date: diyaDate,
        paymentMode: diyaMode,
        referenceNo: diyaRef,
        notes: diyaNotes,
        createdBy: "Wholesale Manager",
      });

      toast.success(`Diya Payment Voucher #${res.voucher?.voucher} created!`);
      setCurrentReceiptVoucher(res.voucher);
      setIsDiyaOpen(false);
      setDiyaAmount("");
      setDiyaRef("");
      setDiyaNotes("");
      setIsVoucherReceiptOpen(true);
      await loadData();
      if (selectedParty) handleOpenPartyProfile(selectedParty);
    } catch (err: any) {
      toast.error(err?.message || "Failed to save Diya payment voucher");
    }
  };

  // Submit General Business Transaction Voucher
  const handleSaveTransactionVoucher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedParty || !txAmount || Number(txAmount) <= 0) {
      toast.error("Please enter valid transaction amount");
      return;
    }

    try {
      const res = await createTransactionVoucherApi({
        partyName: selectedParty.name,
        partyId: selectedParty._id,
        voucherType: txType,
        amount: Number(txAmount),
        date: txDate,
        particulars: txParticulars || `${txType} Transaction`,
        linkedInvoiceNo: txInvoiceNo,
        notes: txNotes,
        createdBy: "Wholesale Manager",
      });

      toast.success(`${txType} Voucher #${res.voucher || res.vno} recorded!`);
      setIsTxModalOpen(false);
      setTxAmount("");
      setTxParticulars("");
      setTxInvoiceNo("");
      setTxNotes("");
      await loadData();
      if (selectedParty) handleOpenPartyProfile(selectedParty);
    } catch (err: any) {
      toast.error(err?.message || "Failed to save transaction voucher");
    }
  };

  // Submit Gold Jama (Receive Metal) Voucher
  const handleSaveGoldJamaVoucher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedParty || !goldJamaGross || Number(goldJamaGross) <= 0) {
      toast.error("Please enter valid gold gross weight");
      return;
    }

    try {
      const gross = Number(goldJamaGross);
      const pur = Number(goldJamaPurity) || 100;
      const res = await createGoldJamaVoucherApi({
        partyName: selectedParty.name,
        partyId: selectedParty._id,
        grossWeight: gross,
        purity: pur,
        date: goldJamaDate,
        particulars: goldJamaParticulars || `Gold Jama - ${gross}g @ ${pur}%`,
        notes: goldJamaNotes,
        createdBy: "Wholesale Manager",
      });

      toast.success(res?.message || "Gold Jama voucher recorded successfully!");
      setIsGoldJamaOpen(false);
      setGoldJamaGross("");
      setGoldJamaPurity("100");
      setGoldJamaNotes("");
      await loadData();
      if (selectedParty) handleOpenPartyProfile(selectedParty);
    } catch (err: any) {
      toast.error(err?.message || "Failed to save Gold Jama voucher");
    }
  };

  // Submit Gold Diya (Issue Metal) Voucher
  const handleSaveGoldDiyaVoucher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedParty || !goldDiyaGross || Number(goldDiyaGross) <= 0) {
      toast.error("Please enter valid gold gross weight");
      return;
    }

    try {
      const gross = Number(goldDiyaGross);
      const pur = Number(goldDiyaPurity) || 100;
      const res = await createGoldDiyaVoucherApi({
        partyName: selectedParty.name,
        partyId: selectedParty._id,
        grossWeight: gross,
        purity: pur,
        date: goldDiyaDate,
        particulars: goldDiyaParticulars || `Gold Diya - ${gross}g @ ${pur}%`,
        notes: goldDiyaNotes,
        createdBy: "Wholesale Manager",
      });

      toast.success(res?.message || "Gold Diya voucher recorded successfully!");
      setIsGoldDiyaOpen(false);
      setGoldDiyaGross("");
      setGoldDiyaPurity("100");
      setGoldDiyaNotes("");
      await loadData();
      if (selectedParty) handleOpenPartyProfile(selectedParty);
    } catch (err: any) {
      toast.error(err?.message || "Failed to save Gold Diya voucher");
    }
  };

  // Open & intelligently initialize Bhaav Kaat Modal based on party's active balances
  const handleOpenBhaavKaatModal = () => {
    if (!selectedParty) return;
    const dueCash = Number(selectedParty.outstanding || 0);
    const dueGold = Number(selectedParty.goldBalance || 0);
    const rate = 7200;
    setBhaavRatePerGram(String(rate));
    setBhaavNotes("");
    setBhaavDate(new Date().toISOString().split("T")[0]);

    if (dueCash > 0 && dueGold <= 0) {
      setBhaavConversionType("CashToGold");
      setBhaavCashAmount(String(dueCash));
      setBhaavFineWeight((dueCash / rate).toFixed(3));
    } else if (dueGold > 0 && dueCash <= 0) {
      setBhaavConversionType("GoldToCash");
      setBhaavFineWeight(String(dueGold));
      setBhaavCashAmount((dueGold * rate).toFixed(2));
    } else {
      setBhaavConversionType("CashToGold");
      setBhaavCashAmount(dueCash > 0 ? String(dueCash) : "");
      setBhaavFineWeight(dueCash > 0 ? (dueCash / rate).toFixed(3) : "");
    }
    setIsBhaavKaatOpen(true);
  };

  // Submit Bhaav Kaat (Metal Rate Cut) Voucher
  const handleSaveBhaavKaatVoucher = async (e: React.FormEvent) => {
    e.preventDefault();
    const rate = Number(bhaavRatePerGram);
    if (!rate || rate <= 0) {
      toast.error("Please enter a valid rate per gram");
      return;
    }

    let fine = Number(bhaavFineWeight);
    if (bhaavConversionType === "CashToGold") {
      const cashAmt = Number(bhaavCashAmount);
      if ((!fine || fine <= 0) && cashAmt > 0) {
        fine = Math.round((cashAmt / rate) * 1000) / 1000;
      }
    }

    if (!selectedParty || !fine || fine <= 0) {
      toast.error(bhaavConversionType === "CashToGold" ? "Please enter valid cash amount to convert" : "Please enter fine weight and rate per gram");
      return;
    }

    // Available metal balance check (for Gold -> Cash)
    if (bhaavConversionType === "GoldToCash" && bhaavMetalType === "Gold") {
      const avail = Number(selectedParty?.goldBalance || 0);
      if (avail > 0 && fine > avail) {
        toast.warning(`Notice: Fine gold balance is ${avail}g, requested ${fine}g`);
      }
    } else if (bhaavConversionType === "GoldToCash" && bhaavMetalType === "Silver") {
      const avail = Number(selectedParty?.silverBalance || 0);
      if (avail > 0 && fine > avail) {
        toast.warning(`Notice: Fine silver balance is ${avail}g, requested ${fine}g`);
      }
    }

    try {
      const res = await createBhaavKaatVoucherApi({
        partyName: selectedParty.name,
        partyId: selectedParty._id,
        metalType: bhaavMetalType,
        fineWeight: fine,
        ratePerGram: rate,
        conversionType: bhaavConversionType,
        date: bhaavDate,
        notes: bhaavNotes,
        createdBy: "Wholesale Manager",
      });

      toast.success(res?.message || `Bhav Kaat voucher recorded for ${fine}g @ ₹${rate}/g`);
      setIsBhaavKaatOpen(false);
      setBhaavFineWeight("");
      setBhaavCashAmount("");
      setBhaavNotes("");
      await loadData();
      if (selectedParty) handleOpenPartyProfile(selectedParty);
    } catch (err: any) {
      toast.error(err?.message || "Failed to save Bhav Kaat voucher");
    }
  };

  // Submit Silver Jama Voucher
  const handleSaveSilverJamaVoucher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedParty || !silverJamaGross || Number(silverJamaGross) <= 0) {
      toast.error("Please enter valid silver gross weight");
      return;
    }

    try {
      const gross = Number(silverJamaGross);
      const touch = Number(silverJamaPurity) || 100;
      const fine = Math.round(((gross * touch) / 100) * 1000) / 1000;

      const res = await createSilverJamaVoucherApi({
        partyName: selectedParty.name,
        partyId: selectedParty._id,
        grossWeight: gross,
        purity: touch,
        fineWeight: fine,
        date: silverJamaDate,
        notes: silverJamaNotes || silverJamaParticulars,
        createdBy: "Wholesale Manager",
      });

      toast.success(res?.message || `Fine Silver Jama of ${fine}g recorded successfully`);
      setIsSilverJamaOpen(false);
      setSilverJamaGross("");
      setSilverJamaNotes("");
      await loadData();
      if (selectedParty) handleOpenPartyProfile(selectedParty);
    } catch (err: any) {
      toast.error(err?.message || "Failed to save Silver Jama voucher");
    }
  };

  // Submit Silver Diya Voucher
  const handleSaveSilverDiyaVoucher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedParty || !silverDiyaGross || Number(silverDiyaGross) <= 0) {
      toast.error("Please enter valid silver gross weight");
      return;
    }

    try {
      const gross = Number(silverDiyaGross);
      const touch = Number(silverDiyaPurity) || 100;
      const fine = Math.round(((gross * touch) / 100) * 1000) / 1000;

      const res = await createSilverDiyaVoucherApi({
        partyName: selectedParty.name,
        partyId: selectedParty._id,
        grossWeight: gross,
        purity: touch,
        fineWeight: fine,
        date: silverDiyaDate,
        notes: silverDiyaNotes || silverDiyaParticulars,
        createdBy: "Wholesale Manager",
      });

      toast.success(res?.message || `Fine Silver Diya of ${fine}g recorded successfully`);
      setIsSilverDiyaOpen(false);
      setSilverDiyaGross("");
      setSilverDiyaNotes("");
      await loadData();
      if (selectedParty) handleOpenPartyProfile(selectedParty);
    } catch (err: any) {
      toast.error(err?.message || "Failed to save Silver Diya voucher");
    }
  };

  // Submit Mixed Settlement Voucher
  const handleSaveMixedSettlement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedParty) return;

    const cash = Number(mixedCashAmount) || 0;
    const gGross = Number(mixedGoldGross) || 0;
    const sGross = Number(mixedSilverGross) || 0;

    if (cash <= 0 && gGross <= 0 && sGross <= 0) {
      toast.error("Please enter at least one component (Cash, Gold, or Silver)");
      return;
    }

    setMixedLoading(true);
    try {
      const res = await createMixedSettlementVoucherApi({
        partyName: selectedParty.name,
        partyId: selectedParty._id,
        date: mixedDate,
        notes: mixedNotes,
        cashAmount: cash,
        paymentMode: mixedPaymentMode,
        referenceNo: mixedRefNo,
        goldGrossWeight: gGross,
        goldPurity: Number(mixedGoldPurity) || 100,
        goldRate: Number(mixedGoldRate) || 0,
        silverGrossWeight: sGross,
        silverPurity: Number(mixedSilverPurity) || 100,
        silverRate: Number(mixedSilverRate) || 0,
        createdBy: "Wholesale Manager",
      });

      toast.success(res?.message || "Mixed Settlement recorded successfully!");
      setIsMixedSettlementOpen(false);
      setMixedCashAmount("");
      setMixedGoldGross("");
      setMixedSilverGross("");
      setMixedNotes("");
      setMixedRefNo("");
      await loadData();
      if (selectedParty) handleOpenPartyProfile(selectedParty);
    } catch (err: any) {
      toast.error(err?.message || "Failed to process mixed settlement");
    } finally {
      setMixedLoading(false);
    }
  };

  // Confirm Reversal Action
  const handleConfirmReversal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!entryToReverse) return;
    setReversalLoading(true);
    try {
      const res = await reverseLedgerEntryApi(
        entryToReverse._id,
        reversalReason || "Cancelled and reversed by user",
        "Wholesale Admin"
      );
      toast.success(res?.message || "Transaction reversed successfully with opposite entry");
      setIsReverseModalOpen(false);
      setEntryToReverse(null);
      setReversalReason("");
      await loadData();
      if (selectedParty) handleOpenPartyProfile(selectedParty);
    } catch (err: any) {
      toast.error(err?.message || "Failed to reverse transaction");
    } finally {
      setReversalLoading(false);
    }
  };

  // Reconcile Customer
  const handleReconcileCustomer = async () => {
    if (!selectedParty?._id) return;
    try {
      const res = await reconcileCustomerApi(selectedParty._id);
      if (res.isReconciled) {
        toast.success(`Khata Reconciled: Ledger balances match cached totals! Cash: ₹${res.ledgerDerivedTotals.cashOutstanding}, Gold: ${res.ledgerDerivedTotals.goldBalance}g, Silver: ${res.ledgerDerivedTotals.silverBalance}g`);
      } else {
        toast.warning(`Reconciliation updated cached totals from actual ledger entries.`);
      }
      await loadData();
      handleOpenPartyProfile(selectedParty);
    } catch (err: any) {
      toast.error("Failed to reconcile customer khata");
    }
  };

  // Open Universal Payment Settlement Modal
  const handleOpenSettlementModal = (initialMode: "AMOUNT" | "METAL" = "AMOUNT") => {
    setSettlementMode(initialMode);
    setSettlementDate(new Date().toISOString().split("T")[0]);
    setPayAmount(selectedParty?.outstanding > 0 ? String(selectedParty.outstanding) : "");
    setAmountGoldRate("9000");
    setAmountGoldWeight("");
    setAmountSettlementType("AMOUNT_AND_GOLD");
    setMetalGrossWeight(selectedParty?.goldBalance > 0 ? String(selectedParty.goldBalance) : "");
    setMetalTouchPercent("100");
    setMetalSettlementType("METAL_ONLY");
    setMetalCashRate("9000");
    setSettlementRef("");
    setSettlementNotes("");
    setIsSettlementModalOpen(true);
  };

  // Submit Universal Payment Settlement Voucher (Amount vs Metal)
  const handleSavePaymentSettlement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedParty) return;

    if (settlementMode === "AMOUNT") {
      if (!numPayAmount || numPayAmount <= 0) {
        toast.error("Please enter a valid payment amount");
        return;
      }
      if (amountSettlementType === "AMOUNT_AND_GOLD" && (!numAmountRate || numAmountRate <= 0)) {
        toast.error("Please enter a valid gold rate per gram for rate cut");
        return;
      }
    } else {
      if (!computedMetalFine || computedMetalFine <= 0) {
        toast.error("Please enter valid metal weight");
        return;
      }
      if (metalSettlementType === "METAL_AND_CASH" && (!numMetalRate || numMetalRate <= 0)) {
        toast.error("Please enter a valid rate per gram to credit cash value");
        return;
      }
    }

    setSettlementLoading(true);
    try {
      const payload = {
        partyName: selectedParty.name,
        partyId: selectedParty._id,
        mode: settlementMode,
        settlementType: settlementMode === "AMOUNT" ? amountSettlementType : metalSettlementType,
        amount: numPayAmount,
        paymentMode: settlementPayMode,
        ratePerGram: settlementMode === "AMOUNT" ? numAmountRate : numMetalRate,
        grossWeight: numMetalGross,
        purity: numMetalTouch,
        fineWeight: settlementMode === "AMOUNT" ? computedEquivalentGold : computedMetalFine,
        metalType: metalChoice,
        date: settlementDate,
        referenceNo: settlementRef,
        notes: settlementNotes,
        createdBy: "Wholesale Manager",
      };

      const res = await createPaymentSettlementApi(payload);
      toast.success(res?.message || "Payment Settlement Voucher recorded successfully!");
      if (res.voucher) {
        setCurrentReceiptVoucher(res.voucher);
        setIsVoucherReceiptOpen(true);
      }
      setIsSettlementModalOpen(false);

      // Reset form fields
      setPayAmount("");
      setSettlementRef("");
      setSettlementNotes("");
      setMetalGrossWeight("");
      setAmountGoldWeight("");

      await loadData();
      if (selectedParty) {
        handleOpenPartyProfile({
          ...selectedParty,
          outstanding: res.newOutstanding !== undefined ? res.newOutstanding : projectedNewCash,
          goldBalance: res.newGoldBalance !== undefined ? res.newGoldBalance : projectedNewGold,
        });
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to process payment settlement voucher");
    } finally {
      setSettlementLoading(false);
    }
  };

  // Handle Auto-Populating Inventory Item Details when selecting an Inventory Lot
  const handleSelectInventoryLot = (lotId: string) => {
    setSelectedLotId(lotId);
    if (lotId === "CUSTOM" || !lotId) {
      setItemBarcode("");
      setItemName("");
      setItemCategory("Gold Jewellery");
      setItemSubCategory("Necklace");
      setItemDesignNo("");
      setItemMetal("Gold");
      setItemPurity("22K (916)");
      setItemTunch("91.6");
      setItemWstg("2.5");
      setItemGrossWeight("");
      setItemStoneWeight("0");
      setItemNetWeight("");
      setItemRatePerGram("7200");
      setItemMakingCharge("450");
      setItemMakingChargeType("Per Gram");
      setItemOtherCharges("0");
      setItemDeductInventory(false);
      return;
    }

    const lot = inventoryLots.find((l) => String(l._id || l.lot) === String(lotId));
    if (lot) {
      setItemBarcode(lot.barcode || lot.lot || "");
      setItemName(lot.itemName || `Item ${lot.lot}`);
      setItemCategory(lot.category || "Gold Jewellery");
      setItemSubCategory(lot.subCategory || "Necklace");
      setItemDesignNo(lot.designNumber || lot.sku || "");
      setItemMetal(lot.metal || "Gold");
      setItemPurity(lot.purity || "22K (916)");
      setItemTunch(String(lot.tunch || 91.6));
      setItemWstg(String(lot.wstg || 0));

      const gross = lot.grossWeight || lot.currentGrossWeight || 0;
      const stone = lot.stoneWeight || lot.lessWeight || 0;
      const net = lot.weight || lot.currentNetWeight || Math.max(0, gross - stone);

      setItemGrossWeight(String(gross));
      setItemStoneWeight(String(stone));
      setItemNetWeight(String(net));
      setItemRatePerGram(String(lot.ratePerGram || 7200));
      setItemMakingCharge(String(lot.makingCharge || lot.labourRate || 450));
      setItemMakingChargeType(lot.makingChargeType || "Per Gram");
      setItemOtherCharges(String(lot.otherCharges || 0));
      setItemDeductInventory(true);
      toast.info(`Loaded inventory specifications for "${lot.itemName || lot.lot}"`);
    }
  };

  // Submit Give Gold Item Voucher
  const handleSaveGiveGoldItemVoucher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedParty || !itemName.trim() || !itemGrossWeight || Number(itemGrossWeight) <= 0) {
      toast.error("Please enter item name and valid gross weight");
      return;
    }

    const gross = Number(itemGrossWeight);
    const stone = Number(itemStoneWeight) || 0;
    const net = Number(itemNetWeight) || Math.max(0, gross - stone);
    const tunch = Number(itemTunch) || 91.6;
    const wstg = Number(itemWstg) || 0;
    const fineWt = Math.round(((net * (tunch + wstg)) / 100) * 1000) / 1000;
    const rate = Number(itemRatePerGram) || 0;
    const metalVal = Math.round(fineWt * rate * 100) / 100;
    const mkCharge = Number(itemMakingCharge) || 0;

    let makingVal = 0;
    if (itemMakingChargeType === "Per Gram") makingVal = Math.round(net * mkCharge * 100) / 100;
    else if (itemMakingChargeType === "Per Piece" || itemMakingChargeType === "Flat") makingVal = mkCharge;
    else if (itemMakingChargeType === "Percentage") makingVal = Math.round(((metalVal * mkCharge) / 100) * 100) / 100;

    const otherVal = Number(itemOtherCharges) || 0;
    const totalItemAmt = metalVal + makingVal + otherVal;

    try {
      const payload = {
        partyName: selectedParty.name,
        partyId: selectedParty._id,
        inventoryLotId: itemDeductInventory && selectedLotId !== "CUSTOM" ? selectedLotId : undefined,
        accountingMode: itemAccountingMode,
        date: itemDate,
        notes: itemNotes,
        createdBy: "Wholesale Manager",
        itemDetails: {
          lotId: selectedLotId !== "CUSTOM" ? selectedLotId : undefined,
          barcode: itemBarcode,
          itemName: itemName.trim(),
          category: itemCategory,
          subCategory: itemSubCategory,
          designNumber: itemDesignNo,
          metal: itemMetal,
          purity: itemPurity,
          tunch,
          wstg,
          grossWeight: gross,
          stoneWeight: stone,
          netWeight: net,
          goldFineWeight: fineWt,
          ratePerGram: rate,
          makingCharge: mkCharge,
          makingChargeType: itemMakingChargeType,
          otherCharges: otherVal,
          metalValue: metalVal,
          makingAmount: makingVal,
          totalAmount: totalItemAmt,
        },
      };

      const res = await createGiveGoldItemVoucherApi(payload);
      toast.success(res?.message || `Gold Item "${itemName}" issued to ${selectedParty.name}!`);

      setIsGiveGoldItemOpen(false);
      setItemName("");
      setItemGrossWeight("");
      setItemNetWeight("");
      setItemNotes("");
      setSelectedLotId("CUSTOM");
      await loadData();
      if (selectedParty) handleOpenPartyProfile(selectedParty);
    } catch (err: any) {
      toast.error(err?.message || "Failed to save Give Gold Item voucher");
    }
  };

  // Open Detailed Gold Item Specifications Viewer Modal
  const handleViewGoldItemDetails = (entry: any) => {
    setSelectedGoldItemVoucher(entry);
    setIsGoldItemDetailsOpen(true);
  };

  // Cancel Ledger Transaction Non-Destructively
  const handleCancelTransaction = async (entry: any) => {
    const reason = prompt(
      `Enter cancellation reason for Voucher ${entry.voucher || entry.vno}:`,
      "Wrong entry recorded"
    );
    if (!reason) return;

    try {
      await cancelLedgerEntryApi(entry._id, reason, "Wholesale Admin");
      toast.success(`Voucher #${entry.voucher || entry.vno} cancelled successfully`);
      await loadData();
      if (selectedParty) handleOpenPartyProfile(selectedParty);
    } catch (err: any) {
      toast.error("Failed to cancel voucher");
    }
  };

  // Permanently delete a ledger entry with instant restocking and software recorrection
  const handleDeleteLedgerEntry = async (entry: any) => {
    const vName = entry.voucher || entry.vno || entry._id;
    const confirm = window.confirm(
      `Kya aap voucher #${vName} ko delete karna chahte hain?\n\n- Isse related sabhi items/lots inventory me RESTOCK ho jayenge.\n- Customer ka cash & metal balance pure software me automatic RECORRECT ho jayega.`
    );
    if (!confirm) return;
    try {
      await deleteLedgerEntryApi(entry._id);
      toast.success(`Voucher #${vName} deleted! Item restocked to inventory & balances recorrected.`);
      await loadData();
      if (selectedParty) handleOpenPartyProfile(selectedParty);
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete voucher");
    }
  };

  // Delete invoice directly from customer profile with instant inventory restock
  const handleDeleteInvoiceFromCustomer = async (inv: any) => {
    const invNo = inv.no || inv.invoiceNo || inv.billNo;
    const invId = inv._id || invNo;
    if (!confirm(`Are you sure you want to delete invoice ${invNo}? This will restock all its items to inventory and update the customer ledger.`)) return;

    try {
      await deleteInvoiceApi(invId);
      toast.success(`Invoice ${invNo} deleted, inventory restocked & customer ledger updated.`);
      await loadData();
      if (selectedParty) {
        handleOpenPartyProfile(selectedParty);
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete invoice");
    }
  };

  // Handle Linked Invoice View
  const handleViewLinkedInvoice = (entry: any) => {
    let inv = invoiceList.find(
      (i) =>
        i._id === entry.linkedInvoiceId ||
        i.no === entry.linkedInvoiceNo ||
        i.invoiceNo === entry.linkedInvoiceNo ||
        (i.no && entry.particulars?.includes(i.no))
    );

    if (!inv) {
      if (!entry.linkedInvoiceNo && !entry.voucher) {
        toast.error("No linked invoice information found.");
        return;
      }
      inv = {
        no: entry.linkedInvoiceNo || entry.voucher || "N/A",
        date: entry.date || new Date().toISOString().split("T")[0],
        partyName: entry.party || selectedParty?.name || "Customer",
        shopName: selectedParty?.shopName || "",
        phone: selectedParty?.phone || selectedParty?.mobile || "",
        gstin: selectedParty?.gstin || "",
        subtotal: entry.debit || entry.credit || 0,
        gst: 0,
        discount: 0,
        total: entry.debit || entry.credit || 0,
        balanceDue: entry.debit || 0,
        status: entry.debit ? "UNPAID" : "PAID",
        items: [],
      };
    }
    setSelectedLinkedInvoice(inv);
    setIsLinkedInvoiceOpen(true);
  };

  // WhatsApp Share Ledger Helper
  const handleShareWhatsAppLedger = (party = selectedParty) => {
    if (!party) return;
    const phoneNum = (party.whatsapp || party.mobile || party.phone || "").replace(/\D/g, "");
    const net = party.outstanding || 0;
    const balText = net > 0 ? `Lena Hai ${inr(net)}` : net < 0 ? `Dena Hai ${inr(Math.abs(net))}` : "SETTLED ₹0";
    const msg = `Namaste ${party.name} ji,\nHere is your JEWELLARIEFY ERP Wholesale Khata Balance update:\nTotal Khata Balance: ${balText}\nThank you!`;
    const url = `https://wa.me/91${phoneNum}?text=${encodeURIComponent(msg)}`;
    window.open(url, "_blank");
  };


  // Filtered Customer Directory
  const filteredParties = useMemo(() => {
    return customerList.filter((c) => {
      const groupUpper = (c.group || "").toUpperCase();
      const typeUpper = (c.type || "").toUpperCase();
      const net = c.outstanding || 0;

      // Exclude Karigar accounts from Customer Khata (Karigars are managed in dedicated Karigar Hub)
      if (groupUpper.includes("KARIGAR") || typeUpper.includes("KARIGAR")) return false;

      if (
        activeTab === "customers" &&
        !groupUpper.includes("CUSTOMER") &&
        !typeUpper.includes("CUSTOMER") &&
        typeUpper !== "WHOLESALER" &&
        typeUpper !== "RETAILER"
      )
        return false;
      if (activeTab === "suppliers" && !groupUpper.includes("SUPPLIER") && !typeUpper.includes("SUPPLIER"))
        return false;

      if (statusFilter !== "all" && c.status !== statusFilter) return false;

      if (balanceFilter === "lena" && net <= 0) return false;
      if (balanceFilter === "dena" && net >= 0) return false;
      if (balanceFilter === "settled" && Math.abs(net) > 0) return false;

      if (q.trim()) {
        const search = q.toLowerCase();
        const match =
          (c.name && c.name.toLowerCase().includes(search)) ||
          (c.shopName && c.shopName.toLowerCase().includes(search)) ||
          (c.phone && c.phone.toLowerCase().includes(search)) ||
          (c.city && c.city.toLowerCase().includes(search)) ||
          (c.group && c.group.toLowerCase().includes(search)) ||
          (c.gstin && c.gstin.toLowerCase().includes(search));
        if (!match) return false;
      }
      return true;
    });
  }, [customerList, activeTab, statusFilter, balanceFilter, q]);

  // Overall Financial Summaries
  const totalCustomerCount = customerList.filter(
    (c) =>
      (c.group || "").includes("CUSTOMER") ||
      c.type === "Customer" ||
      c.type === "Wholesaler" ||
      c.type === "Retailer"
  ).length;
  const totalSupplierCount = customerList.filter(
    (c) => (c.group || "").includes("SUPPLIER") || c.type === "Supplier"
  ).length;

  const totalLenaHai = customerList
    .filter((c) => (c.outstanding || 0) > 0)
    .reduce((s, c) => s + c.outstanding, 0);
  const totalDenaHai = customerList
    .filter((c) => (c.outstanding || 0) < 0)
    .reduce((s, c) => s + Math.abs(c.outstanding), 0);

  return (
    <div className="mx-auto max-w-[1600px] space-y-6">
      {/* Top Header */}
      <PageHeader
        title={selectedParty ? `Customer Profile � ${selectedParty.name}` : "Customer Khata & Party Ledger Management"}
        description={
          selectedParty
            ? `Running Khata ledger, fine metal balances, and Jama/Diya vouchers for ${selectedParty.shopName || selectedParty.name}.`
            : "Wholesale jewellery party accounts, running Khata ledger, Jama/Diya vouchers, and balance settlement."
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {selectedParty ? (
              <>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setSelectedParty(null)}
                  className="gap-1.5 font-bold border-amber-500 text-amber-900 bg-amber-50 hover:bg-amber-100 dark:bg-amber-950 dark:text-amber-200"
                >
                  <ArrowLeft className="size-4" /> Back to Directory
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleOpenReports}
                  className="gap-1.5 font-bold border-slate-300 dark:border-slate-700"
                >
                  <BarChart3 className="size-4" /> Reports & Ageing
                </Button>
              </>
            ) : (
              <>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleOpenReports}
                  className="gap-1.5 font-bold border-slate-300 dark:border-slate-700"
                >
                  <BarChart3 className="size-4" /> Reports & Ageing
                </Button>
                <Button
                  size="sm"
                  onClick={() => handleOpenAddModal("CUSTOMER")}
                  className="gap-1.5 font-bold bg-amber-600 hover:bg-amber-700 text-white shadow-sm"
                >
                  <Plus className="size-4" /> Add Customer Profile
                </Button>
              </>
            )}
          </div>
        }
      />

      {/* KPI Stats Cards (Directory Mode Only) */}
      {!selectedParty && (
        <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Total Customer Accounts"
            value={String(totalCustomerCount)}
            sub="active buyers & wholesale ledgers"
            tone="gold"
            icon={Users}
          />
          <StatCard
            label="Total Lena Hai (Receivable)"
            value={inr(totalLenaHai)}
            sub="dues to collect from customers"
            tone="gold"
            icon={TrendingUp}
          />
          <StatCard
            label="Total Dena Hai (Payable)"
            value={inr(totalDenaHai)}
            sub="advances/dues payable to parties"
            tone="silver"
            icon={Wallet}
          />
          <StatCard
            label="Net Wholesale Outstanding"
            value={inr(Math.abs(totalLenaHai - totalDenaHai))}
            sub={totalLenaHai >= totalDenaHai ? "Net Receivable (Lena)" : "Net Payable (Dena)"}
            tone="gold"
            icon={Scale}
          />
        </div>
      )}

      {/* ========================================================================= */}
      {/* SCREEN VIEW 1: MAIN CUSTOMER DIRECTORY (WHEN NO PARTY IS SELECTED)        */}
      {/* ========================================================================= */}
      {!selectedParty ? (
        <Panel
          title="Customer & Party Directory"
          action={
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant={viewMode === "table" ? "default" : "outline"}
                className="h-8 text-xs font-bold gap-1"
                onClick={() => setViewMode("table")}
              >
                <FileText className="size-3.5" /> Table View
              </Button>
              <Button
                size="sm"
                variant={viewMode === "grid" ? "default" : "outline"}
                className="h-8 text-xs font-bold gap-1"
                onClick={() => setViewMode("grid")}
              >
                <LayoutGrid className="size-3.5" /> Grid Cards
              </Button>
            </div>
          }
        >
          {/* Filters Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="relative w-full sm:w-80">
              <Search className="size-4 absolute left-3 top-2.5 text-muted-foreground" />
              <Input
                placeholder="Search name, shop, phone, city, GSTIN..."
                value={q}
                onChange={(e) => setQ(e.target.value)}
                className="pl-9 h-9 text-xs bg-background border-border/80 focus-visible:ring-amber-500"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Select value={activeTab} onValueChange={setActiveTab}>
                <SelectTrigger className="h-9 text-xs font-semibold bg-background w-36">
                  <SelectValue placeholder="Group" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Groups ({customerList.length})</SelectItem>
                  <SelectItem value="customers">Customers ({totalCustomerCount})</SelectItem>
                  <SelectItem value="suppliers">Suppliers ({totalSupplierCount})</SelectItem>
                </SelectContent>
              </Select>

              <Select value={balanceFilter} onValueChange={setBalanceFilter}>
                <SelectTrigger className="h-9 text-xs font-semibold bg-background w-40">
                  <SelectValue placeholder="Balance Type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Balances</SelectItem>
                  <SelectItem value="lena">Lena Hai (Receivable)</SelectItem>
                  <SelectItem value="dena">Dena Hai (Payable)</SelectItem>
                  <SelectItem value="settled">Settled (₹0)</SelectItem>
                </SelectContent>
              </Select>

              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="h-9 text-xs font-semibold bg-background w-32">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="Active">Active</SelectItem>
                  <SelectItem value="Inactive">Inactive</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Directory Content */}
          {viewMode === "table" ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-12 text-center">S.No</TableHead>
                  <TableHead>Customer / Party Name & Shop</TableHead>
                  <TableHead>Code & City</TableHead>
                  <TableHead>Contact & GSTIN</TableHead>
                  <TableHead className="text-right">Running Balance (Dr/Cr)</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredParties.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-12 text-muted-foreground">
                      No customer accounts found matching selected filters. Click <strong>"+ Add Customer Profile"</strong>.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredParties.map((party, idx) => {
                    const net = party.outstanding || 0;
                    const isSupplier = (party.group || "").includes("SUPPLIER");
                    const balLabel = net > 0 ? "Lena Hai" : net < 0 ? "Dena Hai" : "Settled";
                    const balClass =
                      net > 0
                        ? "text-amber-700 bg-amber-50 border-amber-300 dark:bg-amber-950 dark:text-amber-300 font-black"
                        : net < 0
                        ? "text-emerald-700 bg-emerald-50 border-emerald-300 font-black"
                        : "text-slate-600 bg-slate-100 border-slate-300 font-bold";

                    return (
                      <TableRow key={party._id || party.code} className="hover:bg-muted/40 transition-colors">
                        <TableCell className="num font-bold text-center text-xs">{idx + 1}</TableCell>
                        <TableCell>
                          <div className="flex flex-col">
                            <span className="font-extrabold text-foreground text-xs flex items-center gap-1.5">
                              {party.name}
                              {isSupplier ? (
                                <Badge className="bg-amber-100 text-amber-800 border-amber-300 text-[10px]">
                                  SUPPLIER
                                </Badge>
                              ) : (
                                <Badge className="bg-blue-100 text-blue-800 border-blue-300 text-[10px]">
                                  CUSTOMER
                                </Badge>
                              )}
                            </span>
                            {party.shopName && (
                              <span className="text-[11px] text-amber-900 dark:text-amber-300 font-semibold">
                                {party.shopName}
                              </span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-col text-xs">
                            <span className="font-bold text-foreground">Code: {party.code}</span>
                            <span className="text-muted-foreground">{party.city}, {party.state}</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-col text-xs">
                            <span className="font-semibold text-foreground">{party.phone || party.mobile || "No Phone"}</span>
                            <span className="text-muted-foreground text-[11px]">GST: {party.gstin || "N/A"}</span>
                          </div>
                        </TableCell>
                        <TableCell className="num text-right text-xs">
                          <div className="flex flex-col items-end gap-1">
                            <Badge className={`text-xs px-2.5 py-0.5 border ${balClass}`}>
                              {balLabel} {inr(Math.abs(net))}
                            </Badge>
                            {party.goldBalance !== undefined && Math.abs(party.goldBalance) > 0 ? (
                              <Badge className={`text-[11px] px-2 py-0.5 font-black border ${party.goldBalance > 0 ? "bg-amber-100 dark:bg-amber-950 text-amber-900 dark:text-amber-200 border-amber-300" : "bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-200 border-emerald-300"}`}>
                                <Scale className="size-3 mr-1 inline text-amber-600" />
                                {party.goldBalance > 0 ? `${grams(party.goldBalance)} Gold Lena` : `${grams(Math.abs(party.goldBalance))} Gold Dena`}
                              </Badge>
                            ) : (
                              <span className="text-[10px] text-muted-foreground font-semibold">Gold Settled (0g)</span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <Button
                              size="sm"
                              className="h-8 text-xs font-black gap-1.5 bg-amber-600 hover:bg-amber-700 text-white shadow-xs"
                              onClick={() => handleOpenPartyProfile(party)}
                            >
                              <Boxes className="size-3.5" /> View Profile & Khata
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-8 text-xs font-bold border-slate-300"
                              onClick={() => handleOpenEditModal(party)}
                            >
                              <Edit className="size-3.5" />
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              className="size-8 text-muted-foreground hover:text-destructive"
                              onClick={() => handleDeleteParty(party)}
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
          ) : (
            /* Grid View */
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredParties.map((party) => {
                const net = party.outstanding || 0;
                const isSupplier = (party.group || "").includes("SUPPLIER");
                const balLabel = net > 0 ? "Lena Hai" : net < 0 ? "Dena Hai" : "Settled";
                const balClass =
                  net > 0
                    ? "text-amber-700 bg-amber-50 border-amber-300"
                    : net < 0
                    ? "text-emerald-700 bg-emerald-50 border-emerald-300"
                    : "text-slate-600 bg-slate-100 border-slate-300";

                return (
                  <div
                    key={party._id || party.code}
                    className="p-4 rounded-2xl border border-border/80 bg-background shadow-xs hover:border-amber-400 transition-all space-y-3"
                  >
                    <div className="flex justify-between items-start">
                      <div>
                        <h4 className="font-extrabold text-foreground text-sm flex items-center gap-1.5">
                          {party.name}
                        </h4>
                        {party.shopName && (
                          <p className="text-xs font-semibold text-amber-800 dark:text-amber-200">
                            {party.shopName}
                          </p>
                        )}
                        <span className="text-xs text-muted-foreground">Code: {party.code} • {party.city}</span>
                      </div>
                      <Badge className={isSupplier ? "bg-amber-100 text-amber-800" : "bg-blue-100 text-blue-800"}>
                        {isSupplier ? "SUPPLIER" : "CUSTOMER"}
                      </Badge>
                    </div>

                    <div className="bg-muted/40 p-3 rounded-xl border border-border/60 text-xs space-y-2">
                      <div className="flex justify-between items-center">
                        <span className="text-muted-foreground font-semibold">Cash Balance:</span>
                        <Badge className={`text-xs font-extrabold border ${balClass}`}>
                          {balLabel} {inr(Math.abs(net))}
                        </Badge>
                      </div>
                      <div className="flex justify-between items-center border-t border-border/40 pt-1.5">
                        <span className="text-muted-foreground font-semibold flex items-center gap-1">
                          <Scale className="size-3 text-amber-600" /> Fine Gold:
                        </span>
                        {party.goldBalance !== undefined && Math.abs(party.goldBalance) > 0 ? (
                          <Badge className={`text-xs font-extrabold border ${party.goldBalance > 0 ? "bg-amber-100 text-amber-800 border-amber-300" : "bg-emerald-100 text-emerald-800 border-emerald-300"}`}>
                            {party.goldBalance > 0 ? `${grams(party.goldBalance)} Lena` : `${grams(Math.abs(party.goldBalance))} Dena`}
                          </Badge>
                        ) : (
                          <span className="text-[11px] text-slate-500 font-semibold">Settled (0.000g)</span>
                        )}
                      </div>
                    </div>

                    <div className="flex justify-between items-center pt-2 border-t border-border/60">
                      <Button
                        size="sm"
                        className="h-8 text-xs font-black gap-1.5 bg-amber-600 hover:bg-amber-700 text-white w-full"
                        onClick={() => handleOpenPartyProfile(party)}
                      >
                        <Boxes className="size-3.5" /> View Profile & Khata
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Panel>
      ) : (
        /* ========================================================================= */
        /* SCREEN VIEW 2: DEDICATED ULTRA-PROFESSIONAL CUSTOMER PROFILE & KHATA HUB   */
        /* ========================================================================= */
        <div className="space-y-5">
          {/* Customer Profile Hero Header */}
          <div className="p-5 sm:p-6 rounded-2xl border border-amber-300/80 bg-gradient-to-r from-amber-500/10 via-amber-100/30 to-background dark:from-amber-950/40 dark:to-background shadow-md space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="size-13 sm:size-14 rounded-2xl bg-amber-600 text-white font-black text-xl sm:text-2xl flex items-center justify-center shadow-md shrink-0">
                  {selectedParty.name.slice(0, 2).toUpperCase()}
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-xl sm:text-2xl font-black text-amber-950 dark:text-amber-100">
                      {selectedParty.name}
                    </h2>
                    <Badge className="bg-amber-600 text-white font-bold text-xs">
                      {selectedParty.group || "CUSTOMER"}
                    </Badge>
                    <Badge variant={selectedParty.status === "Active" ? "default" : "secondary"} className="text-xs font-semibold">
                      {selectedParty.status || "Active"}
                    </Badge>
                  </div>
                  {selectedParty.shopName && (
                    <p className="text-xs sm:text-sm font-extrabold text-amber-900 dark:text-amber-300 mt-0.5">
                      Shop: {selectedParty.shopName}
                    </p>
                  )}
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Code: <strong>{selectedParty.code}</strong> • City: {selectedParty.city} • Mobile:{" "}
                    <strong>{selectedParty.phone || selectedParty.mobile || "N/A"}</strong> • GSTIN:{" "}
                    <strong>{selectedParty.gstin || "N/A"}</strong>
                  </p>
                </div>
              </div>

              {/* Action Buttons: WhatsApp & Edit */}
              <div className="flex items-center gap-2 ml-auto">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleShareWhatsAppLedger(selectedParty)}
                  className="gap-1.5 font-bold border-emerald-400 text-emerald-900 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950 dark:text-emerald-200 text-xs h-8.5"
                >
                  <Send className="size-3.5" /> Send Khata on WhatsApp
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleOpenEditModal(selectedParty)}
                  className="gap-1.5 font-bold border-slate-300 text-xs h-8.5"
                >
                  <Edit className="size-3.5" /> Edit Profile
                </Button>
              </div>
            </div>

            {/* 3-WAY INDEPENDENT LEDGER FINANCIAL SUMMARY BANNER */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-3 border-t border-amber-300/60">
              {/* TILE 1: CASH BALANCE */}
              <div className={`p-3 rounded-xl bg-background border-2 shadow-xs ${selectedParty.outstanding > 0 ? "border-amber-500 bg-amber-50/40 dark:bg-amber-950/30" : selectedParty.outstanding < 0 ? "border-emerald-500 bg-emerald-50/40" : "border-slate-300"}`}>
                <p className="text-[11px] font-extrabold text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                  <Wallet className="size-3 text-emerald-600" /> Cash Balance (₹)
                </p>
                <p className={`text-lg sm:text-xl font-black mt-1 ${selectedParty.outstanding > 0 ? "text-amber-700 dark:text-amber-300" : selectedParty.outstanding < 0 ? "text-emerald-700 dark:text-emerald-400" : "text-slate-600"}`}>
                  {selectedParty.outstanding > 0
                    ? `Lena: ${inr(selectedParty.outstanding)}`
                    : selectedParty.outstanding < 0
                    ? `Dena: ${inr(Math.abs(selectedParty.outstanding))}`
                    : "SETTLED ₹0.00"}
                </p>
                <p className="text-[10px] text-muted-foreground mt-0.5">Pure monetary ledger</p>
              </div>

              {/* TILE 2: FINE GOLD KHATA */}
              <div className={`p-3 rounded-xl bg-background border-2 shadow-xs ${(selectedParty.goldBalance || 0) > 0 ? "border-yellow-500 bg-yellow-50/40 dark:bg-yellow-950/30" : (selectedParty.goldBalance || 0) < 0 ? "border-emerald-500 bg-emerald-50/40" : "border-slate-300"}`}>
                <p className="text-[11px] font-extrabold text-amber-900 dark:text-amber-200 uppercase tracking-wider flex items-center gap-1">
                  <Scale className="size-3 text-amber-600" /> Fine Gold Khata (g)
                </p>
                <p className={`text-lg sm:text-xl font-black mt-1 ${(selectedParty.goldBalance || 0) > 0 ? "text-amber-800 dark:text-amber-200" : (selectedParty.goldBalance || 0) < 0 ? "text-emerald-700 dark:text-emerald-400" : "text-slate-600"}`}>
                  {(selectedParty.goldBalance || 0) > 0
                    ? `Gold Lena: ${grams(selectedParty.goldBalance)}`
                    : (selectedParty.goldBalance || 0) < 0
                    ? `Gold Dena: ${grams(Math.abs(selectedParty.goldBalance))}`
                    : "Gold Settled (0.000g)"}
                </p>
                <p className="text-[10px] text-muted-foreground mt-0.5">Fine gold weight balance</p>
              </div>

              {/* TILE 3: FINE SILVER KHATA */}
              <div className={`p-3 rounded-xl bg-background border-2 shadow-xs ${(selectedParty.silverBalance || 0) > 0 ? "border-slate-400 bg-slate-50/40 dark:bg-slate-900/40" : (selectedParty.silverBalance || 0) < 0 ? "border-emerald-500 bg-emerald-50/40" : "border-slate-300"}`}>
                <p className="text-[11px] font-extrabold text-slate-800 dark:text-slate-200 uppercase tracking-wider flex items-center gap-1">
                  <Coins className="size-3 text-slate-500" /> Fine Silver Khata (g)
                </p>
                <p className={`text-lg sm:text-xl font-black mt-1 ${(selectedParty.silverBalance || 0) > 0 ? "text-slate-800 dark:text-slate-200" : (selectedParty.silverBalance || 0) < 0 ? "text-emerald-700 dark:text-emerald-400" : "text-slate-600"}`}>
                  {(selectedParty.silverBalance || 0) > 0
                    ? `Silver Lena: ${grams(selectedParty.silverBalance)}`
                    : (selectedParty.silverBalance || 0) < 0
                    ? `Silver Dena: ${grams(Math.abs(selectedParty.silverBalance))}`
                    : "Silver Settled (0.000g)"}
                </p>
                <p className="text-[10px] text-muted-foreground mt-0.5">Pure silver weight balance</p>
              </div>

              {/* TILE 4: TURNOVER & STATS */}
              <div className="p-3 rounded-xl bg-background border border-border shadow-xs">
                <div className="flex justify-between items-center">
                  <p className="text-[11px] font-extrabold text-muted-foreground uppercase tracking-wider">Turnover & Stats</p>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={handleReconcileCustomer}
                    className="h-5 px-1.5 text-[10px] font-bold text-amber-700 hover:bg-amber-100"
                    title="Audit check ledger totals against actual entries"
                  >
                    <CheckCircle2 className="size-3 mr-0.5" /> Reconcile
                  </Button>
                </div>
                <p className="text-base font-black text-foreground mt-1">
                  {inr((selectedParty.totalSales || 0) + (selectedParty.totalPurchases || 0))}
                </p>
                <div className="flex items-center justify-between mt-1 text-[10px] font-bold">
                  <span className="text-emerald-700 dark:text-emerald-400">Credit: {inr(selectedParty.totalJama || 0)}</span>
                  <span className="text-rose-700 dark:text-rose-400">Debit: {inr(selectedParty.totalDiya || 0)}</span>
                </div>
              </div>
            </div>

            {/* 3-WAY QUICK-ACTION BUTTONS TOOLBAR */}
            <div className="pt-2 flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                className="font-black bg-gradient-to-r from-emerald-600 via-teal-600 to-amber-600 hover:from-emerald-700 hover:to-amber-700 text-white shadow-md gap-1.5 h-8.5 text-xs border border-amber-300/40"
                onClick={() => handleOpenSettlementModal("AMOUNT")}
              >
                <Zap className="size-3.5 fill-amber-300 text-amber-200" /> Settle Payment Hub
              </Button>

              <Button
                size="sm"
                className="font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs gap-1.5 h-8.5 text-xs"
                title="Customer gave Cash / Bank payment"
                onClick={() => handleOpenSettlementModal("AMOUNT")}
              >
                <Plus className="size-3.5" /> + Cash Receipt (Cr)
              </Button>

              <Button
                size="sm"
                className="font-bold bg-rose-600 hover:bg-rose-700 text-white shadow-xs gap-1.5 h-8.5 text-xs"
                title="Paid out cash to customer"
                onClick={() => {
                  setDiyaAmount("");
                  setIsDiyaOpen(true);
                }}
              >
                <Plus className="size-3.5" /> + Cash Payment (Dr)
              </Button>

              <Button
                size="sm"
                className="font-bold bg-amber-500 hover:bg-amber-600 text-slate-950 shadow-xs gap-1.5 h-8.5 text-xs"
                title="Customer deposited Gold metal"
                onClick={() => {
                  setGoldJamaGross("");
                  setGoldJamaPurity("100");
                  setIsGoldJamaOpen(true);
                }}
              >
                <Scale className="size-3.5" /> + Gold Receipt (Cr)
              </Button>

              <Button
                size="sm"
                className="font-bold bg-yellow-600 hover:bg-yellow-700 text-white shadow-xs gap-1.5 h-8.5 text-xs"
                title="Issued Gold metal to customer"
                onClick={() => {
                  setGoldDiyaGross("");
                  setGoldDiyaPurity("100");
                  setIsGoldDiyaOpen(true);
                }}
              >
                <Scale className="size-3.5" /> + Gold Issue (Dr)
              </Button>

              <Button
                size="sm"
                className="font-bold bg-slate-700 hover:bg-slate-800 text-white shadow-xs gap-1.5 h-8.5 text-xs"
                title="Customer deposited Silver metal"
                onClick={() => {
                  setSilverJamaGross("");
                  setSilverJamaPurity("100");
                  setIsSilverJamaOpen(true);
                }}
              >
                <Coins className="size-3.5" /> + Silver Receipt (Cr)
              </Button>

              <Button
                size="sm"
                className="font-bold bg-slate-600 hover:bg-slate-700 text-white shadow-xs gap-1.5 h-8.5 text-xs"
                title="Issued Silver metal to customer"
                onClick={() => {
                  setSilverDiyaGross("");
                  setSilverDiyaPurity("100");
                  setIsSilverDiyaOpen(true);
                }}
              >
                <Coins className="size-3.5" /> + Silver Issue (Dr)
              </Button>

              <Button
                size="sm"
                className="font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs gap-1.5 h-8.5 text-xs"
                onClick={() => handleOpenBhaavKaatModal()}
              >
                <Sparkles className="size-3.5" /> Rate Cut Settlement (Bhav Kaat)
              </Button>
            </div>

              <Button
                size="sm"
                variant="outline"
                className="font-bold border-slate-300 gap-1.5 h-8.5 ml-auto text-xs"
                onClick={() => handleGenerateStatement(selectedParty)}
              >
                <FileText className="size-3.5" /> Generate Statement
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="font-bold border-emerald-400 text-emerald-700 hover:bg-emerald-50 gap-1.5 h-8.5 text-xs"
                onClick={() => {
                  if (khataData?.entries) {
                    exportCustomerKhata(selectedParty.name, khataData.entries.filter((e: any) => !e.isCancelled));
                    toast.success("Ledger exported to Excel!");
                  } else {
                    toast.error("No ledger data to export");
                  }
                }}
              >
                <Download className="size-3.5" /> Export Ledger Excel
              </Button>
          </div>

          {/* Profile Multi-Tab Hub */}
          <Tabs defaultValue="khata" value={profileTab} onValueChange={setProfileTab} className="w-full">
            <TabsList className="bg-muted/60 p-1 border border-border/80 w-full justify-start">
              <TabsTrigger value="khata" className="text-xs font-extrabold">
                <Boxes className="size-3.5 mr-1" /> Customer Ledger
              </TabsTrigger>
              <TabsTrigger value="metal" className="text-xs font-extrabold">
                <Scale className="size-3.5 mr-1" /> Metal Ledger (Fine Gold/Silver)
              </TabsTrigger>
              <TabsTrigger value="invoices" className="text-xs font-extrabold">
                <FileText className="size-3.5 mr-1" /> Sales & Invoices
              </TabsTrigger>
              <TabsTrigger value="details" className="text-xs font-extrabold">
                <Building className="size-3.5 mr-1" /> Party Profile Master
              </TabsTrigger>
            </TabsList>

            {/* TAB 1: KHATA LEDGER */}
            <TabsContent value="khata" className="mt-4">
              <Panel title={`Khata Ledger History � ${selectedParty.name}`}>
                <Table>
                  <TableHeader className="bg-muted/60">
                    <TableRow>
                      <TableHead className="w-12 text-center">S.No</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead>Voucher #</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Particulars / Notes</TableHead>
                      <TableHead className="text-right">Debit (Udhar)</TableHead>
                      <TableHead className="text-right">Credit (Jama)</TableHead>
                      <TableHead className="text-right">Running Balance</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {khataLoading ? (
                      <TableRow>
                        <TableCell colSpan={9} className="text-center py-8">
                          Loading Khata ledger entries...
                        </TableCell>
                      </TableRow>
                    ) : !khataData?.entries || khataData.entries.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={9} className="text-center py-8 text-muted-foreground">
                          No Khata entries found. Click <strong>"+ Jama"</strong> or <strong>"+ Sale"</strong> above to record.
                        </TableCell>
                      </TableRow>
                    ) : (() => {
                      const activeEntries = (khataData?.entries || []).filter((e: any) => !e.isCancelled);
                      if (activeEntries.length === 0) {
                        return (
                          <TableRow>
                            <TableCell colSpan={9} className="text-center py-8 text-muted-foreground">
                              No Khata entries found. Click <strong>"+ Cash Jama"</strong> above to record.
                            </TableCell>
                          </TableRow>
                        );
                      }
                      const totalPages = Math.ceil(activeEntries.length / LEDGER_PAGE_SIZE) || 1;
                      const currentPage = Math.min(khataPage, totalPages);
                      const startIndex = (currentPage - 1) * LEDGER_PAGE_SIZE;
                      const paginated = activeEntries.slice(startIndex, startIndex + LEDGER_PAGE_SIZE);

                      return paginated.map((entry: any, i: number) => (
                        <TableRow key={entry._id || i} className="">{/* Only active entries shown */}
                          <TableCell className="text-center font-bold text-muted-foreground">{startIndex + i + 1}</TableCell>
                          <TableCell className="font-semibold text-xs">{entry.date}</TableCell>
                          <TableCell className="font-mono text-xs font-bold text-foreground">
                            {entry.voucher || entry.vno}
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline" className="text-[10px] font-bold">
                              {entry.voucherType}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-xs text-foreground max-w-xs truncate">
                            {entry.particulars}
                            {entry.ratePerGram && !String(entry.particulars || "").includes("@") ? (
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300 ml-1.5">
                                @ ₹{Number(entry.ratePerGram).toLocaleString("en-IN")}/g
                              </span>
                            ) : null}
                          </TableCell>
                          <TableCell className="num text-right font-extrabold text-xs text-rose-700">
                            {entry.debit > 0 && <div>{inr(entry.debit)}</div>}
                            {entry.goldDebit > 0 && (
                              <Badge className="bg-rose-100 text-rose-800 border-rose-300 text-[10px] font-extrabold mt-0.5">
                                {grams(entry.goldDebit)} Gold
                              </Badge>
                            )}
                            {entry.silverDebit > 0 && (
                              <Badge className="bg-slate-100 text-slate-800 border-slate-300 text-[10px] font-extrabold mt-0.5">
                                {grams(entry.silverDebit)} Silver
                              </Badge>
                            )}
                            {!entry.debit && !entry.goldDebit && !entry.silverDebit && "—"}
                          </TableCell>
                          <TableCell className="num text-right font-extrabold text-xs text-emerald-700">
                            {entry.credit > 0 && <div>{inr(entry.credit)}</div>}
                            {entry.goldCredit > 0 && (
                              <Badge className="bg-emerald-100 text-emerald-800 border-emerald-300 text-[10px] font-extrabold mt-0.5">
                                {grams(entry.goldCredit)} Gold
                              </Badge>
                            )}
                            {entry.silverCredit > 0 && (
                              <Badge className="bg-slate-100 text-slate-800 border-slate-300 text-[10px] font-extrabold mt-0.5">
                                {grams(entry.silverCredit)} Silver
                              </Badge>
                            )}
                            {!entry.credit && !entry.goldCredit && !entry.silverCredit && "—"}
                          </TableCell>
                          <TableCell className="num text-right font-extrabold text-xs text-foreground">
                            <div>
                              <span>{entry.balanceType} {inr(entry.runningBalance)}</span>
                              {entry.runningGoldBalance > 0 && (
                                <div className="text-[11px] font-bold text-amber-700 dark:text-amber-300 mt-0.5">
                                  {entry.goldBalanceType || "Gold"} {grams(entry.runningGoldBalance)}
                                </div>
                              )}
                              {entry.runningSilverBalance > 0 && (
                                <div className="text-[11px] font-bold text-slate-600 dark:text-slate-300 mt-0.5">
                                  {entry.silverBalanceType || "Silver"} {grams(entry.runningSilverBalance)}
                                </div>
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-1">
                              {entry.itemDetails || entry.voucherType === "Give Gold Item" ? (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="h-6 text-[11px] font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100"
                                  onClick={() => handleViewGoldItemDetails(entry)}
                                >
                                  Item Specs
                                </Button>
                              ) : (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="h-6 text-[11px] font-bold text-amber-700"
                                  onClick={() => handleViewLinkedInvoice(entry)}
                                >
                                  Invoice
                                </Button>
                              )}
                              {!entry.isCancelled && !entry.isReversed && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="h-6 text-[11px] font-bold text-rose-600 hover:text-rose-800 hover:bg-rose-50"
                                  title="Reverse this transaction with equal and opposite auditable entry"
                                  onClick={() => {
                                    setEntryToReverse(entry);
                                    setReversalReason("");
                                    setIsReverseModalOpen(true);
                                  }}
                                >
                                  <RotateCcw className="size-3 mr-0.5" /> Reverse
                                </Button>
                              )}
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-6 text-[11px] font-bold text-destructive hover:text-destructive hover:bg-destructive/10"
                                title="Delete this transaction, restock item to inventory/vault and recorrect all balances"
                                onClick={() => handleDeleteLedgerEntry(entry)}
                              >
                                <Trash2 className="size-3 mr-0.5" /> Delete
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ));
                    })()}
                  </TableBody>
                </Table>

                {/* 15-Item Pagination Controls */}
                {(() => {
                  const activeEntries = (khataData?.entries || []).filter((e: any) => !e.isCancelled);
                  const totalPages = Math.ceil(activeEntries.length / LEDGER_PAGE_SIZE) || 1;
                  const currentPage = Math.min(khataPage, totalPages);
                  if (activeEntries.length === 0) return null;

                  return (
                    <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t border-border bg-muted/20">
                      <div className="text-xs text-muted-foreground font-semibold">
                        Showing <span className="font-bold text-foreground">{(currentPage - 1) * LEDGER_PAGE_SIZE + 1}</span> to{" "}
                        <span className="font-bold text-foreground">
                          {Math.min(currentPage * LEDGER_PAGE_SIZE, activeEntries.length)}
                        </span>{" "}
                        of <span className="font-bold text-foreground">{activeEntries.length}</span> ledger entries (15 per page)
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 px-3 text-xs font-bold gap-1 bg-background hover:bg-muted"
                          onClick={() => setKhataPage((p) => Math.max(1, p - 1))}
                          disabled={currentPage <= 1}
                        >
                          <ChevronLeft className="size-4" /> Previous
                        </Button>
                        <div className="text-xs font-bold px-2.5 py-1 rounded bg-muted text-foreground border border-border">
                          Page {currentPage} of {totalPages}
                        </div>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 px-3 text-xs font-bold gap-1 bg-background hover:bg-muted"
                          onClick={() => setKhataPage((p) => Math.min(totalPages, p + 1))}
                          disabled={currentPage >= totalPages}
                        >
                          Next <ChevronRight className="size-4" />
                        </Button>
                      </div>
                    </div>
                  );
                })()}
              </Panel>
            </TabsContent>

            {/* TAB 2: METAL LEDGER (FINE GOLD / GRAMS KHATA) */}
            <TabsContent value="metal" className="mt-4">
              <Panel
                title={`Fine Gold Metal Khata Ledger � ${selectedParty.name}`}
                action={
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      className="h-8 text-xs font-bold bg-amber-500 hover:bg-amber-600 text-slate-950 gap-1"
                      onClick={() => {
                        setGoldJamaGross("");
                        setGoldJamaPurity("100");
                        setIsGoldJamaOpen(true);
                      }}
                    >
                      <Scale className="size-3.5" /> + Gold Jama (g)
                    </Button>
                    <Button
                      size="sm"
                      className="h-8 text-xs font-bold bg-yellow-600 hover:bg-yellow-700 text-white gap-1"
                      onClick={() => {
                        setGoldDiyaGross("");
                        setGoldDiyaPurity("100");
                        setIsGoldDiyaOpen(true);
                      }}
                    >
                      <Scale className="size-3.5" /> + Gold Diya (g)
                    </Button>
                    <Button
                      size="sm"
                      className="h-8 text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white gap-1"
                      onClick={() => handleOpenBhaavKaatModal()}
                    >
                      <Sparkles className="size-3.5" /> + Bhaav Kaat
                    </Button>
                  </div>
                }
              >
                <div className="p-4 rounded-xl border border-amber-300 bg-amber-50/70 dark:bg-amber-950/40 mb-4 flex flex-wrap justify-between items-center gap-3">
                  <div>
                    <p className="text-xs font-bold text-amber-900 dark:text-amber-200">Current Fine Gold Net Balance</p>
                    <p className="text-xl font-black text-amber-800 dark:text-amber-100 mt-0.5">
                      {(selectedParty.goldBalance || 0) > 0
                        ? `Gold Lena: ${grams(selectedParty.goldBalance)} (Party owes Fine Gold)`
                        : (selectedParty.goldBalance || 0) < 0
                        ? `Gold Dena: ${grams(Math.abs(selectedParty.goldBalance))} (Payable to Party)`
                        : "Fine Gold Balance Settled (0.000g)"}
                    </p>
                  </div>
                  <Badge className="bg-amber-600 text-white font-extrabold text-xs px-3 py-1">
                    Fine Precision: 0.001g (3 Decimals)
                  </Badge>
                </div>

                <Table>
                  <TableHeader className="bg-muted/60">
                    <TableRow>
                      <TableHead className="w-10 text-center">#</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead>Voucher #</TableHead>
                      <TableHead>Voucher Type</TableHead>
                      <TableHead>Particulars / Notes</TableHead>
                      <TableHead className="text-right">Gross Wt (g)</TableHead>
                      <TableHead className="text-center">Purity %</TableHead>
                      <TableHead className="text-right">Gold Debit (Diya g)</TableHead>
                      <TableHead className="text-right">Gold Credit (Jama g)</TableHead>
                      <TableHead className="text-right font-extrabold">Running Fine Bal (g)</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {khataLoading ? (
                      <TableRow>
                        <TableCell colSpan={11} className="text-center py-8">
                          Loading Fine Gold ledger entries...
                        </TableCell>
                      </TableRow>
                    ) : (() => {
                      const metalEntries = (khataData?.entries || []).filter(
                        (l: any) =>
                          !l.isCancelled && (
                            (l.goldDebit && l.goldDebit > 0) ||
                            (l.goldCredit && l.goldCredit > 0) ||
                            (l.fineWeight && l.fineWeight > 0) ||
                            (l.grossWeight && l.grossWeight > 0) ||
                            (l.voucherType && (
                              l.voucherType.toLowerCase().includes("gold") ||
                              l.voucherType.toLowerCase().includes("bhaav") ||
                              l.voucherType.toLowerCase().includes("item")
                            ))
                          )
                      );

                      if (metalEntries.length === 0) {
                        return (
                          <TableRow>
                            <TableCell colSpan={11} className="text-center py-8 text-muted-foreground">
                              No Fine Gold transactions recorded. Click <strong>"+ Gold Jama (g)"</strong> or <strong>"+ Gold Diya (g)"</strong> above.
                            </TableCell>
                          </TableRow>
                        );
                      }

                      const totalPages = Math.ceil(metalEntries.length / LEDGER_PAGE_SIZE) || 1;
                      const currentPage = Math.min(metalPage, totalPages);
                      const startIndex = (currentPage - 1) * LEDGER_PAGE_SIZE;
                      const paginated = metalEntries.slice(startIndex, startIndex + LEDGER_PAGE_SIZE);

                      return paginated.map((entry: any, idx: number) => (
                        <TableRow key={entry._id || idx} className="">
                          <TableCell className="text-center font-bold text-muted-foreground">{startIndex + idx + 1}</TableCell>
                          <TableCell className="font-semibold text-xs">{entry.date}</TableCell>
                          <TableCell className="font-mono text-xs font-bold text-foreground">
                            {entry.voucher || entry.vno}
                          </TableCell>
                          <TableCell>
                            <Badge
                              className={
                                entry.voucherType === "Gold Jama"
                                  ? "bg-emerald-100 text-emerald-800 border-emerald-300"
                                  : entry.voucherType === "Gold Diya"
                                  ? "bg-amber-100 text-amber-800 border-amber-300"
                                  : "bg-indigo-100 text-indigo-800 border-indigo-300"
                              }
                            >
                              {entry.voucherType}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-xs text-foreground max-w-xs truncate">
                            {entry.particulars}
                            {entry.ratePerGram && !String(entry.particulars || "").includes("@") ? (
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300 ml-1.5">
                                @ ₹{Number(entry.ratePerGram).toLocaleString("en-IN")}/g
                              </span>
                            ) : null}
                          </TableCell>
                          <TableCell className="num text-right font-semibold text-xs">
                            {entry.grossWeight ? grams(entry.grossWeight) : "—"}
                          </TableCell>
                          <TableCell className="text-center text-xs font-mono">
                            {entry.purity ? `${entry.purity}%` : "—"}
                          </TableCell>
                          <TableCell className="num text-right font-extrabold text-xs text-rose-700">
                            {entry.goldDebit > 0 ? grams(entry.goldDebit) : "—"}
                          </TableCell>
                          <TableCell className="num text-right font-extrabold text-xs text-emerald-700">
                            {entry.goldCredit > 0 ? grams(entry.goldCredit) : "—"}
                          </TableCell>
                          <TableCell className="num text-right font-black text-xs text-foreground">
                            {entry.goldBalanceType || ""} {grams(entry.runningGoldBalance || entry.goldBalance || 0)}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-1">
                              {(entry.itemDetails || entry.voucherType === "Give Gold Item") && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="h-6 text-[11px] font-bold text-amber-800 bg-amber-100 hover:bg-amber-200"
                                  onClick={() => handleViewGoldItemDetails(entry)}
                                >
                                  Item Specs
                                </Button>
                              )}
                              {!entry.isCancelled && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="h-6 text-[11px] font-semibold text-rose-600 hover:text-rose-800"
                                  onClick={() => handleCancelTransaction(entry)}
                                >
                                  Cancel
                                </Button>
                              )}
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-6 text-[11px] font-bold text-red-700 hover:text-red-900 hover:bg-red-50"
                                onClick={() => handleDeleteLedgerEntry(entry)}
                              >
                                <Trash2 className="size-3 mr-0.5" /> Delete
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ));
                    })()}
                  </TableBody>
                </Table>

                {/* Metal Ledger Pagination */}
                {(() => {
                  const metalEntries = (khataData?.entries || []).filter(
                    (l: any) =>
                      !l.isCancelled && (
                        (l.goldDebit && l.goldDebit > 0) ||
                        (l.goldCredit && l.goldCredit > 0) ||
                        (l.fineWeight && l.fineWeight > 0) ||
                        (l.grossWeight && l.grossWeight > 0) ||
                        (l.voucherType && (
                          l.voucherType.toLowerCase().includes("gold") ||
                          l.voucherType.toLowerCase().includes("bhaav") ||
                          l.voucherType.toLowerCase().includes("item")
                        ))
                      )
                  );
                  const totalPages = Math.ceil(metalEntries.length / LEDGER_PAGE_SIZE) || 1;
                  const currentPage = Math.min(metalPage, totalPages);
                  if (metalEntries.length === 0) return null;

                  return (
                    <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t border-border bg-muted/20">
                      <div className="text-xs text-muted-foreground font-semibold">
                        Showing <span className="font-bold text-foreground">{(currentPage - 1) * LEDGER_PAGE_SIZE + 1}</span> to{" "}
                        <span className="font-bold text-foreground">
                          {Math.min(currentPage * LEDGER_PAGE_SIZE, metalEntries.length)}
                        </span>{" "}
                        of <span className="font-bold text-foreground">{metalEntries.length}</span> metal entries (15 per page)
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 px-3 text-xs font-bold gap-1 bg-background hover:bg-muted"
                          onClick={() => setMetalPage((p) => Math.max(1, p - 1))}
                          disabled={currentPage <= 1}
                        >
                          <ChevronLeft className="size-4" /> Previous
                        </Button>
                        <div className="text-xs font-bold px-2.5 py-1 rounded bg-muted text-foreground border border-border">
                          Page {currentPage} of {totalPages}
                        </div>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 px-3 text-xs font-bold gap-1 bg-background hover:bg-muted"
                          onClick={() => setMetalPage((p) => Math.min(totalPages, p + 1))}
                          disabled={currentPage >= totalPages}
                        >
                          Next <ChevronRight className="size-4" />
                        </Button>
                      </div>
                    </div>
                  );
                })()}
              </Panel>
            </TabsContent>

            {/* TAB 3: SALES & INVOICES */}
            <TabsContent value="invoices" className="mt-4">
              <Panel title={`Sales Invoices & Items Log — ${selectedParty.name}`}>
                <Table>
                  <TableHeader className="bg-muted/60">
                    <TableRow>
                      <TableHead>Invoice #</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead>Item Details</TableHead>
                      <TableHead className="text-right">Total Amount (₹)</TableHead>
                      <TableHead className="text-right">Balance Due (₹)</TableHead>
                      <TableHead className="text-right">Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(() => {
                      const partyInvoices = invoiceList.filter(
                        (inv) =>
                          (inv.customerName || inv.party || inv.partyName || "")
                            .toLowerCase()
                            .trim() === selectedParty.name.toLowerCase().trim()
                      );

                      if (partyInvoices.length === 0) {
                        return (
                          <TableRow>
                            <TableCell colSpan={7} className="text-center py-6 text-muted-foreground">
                              No sales invoices recorded for this party yet.
                            </TableCell>
                          </TableRow>
                        );
                      }

                      const totalPages = Math.ceil(partyInvoices.length / LEDGER_PAGE_SIZE) || 1;
                      const currentPage = Math.min(invoicesPage, totalPages);
                      const startIndex = (currentPage - 1) * LEDGER_PAGE_SIZE;
                      const paginated = partyInvoices.slice(startIndex, startIndex + LEDGER_PAGE_SIZE);

                      return paginated.map((inv, idx) => {
                        const invTotal = Number(inv.total || 0);
                        const invFine = (inv.items && Array.isArray(inv.items))
                          ? inv.items.reduce((s: number, it: any) => s + (Number(it.fineGold) || 0), 0)
                          : (Number(inv.fineGold) || Number(inv.netWt) || 0);
                        const isMetalInvoice = invTotal === 0 && invFine > 0;
                        const invMetalReceipts = (inv.metalReceipts && Array.isArray(inv.metalReceipts)) ? inv.metalReceipts : [];
                        const invMetalPaidFine = invMetalReceipts.reduce((sum: number, mr: any) => {
                          return sum + (Number(mr.fineGold || mr.fineWeight || mr.fine || 0) || (Number(mr.grossWeight || mr.grossWt || mr.netWeight || mr.netWt || 0) * (Number(mr.touch || mr.tunch || 100) / 100)));
                        }, 0);
                        const invMetalFineDue = Math.max(0, invFine - invMetalPaidFine);
                        const isPureMetalPaid = (inv.status || "").toLowerCase() === "paid" || invMetalFineDue <= 0.0005;
                        const isPureMetalPartial = !isPureMetalPaid && (invMetalPaidFine > 0 || (inv.status || "").toLowerCase() === "partial" || (inv.status || "").toLowerCase() === "partially paid");

                        return (
                          <TableRow key={inv._id || idx}>
                            <TableCell className="font-mono font-bold text-foreground">{inv.no || inv.invoiceNo}</TableCell>
                            <TableCell>{inv.date}</TableCell>
                            <TableCell className="font-semibold text-foreground">
                              {inv.items && inv.items.length > 0
                                ? `${inv.items.length} Jewellery Item(s) (${inv.items[0]?.itemName || "Ornament"})`
                                : inv.itemName || "Custom Gold Jewellery Invoice"}
                            </TableCell>
                            <TableCell className="num text-right font-extrabold text-foreground">
                              {isMetalInvoice ? `G ${invFine.toFixed(3)}` : inr(inv.total)}
                            </TableCell>
                            <TableCell className="num text-right font-extrabold text-rose-700">
                              {isMetalInvoice ? (
                                isPureMetalPaid ? (
                                  <span className="text-emerald-700 font-extrabold font-mono">0.000g (Settled)</span>
                                ) : isPureMetalPartial ? (
                                  <span className="text-amber-700 font-extrabold font-mono">{invMetalFineDue.toFixed(3)}g (Partial)</span>
                                ) : (
                                  <span className="text-amber-700 font-extrabold font-mono">{invMetalFineDue.toFixed(3)}g Due</span>
                                )
                              ) : (
                                inr(inv.balanceDue || 0)
                              )}
                            </TableCell>
                            <TableCell className="text-right font-bold">
                              {isMetalInvoice ? (
                                isPureMetalPaid ? (
                                  <Badge className="bg-emerald-600 text-white font-bold text-xs">Paid</Badge>
                                ) : isPureMetalPartial ? (
                                  <Badge className="bg-amber-600 text-white font-bold text-xs">Partial</Badge>
                                ) : (
                                  <Badge className="bg-amber-600 text-white font-bold text-xs">Metal Due</Badge>
                                )
                              ) : (
                                ((inv.status || "").toLowerCase() === "paid" || (Number(inv.balanceDue) === 0 && (inv.status || "").toLowerCase() !== "partial")) ? (
                                  <Badge className="bg-emerald-600 text-white font-bold text-xs">Paid</Badge>
                                ) : (inv.status || "").toLowerCase() === "partial" || (inv.status || "").toLowerCase() === "partially paid" ? (
                                  <Badge className="bg-amber-600 text-white font-bold text-xs">Partial</Badge>
                                ) : (
                                  <Badge className="bg-rose-600 text-white font-bold text-xs">Unpaid</Badge>
                                )
                              )}
                            </TableCell>
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-6 text-[11px] font-bold text-amber-700 hover:bg-amber-100"
                                onClick={() => handleViewLinkedInvoice({ voucher: inv.no || inv.invoiceNo, party: selectedParty.name })}
                              >
                                View
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-6 text-[11px] font-bold text-rose-600 hover:text-rose-800 hover:bg-rose-50"
                                onClick={() => handleDeleteInvoiceFromCustomer(inv)}
                              >
                                Delete
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                        );
                      });
                    })()}
                  </TableBody>
                </Table>

                {/* Sales Invoices Pagination */}
                {(() => {
                  const partyInvoices = invoiceList.filter(
                    (inv) =>
                      (inv.customerName || inv.party || inv.partyName || "")
                        .toLowerCase()
                        .trim() === selectedParty.name.toLowerCase().trim()
                  );
                  const totalPages = Math.ceil(partyInvoices.length / LEDGER_PAGE_SIZE) || 1;
                  const currentPage = Math.min(invoicesPage, totalPages);
                  if (partyInvoices.length === 0) return null;

                  return (
                    <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t border-border bg-muted/20">
                      <div className="text-xs text-muted-foreground font-semibold">
                        Showing <span className="font-bold text-foreground">{(currentPage - 1) * LEDGER_PAGE_SIZE + 1}</span> to{" "}
                        <span className="font-bold text-foreground">
                          {Math.min(currentPage * LEDGER_PAGE_SIZE, partyInvoices.length)}
                        </span>{" "}
                        of <span className="font-bold text-foreground">{partyInvoices.length}</span> invoices (15 per page)
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 px-3 text-xs font-bold gap-1 bg-background hover:bg-muted"
                          onClick={() => setInvoicesPage((p) => Math.max(1, p - 1))}
                          disabled={currentPage <= 1}
                        >
                          <ChevronLeft className="size-4" /> Previous
                        </Button>
                        <div className="text-xs font-bold px-2.5 py-1 rounded bg-muted text-foreground border border-border">
                          Page {currentPage} of {totalPages}
                        </div>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 px-3 text-xs font-bold gap-1 bg-background hover:bg-muted"
                          onClick={() => setInvoicesPage((p) => Math.min(totalPages, p + 1))}
                          disabled={currentPage >= totalPages}
                        >
                          Next <ChevronRight className="size-4" />
                        </Button>
                      </div>
                    </div>
                  );
                })()}
              </Panel>
            </TabsContent>

            {/* TAB 4: PARTY DETAILS */}
            <TabsContent value="details" className="mt-4">
              <Panel title={`Master Account Profile — ${selectedParty.name}`}>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div className="p-4 rounded-xl border border-border bg-muted/30 space-y-2">
                    <h4 className="font-extrabold text-foreground text-sm border-b pb-2">Business & Contact Info</h4>
                    <p><strong>Party Name:</strong> {selectedParty.name}</p>
                    <p><strong>Shop Name:</strong> {selectedParty.shopName || "N/A"}</p>
                    <p><strong>Account Group:</strong> {selectedParty.group}</p>
                    <p><strong>Account Code:</strong> {selectedParty.code}</p>
                    <p><strong>Mobile Phone:</strong> {selectedParty.mobile || selectedParty.phone || "N/A"}</p>
                    <p><strong>WhatsApp:</strong> {selectedParty.whatsapp || selectedParty.mobile || "N/A"}</p>
                  </div>

                  <div className="p-4 rounded-xl border border-border bg-muted/30 space-y-2">
                    <h4 className="font-extrabold text-foreground text-sm border-b pb-2">Address & Tax Information</h4>
                    <p><strong>Address:</strong> {selectedParty.address || "N/A"}</p>
                    <p><strong>City & State:</strong> {selectedParty.city}, {selectedParty.state || "Gujarat"} ({selectedParty.pincode || "—"})</p>
                    <p><strong>GSTIN:</strong> {selectedParty.gstin || "N/A"}</p>
                    <p><strong>PAN:</strong> {selectedParty.pan || "N/A"}</p>
                    <p><strong>Payment Terms:</strong> {selectedParty.paymentTerms || 30} Days</p>
                  </div>
                </div>
              </Panel>
            </TabsContent>
          </Tabs>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODALS: ADD/EDIT PARTY, JAMA, DIYA, TX, INVOICE LINKAGE, STATEMENT, REPORTS*/}
      {/* ========================================================================= */}
      <Dialog open={isAccountModalOpen} onOpenChange={setIsAccountModalOpen}>
        <DialogContent className="sm:max-w-3xl border-amber-400 shadow-2xl max-h-[92vh] overflow-y-auto rounded-2xl p-6">
          <form onSubmit={handleSaveAccountMaster}>
            <DialogHeader className="border-b border-border pb-3">
              <DialogTitle className="flex items-center gap-2 text-base font-extrabold text-amber-900 dark:text-amber-200">
                <Building className="size-5 text-amber-600" />
                {modalMode === "ADD" ? "Create Customer Party Profile" : `Edit Profile — ${name}`}
              </DialogTitle>
              <DialogDescription className="text-xs">
                Enter complete customer details, shop name, tax registration, and opening balance settings.
              </DialogDescription>
            </DialogHeader>

            <div className="py-4 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-muted/40 p-3.5 rounded-xl border border-border/80">
                <div className="grid gap-1">
                  <Label className="font-extrabold text-foreground">
                    Customer / Party Name <span className="text-amber-500 font-bold">*</span>
                  </Label>
                  <Input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Enter Customer / Party Name"
                    className="bg-background font-bold text-xs"
                    required
                  />
                </div>

                <div className="grid gap-1">
                  <Label className="font-extrabold text-foreground">Shop / Firm Name</Label>
                  <Input
                    value={shopName}
                    onChange={(e) => setShopName(e.target.value)}
                    placeholder="Enter Shop / Firm Name"
                    className="bg-background font-bold text-xs"
                  />
                </div>

                <div className="grid gap-1">
                  <Label className="font-extrabold text-foreground">Customer Code / No</Label>
                  <Input
                    value={acNo}
                    onChange={(e) => setAcNo(e.target.value)}
                    placeholder="1001"
                    className="bg-background font-mono text-xs"
                  />
                </div>
              </div>

              {/* OPENING BALANCE BOX */}
              <div className="p-3.5 rounded-xl border-2 border-amber-300 bg-amber-50/70 dark:bg-amber-950/40 space-y-3">
                <span className="font-extrabold text-amber-900 dark:text-amber-200 text-xs uppercase tracking-wider flex items-center gap-1.5">
                  <Scale className="size-4 text-amber-600" /> Opening Balance & Financial Terms
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="bg-background p-2.5 rounded-lg border border-amber-200 space-y-1">
                    <Label className="font-bold text-amber-900 dark:text-amber-200">Opening Balance (₹)</Label>
                    <Input
                      type="number"
                      value={openingAmount}
                      onChange={(e) => setOpeningAmount(e.target.value)}
                      className="h-8 text-xs font-extrabold text-amber-800"
                      placeholder="0.00"
                    />
                  </div>

                  <div className="bg-background p-2.5 rounded-lg border border-border space-y-1">
                    <Label className="font-bold text-foreground">Balance Type</Label>
                    <Select value={openingType} onValueChange={(v: any) => setOpeningType(v)}>
                      <SelectTrigger className="h-8 text-xs font-bold">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Receivable">Receivable (Lena Hai / Dr)</SelectItem>
                        <SelectItem value="Payable">Payable (Dena Hai / Cr)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>

              {/* Contact, Location & Tax Info Tabs */}
              <Tabs defaultValue="contact" className="w-full">
                <TabsList className="bg-muted/50 p-1 border border-border/60">
                  <TabsTrigger value="contact" className="text-xs font-semibold">Contact & Address</TabsTrigger>
                  <TabsTrigger value="tax" className="text-xs font-semibold">GSTIN & PAN</TabsTrigger>
                </TabsList>

                <TabsContent value="contact" className="mt-3 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="grid gap-1">
                      <Label className="font-semibold text-foreground">Mobile Phone</Label>
                      <Input
                        value={mobile}
                        onChange={(e) => setMobile(e.target.value)}
                        placeholder="Mobile Number"
                      />
                    </div>
                    <div className="grid gap-1">
                      <Label className="font-semibold text-foreground">WhatsApp Number</Label>
                      <Input
                        value={whatsapp}
                        onChange={(e) => setWhatsapp(e.target.value)}
                        placeholder="WhatsApp Number"
                      />
                    </div>
                    <div className="grid gap-1">
                      <Label className="font-semibold text-foreground">City</Label>
                      <Input value={city} onChange={(e) => setCity(e.target.value)} placeholder="City Name" />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="grid gap-1">
                      <Label className="font-semibold text-foreground">Full Address</Label>
                      <Input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Full Address" />
                    </div>
                    <div className="grid gap-1">
                      <Label className="font-semibold text-foreground">State & Pincode</Label>
                      <div className="flex gap-2">
                        <Input value={state} onChange={(e) => setState(e.target.value)} placeholder="State" />
                        <Input value={pincode} onChange={(e) => setPincode(e.target.value)} placeholder="Pincode" />
                      </div>
                    </div>
                  </div>
                </TabsContent>

                <TabsContent value="tax" className="mt-3 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="grid gap-1">
                      <Label className="font-semibold text-foreground">GSTIN</Label>
                      <Input value={gstin} onChange={(e) => setGstin(e.target.value)} placeholder="GSTIN Number" className="uppercase font-mono text-xs" />
                    </div>
                    <div className="grid gap-1">
                      <Label className="font-semibold text-foreground">PAN</Label>
                      <Input value={pan} onChange={(e) => setPan(e.target.value)} placeholder="PAN Number" className="uppercase font-mono text-xs" />
                    </div>
                  </div>
                </TabsContent>
              </Tabs>
            </div>

            <DialogFooter className="border-t border-border pt-3 flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setIsAccountModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" className="font-bold bg-amber-600 hover:bg-amber-700 text-white">
                <CheckCircle2 className="size-4 mr-1" /> Save Customer Profile
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* UNIVERSAL PROFESSIONAL PAYMENT SETTLEMENT (CASH & METAL) MODAL */}
      <Dialog open={isSettlementModalOpen} onOpenChange={setIsSettlementModalOpen}>
        <DialogContent className="sm:max-w-2xl border-2 border-amber-500/70 shadow-2xl rounded-3xl p-6 bg-background max-h-[92vh] overflow-y-auto">
          <form onSubmit={handleSavePaymentSettlement}>
            <DialogHeader className="border-b border-border pb-3">
              <div className="flex items-center justify-between">
                <DialogTitle className="flex items-center gap-2.5 text-lg font-black text-foreground">
                  <div className="p-2 rounded-xl bg-gradient-to-br from-amber-500 to-emerald-600 text-white shadow-sm">
                    <Zap className="size-5" />
                  </div>
                  <span>Receive Payment & Metal Settlement</span>
                </DialogTitle>
              </div>
              <DialogDescription className="text-xs text-muted-foreground mt-1">
                Record customer receipt via Cash/Bank or Physical Metal with real-time Khata & Metal balance deduction.
              </DialogDescription>
            </DialogHeader>

            {/* PARTY LIVE BALANCE STATUS BANNER */}
            <div className="mt-4 p-3.5 rounded-2xl bg-gradient-to-r from-amber-500/10 via-emerald-500/10 to-amber-500/5 border border-amber-300/60 dark:border-amber-700/60">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-muted-foreground">Customer Party</span>
                  <h4 className="text-base font-black text-foreground flex items-center gap-1.5">
                    {selectedParty?.name}
                    <Badge variant="outline" className="text-[10px] font-bold border-amber-400 text-amber-800 bg-amber-50 dark:bg-amber-950/40">
                      {selectedParty?.code}
                    </Badge>
                  </h4>
                </div>

                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <span className="text-[10px] font-bold uppercase text-muted-foreground">Cash Outstanding</span>
                    <p className={`text-sm font-black ${currentPartyCash > 0 ? "text-amber-600 dark:text-amber-400" : currentPartyCash < 0 ? "text-emerald-600" : "text-slate-500"}`}>
                      {currentPartyCash > 0 ? `Lena: ${inr(currentPartyCash)}` : currentPartyCash < 0 ? `Dena: ${inr(Math.abs(currentPartyCash))}` : "Settled (₹0)"}
                    </p>
                  </div>
                  <div className="h-7 w-px bg-border" />
                  <div className="text-right">
                    <span className="text-[10px] font-bold uppercase text-muted-foreground flex items-center gap-1 justify-end">
                      <Scale className="size-3 text-amber-600" /> Fine Gold Due
                    </span>
                    <p className={`text-sm font-black ${currentPartyGold > 0 ? "text-amber-600 dark:text-amber-400" : currentPartyGold < 0 ? "text-emerald-600" : "text-slate-500"}`}>
                      {currentPartyGold > 0 ? `${grams(currentPartyGold)} Lena` : currentPartyGold < 0 ? `${grams(Math.abs(currentPartyGold))} Dena` : "Settled (0g)"}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* STEP 1: PAYMENT TYPE SELECTION (AMOUNT VS METAL) */}
            <div className="mt-4 space-y-2">
              <Label className="text-xs font-black text-foreground uppercase tracking-wider">
                1. Select Payment Medium (Customer ne kya diya?)
              </Label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setSettlementMode("AMOUNT")}
                  className={`flex items-center gap-3 p-3.5 rounded-2xl border-2 text-left transition-all cursor-pointer ${
                    settlementMode === "AMOUNT"
                      ? "border-emerald-600 bg-emerald-50/80 dark:bg-emerald-950/50 shadow-md ring-2 ring-emerald-500/20"
                      : "border-border hover:border-emerald-300 bg-card/60"
                  }`}
                >
                  <div className={`p-2.5 rounded-xl ${settlementMode === "AMOUNT" ? "bg-emerald-600 text-white" : "bg-muted text-muted-foreground"}`}>
                    <WalletCards className="size-5" />
                  </div>
                  <div>
                    <p className="text-xs font-black text-foreground">Amount (Cash / Bank / UPI)</p>
                    <p className="text-[11px] text-muted-foreground">Customer pays in rupees (₹)</p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setSettlementMode("METAL")}
                  className={`flex items-center gap-3 p-3.5 rounded-2xl border-2 text-left transition-all cursor-pointer ${
                    settlementMode === "METAL"
                      ? "border-amber-600 bg-amber-50/80 dark:bg-amber-950/50 shadow-md ring-2 ring-amber-500/20"
                      : "border-border hover:border-amber-300 bg-card/60"
                  }`}
                >
                  <div className={`p-2.5 rounded-xl ${settlementMode === "METAL" ? "bg-amber-600 text-white" : "bg-muted text-muted-foreground"}`}>
                    <Scale className="size-5" />
                  </div>
                  <div>
                    <p className="text-xs font-black text-foreground">Physical Metal (Gold / Silver)</p>
                    <p className="text-[11px] text-muted-foreground">Customer deposits raw/fine metal (g)</p>
                  </div>
                </button>
              </div>
            </div>

            {/* STEP 2: MODE-SPECIFIC INPUTS & SETTLEMENT LOGIC */}
            {settlementMode === "AMOUNT" ? (
              /* --- AMOUNT PAYMENT DETAILS --- */
              <div className="mt-4 p-4 rounded-2xl border border-emerald-300/80 bg-emerald-50/30 dark:bg-emerald-950/20 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="grid gap-1">
                    <div className="flex justify-between items-center">
                      <Label className="font-black text-xs text-foreground">Jama Amount (₹) *</Label>
                      {currentPartyCash > 0 && (
                        <button
                          type="button"
                          onClick={() => setPayAmount(String(currentPartyCash))}
                          className="text-[10px] font-bold text-emerald-700 hover:underline cursor-pointer"
                        >
                          Full Dues: {inr(currentPartyCash)}
                        </button>
                      )}
                    </div>
                    <Input
                      type="number"
                      step="any"
                      value={payAmount}
                      onChange={(e) => setPayAmount(e.target.value)}
                      placeholder="e.g. 450000"
                      className="font-black text-base text-emerald-700 dark:text-emerald-300 bg-background h-10"
                      required
                    />
                  </div>

                  <div className="grid gap-1">
                    <Label className="font-black text-xs text-foreground">Payment Mode</Label>
                    <Select value={settlementPayMode} onValueChange={setSettlementPayMode}>
                      <SelectTrigger className="bg-background text-xs font-semibold h-10">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Cash">Cash Counter</SelectItem>
                        <SelectItem value="UPI">UPI / QR Payment</SelectItem>
                        <SelectItem value="Bank">Bank Transfer / NEFT / RTGS</SelectItem>
                        <SelectItem value="Cheque">Cheque</SelectItem>
                        <SelectItem value="Other">Other / Adjustment</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {/* SETTLEMENT OPTION CARDS: COMBINED GOLD CUT VS ONLY AMOUNT */}
                <div className="space-y-2 pt-1">
                  <Label className="text-xs font-black text-foreground flex items-center gap-1.5">
                    Deduction Logic (Amount ke saath gold bhi deduct karna hai?)
                  </Label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {/* OPTION 1: DEDUCT CASH & GOLD (BHAAV KAAT) */}
                    <div
                      onClick={() => setAmountSettlementType("AMOUNT_AND_GOLD")}
                      className={`p-3 rounded-xl border-2 cursor-pointer transition-all space-y-1.5 ${
                        amountSettlementType === "AMOUNT_AND_GOLD"
                          ? "border-amber-600 bg-amber-100/50 dark:bg-amber-950/60 shadow-xs ring-1 ring-amber-500/20"
                          : "border-border hover:border-amber-300 bg-background"
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="radio"
                          name="amountSettlement"
                          checked={amountSettlementType === "AMOUNT_AND_GOLD"}
                          onChange={() => setAmountSettlementType("AMOUNT_AND_GOLD")}
                          className="accent-amber-600 size-4 cursor-pointer"
                        />
                        <span className="text-xs font-black text-amber-900 dark:text-amber-200">
                          ⚡ Amount & Gold Dono Deduct (Bhaav Kaat)
                        </span>
                      </div>
                      <p className="text-[11px] text-muted-foreground leading-snug pl-6">
                        Rate fix karke Amount ke saath utna rate ka <strong>Gold balance bhi deduct hoga</strong>.
                      </p>
                    </div>

                    {/* OPTION 2: ONLY DEDUCT CASH */}
                    <div
                      onClick={() => setAmountSettlementType("AMOUNT_ONLY")}
                      className={`p-3 rounded-xl border-2 cursor-pointer transition-all space-y-1.5 ${
                        amountSettlementType === "AMOUNT_ONLY"
                          ? "border-emerald-600 bg-emerald-100/50 dark:bg-emerald-950/60 shadow-xs ring-1 ring-emerald-500/20"
                          : "border-border hover:border-emerald-300 bg-background"
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="radio"
                          name="amountSettlement"
                          checked={amountSettlementType === "AMOUNT_ONLY"}
                          onChange={() => setAmountSettlementType("AMOUNT_ONLY")}
                          className="accent-emerald-600 size-4 cursor-pointer"
                        />
                        <span className="text-xs font-black text-emerald-900 dark:text-emerald-200">
                          💵 Sirf Cash Deduct (Gold Unchanged)
                        </span>
                      </div>
                      <p className="text-[11px] text-muted-foreground leading-snug pl-6">
                        Sirf Cash Lena kam hoga. Customer ka <strong>Gold balance bilkul touch nahi hoga</strong>.
                      </p>
                    </div>
                  </div>
                </div>

                {/* RATE CUT CONFIGURATION WHEN DEDUCTING GOLD */}
                {amountSettlementType === "AMOUNT_AND_GOLD" && (
                  <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-300 dark:border-amber-800 space-y-2.5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="grid gap-1">
                        <Label className="text-xs font-bold text-amber-900 dark:text-amber-200">Gold Rate / Gram (₹) *</Label>
                        <Input
                          type="number"
                          step="any"
                          value={amountGoldRate}
                          onChange={(e) => setAmountGoldRate(e.target.value)}
                          placeholder="e.g. 9000"
                          className="font-bold text-xs bg-background h-9"
                          required
                        />
                      </div>
                      <div className="grid gap-1">
                        <Label className="text-xs font-bold text-amber-900 dark:text-amber-200">
                          Equivalent Fine Gold (g)
                        </Label>
                        <Input
                          type="number"
                          step="any"
                          value={amountGoldWeight || (computedEquivalentGold > 0 ? String(computedEquivalentGold) : "")}
                          onChange={(e) => setAmountGoldWeight(e.target.value)}
                          placeholder="Auto calculated (Amt / Rate)"
                          className="font-black text-xs text-amber-800 dark:text-amber-300 bg-background h-9"
                        />
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-[11px] font-semibold text-amber-900 dark:text-amber-200 bg-amber-200/40 dark:bg-amber-900/40 px-2.5 py-1 rounded-lg">
                      <span>Formula: ₹{numPayAmount.toLocaleString("en-IN")} ÷ ₹{numAmountRate}/g</span>
                      <span className="font-extrabold text-amber-800 dark:text-amber-100">
                        = {computedEquivalentGold.toFixed(3)} g Fine Gold Deduct
                      </span>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              /* --- METAL PAYMENT DETAILS --- */
              <div className="mt-4 p-4 rounded-2xl border border-amber-300/80 bg-amber-50/30 dark:bg-amber-950/20 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="grid gap-1">
                    <Label className="font-black text-xs text-foreground">Metal Type</Label>
                    <Select value={metalChoice} onValueChange={(v: any) => setMetalChoice(v)}>
                      <SelectTrigger className="bg-background text-xs font-semibold h-10">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Gold">Gold (Fine / Raw)</SelectItem>
                        <SelectItem value="Silver">Silver</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="grid gap-1">
                    <Label className="font-black text-xs text-foreground">Gross Weight (g) *</Label>
                    <Input
                      type="number"
                      step="any"
                      value={metalGrossWeight}
                      onChange={(e) => setMetalGrossWeight(e.target.value)}
                      placeholder="e.g. 100.000"
                      className="font-black text-base text-amber-800 dark:text-amber-300 bg-background h-10"
                      required
                    />
                  </div>

                  <div className="grid gap-1">
                    <Label className="font-black text-xs text-foreground">Purity / Touch (%)</Label>
                    <Input
                      type="number"
                      step="any"
                      value={metalTouchPercent}
                      onChange={(e) => setMetalTouchPercent(e.target.value)}
                      placeholder="e.g. 91.6, 99.5, 100"
                      className="font-bold text-xs bg-background h-10"
                      required
                    />
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-amber-200/40 dark:bg-amber-900/30 flex items-center justify-between text-xs font-black text-amber-900 dark:text-amber-200">
                  <span>Net Fine Weight:</span>
                  <span className="text-sm font-black text-amber-800 dark:text-amber-100">
                    {computedMetalFine.toFixed(3)} g Fine {metalChoice}
                  </span>
                </div>

                {/* SETTLEMENT OPTION CARDS: PURE METAL VS METAL + CASH VALUE */}
                <div className="space-y-2 pt-1">
                  <Label className="text-xs font-black text-foreground flex items-center gap-1.5">
                    Metal Deduction Logic (Sirf gold deduct karein ya cash balance me bhi credit karein?)
                  </Label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {/* OPTION 1: PURE METAL ONLY */}
                    <div
                      onClick={() => setMetalSettlementType("METAL_ONLY")}
                      className={`p-3 rounded-xl border-2 cursor-pointer transition-all space-y-1.5 ${
                        metalSettlementType === "METAL_ONLY"
                          ? "border-amber-600 bg-amber-100/50 dark:bg-amber-950/60 shadow-xs ring-1 ring-amber-500/20"
                          : "border-border hover:border-amber-300 bg-background"
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="radio"
                          name="metalSettlement"
                          checked={metalSettlementType === "METAL_ONLY"}
                          onChange={() => setMetalSettlementType("METAL_ONLY")}
                          className="accent-amber-600 size-4 cursor-pointer"
                        />
                        <span className="text-xs font-black text-amber-900 dark:text-amber-200">
                          🪙 Sirf Metal Deduct (Pure Metal Khata)
                        </span>
                      </div>
                      <p className="text-[11px] text-muted-foreground leading-snug pl-6">
                        Sirf Gold/Silver khata se <strong>{computedMetalFine}g deduct hoga</strong>. Cash balance untouched rahega.
                      </p>
                    </div>

                    {/* OPTION 2: METAL + CASH CREDIT */}
                    <div
                      onClick={() => setMetalSettlementType("METAL_AND_CASH")}
                      className={`p-3 rounded-xl border-2 cursor-pointer transition-all space-y-1.5 ${
                        metalSettlementType === "METAL_AND_CASH"
                          ? "border-emerald-600 bg-emerald-100/50 dark:bg-emerald-950/60 shadow-xs ring-1 ring-emerald-500/20"
                          : "border-border hover:border-emerald-300 bg-background"
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="radio"
                          name="metalSettlement"
                          checked={metalSettlementType === "METAL_AND_CASH"}
                          onChange={() => setMetalSettlementType("METAL_AND_CASH")}
                          className="accent-emerald-600 size-4 cursor-pointer"
                        />
                        <span className="text-xs font-black text-emerald-900 dark:text-emerald-200">
                          🔄 Metal + Cash Dono Deduct (Rate Fix)
                        </span>
                      </div>
                      <p className="text-[11px] text-muted-foreground leading-snug pl-6">
                        Metal jama hoga aur uska rate tay karke <strong>Cash lena balance se bhi amount deduct hoga</strong>.
                      </p>
                    </div>
                  </div>
                </div>

                {/* RATE INPUT WHEN METAL CONVERTS TO CASH VALUE */}
                {metalSettlementType === "METAL_AND_CASH" && (
                  <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-300 dark:border-emerald-800 space-y-2.5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="grid gap-1">
                        <Label className="text-xs font-bold text-emerald-900 dark:text-emerald-200">Rate / Gram (₹) *</Label>
                        <Input
                          type="number"
                          step="any"
                          value={metalCashRate}
                          onChange={(e) => setMetalCashRate(e.target.value)}
                          placeholder="e.g. 9000"
                          className="font-bold text-xs bg-background h-9"
                          required
                        />
                      </div>
                      <div className="grid gap-1">
                        <Label className="text-xs font-bold text-emerald-900 dark:text-emerald-200">
                          Calculated Cash Value (₹)
                        </Label>
                        <Input
                          type="text"
                          readOnly
                          value={inr(computedMetalCashValue)}
                          className="font-black text-xs text-emerald-800 dark:text-emerald-300 bg-background h-9"
                        />
                      </div>
                    </div>
                    <p className="text-[11px] font-semibold text-emerald-800 dark:text-emerald-200">
                      Calculation: {computedMetalFine.toFixed(3)}g × ₹{numMetalRate}/g = ₹{computedMetalCashValue.toLocaleString("en-IN")} credited to Cash Khata.
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* COMMON FIELDS: DATE, REF NO, NOTES */}
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="grid gap-1">
                <Label className="font-semibold text-foreground">Date</Label>
                <Input
                  type="date"
                  value={settlementDate}
                  onChange={(e) => setSettlementDate(e.target.value)}
                  className="bg-background text-xs font-semibold h-9"
                />
              </div>
              <div className="grid gap-1">
                <Label className="font-semibold text-foreground">Ref / Voucher No (Optional)</Label>
                <Input
                  value={settlementRef}
                  onChange={(e) => setSettlementRef(e.target.value)}
                  placeholder="e.g. UPI-4921 / Rcpt"
                  className="bg-background text-xs font-mono h-9"
                />
              </div>
              <div className="grid gap-1">
                <Label className="font-semibold text-foreground">Notes / Remarks</Label>
                <Input
                  value={settlementNotes}
                  onChange={(e) => setSettlementNotes(e.target.value)}
                  placeholder="Payment remarks..."
                  className="bg-background text-xs h-9"
                />
              </div>
            </div>

            {/* LIVE BALANCE IMPACT PREVIEW CARD */}
            <div className="mt-4 p-3.5 rounded-2xl bg-slate-900 text-white shadow-inner space-y-2 border border-slate-700">
              <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                <span className="text-xs font-black text-amber-400 flex items-center gap-1.5 uppercase tracking-wider">
                  <Sparkles className="size-3.5 text-amber-400" /> Live Balance Impact Preview
                </span>
                <span className="text-[10px] text-slate-400">Values update in real-time</span>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center text-xs">
                <div className="p-2 rounded-xl bg-slate-800/80">
                  <span className="text-[10px] text-slate-400 font-bold block">Current Balance</span>
                  <p className="font-black text-amber-300 mt-0.5">
                    {currentPartyCash > 0 ? `₹${currentPartyCash.toLocaleString("en-IN")} Lena` : "₹0"}
                  </p>
                  <p className="text-[11px] text-slate-300 font-semibold">
                    {currentPartyGold > 0 ? `${currentPartyGold.toFixed(3)}g Gold Lena` : "0g"}
                  </p>
                </div>

                <div className="p-2 rounded-xl bg-rose-950/40 border border-rose-800/40">
                  <span className="text-[10px] text-rose-300 font-bold block">This Deduction (-)</span>
                  <p className="font-black text-rose-400 mt-0.5">
                    {projectedCashDeduction > 0 ? `- ₹${projectedCashDeduction.toLocaleString("en-IN")}` : "₹0"}
                  </p>
                  <p className="text-[11px] text-rose-300 font-semibold">
                    {projectedGoldDeduction > 0 ? `- ${projectedGoldDeduction.toFixed(3)}g Gold` : "0g"}
                  </p>
                </div>

                <div className="p-2 rounded-xl bg-emerald-950/50 border border-emerald-700/50">
                  <span className="text-[10px] text-emerald-300 font-bold block">New Balance After Settle</span>
                  <p className="font-black text-emerald-400 mt-0.5">
                    {projectedNewCash > 0
                      ? `₹${projectedNewCash.toLocaleString("en-IN")} Lena`
                      : projectedNewCash < 0
                      ? `₹${Math.abs(projectedNewCash).toLocaleString("en-IN")} Dena`
                      : "Settled (₹0)"}
                  </p>
                  <p className="text-[11px] text-emerald-300 font-semibold">
                    {projectedNewGold > 0
                      ? `${projectedNewGold.toFixed(3)}g Gold Lena`
                      : projectedNewGold < 0
                      ? `${Math.abs(projectedNewGold).toFixed(3)}g Dena`
                      : "Gold Settled (0g)"}
                  </p>
                </div>
              </div>
            </div>

            <DialogFooter className="border-t border-border pt-3 mt-4 flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setIsSettlementModalOpen(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={settlementLoading}
                className="font-black bg-gradient-to-r from-emerald-600 to-amber-600 hover:from-emerald-700 hover:to-amber-700 text-white shadow-md gap-2"
              >
                {settlementLoading ? (
                  <span>Recording...</span>
                ) : (
                  <>
                    <CheckCircle2 className="size-4" /> Confirm & Record Settlement Voucher
                  </>
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* RECEIVE PAYMENT / RECEIPT MODAL */}
      <Dialog open={isJamaOpen} onOpenChange={setIsJamaOpen}>
        <DialogContent className="sm:max-w-lg border-emerald-500 shadow-2xl rounded-2xl p-6">
          <form onSubmit={handleSaveJamaVoucher}>
            <DialogHeader className="border-b border-border pb-3">
              <DialogTitle className="flex items-center gap-2 text-base font-extrabold text-emerald-900 dark:text-emerald-200">
                <Receipt className="size-5 text-emerald-600" />
                Receive Payment — Credit / Receipt Voucher
              </DialogTitle>
            </DialogHeader>

            <div className="py-4 space-y-3.5 text-xs">
              <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300">
                <p className="text-[11px] font-bold text-emerald-900 dark:text-emerald-200">Customer Party</p>
                <p className="text-sm font-black text-foreground">{selectedParty?.name}</p>
                <p className="text-[11px] text-emerald-700 dark:text-emerald-400">
                  Current Dues: {selectedParty?.outstanding > 0 ? inr(selectedParty?.outstanding) : "No Dues"}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="grid gap-1">
                  <Label className="font-extrabold text-foreground">Receipt Amount (₹) *</Label>
                  <Input
                    type="number"
                    value={jamaAmount}
                    onChange={(e) => setJamaAmount(e.target.value)}
                    placeholder="e.g. 40000"
                    className="font-extrabold text-sm text-emerald-700 bg-background"
                    required
                  />
                </div>
                <div className="grid gap-1">
                  <Label className="font-extrabold text-foreground">Receipt Date</Label>
                  <Input
                    type="date"
                    value={jamaDate}
                    onChange={(e) => setJamaDate(e.target.value)}
                    className="font-semibold text-xs bg-background cursor-pointer"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="grid gap-1">
                  <Label className="font-semibold text-foreground">Payment Mode</Label>
                  <Select value={jamaMode} onValueChange={setJamaMode}>
                    <SelectTrigger className="bg-background text-xs font-semibold h-9">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Cash">Cash</SelectItem>
                      <SelectItem value="UPI / Bank Transfer">UPI / Bank Transfer</SelectItem>
                      <SelectItem value="Cheque">Cheque</SelectItem>
                      <SelectItem value="RTGS / NEFT">RTGS / NEFT</SelectItem>
                      <SelectItem value="Other">Other</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="grid gap-1">
                  <Label className="font-semibold text-foreground">Ref / Txn Number</Label>
                  <Input
                    value={jamaRef}
                    onChange={(e) => setJamaRef(e.target.value)}
                    placeholder="e.g. UPI-992100"
                    className="bg-background font-mono text-xs"
                  />
                </div>
              </div>

              <div className="grid gap-1">
                <Label className="font-semibold text-foreground">Notes / Remarks</Label>
                <Input
                  value={jamaNotes}
                  onChange={(e) => setJamaNotes(e.target.value)}
                  placeholder="Partial payment against invoice..."
                  className="bg-background text-xs"
                />
              </div>
            </div>

            <DialogFooter className="border-t border-border pt-3 flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setIsJamaOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" className="font-bold bg-emerald-600 hover:bg-emerald-700 text-white">
                <CheckCircle2 className="size-4 mr-1" /> Post Receipt (Credit / Cr)
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* MAKE PAYMENT / PAYMENT MODAL */}
      <Dialog open={isDiyaOpen} onOpenChange={setIsDiyaOpen}>
        <DialogContent className="sm:max-w-lg border-rose-500 shadow-2xl rounded-2xl p-6">
          <form onSubmit={handleSaveDiyaVoucher}>
            <DialogHeader className="border-b border-border pb-3">
              <DialogTitle className="flex items-center gap-2 text-base font-extrabold text-rose-900 dark:text-rose-200">
                <Wallet className="size-5 text-rose-600" />
                Make Payment — Debit / Payment Voucher
              </DialogTitle>
            </DialogHeader>

            <div className="py-4 space-y-3.5 text-xs">
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300">
                <p className="text-[11px] font-bold text-rose-900 dark:text-rose-200">Customer / Party</p>
                <p className="text-sm font-black text-foreground">{selectedParty?.name}</p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="grid gap-1">
                  <Label className="font-extrabold text-foreground">Payment Amount (₹) *</Label>
                  <Input
                    type="number"
                    value={diyaAmount}
                    onChange={(e) => setDiyaAmount(e.target.value)}
                    placeholder="e.g. 25000"
                    className="font-extrabold text-sm text-rose-700 bg-background"
                    required
                  />
                </div>
                <div className="grid gap-1">
                  <Label className="font-extrabold text-foreground">Payment Date</Label>
                  <Input
                    type="date"
                    value={diyaDate}
                    onChange={(e) => setDiyaDate(e.target.value)}
                    className="font-semibold text-xs bg-background cursor-pointer"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="grid gap-1">
                  <Label className="font-semibold text-foreground">Payment Mode</Label>
                  <Select value={diyaMode} onValueChange={setDiyaMode}>
                    <SelectTrigger className="bg-background text-xs font-semibold h-9">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Cash">Cash</SelectItem>
                      <SelectItem value="Bank Transfer / RTGS">Bank Transfer / RTGS</SelectItem>
                      <SelectItem value="Cheque">Cheque</SelectItem>
                      <SelectItem value="UPI">UPI</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="grid gap-1">
                  <Label className="font-semibold text-foreground">Ref / Cheque Number</Label>
                  <Input
                    value={diyaRef}
                    onChange={(e) => setDiyaRef(e.target.value)}
                    placeholder="e.g. CHQ-99120"
                    className="bg-background font-mono text-xs"
                  />
                </div>
              </div>

              <div className="grid gap-1">
                <Label className="font-semibold text-foreground">Notes / Remarks</Label>
                <Input
                  value={diyaNotes}
                  onChange={(e) => setDiyaNotes(e.target.value)}
                  placeholder="Payment made against purchase/refund..."
                  className="bg-background text-xs"
                />
              </div>
            </div>

            <DialogFooter className="border-t border-border pt-3 flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setIsDiyaOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" className="font-bold bg-rose-600 hover:bg-rose-700 text-white">
                <CheckCircle2 className="size-4 mr-1" /> Post Payment (Debit / Dr)
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* BUSINESS TRANSACTION VOUCHER MODAL */}
      <Dialog open={isTxModalOpen} onOpenChange={setIsTxModalOpen}>
        <DialogContent className="sm:max-w-md border-amber-400 shadow-2xl rounded-2xl p-6">
          <form onSubmit={handleSaveTransactionVoucher}>
            <DialogHeader className="border-b border-border pb-3">
              <DialogTitle className="flex items-center gap-2 text-base font-extrabold text-amber-900 dark:text-amber-200">
                <Plus className="size-5 text-amber-600" />
                Record Business Transaction — {txType}
              </DialogTitle>
            </DialogHeader>

            <div className="py-4 space-y-3.5 text-xs">
              <div className="grid gap-1">
                <Label className="font-bold text-foreground">Transaction Type</Label>
                <Select value={txType} onValueChange={setTxType}>
                  <SelectTrigger className="bg-background font-bold text-xs h-9">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Credit Sale">Credit Sale</SelectItem>
                    <SelectItem value="Cash Sale">Cash Sale</SelectItem>
                    <SelectItem value="Purchase">Purchase</SelectItem>
                    <SelectItem value="Sales Return">Sales Return</SelectItem>
                    <SelectItem value="Purchase Return">Purchase Return</SelectItem>
                    <SelectItem value="Credit Note">Credit Note</SelectItem>
                    <SelectItem value="Debit Note">Debit Note</SelectItem>
                    <SelectItem value="Manual Adjustment">Manual Adjustment</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="grid gap-1">
                  <Label className="font-extrabold text-foreground">Amount (₹) *</Label>
                  <Input
                    type="number"
                    value={txAmount}
                    onChange={(e) => setTxAmount(e.target.value)}
                    placeholder="100000"
                    className="font-extrabold text-sm text-foreground bg-background"
                    required
                  />
                </div>
                <div className="grid gap-1">
                  <Label className="font-extrabold text-foreground">Transaction Date</Label>
                  <Input
                    type="date"
                    value={txDate}
                    onChange={(e) => setTxDate(e.target.value)}
                    className="font-semibold text-xs bg-background cursor-pointer"
                  />
                </div>
              </div>

              <div className="grid gap-1">
                <Label className="font-semibold text-foreground">Particulars / Description</Label>
                <Input
                  value={txParticulars}
                  onChange={(e) => setTxParticulars(e.target.value)}
                  placeholder="e.g. 22K Jewellery Sale Invoice #SAL-1001"
                  className="bg-background text-xs"
                />
              </div>

              <div className="grid gap-1">
                <Label className="font-semibold text-foreground">Linked Invoice / Ref #</Label>
                <Input
                  value={txInvoiceNo}
                  onChange={(e) => setTxInvoiceNo(e.target.value)}
                  placeholder="e.g. SAL-1001"
                  className="bg-background font-mono text-xs"
                />
              </div>
            </div>

            <DialogFooter className="border-t border-border pt-3 flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setIsTxModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" className="font-bold bg-amber-600 hover:bg-amber-700 text-white">
                <CheckCircle2 className="size-4 mr-1" /> Post Transaction
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* GOLD RECEIPT (RECEIVE METAL) MODAL */}
      <Dialog open={isGoldJamaOpen} onOpenChange={setIsGoldJamaOpen}>
        <DialogContent className="sm:max-w-lg border-amber-500 shadow-2xl rounded-2xl p-6">
          <form onSubmit={handleSaveGoldJamaVoucher}>
            <DialogHeader className="border-b border-border pb-3">
              <DialogTitle className="flex items-center gap-2 text-base font-extrabold text-amber-950 dark:text-amber-100">
                <Scale className="size-5 text-amber-600" />
                Gold Receipt (Inward / Credit) — Voucher
              </DialogTitle>
            </DialogHeader>

            <div className="py-4 space-y-3.5 text-xs">
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300">
                <p className="text-[11px] font-bold text-amber-900 dark:text-amber-200">Customer / Party Name</p>
                <p className="text-sm font-black text-foreground">{selectedParty?.name}</p>
                <p className="text-[11px] text-amber-700 dark:text-amber-300">
                  Current Fine Gold Balance: {grams(selectedParty?.goldBalance || 0)}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="grid gap-1">
                  <Label className="font-extrabold text-foreground">Gross Weight (grams) *</Label>
                  <Input
                    type="number"
                    step="0.001"
                    value={goldJamaGross}
                    onChange={(e) => setGoldJamaGross(e.target.value)}
                    placeholder="e.g. 10.500"
                    className="font-extrabold text-sm text-amber-800 bg-background"
                    required
                  />
                </div>

                <div className="grid gap-1">
                  <Label className="font-extrabold text-foreground">Purity % (Tuch) *</Label>
                  <Input
                    type="number"
                    step="0.01"
                    value={goldJamaPurity}
                    onChange={(e) => setGoldJamaPurity(e.target.value)}
                    placeholder="e.g. 99.5 or 91.6"
                    className="font-bold text-sm bg-background"
                    required
                  />
                </div>
              </div>

              {/* Live calculated fine weight preview */}
              {Number(goldJamaGross) > 0 && (
                <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 flex justify-between items-center">
                  <span className="font-bold text-emerald-900 dark:text-emerald-200">Calculated Fine Weight:</span>
                  <Badge className="bg-emerald-700 text-white font-black text-xs">
                    {grams((Number(goldJamaGross) * (Number(goldJamaPurity) || 100)) / 100)} Fine Gold
                  </Badge>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div className="grid gap-1">
                  <Label className="font-semibold text-foreground">Receipt Date</Label>
                  <Input
                    type="date"
                    value={goldJamaDate}
                    onChange={(e) => setGoldJamaDate(e.target.value)}
                    className="font-semibold text-xs bg-background cursor-pointer"
                  />
                </div>

                <div className="grid gap-1">
                  <Label className="font-semibold text-foreground">Particulars / Description</Label>
                  <Input
                    value={goldJamaParticulars}
                    onChange={(e) => setGoldJamaParticulars(e.target.value)}
                    placeholder="Raw Gold / Fine Gold received"
                    className="bg-background text-xs"
                  />
                </div>
              </div>

              <div className="grid gap-1">
                <Label className="font-semibold text-foreground">Notes / Remarks</Label>
                <Input
                  value={goldJamaNotes}
                  onChange={(e) => setGoldJamaNotes(e.target.value)}
                  placeholder="Additional melting/assaying notes..."
                  className="bg-background text-xs"
                />
              </div>
            </div>

            <DialogFooter className="border-t border-border pt-3 flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setIsGoldJamaOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" className="font-bold bg-amber-600 hover:bg-amber-700 text-white">
                <CheckCircle2 className="size-4 mr-1" /> Post Gold Receipt (Credit / Cr)
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* GOLD ISSUE (ISSUE METAL) MODAL */}
      <Dialog open={isGoldDiyaOpen} onOpenChange={setIsGoldDiyaOpen}>
        <DialogContent className="sm:max-w-lg border-yellow-500 shadow-2xl rounded-2xl p-6">
          <form onSubmit={handleSaveGoldDiyaVoucher}>
            <DialogHeader className="border-b border-border pb-3">
              <DialogTitle className="flex items-center gap-2 text-base font-extrabold text-yellow-950 dark:text-yellow-100">
                <Scale className="size-5 text-yellow-600" />
                Gold Issue (Outward / Debit) — Voucher
              </DialogTitle>
            </DialogHeader>

            <div className="py-4 space-y-3.5 text-xs">
              <div className="p-3 rounded-xl bg-yellow-50 dark:bg-yellow-950/40 border border-yellow-300">
                <p className="text-[11px] font-bold text-yellow-900 dark:text-yellow-200">Customer / Party Name</p>
                <p className="text-sm font-black text-foreground">{selectedParty?.name}</p>
                <p className="text-[11px] text-yellow-800 dark:text-yellow-300">
                  Current Fine Gold Balance: {grams(selectedParty?.goldBalance || 0)}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="grid gap-1">
                  <Label className="font-extrabold text-foreground">Gross Weight (grams) *</Label>
                  <Input
                    type="number"
                    step="0.001"
                    value={goldDiyaGross}
                    onChange={(e) => setGoldDiyaGross(e.target.value)}
                    placeholder="e.g. 15.250"
                    className="font-extrabold text-sm text-yellow-800 bg-background"
                    required
                  />
                </div>

                <div className="grid gap-1">
                  <Label className="font-extrabold text-foreground">Purity % (Tuch) *</Label>
                  <Input
                    type="number"
                    step="0.01"
                    value={goldDiyaPurity}
                    onChange={(e) => setGoldDiyaPurity(e.target.value)}
                    placeholder="e.g. 99.5 or 91.6"
                    className="font-bold text-sm bg-background"
                    required
                  />
                </div>
              </div>

              {/* Live calculated fine weight preview */}
              {Number(goldDiyaGross) > 0 && (
                <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-300 flex justify-between items-center">
                  <span className="font-bold text-amber-900 dark:text-amber-200">Calculated Fine Weight Issued:</span>
                  <Badge className="bg-amber-600 text-white font-black text-xs">
                    {grams((Number(goldDiyaGross) * (Number(goldDiyaPurity) || 100)) / 100)} Fine Gold
                  </Badge>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div className="grid gap-1">
                  <Label className="font-semibold text-foreground">Issue Date</Label>
                  <Input
                    type="date"
                    value={goldDiyaDate}
                    onChange={(e) => setGoldDiyaDate(e.target.value)}
                    className="font-semibold text-xs bg-background cursor-pointer"
                  />
                </div>

                <div className="grid gap-1">
                  <Label className="font-semibold text-foreground">Particulars / Description</Label>
                  <Input
                    value={goldDiyaParticulars}
                    onChange={(e) => setGoldDiyaParticulars(e.target.value)}
                    placeholder="Fine Gold issued / advance given"
                    className="bg-background text-xs"
                  />
                </div>
              </div>

              <div className="grid gap-1">
                <Label className="font-semibold text-foreground">Notes / Remarks</Label>
                <Input
                  value={goldDiyaNotes}
                  onChange={(e) => setGoldDiyaNotes(e.target.value)}
                  placeholder="Handed over via agent/karigar..."
                  className="bg-background text-xs"
                />
              </div>
            </div>

            <DialogFooter className="border-t border-border pt-3 flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setIsGoldDiyaOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" className="font-bold bg-yellow-600 hover:bg-yellow-700 text-white">
                <CheckCircle2 className="size-4 mr-1" /> Post Gold Issue (Debit / Dr)
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* BHAAV KAAT (GOLD RATE FIXING) MODAL */}
      <Dialog open={isBhaavKaatOpen} onOpenChange={setIsBhaavKaatOpen}>
        <DialogContent className="sm:max-w-xl max-w-[95vw] border-indigo-500/80 shadow-2xl rounded-2xl p-6">
          <form onSubmit={handleSaveBhaavKaatVoucher}>
            <DialogHeader className="border-b border-border pb-3">
              <DialogTitle className="flex items-center gap-2 text-base font-extrabold text-indigo-950 dark:text-indigo-100">
                <Sparkles className="size-5 text-indigo-600 shrink-0" />
                <span>Bhaav Kaat (Gold Rate Cut / Fix Rate) — Voucher</span>
              </DialogTitle>
            </DialogHeader>

            <div className="py-4 space-y-3.5 text-xs">
              {/* CURRENT BALANCE VS PROJECTED BALANCE SIMULATION */}
              {(() => {
                const curCash = Number(selectedParty?.outstanding || 0);
                const curGold = Number(selectedParty?.goldBalance || 0);
                const rate = Number(bhaavRatePerGram) || 0;
                const fine = Number(bhaavFineWeight) || 0;
                const cashAmt = Number(bhaavCashAmount) || (fine * rate);

                const projCash = bhaavConversionType === "CashToGold"
                  ? Math.round((curCash - cashAmt) * 100) / 100
                  : Math.round((curCash + (fine * rate)) * 100) / 100;

                const projGold = bhaavConversionType === "CashToGold"
                  ? Math.round((curGold + fine) * 1000) / 1000
                  : Math.round((curGold - fine) * 1000) / 1000;

                return (
                  <div className="p-3.5 rounded-xl bg-gradient-to-r from-indigo-50/90 to-blue-50/90 dark:from-indigo-950/40 dark:to-blue-950/40 border border-indigo-200 dark:border-indigo-800/60 shadow-xs space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-900 dark:text-indigo-200">Customer / Party Name</span>
                      <span className="text-xs font-black text-indigo-950 dark:text-indigo-100">{selectedParty?.name}</span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-1 border-t border-indigo-200/70 dark:border-indigo-800/40 text-[11px]">
                      <div className="p-2 rounded-lg bg-background/80 border border-border/60">
                        <p className="text-muted-foreground font-semibold">Current Balance:</p>
                        <p className="font-extrabold text-foreground mt-0.5">Cash {inr(curCash)}</p>
                        <p className="font-bold text-amber-700 dark:text-amber-300">Fine Gold {grams(curGold)}</p>
                      </div>
                      <div className="p-2 rounded-lg bg-indigo-100/60 dark:bg-indigo-900/40 border border-indigo-300 dark:border-indigo-700">
                        <p className="text-indigo-900 dark:text-indigo-200 font-bold">After Voucher Posting:</p>
                        <p className="font-extrabold text-indigo-950 dark:text-indigo-100 mt-0.5">Cash {inr(projCash)}</p>
                        <p className="font-extrabold text-amber-800 dark:text-amber-200">Fine Gold {grams(projGold)}</p>
                      </div>
                    </div>
                  </div>
                );
              })()}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="grid gap-1 min-w-0">
                  <Label className="font-extrabold text-foreground">Metal Type</Label>
                  <Select
                    value={bhaavMetalType}
                    onValueChange={(v: "Gold" | "Silver") => {
                      setBhaavMetalType(v);
                      if (v === "Silver" && bhaavRatePerGram === "7200") setBhaavRatePerGram("95");
                      if (v === "Gold" && bhaavRatePerGram === "95") setBhaavRatePerGram("7200");
                    }}
                  >
                    <SelectTrigger className="bg-background font-bold text-xs h-9 w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Gold">Gold</SelectItem>
                      <SelectItem value="Silver">Silver</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="grid gap-1 min-w-0">
                  <Label className="font-extrabold text-foreground">Direction / Conversion</Label>
                  <Select
                    value={bhaavConversionType}
                    onValueChange={(v: "GoldToCash" | "CashToGold") => {
                      setBhaavConversionType(v);
                      if (v === "CashToGold") {
                        const currentDue = selectedParty?.outstanding && Number(selectedParty.outstanding) > 0 ? String(selectedParty.outstanding) : "";
                        if (currentDue && !bhaavCashAmount) {
                          setBhaavCashAmount(currentDue);
                          const r = Number(bhaavRatePerGram) || 7200;
                          setBhaavFineWeight((Number(currentDue) / r).toFixed(3));
                        } else if (Number(bhaavFineWeight) > 0 && Number(bhaavRatePerGram) > 0 && !bhaavCashAmount) {
                          setBhaavCashAmount((Number(bhaavFineWeight) * Number(bhaavRatePerGram)).toFixed(2));
                        }
                      } else {
                        const currentGold = selectedParty?.goldBalance && Number(selectedParty.goldBalance) > 0 ? String(selectedParty.goldBalance) : "";
                        if (currentGold && !bhaavFineWeight) {
                          setBhaavFineWeight(currentGold);
                          const r = Number(bhaavRatePerGram) || 7200;
                          setBhaavCashAmount((Number(currentGold) * r).toFixed(2));
                        }
                      }
                    }}
                  >
                    <SelectTrigger className="bg-background font-bold text-xs h-9 w-full min-w-0 truncate text-left">
                      <SelectValue className="truncate" />
                    </SelectTrigger>
                    <SelectContent className="max-w-[340px] sm:max-w-[420px]">
                      <SelectItem value="CashToGold">
                        Cash → Gold (Convert Cash Due to Fine Gold Receivable)
                      </SelectItem>
                      <SelectItem value="GoldToCash">
                        Gold → Cash (Fix Fine Gold Balance to Cash Due)
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* HELPFUL DIRECTION EXPLANATION BANNER */}
              <div className="p-2.5 rounded-lg bg-muted/70 border border-border/80 text-[11px] leading-snug">
                {bhaavConversionType === "CashToGold" ? (
                  <p className="text-indigo-900 dark:text-indigo-200">
                    💡 <strong>Cash → Gold:</strong> Party Cash Balance Due will be settled and converted into a <strong>Fine Gold Receivable (Debit / Dr)</strong>.
                  </p>
                ) : (
                  <p className="text-amber-900 dark:text-amber-200">
                    💡 <strong>Gold → Cash:</strong> Party Fine Gold Balance will be locked at current metal rate and converted into a <strong>Cash Receivable (Debit / Dr)</strong>.
                  </p>
                )}
              </div>

              {bhaavConversionType === "CashToGold" ? (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="grid gap-1 min-w-0">
                      <Label className="font-extrabold text-foreground">Cash Amount (₹) *</Label>
                      <Input
                        type="number"
                        value={bhaavCashAmount}
                        onChange={(e) => {
                          const val = e.target.value;
                          setBhaavCashAmount(val);
                          const r = Number(bhaavRatePerGram) || 0;
                          if (Number(val) > 0 && r > 0) {
                            setBhaavFineWeight((Number(val) / r).toFixed(3));
                          } else if (!val) {
                            setBhaavFineWeight("");
                          }
                        }}
                        placeholder="e.g. 72000"
                        className="font-extrabold text-sm text-indigo-700 dark:text-indigo-300 bg-background"
                        required
                      />
                    </div>

                    <div className="grid gap-1 min-w-0">
                      <Label className="font-extrabold text-foreground">Today {bhaavMetalType} Rate (₹ / Gram) *</Label>
                      <Input
                        type="number"
                        value={bhaavRatePerGram}
                        onChange={(e) => {
                          const r = e.target.value;
                          setBhaavRatePerGram(r);
                          const amt = Number(bhaavCashAmount) || 0;
                          if (amt > 0 && Number(r) > 0) {
                            setBhaavFineWeight((amt / Number(r)).toFixed(3));
                          }
                        }}
                        placeholder={bhaavMetalType === "Silver" ? "e.g. 95" : "e.g. 7200"}
                        className="font-extrabold text-sm text-indigo-700 dark:text-indigo-300 bg-background"
                        required
                      />
                    </div>
                  </div>

                  <div className="grid gap-1">
                    <Label className="font-extrabold text-foreground">Calculated Fine {bhaavMetalType} Weight (g) *</Label>
                    <Input
                      type="number"
                      step="0.001"
                      value={bhaavFineWeight}
                      onChange={(e) => {
                        const w = e.target.value;
                        setBhaavFineWeight(w);
                        const r = Number(bhaavRatePerGram) || 0;
                        if (Number(w) > 0 && r > 0) {
                          setBhaavCashAmount((Number(w) * r).toFixed(2));
                        }
                      }}
                      placeholder="e.g. 10.000"
                      className="font-extrabold text-sm text-emerald-700 dark:text-emerald-400 bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-300 dark:border-emerald-700"
                      required
                    />
                  </div>

                  {/* Live calculated Gold badge for Cash -> Gold */}
                  {Number(bhaavCashAmount) > 0 && Number(bhaavRatePerGram) > 0 && (
                    <div className="p-3.5 rounded-xl bg-gradient-to-r from-amber-500/10 via-indigo-500/10 to-amber-500/10 border border-amber-300/80 dark:border-amber-700/80 flex justify-between items-center shadow-xs">
                      <div className="min-w-0 pr-2">
                        <span className="font-extrabold text-amber-950 dark:text-amber-200 block text-xs">
                          Converted Fine {bhaavMetalType} Weight:
                        </span>
                        <span className="text-[11px] text-muted-foreground font-semibold">
                          Cash {inr(Number(bhaavCashAmount))} @ ₹{Number(bhaavRatePerGram)}/g
                        </span>
                      </div>
                      <Badge className="bg-amber-600 text-white font-black text-sm px-3.5 py-1 shrink-0 shadow-sm">
                        {Number(bhaavFineWeight || 0).toFixed(3)} g
                      </Badge>
                    </div>
                  )}
                </>
              ) : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="grid gap-1 min-w-0">
                      <Label className="font-extrabold text-foreground">Fine {bhaavMetalType} Weight (g) *</Label>
                      <Input
                        type="number"
                        step="0.001"
                        value={bhaavFineWeight}
                        onChange={(e) => {
                          const w = e.target.value;
                          setBhaavFineWeight(w);
                          const r = Number(bhaavRatePerGram) || 0;
                          if (Number(w) > 0 && r > 0) {
                            setBhaavCashAmount((Number(w) * r).toFixed(2));
                          }
                        }}
                        placeholder="e.g. 10.000"
                        className="font-extrabold text-sm text-indigo-700 dark:text-indigo-300 bg-background"
                        required
                      />
                    </div>

                    <div className="grid gap-1 min-w-0">
                      <Label className="font-extrabold text-foreground">Today {bhaavMetalType} Rate (₹ / Gram) *</Label>
                      <Input
                        type="number"
                        value={bhaavRatePerGram}
                        onChange={(e) => {
                          const r = e.target.value;
                          setBhaavRatePerGram(r);
                          const w = Number(bhaavFineWeight) || 0;
                          if (w > 0 && Number(r) > 0) {
                            setBhaavCashAmount((w * Number(r)).toFixed(2));
                          }
                        }}
                        placeholder={bhaavMetalType === "Silver" ? "e.g. 95" : "e.g. 7200"}
                        className="font-extrabold text-sm text-indigo-700 dark:text-indigo-300 bg-background"
                        required
                      />
                    </div>
                  </div>

                  {/* Live calculated cash value badge for Gold -> Cash */}
                  {Number(bhaavFineWeight) > 0 && Number(bhaavRatePerGram) > 0 && (
                    <div className="p-3.5 rounded-xl bg-gradient-to-r from-indigo-500/10 via-purple-500/10 to-indigo-500/10 border border-indigo-300/80 dark:border-indigo-700/80 flex justify-between items-center shadow-xs">
                      <div className="min-w-0 pr-2">
                        <span className="font-extrabold text-indigo-950 dark:text-indigo-200 block text-xs">
                          Total Bhaav Kaat Cash Value:
                        </span>
                        <span className="text-[11px] text-muted-foreground font-semibold">
                          {Number(bhaavFineWeight).toFixed(3)}g Fine @ ₹{Number(bhaavRatePerGram)}/g
                        </span>
                      </div>
                      <Badge className="bg-indigo-600 text-white font-black text-sm px-3.5 py-1 shrink-0 shadow-sm">
                        {inr(Number(bhaavFineWeight) * Number(bhaavRatePerGram))}
                      </Badge>
                    </div>
                  )}
                </>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="grid gap-1 min-w-0">
                  <Label className="font-semibold text-foreground">Rate Cut Date</Label>
                  <Input
                    type="date"
                    value={bhaavDate}
                    onChange={(e) => setBhaavDate(e.target.value)}
                    className="font-semibold text-xs bg-background cursor-pointer"
                  />
                </div>

                <div className="grid gap-1 min-w-0">
                  <Label className="font-semibold text-foreground">Notes / Remarks</Label>
                  <Input
                    value={bhaavNotes}
                    onChange={(e) => setBhaavNotes(e.target.value)}
                    placeholder="Market rate fixed..."
                    className="bg-background text-xs"
                  />
                </div>
              </div>
            </div>

            <DialogFooter className="border-t border-border pt-3 flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setIsBhaavKaatOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" className="font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm">
                <CheckCircle2 className="size-4 mr-1" /> Post Bhaav Kaat Voucher
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* SILVER JAMA (RECEIVE METAL / DEPOSIT) MODAL */}
      <Dialog open={isSilverJamaOpen} onOpenChange={setIsSilverJamaOpen}>
        <DialogContent className="sm:max-w-lg border-slate-500 shadow-2xl rounded-2xl p-6">
          <form onSubmit={handleSaveSilverJamaVoucher}>
            <DialogHeader className="border-b border-border pb-3">
              <DialogTitle className="flex items-center gap-2 text-base font-extrabold text-slate-900 dark:text-slate-100">
                <Coins className="size-5 text-slate-500" />
                Silver Receipt (Inward / Credit) — Voucher
              </DialogTitle>
            </DialogHeader>

            <div className="py-4 space-y-3.5 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/40 border border-slate-300">
                <p className="text-[11px] font-bold text-slate-900 dark:text-slate-200">Customer / Party Name</p>
                <p className="text-sm font-black text-foreground">{selectedParty?.name}</p>
                <p className="text-[11px] text-slate-700 dark:text-slate-300">
                  Current Fine Silver Balance: {grams(selectedParty?.silverBalance || 0)}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="grid gap-1">
                  <Label className="font-extrabold text-foreground">Gross Weight (grams) *</Label>
                  <Input
                    type="number"
                    step="0.001"
                    value={silverJamaGross}
                    onChange={(e) => setSilverJamaGross(e.target.value)}
                    placeholder="e.g. 500.000"
                    className="font-extrabold text-sm text-slate-800 bg-background"
                    required
                  />
                </div>

                <div className="grid gap-1">
                  <Label className="font-extrabold text-foreground">Purity % (Tuch) *</Label>
                  <Input
                    type="number"
                    step="0.01"
                    value={silverJamaPurity}
                    onChange={(e) => setSilverJamaPurity(e.target.value)}
                    placeholder="e.g. 99.9 or 80.0"
                    className="font-bold text-sm bg-background"
                    required
                  />
                </div>
              </div>

              {/* Calculated fine weight preview */}
              {Number(silverJamaGross) > 0 && (
                <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 flex justify-between items-center">
                  <span className="font-bold text-emerald-900 dark:text-emerald-200">Calculated Fine Weight:</span>
                  <Badge className="bg-emerald-700 text-white font-black text-xs">
                    {grams((Number(silverJamaGross) * (Number(silverJamaPurity) || 100)) / 100)} Fine Silver
                  </Badge>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div className="grid gap-1">
                  <Label className="font-semibold text-foreground">Receipt Date</Label>
                  <Input
                    type="date"
                    value={silverJamaDate}
                    onChange={(e) => setSilverJamaDate(e.target.value)}
                    className="font-semibold text-xs bg-background cursor-pointer"
                  />
                </div>

                <div className="grid gap-1">
                  <Label className="font-semibold text-foreground">Particulars / Description</Label>
                  <Input
                    value={silverJamaParticulars}
                    onChange={(e) => setSilverJamaParticulars(e.target.value)}
                    placeholder="Raw Silver / Chandi received"
                    className="bg-background text-xs"
                  />
                </div>
              </div>

              <div className="grid gap-1">
                <Label className="font-semibold text-foreground">Notes / Remarks</Label>
                <Input
                  value={silverJamaNotes}
                  onChange={(e) => setSilverJamaNotes(e.target.value)}
                  placeholder="Melting or testing notes..."
                  className="bg-background text-xs"
                />
              </div>
            </div>

            <DialogFooter className="border-t border-border pt-3 flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setIsSilverJamaOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" className="font-bold bg-slate-700 hover:bg-slate-800 text-white">
                <CheckCircle2 className="size-4 mr-1" /> Post Silver Receipt (Credit / Cr)
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* SILVER DIYA (ISSUE METAL) MODAL */}
      <Dialog open={isSilverDiyaOpen} onOpenChange={setIsSilverDiyaOpen}>
        <DialogContent className="sm:max-w-lg border-slate-500 shadow-2xl rounded-2xl p-6">
          <form onSubmit={handleSaveSilverDiyaVoucher}>
            <DialogHeader className="border-b border-border pb-3">
              <DialogTitle className="flex items-center gap-2 text-base font-extrabold text-slate-900 dark:text-slate-100">
                <Coins className="size-5 text-slate-500" />
                Silver Issue (Outward / Debit) — Voucher
              </DialogTitle>
            </DialogHeader>

            <div className="py-4 space-y-3.5 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/40 border border-slate-300">
                <p className="text-[11px] font-bold text-slate-900 dark:text-slate-200">Customer / Party Name</p>
                <p className="text-sm font-black text-foreground">{selectedParty?.name}</p>
                <p className="text-[11px] text-slate-700 dark:text-slate-300">
                  Current Fine Silver Balance: {grams(selectedParty?.silverBalance || 0)}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="grid gap-1">
                  <Label className="font-extrabold text-foreground">Gross Weight (grams) *</Label>
                  <Input
                    type="number"
                    step="0.001"
                    value={silverDiyaGross}
                    onChange={(e) => setSilverDiyaGross(e.target.value)}
                    placeholder="e.g. 250.000"
                    className="font-extrabold text-sm text-slate-800 bg-background"
                    required
                  />
                </div>

                <div className="grid gap-1">
                  <Label className="font-extrabold text-foreground">Purity % (Tuch) *</Label>
                  <Input
                    type="number"
                    step="0.01"
                    value={silverDiyaPurity}
                    onChange={(e) => setSilverDiyaPurity(e.target.value)}
                    placeholder="e.g. 99.9 or 80.0"
                    className="font-bold text-sm bg-background"
                    required
                  />
                </div>
              </div>

              {Number(silverDiyaGross) > 0 && (
                <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 flex justify-between items-center">
                  <span className="font-bold text-emerald-900 dark:text-emerald-200">Calculated Fine Weight:</span>
                  <Badge className="bg-emerald-700 text-white font-black text-xs">
                    {grams((Number(silverDiyaGross) * (Number(silverDiyaPurity) || 100)) / 100)} Fine Silver
                  </Badge>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div className="grid gap-1">
                  <Label className="font-semibold text-foreground">Issue Date</Label>
                  <Input
                    type="date"
                    value={silverDiyaDate}
                    onChange={(e) => setSilverDiyaDate(e.target.value)}
                    className="font-semibold text-xs bg-background cursor-pointer"
                  />
                </div>

                <div className="grid gap-1">
                  <Label className="font-semibold text-foreground">Particulars / Description</Label>
                  <Input
                    value={silverDiyaParticulars}
                    onChange={(e) => setSilverDiyaParticulars(e.target.value)}
                    placeholder="Silver metal issued / delivered"
                    className="bg-background text-xs"
                  />
                </div>
              </div>

              <div className="grid gap-1">
                <Label className="font-semibold text-foreground">Notes / Remarks</Label>
                <Input
                  value={silverDiyaNotes}
                  onChange={(e) => setSilverDiyaNotes(e.target.value)}
                  placeholder="Delivery details..."
                  className="bg-background text-xs"
                />
              </div>
            </div>

            <DialogFooter className="border-t border-border pt-3 flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setIsSilverDiyaOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" className="font-bold bg-slate-700 hover:bg-slate-800 text-white">
                <CheckCircle2 className="size-4 mr-1" /> Post Silver Issue (Debit / Dr)
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* MIXED SETTLEMENT (CASH + GOLD + SILVER) MODAL */}
      <Dialog open={isMixedSettlementOpen} onOpenChange={setIsMixedSettlementOpen}>
        <DialogContent className="sm:max-w-2xl border-teal-500 shadow-2xl rounded-2xl p-6">
          <form onSubmit={handleSaveMixedSettlement}>
            <DialogHeader className="border-b border-border pb-3">
              <DialogTitle className="flex items-center gap-2 text-base font-extrabold text-teal-950 dark:text-teal-100">
                <Layers className="size-5 text-teal-600" />
                Mixed Multi-Asset Settlement (Cash + Gold + Silver)
              </DialogTitle>
            </DialogHeader>

            <div className="py-4 space-y-4 text-xs max-h-[70vh] overflow-y-auto pr-1">
              <div className="p-3 rounded-xl bg-teal-50 dark:bg-teal-950/40 border border-teal-300">
                <p className="text-[11px] font-bold text-teal-900 dark:text-teal-200">Customer: {selectedParty?.name}</p>
                <div className="grid grid-cols-3 gap-2 mt-1 text-[11px]">
                  <span className="font-bold text-emerald-800">Cash: {inr(selectedParty?.outstanding || 0)}</span>
                  <span className="font-bold text-amber-800">Gold: {grams(selectedParty?.goldBalance || 0)}</span>
                  <span className="font-bold text-slate-800">Silver: {grams(selectedParty?.silverBalance || 0)}</span>
                </div>
              </div>

              {/* 1. Cash Component */}
              <div className="p-3 rounded-xl border border-emerald-300 bg-emerald-50/30 dark:bg-emerald-950/20 space-y-2">
                <div className="flex items-center gap-1.5 font-extrabold text-emerald-900 dark:text-emerald-200">
                  <Wallet className="size-4 text-emerald-600" /> 1. Cash / Bank Component
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <Label className="font-semibold text-[11px]">Cash Amount (₹)</Label>
                    <Input
                      type="number"
                      value={mixedCashAmount}
                      onChange={(e) => setMixedCashAmount(e.target.value)}
                      placeholder="0.00"
                      className="bg-background font-bold text-xs h-8"
                    />
                  </div>
                  <div>
                    <Label className="font-semibold text-[11px]">Mode</Label>
                    <Select value={mixedPaymentMode} onValueChange={setMixedPaymentMode}>
                      <SelectTrigger className="bg-background font-bold text-xs h-8">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Cash">Cash</SelectItem>
                        <SelectItem value="Bank">Bank / NEFT</SelectItem>
                        <SelectItem value="UPI">UPI / QR</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label className="font-semibold text-[11px]">Ref / UTR No.</Label>
                    <Input
                      value={mixedRefNo}
                      onChange={(e) => setMixedRefNo(e.target.value)}
                      placeholder="Optional"
                      className="bg-background text-xs h-8"
                    />
                  </div>
                </div>
              </div>

              {/* 2. Gold Component */}
              <div className="p-3 rounded-xl border border-amber-300 bg-amber-50/30 dark:bg-amber-950/20 space-y-2">
                <div className="flex items-center justify-between font-extrabold text-amber-900 dark:text-amber-200">
                  <span className="flex items-center gap-1.5"><Scale className="size-4 text-amber-600" /> 2. Gold Metal Component</span>
                  {Number(mixedGoldGross) > 0 && (
                    <span className="text-[11px] font-bold text-amber-800">
                      Fine: {grams((Number(mixedGoldGross) * (Number(mixedGoldPurity) || 100)) / 100)}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <Label className="font-semibold text-[11px]">Gross Wt (g)</Label>
                    <Input
                      type="number"
                      step="0.001"
                      value={mixedGoldGross}
                      onChange={(e) => setMixedGoldGross(e.target.value)}
                      placeholder="0.000"
                      className="bg-background font-bold text-xs h-8"
                    />
                  </div>
                  <div>
                    <Label className="font-semibold text-[11px]">Purity % (Tuch)</Label>
                    <Input
                      type="number"
                      step="0.01"
                      value={mixedGoldPurity}
                      onChange={(e) => setMixedGoldPurity(e.target.value)}
                      placeholder="100"
                      className="bg-background text-xs h-8"
                    />
                  </div>
                  <div>
                    <Label className="font-semibold text-[11px]">Valuation Rate (₹/g)</Label>
                    <Input
                      type="number"
                      value={mixedGoldRate}
                      onChange={(e) => setMixedGoldRate(e.target.value)}
                      placeholder="9000"
                      className="bg-background text-xs h-8"
                    />
                  </div>
                </div>
              </div>

              {/* 3. Silver Component */}
              <div className="p-3 rounded-xl border border-slate-300 bg-slate-50/30 dark:bg-slate-900/20 space-y-2">
                <div className="flex items-center justify-between font-extrabold text-slate-900 dark:text-slate-200">
                  <span className="flex items-center gap-1.5"><Coins className="size-4 text-slate-500" /> 3. Silver Metal Component</span>
                  {Number(mixedSilverGross) > 0 && (
                    <span className="text-[11px] font-bold text-slate-800">
                      Fine: {grams((Number(mixedSilverGross) * (Number(mixedSilverPurity) || 100)) / 100)}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <Label className="font-semibold text-[11px]">Gross Wt (g)</Label>
                    <Input
                      type="number"
                      step="0.001"
                      value={mixedSilverGross}
                      onChange={(e) => setMixedSilverGross(e.target.value)}
                      placeholder="0.000"
                      className="bg-background font-bold text-xs h-8"
                    />
                  </div>
                  <div>
                    <Label className="font-semibold text-[11px]">Purity % (Tuch)</Label>
                    <Input
                      type="number"
                      step="0.01"
                      value={mixedSilverPurity}
                      onChange={(e) => setMixedSilverPurity(e.target.value)}
                      placeholder="100"
                      className="bg-background text-xs h-8"
                    />
                  </div>
                  <div>
                    <Label className="font-semibold text-[11px]">Valuation Rate (₹/g)</Label>
                    <Input
                      type="number"
                      value={mixedSilverRate}
                      onChange={(e) => setMixedSilverRate(e.target.value)}
                      placeholder="95"
                      className="bg-background text-xs h-8"
                    />
                  </div>
                </div>
              </div>

              {/* Total Settlement Summary */}
              <div className="p-3 rounded-xl bg-teal-50 dark:bg-teal-950/50 border border-teal-300 flex justify-between items-center">
                <span className="font-extrabold text-teal-950 dark:text-teal-100">Total Settlement Valuation:</span>
                <span className="font-black text-sm text-teal-800 dark:text-teal-200">
                  {inr(
                    (Number(mixedCashAmount) || 0) +
                    (((Number(mixedGoldGross) || 0) * (Number(mixedGoldPurity) || 100) / 100) * (Number(mixedGoldRate) || 0)) +
                    (((Number(mixedSilverGross) || 0) * (Number(mixedSilverPurity) || 100) / 100) * (Number(mixedSilverRate) || 0))
                  )}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="font-semibold">Date</Label>
                  <Input
                    type="date"
                    value={mixedDate}
                    onChange={(e) => setMixedDate(e.target.value)}
                    className="bg-background text-xs h-8 cursor-pointer"
                  />
                </div>
                <div>
                  <Label className="font-semibold">Notes</Label>
                  <Input
                    value={mixedNotes}
                    onChange={(e) => setMixedNotes(e.target.value)}
                    placeholder="Combined partial payment..."
                    className="bg-background text-xs h-8"
                  />
                </div>
              </div>
            </div>

            <DialogFooter className="border-t border-border pt-3 flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setIsMixedSettlementOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={mixedLoading} className="font-bold bg-teal-600 hover:bg-teal-700 text-white">
                {mixedLoading ? "Processing..." : "Record Mixed Settlement"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* NON-DESTRUCTIVE TRANSACTION REVERSAL MODAL */}
      <Dialog open={isReverseModalOpen} onOpenChange={setIsReverseModalOpen}>
        <DialogContent className="sm:max-w-md border-rose-500 shadow-2xl rounded-2xl p-6">
          <form onSubmit={handleConfirmReversal}>
            <DialogHeader className="border-b border-border pb-3">
              <DialogTitle className="flex items-center gap-2 text-base font-extrabold text-rose-950 dark:text-rose-100">
                <RotateCcw className="size-5 text-rose-600" />
                Reverse Transaction (Audited Reversal)
              </DialogTitle>
            </DialogHeader>

            <div className="py-4 space-y-3 text-xs">
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 space-y-1">
                <p className="font-extrabold text-rose-900 dark:text-rose-200">Transaction to Reverse:</p>
                <p className="text-xs font-bold text-foreground">Voucher: {entryToReverse?.voucherNo || "—"} ({entryToReverse?.voucherType})</p>
                <p className="text-[11px] text-muted-foreground">Particulars: {entryToReverse?.particulars}</p>
                <div className="pt-1 text-[11px] font-bold text-rose-800">
                  {entryToReverse?.debit > 0 && <span>Debit: {inr(entryToReverse.debit)} </span>}
                  {entryToReverse?.credit > 0 && <span>Credit: {inr(entryToReverse.credit)} </span>}
                  {entryToReverse?.goldDebit > 0 && <span>Gold Issue: {grams(entryToReverse.goldDebit)} </span>}
                  {entryToReverse?.goldCredit > 0 && <span>Gold Received: {grams(entryToReverse.goldCredit)} </span>}
                  {entryToReverse?.silverDebit > 0 && <span>Silver Issue: {grams(entryToReverse.silverDebit)} </span>}
                  {entryToReverse?.silverCredit > 0 && <span>Silver Received: {grams(entryToReverse.silverCredit)} </span>}
                </div>
              </div>

              <div className="grid gap-1">
                <Label className="font-extrabold text-foreground">Reason for Reversal *</Label>
                <Input
                  value={reversalReason}
                  onChange={(e) => setReversalReason(e.target.value)}
                  placeholder="e.g. Wrong entry entered by operator / Order cancelled"
                  className="bg-background text-xs"
                  required
                />
              </div>

              <p className="text-[11px] text-muted-foreground leading-relaxed">
                Notice: In accordance with accounting standards, this will NOT delete the entry. It creates an equal and opposite auditable REVERSAL transaction in the ledger.
              </p>
            </div>

            <DialogFooter className="border-t border-border pt-3 flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setIsReverseModalOpen(false)}>
                Keep Transaction
              </Button>
              <Button type="submit" disabled={reversalLoading} className="font-bold bg-rose-600 hover:bg-rose-700 text-white">
                {reversalLoading ? "Reversing..." : "Confirm & Reverse Entry"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* GIVE GOLD ITEM (ISSUE JEWELLERY WITH FULL INVENTORY SPECS) MODAL */}
      <Dialog open={isGiveGoldItemOpen} onOpenChange={setIsGiveGoldItemOpen}>
        <DialogContent className="sm:max-w-2xl border-amber-500 shadow-2xl max-h-[92vh] overflow-y-auto rounded-2xl p-6">
          <form onSubmit={handleSaveGiveGoldItemVoucher}>
            <DialogHeader className="border-b border-border pb-3">
              <DialogTitle className="flex items-center gap-2 text-base font-extrabold text-amber-950 dark:text-amber-100">
                <Package className="size-5 text-amber-600" />
                Give Gold Item (Issue Jewellery with Inventory Specs) — Voucher
              </DialogTitle>
              <DialogDescription className="text-xs">
                Issue a Gold Jewellery item from stock or custom specifications and record it in Customer Khata.
              </DialogDescription>
            </DialogHeader>

            <div className="py-4 space-y-4 text-xs">
              {/* Customer Party Summary */}
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 flex justify-between items-center">
                <div>
                  <p className="text-[11px] font-bold text-amber-900 dark:text-amber-200">Customer / Party Name</p>
                  <p className="text-sm font-black text-foreground">{selectedParty?.name}</p>
                </div>
                <div className="text-right">
                  <p className="text-[11px] font-bold text-muted-foreground">Current Khata Balances</p>
                  <p className="font-extrabold text-amber-800 dark:text-amber-200">
                    Cash: {inr(selectedParty?.outstanding || 0)} | Fine Gold: {grams(selectedParty?.goldBalance || 0)}
                  </p>
                </div>
              </div>

              {/* INVENTORY ITEM AUTO-SELECT DROPDOWN */}
              <div className="p-3.5 rounded-xl bg-muted/40 border border-border space-y-2">
                <Label className="font-extrabold text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
                  <Boxes className="size-4 text-amber-600" /> Auto-Fill from Inventory Stock Lot / Barcode
                </Label>
                <Select value={selectedLotId} onValueChange={handleSelectInventoryLot}>
                  <SelectTrigger className="bg-background font-bold text-xs h-9 border-amber-300">
                    <SelectValue placeholder="Select Inventory Item Lot..." />
                  </SelectTrigger>
                  <SelectContent className="max-h-60">
                    <SelectItem value="CUSTOM">+ Enter Custom Gold Item Specs (Not in Stock)</SelectItem>
                    {inventoryLots.map((lot: any) => (
                      <SelectItem key={lot._id || lot.lot} value={String(lot._id || lot.lot)}>
                        {lot.itemName || lot.lot} [{lot.barcode || lot.lot}] — {lot.purity || "22K"} | Gross: {lot.grossWeight || lot.currentGrossWeight || 0}g
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* SECTION 1: ITEM IDENTIFICATION */}
              <div className="space-y-3">
                <h4 className="font-black text-foreground text-xs uppercase tracking-wider border-b border-border pb-1">
                  1. Item Identification & Design Specs
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <div className="grid gap-1">
                    <Label className="font-extrabold text-foreground">Item Name *</Label>
                    <Input
                      value={itemName}
                      onChange={(e) => setItemName(e.target.value)}
                      placeholder="e.g. 22K Gold Antique Bangle Set"
                      className="font-bold bg-background text-xs"
                      required
                    />
                  </div>
                  <div className="grid gap-1">
                    <Label className="font-semibold text-foreground">Barcode / Tag #</Label>
                    <Input
                      value={itemBarcode}
                      onChange={(e) => setItemBarcode(e.target.value)}
                      placeholder="e.g. TAG-8812"
                      className="font-mono text-xs bg-background"
                    />
                  </div>
                  <div className="grid gap-1">
                    <Label className="font-semibold text-foreground">Design # / SKU</Label>
                    <Input
                      value={itemDesignNo}
                      onChange={(e) => setItemDesignNo(e.target.value)}
                      placeholder="e.g. DES-2026-X"
                      className="font-mono text-xs bg-background"
                    />
                  </div>
                  <div className="grid gap-1">
                    <Label className="font-semibold text-foreground">Category</Label>
                    <Input
                      value={itemCategory}
                      onChange={(e) => setItemCategory(e.target.value)}
                      placeholder="Gold Jewellery"
                      className="bg-background text-xs"
                    />
                  </div>
                  <div className="grid gap-1">
                    <Label className="font-semibold text-foreground">Sub-Category</Label>
                    <Input
                      value={itemSubCategory}
                      onChange={(e) => setItemSubCategory(e.target.value)}
                      placeholder="Necklace / Bangle"
                      className="bg-background text-xs"
                    />
                  </div>
                  <div className="p-3.5 rounded-xl border-2 border-amber-300 bg-amber-50/70 dark:bg-amber-950/40 space-y-3 col-span-full">
                    <span className="font-extrabold text-amber-900 dark:text-amber-200 text-xs uppercase tracking-wider flex items-center gap-1.5">
                      <Scale className="size-4 text-amber-600" /> OPENING BALANCE & FINANCIAL TERMS
                    </span>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="bg-background p-2.5 rounded-lg border border-border space-y-1">
                        <Label className="font-bold text-foreground">Opening Balance (₹)</Label>
                        <Input
                          type="number"
                          value={openingAmount}
                          onChange={(e) => setOpeningAmount(e.target.value)}
                          className="h-8 text-xs font-extrabold text-amber-800"
                          placeholder="0.00"
                        />
                      </div>

                      <div className="bg-background p-2.5 rounded-lg border border-border space-y-1">
                        <Label className="font-bold text-foreground">Balance Type</Label>
                        <Select value={openingType} onValueChange={(v: any) => setOpeningType(v)}>
                          <SelectTrigger className="h-8 text-xs font-bold">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="Receivable">Receivable (Lena Hai / Dr)</SelectItem>
                            <SelectItem value="Payable">Payable (Dena Hai / Cr)</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* SECTION 2: WEIGHT & PURITY SPECIFICATIONS */}
              <div className="space-y-3">
                <h4 className="font-black text-foreground text-xs uppercase tracking-wider border-b border-border pb-1">
                  2. Weight, Purity (Tunch) & Wastage
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="grid gap-1">
                    <Label className="font-extrabold text-foreground">Purity Stamp</Label>
                    <Input
                      value={itemPurity}
                      onChange={(e) => setItemPurity(e.target.value)}
                      placeholder="22K (916)"
                      className="font-bold text-xs bg-background"
                    />
                  </div>
                  <div className="grid gap-1">
                    <Label className="font-extrabold text-foreground">Tunch % (Purity) *</Label>
                    <Input
                      type="number"
                      step="0.01"
                      value={itemTunch}
                      onChange={(e) => setItemTunch(e.target.value)}
                      placeholder="91.6"
                      className="font-extrabold text-xs bg-background"
                      required
                    />
                  </div>
                  <div className="grid gap-1">
                    <Label className="font-semibold text-foreground">Wastage % (Wstg)</Label>
                    <Input
                      type="number"
                      step="0.01"
                      value={itemWstg}
                      onChange={(e) => setItemWstg(e.target.value)}
                      placeholder="2.5"
                      className="font-semibold text-xs bg-background"
                    />
                  </div>
                  <div className="grid gap-1">
                    <Label className="font-extrabold text-foreground">Gross Wt (grams) *</Label>
                    <Input
                      type="number"
                      step="0.001"
                      value={itemGrossWeight}
                      onChange={(e) => {
                        setItemGrossWeight(e.target.value);
                        const gross = Number(e.target.value) || 0;
                        const stone = Number(itemStoneWeight) || 0;
                        setItemNetWeight(String(Math.max(0, gross - stone)));
                      }}
                      placeholder="e.g. 25.500"
                      className="font-extrabold text-xs text-amber-800 bg-background"
                      required
                    />
                  </div>
                  <div className="grid gap-1">
                    <Label className="font-semibold text-foreground">Stone / Less Wt (g)</Label>
                    <Input
                      type="number"
                      step="0.001"
                      value={itemStoneWeight}
                      onChange={(e) => {
                        setItemStoneWeight(e.target.value);
                        const gross = Number(itemGrossWeight) || 0;
                        const stone = Number(e.target.value) || 0;
                        setItemNetWeight(String(Math.max(0, gross - stone)));
                      }}
                      placeholder="0.000"
                      className="text-xs bg-background"
                    />
                  </div>
                  <div className="grid gap-1">
                    <Label className="font-extrabold text-foreground">Net Weight (grams) *</Label>
                    <Input
                      type="number"
                      step="0.001"
                      value={itemNetWeight}
                      onChange={(e) => setItemNetWeight(e.target.value)}
                      placeholder="e.g. 24.300"
                      className="font-extrabold text-xs text-amber-900 bg-background"
                      required
                    />
                  </div>
                </div>

                {/* Live Calculated Fine Weight Preview Badge */}
                {Number(itemNetWeight) > 0 && (
                  <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 flex justify-between items-center">
                    <span className="font-bold text-emerald-900 dark:text-emerald-200">
                      Calculated Fine Gold Weight:
                    </span>
                    <Badge className="bg-emerald-700 text-white font-black text-xs">
                      {grams(
                        ((Number(itemNetWeight) * ((Number(itemTunch) || 91.6) + (Number(itemWstg) || 0))) / 100)
                      )}{" "}
                      Fine Gold
                    </Badge>
                  </div>
                )}
              </div>

              {/* SECTION 3: PRICING & LABOUR CHARGES */}
              <div className="space-y-3">
                <h4 className="font-black text-foreground text-xs uppercase tracking-wider border-b border-border pb-1">
                  3. Pricing & Labour Charges
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="grid gap-1">
                    <Label className="font-extrabold text-foreground">Gold Rate (₹ / Gram) *</Label>
                    <Input
                      type="number"
                      value={itemRatePerGram}
                      onChange={(e) => setItemRatePerGram(e.target.value)}
                      placeholder="7200"
                      className="font-extrabold text-xs bg-background"
                      required
                    />
                  </div>
                  <div className="grid gap-1">
                    <Label className="font-semibold text-foreground">Making Charge</Label>
                    <Input
                      type="number"
                      value={itemMakingCharge}
                      onChange={(e) => setItemMakingCharge(e.target.value)}
                      placeholder="450"
                      className="font-bold text-xs bg-background"
                    />
                  </div>
                  <div className="grid gap-1">
                    <Label className="font-semibold text-foreground">Labour Type</Label>
                    <Select
                      value={itemMakingChargeType}
                      onValueChange={(v: "Per Gram" | "Per Piece" | "Percentage" | "Flat") => setItemMakingChargeType(v)}
                    >
                      <SelectTrigger className="bg-background text-xs h-9">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Per Gram">Per Gram</SelectItem>
                        <SelectItem value="Per Piece">Per Piece</SelectItem>
                        <SelectItem value="Flat">Flat</SelectItem>
                        <SelectItem value="Percentage">Percentage %</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="grid gap-1">
                    <Label className="font-semibold text-foreground">Other Charges (₹)</Label>
                    <Input
                      type="number"
                      value={itemOtherCharges}
                      onChange={(e) => setItemOtherCharges(e.target.value)}
                      placeholder="0"
                      className="text-xs bg-background"
                    />
                  </div>
                </div>

                {/* Live Calculated Metal Value & Total Valuation Badge */}
                {Number(itemNetWeight) > 0 && Number(itemRatePerGram) > 0 && (
                  <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-400 grid grid-cols-2 sm:grid-cols-3 gap-2">
                    <div>
                      <p className="text-[11px] font-bold text-amber-900 dark:text-amber-200">Metal Value:</p>
                      <p className="font-extrabold text-amber-800">{inr(Number(itemNetWeight) * Number(itemRatePerGram))}</p>
                    </div>
                    <div>
                      <p className="text-[11px] font-bold text-amber-900 dark:text-amber-200">Making Charges:</p>
                      <p className="font-extrabold text-amber-800">
                        {inr(
                          itemMakingChargeType === "Per Gram"
                            ? Number(itemNetWeight) * (Number(itemMakingCharge) || 0)
                            : Number(itemMakingCharge) || 0
                        )}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] font-bold text-amber-900 dark:text-amber-200">Total Valuation:</p>
                      <Badge className="bg-amber-600 text-white font-black text-xs">
                        {inr(
                          Number(itemNetWeight) * Number(itemRatePerGram) +
                            (itemMakingChargeType === "Per Gram"
                              ? Number(itemNetWeight) * (Number(itemMakingCharge) || 0)
                              : Number(itemMakingCharge) || 0) +
                            (Number(itemOtherCharges) || 0)
                        )}
                      </Badge>
                    </div>
                  </div>
                )}
              </div>

              {/* SECTION 4: ACCOUNTING & INVENTORY DEDUCTION */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <div className="grid gap-1">
                  <Label className="font-extrabold text-foreground">Customer Khata Posting Mode</Label>
                  <Select
                    value={itemAccountingMode}
                    onValueChange={(v: "Cash" | "Gold" | "Both") => setItemAccountingMode(v)}
                  >
                    <SelectTrigger className="bg-background font-bold text-xs h-9">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Cash">Debit Cash Khata (₹ Full Value)</SelectItem>
                      <SelectItem value="Gold">Debit Fine Gold (g Metal Weight + Cash Labour)</SelectItem>
                      <SelectItem value="Both">Debit Both (Gold Weight & Cash Value)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex items-center gap-2 pt-5">
                  <input
                    type="checkbox"
                    id="deductInvCheck"
                    checked={itemDeductInventory}
                    onChange={(e) => setItemDeductInventory(e.target.checked)}
                    className="size-4 text-amber-600 rounded cursor-pointer"
                  />
                  <Label htmlFor="deductInvCheck" className="text-xs font-bold text-foreground cursor-pointer">
                    Deduct 1 Pc from Inventory Stock automatically
                  </Label>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="grid gap-1">
                  <Label className="font-semibold text-foreground">Issue Date</Label>
                  <Input
                    type="date"
                    value={itemDate}
                    onChange={(e) => setItemDate(e.target.value)}
                    className="font-semibold text-xs bg-background cursor-pointer"
                  />
                </div>
                <div className="grid gap-1">
                  <Label className="font-semibold text-foreground">Notes / Handover Remarks</Label>
                  <Input
                    value={itemNotes}
                    onChange={(e) => setItemNotes(e.target.value)}
                    placeholder="Handed over to customer..."
                    className="bg-background text-xs"
                  />
                </div>
              </div>
            </div>

            <DialogFooter className="border-t border-border pt-3 flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setIsGiveGoldItemOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" className="font-bold bg-amber-600 hover:bg-amber-700 text-white">
                <CheckCircle2 className="size-4 mr-1" /> Post Gold Item to Customer Khata
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* GOLD ITEM DETAILED INVENTORY SPECIFICATION VIEWER MODAL */}
      <Dialog open={isGoldItemDetailsOpen} onOpenChange={setIsGoldItemDetailsOpen}>
        {selectedGoldItemVoucher && (
          <DialogContent className="sm:max-w-2xl border-amber-500 shadow-2xl max-h-[92vh] overflow-y-auto rounded-2xl p-6">
            <DialogHeader className="border-b border-border pb-3">
              <DialogTitle className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-base font-black text-amber-950 dark:text-amber-100">
                  <Package className="size-5 text-amber-600" />
                  Gold Item Inventory Specifications — Voucher #{selectedGoldItemVoucher.voucher || selectedGoldItemVoucher.vno}
                </span>
                <Badge className="bg-amber-600 text-white font-bold">
                  {selectedGoldItemVoucher.voucherType || "Give Gold Item"}
                </Badge>
              </DialogTitle>
            </DialogHeader>

            <div className="py-3 space-y-4 text-xs">
              <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 flex justify-between items-center">
                <div>
                  <p className="text-[11px] font-bold text-amber-900 dark:text-amber-200">Customer / Party Name</p>
                  <p className="text-base font-black text-foreground">{selectedGoldItemVoucher.party}</p>
                </div>
                <div className="text-right">
                  <p className="text-[11px] font-bold text-muted-foreground">Issue Date</p>
                  <p className="font-extrabold text-foreground">{selectedGoldItemVoucher.date}</p>
                </div>
              </div>

              {/* ITEM SPECIFICATIONS GRID */}
              {selectedGoldItemVoucher.itemDetails ? (
                <div className="space-y-4">
                  <div className="p-4 rounded-xl border border-border bg-card space-y-3">
                    <h4 className="font-black text-foreground text-xs uppercase tracking-wider text-amber-700">
                      Item Identification & Tagging
                    </h4>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      <div>
                        <p className="text-[11px] text-muted-foreground font-semibold">Item Name</p>
                        <p className="font-extrabold text-sm text-foreground">
                          {selectedGoldItemVoucher.itemDetails.itemName || "Jewellery Piece"}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-muted-foreground font-semibold">Barcode / Tag #</p>
                        <p className="font-mono font-bold text-foreground">
                          {selectedGoldItemVoucher.itemDetails.barcode || "N/A"}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-muted-foreground font-semibold">Design # / SKU</p>
                        <p className="font-mono font-semibold text-foreground">
                          {selectedGoldItemVoucher.itemDetails.designNumber || "N/A"}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-muted-foreground font-semibold">Category</p>
                        <p className="font-bold text-foreground">
                          {selectedGoldItemVoucher.itemDetails.category || "Gold Jewellery"}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-muted-foreground font-semibold">Sub-Category</p>
                        <p className="font-semibold text-foreground">
                          {selectedGoldItemVoucher.itemDetails.subCategory || "Jewellery"}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-muted-foreground font-semibold">Inventory Status</p>
                        <Badge variant="outline" className="text-[10px] font-bold">
                          {selectedGoldItemVoucher.itemDetails.inventoryDeducted
                            ? "Stock Deducted from Inventory"
                            : "Custom Specification"}
                        </Badge>
                      </div>
                    </div>
                  </div>

                  <div className="p-4 rounded-xl border border-border bg-card space-y-3">
                    <h4 className="font-black text-foreground text-xs uppercase tracking-wider text-amber-700">
                      Metal, Weight & Purity Specifications
                    </h4>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div>
                        <p className="text-[11px] text-muted-foreground font-semibold">Metal & Stamp</p>
                        <p className="font-bold text-foreground">
                          {selectedGoldItemVoucher.itemDetails.metal || "Gold"} (
                          {selectedGoldItemVoucher.itemDetails.purity || "22K"})
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-muted-foreground font-semibold">Tunch (Purity %)</p>
                        <p className="font-extrabold text-foreground">
                          {selectedGoldItemVoucher.itemDetails.tunch || 91.6}%
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-muted-foreground font-semibold">Wastage %</p>
                        <p className="font-semibold text-foreground">
                          {selectedGoldItemVoucher.itemDetails.wstg || 0}%
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-muted-foreground font-semibold">Gross Weight</p>
                        <p className="font-bold text-foreground">
                          {grams(selectedGoldItemVoucher.itemDetails.grossWeight || 0)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-muted-foreground font-semibold">Stone Wt / Less Wt</p>
                        <p className="font-semibold text-muted-foreground">
                          {grams(selectedGoldItemVoucher.itemDetails.stoneWeight || 0)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-muted-foreground font-semibold">Net Weight</p>
                        <p className="font-black text-amber-800">
                          {grams(selectedGoldItemVoucher.itemDetails.netWeight || 0)}
                        </p>
                      </div>
                      <div className="col-span-2 bg-emerald-50 dark:bg-emerald-950/40 p-2 rounded-lg border border-emerald-300">
                        <p className="text-[10px] font-bold text-emerald-900 dark:text-emerald-200">
                          Calculated Fine Gold Weight:
                        </p>
                        <p className="font-black text-emerald-800 dark:text-emerald-100 text-sm">
                          {grams(selectedGoldItemVoucher.itemDetails.goldFineWeight || 0)} Fine Gold
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="p-4 rounded-xl border border-border bg-card space-y-3">
                    <h4 className="font-black text-foreground text-xs uppercase tracking-wider text-amber-700">
                      Pricing & Labour Charge Details
                    </h4>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div>
                        <p className="text-[11px] text-muted-foreground font-semibold">Gold Rate (₹/g)</p>
                        <p className="font-bold text-foreground">
                          {inr(selectedGoldItemVoucher.itemDetails.ratePerGram || 0)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-muted-foreground font-semibold">Metal Value (₹)</p>
                        <p className="font-bold text-foreground">
                          {inr(selectedGoldItemVoucher.itemDetails.metalValue || 0)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-muted-foreground font-semibold">Making Charges</p>
                        <p className="font-semibold text-foreground">
                          {inr(selectedGoldItemVoucher.itemDetails.makingAmount || 0)} (
                          {selectedGoldItemVoucher.itemDetails.makingChargeType || "Per Gram"})
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-muted-foreground font-semibold">Total Item Valuation</p>
                        <p className="font-black text-amber-800 text-sm">
                          {inr(selectedGoldItemVoucher.itemDetails.totalAmount || 0)}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="p-6 text-center text-muted-foreground bg-muted/40 rounded-xl">
                  General Gold Item Voucher. Recorded Details: {selectedGoldItemVoucher.particulars}
                </div>
              )}
            </div>

            <DialogFooter className="border-t border-border pt-3 print:hidden">
              <Button size="sm" onClick={() => setIsGoldItemDetailsOpen(false)}>
                Close Specifications
              </Button>
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>

      {/* JEWELLERY INVOICE LINKAGE DETAILED VIEWER */}
      <Dialog open={isLinkedInvoiceOpen} onOpenChange={setIsLinkedInvoiceOpen}>
        {selectedLinkedInvoice && (
          <DialogContent className="sm:max-w-4xl border-amber-400 shadow-2xl max-h-[92vh] overflow-y-auto rounded-2xl p-6">
            <DialogHeader className="border-b border-border pb-3">
              <DialogTitle className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-base font-extrabold text-foreground">
                  <FileText className="size-5 text-amber-600" />
                  Jewellery Invoice Linkage — #{selectedLinkedInvoice.no}
                </span>
                <Badge className={selectedLinkedInvoice.status === "PAID" ? "bg-emerald-600 text-white" : "bg-amber-600 text-white"}>
                  {selectedLinkedInvoice.status || "UNPAID"}
                </Badge>
              </DialogTitle>
            </DialogHeader>

            <div className="py-3 space-y-4 text-xs">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-amber-50/80 dark:bg-amber-950/40 p-3 rounded-xl border border-amber-300">
                <div>
                  <p className="text-[11px] font-semibold text-muted-foreground">Party Name</p>
                  <p className="font-extrabold text-foreground">{selectedLinkedInvoice.partyName}</p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-muted-foreground">Invoice Date</p>
                  <p className="font-extrabold text-foreground">{selectedLinkedInvoice.date}</p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-muted-foreground">Total Invoice Amount</p>
                  <p className="font-extrabold text-amber-800 dark:text-amber-200">
                    {inr(selectedLinkedInvoice.total)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-muted-foreground">Balance Due</p>
                  <p className="font-extrabold text-rose-700">
                    {inr(selectedLinkedInvoice.balanceDue || 0)}
                  </p>
                </div>
              </div>

              <Table>
                <TableHeader className="bg-muted/60 text-[11px]">
                  <TableRow>
                    <TableHead>Barcode / SKU</TableHead>
                    <TableHead>Item & Category</TableHead>
                    <TableHead className="text-right">Gross Wt</TableHead>
                    <TableHead className="text-right">Stone Wt</TableHead>
                    <TableHead className="text-right">Net Wt</TableHead>
                    <TableHead>Purity</TableHead>
                    <TableHead className="text-right">Rate (₹/g)</TableHead>
                    <TableHead className="text-right">Labour (₹)</TableHead>
                    <TableHead className="text-right">Final Amount</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {selectedLinkedInvoice.items && selectedLinkedInvoice.items.length > 0 ? (
                    selectedLinkedInvoice.items.map((item: any, idx: number) => (
                      <TableRow key={idx}>
                        <TableCell className="font-mono text-xs font-bold text-foreground">
                          {item.barcode || `BAR-${idx + 101}`}
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-col">
                            <span className="font-bold text-foreground">{item.itemName || item.name}</span>
                            <span className="text-[10px] text-muted-foreground">{item.category || "Jewellery"}</span>
                          </div>
                        </TableCell>
                        <TableCell className="num text-right font-semibold">{grams(item.grossWeight || item.weight || 0)}</TableCell>
                        <TableCell className="num text-right text-muted-foreground">{grams(item.stoneWeight || 0)}</TableCell>
                        <TableCell className="num text-right font-bold text-amber-800">{grams(item.netWeight || item.fineGoldWeight || item.weight || 0)}</TableCell>
                        <TableCell className="font-bold text-xs">{item.purity || "22K (916)"}</TableCell>
                        <TableCell className="num text-right font-semibold">{inr(item.rate || 0)}</TableCell>
                        <TableCell className="num text-right">{inr(item.makingCharges || 0)}</TableCell>
                        <TableCell className="num text-right font-black text-foreground">{inr(item.finalAmount || item.total || 0)}</TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell colSpan={9} className="text-center py-6 text-muted-foreground">
                        Custom Ornament Invoice Entry. Total Value: {inr(selectedLinkedInvoice.total)}
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>

            <DialogFooter className="border-t border-border pt-3">
              <Button size="sm" onClick={() => setIsLinkedInvoiceOpen(false)}>
                Close Invoice Details
              </Button>
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>

      {/* STATEMENT GENERATOR MODAL */}
      <Dialog open={isStatementOpen} onOpenChange={setIsStatementOpen}>
        {statementData && (
          <DialogContent id="print-statement" className="sm:max-w-5xl border-slate-400 shadow-2xl max-h-[92vh] overflow-y-auto rounded-2xl p-6">
            <DialogHeader className="border-b border-border pb-3">
              <DialogTitle className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-base font-black text-foreground">
                  <Printer className="size-5 text-amber-600" />
                  Party Khata Statement — {statementData.partyName}
                </span>
                <div className="flex items-center gap-2 print:hidden">
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 text-xs font-bold gap-1 border-emerald-500 text-emerald-700 hover:bg-emerald-50 dark:hover:bg-emerald-950"
                    onClick={() => {
                      if (statementData?.entries && statementData.entries.length > 0) {
                        exportCustomerKhata(statementData.partyName, statementData.entries);
                        toast.success("Statement exported to Excel!");
                      } else {
                        toast.error("No statement entries to export");
                      }
                    }}
                  >
                    <Download className="size-3.5" /> Export Excel
                  </Button>
                  <Button
                    size="sm"
                    className="h-7 text-xs font-bold gap-1 bg-amber-600 hover:bg-amber-700 text-white"
                    onClick={() => {
                      printKhataStatement(statementData, stmtStartDate, stmtEndDate, selectedParty);
                    }}
                  >
                    <Printer className="size-3.5" /> Print Statement
                  </Button>
                </div>
              </DialogTitle>
            </DialogHeader>

            <div className="py-3 space-y-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 dark:bg-slate-900 p-3.5 rounded-xl border border-slate-300">
                <div className="flex items-center gap-2">
                  <div>
                    <Label className="text-[11px] font-bold">From Date</Label>
                    <Input
                      type="date"
                      value={stmtStartDate}
                      onChange={(e) => setStmtStartDate(e.target.value)}
                      className="h-7 text-xs bg-background cursor-pointer"
                    />
                  </div>
                  <div>
                    <Label className="text-[11px] font-bold">To Date</Label>
                    <Input
                      type="date"
                      value={stmtEndDate}
                      onChange={(e) => setStmtEndDate(e.target.value)}
                      className="h-7 text-xs bg-background cursor-pointer"
                    />
                  </div>
                  <Button
                    size="sm"
                    className="h-7 mt-4 font-bold text-xs bg-amber-600 hover:bg-amber-700 text-white"
                    onClick={() => handleGenerateStatement()}
                  >
                    Filter Statement
                  </Button>
                </div>

                <div className="text-right">
                  <p className="text-[11px] font-bold text-muted-foreground">Period Closing Balance</p>
                  <p className="text-lg font-black text-foreground">
                    {statementData.closingBalanceType} {inr(statementData.closingBalance)}
                  </p>
                </div>
              </div>

              <Table>
                <TableHeader className="bg-muted/60">
                  <TableRow>
                    <TableHead className="w-12 text-center">S.No</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Voucher #</TableHead>
                    <TableHead>Particulars</TableHead>
                    <TableHead className="text-right">Debit (₹)</TableHead>
                    <TableHead className="text-right">Credit (₹)</TableHead>
                    <TableHead className="text-right">Running Balance</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {statementData.entries && statementData.entries.length > 0 ? (
                    statementData.entries.map((entry: any, idx: number) => (
                      <TableRow key={idx}>
                        <TableCell className="text-center font-bold text-muted-foreground">{idx + 1}</TableCell>
                        <TableCell className="font-semibold text-xs">{entry.date}</TableCell>
                        <TableCell className="font-mono text-xs font-bold text-foreground">{entry.voucher || entry.vno}</TableCell>
                        <TableCell className="text-xs text-foreground">{entry.particulars}</TableCell>
                        <TableCell className="num text-right font-extrabold text-rose-700">{entry.debit > 0 ? inr(entry.debit) : "—"}</TableCell>
                        <TableCell className="num text-right font-extrabold text-emerald-700">{entry.credit > 0 ? inr(entry.credit) : "—"}</TableCell>
                        <TableCell className="num text-right font-extrabold text-foreground">{entry.balanceType} {inr(entry.runningBalance)}</TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center py-6 text-muted-foreground">
                        No transactions recorded during selected statement period.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>

            <DialogFooter className="border-t border-border pt-3">
              <Button size="sm" onClick={() => setIsStatementOpen(false)}>
                Close Statement
              </Button>
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>

      {/* REPORTS HUB MODAL */}
      <Dialog open={isReportsOpen} onOpenChange={setIsReportsOpen}>
        {reportsData && (
          <DialogContent className="sm:max-w-5xl border-amber-400 shadow-2xl max-h-[92vh] overflow-y-auto rounded-2xl p-6">
            <DialogHeader className="border-b border-border pb-3">
              <DialogTitle className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-base font-black text-foreground">
                  <BarChart3 className="size-5 text-amber-600" />
                  Wholesale Financial Reports & Dues Ageing Analysis
                </span>
              </DialogTitle>
            </DialogHeader>

            <div className="py-3 space-y-4 text-xs">
              <div className="p-3.5 rounded-xl border-2 border-amber-400 bg-amber-50/70 dark:bg-amber-950/40 space-y-2">
                <h4 className="font-black text-amber-900 dark:text-amber-100 text-xs uppercase tracking-wider flex items-center gap-1.5">
                  <Clock className="size-4 text-amber-600" /> Outstanding Receivables Ageing Analysis
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                  <div className="bg-background p-2.5 rounded-lg border border-emerald-300">
                    <p className="text-[10px] font-bold text-emerald-800">0 – 30 Days (Current)</p>
                    <p className="text-base font-black text-emerald-700">{inr(reportsData.ageing?.bucket0_30 || 0)}</p>
                  </div>
                  <div className="bg-background p-2.5 rounded-lg border border-amber-300">
                    <p className="text-[10px] font-bold text-amber-800">31 – 60 Days</p>
                    <p className="text-base font-black text-amber-700">{inr(reportsData.ageing?.bucket31_60 || 0)}</p>
                  </div>
                  <div className="bg-background p-2.5 rounded-lg border border-amber-500">
                    <p className="text-[10px] font-bold text-amber-900">61 – 90 Days</p>
                    <p className="text-base font-black text-amber-800">{inr(reportsData.ageing?.bucket61_90 || 0)}</p>
                  </div>
                  <div className="bg-background p-2.5 rounded-lg border border-rose-400">
                    <p className="text-[10px] font-bold text-rose-800">90+ Days (Overdue)</p>
                    <p className="text-base font-black text-rose-700">{inr(reportsData.ageing?.bucket90Plus || 0)}</p>
                  </div>
                </div>
              </div>

              <Tabs defaultValue="outstanding" value={reportTab} onValueChange={setReportTab}>
                <TabsList className="bg-muted/60 p-1 border border-border">
                  <TabsTrigger value="outstanding" className="text-xs font-semibold">
                    Outstanding Report ({reportsData.outstandingReport?.length || 0})
                  </TabsTrigger>
                  <TabsTrigger value="lena" className="text-xs font-semibold">
                    Lena Hai Report ({reportsData.lenaHaiReport?.length || 0})
                  </TabsTrigger>
                  <TabsTrigger value="dena" className="text-xs font-semibold">
                    Dena Hai Report ({reportsData.denaHaiReport?.length || 0})
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="outstanding" className="mt-3">
                  <Table>
                    <TableHeader className="bg-muted/60">
                      <TableRow>
                        <TableHead>Customer / Party Name</TableHead>
                        <TableHead>Shop Name & City</TableHead>
                        <TableHead>Phone / Mobile</TableHead>
                        <TableHead className="text-right">Outstanding Amount</TableHead>
                        <TableHead className="text-right">Indicator</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {reportsData.outstandingReport?.map((r: any, idx: number) => (
                        <TableRow key={idx}>
                          <TableCell className="font-extrabold text-foreground">{r.name}</TableCell>
                          <TableCell>{r.shopName || r.city}</TableCell>
                          <TableCell>{r.phone || r.mobile || "N/A"}</TableCell>
                          <TableCell className="num text-right font-black text-amber-800">{inr(Math.abs(r.outstanding))}</TableCell>
                          <TableCell className="text-right font-bold">
                            <Badge className={r.outstanding > 0 ? "bg-amber-600 text-white" : "bg-emerald-600 text-white"}>
                              {r.indicator}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TabsContent>

                <TabsContent value="lena" className="mt-3">
                  <Table>
                    <TableHeader className="bg-muted/60">
                      <TableRow>
                        <TableHead>Customer Name</TableHead>
                        <TableHead>City & Mob</TableHead>
                        <TableHead className="text-right">Receivable Lena Hai (₹)</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {reportsData.lenaHaiReport?.map((r: any, idx: number) => (
                        <TableRow key={idx}>
                          <TableCell className="font-extrabold text-foreground">{r.name}</TableCell>
                          <TableCell>{r.city} • {r.phone || "N/A"}</TableCell>
                          <TableCell className="num text-right font-black text-amber-700">{inr(r.outstanding)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TabsContent>

                <TabsContent value="dena" className="mt-3">
                  <Table>
                    <TableHeader className="bg-muted/60">
                      <TableRow>
                        <TableHead>Party Name</TableHead>
                        <TableHead>City & Mob</TableHead>
                        <TableHead className="text-right">Payable Dena Hai (₹)</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {reportsData.denaHaiReport?.map((r: any, idx: number) => (
                        <TableRow key={idx}>
                          <TableCell className="font-extrabold text-foreground">{r.name}</TableCell>
                          <TableCell>{r.city} • {r.phone || "N/A"}</TableCell>
                          <TableCell className="num text-right font-black text-emerald-700">{inr(Math.abs(r.outstanding))}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TabsContent>
              </Tabs>
            </div>

            <DialogFooter className="border-t border-border pt-3">
              <Button size="sm" onClick={() => setIsReportsOpen(false)}>
                Close Reports
              </Button>
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>

      {/* VOUCHER RECEIPT PREVIEW MODAL */}
      <Dialog open={isVoucherReceiptOpen} onOpenChange={setIsVoucherReceiptOpen}>
        {currentReceiptVoucher && (
          <DialogContent className="sm:max-w-md border-amber-400 shadow-2xl rounded-2xl p-6">
            <DialogHeader className="border-b border-border pb-3">
              <DialogTitle className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-base font-black text-foreground">
                  <Receipt className="size-5 text-amber-600" />
                  Receipt Voucher — #{currentReceiptVoucher.voucher || currentReceiptVoucher.vno}
                </span>
                <Button size="sm" variant="outline" className="h-7 text-xs font-bold gap-1" onClick={() => window.print()}>
                  <Printer className="size-3.5" /> Print
                </Button>
              </DialogTitle>
            </DialogHeader>

            <div className="py-4 space-y-3 text-xs">
              <div className="p-4 rounded-xl border border-amber-300 bg-amber-50/60 dark:bg-amber-950/40 text-center space-y-1">
                <p className="text-[11px] font-bold text-amber-900 dark:text-amber-200 uppercase tracking-wider">
                  JEWELLARIEFY ERP Wholesale Receipt
                </p>
                <h3 className="text-xl font-black text-amber-950 dark:text-amber-100">
                  {inr(currentReceiptVoucher.credit || currentReceiptVoucher.debit || 0)}
                </h3>
                <p className="text-xs font-bold text-emerald-700">
                  Payment Mode: {currentReceiptVoucher.paymentMode || "Cash"}
                </p>
              </div>

              <div className="space-y-1.5 border-t border-b py-3">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Party Name:</span>
                  <span className="font-extrabold text-foreground">{currentReceiptVoucher.party}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Voucher Date:</span>
                  <span className="font-semibold">{currentReceiptVoucher.date}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Reference Number:</span>
                  <span className="font-mono">{currentReceiptVoucher.referenceNo || "N/A"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Description:</span>
                  <span className="font-medium">{currentReceiptVoucher.particulars}</span>
                </div>
              </div>
            </div>

            <DialogFooter className="border-t border-border pt-3 flex justify-between">
              <Button size="sm" variant="outline" className="gap-1 text-xs" onClick={() => toast.success("Receipt voucher link copied to clipboard!")}>
                <Share2 className="size-3.5" /> Share WhatsApp / Link
              </Button>
              <Button size="sm" onClick={() => setIsVoucherReceiptOpen(false)}>
                Done
              </Button>
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}
