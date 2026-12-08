import { useState, useEffect, useRef, useMemo } from "react";
import { useLocation } from "react-router-dom";
import { toast } from "sonner";
import { FileText, Plus, Trash2, Printer, Share2, Check, Eye, X, Boxes, Sparkles, User, MapPin, Phone, FileCheck, Search, UserPlus, Pencil, Calculator, Calendar, CreditCard, CheckCircle2, Receipt, BadgeDollarSign, Package, AlertCircle, ChevronLeft, ChevronRight, Download } from "lucide-react";
import { downloadInvoicePdf } from "@/lib/invoicePdfExport";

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
import { company, inr, getNextCustomerCode } from "@/lib/erp-data";
import {
  getInvoicesApi,
  createInvoiceApi,
  updateInvoiceApi,
  deleteInvoiceApi,
  getLotsApi,
  updateLotApi,
  deleteLotApi,
  getCustomersApi,
  createCustomerApi,
  updateCustomerApi,
  createLedgerEntryApi,
  getLedgerEntriesApi,
  deleteLedgerEntryApi,
  createBhaavKaatVoucherApi,
} from "@/lib/api";



// Authentic Wholesale Bill Line Item Interface matching actual trade format
export interface WholesaleBillItem {
  id: string;
  type: "S" | "MR" | "LB" | "CASH";
  itemName?: string;
  description: string;
  stamp?: string;         // Stamp e.g. 916, 750, 999, KDM, Hallmark
  remark?: string;        // Remarks / HUID / Tag No
  unit?: string;          // Gms, Pcs, Carat, Kg
  pieces?: number;        // Pc
  grossWeight?: number;   // Gr.Wt
  lessWeight?: number;    // Less
  netWt: number;          // Net.Wt
  touch: number;          // Tunch %
  wstg?: number;          // Wastage %
  rate?: number;          // Rate (₹/g or unit)
  labour: number;         // Lbr. (Labour charges)
  labourOn?: string;      // Labour On: Per Gm, Per Pc, %, Total Wt
  otherCharges?: number;  // Other charges
  discount?: number;      // Dis. (Line discount)
  fineGold: number;       // Fine (Fine Gold/Silver)
  amount: number;         // Total (Row Total in ₹)
  lotId?: string;
}

export interface DeductionItem {
  description: string;
  netWt: number;
  touch: number;
  fineGold: number;
  amount: number;
}

export interface WholesaleBill {
  billNo: string;
  date?: string | undefined;
  series?: string;
  goodsDeliver?: boolean;
  finalVoucher?: boolean;
  narration?: string;
  phone?: string;
  party?: string;
  partyName: string;
  contactPerson?: string;
  address?: string;
  city?: string;
  state?: string;
  gstin?: string;
  pan?: string;
  customerCode?: string;
  customerType?: string;
  customerGroup?: string;
  customerSnapshot?: any;
  customerBalanceSnapshot?: any;
  ewb?: string;
  firmName?: string;
  items: WholesaleBillItem[];
  deductions?: DeductionItem[];
  previousBalGold?: number;
  previousBalCash?: number;
  closingBalGold?: number;
  closingBalAmount?: number;
  diaVal?: number;
  stnVal?: number;
  subtotal?: number;
  taxable?: number;
  discount?: number;
  oldGold?: number;
  rateDiff?: number;
  roundOff?: number;
  total?: number;
  cashAmount?: number;
  onlineAmount?: number;
  onlineType?: string;
  balanceDue?: number;
  status?: string;
  metalReceipts?: any[];
  metalPaids?: any[];
  goldBhavs?: any[];
  silvBhavs?: any[];
  settlements?: any[];
  receipts?: any[];
  payments?: any[];
  adjustments?: any[];
  balAdjustments?: any[];
  commisions?: any[];
  [key: string]: any;
}

// Default Clean Wholesale Bill Template
const sampleWholesaleBill: WholesaleBill = {
  billNo: "",
  date: new Date().toLocaleDateString("en-GB"),
  phone: "",
  partyName: "",
  contactPerson: "",
  address: "",
  ewb: "",
  firmName: "",
  items: [
    { id: "1", type: "S", description: "", netWt: 0, touch: 0, labour: 0, fineGold: 0, amount: 0 },
  ] as WholesaleBillItem[],
  deductions: [] as DeductionItem[],
  previousBalGold: 0,
  closingBalGold: 0,
  closingBalAmount: 0,
};

// Helper to format Metal Receipt and Bhav Kaat descriptions with conversion rate and amount
export function getMetalReceiptDescription(mr: any): string {
  const isConverted = mr.isConvertedFromCash || String(mr.item || mr.description || "").toUpperCase().includes("CASH CONVERTED");
  const metal = mr.metalType ? mr.metalType.toUpperCase() : "GOLD";
  
  let rate = Number(mr.rate || 0);
  let amt = Number(mr.amount || 0);

  if (!rate && mr.remarks) {
    const match = String(mr.remarks).match(/@\s*₹?([0-9,.]+)\s*\/?g?/i);
    if (match && match[1]) {
      rate = Number(match[1].replace(/,/g, ""));
    }
  }

  if (!amt && mr.remarks) {
    const amtMatch = String(mr.remarks).match(/₹\s*([0-9,.]+)/);
    if (amtMatch && amtMatch[1]) {
      amt = Number(amtMatch[1].replace(/,/g, ""));
    }
  }

  if (isConverted) {
    if (amt > 0 && rate > 0) {
      return `CASH CONVERTED ${metal} JAMA (₹${amt.toLocaleString("en-IN")} @ ₹${rate.toLocaleString("en-IN")}/g)`;
    } else if (rate > 0) {
      return `CASH CONVERTED ${metal} JAMA @ ₹${rate.toLocaleString("en-IN")}/g`;
    } else if (amt > 0) {
      return `CASH CONVERTED ${metal} JAMA (₹${amt.toLocaleString("en-IN")})`;
    }
    return `CASH CONVERTED ${metal} JAMA`;
  }

  let baseDesc = mr.description || mr.item || "FINE";
  if (rate > 0 && !baseDesc.includes("@")) {
    if (amt > 0) {
      baseDesc = `${baseDesc} (₹${amt.toLocaleString("en-IN")} @ ₹${rate.toLocaleString("en-IN")}/g)`;
    } else {
      baseDesc = `${baseDesc} @ ₹${rate.toLocaleString("en-IN")}/g`;
    }
  }
  return baseDesc;
}

function getNextBillNo(invoices: any[]): string {
  const existingNumbers = new Set<number>();

  invoices.forEach((inv) => {
    const str = String(inv.billNo || inv.no || "");
    const match = str.match(/(\d+)/);
    if (match && match[1]) {
      const num = parseInt(match[1], 10);
      if (!isNaN(num) && num > 0) {
        existingNumbers.add(num);
      }
    }
  });

  let next = 1;
  while (existingNumbers.has(next)) {
    next++;
  }

  return `INV-${String(next).padStart(4, "0")}`;
}

export function BillingPage() {
  const [invoiceList, setInvoiceList] = useState<any[]>([]);
  const [availableLots, setAvailableLots] = useState<any[]>([]);
  const [customerList, setCustomerList] = useState<any[]>([]);

  const loadData = async () => {
    console.log("[Billing] Fetching initial data: invoices, inventory lots, customers...");
    const data = await getInvoicesApi();
    if (data) {
      console.log("[Billing] Loaded invoices:", data);
      setInvoiceList(data);
      setFormBillNo(getNextBillNo(data));
    }
    const lots = await getLotsApi();
    if (lots) {
      console.log("[Billing] Loaded inventory lots:", lots);
      setAvailableLots(lots);
    }
    const custs = await getCustomersApi();
    if (custs) {
      console.log("[Billing] Loaded customers:", custs);
      setCustomerList(custs);
      setFormParty("");
      setFormContactPerson("");
      setFormPhone("");
      setFormAddress("");
    }
  };

  const location = useLocation();

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    const handleCustomOpen = (e: any) => {
      if (e.detail === "new_invoice") setIsFormOpen(true);
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Enter" || e.key === "Insert") {
        const activeModal = document.querySelector('[role="dialog"]');
        if (!activeModal) {
          if (e.target && (e.target as HTMLElement).tagName === "TEXTAREA") return;
          e.preventDefault();
          setIsFormOpen(true);
        }
      }
    };
    window.addEventListener("open-app-form", handleCustomOpen);
    window.addEventListener("keydown", handleKeyDown);

    if (location.search.includes("new=1")) {
      setIsFormOpen(true);
    }
    return () => {
      window.removeEventListener("open-app-form", handleCustomOpen);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [location.search]);

  const [activeBill, setActiveBill] = useState<WholesaleBill>(sampleWholesaleBill);

  // Dialog Controls
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isViewModalOpen, setIsViewModalOpen] = useState(false);
  const [isQuickCustomerOpen, setIsQuickCustomerOpen] = useState(false);

  // Customer Search Term inside Modal
  const [customerSearchTerm, setCustomerSearchTerm] = useState("");
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const customerSearchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (customerSearchRef.current && !customerSearchRef.current.contains(e.target as Node)) {
        setIsSearchOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Table Live Search Query
  const [tableSearchQuery, setTableSearchQuery] = useState("");

  // Quick Create Customer State
  const [newCustName, setNewCustName] = useState("");
  const [newCustCity, setNewCustCity] = useState("");
  const [newCustContactPerson, setNewCustContactPerson] = useState("");
  const [newCustPhone, setNewCustPhone] = useState("");
  const [newCustAddress, setNewCustAddress] = useState("");

  // Form State for Wholesale Bill Generator
  const [formParty, setFormParty] = useState("");
  const [formContactPerson, setFormContactPerson] = useState("");
  const [formPhone, setFormPhone] = useState("");
  const [formAddress, setFormAddress] = useState("");
  const [formBillNo, setFormBillNo] = useState("INV-0001");
  const toIsoDate = (d?: string): string => {
    const today = new Date().toISOString().split("T")[0] || "";
    if (!d) return today;
    if (d.includes("/")) {
      const parts = d.split("/");
      const p0 = parts[0];
      const p1 = parts[1];
      const p2 = parts[2];
      if (p0 && p1 && p2) {
        return `${p2}-${p1.padStart(2, "0")}-${p0.padStart(2, "0")}`;
      }
    }
    return d;
  };
  const [formDate, setFormDate] = useState(new Date().toISOString().split("T")[0]);
  const [previousBalInput, setPreviousBalInput] = useState("0");

  // Voucher Series & Header States matching desktop Jwelly / MMI
  const [formSeries, setFormSeries] = useState("ESTIMATE");
  const [formGoodsDeliver, setFormGoodsDeliver] = useState(true);
  const [formFinalVoucher, setFormFinalVoucher] = useState(true);
  const [formNarration, setFormNarration] = useState("");

  // Selected Customer Khata State
  const [selectedCustomerKhata, setSelectedCustomerKhata] = useState<{
    goldFine: number;
    silverFine: number;
    cashAmount: number;
    dueAmount: number;
    group: string;
  }>({ goldFine: 0, silverFine: 0, cashAmount: 0, dueAmount: 0, group: "CUSTOMER" });

  // MMI Settlement Dock State & Actions
  const [activeDockAction, setActiveDockAction] = useState<"1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9" | "0" | null>(null);

  // 10 Settlement Action State Lists
  const [receiptList, setReceiptList] = useState<any[]>([]);
  const [paymentList, setPaymentList] = useState<any[]>([]);
  const [adjustList, setAdjustList] = useState<any[]>([]);
  const [metalRcptList, setMetalRcptList] = useState<any[]>([]);
  const [metalPaidList, setMetalPaidList] = useState<any[]>([]);
  const [goldBhavList, setGoldBhavList] = useState<any[]>([]);
  const [silvBhavList, setSilvBhavList] = useState<any[]>([]);
  const [transferList, setTransferList] = useState<any[]>([]);
  const [balAdjustList, setBalAdjustList] = useState<any[]>([]);
  const [commisionList, setCommisionList] = useState<any[]>([]);

  // Sundry Grid Rows State
  const [addSundryAmount, setAddSundryAmount] = useState<number>(0);
  const [lessSundryAmount, setLessSundryAmount] = useState<number>(0);
  const [rateDiffSundryAmount, setRateDiffSundryAmount] = useState<number>(0);
  const [roundOffSundryAmount, setRoundOffSundryAmount] = useState<number>(0);

  // 4-Metal Rcpt & 5-Metal Paid Form Detailed State
  const [metalFormMode, setMetalFormMode] = useState<"Receipt" | "Payment">("Receipt");
  const [metalFormItem, setMetalFormItem] = useState("GOLD");
  const [metalFormGross, setMetalFormGross] = useState("80.000");
  const [metalFormTouch, setMetalFormTouch] = useState("100.00");
  const [metalFormRate, setMetalFormRate] = useState("0.00");
  const [metalFormPcs, setMetalFormPcs] = useState("1");
  const [metalFormNarration, setMetalFormNarration] = useState("");

  // 6-Gold Bhav & 7-Silv Bhav Form Detailed State
  const [bhavFormMode, setBhavFormMode] = useState<"1.Sale" | "2.Purchase">("2.Purchase");
  const [bhavFormWeight, setBhavFormWeight] = useState("2.350");
  const [bhavFormTouch1, setBhavFormTouch1] = useState("0.00");
  const [bhavFormRate, setBhavFormRate] = useState("6400.00");
  const [bhavFormTouch2, setBhavFormTouch2] = useState("0.00");
  const [bhavFormNarration, setBhavFormNarration] = useState("");

  // 8-Transfer Form State
  const [transferFormFrom, setTransferFormFrom] = useState("COUNTER CASH");
  const [transferFormTo, setTransferFormTo] = useState("");
  const [transferFormGoldFine, setTransferFormGoldFine] = useState("0.000");
  const [transferFormAmount, setTransferFormAmount] = useState("0");
  const [transferFormNarration, setTransferFormNarration] = useState("");

  // 9-Bal Adjust Form State
  const [adjustGoldFine, setAdjustGoldFine] = useState("0.000");
  const [adjustSilverFine, setAdjustSilverFine] = useState("0.000");
  const [adjustCashAmount, setAdjustCashAmount] = useState("0");
  const [adjustNarration, setAdjustNarration] = useState("");

  // 0-Commission Form State
  const [agentName, setAgentName] = useState("");
  const [agentCommRate, setAgentCommRate] = useState("1.0");
  const [agentCommAmount, setAgentCommAmount] = useState("0");
  const [agentNarration, setAgentNarration] = useState("");

  // Voucher Breakdown States
  const [formDiaVal, setFormDiaVal] = useState("0");
  const [formStnVal, setFormStnVal] = useState("0");
  const [formRateDiff, setFormRateDiff] = useState("0");

  // Date Range Filters for Main Invoice Table
  const [filterStartDate, setFilterStartDate] = useState("");
  const [filterEndDate, setFilterEndDate] = useState("");

  // Dynamic Line Items State
  const [lineItems, setLineItems] = useState<WholesaleBillItem[]>([
    { id: "1", type: "S", description: "", stamp: "22K", netWt: 0, touch: 91.6, labour: 0, rate: 0, fineGold: 0, amount: 0 },
  ]);

  // Payment Summary State
  const [discountInput, setDiscountInput] = useState("0");
  const [oldGoldInput, setOldGoldInput] = useState("0");
  const [cashAmountInput, setCashAmountInput] = useState("0");
  const [onlineType, setOnlineType] = useState("UPI");
  const [onlineAmountInput, setOnlineAmountInput] = useState("0");

  // Payment Collection & Metal Payment Selection (Tabs: "CASH_ONLINE" vs "METAL")
  const [paymentCollectionMode, setPaymentCollectionMode] = useState<"CASH_ONLINE" | "METAL">("CASH_ONLINE");

  // Amount Tab Metal Conversion (Today's Metal Rate to deduct metal weight from Cash payment)
  const [todayMetalRate, setTodayMetalRate] = useState<string>("");
  const [todayMetalType, setTodayMetalType] = useState<"Gold" | "Silver">("Gold");

  // Computed Live Fine Metal converted from Cash/Bank at Today's Rate
  const cashConvertedMetalFine = useMemo(() => {
    const rate = Number(todayMetalRate) || 0;
    const totalCashOnline = (Number(cashAmountInput) || 0) + (Number(onlineAmountInput) || 0);
    if (rate <= 0 || totalCashOnline <= 0) return 0;
    return Number((totalCashOnline / rate).toFixed(3));
  }, [todayMetalRate, cashAmountInput, onlineAmountInput]);

  // Direct Metal Payment / Collection State in Invoice
  const [metalPayType, setMetalPayType] = useState<"Gold" | "Silver">("Gold");
  const [metalPayGross, setMetalPayGross] = useState<string>("");
  const [metalPayTouch, setMetalPayTouch] = useState<string>("100.00");
  const [metalPayWstg, setMetalPayWstg] = useState<string>("0.00");
  const [metalPayRate, setMetalPayRate] = useState<string>("");
  const [metalPayRemarks, setMetalPayRemarks] = useState<string>("");

  // Computed Live Fine Metal for Metal Collection
  const calcMetalPayFine = useMemo(() => {
    const g = Number(metalPayGross) || 0;
    const t = Number(metalPayTouch) || 100;
    const w = Number(metalPayWstg) || 0;
    if (g <= 0) return 0;
    return Number(((g * (t + w)) / 100).toFixed(3));
  }, [metalPayGross, metalPayTouch, metalPayWstg]);

  // Computed Previously Paid Metal Fine from existing invoice receipts
  const previouslyPaidMetalFine = useMemo(() => {
    if (!metalRcptList || !Array.isArray(metalRcptList)) return 0;
    return Number(
      metalRcptList
        .reduce((sum: number, mr: any) => {
          const directFine = Number(mr.fineWeight || mr.fineGold || mr.fine || 0);
          if (directFine > 0) return sum + directFine;
          const g = Number(mr.grossWeight || mr.grossWt || mr.netWeight || mr.netWt || 0);
          const t = Number(mr.touch || mr.tunch || 100);
          const w = Number(mr.wstg || 0);
          return sum + Number(((g * (t + w)) / 100).toFixed(3));
        }, 0)
        .toFixed(3)
    );
  }, [metalRcptList]);

  // Total Metal Paid Fine = Previously Recorded + Newly Entered Live in Metal Tab + Converted Live from Cash/Bank at Today Rate
  const totalMetalPaidFine = Number(
    (
      previouslyPaidMetalFine +
      calcMetalPayFine +
      (Number(todayMetalRate) > 0 ? cashConvertedMetalFine : 0)
    ).toFixed(3)
  );

  // Helper to directly add/save live entered Metal Jama to the bill's metalRcptList
  const handleSaveMetalJamaEntry = () => {
    if (calcMetalPayFine <= 0) {
      toast.error("Please enter a valid Gross Weight (> 0) to save Metal Jama!");
      return;
    }
    const newEntry = {
      metalType: metalPayType,
      item: `${metalPayType.toUpperCase()} JAMA`,
      grossWeight: Number(metalPayGross) || calcMetalPayFine,
      netWeight: Number(metalPayGross) || calcMetalPayFine,
      touch: Number(metalPayTouch) || 100,
      wstg: Number(metalPayWstg) || 0,
      fineWeight: calcMetalPayFine,
      fineGold: metalPayType === "Gold" ? calcMetalPayFine : 0,
      fineSilver: metalPayType === "Silver" ? calcMetalPayFine : 0,
      rate: Number(metalPayRate) || 0,
      amount: Number(metalPayRate) > 0 ? Math.round(calcMetalPayFine * Number(metalPayRate)) : 0,
      remarks: metalPayRemarks || `Metal payment (${calcMetalPayFine.toFixed(3)}g ${metalPayType}) recorded`,
    };
    setMetalRcptList((prev) => [...prev, newEntry]);
    toast.success(`+${calcMetalPayFine.toFixed(3)}g ${metalPayType} Jama saved to bill!`);
    setMetalPayGross("");
    setMetalPayRate("");
    setMetalPayRemarks("");
    setMetalPayTouch("100.00");
    setMetalPayWstg("0.00");
  };

  // Helper to directly add/save live entered Cash/Online converted Metal Jama to the bill's metalRcptList & clear fields
  const handleSaveAmountPaymentEntry = () => {
    const cash = Number(cashAmountInput) || 0;
    const online = Number(onlineAmountInput) || 0;
    const totalAmt = cash + online;
    const rate = Number(todayMetalRate) || 0;

    if (totalAmt <= 0) {
      toast.error("Please enter a valid Cash or Online Payment amount (> 0)!");
      return;
    }

    if (rate > 0) {
      const fineVal = Number((totalAmt / rate).toFixed(3));
      if (fineVal <= 0) {
        toast.error("Converted metal weight is 0. Please check amount and rate!");
        return;
      }
      const newEntry = {
        metalType: todayMetalType,
        item: `CASH CONVERTED ${todayMetalType.toUpperCase()} JAMA @ ₹${rate.toLocaleString("en-IN")}/g`,
        grossWeight: fineVal,
        netWeight: fineVal,
        touch: 100,
        wstg: 0,
        fineWeight: fineVal,
        fineGold: todayMetalType === "Gold" ? fineVal : 0,
        fineSilver: todayMetalType === "Silver" ? fineVal : 0,
        rate: rate,
        amount: totalAmt,
        remarks: `Cash payment ₹${totalAmt.toLocaleString("en-IN")} converted @ ₹${rate}/g (${fineVal.toFixed(3)}g Fine ${todayMetalType})`,
        isConvertedFromCash: true,
      };
      setMetalRcptList((prev) => [...prev, newEntry]);
      toast.success(`₹${totalAmt.toLocaleString("en-IN")} converted to +${fineVal.toFixed(3)}g ${todayMetalType} Jama saved to bill!`);
      // Clear fields immediately so they don't calculate again
      setCashAmountInput("0");
      setOnlineAmountInput("0");
      setTodayMetalRate("");
    } else {
      toast.success(`₹${totalAmt.toLocaleString("en-IN")} payment recorded on bill!`);
    }
  };

  // Bhaav Kaat (Gold Rate Cut / Fix Rate) Modal State for Billing
  const [isBhaavKaatOpen, setIsBhaavKaatOpen] = useState(false);
  const [bhaavMetalType, setBhaavMetalType] = useState<"Gold" | "Silver">("Gold");
  const [bhaavConversionType, setBhaavConversionType] = useState<"CashToGold" | "GoldToCash">("CashToGold");
  const [bhaavCashAmount, setBhaavCashAmount] = useState("");
  const [bhaavFineWeight, setBhaavFineWeight] = useState("");
  const [bhaavRatePerGram, setBhaavRatePerGram] = useState("7200");
  const [bhaavDate, setBhaavDate] = useState(new Date().toISOString().split("T")[0]);
  const [bhaavNotes, setBhaavNotes] = useState("");

  // Open & Initialize Bhaav Kaat Modal from Invoice
  const handleOpenBhaavKaatModal = () => {
    if (!formParty) {
      toast.error("Please select a Customer / Party first!");
      return;
    }
    const matched = customerList.find(
      (c) => c.name.toLowerCase().trim() === formParty.toLowerCase().trim()
    );
    const dueCash = selectedCustomerKhata.cashAmount || Number(matched?.outstanding || 0);
    const dueGold = selectedCustomerKhata.goldFine || Number(matched?.goldBalance || 0);
    const rate = 7200;
    setBhaavMetalType("Gold");
    setBhaavRatePerGram(String(rate));
    setBhaavNotes(`Bhav Kaat against Sales Invoice #${formBillNo || "0001"}`);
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

    if (!formParty || !fine || fine <= 0) {
      toast.error(bhaavConversionType === "CashToGold" ? "Please enter valid cash amount to convert" : "Please enter fine weight and rate per gram");
      return;
    }

    const matched = customerList.find(
      (c) => c.name.toLowerCase().trim() === formParty.toLowerCase().trim()
    );

    try {
      const res = await createBhaavKaatVoucherApi({
        partyName: formParty,
        partyId: matched?._id || matched?.code || "",
        metalType: bhaavMetalType,
        fineWeight: fine,
        ratePerGram: rate,
        conversionType: bhaavConversionType,
        date: bhaavDate,
        notes: bhaavNotes,
        createdBy: "Wholesale Billing",
      });

      toast.success(res?.message || `Bhav Kaat voucher recorded for ${fine}g @ ₹${rate}/g!`);
      setIsBhaavKaatOpen(false);
      setBhaavFineWeight("");
      setBhaavCashAmount("");
      setBhaavNotes("");

      // Update open invoice form line items if items are unrated or 0
      setLineItems((prev) =>
        prev.map((it) => {
          const itRate = Number(it.rate || 0);
          if (itRate === 0) {
            const itFine = Number(it.fineGold || (Number(it.netWt || 0) * (Number(it.touch || 91.6) / 100)));
            return {
              ...it,
              rate: rate,
              amount: Math.round(itFine * rate),
            };
          }
          return it;
        })
      );

      // Add to gold bhav list in form
      setGoldBhavList((prev) => [
        ...prev,
        {
          fine: fine,
          rate: rate,
          value: Math.round(fine * rate * 100) / 100,
          date: bhaavDate,
          vno: res?.voucher || `B-KAT-${Date.now()}`,
        },
      ]);

      // Reload fresh invoices list
      try {
        const freshInvs = await getInvoicesApi();
        if (freshInvs && Array.isArray(freshInvs)) {
          setInvoiceList(freshInvs);
        }
      } catch (invErr) {
        console.warn("[Billing] Could not reload fresh invoices:", invErr);
      }

      // Reload customers and update selectedCustomerKhata
      const freshCusts = await getCustomersApi();
      if (freshCusts) {
        setCustomerList(freshCusts);
        const refParty = freshCusts.find((c: any) => c.name.toLowerCase().trim() === formParty.toLowerCase().trim());
        if (refParty) {
          const goldBal = refParty.runningBalance?.goldFine ?? refParty.goldBalance ?? refParty.openingBalance?.goldFine ?? 0;
          const silverBal = refParty.runningBalance?.silverFine ?? refParty.openingBalance?.silverFine ?? 0;
          const cashBal = refParty.runningBalance?.amount ?? refParty.outstanding ?? refParty.openingBalance?.amount ?? 0;
          setSelectedCustomerKhata({
            goldFine: goldBal,
            silverFine: silverBal,
            cashAmount: cashBal,
            dueAmount: cashBal,
            group: refParty.group || "CUSTOMER",
          });
        }
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to save Bhav Kaat voucher");
    }
  };

  // Old Gold Calculator Modal State
  const [isOldGoldCalcOpen, setIsOldGoldCalcOpen] = useState(false);
  const [calcOldGoldWt, setCalcOldGoldWt] = useState("");
  const [calcOldGoldTouch, setCalcOldGoldTouch] = useState("91.6");
  const [calcOldGoldRate, setCalcOldGoldRate] = useState("8800");

  // Edit Invoice State
  const [editingInvoiceId, setEditingInvoiceId] = useState<string | null>(null);
  const [editingInvoiceOriginalNetFine, setEditingInvoiceOriginalNetFine] = useState(0);
  const [editingInvoiceOriginalNetCash, setEditingInvoiceOriginalNetCash] = useState(0);

  // Edit Invoice Handler - Load complete invoice data into form without data loss
  const handleEditInvoice = (inv: any) => {
    console.log("[Billing] handleEditInvoice called for invoice:", inv);
    const fullInv =
      invoiceList.find(
        (i) =>
          (i._id && inv._id && i._id === inv._id) ||
          (i.no && inv.no && i.no === inv.no) ||
          (i.billNo && inv.billNo && i.billNo === inv.billNo) ||
          (i.no && inv.billNo && i.no === inv.billNo) ||
          (i.billNo && inv.no && i.billNo === inv.no)
      ) || inv;

    const targetId = fullInv._id || fullInv.no || fullInv.billNo || inv._id || inv.no || inv.billNo;
    setEditingInvoiceId(targetId);

    const rawNo = String(fullInv.billNo || fullInv.no || inv.billNo || inv.no || "").replace(/^INV-|^BILL-/, "");
    setFormBillNo(rawNo);

    const partyName = fullInv.partyName || fullInv.party || inv.partyName || inv.party || "";
    setFormParty(partyName);
    setFormContactPerson(fullInv.contactPerson || fullInv.partyName || fullInv.party || inv.contactPerson || "");
    setFormPhone(fullInv.phone || inv.phone || "");
    setFormAddress(fullInv.address || inv.address || "");
    setFormDate(toIsoDate(fullInv.date || inv.date || ""));
    setFormSeries("ESTIMATE");

    const matched = customerList.find(
      (c) => c.name.toLowerCase().trim() === partyName.toLowerCase().trim()
    );
    if (matched) {
      const goldBal = matched.runningBalance?.goldFine ?? matched.goldBalance ?? matched.openingBalance?.goldFine ?? 0;
      const silverBal = matched.runningBalance?.silverFine ?? matched.openingBalance?.silverFine ?? 0;
      const cashBal = matched.runningBalance?.amount ?? matched.outstanding ?? matched.openingBalance?.amount ?? 0;
      setSelectedCustomerKhata({
        goldFine: goldBal,
        silverFine: silverBal,
        cashAmount: cashBal,
        dueAmount: cashBal,
        group: matched.group || "CUSTOMER",
      });
    }

    const sourceItems = fullInv.items && fullInv.items.length > 0 ? fullInv.items : inv.items && inv.items.length > 0 ? inv.items : null;

    if (sourceItems && Array.isArray(sourceItems) && sourceItems.length > 0) {
      setLineItems(
        sourceItems.map((item: any, idx: number) => {
          const itemNet = Number(item.netWt || item.netWeight || 0);
          const itemTouch = Number(item.touch ?? item.tunch ?? 91.6);
          const itemWstg = Number(item.wstg ?? item.wastage ?? 0);
          const effectiveTouch = itemTouch + itemWstg;
          const itemFine = Number(item.fineGold ?? Number(((itemNet * effectiveTouch) / 100).toFixed(3)));
          return {
            id: item.id || String(idx + 1),
            type: item.type || "S",
            itemName: item.itemName || item.description || "GOLD JEWELLERY",
            description: item.description || item.itemName || "GOLD JEWELLERY",
            stamp: item.stamp || "22K",
            pieces: Number(item.pieces ?? 1),
            grossWeight: Number(item.grossWeight ?? itemNet),
            lessWeight: Number(item.lessWeight ?? 0),
            netWt: itemNet,
            touch: itemTouch,
            wstg: itemWstg,
            labour: Number(item.labour ?? 0),
            rate: Number(item.rate ?? (item.amount && itemNet ? Math.round(item.amount / itemNet) : 0)),
            fineGold: itemFine,
            amount: Number(item.amount ?? (item.rate ? Math.round(itemNet * item.rate) : 0)),
            remark: item.remark || item.remarks || "",
            lotId: item.lotId,
          };
        })
      );
    } else {
      const fallbackNet = Number(fullInv.netWt || fullInv.taxable || fullInv.total || inv.total || 0);
      const fallbackAmount = Number(fullInv.total || fullInv.taxable || inv.total || 0);
      const fallbackRate = fallbackNet > 0 && fallbackAmount > 0 ? Math.round(fallbackAmount / fallbackNet) : 0;

      setLineItems([
        {
          id: "1",
          type: "S",
          itemName: "GOLD JEWELLERY",
          description: "GOLD JEWELLERY",
          pieces: 1,
          grossWeight: fallbackNet,
          lessWeight: 0,
          netWt: fallbackNet,
          touch: 91.6,
          wstg: 0,
          labour: 0,
          rate: fallbackRate,
          fineGold: Number((fallbackNet * 0.916).toFixed(3)),
          amount: fallbackAmount,
          remark: "",
        },
      ]);
    }

    setDiscountInput(String(fullInv.discount ?? inv.discount ?? 0));
    setOldGoldInput(String(fullInv.oldGold ?? inv.oldGold ?? 0));

    // Restore all recorded metal receipts into metalRcptList
    const existingMetalReceipts = fullInv.metalReceipts && Array.isArray(fullInv.metalReceipts)
      ? fullInv.metalReceipts
      : inv.metalReceipts && Array.isArray(inv.metalReceipts)
      ? inv.metalReceipts
      : [];
    setMetalRcptList(existingMetalReceipts);

    // Keep Amount and Metal input fields clean and ready for new manual entry by user
    setCashAmountInput("0");
    setOnlineType(fullInv.onlineType || inv.onlineType || "UPI");
    setOnlineAmountInput("0");
    setTodayMetalRate("");
    setTodayMetalType(fullInv.todayMetalType || "Gold");

    // Restore settlements & sundry inputs from saved invoice data
    setReceiptList(fullInv.receipts || inv.receipts || []);
    setPaymentList(fullInv.payments || inv.payments || []);
    setMetalPaidList(fullInv.metalPaids || inv.metalPaids || []);
    setGoldBhavList(fullInv.goldBhavs || inv.goldBhavs || []);
    setSilvBhavList(fullInv.silvBhavs || inv.silvBhavs || []);
    setAdjustList(fullInv.adjustments || inv.adjustments || []);
    setBalAdjustList(fullInv.balAdjustments || inv.balAdjustments || []);
    setCommisionList(fullInv.commisions || inv.commisions || []);

    // Keep metal payment input fields clean and ready for new manual entry by the user
    setMetalPayType("Gold");
    setMetalPayGross("");
    setMetalPayTouch("100.00");
    setMetalPayWstg("0.00");
    setMetalPayRate("");
    setMetalPayRemarks("");
    if (existingMetalReceipts.length > 0) {
      setPaymentCollectionMode("METAL");
    } else {
      setPaymentCollectionMode("CASH_ONLINE");
    }

    // Store original net invoice impact previously in customer ledger
    const effectiveItems = (sourceItems && Array.isArray(sourceItems) && sourceItems.length > 0) ? sourceItems : fullInv.items || inv.items || [];
    const origGoldFine = (effectiveItems || []).reduce((sum: number, it: any) => {
      const net = Number(it.netWt || 0);
      const tch = Number(it.touch || 91.6);
      const wst = Number(it.wstg || 0);
      return sum + (Number(it.fineGold) || Number(((net * (tch + wst)) / 100).toFixed(3)));
    }, 0);
    const origMetalPaidFine = (fullInv.metalReceipts || inv.metalReceipts || []).reduce((sum: number, mr: any) => sum + Number(mr.fineWeight || mr.fineGold || mr.fine || 0), 0);
    setEditingInvoiceOriginalNetFine(origGoldFine - origMetalPaidFine);

    const origCashPaid = Number(fullInv.cashAmount ?? inv.cashAmount ?? 0);
    const origOnlinePaid = Number(fullInv.onlineAmount ?? inv.onlineAmount ?? 0);
    const origTotalAmt = Number(fullInv.total ?? inv.total ?? 0);
    const isOrigConverted = Number(fullInv.todayMetalRate || inv.todayMetalRate || 0) > 0 && origTotalAmt === 0;
    const origEffectiveNetCash = isOrigConverted ? 0 : Math.max(0, origTotalAmt - origCashPaid - origOnlinePaid);
    setEditingInvoiceOriginalNetCash(origEffectiveNetCash);

    setAddSundryAmount(Number(fullInv.addSundryAmount ?? inv.addSundryAmount ?? 0));
    setLessSundryAmount(Number(fullInv.lessSundryAmount ?? inv.lessSundryAmount ?? 0));
    setRateDiffSundryAmount(Number(fullInv.rateDiffSundryAmount ?? inv.rateDiffSundryAmount ?? 0));
    setRoundOffSundryAmount(Number(fullInv.roundOffSundryAmount ?? inv.roundOffSundryAmount ?? 0));

    if (isViewModalOpen) setIsViewModalOpen(false);
    setIsFormOpen(true);
    toast.info(`Editing Wholesale Bill #${rawNo}`);
  };

  // Reset all invoice form fields cleanly
  const resetFormFields = (customNextBillNo?: string) => {
    setEditingInvoiceId(null);
    const nextBillNo = customNextBillNo || getNextBillNo(invoiceList);
    setFormBillNo(nextBillNo);
    setFormDate(new Date().toISOString().split("T")[0]);
    setFormSeries("ESTIMATE");

    setFormParty("");
    setFormContactPerson("");
    setFormPhone("");
    setFormAddress("");
    setCustomerSearchTerm("");
    setIsSearchOpen(false);

    setDiscountInput("0");
    setOldGoldInput("0");
    setCashAmountInput("0");
    setOnlineType("UPI");
    setOnlineAmountInput("0");
    setTodayMetalRate("");
    setTodayMetalType("Gold");

    setMetalPayType("Gold");
    setMetalPayGross("");
    setMetalPayTouch("100.00");
    setMetalPayWstg("0.00");
    setMetalPayRate("");
    setMetalPayRemarks("");
    setPaymentCollectionMode("CASH_ONLINE");

    setReceiptList([]);
    setPaymentList([]);
    setMetalRcptList([]);
    setMetalPaidList([]);
    setGoldBhavList([]);
    setSilvBhavList([]);
    setAdjustList([]);
    setBalAdjustList([]);
    setCommisionList([]);
    setTransferList([]);
    setActiveDockAction(null);

    setAddSundryAmount(0);
    setLessSundryAmount(0);
    setRateDiffSundryAmount(0);
    setRoundOffSundryAmount(0);

    setFormDiaVal("0");
    setFormStnVal("0");
    setFormRateDiff("0");
    setFormNarration("");
    setPreviousBalInput("0");

    setLineItems([
      { id: "1", type: "S", description: "", stamp: "22K", netWt: 0, touch: 91.6, labour: 0, rate: 0, fineGold: 0, amount: 0 },
    ]);
    setSelectedCustomerKhata({ goldFine: 0, silverFine: 0, cashAmount: 0, dueAmount: 0, group: "CUSTOMER" });
    setEditingInvoiceOriginalNetFine(0);
    setEditingInvoiceOriginalNetCash(0);
  };

  // When opening form for a new bill, reset form completely
  const handleOpenForm = async () => {
    console.log("[Billing] handleOpenForm called - creating new bill...");
    resetFormFields();

    const lots = await getLotsApi();
    if (lots) setAvailableLots(lots);
    const custs = await getCustomersApi();
    if (custs) {
      setCustomerList(custs);
    }
    setIsFormOpen(true);
  };

  // Handle Customer Selection
  const handleSelectCustomer = (partyName: string) => {
    console.log("[Billing] handleSelectCustomer selected party:", partyName);
    setFormParty(partyName);
    const matched = customerList.find(
      (c) => c.name.toLowerCase().trim() === partyName.toLowerCase().trim()
    );
    if (matched) {
      setFormContactPerson(matched.contactPerson || matched.name || "");
      setFormPhone(matched.phone || "");
      setFormAddress(matched.address || matched.city || "");
      const goldBal = matched.runningBalance?.goldFine ?? matched.goldBalance ?? matched.openingBalance?.goldFine ?? 0;
      const silverBal = matched.runningBalance?.silverFine ?? matched.openingBalance?.silverFine ?? 0;
      const cashBal = matched.runningBalance?.amount ?? matched.outstanding ?? matched.openingBalance?.amount ?? 0;
      setSelectedCustomerKhata({
        goldFine: goldBal,
        silverFine: silverBal,
        cashAmount: cashBal,
        dueAmount: cashBal,
        group: matched.group || "CUSTOMER",
      });
      setPreviousBalInput(String(goldBal));
    }
  };

  // Quick Create Customer Handler
  const handleSaveQuickCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    console.log("[Billing] handleSaveQuickCustomer creating customer:", newCustName);
    const cleanName = newCustName.trim().toLowerCase();
    const cleanPhoneDigits = newCustPhone.replace(/\D/g, "");

    const existing = customerList.find(
      (c) =>
        c.name.toLowerCase().trim() === cleanName ||
        (cleanPhoneDigits && cleanPhoneDigits.length >= 10 && c.phone && c.phone.replace(/\D/g, "").slice(-10) === cleanPhoneDigits.slice(-10))
    );

    if (existing) {
      toast.info(`Customer "${existing.name}" already exists! Auto-selecting profile.`);
      setFormParty(existing.name);
      setFormContactPerson(existing.contactPerson || existing.name);
      setFormPhone(existing.phone || "");
      setFormAddress(existing.address || existing.city || "");
      setIsQuickCustomerOpen(false);
      return;
    }

    const newCustObj = {
      code: getNextCustomerCode(customerList),
      name: newCustName.trim(),
      type: "Wholesaler",
      city: newCustCity.trim(),
      group: "Gold A",
      credit: 5000000,
      outstanding: 0,
      contactPerson: newCustContactPerson.trim() || newCustName.trim(),
      phone: newCustPhone.trim() || "—",
      address: newCustAddress.trim() || `${newCustCity.trim()}, Gujarat`,
    };

    const saved = await createCustomerApi(newCustObj);
    const addedCustomer = saved && saved._id ? saved : newCustObj;

    const updatedList = [addedCustomer, ...customerList];
    setCustomerList(updatedList);

    // Auto-select newly created customer into the bill form!
    setFormParty(addedCustomer.name);
    setFormContactPerson(addedCustomer.contactPerson);
    setFormPhone(addedCustomer.phone);
    setFormAddress(addedCustomer.address);

    setIsQuickCustomerOpen(false);
    // Reset Quick Form
    setNewCustName("");
    setNewCustCity("");
    setNewCustContactPerson("");
    setNewCustPhone("");
    setNewCustAddress("");

    toast.success(`Customer "${addedCustomer.name}" created & selected for billing!`);
  };

  // Handle WhatsApp Share
  const handleWhatsAppShare = (bill: any) => {
    console.log("[Billing] handleWhatsAppShare sharing invoice:", bill);
    const phone = (bill.phone || "").replace(/[^0-9]/g, "");
    const billNo = bill.billNo || bill.no || "INV";
    const party = bill.partyName || bill.party || "Valued Customer";
    const date = bill.date || new Date().toLocaleDateString("en-IN");
    const closingGold = (bill.closingBalGold || bill.closingBal || 0).toFixed(3);
    const grandTotal = Number(bill.total || bill.grandTotal || 0);
    const paid = Number(bill.cashAmount || 0) + Number(bill.onlineAmount || 0);
    const due = bill.balanceDue !== undefined && bill.balanceDue !== null ? Number(bill.balanceDue) : Math.max(0, grandTotal - paid);

    const text = `*ANKIT JEWELLERS*
Govt. Approved BIS Hallmarked Jewellery Wholesaler
---------------------------------------
📜 *Bill No:* ${billNo}
📅 *Date:* ${date}
👤 *Party:* ${party}
✨ *Fine Gold:* ${closingGold} g
💰 *Total Amount:* ${inr(grandTotal)}
💵 *Paid Amount:* ${inr(paid)}
⚠️ *Balance Due:* ${inr(due)} (${due <= 0 ? "PAID IN FULL" : "DUE"})
---------------------------------------
Thank you for your business!`;

    const cleanPhone = phone ? phone.replace(/\D/g, "").slice(-10) : "";
    const targetUrl = cleanPhone
      ? `https://web.whatsapp.com/send?phone=91${cleanPhone}&text=${encodeURIComponent(text)}`
      : `https://web.whatsapp.com/send?text=${encodeURIComponent(text)}`;
    window.open(targetUrl, "_blank");
    toast.success("Opening WhatsApp Web to share invoice details...");
  };

  // Handle Invoice Printing & PDF Download (Modern 11-Column Wholesale Invoice)
  const handlePrintInvoice = (bill: any) => {
    console.log("[Billing] handlePrintInvoice printing invoice:", bill);

    // 1. Line items HTML
    let totalPcs = 0;
    let totalGrossWt = 0;
    let totalLessWt = 0;
    let totalNetWt = 0;
    let totalFineGold = 0;
    let totalAmount = 0;
    let totalLabour = 0;

    const itemsHtml = (bill.items || [])
      .map((item: any) => {
        const typePrefix = item.type || "S";
        const desc = item.description || item.itemName || "Jewellery Item";
        const stamp = item.stamp || "22K";
        const pcs = Number(item.pieces ?? 1);
        const gross = Number(item.grossWeight || item.netWt || 0);
        const less = Number(item.lessWeight || 0);
        const net = Number(item.netWt ?? 0);
        const touch = Number(item.touch || 92.0);
        const wastage = Number(item.wstg || item.wastage || 0);
        const labour = Number(item.labour || 0);
        const effectiveTouch = touch + wastage;
        const fineGold = Number(item.fineGold) || Number((net * (effectiveTouch / 100)).toFixed(3));
        let amt = Number(item.amount || item.total || 0);
        if (amt === 0 && Number(item.rate || 0) > 0) {
          amt = Math.round((fineGold || net) * Number(item.rate) + labour);
        }
        if (amt === 0 && Number(bill.total || 0) > 0 && (bill.items || []).length === 1) {
          amt = Number(bill.total);
        }

        totalPcs += pcs;
        totalGrossWt += gross;
        totalLessWt += less;
        totalNetWt += net;
        totalFineGold += fineGold;
        totalAmount += amt;
        totalLabour += labour;

        return `
        <tr style="font-family: Arial, sans-serif; font-size: 12px; color: #000000;">
          <td style="padding: 6px 7px; border: 1.5px solid #000000; text-align: left; font-weight: 700; color: #000000;">
            <span style="font-weight: 900; margin-right: 5px; color: #000000;">${typePrefix}</span> ${desc}
          </td>
          <td style="padding: 6px 7px; border: 1.5px solid #000000; text-align: center; font-weight: 800; color: #000000;">${stamp}</td>
          <td style="padding: 6px 7px; border: 1.5px solid #000000; text-align: right; font-weight: 800; font-family: monospace; font-size: 12.5px; color: #000000;">${gross > 0 ? gross.toFixed(3) : '—'}</td>
          <td style="padding: 6px 7px; border: 1.5px solid #000000; text-align: right; font-weight: 800; font-family: monospace; font-size: 12.5px; color: #000000;">${less > 0 ? less.toFixed(3) : '—'}</td>
          <td style="padding: 6px 7px; border: 1.5px solid #000000; text-align: right; font-weight: 900; font-family: monospace; font-size: 12.5px; color: #000000;">${net > 0 ? net.toFixed(3) : '—'}</td>
          <td style="padding: 6px 7px; border: 1.5px solid #000000; text-align: right; font-weight: 800; font-family: monospace; font-size: 12px; color: #000000;">${touch > 0 ? touch.toFixed(2) : '—'}</td>
          <td style="padding: 6px 7px; border: 1.5px solid #000000; text-align: right; font-weight: 800; font-family: monospace; font-size: 12px; color: #000000;">${wastage > 0 ? wastage.toFixed(2) : '—'}</td>
          <td style="padding: 6px 7px; border: 1.5px solid #000000; text-align: center; font-weight: 800; font-family: monospace; font-size: 12px; color: #000000;">${pcs > 0 ? pcs : '1'}</td>
          <td style="padding: 6px 7px; border: 1.5px solid #000000; text-align: right; font-weight: 800; font-family: monospace; font-size: 12px; color: #000000;">${labour > 0 ? labour.toFixed(2) : '—'}</td>
          <td style="padding: 6px 7px; border: 1.5px solid #000000; text-align: right; font-weight: 900; color: #000000; font-family: monospace; font-size: 12.5px;">${fineGold > 0 ? fineGold.toFixed(3) : '—'}</td>
          <td style="padding: 6px 7px; border: 1.5px solid #000000; text-align: right; font-weight: 900; font-family: monospace; font-size: 12.5px; color: #000000;">${amt > 0 ? amt.toFixed(2) : '0.00'}</td>
        </tr>
      `;
      })
      .join("");

    const discountAmt = Number(bill.discount || 0);
    const oldGoldAmt = Number(bill.oldGold || 0);
    const roundOffAmt = Number(bill.roundOff || 0);
    const subtotalAmt = Number(bill.subtotal ?? bill.taxable ?? (totalAmount > 0 ? totalAmount : bill.total ?? 0));
    const grandTotalAmt = Number(bill.total !== undefined && bill.total !== null ? bill.total : Math.max(0, subtotalAmt - discountAmt - oldGoldAmt + roundOffAmt));
    const cashAmt = Number(bill.cashAmount || 0);
    const onlineAmt = Number(bill.onlineAmount || 0);
    const onlineType = bill.onlineType || "UPI";
    const totalPaidAmt = cashAmt + onlineAmt;

    // Real settlements and metal receipts
    const metalReceipts = bill.metalReceipts && Array.isArray(bill.metalReceipts) ? bill.metalReceipts : [];
    const goldBhavs = bill.goldBhavs && Array.isArray(bill.goldBhavs) ? bill.goldBhavs : [];
    const settlements = bill.settlements && Array.isArray(bill.settlements) ? bill.settlements : [];

    const totalMetalPaidFine = metalReceipts.reduce((sum: number, mr: any) => {
      return sum + (Number(mr.fineGold || mr.fineWeight || mr.fine || 0) || (Number(mr.grossWeight || mr.grossWt || mr.netWeight || mr.netWt || 0) * (Number(mr.touch || mr.tunch || 100) / 100)));
    }, 0);
    const balanceDueAmt = bill.balanceDue !== undefined && bill.balanceDue !== null ? Number(bill.balanceDue) : Math.max(0, grandTotalAmt - totalPaidAmt);
    const metalFineDue = Math.max(0, totalFineGold - totalMetalPaidFine);

    // Customer running ledger snapshot
    const bSnap = bill.customerBalanceSnapshot || {};
    const prevG = Number(bSnap.previousGold !== undefined ? bSnap.previousGold : (bill.previousBalGold || 0));
    const prevC = Number(bSnap.previousCash !== undefined ? bSnap.previousCash : 0);
    const totalBhavGoldFine = goldBhavs.reduce((s: number, gb: any) => s + Number(gb.fineGold || 0), 0);
    const totalBhavCashAmt = goldBhavs.reduce((s: number, gb: any) => s + Number(gb.amount || 0), 0);
    const closeG = Number(bSnap.closingGold !== undefined ? bSnap.closingGold : (prevG + totalFineGold - totalMetalPaidFine - totalBhavGoldFine));
    const closeC = Number(bSnap.closingCash !== undefined ? bSnap.closingCash : (prevC + (grandTotalAmt - totalPaidAmt) + totalBhavCashAmt));

    const runningKhataRowsHtml = [
      // 1. Metal Receipts (MR rows)
      ...metalReceipts.map((mr: any) => {
        const netW = Number(mr.netWeight || mr.netWt || mr.grossWeight || mr.grossWt || 0);
        const tch = Number(mr.touch || mr.tunch || 100);
        const fine = Number(mr.fineGold || mr.fineWeight || mr.fine || 0) || Number((netW * (tch / 100)).toFixed(3));
        const mrAmt = Number(mr.amount || 0);
        const mrDesc = getMetalReceiptDescription(mr);
        return `
        <tr style="font-family: Arial, sans-serif; background: #fffdf5; font-size: 12px; color: #000000;">
          <td colspan="2" style="padding: 6px 7px; border: 1.5px solid #000000; font-weight: bold; color: #000000;">
            <span style="font-weight: 900; color: #b45309; margin-right: 5px;">MR</span> ${mrDesc}
          </td>
          <td style="padding: 6px 7px; border: 1.5px solid #000000; text-align: right; color: #000000; font-family: monospace; font-size: 12.5px; font-weight: bold;">${Number(mr.grossWeight || mr.grossWt || 0) > 0 ? Number(mr.grossWeight || mr.grossWt).toFixed(3) : '—'}</td>
          <td style="padding: 6px 7px; border: 1.5px solid #000000;"></td>
          <td style="padding: 6px 7px; border: 1.5px solid #000000; text-align: right; font-weight: 900; color: #000000; font-family: monospace; font-size: 12.5px;">-${netW.toFixed(3)}</td>
          <td style="padding: 6px 7px; border: 1.5px solid #000000; text-align: right; font-weight: 800; font-family: monospace; font-size: 12px; color: #000000;">${tch.toFixed(2)}</td>
          <td style="padding: 6px 7px; border: 1.5px solid #000000;"></td>
          <td style="padding: 6px 7px; border: 1.5px solid #000000;"></td>
          <td style="padding: 6px 7px; border: 1.5px solid #000000;"></td>
          <td style="padding: 6px 7px; border: 1.5px solid #000000; text-align: right; font-weight: 900; color: #000000; font-family: monospace; font-size: 12.5px;">-${fine.toFixed(3)}</td>
          <td style="padding: 6px 7px; border: 1.5px solid #000000; text-align: right; font-weight: 900; color: #000000; font-family: monospace; font-size: 12.5px;">${mrAmt > 0 ? `-${mrAmt.toFixed(2)}` : '—'}</td>
        </tr>`;
      }),

      // 2. Cash / Online Receipts (RECEIPT row)
      ...(totalPaidAmt > 0 ? [`
        <tr style="font-family: Arial, sans-serif; background: #f0fdf4; font-size: 12px; color: #000000;">
          <td colspan="9" style="padding: 6px 7px; border: 1.5px solid #000000; font-weight: bold; color: #000000;">
            <span style="font-weight: 900; color: #047857; margin-right: 5px;">RECEIPT</span> ${cashAmt > 0 ? `Cash (${bill.partyName || "Party"})` : ''}${onlineAmt > 0 ? ` ${onlineType} (${bill.partyName || "Party"})` : ''}
          </td>
          <td style="padding: 6px 7px; border: 1.5px solid #000000; text-align: right; color: #000000; font-family: monospace; font-size: 12px;">—</td>
          <td style="padding: 6px 7px; border: 1.5px solid #000000; text-align: right; font-weight: 900; color: #047857; font-family: monospace; font-size: 12.5px;">-${totalPaidAmt.toFixed(2)}</td>
        </tr>`] : []),

      // 3. Bhav Kaat / Rate Cut (S.GOLD BHAV rows)
      ...goldBhavs.map((gb: any) => {
        const gbRate = Number(gb.rate || 0);
        const gbAmt = Number(gb.amount || gb.value || 0);
        const rateText = (gbAmt > 0 && gbRate > 0)
          ? `(₹${gbAmt.toLocaleString("en-IN")} @ ₹${gbRate.toLocaleString("en-IN")}/g)`
          : gbRate > 0
          ? `@ ₹${gbRate.toLocaleString("en-IN")}/g`
          : (gb.rate ? `@ ${gb.rate}` : "");
        return `
        <tr style="font-family: Arial, sans-serif; background: #eff6ff; font-size: 12px; color: #000000;">
          <td colspan="9" style="padding: 6px 7px; border: 1.5px solid #000000; font-weight: bold; color: #000000;">
            <span style="font-weight: 900; color: #1d4ed8; margin-right: 5px;">S.GOLD BHAV</span> ${rateText} ${gb.party || bill.partyName || ""}
          </td>
          <td style="padding: 6px 7px; border: 1.5px solid #000000; text-align: right; font-weight: 900; color: #000000; font-family: monospace; font-size: 12.5px;">-${Number(gb.fineGold || gb.fine || 0).toFixed(3)}</td>
          <td style="padding: 6px 7px; border: 1.5px solid #000000; text-align: right; font-weight: 900; color: #1d4ed8; font-family: monospace; font-size: 12.5px;">+${Number(gb.amount || gb.value || 0).toFixed(2)}</td>
        </tr>
      `;}),

      // 4. Other settlements (if any)
      ...settlements.map((s: any) => `
        <tr style="font-family: Arial, sans-serif; font-size: 12px; color: #000000;">
          <td colspan="2" style="padding: 6px 7px; border: 1.5px solid #000000; font-weight: bold; color: #000000;">${s.description || s.name || 'Settlement'}</td>
          <td style="padding: 6px 7px; border: 1.5px solid #000000; text-align: right; font-family: monospace; font-size: 12px; font-weight: bold; color: #000000;">${s.grossWt ? Number(s.grossWt).toFixed(3) : '—'}</td>
          <td style="padding: 6px 7px; border: 1.5px solid #000000;"></td>
          <td style="padding: 6px 7px; border: 1.5px solid #000000; text-align: right; font-family: monospace; font-weight: 900; font-size: 12.5px; color: #000000;">${s.netWt ? Number(s.netWt).toFixed(3) : '—'}</td>
          <td style="padding: 6px 7px; border: 1.5px solid #000000; text-align: right; font-family: monospace; font-weight: bold; font-size: 12px; color: #000000;">${s.tunch ? Number(s.tunch).toFixed(2) : '—'}</td>
          <td style="padding: 6px 7px; border: 1.5px solid #000000;"></td>
          <td style="padding: 6px 7px; border: 1.5px solid #000000;"></td>
          <td style="padding: 6px 7px; border: 1.5px solid #000000;"></td>
          <td style="padding: 6px 7px; border: 1.5px solid #000000; text-align: right; font-family: monospace; font-weight: 900; font-size: 12.5px; color: #000000;">${s.goldFine ? Number(s.goldFine).toFixed(3) : '—'}</td>
          <td style="padding: 6px 7px; border: 1.5px solid #000000; text-align: right; font-family: monospace; font-weight: 900; font-size: 12.5px; color: #000000;">${s.amount ? Number(s.amount).toFixed(2) : '—'}</td>
        </tr>
      `),

      // 5. Previous Ledger Balance (LB Bal. row)
      `<tr style="font-family: Arial, sans-serif; background: #f8fafc; font-size: 12px; color: #000000;">
        <td colspan="9" style="padding: 6px 7px; border: 1.5px solid #000000; font-weight: bold; color: #000000;">
          <span style="font-weight: 900; color: #000000; margin-right: 5px;">LB</span> Bal. [Previous Ledger Balance]
        </td>
        <td style="padding: 6px 7px; border: 1.5px solid #000000; text-align: right; font-weight: 900; color: #000000; font-family: monospace; font-size: 12.5px;">${prevG.toFixed(3)}</td>
        <td style="padding: 6px 7px; border: 1.5px solid #000000; text-align: right; font-weight: 900; color: #000000; font-family: monospace; font-size: 12.5px;">${prevC !== 0 ? (prevC > 0 ? `+${prevC.toFixed(2)}` : `-${Math.abs(prevC).toFixed(2)}`) : '—'}</td>
      </tr>`,

      // 6. Closing Balance (Cl. Balance row)
      `<tr class="closing-row font-bold" style="background: #000000 !important; color: #ffffff !important; font-size: 12.5px;">
        <td colspan="9" style="padding: 7px 8px; border: 1.5px solid #000000; font-weight: 900; text-transform: uppercase; letter-spacing: 0.5px; color: #ffffff;">
          CL. BALANCE
        </td>
        <td style="padding: 7px 8px; border: 1.5px solid #000000; text-align: right; font-weight: 900; color: #fef08a; font-size: 13px; font-family: monospace;">
          ${closeG.toFixed(3)} ${closeG > 0 ? 'Dr.' : closeG < 0 ? 'Cr.' : ''}
        </td>
        <td style="padding: 7px 8px; border: 1.5px solid #000000; text-align: right; font-weight: 900; color: #fef08a; font-size: 13px; font-family: monospace;">
          ${closeC !== 0 ? `₹${Math.abs(closeC).toFixed(2)} ${closeC > 0 ? 'Dr.' : 'Cr.'}` : 'Nil'}
        </td>
      </tr>`
    ].join("");

    const deductionsHtml = `
      ${discountAmt > 0 ? `
        <tr style="font-weight: bold; background: #fff1f2; font-size: 12px; color: #000000;">
          <td colspan="10" style="padding: 6px 7px; border: 1.5px solid #000000; text-align: right; font-weight: bold; color: #000000;">Less Discount (-)</td>
          <td style="padding: 6px 7px; border: 1.5px solid #000000; text-align: right; color: #b91c1c; font-family: monospace; font-size: 12.5px; font-weight: 900;">-${discountAmt.toFixed(2)}</td>
        </tr>
      ` : ''}
      ${oldGoldAmt > 0 ? `
        <tr style="font-weight: bold; background: #fff1f2; font-size: 12px; color: #000000;">
          <td colspan="10" style="padding: 6px 7px; border: 1.5px solid #000000; text-align: right; font-weight: bold; color: #000000;">Less Old Gold Return (-)</td>
          <td style="padding: 6px 7px; border: 1.5px solid #000000; text-align: right; color: #b91c1c; font-family: monospace; font-size: 12.5px; font-weight: 900;">-${oldGoldAmt.toFixed(2)}</td>
        </tr>
      ` : ''}
      ${roundOffAmt !== 0 ? `
        <tr style="font-weight: bold; font-size: 12px; color: #000000;">
          <td colspan="10" style="padding: 6px 7px; border: 1.5px solid #000000; text-align: right; font-weight: bold; color: #000000;">Round Off (±)</td>
          <td style="padding: 6px 7px; border: 1.5px solid #000000; text-align: right; font-family: monospace; font-size: 12.5px; font-weight: 900; color: #000000;">${roundOffAmt > 0 ? `+${roundOffAmt.toFixed(2)}` : roundOffAmt.toFixed(2)}</td>
        </tr>
      ` : ''}
    `;

    const content = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>Wholesale Invoice #${bill.billNo || bill.no || "0001"} - ${bill.partyName || bill.party || "Customer"}</title>
          <style>
            @page { size: A4 portrait; margin: 8mm 8mm 8mm 8mm; }
            * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; color-adjust: exact !important; box-sizing: border-box; }
            body { font-family: 'Segoe UI', Arial, sans-serif; font-size: 12px; color: #000000; margin: 0; padding: 4px; background: #ffffff; -webkit-font-smoothing: antialiased; }
            .bill-container { border: 2.5px solid #000000; border-radius: 4px; width: 100%; padding: 10px 12px; background: #ffffff; }
            
            .header-table { width: 100%; border-collapse: collapse; border-bottom: 2px solid #000000; margin-bottom: 8px; padding-bottom: 6px; }
            .header-table td { vertical-align: middle; }
            .brand-name { font-size: 18px; font-weight: 900; text-transform: uppercase; letter-spacing: 0.5px; color: #000000; line-height: 1.1; }
            .brand-sub { font-size: 10.5px; font-weight: 800; color: #000000; text-transform: uppercase; margin-top: 2px; line-height: 1.2; }
            .brand-address { font-size: 10.5px; color: #000000; margin-top: 2px; font-weight: 700; line-height: 1.2; }
            .brand-contact { font-size: 10.5px; font-weight: 800; color: #000000; margin-top: 2px; line-height: 1.2; }
            .bill-meta-box { border: 2px solid #000000; border-radius: 4px; overflow: hidden; text-align: right; min-width: 185px; background: #ffffff; }
            .meta-title { font-size: 11px; font-weight: 900; background: #000000 !important; color: #ffffff !important; padding: 4px 8px; text-align: center; text-transform: uppercase; letter-spacing: 0.5px; }
            .meta-content { padding: 5px 8px; }
            .meta-row { display: flex; justify-content: space-between; font-size: 11.5px; font-weight: 800; margin-top: 3px; color: #000000; }
            
            .party-banner { border: 2px solid #000000; border-radius: 4px; padding: 6px 10px; margin-bottom: 8px; font-weight: bold; background: #f8fafc; font-size: 12px; display: flex; flex-direction: column; justify-content: center; color: #000000; }
            
            .invoice-table { width: 100%; border-collapse: collapse; text-align: left; font-size: 12px; margin-bottom: 8px; border: 2px solid #000000; }
            .invoice-table th { border: 1.5px solid #000000; padding: 6px 5px; font-weight: 900; text-align: center; background: #e2e8f0 !important; color: #000000 !important; text-transform: uppercase; font-size: 11px; letter-spacing: 0.3px; }
            .invoice-table td { border: 1.5px solid #000000; padding: 6px 7px; color: #000000; font-size: 12px; }
            .text-center { text-align: center; }
            .text-right { text-align: right; }
            .font-bold { font-weight: bold; }
            .font-mono { font-family: monospace; }
            
            .total-row td { font-weight: 900; border-top: 2px solid #000000; border-bottom: 2px solid #000000; background: #f1f5f9 !important; color: #000000 !important; font-size: 12px; }
            .grand-row td { font-weight: 900; border-top: 2px solid #000000; border-bottom: 2px solid #000000; background: #f8fafc !important; color: #000000 !important; font-size: 12px; }
            .paid-row td { font-weight: bold; border-bottom: 1.5px solid #000000; background: #ecfdf5 !important; color: #000000 !important; }
            .due-row td { font-weight: 900; border-bottom: 2px solid #000000; }
            .closing-row td { font-weight: 900; border-top: 2px solid #000000; border-bottom: 2px solid #000000; background: #000000 !important; color: #ffffff !important; font-size: 12.5px; }
            
            .terms-box { border-top: 2px solid #000000; padding-top: 6px; margin-top: 6px; display: flex; justify-content: space-between; align-items: flex-end; }
            .terms-list { font-size: 10px; color: #000000; max-width: 530px; line-height: 1.35; font-weight: 700; }
            .terms-title { font-weight: 900; font-size: 10.5px; color: #000000; margin-bottom: 3px; text-transform: uppercase; }
            .sign-box { text-align: center; min-width: 170px; }
            .sign-title { font-weight: 900; font-size: 10.5px; margin-bottom: 24px; text-transform: uppercase; color: #000000; }
            .sign-line { border-top: 1.5px solid #000000; font-size: 10.5px; font-weight: 900; padding-top: 3px; color: #000000; }
            
            @media print { 
              body { padding: 0; margin: 0; }
            }
          </style>
        </head>
        <body>
          <div class="bill-container">
            <table class="header-table">
              <tr>
                <td>
                  <div style="display: flex; align-items: center; gap: 10px;">
                    <img src="${window.location.origin}/logo.png" alt="JEWELLARIEFY ERP Logo" style="height: 48px; width: 48px; object-fit: contain; background: #000000; border-radius: 6px; padding: 2px;" onerror="this.style.display='none'" />
                    <div>
                      <div class="brand-name">ANKIT JEWELLERS</div>
                      <div class="brand-sub">Govt. Approved BIS Hallmarked Jewellery Wholesaler</div>
                      <div class="brand-address">301-E Block A, Panchratna 30, Nagarchi Bakhal, Indore</div>
                      <div class="brand-contact">Prop: <b>Ankit & Co.</b> · Ph: <b>+91 95161 66101</b></div>
                    </div>
                  </div>
                </td>
                <td style="width: 200px;">
                  <div class="bill-meta-box">
                    <div class="meta-title">WHOLESALE INVOICE</div>
                    <div class="meta-content">
                      <div class="meta-row"><span>Bill No:</span> <span style="font-family: monospace; font-size: 13px; font-weight: 900;">${bill.billNo || bill.no || "0001"}</span></div>
                      <div class="meta-row"><span>Date:</span> <span style="font-family: monospace; font-size: 12px; font-weight: 900;">${bill.date || new Date().toLocaleDateString("en-CA")}</span></div>
                    </div>
                  </div>
                </td>
              </tr>
            </table>

            <div class="party-banner">
              <div style="display: flex; justify-content: space-between; align-items: center; width: 100%;">
                <span>Billed To: <b style="text-transform: uppercase; font-size: 13px; color: #000000;">${bill.partyName || bill.party || "Customer"}</b> ${bill.customerSnapshot?.code || (bill as any).customerCode ? `<span style="font-family: monospace; font-size: 11.5px; font-weight: 900; color: #000000;">[${bill.customerSnapshot?.code || (bill as any).customerCode}]</span>` : ''}</span>
                ${(bill.customerSnapshot?.mobile || bill.customerSnapshot?.phone || bill.phone) && (bill.customerSnapshot?.mobile || bill.customerSnapshot?.phone || bill.phone) !== "—" ? `<span>Mob: <b style="font-family: monospace; font-size: 12.5px; font-weight: 900; color: #000000;">${bill.customerSnapshot?.mobile || bill.customerSnapshot?.phone || bill.phone}</b></span>` : ''}
              </div>
              ${((bill.customerSnapshot?.address || bill.address) || bill.customerSnapshot?.gstin || bill.customerSnapshot?.pan) ? `
              <div style="display: flex; justify-content: space-between; align-items: center; width: 100%; font-size: 10.5px; color: #000000; margin-top: 3px; font-weight: 700;">
                <span>${bill.customerSnapshot?.address || bill.address ? `Add: ${[bill.customerSnapshot?.address || bill.address, bill.customerSnapshot?.city].filter(Boolean).join(', ')}` : ''}</span>
                <span>${[bill.customerSnapshot?.gstin ? `GST: ${bill.customerSnapshot?.gstin}` : '', bill.customerSnapshot?.pan ? `PAN: ${bill.customerSnapshot?.pan}` : ''].filter(Boolean).join(' | ')}</span>
              </div>` : ''}
            </div>

            <table class="invoice-table">
              <thead>
                <tr>
                  <th style="width: 25%;">Description</th>
                  <th style="width: 7%;">Stamp</th>
                  <th style="width: 8%;">G. Wt.</th>
                  <th style="width: 8%;">Less</th>
                  <th style="width: 8%;">Net Wt.</th>
                  <th style="width: 7%;">Tunch</th>
                  <th style="width: 6%;">Wstg</th>
                  <th style="width: 5%;">Pcs</th>
                  <th style="width: 7%;">Labour</th>
                  <th style="width: 10%;">Gold</th>
                  <th style="width: 9%;">Amount</th>
                </tr>
              </thead>
              <tbody>
                ${itemsHtml}
                
                <!-- 1. Total of Items -->
                <tr class="total-row font-bold">
                  <td colspan="2" style="font-weight: 900; color: #000000;">TOTAL</td>
                  <td class="text-right font-mono" style="font-size: 12.5px; font-weight: 900; color: #000000;">${totalGrossWt > 0 ? totalGrossWt.toFixed(3) : '—'}</td>
                  <td class="text-right font-mono" style="font-size: 12.5px; font-weight: 900; color: #000000;">${totalLessWt > 0 ? totalLessWt.toFixed(3) : '—'}</td>
                  <td class="text-right font-mono" style="font-size: 12.5px; font-weight: 900; color: #000000;">${totalNetWt > 0 ? totalNetWt.toFixed(3) : '—'}</td>
                  <td></td>
                  <td></td>
                  <td class="text-center font-mono" style="font-size: 12.5px; font-weight: 900; color: #000000;">${totalPcs > 0 ? totalPcs : '1'}</td>
                  <td class="text-right font-mono" style="font-size: 12.5px; font-weight: 900; color: #000000;">${totalLabour > 0 ? totalLabour.toFixed(2) : '—'}</td>
                  <td class="text-right font-mono" style="font-size: 12.5px; font-weight: 900; color: #000000;">G ${totalFineGold.toFixed(3)}</td>
                  <td class="text-right font-mono" style="font-size: 12.5px; font-weight: 900; color: #000000;">${totalAmount > 0 ? totalAmount.toFixed(2) : (grandTotalAmt > 0 ? grandTotalAmt.toFixed(2) : '0.00')}</td>
                </tr>

                <!-- 2. Running Customer Khata Entries -->
                ${runningKhataRowsHtml}

                <!-- 3. Deductions -->
                ${deductionsHtml}
              </tbody>
            </table>

            <!-- 1. Current Invoice KPI Summary Table -->
            <table class="invoice-table" style="margin-top: 6px; width: 100%; text-align: center;">
              <thead>
                <tr style="background: #e2e8f0;">
                  <th style="width: 33.33%; font-size: 10.5px; font-weight: 900; color: #000000; text-transform: uppercase;">${grandTotalAmt > 0 ? 'Invoice Total Amount' : 'Invoice Pure Fine'}</th>
                  <th style="width: 33.33%; font-size: 10.5px; font-weight: 900; color: #047857; text-transform: uppercase;">Amount / Metal Paid</th>
                  <th style="width: 33.34%; font-size: 10.5px; font-weight: 900; color: ${grandTotalAmt > 0 ? (balanceDueAmt > 0 ? '#b91c1c' : '#047857') : (metalFineDue > 0.0005 ? '#b45309' : '#047857')}; text-transform: uppercase;">${grandTotalAmt > 0 ? 'Invoice Balance Due' : (metalFineDue <= 0.0005 ? 'Invoice Settled' : 'Invoice Fine Due')}</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td style="padding: 7px 8px; border: 1.5px solid #000000; background: #ffffff;">
                    <div style="font-size: 14.5px; font-weight: 900; font-family: monospace; color: #000000;">${grandTotalAmt > 0 ? `₹${grandTotalAmt.toFixed(2)}` : `${totalFineGold.toFixed(3)}g`}</div>
                    <div style="font-size: 11px; font-weight: 900; color: #000000; font-family: monospace; margin-top: 2px;">Fine: ${totalFineGold.toFixed(3)}g</div>
                  </td>
                  <td style="padding: 7px 8px; border: 1.5px solid #000000; background: #f0fdf4;">
                    <div style="font-size: 14.5px; font-weight: 900; font-family: monospace; color: #047857;">
                      ${totalPaidAmt > 0 && totalMetalPaidFine > 0 ? `₹${totalPaidAmt.toFixed(2)} + ${totalMetalPaidFine.toFixed(3)}g` : totalPaidAmt > 0 ? `₹${totalPaidAmt.toFixed(2)}` : totalMetalPaidFine > 0 ? `${totalMetalPaidFine.toFixed(3)}g Fine` : `₹0.00`}
                    </div>
                    <div style="font-size: 11px; color: #047857; font-weight: 900; margin-top: 2px;">
                      ${cashAmt > 0 && onlineAmt > 0 ? `Cash: ₹${cashAmt} · ${onlineType}: ₹${onlineAmt}` : cashAmt > 0 ? `Cash Paid` : onlineAmt > 0 ? `${onlineType} Paid` : totalMetalPaidFine > 0 ? `Metal Paid (Jama)` : `₹0 Paid`}
                    </div>
                  </td>
                  <td style="padding: 7px 8px; border: 1.5px solid #000000; background: ${grandTotalAmt > 0 ? (balanceDueAmt > 0 ? '#fff1f2' : '#f0fdf4') : (metalFineDue > 0.0005 ? '#fffbeb' : '#f0fdf4')};">
                    <div style="font-size: 14.5px; font-weight: 900; font-family: monospace; color: ${grandTotalAmt > 0 ? (balanceDueAmt > 0 ? '#b91c1c' : '#047857') : (metalFineDue > 0.0005 ? '#b45309' : '#047857')};">${grandTotalAmt > 0 ? `₹${balanceDueAmt.toFixed(2)}` : (metalFineDue <= 0.0005 ? '0.000g' : `${metalFineDue.toFixed(3)}g Fine`)}</div>
                    <div style="font-size: 11px; font-weight: 900; color: ${grandTotalAmt > 0 ? (balanceDueAmt > 0 ? '#b91c1c' : '#047857') : (metalFineDue > 0.0005 ? '#b45309' : '#047857')}; text-transform: uppercase; margin-top: 2px;">
                      ${grandTotalAmt > 0 ? (balanceDueAmt > 0 ? '● Invoice Due' : '✓ Settled') : (metalFineDue <= 0.0005 ? '✓ Settled' : `● Due (${metalFineDue.toFixed(3)}g)`)}
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>

            <!-- 2. Customer Account Statement Running Balance Table -->
            <div style="margin-top: 6px; border: 2px solid #000000; border-radius: 4px; overflow: hidden; background: #ffffff;">
              <div style="background: #e2e8f0; border-bottom: 1.5px solid #000000; padding: 5px 8px; display: flex; justify-content: space-between; align-items: center;">
                <span style="font-weight: 900; font-size: 11px; text-transform: uppercase; color: #000000; letter-spacing: 0.3px;">
                  Customer Account Statement & Running Balance
                </span>
                <span style="font-size: 10px; font-weight: 900; background: #cbd5e1; color: #000000; padding: 2px 6px; border-radius: 3px; font-family: monospace;">
                  Ledger Position
                </span>
              </div>
              <table style="width: 100%; border-collapse: collapse; text-align: center; font-size: 12px;">
                <thead>
                  <tr style="background: #f1f5f9; border-bottom: 1.5px solid #000000; font-size: 10.5px; font-weight: 900;">
                    <th style="padding: 5px; border-right: 1.5px solid #000000; width: 25%; color: #000000;">1. PREVIOUS BALANCE</th>
                    <th style="padding: 5px; border-right: 1.5px solid #000000; width: 25%; color: #1e40af;">2. CURRENT INVOICE (+)</th>
                    <th style="padding: 5px; border-right: 1.5px solid #000000; width: 25%; color: #166534;">3. RECEIPTS / BHAV (-)</th>
                    <th style="padding: 5px; width: 25%; background: #000000; color: #fef08a; font-weight: 900;">4. CLOSING BALANCE (=)</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td style="padding: 6px 5px; border-right: 1.5px solid #000000; font-family: monospace;">
                      <div style="font-weight: 900; color: #000000; font-size: 12.5px;">${prevG.toFixed(3)}g Fine</div>
                      <div style="font-size: 11px; font-weight: 900; color: #000000; margin-top: 2px;">₹${prevC.toFixed(2)}</div>
                    </td>
                    <td style="padding: 6px 5px; border-right: 1.5px solid #000000; background: #eff6ff; font-family: monospace;">
                      <div style="font-weight: 900; color: #1d4ed8; font-size: 12.5px;">+${totalFineGold.toFixed(3)}g Fine</div>
                      <div style="font-size: 11px; font-weight: 900; color: #1d4ed8; margin-top: 2px;">+₹${grandTotalAmt.toFixed(2)}</div>
                    </td>
                    <td style="padding: 6px 5px; border-right: 1.5px solid #000000; background: #f0fdf4; font-family: monospace;">
                      <div style="font-weight: 900; color: #15803d; font-size: 12.5px;">-${totalMetalPaidFine.toFixed(3)}g Fine</div>
                      <div style="font-size: 11px; font-weight: 900; color: #15803d; margin-top: 2px;">-₹${totalPaidAmt.toFixed(2)}</div>
                    </td>
                    <td style="padding: 6px 5px; background: #000000; color: #ffffff; font-family: monospace;">
                      <div style="font-weight: 900; color: #fef08a; font-size: 13px;">${closeG.toFixed(3)}g Lena</div>
                      <div style="font-size: 11px; font-weight: 900; color: #ffffff; margin-top: 2px;">₹${closeC.toFixed(2)} Due</div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div class="terms-box">
              <div class="terms-list">
                <div class="terms-title">TERMS & CONDITIONS:</div>
                <div>1. Goods once sold will not be taken back without original invoice. 2. 100% BIS 916 Hallmarked Gold Guarantee. 3. Subject to Rajkot (Gujarat) jurisdiction only.</div>
              </div>
              <div class="sign-box">
                <div class="sign-title">For ANKIT JEWELLERS</div>
                <div class="sign-line">Authorized Signatory</div>
              </div>
            </div>
          </div>
        </body>
      </html>
    `;

    // Print invoice directly on the current page via invisible iframe without opening a new tab
    let iframe = document.getElementById("print-invoice-frame") as HTMLIFrameElement | null;
    if (!iframe) {
      iframe = document.createElement("iframe");
      iframe.id = "print-invoice-frame";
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
      doc.write(content);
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

  // Handle Instant Invoice PDF Generation & Download
  const handleDownloadPdf = async (bill: any) => {
    console.log("[Billing] handleDownloadPdf downloading invoice PDF:", bill);
    try {
      await downloadInvoicePdf(bill);
      toast.success(`Invoice #${bill.billNo || bill.no || "0001"} PDF downloaded successfully!`);
    } catch (err: any) {
      console.error("[Billing] PDF Download Error:", err);
      toast.error(err?.message || "Failed to generate invoice PDF");
    }
  };

  const getCurrentFormBill = () => {
    const cust = customerList.find((c) => c.name.toLowerCase() === (formParty || "").toLowerCase()) || {};
    const customerSnapshot = {
      name: formParty || (cust as any).name || "Retailer Customer",
      code: (cust as any).code || (cust as any).acNo || "",
      mobile: formPhone || (cust as any).mobile || (cust as any).phone || "",
      phone: formPhone || (cust as any).phone || "",
      address: formAddress || (cust as any).address || "",
      city: (cust as any).city || (formAddress ? formAddress.split(",")[0]?.trim() : ""),
      state: (cust as any).state || "Gujarat",
      gstin: (cust as any).gstin || "",
      pan: (cust as any).pan || "",
      email: (cust as any).email || "",
      group: (cust as any).group || "CUSTOMER",
      type: (cust as any).type || "Wholesaler",
      openingBalance: (cust as any).openingBalance,
    };
    return {
      _id: "CURRENT_FORM",
      billNo: formBillNo || "INV-0001",
      date: toIsoDate(formDate),
      partyName: formParty || "Retailer Customer",
      party: formParty || "Retailer Customer",
      phone: (cust as any).phone || formPhone || "—",
      address: (cust as any).address || formAddress || "Main Market, Rajkot",
      series: formSeries,
      narration: formNarration,
      customerSnapshot,
      items: lineItems.map((i: any) => {
        const itemNet = Number(i.netWeight || i.netWt || 0);
        const itemTouch = Number(i.tunch || i.touch || 91.6);
        const itemWstg = Number(i.wstg || 0);
        const itemFine = Number(i.fineGold || Number((itemNet * ((itemTouch + itemWstg) / 100)).toFixed(3)));
        const itemRate = Number(i.rate || 0);
        let itemAmt = Number(i.total || i.amount || 0);
        if (itemAmt === 0 && itemRate > 0) {
          itemAmt = Math.round((itemFine || itemNet) * itemRate + (Number(i.labour) || 0));
        }
        return {
          id: i.id,
          description: i.itemName || i.description || "Jewellery Item",
          itemName: i.itemName || i.description || "Jewellery Item",
          stamp: i.stamp || "22K",
          pieces: Number(i.pieces) || 1,
          grossWeight: Number(i.grossWeight) || 0,
          lessWeight: Number(i.lessWeight) || 0,
          netWt: itemNet,
          touch: itemTouch,
          wstg: itemWstg,
          labour: Number(i.labour) || 0,
          fineGold: itemFine,
          rate: itemRate,
          amount: itemAmt,
          remark: i.remarks || i.remark || "",
        };
      }),
      subtotal: subtotal,
      discount: discount,
      oldGold: oldGold,
      roundOff: roundOff,
      total: grandTotal,
      cashAmount: Number(cashAmountInput) || 0,
      onlineAmount: Number(onlineAmountInput) || 0,
      onlineType: onlineType || "UPI",
      todayMetalRate: Number(todayMetalRate) || 0,
      todayMetalType: todayMetalType || "Gold",
      balanceDue: balanceDue,
      status: balanceDue <= 0 ? "Paid" : (Number(cashAmountInput) + Number(onlineAmountInput)) > 0 ? "Partially Paid" : "Unpaid",
      settlements: [],
      metalReceipts: [
        ...(metalRcptList || []),
        ...(calcMetalPayFine > 0
          ? [
            {
              metalType: metalPayType,
              item: `${metalPayType.toUpperCase()} JAMA`,
              grossWeight: Number(metalPayGross) || calcMetalPayFine,
              netWeight: Number(metalPayGross) || calcMetalPayFine,
              touch: Number(metalPayTouch) || 100,
              wstg: Number(metalPayWstg) || 0,
              fineWeight: calcMetalPayFine,
              fineGold: metalPayType === "Gold" ? calcMetalPayFine : 0,
              fineSilver: metalPayType === "Silver" ? calcMetalPayFine : 0,
              rate: Number(metalPayRate) || 0,
              amount: Number(metalPayRate) > 0 ? Math.round(calcMetalPayFine * Number(metalPayRate)) : 0,
              remarks: metalPayRemarks || `Metal payment (${calcMetalPayFine}g ${metalPayType}) received`,
            },
          ]
          : []),
        ...(cashConvertedMetalFine > 0 && Number(todayMetalRate) > 0
          ? [
            {
              metalType: todayMetalType,
              item: `CASH CONVERTED ${todayMetalType.toUpperCase()} JAMA`,
              grossWeight: cashConvertedMetalFine,
              netWeight: cashConvertedMetalFine,
              touch: 100,
              wstg: 0,
              fineWeight: cashConvertedMetalFine,
              fineGold: todayMetalType === "Gold" ? cashConvertedMetalFine : 0,
              fineSilver: todayMetalType === "Silver" ? cashConvertedMetalFine : 0,
              rate: Number(todayMetalRate),
              amount: (Number(cashAmountInput) || 0) + (Number(onlineAmountInput) || 0),
              remarks: `Cash payment ₹${(Number(cashAmountInput) || 0) + (Number(onlineAmountInput) || 0)} converted @ ₹${todayMetalRate}/g (${cashConvertedMetalFine}g Fine ${todayMetalType})`,
              isConvertedFromCash: true,
            },
          ]
          : []),
      ],
      metalPaids: metalPaidList,
      goldBhavs: goldBhavList,
    };
  };

  const addLineItem = () => {
    const newItem: WholesaleBillItem = {
      id: String(Date.now()),
      type: "S",
      itemName: "",
      description: "",
      stamp: "22K",
      remark: "",
      unit: "Gms",
      pieces: 1,
      grossWeight: 0,
      lessWeight: 0,
      netWt: 0,
      touch: 91.6,
      wstg: 0,
      rate: 0,
      labour: 0,
      labourOn: "Per Gm",
      otherCharges: 0,
      discount: 0,
      fineGold: 0,
      amount: 0,
    };
    setLineItems([...lineItems, newItem]);
  };

  const removeLineItem = (id: string) => {
    if (lineItems.length === 1) return;
    setLineItems(lineItems.filter((i) => i.id !== id));
  };

  const updateLineItem = (id: string, field: keyof WholesaleBillItem, value: any) => {
    setLineItems((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const updated = { ...item, [field]: value };

        // Auto-calculate Net Weight if Gross Wt or Less Wt is changed
        if (field === "grossWeight" || field === "lessWeight") {
          const g = Number(updated.grossWeight) || 0;
          const l = Number(updated.lessWeight) || 0;
          updated.netWt = Math.max(0, Number((g - l).toFixed(3)));
        }

        // Auto-update standard Touch when Stamp is changed
        if (field === "stamp") {
          const s = String(value).toUpperCase().trim();
          if (s === "18K" || s === "18") updated.touch = 75.0;
          else if (s === "20K" || s === "20") updated.touch = 83.5;
          else if (s === "22K" || s === "22" || s === "916") updated.touch = 91.6;
          else if (s === "24K" || s === "24" || s === "999") updated.touch = 99.9;
        }

        // Fine Metal Wt (g)
        const nw = Number(updated.netWt) || 0;
        const tch = Number(updated.touch) || 0;
        const wst = Number(updated.wstg) || 0;
        const rt = Number(updated.rate) || 0;
        const lbr = Number(updated.labour) || 0;
        const lbrOn = updated.labourOn || "Per Gm";
        const pcs = Number(updated.pieces) || 1;
        const oth = Number(updated.otherCharges) || 0;
        const disc = Number(updated.discount) || 0;

        updated.fineGold = Number((nw * ((tch + wst) / 100)).toFixed(3));

        // If user directly modifies amount
        if (field === "amount") {
          updated.amount = Math.max(0, Number(value) || 0);
          if (updated.fineGold > 0) {
            updated.rate = Math.round(updated.amount / updated.fineGold);
          } else if (updated.netWt > 0) {
            updated.rate = Math.round(updated.amount / updated.netWt);
          }
          return updated;
        }

        // Labour Amount (₹)
        let lbrAmt = 0;
        if (lbrOn === "%") {
          lbrAmt = (nw * rt * lbr) / 100;
        } else if (lbrOn === "Per Pc") {
          lbrAmt = pcs * lbr;
        } else {
          // Per Gm or Total Wt
          lbrAmt = nw * lbr;
        }

        // Line Total (₹) calculated using Fine Wt (fineGold) * Gold Rate
        if (rt === 0 && lbr === 0) {
          updated.amount = 0;
        } else if (rt > 0 || lbr > 0) {
          const baseAmt = updated.fineGold * rt;
          updated.amount = Math.round(baseAmt + lbrAmt);
        }

        return updated;
      })
    );
  };

  // Focus Helper for 2D Grid Cell Focus
  const focusSaleCell = (rIdx: number, cIdx: number) => {
    setTimeout(() => {
      const target = document.querySelector<HTMLElement>(`[data-so-r="${rIdx}"][data-so-c="${cIdx}"]`);
      if (target) {
        target.focus();
        if (target instanceof HTMLInputElement) {
          target.select();
        }
      }
    }, 15);
  };

  // Keyboard navigation helper for 2D Grid Traversal (Arrow Keys & Backspace / Enter)
  const handleKeyDownGrid = (e: React.KeyboardEvent, rIdx: number, cIdx: number) => {
    const maxCols = 14;
    const inputEl = e.target as HTMLInputElement;

    // Arrow Up
    if (e.key === "ArrowUp") {
      if (e.target instanceof HTMLSelectElement) return;
      e.preventDefault();
      if (rIdx > 0) {
        focusSaleCell(rIdx - 1, cIdx);
      }
      return;
    }

    // Arrow Down
    if (e.key === "ArrowDown") {
      if (e.target instanceof HTMLSelectElement) return;
      e.preventDefault();
      if (rIdx < lineItems.length - 1) {
        focusSaleCell(rIdx + 1, cIdx);
      } else {
        addLineItem();
        focusSaleCell(lineItems.length, cIdx);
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
        focusSaleCell(rIdx, cIdx - 1);
      } else if (rIdx > 0) {
        focusSaleCell(rIdx - 1, maxCols);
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
        focusSaleCell(rIdx, cIdx + 1);
      } else if (rIdx < lineItems.length - 1) {
        focusSaleCell(rIdx + 1, 0);
      } else {
        addLineItem();
        focusSaleCell(lineItems.length, 0);
      }
      return;
    }
  };

  // Pick Item Lot from Inventory
  const handleSelectInventoryLot = (itemId: string, lotId: string) => {
    console.log("[Billing] handleSelectInventoryLot selected lot:", lotId, "for item:", itemId);
    if (!lotId || lotId === "custom") return;
    const lot = availableLots.find((l) => (l._id || l.lot) === lotId);
    if (!lot) return;

    let touchVal = Number(lot.tunch) || 91.6;
    if (!lot.tunch && lot.purity) {
      const match = lot.purity.match(/(\d+(\.\d+)?)/);
      if (match) touchVal = Number(match[1]);
    }

    const nameVal = lot.itemName || lot.metal || "";
    const pcsVal = Math.max(1, Number(lot.pieces) || 1);
    const grossVal = Number(lot.currentGrossWeight !== undefined && lot.currentGrossWeight !== null ? lot.currentGrossWeight : (lot.grossWeight || lot.weight || 0));
    const lessVal = Number(lot.lessWeight) || 0;
    const netWtVal = Number(lot.currentNetWeight !== undefined && lot.currentNetWeight !== null ? lot.currentNetWeight : (lot.weight || 0));
    const remarkVal = lot.remark || "";
    const wstgVal = Number(lot.wstg) || 0;
    const stampVal = lot.stamp || lot.purity || "22K";

    const effectiveTouch = touchVal + wstgVal;
    const fineVal = Number((netWtVal * (effectiveTouch / 100)).toFixed(3));
    const defaultRate = Number(lot.ratePerGram) || 0;
    const calculatedAmt = defaultRate > 0 ? Math.round(fineVal * defaultRate) : 0;

    setLineItems((prev) =>
      prev.map((item) => {
        if (item.id !== itemId) return item;
        return {
          ...item,
          lotId: String(lot._id || lot.lot),
          itemName: nameVal,
          description: nameVal,
          stamp: stampVal,
          pieces: pcsVal,
          grossWeight: grossVal,
          lessWeight: lessVal,
          netWt: netWtVal,
          touch: touchVal,
          wstg: wstgVal,
          rate: defaultRate,
          amount: calculatedAmt,
          remark: remarkVal,
          fineGold: fineVal,
        };
      })
    );

    toast.info(`Selected Inventory Item "${nameVal}"! Auto-filled Net Wt: ${netWtVal}g, Fine Wt: ${fineVal}g`);
  };

  // Filter Customers based on search term
  const filteredCustomers = customerList.filter((c) => {
    if (!customerSearchTerm.trim()) return true;
    const term = customerSearchTerm.toLowerCase();
    return (
      c.name.toLowerCase().includes(term) ||
      (c.city && c.city.toLowerCase().includes(term)) ||
      (c.phone && c.phone.includes(term))
    );
  });

  // Separate Sale Items ('S') vs Return Items ('P', 'R', 'MR') as shown in MMI Wholesale ERP
  const saleItems = lineItems.filter((i) => (i.type || "S") === "S");
  const returnItems = lineItems.filter((i) => (i.type || "S") !== "S");

  const totalSalesGrossWt = saleItems.reduce((s, i) => s + (Number(i.grossWeight) || 0), 0);
  const totalSalesNetWt = saleItems.reduce((s, i) => s + (Number(i.netWt) || 0), 0);
  const totalSalesFineGold = saleItems.reduce((s, i) => s + (Number(i.fineGold) || 0), 0);
  const totalSalesAmt = saleItems.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);

  const totalReturnGrossWt = returnItems.reduce((s, i) => s + (Number(i.grossWeight) || 0), 0);
  const totalReturnNetWt = returnItems.reduce((s, i) => s + (Number(i.netWt) || 0), 0);
  const totalReturnFineGold = returnItems.reduce((s, i) => s + (Number(i.fineGold) || 0), 0);
  const totalReturnAmt = returnItems.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);

  const subtotal = Math.max(0, totalSalesAmt - totalReturnAmt);

  const addSundry = Number(addSundryAmount) || 0;
  const lessSundry = Number(lessSundryAmount) || 0;
  const rateDiffSundry = Number(rateDiffSundryAmount) || 0;
  const roundOffSundry = Number(roundOffSundryAmount) || 0;

  const discount = Number(discountInput) || 0;
  const oldGold = Number(oldGoldInput) || 0;

  const rawGrandTotal = subtotal + addSundry - lessSundry + rateDiffSundry + roundOffSundry - discount - oldGold;
  const grandTotal = Math.max(0, Math.round(rawGrandTotal));
  const roundOff = Number((grandTotal - rawGrandTotal).toFixed(2));

  const cashAmount = Number(cashAmountInput) || 0;
  const onlineAmount = Number(onlineAmountInput) || 0;
  const totalPaid = cashAmount + onlineAmount;
  const balanceDue = grandTotal - totalPaid;

  // Customer's ledger balance outside of this invoice
  const otherKhataGoldFine = editingInvoiceId
    ? Number((selectedCustomerKhata.goldFine - editingInvoiceOriginalNetFine).toFixed(3))
    : selectedCustomerKhata.goldFine;

  const otherKhataCashAmount = editingInvoiceId
    ? Number((selectedCustomerKhata.cashAmount - editingInvoiceOriginalNetCash).toFixed(2))
    : selectedCustomerKhata.cashAmount;

  // Total Net Settlement = Other Khata + Current Bill Balance
  const netSettlementGoldDue = Number((otherKhataGoldFine + (totalSalesFineGold - totalReturnFineGold) - totalMetalPaidFine).toFixed(3));
  const currentInvoiceCashDue = (grandTotal === 0 && Number(todayMetalRate) > 0) ? 0 : Math.max(0, grandTotal - totalPaid);
  const netSettlementCashDue = Number((otherKhataCashAmount + currentInvoiceCashDue).toFixed(2));

  const handleSaveWholesaleBill = async (e: React.FormEvent) => {
    e.preventDefault();
    console.log("[Billing] handleSaveWholesaleBill saving bill for party:", formParty);
    if (!formParty || !formParty.trim()) {
      toast.error("Please select or enter a Customer Name before generating the bill!");
      return;
    }

    if (lineItems.length === 0 || totalSalesNetWt <= 0) {
      toast.error("Please enter item description & valid Net Weight");
      return;
    }

    const isPureMetalInvoice = grandTotal === 0 && (totalSalesFineGold > 0 || totalSalesNetWt > 0);

    if (totalPaid > grandTotal && grandTotal > 0) {
      toast.error(`Entered payment amount (${inr(totalPaid)}) is greater than Grand Total (${inr(grandTotal)})! Amount is not correct — Bill was NOT generated.`);
      return;
    }

    if (isPureMetalInvoice && Number(todayMetalRate) > 0 && cashConvertedMetalFine > (totalSalesFineGold - totalReturnFineGold + 0.005) && (totalSalesFineGold > 0)) {
      toast.error(`Entered payment converts to ${cashConvertedMetalFine}g Fine Gold, which exceeds the metal due (${(totalSalesFineGold - totalReturnFineGold).toFixed(3)}g)!`);
      return;
    }

    if (discount + oldGold > subtotal) {
      toast.error(`Discount & Old Gold return (${inr(discount + oldGold)}) cannot exceed Subtotal (${inr(subtotal)})! Bill was NOT generated.`);
      return;
    }

    const rawNo = formBillNo.trim();
    const formattedBillNo = rawNo.startsWith("INV-")
      ? rawNo
      : `INV-${String(rawNo.replace(/\D/g, "") || "1").padStart(4, "0")}`;

    const newMetalReceiptList = calcMetalPayFine > 0
      ? [
        {
          metalType: metalPayType,
          item: `${metalPayType.toUpperCase()} JAMA`,
          grossWeight: Number(metalPayGross) || calcMetalPayFine,
          netWeight: Number(metalPayGross) || calcMetalPayFine,
          touch: Number(metalPayTouch) || 100,
          wstg: Number(metalPayWstg) || 0,
          fineWeight: calcMetalPayFine,
          fineGold: metalPayType === "Gold" ? calcMetalPayFine : 0,
          fineSilver: metalPayType === "Silver" ? calcMetalPayFine : 0,
          rate: Number(metalPayRate) || 0,
          amount: Number(metalPayRate) > 0 ? Math.round(calcMetalPayFine * Number(metalPayRate)) : 0,
          remarks: metalPayRemarks || `Metal payment (${calcMetalPayFine}g ${metalPayType}) received against Sales Bill #${formattedBillNo}`,
        },
      ]
      : [];

    const newCashConvertedMetalReceipt = (cashConvertedMetalFine > 0 && Number(todayMetalRate) > 0)
      ? [
        {
          metalType: todayMetalType,
          item: `CASH CONVERTED ${todayMetalType.toUpperCase()} JAMA @ ₹${Number(todayMetalRate).toLocaleString("en-IN")}/g`,
          grossWeight: cashConvertedMetalFine,
          netWeight: cashConvertedMetalFine,
          touch: 100,
          wstg: 0,
          fineWeight: cashConvertedMetalFine,
          fineGold: todayMetalType === "Gold" ? cashConvertedMetalFine : 0,
          fineSilver: todayMetalType === "Silver" ? cashConvertedMetalFine : 0,
          rate: Number(todayMetalRate),
          amount: cashAmount + onlineAmount,
          remarks: `Cash payment ₹${cashAmount + onlineAmount} converted @ ₹${todayMetalRate}/g (${cashConvertedMetalFine}g Fine ${todayMetalType}) against Sales Bill #${formattedBillNo}`,
          isConvertedFromCash: true,
        },
      ]
      : [];

    const activeMetalReceipts = [...(metalRcptList || []), ...newMetalReceiptList, ...newCashConvertedMetalReceipt];

    const totalMetalPaidFine = activeMetalReceipts.reduce((sum, mr) => sum + Number(mr.fineWeight || mr.fineGold || mr.fine || 0), 0);
    const totalMetalPaidAmt = activeMetalReceipts.reduce((sum, mr) => sum + Number(mr.amount || 0), 0);

    const invoiceStatus =
      grandTotal === 0 && (totalSalesFineGold > 0 || totalSalesNetWt > 0)
        ? (totalMetalPaidFine >= (totalSalesFineGold - 0.005) && totalSalesFineGold > 0 ? "Paid" : totalMetalPaidFine > 0 ? "Partially Paid" : "Metal Due")
        : (balanceDue <= 0 || (totalPaid + totalMetalPaidAmt >= grandTotal && grandTotal > 0))
          ? "Paid"
          : (totalPaid > 0 || totalMetalPaidFine > 0 || totalMetalPaidAmt > 0)
            ? "Partially Paid"
            : "Unpaid";

    const matchedCustomer = customerList.find(
      (c) => c.name.toLowerCase().trim() === formParty.toLowerCase().trim()
    );

    const customerSnapshot = {
      name: formParty,
      code: matchedCustomer?.code || matchedCustomer?.acNo || "",
      mobile: formPhone || matchedCustomer?.mobile || matchedCustomer?.phone || "",
      phone: formPhone || matchedCustomer?.phone || "",
      address: formAddress || matchedCustomer?.address || "",
      city: matchedCustomer?.city || (formAddress ? formAddress.split(",")[0]?.trim() : ""),
      state: matchedCustomer?.state || "Gujarat",
      gstin: matchedCustomer?.gstin || "",
      pan: matchedCustomer?.pan || "",
      email: matchedCustomer?.email || "",
      group: matchedCustomer?.group || "CUSTOMER",
      type: matchedCustomer?.type || "Wholesaler",
      openingBalance: matchedCustomer?.openingBalance,
    };

    const customerBalanceSnapshot = {
      previousGold: otherKhataGoldFine,
      previousSilver: selectedCustomerKhata.silverFine || 0,
      previousCash: otherKhataCashAmount,
      currentInvoiceGold: totalSalesFineGold,
      currentInvoiceSilver: 0,
      currentInvoiceCash: grandTotal,
      goldReceived: totalMetalPaidFine,
      silverReceived: 0,
      cashReceived: totalPaid,
      closingGold: netSettlementGoldDue,
      closingSilver: 0,
      closingCash: netSettlementCashDue,
    };

    const newBill: WholesaleBill = {
      billNo: formattedBillNo,
      series: "ESTIMATE",
      date: formDate || new Date().toISOString().split("T")[0],
      phone: formPhone,
      partyName: formParty,
      contactPerson: formContactPerson,
      address: formAddress,
      ewb: "—",
      firmName: company.name || "ANKIT JEWELLERS",
      customerSnapshot,
      customerBalanceSnapshot,
      items: lineItems,
      subtotal,
      discount,
      oldGold,
      roundOff,
      total: grandTotal,
      cashAmount: (Number(todayMetalRate) > 0 && cashConvertedMetalFine > 0) ? 0 : cashAmount,
      onlineAmount: (Number(todayMetalRate) > 0 && cashConvertedMetalFine > 0) ? 0 : onlineAmount,
      onlineType,
      todayMetalRate: (cashConvertedMetalFine > 0 && Number(todayMetalRate) > 0) ? 0 : (Number(todayMetalRate) || 0),
      todayMetalType: todayMetalType || "Gold",
      balanceDue,
      status: invoiceStatus,
      receipts: receiptList,
      payments: paymentList,
      metalReceipts: activeMetalReceipts,
      metalPaids: metalPaidList,
      goldBhavs: goldBhavList,
      silvBhavs: silvBhavList,
      adjustments: adjustList,
      balAdjustments: balAdjustList,
      commisions: commisionList,
      addSundryAmount,
      lessSundryAmount,
      rateDiffSundryAmount,
      roundOffSundryAmount,
    };

    setActiveBill(newBill);

    // Save into invoice list & MongoDB Atlas
    const newInvSummary = {
      no: formattedBillNo,
      billNo: formattedBillNo,
      type: "Invoice",
      series: "ESTIMATE",
      date: toIsoDate(formDate),
      party: formParty,
      partyName: formParty,
      contactPerson: formContactPerson,
      phone: formPhone,
      address: formAddress,
      firmName: company.name || "ANKIT JEWELLERS",
      customerSnapshot,
      customerBalanceSnapshot,
      items: lineItems,
      taxable: subtotal,
      subtotal,
      discount,
      oldGold,
      roundOff,
      total: grandTotal,
      cashAmount: (Number(todayMetalRate) > 0 && cashConvertedMetalFine > 0) ? 0 : cashAmount,
      onlineAmount: (Number(todayMetalRate) > 0 && cashConvertedMetalFine > 0) ? 0 : onlineAmount,
      onlineType,
      todayMetalRate: (cashConvertedMetalFine > 0 && Number(todayMetalRate) > 0) ? 0 : (Number(todayMetalRate) || 0),
      todayMetalType: todayMetalType || "Gold",
      balanceDue,
      ewb: "—",
      status: invoiceStatus,
      receipts: receiptList,
      payments: paymentList,
      metalReceipts: activeMetalReceipts,
      metalPaids: metalPaidList,
      goldBhavs: goldBhavList,
      silvBhavs: silvBhavList,
      adjustments: adjustList,
      balAdjustments: balAdjustList,
      commisions: commisionList,
      addSundryAmount,
      lessSundryAmount,
      rateDiffSundryAmount,
      roundOffSundryAmount,
    };

    try {
      if (editingInvoiceId) {
        const saved = await updateInvoiceApi(editingInvoiceId, newInvSummary);
        const updatedItem = saved && saved._id ? saved : newInvSummary;
        setInvoiceList((prev) =>
          prev.map((i) =>
            (i._id && i._id === editingInvoiceId) || i.no === editingInvoiceId || i.billNo === editingInvoiceId || i.no === formattedBillNo
              ? { ...i, ...updatedItem }
              : i
          )
        );
        toast.success(`Wholesale Bill ${formattedBillNo} updated successfully!`);
      } else {
        const saved = await createInvoiceApi(newInvSummary);
        const addedItem = saved && saved._id ? saved : newInvSummary;
        setInvoiceList([addedItem, ...invoiceList]);
        toast.success(`Wholesale Bill ${formattedBillNo} generated for ${formParty}!`);
      }

      // SYNC AND UPDATE MATCHING CUSTOMER OR AUTO-CREATE CUSTOMER PROFILE IN MONGODB ATLAS
      try {
        const cleanPartyName = formParty.trim();
        const cleanPartyPhoneDigits = formPhone.replace(/\D/g, "");
        let matchingCustomer = customerList.find(
          (c) =>
            c.name.toLowerCase().trim() === cleanPartyName.toLowerCase() ||
            (cleanPartyPhoneDigits && cleanPartyPhoneDigits.length >= 10 && c.phone && c.phone.replace(/\D/g, "").slice(-10) === cleanPartyPhoneDigits.slice(-10))
        );

        if (matchingCustomer) {
          // Update existing customer contact details if updated
          if (formPhone.trim() !== matchingCustomer.phone || formAddress.trim() !== matchingCustomer.address || formContactPerson.trim() !== matchingCustomer.contactPerson) {
            await updateCustomerApi(matchingCustomer._id || matchingCustomer.code, {
              ...matchingCustomer,
              phone: formPhone.trim() || matchingCustomer.phone,
              address: formAddress.trim() || matchingCustomer.address,
              contactPerson: formContactPerson.trim() || matchingCustomer.contactPerson,
            });
          }
        } else if (cleanPartyName) {
          // Customer profile auto-created on Invoice page when a new customer is entered
          const newCustObj = {
            code: getNextCustomerCode(customerList),
            name: cleanPartyName,
            type: "Retailer",
            city: formAddress ? (formAddress.split(",")[0] ?? "").trim() : "",
            credit: 5000000,
            outstanding: 0,
            goldBalance: 0,
            group: "CUSTOMER",
            phone: formPhone.trim() || "—",
            contactPerson: formContactPerson.trim() || cleanPartyName,
            address: formAddress.trim(),
          };

          const savedCust = await createCustomerApi(newCustObj);
          const addedCust = savedCust && savedCust._id ? savedCust : newCustObj;
          setCustomerList((prev) => [addedCust, ...prev]);
          toast.info(`Created new customer profile for "${cleanPartyName}"`);
        }
      } catch (custErr) {
        console.warn("[Billing] Customer sync non-blocking warning:", custErr);
      }

      // Refresh live state directly from MongoDB (Invoices, Customers, and authoritative Inventory Lots)
      let freshInvData = null;
      try {
        const [freshInvoices, freshCustData, freshLotData] = await Promise.all([
          getInvoicesApi(),
          getCustomersApi(),
          getLotsApi(),
        ]);
        freshInvData = freshInvoices;
        if (freshInvoices) setInvoiceList(freshInvoices);
        if (freshCustData) setCustomerList(freshCustData);
        if (freshLotData) setAvailableLots(freshLotData);
      } catch (refreshErr) {
        console.warn("[Billing] Refresh non-blocking warning:", refreshErr);
      }

      // Reset all Form Fields after Save / Update
      const recycledNext = getNextBillNo(freshInvData || invoiceList);
      resetFormFields(recycledNext);

      setIsFormOpen(false);
      setIsViewModalOpen(true);
    } catch (err: any) {
      console.error("[Billing] Error saving wholesale bill:", err);
      toast.error(err?.message || "Failed to save invoice. Please check your inputs.");
    }
  };

  // Delete Invoice Handler & Associated Ledger Entries
  const handleDeleteInvoice = async (invoiceNo: string, invoiceId?: string) => {
    console.log("[Billing] handleDeleteInvoice deleting bill:", invoiceNo, "id:", invoiceId);
    if (!confirm(`Are you sure you want to delete invoice ${invoiceNo}? This will restock all its items to inventory and update customer ledger records.`)) return;

    const targetId = invoiceId || invoiceNo;

    try {
      await deleteInvoiceApi(targetId);

      // Refresh live state directly from MongoDB (Invoices, Customers, and Restocked Inventory Lots)
      const [freshInvList, freshCustList, freshLotList] = await Promise.all([
        getInvoicesApi(),
        getCustomersApi(),
        getLotsApi(),
      ]);

      const activeInvoices = freshInvList || invoiceList.filter((inv) => inv.no !== invoiceNo && inv._id !== targetId && inv.billNo !== invoiceNo);
      setInvoiceList(activeInvoices);
      if (freshCustList) setCustomerList(freshCustList);
      if (freshLotList) setAvailableLots(freshLotList);

      if (isViewModalOpen) setIsViewModalOpen(false);

      const recycledNext = getNextBillNo(activeInvoices);
      setFormBillNo(recycledNext);

      toast.success(`Wholesale Invoice ${invoiceNo} deleted, stock restocked & customer ledger updated.`);
    } catch (err: any) {
      console.error("[handleDeleteInvoice Error]", err);
      toast.error(err?.message || "Failed to delete invoice");
    }
  };



  const handleOpenViewBill = (invoiceOrNo?: any) => {
    console.log("[Billing] handleOpenViewBill opening modal for:", invoiceOrNo);
    if (invoiceOrNo) {
      let found = typeof invoiceOrNo === "object" ? invoiceOrNo : null;
      if (!found) {
        found = invoiceList.find(
          (i) => i.no === invoiceOrNo || i.billNo === invoiceOrNo || i._id === invoiceOrNo
        );
      }
      if (found) {
        const foundSubtotal = found.subtotal ?? found.taxable ?? found.total ?? 0;
        const foundCash = Number(found.cashAmount || 0);
        const foundOnline = Number(found.onlineAmount || 0);
        const foundPaid = foundCash + foundOnline;
        const foundTotal = Number(found.total ?? foundSubtotal ?? 0);
        const foundDue = found.balanceDue !== undefined && found.balanceDue !== null ? Number(found.balanceDue) : Math.max(0, foundTotal - foundPaid);

        const partyName = found.partyName || found.party || "Customer";
        const matched = customerList.find(
          (c) => c.name.toLowerCase().trim() === partyName.toLowerCase().trim()
        );

        const foundItems = (found.items && found.items.length > 0 ? found.items : [
          { id: "1", type: "S", description: "GOLD JEWELLERY", netWt: 0, touch: 92.0, labour: 0, fineGold: 0, amount: foundTotal }
        ]);

        const totalItemFineGold = foundItems.reduce((sum: number, it: any) => {
          const itemNet = Number(it.netWt || it.netWeight || 0);
          const itemTouch = Number(it.touch || it.tunch || 92.0);
          const itemWstg = Number(it.wstg || it.wastage || 0);
          return sum + (Number(it.fineGold) || Number(((itemNet * (itemTouch + itemWstg)) / 100).toFixed(3)));
        }, 0);

        const totalMrFine = (found.metalReceipts || []).reduce((sum: number, mr: any) => sum + Number(mr.fineWeight || mr.fineGold || mr.fine || 0), 0);
        const netInvGold = Math.max(0, totalItemFineGold - totalMrFine);

        const rawSnap = found.customerBalanceSnapshot || {};
        let prevG = rawSnap.previousGold !== undefined ? Number(rawSnap.previousGold) : undefined;
        let prevC = rawSnap.previousCash !== undefined ? Number(rawSnap.previousCash) : undefined;

        if (matched) {
          const custLiveGold = Number(matched.runningBalance?.goldFine ?? matched.goldBalance ?? 0);
          const custLiveCash = Number(matched.runningBalance?.amount ?? matched.outstanding ?? 0);
          if (prevG === undefined || (prevG === 0 && custLiveGold > netInvGold)) {
            prevG = Number((custLiveGold - netInvGold).toFixed(3));
          }
          if (prevC === undefined || (prevC === 0 && custLiveCash > foundDue)) {
            prevC = Number((custLiveCash - foundDue).toFixed(2));
          }
        }

        if (prevG === undefined) prevG = Number(found.previousBalGold || 0);
        if (prevC === undefined) prevC = Number(found.previousBalCash || 0);

        const closeG = rawSnap.closingGold !== undefined && rawSnap.closingGold !== 0 ? Number(rawSnap.closingGold) : Number((prevG + netInvGold).toFixed(3));
        const closeC = rawSnap.closingCash !== undefined && rawSnap.closingCash !== 0 ? Number(rawSnap.closingCash) : Number((prevC + foundDue).toFixed(2));

        const resolvedCustomerBalanceSnapshot = {
          ...rawSnap,
          previousGold: prevG,
          previousCash: prevC,
          closingGold: closeG,
          closingCash: closeC,
        };

        const resolvedCustomerSnapshot = {
          name: partyName,
          code: found.customerSnapshot?.code || matched?.code || matched?.acNo || "",
          mobile: found.customerSnapshot?.mobile || found.phone || matched?.mobile || matched?.phone || "",
          phone: found.customerSnapshot?.phone || found.phone || matched?.phone || "",
          address: found.customerSnapshot?.address || found.address || matched?.address || "",
          city: found.customerSnapshot?.city || matched?.city || (found.address ? found.address.split(",")[0]?.trim() : ""),
          state: found.customerSnapshot?.state || matched?.state || "Gujarat",
          gstin: found.customerSnapshot?.gstin || matched?.gstin || "",
          pan: found.customerSnapshot?.pan || matched?.pan || "",
          group: found.customerSnapshot?.group || matched?.group || "CUSTOMER",
          type: found.customerSnapshot?.type || matched?.type || "Wholesaler",
        };

        setActiveBill({
          ...found,
          billNo: found.billNo || found.no || "INV-0001",
          partyName: partyName,
          contactPerson: found.contactPerson || partyName || "",
          phone: resolvedCustomerSnapshot.phone || resolvedCustomerSnapshot.mobile || "",
          address: resolvedCustomerSnapshot.address || "",
          firmName: found.firmName || company.name || "ANKIT JEWELLERS",
          customerSnapshot: resolvedCustomerSnapshot,
          customerBalanceSnapshot: resolvedCustomerBalanceSnapshot,
          items: foundItems.map((it: any) => {
            const itemNet = Number(it.netWt || it.netWeight || 0);
            const itemTouch = Number(it.touch || it.tunch || 92.0);
            const itemWstg = Number(it.wstg || it.wastage || 0);
            const itemFine = Number(it.fineGold || it.fine || (itemNet * (itemTouch + itemWstg) / 100));
            const itemRate = Number(it.rate || 0);
            let itemAmt = Number(it.amount || it.total || 0);
            if (itemAmt === 0 && itemRate > 0) {
              itemAmt = Math.round((itemFine || itemNet) * itemRate + (Number(it.labour) || 0));
            }
            if (itemAmt === 0 && foundTotal > 0 && foundItems.length === 1) {
              itemAmt = foundTotal;
            }
            return {
              ...it,
              netWt: itemNet,
              touch: itemTouch,
              wstg: itemWstg,
              fineGold: itemFine,
              rate: itemRate,
              amount: itemAmt,
            };
          }),
          subtotal: foundSubtotal,
          discount: Number(found.discount || 0),
          oldGold: Number(found.oldGold || 0),
          roundOff: Number(found.roundOff || 0),
          total: foundTotal,
          cashAmount: foundCash,
          onlineAmount: foundOnline,
          onlineType: found.onlineType || "UPI",
          balanceDue: foundDue,
          status: found.status || (foundDue <= 0 ? "Paid" : foundPaid > 0 ? "Partially Paid" : "Unpaid"),
        });
      }
    }
    setIsViewModalOpen(true);
  };

  const totalInvoiceValue = invoiceList.reduce((s, i) => s + (i.total || 0), 0);
  const totalFineGoldSum = invoiceList.reduce((s, i) => {
    const isPaid = (i.status || "").toLowerCase() === "paid" || Number(i.balanceDue) === 0;
    if (isPaid) return s;
    const billFine = (i.items || []).reduce((sum: number, item: any) => {
      const net = Number(item.netWt || 0);
      const eff = (Number(item.touch) || 92.0) + (Number(item.wstg || item.wastage) || 0);
      return sum + (Number(item.fineGold) || Number((net * (eff / 100)).toFixed(3)));
    }, 0);
    return s + billFine;
  }, 0);

  // Filter Invoices for main table search & date range
  const filteredInvoices = invoiceList.filter((i) => {
    if (tableSearchQuery.trim()) {
      const q = tableSearchQuery.toLowerCase();
      const matchesSearch =
        (i.no && i.no.toLowerCase().includes(q)) ||
        (i.party && i.party.toLowerCase().includes(q)) ||
        (i.date && i.date.toLowerCase().includes(q)) ||
        (i.type && i.type.toLowerCase().includes(q)) ||
        String(i.total).includes(q);
      if (!matchesSearch) return false;
    }

    if (i.date) {
      let dIso = i.date;
      if (dIso.includes("/")) {
        const parts = dIso.split("/");
        if (parts.length === 3 && parts[2].length === 4) {
          dIso = `${parts[2]}-${parts[1].padStart(2, "0")}-${parts[0].padStart(2, "0")}`;
        }
      }
      if (filterStartDate && dIso < filterStartDate) return false;
      if (filterEndDate && dIso > filterEndDate) return false;
    }

    return true;
  });

  // 15-item Pagination for Invoices
  const PAGE_SIZE = 15;
  const [invoicePage, setInvoicePage] = useState(1);

  // Reset page when filter changes
  useEffect(() => {
    setInvoicePage(1);
  }, [tableSearchQuery, filterStartDate, filterEndDate]);

  const totalInvoicePages = Math.ceil(filteredInvoices.length / PAGE_SIZE) || 1;
  const safeInvoicePage = Math.min(invoicePage, totalInvoicePages);
  const pagedInvoices = useMemo(() => {
    return filteredInvoices.slice((safeInvoicePage - 1) * PAGE_SIZE, safeInvoicePage * PAGE_SIZE);
  }, [filteredInvoices, safeInvoicePage]);

  const totalPendingDue = useMemo(() => {
    return invoiceList.reduce((sum, i) => {
      const totalAmt = Number(i.total || i.taxable || 0);
      const paidAmt = Number(i.cashAmount || 0) + Number(i.onlineAmount || 0);
      const balanceDue = i.balanceDue !== undefined && i.balanceDue !== null ? Number(i.balanceDue) : Math.max(0, totalAmt - paidAmt);
      return sum + balanceDue;
    }, 0);
  }, [invoiceList]);

  const dueInvoicesCount = useMemo(() => {
    return invoiceList.filter((i) => {
      const totalAmt = Number(i.total || i.taxable || 0);
      const paidAmt = Number(i.cashAmount || 0) + Number(i.onlineAmount || 0);
      const balanceDue = i.balanceDue !== undefined && i.balanceDue !== null ? Number(i.balanceDue) : Math.max(0, totalAmt - paidAmt);
      return balanceDue > 0;
    }).length;
  }, [invoiceList]);

  return (
    <div className="mx-auto max-w-[1600px] space-y-6">
      <PageHeader
        title="Billing Terminal (POS)"
        actions={
          <Button
            size="sm"
            onClick={handleOpenForm}
            className="gap-1.5 shadow-2xs font-semibold bg-amber-600 hover:bg-amber-700 text-white"
          >
            <Plus className="size-4" />
            Create Wholesale Bill
          </Button>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Invoices Total" value={String(invoiceList.length)} sub={inr(totalInvoiceValue)} tone="gold" />
        <StatCard
          label="Customer Balance Due (Receivable)"
          value={inr(totalPendingDue)}
          sub={`${dueInvoicesCount} Pending Due Invoices`}
          tone="gold"
        />
        <StatCard label="Active Wholesale Bills" value={String(invoiceList.length)} sub="Live Metal Balances" tone="silver" />
        <StatCard label="Fine Gold Balance" value={`${totalFineGoldSum > 0 ? totalFineGoldSum.toFixed(3) : "0.000"} g Dr.`} tone="diamond" />
      </div>



      {/* Main Full-Width Invoices & Wholesale Bills Table View */}
      <Panel
        title="Invoices & Wholesale Bills"
      >
        {/* Search & Date Range Filters for Invoices */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative w-full sm:w-72">
              <Search className="size-4 absolute left-3 top-2.5 text-muted-foreground" />
              <Input
                placeholder="Search by invoice no, party name..."
                value={tableSearchQuery}
                onChange={(e) => setTableSearchQuery(e.target.value)}
                className="pl-9 h-9 text-xs bg-background border-border/80 shadow-2xs focus-visible:ring-amber-500"
              />
            </div>
            <div className="flex items-center gap-1.5 bg-background border border-border/80 rounded-lg px-2.5 py-1.5 shadow-2xs hover:border-amber-500/50 transition-colors">
              <Calendar className="size-3.5 text-amber-600 shrink-0" />
              <span className="text-xs font-semibold text-muted-foreground">From</span>
              <Input
                type="date"
                value={filterStartDate}
                onChange={(e) => setFilterStartDate(e.target.value)}
                className="h-6 text-xs w-32 bg-transparent border-0 p-0 shadow-none focus-visible:ring-0 cursor-pointer"
              />
              <span className="text-xs font-semibold text-muted-foreground px-0.5">To</span>
              <Input
                type="date"
                value={filterEndDate}
                onChange={(e) => setFilterEndDate(e.target.value)}
                className="h-6 text-xs w-32 bg-transparent border-0 p-0 shadow-none focus-visible:ring-0 cursor-pointer"
              />
              {(filterStartDate || filterEndDate) && (
                <button
                  type="button"
                  onClick={() => {
                    setFilterStartDate("");
                    setFilterEndDate("");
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
            Showing <strong className="text-foreground">{filteredInvoices.length}</strong> of {invoiceList.length} invoices
          </div>
        </div>

        <Table className="w-full text-xs">
          <TableHeader className="bg-muted/40 text-[11px]">
            <TableRow className="whitespace-nowrap">
              <TableHead className="w-10 text-center px-2 py-2 whitespace-nowrap">S.No</TableHead>
              <TableHead className="px-2.5 py-2 whitespace-nowrap">Bill No</TableHead>
              <TableHead className="px-2.5 py-2 whitespace-nowrap">Date</TableHead>
              <TableHead className="px-3 py-2 whitespace-nowrap">Party / Buyer</TableHead>
              <TableHead className="text-center px-2 py-2 whitespace-nowrap">Items</TableHead>
              <TableHead className="text-right px-2.5 py-2 whitespace-nowrap">Gross Wt (g)</TableHead>
              <TableHead className="text-right px-2.5 py-2 whitespace-nowrap">Fine Gold (g)</TableHead>
              <TableHead className="text-right px-3 py-2 whitespace-nowrap">Bill Total</TableHead>
              <TableHead className="text-center px-3 py-2 whitespace-nowrap">Payment & Balance Status</TableHead>
              <TableHead className="text-right px-3 py-2 whitespace-nowrap">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {pagedInvoices.map((i, idx) => {
              const totalAmt = Number(i.total || i.taxable || 0);
              const paidAmt = Number(i.cashAmount || 0) + Number(i.onlineAmount || 0);
              const balanceDue = i.balanceDue !== undefined && i.balanceDue !== null ? Number(i.balanceDue) : Math.max(0, totalAmt - paidAmt);

              const itemsCount = i.items && Array.isArray(i.items) ? i.items.length : 1;
              const grossWtSum = i.items?.reduce((s: number, it: any) => s + (Number(it.grossWeight || it.netWt || 0)), 0) || 0;
              const fineGoldSum = i.items?.reduce((s: number, it: any) => {
                const net = Number(it.netWt || 0);
                const tch = Number(it.touch || 91.6);
                return s + (Number(it.fineGold) || Number((net * (tch / 100)).toFixed(3)));
              }, 0) || 0;

              const metalReceipts = i.metalReceipts && Array.isArray(i.metalReceipts) ? i.metalReceipts : [];
              const metalPaidFine = metalReceipts.reduce((sum: number, mr: any) => {
                return sum + (Number(mr.fineGold || mr.fineWeight || mr.fine || 0) || (Number(mr.grossWeight || mr.grossWt || mr.netWeight || mr.netWt || 0) * (Number(mr.touch || mr.tunch || 100) / 100)));
              }, 0);
              const metalDueFine = Math.max(0, fineGoldSum - metalPaidFine);
              const isPureMetalPaid = totalAmt === 0 && ((i.status || "").toLowerCase() === "paid" || metalDueFine <= 0.0005);
              const isPureMetalPartial = totalAmt === 0 && !isPureMetalPaid && (metalPaidFine > 0 || (i.status || "").toLowerCase() === "partial" || (i.status || "").toLowerCase() === "partially paid");

              return (
                <TableRow
                  key={i._id || i.no || idx}
                  onClick={() => handleOpenViewBill(i)}
                  className="hover:bg-muted/30 transition-colors cursor-pointer whitespace-nowrap text-xs"
                >
                  <TableCell className="text-center font-bold text-muted-foreground px-2 py-1.5 whitespace-nowrap">{(safeInvoicePage - 1) * PAGE_SIZE + idx + 1}</TableCell>
                  <TableCell className="num font-semibold text-primary px-2.5 py-1.5 whitespace-nowrap">
                    <div>
                      <span>{i.no || i.billNo}</span>
                      {i.type && i.type !== "Invoice" && (
                        <span className="text-[10px] text-muted-foreground ml-1.5">({i.type})</span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="num text-muted-foreground px-2.5 py-1.5 whitespace-nowrap">{i.date}</TableCell>
                  <TableCell className="font-semibold text-foreground px-3 py-1.5 whitespace-nowrap">
                    <div className="flex items-center gap-1.5 whitespace-nowrap">
                      <span>{i.party || i.partyName}</span>
                      {totalAmt > 0 ? (
                        balanceDue > 0 && (
                          <span className="text-[10px] font-black text-rose-600 dark:text-rose-400 bg-rose-100 dark:bg-rose-950 px-1.5 py-0.5 rounded border border-rose-300 shrink-0">
                            Due
                          </span>
                        )
                      ) : (
                        !isPureMetalPaid && (
                          <span className="text-[10px] font-black text-amber-700 dark:text-amber-400 bg-amber-100 dark:bg-amber-950 px-1.5 py-0.5 rounded border border-amber-300 shrink-0">
                            {isPureMetalPartial ? "Partial" : "Metal Due"}
                          </span>
                        )
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="text-center font-extrabold text-amber-900 dark:text-amber-200 px-2 py-1.5 whitespace-nowrap">
                    <span className="inline-flex items-center whitespace-nowrap bg-amber-100 dark:bg-amber-950 px-2.5 py-0.5 rounded-full text-[11px] font-bold border border-amber-300">
                      {itemsCount} {itemsCount === 1 ? "Item" : "Items"}
                    </span>
                  </TableCell>
                  <TableCell className="num text-right font-extrabold text-slate-800 dark:text-slate-200 px-2.5 py-1.5 whitespace-nowrap">
                    {grossWtSum.toFixed(3)} g
                  </TableCell>
                  <TableCell className="num text-right font-extrabold text-blue-700 dark:text-blue-400 px-2.5 py-1.5 whitespace-nowrap">
                    {fineGoldSum.toFixed(3)} g
                  </TableCell>
                  <TableCell className="num text-right font-black text-slate-950 dark:text-slate-100 px-3 py-1.5 whitespace-nowrap">
                    {totalAmt > 0 ? (
                      inr(totalAmt)
                    ) : (
                      <span className="text-amber-800 dark:text-amber-300 font-bold whitespace-nowrap">
                        {fineGoldSum.toFixed(3)}g <span className="text-[10px] text-muted-foreground font-normal">(Metal)</span>
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="text-center px-3 py-1.5 whitespace-nowrap">
                    {totalAmt > 0 ? (
                      balanceDue > 0 ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black bg-rose-100 text-rose-700 dark:bg-rose-950/80 dark:text-rose-300 border border-rose-300 shadow-2xs whitespace-nowrap">
                          ⚠️ Due: {inr(balanceDue)}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black bg-emerald-100 text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300 border border-emerald-300 shadow-2xs whitespace-nowrap">
                          ✓ Paid (Settled)
                        </span>
                      )
                    ) : isPureMetalPaid ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black bg-emerald-100 text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300 border border-emerald-300 shadow-2xs whitespace-nowrap">
                        ✓ Paid (Metal Settled)
                      </span>
                    ) : isPureMetalPartial ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black bg-amber-100 text-amber-900 dark:bg-amber-950/80 dark:text-amber-200 border border-amber-300 shadow-2xs whitespace-nowrap">
                        ✨ Metal Due: {metalDueFine.toFixed(3)}g ({metalPaidFine.toFixed(3)}g Paid)
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black bg-amber-100 text-amber-900 dark:bg-amber-950/80 dark:text-amber-200 border border-amber-300 shadow-2xs whitespace-nowrap">
                        ✨ Metal Due: {metalDueFine.toFixed(3)}g
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="text-right px-3 py-1.5 whitespace-nowrap">
                    <div className="flex items-center justify-end gap-1.5 whitespace-nowrap">
                      <Button
                        size="icon"
                        variant="default"
                        className="size-6.5 bg-amber-700 hover:bg-amber-800 text-white shadow-2xs rounded-lg"
                        title="View & Share Invoice"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOpenViewBill(i);
                        }}
                      >
                        <Eye className="size-3.5" />
                      </Button>
                      <Button
                        size="icon"
                        variant="outline"
                        className="size-6.5 border-emerald-300 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950 rounded-lg font-semibold"
                        title="Download Invoice PDF"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDownloadPdf(i);
                        }}
                      >
                        <Download className="size-3.5" />
                      </Button>
                      <Button
                        size="icon"
                        variant="outline"
                        className="size-6.5 border-amber-300 text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-950 rounded-lg font-semibold"
                        title="Edit Invoice"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleEditInvoice(i);
                        }}
                      >
                        <Pencil className="size-3.5" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="size-6.5 text-destructive hover:bg-destructive/10 hover:text-destructive rounded-lg"
                        title="Delete Invoice"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteInvoice(i.no, i._id);
                        }}
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>

        {/* Invoices 15-Item Pagination Controls */}
        {filteredInvoices.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t border-border bg-muted/20 mt-3 rounded-lg">
            <div className="text-xs text-muted-foreground font-semibold">
              Showing <span className="font-bold text-foreground">{(safeInvoicePage - 1) * PAGE_SIZE + 1}</span> to{" "}
              <span className="font-bold text-foreground">{Math.min(safeInvoicePage * PAGE_SIZE, filteredInvoices.length)}</span> of{" "}
              <span className="font-bold text-foreground">{filteredInvoices.length}</span> invoices (15 per page)
            </div>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                className="h-8 px-3 text-xs font-bold gap-1"
                onClick={() => setInvoicePage((p) => Math.max(1, p - 1))}
                disabled={safeInvoicePage <= 1}
              >
                <ChevronLeft className="size-4" /> Previous
              </Button>
              <div className="text-xs font-bold px-2.5 py-1 rounded bg-muted text-foreground border border-border">
                Page {safeInvoicePage} of {totalInvoicePages}
              </div>
              <Button
                size="sm"
                variant="outline"
                className="h-8 px-3 text-xs font-bold gap-1"
                onClick={() => setInvoicePage((p) => Math.min(totalInvoicePages, p + 1))}
                disabled={safeInvoicePage >= totalInvoicePages}
              >
                Next <ChevronRight className="size-4" />
              </Button>
            </div>
          </div>
        )}
      </Panel>

      {/* MMI ERP SALE Voucher Modal Dialog (Exact Match to Reference Screenshot) */}
      <Dialog open={isFormOpen} onOpenChange={(open) => {
        setIsFormOpen(open);
        if (!open) {
          resetFormFields();
        }
      }}>
        <DialogContent className="max-w-[98vw] xl:max-w-[1580px] w-full border-slate-300 dark:border-slate-800 shadow-2xl max-h-[92vh] overflow-y-auto p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-slate-950 scrollbar-thin">
          <form onSubmit={handleSaveWholesaleBill} className="space-y-3">
            {/* Header Title & Top Navigation Buttons Bar */}
            <div className="flex flex-wrap items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2 gap-2 shrink-0 pr-8">
              <div className="flex items-center gap-2.5">
                <div className="size-8 rounded-xl bg-gradient-to-br from-amber-500 to-amber-600 text-white flex items-center justify-center font-black shadow-xs">
                  <FileText className="size-4" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm font-extrabold text-foreground tracking-tight">
                      Sale Invoice Voucher
                    </h2>
                    <span className="px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-700/60 text-amber-900 dark:text-amber-200 font-mono font-black text-[11px]">
                      {formBillNo || "INV-0001"}
                    </span>
                  </div>
                  <p className="text-[10px] text-muted-foreground font-medium">Wholesale Bullion & Gold Jewellery Billing</p>
                </div>
              </div>

              {/* Top Quick Actions Toolbar */}
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 text-xs font-bold border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 px-2.5 rounded-lg gap-1 shadow-2xs"
                  onClick={handleOpenBhaavKaatModal}
                  disabled={!formParty}
                  title={!formParty ? "Select a customer to fix gold/silver rate" : "Gold / Silver Rate Cut (Bhav Kaat) Voucher"}
                >
                  <Sparkles className="size-3.5 text-indigo-600 dark:text-indigo-400" /> Bhav Kaat
                </Button>
                <Button type="button" size="sm" variant="outline" className="h-7 text-xs font-bold border-slate-200 dark:border-slate-700 px-2.5 rounded-lg gap-1" onClick={() => setIsQuickCustomerOpen(true)}>
                  <UserPlus className="size-3.5 text-amber-600" /> New Customer
                </Button>
              </div>
            </div>

            {/* Customer & Voucher Info Header (Account, Group, Series, Date, Bill No) */}
            <div className="bg-slate-50/80 dark:bg-slate-900/60 p-3 rounded-xl border border-slate-200/80 dark:border-slate-800 shadow-2xs text-xs shrink-0 space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                {/* Account Dropdown & Search (With Click Outside & Instant Select) */}
                <div className="sm:col-span-4 relative space-y-1" ref={customerSearchRef}>
                  <div className="flex justify-between items-center">
                    <Label className="font-bold text-slate-800 dark:text-slate-200 text-xs flex items-center gap-1.5">
                      <User className="size-3.5 text-amber-600" /> Customer / Party Account <span className="text-amber-600">*</span>
                    </Label>
                    {formParty && (
                      <button
                        type="button"
                        onClick={() => {
                          setFormParty("");
                          setCustomerSearchTerm("");
                          setIsSearchOpen(true);
                        }}
                        className="text-[10px] text-rose-600 dark:text-rose-400 font-semibold hover:underline"
                      >
                        Clear
                      </button>
                    )}
                  </div>

                  <div className="flex gap-1 items-center">
                    <div className="relative flex-1">
                      <Input
                        placeholder="Search customer name (e.g. Ramesh)..."
                        value={formParty}
                        onChange={(e) => {
                          const val = e.target.value;
                          setFormParty(val);
                          setCustomerSearchTerm(val);
                          setIsSearchOpen(true);
                        }}
                        onFocus={() => setIsSearchOpen(true)}
                        onKeyDown={(e) => {
                          if (e.key === "Escape") setIsSearchOpen(false);
                        }}
                        className="h-8 text-xs font-bold bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-700 pr-6 rounded-lg focus:ring-1 focus:ring-amber-500"
                        required
                      />
                      {formParty && (
                        <button
                          type="button"
                          onClick={() => {
                            setFormParty("");
                            setCustomerSearchTerm("");
                            setIsSearchOpen(true);
                          }}
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 text-xs font-bold"
                        >
                          ✕
                        </button>
                      )}
                    </div>

                    <Select
                      value={customerList.some((c) => c.name.toLowerCase() === formParty.toLowerCase()) ? formParty : ""}
                      onValueChange={(val) => {
                        if (val) {
                          handleSelectCustomer(val);
                          setIsSearchOpen(false);
                        }
                      }}
                    >
                      <SelectTrigger className="h-8 w-24 text-[11px] font-bold bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-700 shrink-0 text-slate-700 dark:text-slate-300 px-2 rounded-lg">
                        <SelectValue placeholder="Browse" />
                      </SelectTrigger>
                      <SelectContent className="max-h-60">
                        {customerList.map((c) => (
                          <SelectItem key={c._id || c.code || c.name} value={c.name} className="text-xs font-bold">
                            {c.name}{c.city ? ` (${c.city})` : ""}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Auto-suggest Popup Dropdown */}
                  {isSearchOpen && filteredCustomers.length > 0 && (
                    <div className="absolute z-50 left-0 top-full mt-1 w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl rounded-xl overflow-hidden py-1 max-h-56 overflow-y-auto animate-in fade-in slide-in-from-top-1">
                      {filteredCustomers.map((c) => (
                        <div
                          key={c._id || c.code || c.name}
                          onClick={() => {
                            handleSelectCustomer(c.name);
                            setIsSearchOpen(false);
                          }}
                          className="px-3 py-2 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer text-xs flex justify-between items-center border-b border-slate-100 dark:border-slate-800/60 transition-colors"
                        >
                          <div>
                            <span className="font-extrabold text-foreground">{c.name}</span>
                            <span className="text-[10px] text-muted-foreground block">{c.city || "—"} · {c.phone || "No phone"}</span>
                          </div>
                          <div className="text-right">
                            <span className="font-bold text-amber-700 dark:text-amber-400 text-[10px] block">
                              Khata: {c.runningBalance?.goldFine ?? c.goldBalance ?? 0}g Fine
                            </span>
                            <span className="text-[10px] text-muted-foreground font-semibold">Due: {inr(c.runningBalance?.amount ?? c.outstanding ?? 0)}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Group Display */}
                <div className="sm:col-span-2 space-y-1">
                  <Label className="font-semibold text-muted-foreground text-[11px]">Group</Label>
                  <div className="h-8 px-2.5 bg-slate-100 dark:bg-slate-800/80 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center font-bold text-slate-700 dark:text-slate-300 text-xs">
                    {selectedCustomerKhata.group || "CUSTOMER"}
                  </div>
                </div>

                {/* Series (Always ESTIMATE) */}
                <div className="sm:col-span-2 space-y-1">
                  <Label className="font-semibold text-muted-foreground text-[11px]">Series</Label>
                  <div className="h-8 px-2.5 bg-amber-500/10 text-amber-800 dark:text-amber-300 rounded-lg border border-amber-400/40 dark:border-amber-500/30 flex items-center justify-between font-bold text-xs tracking-wide select-none">
                    <span>ESTIMATE</span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-200/60 dark:bg-amber-900/50 text-amber-900 dark:text-amber-200 font-semibold uppercase tracking-wider">Default</span>
                  </div>
                </div>

                {/* Date */}
                <div className="sm:col-span-2 space-y-1">
                  <Label className="font-semibold text-muted-foreground text-[11px]">Invoice Date</Label>
                  <Input
                    type="date"
                    value={(formDate || "").includes("/") ? (formDate || "").split("/").reverse().join("-") : (formDate || "")}
                    onChange={(e) => setFormDate(e.target.value)}
                    className="h-8 text-xs font-bold bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-700 rounded-lg"
                    required
                  />
                </div>

                {/* Bill No */}
                <div className="sm:col-span-2 space-y-1">
                  <Label className="font-semibold text-muted-foreground text-[11px]">Bill No</Label>
                  <Input
                    value={formBillNo}
                    onChange={(e) => setFormBillNo(e.target.value)}
                    className="h-8 text-xs font-black text-center font-mono text-amber-700 dark:text-amber-400 bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-700 rounded-lg"
                    required
                  />
                </div>
              </div>

            </div>

            {/* Voucher Items Grid */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 overflow-hidden flex-1 shadow-2xs flex flex-col min-h-[160px]">
              <div className="bg-slate-50 dark:bg-slate-900/80 px-3 py-1.5 border-b border-slate-200 dark:border-slate-800 flex justify-between items-center shrink-0">
                <span className="text-xs font-extrabold text-slate-800 dark:text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
                  <Package className="size-3.5 text-amber-600" />
                  Invoice Items Grid
                </span>
                <div className="flex items-center gap-2">
                  {availableLots.length > 0 && (
                    <select
                      className="h-7 text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 font-semibold px-2 text-slate-800 dark:text-slate-200 rounded-lg cursor-pointer shadow-2xs"
                      onChange={(e) => {
                        if (e.target.value) {
                          const targetId = lineItems[lineItems.length - 1]?.id;
                          if (targetId) {
                            handleSelectInventoryLot(targetId, e.target.value);
                          }
                          e.target.value = "";
                        }
                      }}
                    >
                      <option value="">📦 Pick from Inventory Stock ({availableLots.length} Lots)</option>
                      {availableLots.map((lot) => {
                        const lotNet = lot.currentNetWeight !== undefined && lot.currentNetWeight !== null ? Number(lot.currentNetWeight) : Number(lot.weight || 0);
                        const isOut = lot.status === "Out of Stock" || (Number(lot.pieces) <= 0 && lotNet <= 0);
                        return (
                          <option key={lot._id || lot.lot} value={lot._id || lot.lot} disabled={isOut}>
                            {lot.lot ? `${lot.lot} - ` : ""}{lot.itemName || lot.metal || "Gold"} ({lotNet}g, {lot.pieces ?? 1}pc) {isOut ? "[OUT OF STOCK]" : ""}
                          </option>
                        );
                      })}
                    </select>
                  )}
                  <Button
                    type="button"
                    size="sm"
                    onClick={addLineItem}
                    className="h-7 text-xs font-bold gap-1 bg-amber-600 hover:bg-amber-700 text-white rounded-lg shadow-2xs"
                  >
                    <Plus className="size-3.5" /> Add Item Line (Ins)
                  </Button>
                </div>
              </div>

              <div className="overflow-x-auto overflow-y-auto max-h-[190px] flex-1">
                <Table className="w-full text-xs border-collapse">
                  <TableHeader className="bg-slate-100 dark:bg-slate-800/90 sticky top-0 text-[11px] font-bold z-10">
                    <TableRow className="border-b border-slate-200 dark:border-slate-700">
                      <TableHead className="w-[50px] min-w-[50px] text-center font-bold p-1 border-r border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300">Type</TableHead>
                      <TableHead className="w-[150px] min-w-[140px] font-bold p-1 border-r border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300">Item Name</TableHead>
                      <TableHead className="w-[65px] min-w-[60px] font-bold p-1 border-r border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300">Stamp</TableHead>
                      <TableHead className="w-[90px] min-w-[85px] font-bold p-1 border-r border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300">Remarks</TableHead>
                      <TableHead className="w-[60px] min-w-[55px] font-bold p-1 border-r border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300">Unit</TableHead>
                      <TableHead className="w-[45px] min-w-[40px] text-center font-bold p-1 border-r border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300">Pc</TableHead>
                      <TableHead className="w-[85px] min-w-[80px] text-right font-bold p-1 border-r border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300">Gr.Wt.</TableHead>
                      <TableHead className="w-[75px] min-w-[70px] text-right font-bold p-1 border-r border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300">Less</TableHead>
                      <TableHead className="w-[85px] min-w-[80px] text-right font-black bg-slate-200/60 dark:bg-slate-800 p-1 border-r border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100">Net.Wt.</TableHead>
                      <TableHead className="w-[65px] min-w-[60px] text-right font-bold p-1 border-r border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300">Tunch</TableHead>
                      <TableHead className="w-[65px] min-w-[60px] text-right font-bold p-1 border-r border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300">Wstg</TableHead>
                      <TableHead className="w-[95px] min-w-[90px] text-right font-bold p-1 border-r border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300">Rate</TableHead>
                      <TableHead className="w-[75px] min-w-[70px] text-right font-bold p-1 border-r border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300">Lbr.</TableHead>
                      <TableHead className="w-[55px] min-w-[50px] text-center font-bold p-1 border-r border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300">On</TableHead>
                      <TableHead className="w-[95px] min-w-[90px] text-right font-black text-blue-600 dark:text-blue-400 bg-blue-50/50 dark:bg-blue-950/30 p-1 border-r border-slate-200 dark:border-slate-700">Fine</TableHead>
                      <TableHead className="w-[105px] min-w-[100px] text-right font-black text-slate-900 dark:text-white bg-slate-200/50 dark:bg-slate-800/60 p-1 border-r border-slate-200 dark:border-slate-700">Total</TableHead>
                      <TableHead className="w-[35px] min-w-[35px] text-center font-bold p-1">Act</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {lineItems.map((item, index) => (
                      <TableRow key={item.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 border-b border-slate-100 dark:border-slate-800/80 transition-colors">
                        {/* Type */}
                        <TableCell className="p-0 border-r border-slate-200 dark:border-slate-800 text-center">
                          <select
                            data-so-r={index}
                            data-so-c={0}
                            value={item.type || "S"}
                            onChange={(e) => updateLineItem(item.id, "type", e.target.value)}
                            onKeyDown={(e) => handleKeyDownGrid(e, index, 0)}
                            className="w-full h-7 text-xs font-bold bg-transparent border-0 rounded-none focus:bg-slate-100 dark:focus:bg-slate-800 text-center cursor-pointer"
                          >
                            <option value="S">S</option>
                            <option value="R">R</option>
                            <option value="MR">MR</option>
                            <option value="LB">LB</option>
                            <option value="CASH">CASH</option>
                          </select>
                        </TableCell>

                        {/* Item Name (Auto Fetch & Select from Vault Stock Inventory) */}
                        <TableCell className="p-0 border-r border-slate-200 dark:border-slate-800">
                          <div className="flex items-center w-full">
                            <input
                              data-so-r={index}
                              data-so-c={1}
                              placeholder="e.g. BENGAL"
                              list={`inventory-lots-${item.id}`}
                              value={item.description || item.itemName || ""}
                              onChange={(e) => {
                                const val = e.target.value;
                                updateLineItem(item.id, "description", val);
                                updateLineItem(item.id, "itemName", val);
                                const matchedLot = availableLots.find(
                                  (l) =>
                                    (l.itemName || l.metal || l.lot || "").toLowerCase().trim() === val.toLowerCase().trim() ||
                                    `${l.lot ? l.lot + " - " : ""}${l.itemName || l.metal || "Gold"}`.toLowerCase().trim() === val.toLowerCase().trim()
                                );
                                if (matchedLot) {
                                  handleSelectInventoryLot(item.id, matchedLot._id || matchedLot.lot);
                                }
                              }}
                              onKeyDown={(e) => handleKeyDownGrid(e, index, 1)}
                              className="w-full h-7 px-1.5 text-xs font-bold bg-transparent border-0 rounded-none focus:bg-slate-100 dark:focus:bg-slate-800 uppercase"
                              required
                            />
                            {availableLots.length > 0 && (
                              <select
                                title="Pick directly from Vault Inventory Stock"
                                value={item.lotId || ""}
                                onChange={(e) => {
                                  if (e.target.value) {
                                    handleSelectInventoryLot(item.id, e.target.value);
                                  }
                                }}
                                className="h-6 text-[10px] bg-amber-50 dark:bg-amber-950/60 border border-amber-300/80 font-bold px-1 text-amber-900 dark:text-amber-200 rounded shrink-0 cursor-pointer mr-1 max-w-[85px]"
                              >
                                <option value="">Stock 📦</option>
                                {availableLots.map((lot) => {
                                  const lotNet = lot.currentNetWeight !== undefined && lot.currentNetWeight !== null ? Number(lot.currentNetWeight) : Number(lot.weight || 0);
                                  const isOut = lot.status === "Out of Stock" || (Number(lot.pieces) <= 0 && lotNet <= 0);
                                  return (
                                    <option key={lot._id || lot.lot} value={lot._id || lot.lot} disabled={isOut}>
                                      {lot.lot ? `${lot.lot} - ` : ""}{lot.itemName || lot.metal || "Gold"} ({lotNet}g) {isOut ? "[OUT]" : ""}
                                    </option>
                                  );
                                })}
                              </select>
                            )}
                            <datalist id={`inventory-lots-${item.id}`}>
                              {availableLots.map((lot) => (
                                <option
                                  key={lot._id || lot.lot}
                                  value={`${lot.lot ? lot.lot + " - " : ""}${lot.itemName || lot.metal || "Gold"}`}
                                />
                              ))}
                            </datalist>
                          </div>
                        </TableCell>

                        {/* Stamp Dropdown: 18K, 20K, 22K, 24K */}
                        <TableCell className="p-0 border-r border-slate-200 dark:border-slate-800">
                          <select
                            data-so-r={index}
                            data-so-c={2}
                            value={
                              ["18K", "20K", "22K", "24K"].includes(String(item.stamp || "").toUpperCase())
                                ? String(item.stamp || "").toUpperCase()
                                : item.stamp === "18"
                                  ? "18K"
                                  : item.stamp === "20"
                                    ? "20K"
                                    : item.stamp === "22" || item.stamp === "916"
                                      ? "22K"
                                      : item.stamp === "24"
                                        ? "24K"
                                        : item.stamp || "22K"
                            }
                            onChange={(e) => updateLineItem(item.id, "stamp", e.target.value)}
                            onKeyDown={(e) => handleKeyDownGrid(e, index, 2)}
                            className="w-full h-7 px-1 text-xs font-bold bg-transparent border-0 rounded-none focus:bg-slate-100 dark:focus:bg-slate-800 text-center cursor-pointer text-slate-800 dark:text-slate-100"
                          >
                            <option value="18K">18K</option>
                            <option value="20K">20K</option>
                            <option value="22K">22K</option>
                            <option value="24K">24K</option>
                            {item.stamp &&
                              !["18K", "20K", "22K", "24K", "18", "20", "22", "24", "916"].includes(
                                String(item.stamp).toUpperCase()
                              ) && <option value={item.stamp}>{item.stamp}</option>}
                          </select>
                        </TableCell>

                        {/* Remarks */}
                        <TableCell className="p-0 border-r border-slate-200 dark:border-slate-800">
                          <input
                            data-so-r={index}
                            data-so-c={3}
                            placeholder="Remarks..."
                            value={item.remark || ""}
                            onChange={(e) => updateLineItem(item.id, "remark", e.target.value)}
                            onKeyDown={(e) => handleKeyDownGrid(e, index, 3)}
                            className="w-full h-7 px-1.5 text-xs bg-transparent border-0 rounded-none focus:bg-slate-100 dark:focus:bg-slate-800"
                          />
                        </TableCell>

                        {/* Unit */}
                        <TableCell className="p-0 border-r border-slate-200 dark:border-slate-800">
                          <input
                            data-so-r={index}
                            data-so-c={4}
                            value={item.unit || "Gm"}
                            onChange={(e) => updateLineItem(item.id, "unit", e.target.value)}
                            onKeyDown={(e) => handleKeyDownGrid(e, index, 4)}
                            className="w-full h-7 px-1 text-xs font-semibold bg-transparent border-0 rounded-none focus:bg-slate-100 dark:focus:bg-slate-800 text-center"
                            placeholder="Gm"
                          />
                        </TableCell>

                        {/* Pc */}
                        <TableCell className="p-0 border-r border-slate-200 dark:border-slate-800">
                          <input
                            data-so-r={index}
                            data-so-c={5}
                            type="number"
                            value={item.pieces !== undefined && item.pieces !== null ? item.pieces : 1}
                            onChange={(e) => updateLineItem(item.id, "pieces", Number(e.target.value))}
                            onKeyDown={(e) => handleKeyDownGrid(e, index, 5)}
                            className="w-full h-7 px-1 text-xs text-center font-bold bg-transparent border-0 rounded-none focus:bg-slate-100 dark:focus:bg-slate-800"
                          />
                        </TableCell>

                        {/* Gr.Wt. */}
                        <TableCell className="p-0 border-r border-slate-200 dark:border-slate-800">
                          <input
                            data-so-r={index}
                            data-so-c={6}
                            type="number"
                            step="0.001"
                            placeholder="45.000"
                            value={item.grossWeight || ""}
                            onChange={(e) => updateLineItem(item.id, "grossWeight", Number(e.target.value))}
                            onKeyDown={(e) => handleKeyDownGrid(e, index, 6)}
                            className="w-full h-7 px-1 text-xs text-right font-extrabold bg-transparent border-0 rounded-none focus:bg-slate-100 dark:focus:bg-slate-800"
                            required
                          />
                        </TableCell>

                        {/* Less */}
                        <TableCell className="p-0 border-r border-slate-200 dark:border-slate-800">
                          <input
                            data-so-r={index}
                            data-so-c={7}
                            type="number"
                            step="0.001"
                            placeholder="0.000"
                            value={item.lessWeight || ""}
                            onChange={(e) => updateLineItem(item.id, "lessWeight", Number(e.target.value))}
                            onKeyDown={(e) => handleKeyDownGrid(e, index, 7)}
                            className="w-full h-7 px-1 text-xs text-right font-bold bg-transparent border-0 rounded-none focus:bg-slate-100 dark:focus:bg-slate-800"
                          />
                        </TableCell>

                        {/* Net.Wt. */}
                        <TableCell className="p-0 border-r border-slate-200 dark:border-slate-800 bg-slate-100/50 dark:bg-slate-900/50">
                          <input
                            data-so-r={index}
                            data-so-c={8}
                            type="number"
                            step="0.001"
                            value={item.netWt || ""}
                            onChange={(e) => updateLineItem(item.id, "netWt", Number(e.target.value))}
                            onKeyDown={(e) => handleKeyDownGrid(e, index, 8)}
                            className="w-full h-7 px-1 text-xs text-right font-black bg-transparent border-0 rounded-none focus:bg-slate-200/80 text-foreground"
                            required
                          />
                        </TableCell>

                        {/* Tunch */}
                        <TableCell className="p-0 border-r border-slate-200 dark:border-slate-800">
                          <input
                            data-so-r={index}
                            data-so-c={9}
                            type="number"
                            step="0.01"
                            placeholder="92.00"
                            value={item.touch || ""}
                            onChange={(e) => updateLineItem(item.id, "touch", Number(e.target.value))}
                            onKeyDown={(e) => handleKeyDownGrid(e, index, 9)}
                            className="w-full h-7 px-1 text-xs text-right font-bold bg-transparent border-0 rounded-none focus:bg-slate-100 dark:focus:bg-slate-800"
                          />
                        </TableCell>

                        {/* Wstg */}
                        <TableCell className="p-0 border-r border-slate-200 dark:border-slate-800">
                          <input
                            data-so-r={index}
                            data-so-c={10}
                            type="number"
                            step="0.01"
                            placeholder="5.00"
                            value={item.wstg || ""}
                            onChange={(e) => updateLineItem(item.id, "wstg", Number(e.target.value))}
                            onKeyDown={(e) => handleKeyDownGrid(e, index, 10)}
                            className="w-full h-7 px-1 text-xs text-right font-bold bg-transparent border-0 rounded-none focus:bg-slate-100 dark:focus:bg-slate-800"
                          />
                        </TableCell>

                        {/* Rate */}
                        <TableCell className="p-0 border-r border-slate-200 dark:border-slate-800">
                          <input
                            data-so-r={index}
                            data-so-c={11}
                            type="number"
                            placeholder="0.00"
                            value={item.rate || ""}
                            onChange={(e) => updateLineItem(item.id, "rate", Number(e.target.value))}
                            onKeyDown={(e) => handleKeyDownGrid(e, index, 11)}
                            className="w-full h-7 px-1 text-xs text-right font-extrabold bg-transparent border-0 rounded-none focus:bg-slate-100 dark:focus:bg-slate-800"
                          />
                        </TableCell>

                        {/* Lbr. */}
                        <TableCell className="p-0 border-r border-slate-200 dark:border-slate-800">
                          <input
                            data-so-r={index}
                            data-so-c={12}
                            type="number"
                            placeholder="0.00"
                            value={item.labour || ""}
                            onChange={(e) => updateLineItem(item.id, "labour", Number(e.target.value))}
                            onKeyDown={(e) => handleKeyDownGrid(e, index, 12)}
                            className="w-full h-7 px-1 text-xs text-right font-bold bg-transparent border-0 rounded-none focus:bg-slate-100 dark:focus:bg-slate-800"
                          />
                        </TableCell>

                        {/* On */}
                        <TableCell className="p-0 border-r border-slate-200 dark:border-slate-800">
                          <input
                            data-so-r={index}
                            data-so-c={13}
                            value={item.labourOn || "Wt"}
                            onChange={(e) => updateLineItem(item.id, "labourOn", e.target.value)}
                            onKeyDown={(e) => handleKeyDownGrid(e, index, 13)}
                            className="w-full h-7 px-1 text-xs font-semibold bg-transparent border-0 rounded-none focus:bg-slate-100 dark:focus:bg-slate-800 text-center"
                            placeholder="Wt"
                          />
                        </TableCell>

                        {/* Fine Wt (Calculated: Net.Wt * (Tunch + Wstg) / 100) */}
                        <TableCell className="p-1 border-r border-slate-200 dark:border-slate-800 text-right font-black text-blue-600 dark:text-blue-400 bg-blue-50/40 dark:bg-blue-950/20 text-xs">
                          {item.fineGold?.toFixed(3)}
                        </TableCell>

                        {/* Total Amount */}
                        <TableCell className="p-0 border-r border-slate-200 dark:border-slate-800 bg-slate-100/40 dark:bg-slate-800/40">
                          <input
                            data-so-r={index}
                            data-so-c={14}
                            type="number"
                            placeholder="0"
                            value={item.amount || ""}
                            onChange={(e) => updateLineItem(item.id, "amount", Number(e.target.value))}
                            onKeyDown={(e) => handleKeyDownGrid(e, index, 14)}
                            className="w-full h-7 px-1 text-xs text-right font-black bg-transparent border-0 rounded-none focus:bg-slate-200 dark:focus:bg-slate-800 text-slate-900 dark:text-white"
                          />
                        </TableCell>

                        {/* Action */}
                        <TableCell className="p-0 text-center">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-6 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-md"
                            onClick={() => removeLineItem(item.id)}
                            disabled={lineItems.length === 1}
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              <div className="shrink-0 p-2.5 bg-slate-50 dark:bg-slate-900/90 border-t border-slate-200 dark:border-slate-800 flex justify-between items-center text-xs font-bold text-foreground z-10">
                <Button type="button" size="sm" variant="outline" className="h-7 text-xs font-bold border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 rounded-lg gap-1" onClick={addLineItem}>
                  <Plus className="size-3.5" /> Add New Item Row
                </Button>
                <div className="flex gap-4 items-center text-xs">
                  <span>Gross Wt: <strong className="text-foreground">{lineItems.reduce((s, i) => s + (Number(i.grossWeight) || 0), 0).toFixed(3)} g</strong></span>
                  <span>Fine Wt: <strong className="text-blue-600 dark:text-blue-400 font-black">{totalSalesFineGold.toFixed(3)} g</strong></span>
                  <span>Items Subtotal: <strong className="text-emerald-700 dark:text-emerald-400 font-black text-sm">{inr(subtotal)}</strong></span>
                </div>
              </div>
            </div>

            {/* Bottom Section: Payment Settlement & Executive Billing Summary */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 shrink-0 text-xs">
              {/* Card 1: Payment Received & Metal Jama Dock */}
              <div className="lg:col-span-7 bg-emerald-50/60 dark:bg-emerald-950/20 p-2.5 rounded-xl border border-emerald-200/80 dark:border-emerald-800/60 space-y-2 shadow-2xs flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="flex items-center justify-between border-b border-emerald-200 dark:border-emerald-800/60 pb-1.5 gap-1">
                    {/* Switcher Tabs for Cash/Bank vs Metal Payment */}
                    <div className="flex items-center gap-1 bg-white/80 dark:bg-slate-900/80 p-0.5 rounded-lg border border-emerald-200 dark:border-emerald-800">
                      <button
                        type="button"
                        onClick={() => setPaymentCollectionMode("CASH_ONLINE")}
                        className={`text-[10px] px-2 py-0.5 font-black rounded-md transition-all flex items-center gap-1 ${paymentCollectionMode === "CASH_ONLINE"
                            ? "bg-emerald-600 text-white shadow-2xs"
                            : "text-emerald-900 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950"
                          }`}
                      >
                        <CreditCard className="size-3" /> Amount (₹)
                        {totalPaid > 0 && (
                          <span className="ml-1 text-[9px] px-1 py-0.2 bg-emerald-700 text-white rounded font-mono font-bold">
                            {inr(totalPaid)}
                          </span>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => setPaymentCollectionMode("METAL")}
                        className={`text-[10px] px-2 py-0.5 font-black rounded-md transition-all flex items-center gap-1 ${paymentCollectionMode === "METAL"
                            ? "bg-amber-600 text-white shadow-2xs"
                            : "text-amber-900 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950"
                          }`}
                      >
                        <Sparkles className="size-3" /> Metal Jama (g)
                        {(previouslyPaidMetalFine > 0 || calcMetalPayFine > 0) && (
                          <span className="ml-1 text-[9px] px-1 py-0.2 bg-amber-700 text-white rounded font-mono font-bold">
                            +{(previouslyPaidMetalFine + calcMetalPayFine).toFixed(3)}g
                          </span>
                        )}
                      </button>
                    </div>

                    <div className="flex items-center gap-1">
                      {paymentCollectionMode === "CASH_ONLINE" ? (
                        <>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-5 text-[10px] px-1.5 font-bold border-emerald-300 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/50"
                            onClick={() => {
                              if (grandTotal > 0) {
                                setCashAmountInput(String(grandTotal));
                                setOnlineAmountInput("0");
                              } else {
                                const remainingFineDue = Math.max(0, (totalSalesFineGold - totalReturnFineGold) - previouslyPaidMetalFine);
                                const rate = Number(todayMetalRate) > 0 ? Number(todayMetalRate) : 7200;
                                if (!todayMetalRate) setTodayMetalRate(String(rate));
                                setCashAmountInput(String(Math.round(remainingFineDue * rate)));
                                setOnlineAmountInput("0");
                              }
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
                              setCashAmountInput("0");
                              setOnlineAmountInput("0");
                              setTodayMetalRate("");
                            }}
                          >
                            Clear
                          </Button>
                        </>
                      ) : (
                        <>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-5 text-[10px] px-1.5 font-bold border-amber-300 text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/50"
                            onClick={() => {
                              const touch = Number(metalPayTouch) || 100;
                              const wstg = Number(metalPayWstg) || 0;
                              const effectiveTouch = (touch + wstg) / 100 || 1;
                              const remainingFineDue = Math.max(0, (totalSalesFineGold - totalReturnFineGold) - previouslyPaidMetalFine - (Number(todayMetalRate) > 0 ? cashConvertedMetalFine : 0));
                              const neededGross = Number((remainingFineDue / effectiveTouch).toFixed(3));
                              setMetalPayGross(neededGross > 0 ? neededGross.toFixed(3) : "");
                            }}
                          >
                            Pay Full Metal
                          </Button>
                          {calcMetalPayFine > 0 && (
                            <Button
                              type="button"
                              size="sm"
                              className="h-5 text-[10px] px-1.5 font-black bg-amber-600 hover:bg-amber-700 text-white rounded cursor-pointer"
                              onClick={handleSaveMetalJamaEntry}
                            >
                              + Save Jama
                            </Button>
                          )}
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-5 text-[10px] px-1.5 font-bold text-muted-foreground hover:bg-amber-100 dark:hover:bg-amber-900/50"
                            onClick={() => {
                              setMetalPayGross("");
                              setMetalPayRate("");
                              setMetalPayRemarks("");
                              setMetalPayTouch("100.00");
                              setMetalPayWstg("0.00");
                            }}
                          >
                            Clear
                          </Button>
                        </>
                      )}
                      <Button
                        type="button"
                        size="sm"
                        className="h-5.5 text-[10px] px-2.5 font-black bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg shadow-2xs gap-1 ml-1 cursor-pointer transition-transform active:scale-95"
                        onClick={
                          paymentCollectionMode === "CASH_ONLINE" && cashConvertedMetalFine > 0 && Number(todayMetalRate) > 0
                            ? handleSaveAmountPaymentEntry
                            : paymentCollectionMode === "METAL" && calcMetalPayFine > 0
                            ? handleSaveMetalJamaEntry
                            : handleSaveWholesaleBill
                        }
                        title={
                          (paymentCollectionMode === "CASH_ONLINE" && cashConvertedMetalFine > 0 && Number(todayMetalRate) > 0) ||
                          (paymentCollectionMode === "METAL" && calcMetalPayFine > 0)
                            ? "Save Jama Entry to Bill"
                            : "Save Invoice"
                        }
                      >
                        <CheckCircle2 className="size-3" /> Save
                      </Button>
                    </div>
                  </div>

                  {/* Show list of recorded metal receipts on this bill across both tabs */}
                  {metalRcptList && metalRcptList.length > 0 && (
                    <div className="p-1.5 bg-amber-50/90 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/80 rounded-lg space-y-1">
                      <div className="flex items-center justify-between text-[10px] font-bold text-amber-900 dark:text-amber-200">
                        <span>Recorded Metal Jama ({previouslyPaidMetalFine.toFixed(3)}g):</span>
                        <span className="text-[9px] text-amber-700 dark:text-amber-300 font-normal">{metalRcptList.length} Receipt(s) Saved</span>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {metalRcptList.map((mr, idx) => {
                          const fine = Number(mr.fineWeight || mr.fineGold || mr.fine || 0) || Number(((Number(mr.grossWeight || mr.netWeight || 0) * Number(mr.touch || 100)) / 100).toFixed(3));
                          return (
                            <div key={idx} className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-amber-300 text-[10px] font-bold text-amber-900 dark:text-amber-100 shadow-2xs">
                              <span>
                                #{idx + 1}: +{fine.toFixed(3)}g {mr.metalType || "Gold"}
                                {mr.isConvertedFromCash
                                  ? ` (₹${Number(mr.amount || 0).toLocaleString("en-IN")}${mr.rate ? ` @ ₹${Number(mr.rate).toLocaleString("en-IN")}/g` : ""})`
                                  : (mr.rate ? ` (@ ₹${Number(mr.rate).toLocaleString("en-IN")}/g)` : "")}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setMetalRcptList((prev) => prev.filter((_, i) => i !== idx));
                                  toast.info(`Removed ${fine.toFixed(3)}g metal receipt`);
                                }}
                                className="text-rose-500 hover:text-rose-700 font-black ml-0.5 hover:bg-rose-50 dark:hover:bg-rose-950/60 rounded px-1 cursor-pointer"
                                title="Remove this metal receipt"
                              >
                                ×
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {paymentCollectionMode === "CASH_ONLINE" ? (
                    <div className="space-y-1.5">
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <Label className="text-[10px] font-bold text-emerald-950 dark:text-emerald-200 flex items-center justify-between">
                            <span>Cash Payment</span>
                          </Label>
                          <div className="relative mt-0.5">
                            <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[11px] text-emerald-700 dark:text-emerald-400 font-bold">₹</span>
                            <Input
                              type="number"
                              value={cashAmountInput === "0" ? "" : cashAmountInput}
                              onChange={(e) => setCashAmountInput(e.target.value)}
                              className={`h-7 text-xs text-right font-extrabold pl-5 bg-white dark:bg-slate-950 rounded-lg ${totalPaid > grandTotal && grandTotal > 0
                                  ? "border-2 border-rose-500 text-rose-600 focus-visible:ring-rose-500"
                                  : "border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-100"
                                }`}
                              placeholder="0"
                            />
                          </div>
                        </div>

                        <div>
                          <div className="flex justify-between items-center">
                            <Label className="text-[10px] font-bold text-emerald-950 dark:text-emerald-200">Online/Bank</Label>
                            <select
                              value={onlineType}
                              onChange={(e) => setOnlineType(e.target.value)}
                              className="text-[9px] font-bold bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-800 rounded px-1 py-0.2 text-emerald-900 dark:text-emerald-200 cursor-pointer"
                            >
                              <option value="UPI">UPI</option>
                              <option value="GPay">GPay/PhonePe</option>
                              <option value="Bank">Bank/NEFT</option>
                              <option value="Card">Card/POS</option>
                              <option value="Cheque">Cheque</option>
                            </select>
                          </div>
                          <div className="relative mt-0.5">
                            <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[11px] text-emerald-700 dark:text-emerald-400 font-bold">₹</span>
                            <Input
                              type="number"
                              value={onlineAmountInput === "0" ? "" : onlineAmountInput}
                              onChange={(e) => setOnlineAmountInput(e.target.value)}
                              className={`h-7 text-xs text-right font-extrabold pl-5 bg-white dark:bg-slate-950 rounded-lg ${totalPaid > grandTotal && grandTotal > 0
                                  ? "border-2 border-rose-500 text-rose-600 focus-visible:ring-rose-500"
                                  : "border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-100"
                                }`}
                              placeholder="0"
                            />
                          </div>
                        </div>
                      </div>

                      {/* Today's Metal Rate to convert Cash into Metal Weight / Metal Jama */}
                      <div className="grid grid-cols-12 gap-1.5 items-center pt-0.5">
                        <div className="col-span-5">
                          <Label className="text-[9px] font-bold text-emerald-950 dark:text-emerald-200 flex items-center gap-1">
                            <Sparkles className="size-2.5 text-amber-600" />
                            <span>Today Rate (₹/g)</span>
                          </Label>
                          <div className="relative mt-0.5">
                            <span className="absolute left-1.5 top-1/2 -translate-y-1/2 text-[10px] text-emerald-700 dark:text-emerald-400 font-bold">₹</span>
                            <Input
                              type="number"
                              value={todayMetalRate}
                              onChange={(e) => setTodayMetalRate(e.target.value)}
                              className="h-7 text-xs text-right font-extrabold pl-4 bg-white dark:bg-slate-950 border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-100 rounded-lg"
                              placeholder="e.g. 7200"
                            />
                          </div>
                        </div>
                        <div className="col-span-7 flex flex-col justify-end">
                          <Label className="text-[9px] font-bold text-emerald-950 dark:text-emerald-200">Metal Type</Label>
                          <div className="flex items-center gap-1 mt-0.5">
                            <select
                              value={todayMetalType}
                              onChange={(e) => setTodayMetalType(e.target.value as "Gold" | "Silver")}
                              className="h-7 text-[10px] font-bold bg-white dark:bg-slate-950 border border-emerald-300 dark:border-emerald-800 rounded-lg px-2 text-emerald-900 dark:text-emerald-200 cursor-pointer shrink-0"
                            >
                              <option value="Gold">Gold</option>
                              <option value="Silver">Silver</option>
                            </select>
                            {cashConvertedMetalFine > 0 ? (
                              <div className="flex-1 px-1.5 py-0.5 bg-emerald-100/90 dark:bg-emerald-900/60 border border-emerald-300 dark:border-emerald-700 rounded-lg text-[10px] font-extrabold text-emerald-950 dark:text-emerald-100 flex items-center justify-between truncate">
                                <span className="truncate">Jama:</span>
                                <span className="font-mono font-black text-emerald-800 dark:text-emerald-200 ml-1">
                                  +{cashConvertedMetalFine.toFixed(3)}g
                                </span>
                              </div>
                            ) : (
                              <span className="text-[9px] text-emerald-700/80 dark:text-emerald-300/80 font-medium italic pl-0.5 truncate">
                                (Rate converts cash to metal wt)
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {cashConvertedMetalFine > 0 && Number(todayMetalRate) > 0 && (
                        <div className="px-2 py-1.5 bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-700 rounded-lg flex items-center justify-between text-[10.5px]">
                          <div className="flex flex-col">
                            <span className="font-extrabold text-amber-900 dark:text-amber-200 flex items-center gap-1">
                              <Sparkles className="size-3 text-amber-600" /> Cash Converted to Metal:
                            </span>
                            <span className="font-mono font-black text-amber-950 dark:text-amber-100 text-[10px]">
                              ₹{totalPaid} @ ₹{todayMetalRate}/g = <span className="text-emerald-700 dark:text-emerald-300 font-black">+{cashConvertedMetalFine.toFixed(3)}g Fine Jama</span>
                            </span>
                          </div>
                          <Button
                            type="button"
                            size="sm"
                            onClick={handleSaveAmountPaymentEntry}
                            className="h-6 text-[10px] px-2.5 font-black bg-amber-600 hover:bg-amber-700 text-white rounded-md cursor-pointer shadow-xs flex items-center gap-1 transition-transform active:scale-95"
                          >
                            <Plus className="size-3" /> Add Jama to Bill
                          </Button>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <div className="grid grid-cols-4 gap-1.5">
                        <div>
                          <Label className="text-[9px] font-bold text-amber-950 dark:text-amber-200">Metal</Label>
                          <select
                            value={metalPayType}
                            onChange={(e) => setMetalPayType(e.target.value as "Gold" | "Silver")}
                            className="w-full h-7 text-[10px] font-bold bg-white dark:bg-slate-950 border border-amber-300 dark:border-amber-800 rounded-lg px-1 text-amber-900 dark:text-amber-200"
                          >
                            <option value="Gold">Gold</option>
                            <option value="Silver">Silver</option>
                          </select>
                        </div>
                        <div>
                          <Label className="text-[9px] font-bold text-amber-950 dark:text-amber-200">Gross Wt</Label>
                          <Input
                            type="number"
                            step="0.001"
                            value={metalPayGross}
                            onChange={(e) => setMetalPayGross(e.target.value)}
                            className="h-7 text-xs text-right font-bold bg-white dark:bg-slate-950 border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-100 px-1.5"
                            placeholder="0.000"
                          />
                        </div>
                        <div>
                          <Label className="text-[9px] font-bold text-amber-950 dark:text-amber-200">Touch %</Label>
                          <Input
                            type="number"
                            step="0.01"
                            value={metalPayTouch}
                            onChange={(e) => setMetalPayTouch(e.target.value)}
                            className="h-7 text-xs text-right font-bold bg-white dark:bg-slate-950 border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-100 px-1.5"
                            placeholder="100"
                          />
                        </div>
                        <div>
                          <Label className="text-[9px] font-bold text-amber-950 dark:text-amber-200">Wstg %</Label>
                          <Input
                            type="number"
                            step="0.01"
                            value={metalPayWstg}
                            onChange={(e) => setMetalPayWstg(e.target.value)}
                            className="h-7 text-xs text-right font-bold bg-white dark:bg-slate-950 border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-100 px-1.5"
                            placeholder="0"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-12 gap-1.5 items-center">
                        <div className="col-span-4">
                          <Label className="text-[9px] font-bold text-amber-950 dark:text-amber-200">Rate (₹/g)</Label>
                          <Input
                            type="number"
                            value={metalPayRate}
                            onChange={(e) => setMetalPayRate(e.target.value)}
                            className="h-7 text-xs text-right font-bold bg-white dark:bg-slate-950 border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-100 px-1.5"
                            placeholder="Optional"
                          />
                        </div>
                        <div className="col-span-8">
                          <Label className="text-[9px] font-bold text-amber-950 dark:text-amber-200">Remarks</Label>
                          <Input
                            value={metalPayRemarks}
                            onChange={(e) => setMetalPayRemarks(e.target.value)}
                            className="h-7 text-[11px] font-medium bg-white dark:bg-slate-950 border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-100 px-2"
                            placeholder="e.g. 24K Pure Lagdi / Coin"
                          />
                        </div>
                      </div>

                      {calcMetalPayFine > 0 && (
                        <div className="px-2 py-1.5 bg-amber-100/90 dark:bg-amber-950/70 border border-amber-300 dark:border-amber-700 rounded-lg flex items-center justify-between text-[10.5px]">
                          <div className="flex flex-col">
                            <span className="font-extrabold text-amber-950 dark:text-amber-200">
                              New Metal Jama: +{calcMetalPayFine.toFixed(3)}g {metalPayType} Fine
                            </span>
                            {Number(metalPayRate) > 0 && (
                              <span className="text-[9.5px] text-amber-700 dark:text-amber-300 font-semibold">
                                Valued @ {inr(calcMetalPayFine * Number(metalPayRate))}
                              </span>
                            )}
                          </div>
                          <Button
                            type="button"
                            size="sm"
                            onClick={handleSaveMetalJamaEntry}
                            className="h-6 text-[10px] px-2.5 font-black bg-amber-600 hover:bg-amber-700 text-white rounded-md cursor-pointer shadow-xs flex items-center gap-1 transition-transform active:scale-95"
                          >
                            <Plus className="size-3" /> Add Jama to Bill
                          </Button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Over-payment warning banner */}
                  {((totalPaid > grandTotal && grandTotal > 0) || (grandTotal === 0 && Number(todayMetalRate) > 0 && cashConvertedMetalFine > (totalSalesFineGold - totalReturnFineGold + 0.005) && totalSalesFineGold > 0)) && paymentCollectionMode === "CASH_ONLINE" && (
                    <div className="bg-rose-100 dark:bg-rose-950/80 border border-rose-300 dark:border-rose-800 rounded-lg p-1.5 text-[10px] font-bold text-rose-700 dark:text-rose-300 flex items-center gap-1.5 animate-pulse">
                      <AlertCircle className="size-3.5 shrink-0 text-rose-600" />
                      <span>
                        {grandTotal > 0
                          ? `Check the amount! Payment (${inr(totalPaid)}) cannot exceed Net Total (${inr(grandTotal)}).`
                          : `Check the amount! Converted metal (${cashConvertedMetalFine.toFixed(3)}g) exceeds Net Metal Due (${(totalSalesFineGold - totalReturnFineGold).toFixed(3)}g).`}
                      </span>
                    </div>
                  )}
                </div>

                {/* Live Payment Summary & Status Badge with Direct Save Button */}
                <div className="pt-1.5 border-t border-emerald-200 dark:border-emerald-800/60 flex items-center justify-between text-[11px] gap-2">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-muted-foreground font-semibold">Total Paid:</span>
                    <strong className="text-emerald-700 dark:text-emerald-400 font-black">
                      {inr(totalPaid)}
                      {totalMetalPaidFine > 0 && (
                        <span className="text-amber-600 dark:text-amber-400 font-bold ml-1">
                          + {totalMetalPaidFine.toFixed(3)}g
                          {cashConvertedMetalFine > 0 && Number(todayMetalRate) > 0 && (
                            <span className="text-[9px] font-normal text-muted-foreground ml-1">
                              (from cash @ ₹{todayMetalRate}/g)
                            </span>
                          )}
                          {previouslyPaidMetalFine > 0 && calcMetalPayFine > 0 && (
                            <span className="text-[9px] font-normal text-muted-foreground ml-1">
                              ({previouslyPaidMetalFine.toFixed(3)}g prev + {calcMetalPayFine.toFixed(3)}g new)
                            </span>
                          )}
                        </span>
                      )}
                    </strong>
                    <span className="text-muted-foreground font-semibold ml-2">Due:</span>
                    <strong className={`font-black ${grandTotal > 0 ? (balanceDue > 0 ? "text-rose-600 dark:text-rose-400" : "text-emerald-600 dark:text-emerald-400") : "text-amber-700 dark:text-amber-400 font-mono"}`}>
                      {grandTotal > 0 ? inr(Math.max(0, balanceDue)) : `${Math.max(0, (totalSalesFineGold - totalReturnFineGold) - totalMetalPaidFine).toFixed(3)}g Fine Due`}
                    </strong>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    className="h-6.5 text-xs px-3.5 font-black bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg shadow-sm gap-1.5 cursor-pointer shrink-0 transition-transform active:scale-95"
                    onClick={handleSaveWholesaleBill}
                  >
                    <CheckCircle2 className="size-3.5" /> Save Invoice
                  </Button>
                </div>
              </div>

              {/* Card 2: Financial Summary & Net Balance Breakdown */}
              <div className="lg:col-span-5 bg-slate-50/80 dark:bg-slate-900/60 p-2.5 rounded-xl border border-slate-200/80 dark:border-slate-800 space-y-2 shadow-2xs flex flex-col justify-between">
                <div className="space-y-2">
                  {/* Party Khata status banner */}
                  {formParty && (
                    <div className="p-1.5 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg flex items-center justify-between text-[11px]">
                      <span className="text-muted-foreground font-semibold">Party Khata:</span>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-800 dark:text-slate-200">
                          {inr(selectedCustomerKhata.cashAmount)}
                          <span className="text-muted-foreground font-normal"> · </span>
                          <span className="text-amber-600 dark:text-amber-400 font-semibold">{selectedCustomerKhata.goldFine.toFixed(3)}g Fine</span>
                        </span>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={handleOpenBhaavKaatModal}
                          className="h-5 text-[10px] px-1.5 font-bold border-indigo-300 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 rounded gap-1 shadow-2xs"
                        >
                          <Sparkles className="size-2.5 text-indigo-600" /> Bhav Kaat
                        </Button>
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-3 gap-1.5 text-center">
                    <div className="bg-white dark:bg-slate-950 p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 shadow-2xs">
                      <span className="text-[9px] text-muted-foreground font-semibold block uppercase tracking-wider">Gross Wt</span>
                      <span className="text-xs font-black text-foreground">{totalSalesGrossWt.toFixed(3)} g</span>
                    </div>
                    <div className="bg-white dark:bg-slate-950 p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 shadow-2xs">
                      <span className="text-[9px] text-blue-600 dark:text-blue-400 font-semibold block uppercase tracking-wider">Fine Gold</span>
                      <span className="text-xs font-black text-blue-600 dark:text-blue-400 font-mono">{totalSalesFineGold.toFixed(3)} g</span>
                    </div>
                    <div className="bg-white dark:bg-slate-950 p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 shadow-2xs">
                      <span className="text-[9px] text-muted-foreground font-semibold block uppercase tracking-wider">Invoice Total</span>
                      <span className="text-xs font-black text-foreground">{grandTotal > 0 ? inr(grandTotal) : `${totalSalesFineGold.toFixed(3)}g Fine`}</span>
                    </div>
                  </div>
                </div>

                {/* Grand Net Balance Card */}
                <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 p-2.5 rounded-xl border border-slate-700/80 text-white shadow-sm flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-[9px] uppercase font-black tracking-widest text-amber-400 flex items-center gap-1">
                      <BadgeDollarSign className="size-3 text-amber-400" />
                      Net Settlement
                    </div>
                    <div className="text-[9px] text-slate-300 font-normal mt-0.5">
                      Invoice + Ledger
                    </div>
                  </div>

                  <div className="flex items-center gap-3 text-right">
                    <div>
                      <span className="text-[9px] uppercase font-bold text-slate-400 block tracking-wider">Metal Due</span>
                      <span className="text-xs font-black text-amber-300 font-mono">
                        {netSettlementGoldDue.toFixed(3)} g
                      </span>
                    </div>
                    <div className="border-l border-slate-700 pl-3">
                      <span className="text-[9px] uppercase font-bold text-slate-400 block tracking-wider">Amount Due</span>
                      <span className="text-base font-black text-emerald-400">
                        {grandTotal > 0 || selectedCustomerKhata.cashAmount !== 0 || netSettlementCashDue !== 0 ? inr(netSettlementCashDue) : "₹0.00 (Metal Only)"}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            {/* Bottom Toolbar Buttons */}
            <div className="sticky bottom-0 bg-white/95 dark:bg-slate-950/95 backdrop-blur-md pt-2.5 pb-1 border-t border-slate-200 dark:border-slate-800 mt-3 flex flex-wrap items-center justify-between gap-2 z-20 shadow-md">
              <div className="text-[11px] text-muted-foreground font-medium flex items-center gap-1.5">
                <span className="size-1.5 rounded-full bg-emerald-500 inline-block"></span>
                <span>Keyboard: <b>Tab</b> to advance cells, <b>Ins</b> or <b>Enter</b> to add new item row</span>
              </div>
              <div className="flex items-center gap-2">
                <Button type="button" variant="ghost" size="sm" className="h-8 text-xs font-semibold rounded-lg" onClick={() => { setIsFormOpen(false); resetFormFields(); }}>
                  Cancel
                </Button>
                <Button type="button" variant="outline" size="sm" className="h-8 text-xs font-bold border-slate-200 dark:border-slate-700 gap-1.5 rounded-lg" onClick={handleOpenForm}>
                  <Plus className="size-3.5" /> New Bill
                </Button>
                <Button type="button" variant="outline" size="sm" className="h-8 text-xs font-bold border-emerald-300 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950 gap-1.5 rounded-lg" onClick={() => handleDownloadPdf(getCurrentFormBill())}>
                  <Download className="size-3.5" /> Download PDF
                </Button>
                <Button type="button" variant="outline" size="sm" className="h-8 text-xs font-bold border-slate-200 dark:border-slate-700 gap-1.5 rounded-lg" onClick={() => handlePrintInvoice(getCurrentFormBill())}>
                  <Printer className="size-3.5" /> Print Invoice
                </Button>
                <Button type="submit" size="sm" className="h-8 text-xs font-black bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5 rounded-lg shadow-sm px-4">
                  <CheckCircle2 className="size-4" /> {editingInvoiceId ? "Update Invoice" : "Save Invoice"}
                </Button>
              </div>
            </div>          </form>
        </DialogContent>
      </Dialog>

      {/* QUICK CREATE CUSTOMER MODAL DIALOG */}
      <Dialog open={isQuickCustomerOpen} onOpenChange={setIsQuickCustomerOpen}>
        <DialogContent className="sm:max-w-md border-amber-300 shadow-2xl">
          <form onSubmit={handleSaveQuickCustomer}>
            <DialogHeader className="border-b border-border pb-2.5">
              <DialogTitle className="flex items-center gap-2 text-base font-bold text-amber-900 dark:text-amber-300">
                <UserPlus className="size-4 text-amber-600" />
                Quick Create Customer / Party Account
              </DialogTitle>
              <DialogDescription className="text-xs">
                Register a new customer profile. It will automatically save to MongoDB Atlas and select for billing.
              </DialogDescription>
            </DialogHeader>

            <div className="grid gap-3 py-3 text-xs">
              <div className="grid gap-1.5">
                <Label htmlFor="qc-name" className="font-semibold text-foreground">
                  Customer / Firm Name <span className="text-amber-500 font-bold">*</span>
                </Label>
                <Input
                  id="qc-name"
                  placeholder="e.g. Mahavir Jewellers"
                  value={newCustName}
                  onChange={(e) => setNewCustName(e.target.value)}
                  className="bg-background font-semibold"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="grid gap-1.5">
                  <Label htmlFor="qc-city" className="font-semibold text-foreground">
                    City / Location <span className="text-amber-500 font-bold">*</span>
                  </Label>
                  <Input
                    id="qc-city"
                    placeholder="e.g. Surat"
                    value={newCustCity}
                    onChange={(e) => setNewCustCity(e.target.value)}
                    className="bg-background"
                    required
                  />
                </div>

                <div className="grid gap-1.5">
                  <Label htmlFor="qc-contact" className="text-muted-foreground">Contact Person</Label>
                  <Input
                    id="qc-contact"
                    placeholder="Owner Name"
                    value={newCustContactPerson}
                    onChange={(e) => setNewCustContactPerson(e.target.value)}
                    className="bg-background"
                  />
                </div>
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="qc-phone" className="text-muted-foreground">Phone Number</Label>
                <Input
                  id="qc-phone"
                  placeholder="98250XXXXX"
                  value={newCustPhone}
                  onChange={(e) => setNewCustPhone(e.target.value)}
                  className="bg-background"
                />
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="qc-addr" className="text-muted-foreground">Registered Address</Label>
                <Input
                  id="qc-addr"
                  placeholder="Street / Market Address"
                  value={newCustAddress}
                  onChange={(e) => setNewCustAddress(e.target.value)}
                  className="bg-background"
                />
              </div>
            </div>

            <DialogFooter className="border-t border-border pt-2.5">
              <Button type="button" variant="outline" size="sm" onClick={() => setIsQuickCustomerOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" className="gap-1.5 font-semibold bg-amber-600 hover:bg-amber-700 text-white shadow-xs">
                <UserPlus className="size-3.5" /> Save & Select Customer
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* OLD GOLD VALUE CALCULATOR HELPER DIALOG */}
      <Dialog open={isOldGoldCalcOpen} onOpenChange={setIsOldGoldCalcOpen}>
        <DialogContent className="sm:max-w-xs border-amber-300 shadow-2xl">
          <DialogHeader className="border-b border-border pb-2.5">
            <DialogTitle className="flex items-center gap-2 text-sm font-bold text-amber-900 dark:text-amber-300">
              <Calculator className="size-4 text-amber-600" />
              Old Gold Valuation Calculator
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-3 py-2 text-xs">
            <div className="grid gap-1">
              <Label className="font-semibold text-foreground">Old Gold Weight (g)</Label>
              <Input
                type="number"
                step="0.001"
                placeholder="0.000"
                value={calcOldGoldWt}
                onChange={(e) => setCalcOldGoldWt(e.target.value)}
                className="bg-background font-mono"
              />
            </div>

            <div className="grid gap-1">
              <Label className="font-semibold text-foreground">Purity / Touch (%)</Label>
              <Input
                type="number"
                step="0.1"
                placeholder="91.6"
                value={calcOldGoldTouch}
                onChange={(e) => setCalcOldGoldTouch(e.target.value)}
                className="bg-background font-mono"
              />
            </div>

            <div className="grid gap-1">
              <Label className="font-semibold text-foreground">Buying Gold Rate (₹/g)</Label>
              <Input
                type="number"
                placeholder="8800"
                value={calcOldGoldRate}
                onChange={(e) => setCalcOldGoldRate(e.target.value)}
                className="bg-background font-mono"
              />
            </div>

            <div className="p-3 rounded-lg bg-amber-100/90 dark:bg-amber-950/60 font-extrabold flex justify-between items-center text-xs border border-amber-300">
              <span className="text-amber-950 dark:text-amber-200">Calculated Valuation:</span>
              <span className="num text-sm text-amber-950 dark:text-amber-100 font-black">
                {inr(Math.round(((Number(calcOldGoldWt) || 0) * (Number(calcOldGoldTouch) || 91.6) / 100) * (Number(calcOldGoldRate) || 8800)))}
              </span>
            </div>

            <Button
              type="button"
              className="w-full bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs h-9 shadow-xs"
              onClick={() => {
                const calculatedVal = Math.round(((Number(calcOldGoldWt) || 0) * (Number(calcOldGoldTouch) || 91.6) / 100) * (Number(calcOldGoldRate) || 8800));
                setOldGoldInput(String(calculatedVal));
                setIsOldGoldCalcOpen(false);
                toast.success(`Applied Old Gold value ${inr(calculatedVal)} to bill`);
              }}
            >
              Apply Value to Bill
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* DEDICATED VIEW BILL MODAL DIALOG (Clean Direct Invoice Paper View) */}
      <Dialog open={isViewModalOpen} onOpenChange={setIsViewModalOpen}>
        <DialogContent className="sm:max-w-[860px] w-[96vw] max-h-[96vh] p-2.5 sm:p-4 border-slate-700/80 shadow-2xl overflow-y-auto bg-slate-900/95 text-slate-900 rounded-2xl flex flex-col items-center">
          {/* Top Floating Action Bar */}
          <div className="w-full max-w-[820px] flex items-center justify-between bg-slate-900 text-white px-3 py-2 rounded-xl border border-slate-800 shrink-0 mb-2">
            <div className="flex items-center gap-2">
              <div className="flex size-7 items-center justify-center rounded-md bg-amber-500 text-slate-950 font-bold text-xs shadow-2xs">
                <FileText className="size-3.5" />
              </div>
              <span className="font-extrabold text-xs tracking-wider text-white">INVOICE #{activeBill.billNo}</span>
              <Badge variant="outline" className="border-amber-400/50 text-amber-300 bg-amber-950/80 text-[9px] font-bold px-1.5 py-0.2">
                BIS 916
              </Badge>
            </div>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                className="h-7 text-[11px] gap-1 bg-slate-800 text-emerald-400 border-slate-700 hover:bg-slate-700 font-bold px-2.5"
                onClick={() => handleWhatsAppShare(activeBill)}
              >
                <Share2 className="size-3" /> WhatsApp
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="h-7 text-[11px] gap-1 bg-amber-500/10 text-amber-300 border-amber-500/30 hover:bg-amber-500/20 font-bold px-2.5"
                onClick={() => handleEditInvoice(activeBill)}
              >
                <Pencil className="size-3" /> Edit
              </Button>
              <Button
                size="sm"
                className="h-7 text-[11px] gap-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-3 shadow-xs"
                onClick={() => handleDownloadPdf(activeBill)}
              >
                <Download className="size-3" /> Download PDF
              </Button>
              <Button
                size="sm"
                className="h-7 text-[11px] gap-1 bg-amber-600 hover:bg-amber-700 text-white font-bold px-3 shadow-xs"
                onClick={() => handlePrintInvoice(activeBill)}
              >
                <Printer className="size-3" /> Print
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="h-7 text-[11px] gap-1 bg-rose-500/20 text-rose-300 border-rose-500/40 hover:bg-rose-500/30 font-bold px-2.5"
                onClick={() => setIsViewModalOpen(false)}
              >
                <X className="size-3.5" /> Close
              </Button>
            </div>
          </div>

          {/* Modernized Wholesale Invoice Sheet (with Logo, Owner Details, Terms & Conditions & Signatory) */}
          <div
            id="printable-invoice"
            className="w-full max-w-[850px] bg-white text-slate-950 p-6 shadow-2xl border border-slate-900 text-xs leading-normal space-y-4 rounded-xl font-sans"
          >
            {/* Header: Showroom Logo, Owner Details & Invoice Meta */}
            <div className="flex flex-col sm:flex-row justify-between items-start pb-3 border-b-2 border-slate-900 gap-4">
              <div className="flex items-center gap-3">
                <div className="size-14 rounded-lg bg-black border border-slate-900 flex items-center justify-center shrink-0 overflow-hidden p-0.5">
                  <img
                    src="/logo.png"
                    alt="JEWELLARIEFY ERP Logo"
                    className="size-full object-contain rounded-md"
                    onError={(e) => {
                      (e.target as HTMLElement).style.display = "none";
                    }}
                  />
                  <FileText className="size-7 text-amber-700 hidden" />
                </div>
                <div>
                  <h1 className="font-black text-lg tracking-tight text-slate-950 uppercase font-serif leading-tight">
                    ANKIT JEWELLERS
                  </h1>
                  <p className="text-[10px] font-bold text-amber-800 uppercase tracking-wider">
                    Govt. Approved BIS Hallmarked Jewellery Manufacturers & Wholesaler
                  </p>
                  <p className="text-[10px] text-slate-600 font-semibold mt-0.5">
                    301-E Block A, Panchratna
                    30, Nagarchi Bakhal, Indore
                  </p>
                  <p className="text-[10px] text-slate-950 font-bold mt-0.5">
                    Prop: <span className="font-extrabold text-slate-900">Ankit & Co.</span> · Phone: <span className="font-mono text-slate-800">+91 95161 66101</span>
                  </p>
                </div>
              </div>

              <div className="text-left sm:text-right space-y-1 shrink-0">
                <div className="inline-block bg-slate-900 text-amber-400 font-black px-3 py-1 text-[11px] tracking-widest uppercase rounded shadow-2xs">
                  WHOLESALE INVOICE
                </div>
                <div className="text-[11px] font-extrabold text-slate-900 font-mono pt-1">
                  Bill No: <span className="text-slate-950 font-black">{activeBill.billNo || "INV-0001"}</span>
                </div>
                <div className="text-[10.5px] font-bold text-slate-700 font-mono">
                  Date: {activeBill.date || new Date().toLocaleDateString("en-CA")}
                </div>
              </div>
            </div>

            {/* Billed To Customer Banner with Snapshot Data */}
            {(() => {
              const cSnap = activeBill.customerSnapshot || {};
              const partyDisplayName = cSnap.name || activeBill.partyName || activeBill.party || "HIMANSHU";
              const partyCode = cSnap.code || activeBill.customerCode || "";
              const partyPhone = cSnap.phone || cSnap.mobile || activeBill.phone || "";
              const partyAddress = cSnap.address || activeBill.address || "";
              const partyCity = cSnap.city || activeBill.city || "";
              const partyState = cSnap.state || activeBill.state || "";
              const partyGstin = cSnap.gstin || activeBill.gstin || "";
              const partyPan = cSnap.pan || activeBill.pan || "";
              const partyType = cSnap.type || activeBill.customerType || "";
              const partyGroup = cSnap.group || activeBill.customerGroup || "";

              return (
                <div className="bg-slate-50 border border-slate-900 rounded-md p-2.5 text-xs text-slate-900">
                  <div className="flex flex-col sm:flex-row justify-between items-start gap-2">
                    <div className="space-y-0.5">
                      <div className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider">BILLED TO:</div>
                      <div className="font-black text-slate-950 text-sm uppercase tracking-wide">
                        {partyDisplayName}
                      </div>
                      {partyCode && (
                        <div className="text-[10.5px] font-mono text-slate-700 font-bold">
                          Customer Code: <span className="font-extrabold text-slate-900">{partyCode}</span>
                        </div>
                      )}
                      {partyAddress && (
                        <div className="text-[10.5px] text-slate-700 font-medium">
                          Address: {partyAddress}{partyCity ? `, ${partyCity}` : ""}{partyState ? ` (${partyState})` : ""}
                        </div>
                      )}
                    </div>
                    <div className="text-left sm:text-right space-y-0.5 text-[10.5px]">
                      {partyPhone && (
                        <div><span className="text-slate-500 font-semibold">Mobile / Phone: </span><span className="font-bold font-mono text-slate-950">{partyPhone}</span></div>
                      )}
                      {partyGstin && (
                        <div><span className="text-slate-500 font-semibold">GSTIN: </span><span className="font-black font-mono text-slate-900">{partyGstin}</span></div>
                      )}
                      {partyPan && (
                        <div><span className="text-slate-500 font-semibold">PAN: </span><span className="font-black font-mono text-slate-900">{partyPan}</span></div>
                      )}
                      {(partyType || partyGroup) && (
                        <div className="text-slate-600 font-semibold">
                          {partyType ? `Type: ${partyType}` : ""}{partyType && partyGroup ? " · " : ""}{partyGroup ? `Group: ${partyGroup}` : ""}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* 11-Column Traditional Wholesale Item Table */}
            <div className="border border-slate-900 overflow-hidden rounded-md">
              <table className="w-full border-collapse text-xs text-left">
                <thead>
                  <tr className="bg-slate-900 text-white font-bold border-b border-slate-900 text-[11px]">
                    <th className="border-r border-slate-700 p-1.5 text-center w-[25%]">Description</th>
                    <th className="border-r border-slate-700 p-1.5 text-center w-[7%]">Stamp</th>
                    <th className="border-r border-slate-700 p-1.5 text-right w-[8%]">G. Wt.</th>
                    <th className="border-r border-slate-700 p-1.5 text-right w-[8%]">Less Wt.</th>
                    <th className="border-r border-slate-700 p-1.5 text-right w-[8%]">Net Wt.</th>
                    <th className="border-r border-slate-700 p-1.5 text-right w-[7%]">Tunch</th>
                    <th className="border-r border-slate-700 p-1.5 text-right w-[6%]">Wstg</th>
                    <th className="border-r border-slate-700 p-1.5 text-center w-[5%]">Pcs</th>
                    <th className="border-r border-slate-700 p-1.5 text-right w-[7%]">Labour</th>
                    <th className="border-r border-slate-700 p-1.5 text-right w-[10%] text-amber-400">Gold</th>
                    <th className="p-1.5 text-right w-[9%] text-amber-400">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-300 font-medium text-[11px]">
                  {activeBill.items.map((item, idx) => {
                    const typePrefix = item.type || "S";
                    const desc = item.description || item.itemName || "Jewellery Item";
                    const stamp = item.stamp || "22K";
                    const pcs = Number(item.pieces ?? 1);
                    const gross = Number(item.grossWeight || item.netWt || 0);
                    const less = Number(item.lessWeight || 0);
                    const net = Number(item.netWt ?? 0);
                    const touch = Number(item.touch || 92.0);
                    const wastage = Number(item.wstg || (item as any).wastage || 0);
                    const labour = Number(item.labour || 0);
                    const effectiveTouch = touch + wastage;
                    const fineGold = Number(item.fineGold) || Number((net * (effectiveTouch / 100)).toFixed(3));
                    let amt = Number(item.amount || (item as any).total || 0);
                    if (amt === 0 && Number(item.rate || 0) > 0) {
                      amt = Math.round((fineGold || net) * Number(item.rate) + labour);
                    }
                    if (amt === 0 && Number(activeBill.total || 0) > 0 && activeBill.items.length === 1) {
                      amt = Number(activeBill.total);
                    }

                    return (
                      <tr key={item.id || idx} className="hover:bg-slate-50 font-normal text-slate-900">
                        <td className="border-r border-slate-900 p-1.5 font-normal">
                          <span className="mr-2 font-normal">{typePrefix}</span>
                          {desc}
                        </td>
                        <td className="border-r border-slate-900 p-1.5 text-center font-normal">{stamp}</td>
                        <td className="border-r border-slate-900 p-1.5 text-right font-normal">{gross > 0 ? gross.toFixed(3) : "—"}</td>
                        <td className="border-r border-slate-900 p-1.5 text-right font-normal">{less > 0 ? less.toFixed(3) : "—"}</td>
                        <td className="border-r border-slate-900 p-1.5 text-right font-normal">{net > 0 ? net.toFixed(3) : "—"}</td>
                        <td className="border-r border-slate-900 p-1.5 text-right font-normal">{touch > 0 ? touch.toFixed(2) : "—"}</td>
                        <td className="border-r border-slate-900 p-1.5 text-right font-normal">{wastage > 0 ? wastage.toFixed(2) : "—"}</td>
                        <td className="border-r border-slate-900 p-1.5 text-center font-normal">{pcs > 0 ? pcs : "1"}</td>
                        <td className="border-r border-slate-900 p-1.5 text-right font-normal">{labour > 0 ? labour.toFixed(2) : "—"}</td>
                        <td className="border-r border-slate-900 p-1.5 text-right font-normal">{fineGold > 0 ? fineGold.toFixed(3) : "—"}</td>
                        <td className="p-1.5 text-right font-normal">{amt > 0 ? amt.toFixed(2) : "0.00"}</td>
                      </tr>
                    );
                  })}

                  {/* Summary & Settlement Rows */}
                  {(() => {
                    const totalPcs = activeBill.items.reduce((s, i) => s + (Number(i.pieces) || 1), 0);
                    const totalGross = activeBill.items.reduce((s, i) => s + (Number(i.grossWeight) || Number(i.netWt) || 0), 0);
                    const totalLess = activeBill.items.reduce((s, i) => s + (Number(i.lessWeight) || 0), 0);
                    const totalNet = activeBill.items.reduce((s, i) => s + (Number(i.netWt) || 0), 0);
                    const totalFine = activeBill.items.reduce((s, i) => {
                      const net = Number(i.netWt || 0);
                      const eff = (Number(i.touch) || 92.0) + (Number(i.wstg || (i as any).wastage) || 0);
                      return s + (Number(i.fineGold) || Number((net * (eff / 100)).toFixed(3)));
                    }, 0);
                    const totalLabour = activeBill.items.reduce((s, i) => s + (Number(i.labour) || 0), 0);
                    const totalItemAmount = activeBill.items.reduce((s, i) => {
                      let a = Number(i.amount || (i as any).total || 0);
                      if (a === 0 && Number(i.rate || 0) > 0) {
                        const net = Number(i.netWt || 0);
                        const eff = (Number(i.touch) || 92.0) + (Number(i.wstg || (i as any).wastage) || 0);
                        const fine = Number(i.fineGold) || Number((net * (eff / 100)).toFixed(3));
                        a = Math.round((fine || net) * Number(i.rate) + (Number(i.labour) || 0));
                      }
                      return s + a;
                    }, 0);

                    const subtotalAmt = Number(activeBill.subtotal ?? activeBill.taxable ?? (totalItemAmount > 0 ? totalItemAmount : activeBill.total ?? 0));
                    const discountAmt = Number(activeBill.discount || 0);
                    const oldGoldAmt = Number(activeBill.oldGold || 0);
                    const roundOffAmt = Number(activeBill.roundOff || 0);
                    const grandTotalAmt = Number(activeBill.total !== undefined && activeBill.total !== null ? activeBill.total : Math.max(0, subtotalAmt - discountAmt - oldGoldAmt + roundOffAmt));
                    const cashAmt = Number(activeBill.cashAmount || 0);
                    const onlineAmt = Number(activeBill.onlineAmount || 0);
                    const onlineType = activeBill.onlineType || "UPI";
                    const paidAmt = cashAmt + onlineAmt;
                    const balanceDueAmt = activeBill.balanceDue !== undefined && activeBill.balanceDue !== null ? Number(activeBill.balanceDue) : Math.max(0, grandTotalAmt - paidAmt);

                    // Check real settlements
                    const metalReceipts = (activeBill['metalReceipts'] && Array.isArray(activeBill['metalReceipts'])) ? activeBill['metalReceipts'] : [];
                    const goldBhavs = (activeBill['goldBhavs'] && Array.isArray(activeBill['goldBhavs'])) ? activeBill['goldBhavs'] : [];
                    const settlements = (activeBill['settlements'] && Array.isArray(activeBill['settlements'])) ? activeBill['settlements'] : [];

                    const totalMetalPaidFine = metalReceipts.reduce((sum: number, mr: any) => {
                      return sum + (Number(mr.fineGold || mr.fineWeight || mr.fine || 0) || (Number(mr.grossWeight || mr.grossWt || mr.netWeight || mr.netWt || 0) * (Number(mr.touch || mr.tunch || 100) / 100)));
                    }, 0);
                    const metalFineDue = Math.max(0, totalFine - totalMetalPaidFine);
                    const isFullySettled = grandTotalAmt > 0 ? balanceDueAmt <= 0 : metalFineDue <= 0.0005;
                    const isPartiallyPaid = grandTotalAmt > 0 ? (paidAmt > 0 && balanceDueAmt > 0) : (totalMetalPaidFine > 0 && metalFineDue > 0.0005);

                    // Customer Ledger Running Balance Snapshot extraction
                    const balSnap = activeBill.customerBalanceSnapshot || {};
                    const prevGold = balSnap.previousGold !== undefined ? Number(balSnap.previousGold) : Number(activeBill.previousBalGold || 0);
                    const prevCash = balSnap.previousCash !== undefined ? Number(balSnap.previousCash) : Number(activeBill.previousBalCash || 0);
                    const closeGold = balSnap.closingGold !== undefined ? Number(balSnap.closingGold) : (prevGold + metalFineDue);
                    const closeCash = balSnap.closingCash !== undefined ? Number(balSnap.closingCash) : (prevCash + balanceDueAmt);

                    return (
                      <>
                        {/* 1. Items Total Row */}
                        <tr className="font-extrabold border-t-2 border-b-2 border-slate-900 bg-slate-100/90 text-slate-950">
                          <td colSpan={2} className="border-r border-slate-900 p-1.5 uppercase text-[10px] font-black">TOTAL</td>
                          <td className="border-r border-slate-900 p-1.5 text-right font-mono">{totalGross > 0 ? totalGross.toFixed(3) : "—"}</td>
                          <td className="border-r border-slate-900 p-1.5 text-right font-mono">{totalLess > 0 ? totalLess.toFixed(3) : "—"}</td>
                          <td className="border-r border-slate-900 p-1.5 text-right font-mono font-black">{totalNet > 0 ? totalNet.toFixed(3) : "—"}</td>
                          <td className="border-r border-slate-900 p-1.5"></td>
                          <td className="border-r border-slate-900 p-1.5"></td>
                          <td className="border-r border-slate-900 p-1.5 text-center font-mono">{totalPcs > 0 ? totalPcs : "1"}</td>
                          <td className="border-r border-slate-900 p-1.5 text-right font-mono">{totalLabour > 0 ? totalLabour.toFixed(2) : "—"}</td>
                          <td className="border-r border-slate-900 p-1.5 text-right font-mono text-amber-900 font-black">G {totalFine.toFixed(3)}</td>
                          <td className="p-1.5 text-right font-mono font-black">{totalItemAmount > 0 ? totalItemAmount.toFixed(2) : (grandTotalAmt > 0 ? grandTotalAmt.toFixed(2) : "0.00")}</td>
                        </tr>

                        {/* 2. Running Customer Khata Entries */}
                        {/* 2a. Metal Receipts (MR) */}
                        {metalReceipts.map((mr: any, mIdx: number) => {
                          const netW = Number(mr.netWeight || mr.netWt || mr.grossWeight || mr.grossWt || 0);
                          const tch = Number(mr.touch || mr.tunch || 100);
                          const fine = Number(mr.fineGold || mr.fineWeight || mr.fine || 0) || Number((netW * (tch / 100)).toFixed(3));
                          const mrAmt = Number(mr.amount || 0);
                          const mrDesc = getMetalReceiptDescription(mr);
                          return (
                            <tr key={`mr-${mIdx}`} className="font-normal text-slate-900 bg-amber-50/50">
                              <td colSpan={2} className="border-r border-slate-900 p-1.5 font-bold">
                                <span className="font-black text-amber-900 mr-2">MR</span>
                                {mrDesc}
                              </td>
                              <td className="border-r border-slate-900 p-1.5 text-right font-mono text-slate-400">{Number(mr.grossWeight || mr.grossWt || 0) > 0 ? Number(mr.grossWeight || mr.grossWt).toFixed(3) : "—"}</td>
                              <td className="border-r border-slate-900 p-1.5"></td>
                              <td className="border-r border-slate-900 p-1.5 text-right font-mono font-bold text-amber-900">-{netW.toFixed(3)}</td>
                              <td className="border-r border-slate-900 p-1.5 text-right font-mono font-bold">{tch.toFixed(2)}</td>
                              <td className="border-r border-slate-900 p-1.5"></td>
                              <td className="border-r border-slate-900 p-1.5"></td>
                              <td className="border-r border-slate-900 p-1.5"></td>
                              <td className="border-r border-slate-900 p-1.5 text-right font-mono text-amber-900 font-black">-{fine.toFixed(3)}</td>
                              <td className="p-1.5 text-right font-mono font-bold text-rose-700">{mrAmt > 0 ? `-${mrAmt.toFixed(2)}` : "—"}</td>
                            </tr>
                          );
                        })}

                        {/* 2b. Cash / Bank Receipts (RECEIPT) */}
                        {paidAmt > 0 && (
                          <tr className="font-normal text-slate-900 bg-emerald-50/60">
                            <td colSpan={9} className="border-r border-slate-900 p-1.5 font-bold">
                              <span className="font-black text-emerald-900 mr-2">RECEIPT</span>
                              {cashAmt > 0 ? `Cash (${activeBill.partyName || activeBill.party || "Party"})` : ""}{onlineAmt > 0 ? ` ${onlineType} (${activeBill.partyName || activeBill.party || "Party"})` : ""}
                            </td>
                            <td className="border-r border-slate-900 p-1.5 text-right font-mono text-slate-400">—</td>
                            <td className="p-1.5 text-right font-mono font-black text-emerald-700">-{paidAmt.toFixed(2)}</td>
                          </tr>
                        )}

                        {/* 2c. Bhav Kaat / Rate Cut (S.GOLD BHAV) */}
                        {goldBhavs.map((gb: any, gIdx: number) => {
                          const gbRate = Number(gb.rate || 0);
                          const gbAmt = Number(gb.amount || gb.value || 0);
                          const rateText = (gbAmt > 0 && gbRate > 0)
                            ? `(₹${gbAmt.toLocaleString("en-IN")} @ ₹${gbRate.toLocaleString("en-IN")}/g)`
                            : gbRate > 0
                            ? `@ ₹${gbRate.toLocaleString("en-IN")}/g`
                            : (gb.rate ? `@ ${gb.rate}` : "");
                          return (
                            <tr key={`gb-${gIdx}`} className="font-normal text-slate-900 bg-blue-50/50">
                              <td colSpan={9} className="border-r border-slate-900 p-1.5 font-bold">
                                <span className="font-black text-blue-900 mr-2">S.GOLD BHAV</span>
                                {rateText} {gb.party || activeBill.partyName || activeBill.party || ""}
                              </td>
                              <td className="border-r border-slate-900 p-1.5 text-right font-mono text-amber-900 font-black">-{Number(gb.fineGold || gb.fine || 0).toFixed(3)}</td>
                              <td className="p-1.5 text-right font-mono font-black text-blue-700">+{Number(gb.amount || gb.value || 0).toFixed(2)}</td>
                            </tr>
                          );
                        })}

                        {/* 2d. Other settlements */}
                        {settlements.map((s: any, sIdx: number) => (
                          <tr key={`s-${sIdx}`} className="font-normal text-slate-900 bg-slate-50">
                            <td colSpan={2} className="border-r border-slate-900 p-1.5 font-normal">{s.description || s.name || "Settlement"}</td>
                            <td className="border-r border-slate-900 p-1.5 text-right font-mono">{s.grossWt ? Number(s.grossWt).toFixed(3) : "—"}</td>
                            <td className="border-r border-slate-900 p-1.5"></td>
                            <td className="border-r border-slate-900 p-1.5 text-right font-mono">{s.netWt ? Number(s.netWt).toFixed(3) : "—"}</td>
                            <td className="border-r border-slate-900 p-1.5 text-right font-mono">{s.tunch ? Number(s.tunch).toFixed(2) : "—"}</td>
                            <td className="border-r border-slate-900 p-1.5"></td>
                            <td className="border-r border-slate-900 p-1.5"></td>
                            <td className="border-r border-slate-900 p-1.5"></td>
                            <td className="border-r border-slate-900 p-1.5 text-right font-mono">{s.goldFine ? Number(s.goldFine).toFixed(3) : "—"}</td>
                            <td className="p-1.5 text-right font-mono">{s.amount ? Number(s.amount).toFixed(2) : "—"}</td>
                          </tr>
                        ))}

                        {/* 2e. Previous Ledger Balance (LB Bal.) */}
                        <tr className="font-bold text-slate-900 bg-slate-100/70 border-t border-slate-900">
                          <td colSpan={9} className="border-r border-slate-900 p-1.5">
                            <span className="font-black text-slate-950 mr-2">LB</span>
                            Bal. [Previous Ledger Balance]
                          </td>
                          <td className="border-r border-slate-900 p-1.5 text-right font-mono font-black text-slate-950">{prevGold.toFixed(3)}</td>
                          <td className="p-1.5 text-right font-mono font-bold text-slate-800">{prevCash !== 0 ? (prevCash > 0 ? `+${prevCash.toFixed(2)}` : `-${Math.abs(prevCash).toFixed(2)}`) : "—"}</td>
                        </tr>

                        {/* 2f. Customer Closing Balance (Cl. Balance) */}
                        <tr className="font-black border-t-2 border-b-2 border-slate-900 bg-slate-900 text-white">
                          <td colSpan={9} className="border-r border-slate-700 p-2 text-left uppercase tracking-wider text-xs font-black">
                            Cl. Balance
                          </td>
                          <td className="border-r border-slate-700 p-2 text-right font-mono text-amber-400 font-black text-sm">
                            {closeGold.toFixed(3)} {closeGold > 0 ? "Dr." : closeGold < 0 ? "Cr." : ""}
                          </td>
                          <td className="p-2 text-right font-mono text-amber-400 font-black text-sm">
                            {closeCash !== 0 ? `₹${Math.abs(closeCash).toFixed(2)} ${closeCash > 0 ? "Dr." : "Cr."}` : "Nil"}
                          </td>
                        </tr>

                        {/* 3. Discount / Old Gold Adjustments (if any) */}
                        {discountAmt > 0 && (
                          <tr className="font-medium text-slate-800 bg-rose-50/40">
                            <td colSpan={10} className="border-r border-slate-900 p-1.5 text-right text-[10.5px] font-bold">Less Discount (-)</td>
                            <td className="p-1.5 text-right font-mono text-rose-700 font-bold">-{discountAmt.toFixed(2)}</td>
                          </tr>
                        )}
                        {oldGoldAmt > 0 && (
                          <tr className="font-medium text-slate-800 bg-rose-50/40">
                            <td colSpan={10} className="border-r border-slate-900 p-1.5 text-right text-[10.5px] font-bold">Less Old Gold Return (-)</td>
                            <td className="p-1.5 text-right font-mono text-rose-700 font-bold">-{oldGoldAmt.toFixed(2)}</td>
                          </tr>
                        )}
                        {roundOffAmt !== 0 && (
                          <tr className="font-medium text-slate-800">
                            <td colSpan={10} className="border-r border-slate-900 p-1.5 text-right text-[10.5px] font-bold">Round Off (±)</td>
                            <td className="p-1.5 text-right font-mono font-bold">{roundOffAmt > 0 ? `+${roundOffAmt.toFixed(2)}` : roundOffAmt.toFixed(2)}</td>
                          </tr>
                        )}
                      </>
                    );
                  })()}
                </tbody>
              </table>
            </div>

            {/* 3-Box Financial Summary Cards */}
            {(() => {
              const totalFine = activeBill.items.reduce((s, i) => {
                const net = Number(i.netWt || 0);
                const eff = (Number(i.touch) || 92.0) + (Number(i.wstg || (i as any).wastage) || 0);
                return s + (Number(i.fineGold) || Number((net * (eff / 100)).toFixed(3)));
              }, 0);
              const totalItemAmt = activeBill.items.reduce((s, i) => s + (Number(i.amount || (i as any).total || 0)), 0);
              const subtotalAmt = Number(activeBill.subtotal ?? activeBill.taxable ?? (totalItemAmt > 0 ? totalItemAmt : activeBill.total ?? 0));
              const discountAmt = Number(activeBill.discount || 0);
              const oldGoldAmt = Number(activeBill.oldGold || 0);
              const roundOffAmt = Number(activeBill.roundOff || 0);
              const grandTotalAmt = Number(activeBill.total !== undefined && activeBill.total !== null ? activeBill.total : Math.max(0, subtotalAmt - discountAmt - oldGoldAmt + roundOffAmt));
              const cashAmt = Number(activeBill.cashAmount || 0);
              const onlineAmt = Number(activeBill.onlineAmount || 0);
              const onlineType = activeBill.onlineType || "UPI";
              const paidAmt = cashAmt + onlineAmt;
              const balanceDueAmt = activeBill.balanceDue !== undefined && activeBill.balanceDue !== null ? Number(activeBill.balanceDue) : Math.max(0, grandTotalAmt - paidAmt);

              const metalReceipts = (activeBill['metalReceipts'] && Array.isArray(activeBill['metalReceipts'])) ? activeBill['metalReceipts'] : [];
              const totalMetalPaidFine = metalReceipts.reduce((sum: number, mr: any) => {
                return sum + (Number(mr.fineGold || mr.fineWeight || mr.fine || 0) || (Number(mr.grossWeight || mr.grossWt || mr.netWeight || mr.netWt || 0) * (Number(mr.touch || mr.tunch || 100) / 100)));
              }, 0);
              const metalFineDue = Math.max(0, totalFine - totalMetalPaidFine);

              const balSnap = activeBill.customerBalanceSnapshot || {};
              const prevGold = balSnap.previousGold !== undefined ? Number(balSnap.previousGold) : Number(activeBill.previousBalGold || 0);
              const prevCash = balSnap.previousCash !== undefined ? Number(balSnap.previousCash) : Number(activeBill.previousBalCash || 0);
              const closeGold = balSnap.closingGold !== undefined ? Number(balSnap.closingGold) : (prevGold + metalFineDue);
              const closeCash = balSnap.closingCash !== undefined ? Number(balSnap.closingCash) : (prevCash + balanceDueAmt);

              return (
                <div className="space-y-2.5">
                  {/* 1. Current Invoice KPI Summary Table */}
                  <div className="border border-slate-900 rounded overflow-hidden shadow-2xs">
                    <table className="w-full text-center border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-100 border-b border-slate-900 text-[10px] font-bold uppercase tracking-wider">
                          <th className="p-2 border-r border-slate-900 text-slate-700 w-1/3">
                            {grandTotalAmt > 0 ? "Invoice Amount" : "Invoice Pure Fine"}
                          </th>
                          <th className="p-2 border-r border-slate-900 text-emerald-800 w-1/3">
                            Amount / Metal Paid
                          </th>
                          <th className={`p-2 w-1/3 ${balanceDueAmt > 0 ? "text-rose-800" : (grandTotalAmt === 0 && totalFine > 0) ? (metalFineDue > 0.0005 ? "text-amber-800" : "text-emerald-800") : "text-emerald-800"}`}>
                            {grandTotalAmt === 0 && totalFine > 0 ? (metalFineDue <= 0.0005 ? "Invoice Metal Settled" : "Invoice Metal Due") : "Invoice Balance Due"}
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <td className="p-2.5 border-r border-slate-900 bg-white">
                            <div className="text-base font-black text-slate-950 font-mono">
                              {grandTotalAmt > 0 ? `₹${grandTotalAmt.toFixed(2)}` : `${totalFine.toFixed(3)}g`}
                            </div>
                            <div className="text-[10px] text-amber-800 font-bold font-mono mt-0.5">
                              Fine: {totalFine.toFixed(3)}g
                            </div>
                          </td>
                          <td className="p-2.5 border-r border-slate-900 bg-emerald-50/40">
                            <div className="text-base font-black text-emerald-700 font-mono">
                              {paidAmt > 0 && totalMetalPaidFine > 0 ? `₹${paidAmt.toFixed(2)} + ${totalMetalPaidFine.toFixed(3)}g` : paidAmt > 0 ? `₹${paidAmt.toFixed(2)}` : totalMetalPaidFine > 0 ? `${totalMetalPaidFine.toFixed(3)}g Fine` : "₹0.00"}
                            </div>
                            <div className="text-[10px] text-emerald-700 font-medium mt-0.5">
                              {cashAmt > 0 && onlineAmt > 0 ? `Cash: ₹${cashAmt} · ${onlineType}: ₹${onlineAmt}` : cashAmt > 0 ? `Cash Paid` : onlineAmt > 0 ? `${onlineType} Paid` : totalMetalPaidFine > 0 ? "Metal Paid (Jama)" : "₹0 Paid"}
                            </div>
                          </td>
                          <td className={`p-2.5 ${balanceDueAmt > 0 ? "bg-rose-50/60" : (grandTotalAmt === 0 && totalFine > 0) ? (metalFineDue > 0.0005 ? "bg-amber-50/60" : "bg-emerald-50/60") : "bg-emerald-50/60"}`}>
                            <div className={`text-base font-black font-mono ${balanceDueAmt > 0 ? "text-rose-700" : (grandTotalAmt === 0 && totalFine > 0) ? (metalFineDue > 0.0005 ? "text-amber-700" : "text-emerald-700") : "text-emerald-700"}`}>
                              {grandTotalAmt === 0 && totalFine > 0 ? (metalFineDue <= 0.0005 ? "0.000 g" : `${metalFineDue.toFixed(3)} g`) : `₹${balanceDueAmt.toFixed(2)}`}
                            </div>
                            <div className={`text-[10px] font-extrabold uppercase tracking-wide mt-0.5 ${balanceDueAmt > 0 ? "text-rose-600" : (grandTotalAmt === 0 && totalFine > 0) ? (metalFineDue > 0.0005 ? "text-amber-600" : "text-emerald-600") : "text-emerald-600"}`}>
                              {balanceDueAmt > 0 ? "● Pending Payment" : (grandTotalAmt === 0 && totalFine > 0) ? (metalFineDue <= 0.0005 ? "✓ Paid in Full" : `● Metal Due (${metalFineDue.toFixed(3)}g)`) : "✓ Paid in Full"}
                            </div>
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  {/* 2. Customer Account Statement (Running Balance) Table */}
                  <div className="border-2 border-amber-400/80 rounded-lg overflow-hidden bg-white shadow-2xs">
                    <div className="flex justify-between items-center bg-amber-50 px-3 py-1.5 border-b border-amber-300">
                      <span className="font-extrabold text-amber-950 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                        <span className="size-2 rounded-full bg-amber-600 inline-block"></span>
                        CUSTOMER ACCOUNT STATEMENT (RUNNING BALANCE)
                      </span>
                      <span className="text-[10px] font-bold text-amber-900 bg-amber-200/80 px-2 py-0.5 rounded font-mono">
                        Ledger Position
                      </span>
                    </div>

                    <table className="w-full text-center border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-50 border-b border-amber-200 text-[10px] font-bold uppercase">
                          <th className="p-2 border-r border-amber-200 text-slate-600 w-1/4">1. Previous Balance</th>
                          <th className="p-2 border-r border-amber-200 text-blue-700 w-1/4">2. Current Invoice (+)</th>
                          <th className="p-2 border-r border-amber-200 text-emerald-700 w-1/4">3. Receipts / Bhav (-)</th>
                          <th className="p-2 text-amber-950 bg-amber-100/70 font-black w-1/4">4. Closing Balance (=)</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <td className="p-2.5 border-r border-amber-200 bg-white">
                            <div className="font-mono font-black text-xs text-slate-900">
                              {prevGold.toFixed(3)} g Fine
                            </div>
                            <div className="text-[10px] font-bold text-slate-600 font-mono mt-0.5">
                              ₹{prevCash.toFixed(2)}
                            </div>
                          </td>
                          <td className="p-2.5 border-r border-amber-200 bg-blue-50/30">
                            <div className="font-mono font-black text-xs text-blue-700">
                              +{totalFine.toFixed(3)} g Fine
                            </div>
                            <div className="text-[10px] font-bold text-blue-600 font-mono mt-0.5">
                              +₹{grandTotalAmt.toFixed(2)}
                            </div>
                          </td>
                          <td className="p-2.5 border-r border-amber-200 bg-emerald-50/30">
                            <div className="font-mono font-black text-xs text-emerald-700">
                              -{totalMetalPaidFine.toFixed(3)} g Fine
                            </div>
                            <div className="text-[10px] font-bold text-emerald-600 font-mono mt-0.5">
                              -₹{paidAmt.toFixed(2)}
                            </div>
                          </td>
                          <td className="p-2.5 bg-gradient-to-br from-amber-600 to-amber-700 text-white">
                            <div className="font-mono font-black text-sm text-white">
                              {closeGold.toFixed(3)} g
                            </div>
                            <div className="text-[10px] font-bold text-amber-100 mt-0.5">
                              {closeGold > 0 ? "Gold Lena (Dr)" : closeGold < 0 ? "Gold Jama (Cr)" : "Gold Nil"} · {closeCash !== 0 ? `₹${Math.abs(closeCash).toFixed(2)} ${closeCash > 0 ? "Dr" : "Cr"}` : "₹0"}
                            </div>
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })()}


            {/* Terms & Conditions + Authorized Signatory Box */}
            <div className="pt-2 border-t border-slate-300 space-y-2">
              <div className="flex flex-col sm:flex-row justify-between items-end gap-4">
                <div className="space-y-0.5 text-[9.5px] text-slate-600 font-medium leading-tight max-w-[550px]">
                  <p className="font-extrabold text-slate-950 uppercase tracking-wider text-[9.5px] mb-1">
                    TERMS & CONDITIONS:
                  </p>
                  <p>1. Goods once sold will not be taken back without original tax invoice.</p>
                  <p>2. 100% BIS 916 Hallmarked Gold & Jewellery Authenticity Guarantee.</p>
                  <p>3. Making charges non-refundable on product exchanges.</p>
                  <p>4. Subject to Rajkot (Gujarat) jurisdiction only.</p>
                </div>

                <div className="text-center space-y-8 min-w-[160px]">
                  <p className="font-extrabold text-[10px] text-slate-900 uppercase">For ANKIT JEWELLERS</p>
                  <div className="border-t border-slate-900 pt-0.5 text-[9.5px] font-bold text-slate-800">
                    Authorized Signatory
                  </div>
                </div>
              </div>
            </div>

            {/* Page Footer */}
            <div className="flex justify-between items-center text-xs font-bold pt-1 border-t border-slate-200">
              <span className="text-[10px] text-slate-500 italic">Thank you for your business! Ankit Jewellers — B2B Jewellery Manufacturers.</span>
            </div>

            {/* Bottom Card Footer Actions (Close & Print) */}
            <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2 shrink-0">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsViewModalOpen(false)}
                className="h-8 px-4 text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-300 rounded-lg shadow-2xs"
              >
                <X className="size-3.5 mr-1" /> Close Invoice
              </Button>
              <Button
                size="sm"
                onClick={() => handleDownloadPdf(activeBill)}
                className="h-8 px-4 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs rounded-lg gap-1.5"
              >
                <Download className="size-3.5" /> Download PDF
              </Button>
              <Button
                size="sm"
                onClick={() => handlePrintInvoice(activeBill)}
                className="h-8 px-5 text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white shadow-xs rounded-lg gap-1.5"
              >
                <Printer className="size-3.5" /> Print Bill
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* BHAAV KAAT (GOLD / SILVER RATE CUT / FIX RATE) MODAL DIALOG */}
      <Dialog open={isBhaavKaatOpen} onOpenChange={setIsBhaavKaatOpen}>
        <DialogContent className="sm:max-w-xl border-indigo-500/50 shadow-2xl rounded-2xl p-6">
          <DialogHeader className="border-b border-border/80 pb-3">
            <DialogTitle className="flex items-center gap-2 text-indigo-700 dark:text-indigo-400 font-extrabold text-lg">
              <Sparkles className="size-5" /> Bhaav Kaat (Gold Rate Cut / Fix Rate) — Voucher
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Lock metal rates, convert metal balance to cash, or convert cash outstanding into pure fine gold / silver khata directly from invoice.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveBhaavKaatVoucher} className="space-y-4 pt-2">
            {/* PARTY ACTIVE KHATA STATUS */}
            <div className="bg-indigo-50/60 dark:bg-indigo-950/30 p-3 rounded-xl border border-indigo-200/80 dark:border-indigo-800/80 space-y-2">
              <div className="flex justify-between items-center text-xs">
                <span className="font-extrabold uppercase tracking-wider text-indigo-900 dark:text-indigo-200">
                  Customer / Party Name:
                </span>
                <strong className="text-foreground font-black text-sm">{formParty || "Selected Customer"}</strong>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs pt-1 border-t border-indigo-200/60 dark:border-indigo-800/60">
                <div className="bg-white/80 dark:bg-slate-900/80 p-2 rounded-lg border border-indigo-100 dark:border-indigo-900/50">
                  <span className="text-[10px] text-muted-foreground font-bold block uppercase">Current Balance:</span>
                  <div className="font-extrabold text-foreground mt-0.5">
                    Cash <span className="font-black text-emerald-700 dark:text-emerald-400">{inr(selectedCustomerKhata.cashAmount)}</span>
                  </div>
                  <div className="text-amber-700 dark:text-amber-400 font-black text-[11px]">
                    Fine Gold {selectedCustomerKhata.goldFine.toFixed(3)} g
                  </div>
                </div>

                <div className="bg-indigo-100/50 dark:bg-indigo-900/30 p-2 rounded-lg border border-indigo-200 dark:border-indigo-800">
                  <span className="text-[10px] text-indigo-900 dark:text-indigo-300 font-bold block uppercase">After Voucher Posting:</span>
                  <div className="font-black text-foreground mt-0.5">
                    {bhaavConversionType === "CashToGold" ? (
                      <>
                        Cash <span className="text-emerald-700 dark:text-emerald-400">{inr(Math.max(0, selectedCustomerKhata.cashAmount - (Number(bhaavCashAmount) || 0)))}</span>
                      </>
                    ) : (
                      <>
                        Cash <span className="text-emerald-700 dark:text-emerald-400">{inr(selectedCustomerKhata.cashAmount + (Number(bhaavFineWeight) * Number(bhaavRatePerGram) || 0))}</span>
                      </>
                    )}
                  </div>
                  <div className="text-amber-700 dark:text-amber-400 font-black text-[11px]">
                    {bhaavConversionType === "CashToGold" ? (
                      <>Fine Gold {(selectedCustomerKhata.goldFine + (Number(bhaavFineWeight) || 0)).toFixed(3)} g</>
                    ) : (
                      <>Fine Gold {Math.max(0, selectedCustomerKhata.goldFine - (Number(bhaavFineWeight) || 0)).toFixed(3)} g</>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* CONVERSION CONTROLS */}
            <div className="space-y-3">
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
                    <SelectTrigger className="bg-background font-bold text-xs h-9">
                      <SelectValue placeholder="Select Metal" />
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
                      const r = Number(bhaavRatePerGram) || 7200;
                      if (v === "CashToGold") {
                        const curCash = selectedCustomerKhata.cashAmount;
                        if (curCash > 0 && !bhaavCashAmount) {
                          setBhaavCashAmount(String(curCash));
                          setBhaavFineWeight((curCash / r).toFixed(3));
                        }
                      } else {
                        const curGold = selectedCustomerKhata.goldFine;
                        if (curGold > 0 && !bhaavFineWeight) {
                          setBhaavFineWeight(String(curGold));
                          setBhaavCashAmount((curGold * r).toFixed(2));
                        }
                      }
                    }}
                  >
                    <SelectTrigger className="bg-background font-bold text-xs h-9 w-full min-w-0 truncate text-left">
                      <SelectValue className="truncate" />
                    </SelectTrigger>
                    <SelectContent className="max-w-[380px] sm:max-w-[440px]">
                      <SelectItem value="CashToGold">
                        Cash → Gold (Convert Cash Due to Fine Gold)
                      </SelectItem>
                      <SelectItem value="GoldToCash">
                        Gold → Cash (Fix Fine Gold Balance to Cash / Dr)
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* DIRECTION BANNER */}
              <div className="p-2.5 rounded-lg bg-muted/70 border border-border/80 text-[11px] leading-snug">
                {bhaavConversionType === "CashToGold" ? (
                  <p className="text-indigo-900 dark:text-indigo-200">
                    💡 <strong>Cash → Gold:</strong> Party Cash Balance Due will be settled and converted into a <strong>Fine {bhaavMetalType} Receivable (Debit / Dr)</strong>.
                  </p>
                ) : (
                  <p className="text-amber-900 dark:text-amber-200">
                    💡 <strong>Gold → Cash:</strong> Party Fine {bhaavMetalType} Balance will be locked at current metal rate and converted into a <strong>Cash Receivable (Debit / Dr)</strong>.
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
    </div>
  );
}
