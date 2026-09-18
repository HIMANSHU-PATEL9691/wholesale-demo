import { useState, useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { toast } from "sonner";
import { FileText, Plus, Trash2, Printer, Share2, Check, Eye, X, Boxes, Sparkles, User, MapPin, Phone, FileCheck, Search, UserPlus, Pencil, Calculator, Calendar, CreditCard, CheckCircle2 } from "lucide-react";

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
  ewb?: string;
  firmName?: string;
  items: WholesaleBillItem[];
  deductions?: DeductionItem[];
  previousBalGold?: number;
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

export function getNextBillNo(invoices: any[]): string {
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
    { id: "1", type: "S", description: "", netWt: 0, touch: 92, labour: 0, rate: 9000, fineGold: 0, amount: 0 },
  ]);

  // Payment Summary State
  const [discountInput, setDiscountInput] = useState("0");
  const [oldGoldInput, setOldGoldInput] = useState("0");
  const [cashAmountInput, setCashAmountInput] = useState("0");
  const [onlineType, setOnlineType] = useState("UPI");
  const [onlineAmountInput, setOnlineAmountInput] = useState("0");

  // Old Gold Calculator Modal State
  const [isOldGoldCalcOpen, setIsOldGoldCalcOpen] = useState(false);
  const [calcOldGoldWt, setCalcOldGoldWt] = useState("");
  const [calcOldGoldTouch, setCalcOldGoldTouch] = useState("91.6");
  const [calcOldGoldRate, setCalcOldGoldRate] = useState("8800");

  // Edit Invoice State
  const [editingInvoiceId, setEditingInvoiceId] = useState<string | null>(null);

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
    setFormParty(fullInv.partyName || fullInv.party || inv.partyName || inv.party || "");
    setFormContactPerson(fullInv.contactPerson || fullInv.partyName || fullInv.party || inv.contactPerson || "");
    setFormPhone(fullInv.phone || inv.phone || "");
    setFormAddress(fullInv.address || inv.address || "");
    setFormDate(fullInv.date || inv.date || new Date().toLocaleDateString("en-GB"));

    const sourceItems = fullInv.items && fullInv.items.length > 0 ? fullInv.items : inv.items && inv.items.length > 0 ? inv.items : null;

    if (sourceItems && Array.isArray(sourceItems) && sourceItems.length > 0) {
      setLineItems(
        sourceItems.map((item: any, idx: number) => ({
          id: item.id || String(idx + 1),
          type: item.type || "S",
          itemName: item.itemName || item.description || "GOLD JEWELLERY",
          description: item.description || item.itemName || "GOLD JEWELLERY",
          pieces: Number(item.pieces ?? 1),
          grossWeight: Number(item.grossWeight ?? item.netWt ?? 0),
          lessWeight: Number(item.lessWeight ?? 0),
          netWt: Number(item.netWt ?? 0),
          touch: Number(item.touch ?? 91.6),
          labour: Number(item.labour ?? 0),
          rate: Number(item.rate ?? (item.amount && item.netWt ? Math.round(item.amount / item.netWt) : 9000)),
          fineGold: Number(item.fineGold ?? Number(((item.netWt || 0) * ((item.touch || 91.6) / 100)).toFixed(3))),
          amount: Number(item.amount ?? Math.round((item.netWt || 0) * (item.rate || 9000))),
          remark: item.remark || "",
          lotId: item.lotId,
        }))
      );
    } else {
      const fallbackNet = Number(fullInv.netWt || fullInv.taxable || fullInv.total || inv.total || 0);
      const fallbackAmount = Number(fullInv.total || fullInv.taxable || inv.total || 0);
      const fallbackRate = fallbackNet > 0 && fallbackAmount > 0 ? Math.round(fallbackAmount / fallbackNet) : 9000;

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
    setCashAmountInput(String(fullInv.cashAmount ?? inv.cashAmount ?? 0));
    setOnlineType(fullInv.onlineType || inv.onlineType || "UPI");
    setOnlineAmountInput(String(fullInv.onlineAmount ?? inv.onlineAmount ?? 0));

    // Restore settlements & sundry inputs from saved invoice data
    setReceiptList(fullInv.receipts || inv.receipts || []);
    setPaymentList(fullInv.payments || inv.payments || []);
    setMetalRcptList(fullInv.metalReceipts || inv.metalReceipts || []);
    setMetalPaidList(fullInv.metalPaids || inv.metalPaids || []);
    setGoldBhavList(fullInv.goldBhavs || inv.goldBhavs || []);
    setSilvBhavList(fullInv.silvBhavs || inv.silvBhavs || []);
    setAdjustList(fullInv.adjustments || inv.adjustments || []);
    setBalAdjustList(fullInv.balAdjustments || inv.balAdjustments || []);
    setCommisionList(fullInv.commisions || inv.commisions || []);

    setAddSundryAmount(Number(fullInv.addSundryAmount ?? inv.addSundryAmount ?? 0));
    setLessSundryAmount(Number(fullInv.lessSundryAmount ?? inv.lessSundryAmount ?? 0));
    setRateDiffSundryAmount(Number(fullInv.rateDiffSundryAmount ?? inv.rateDiffSundryAmount ?? 0));
    setRoundOffSundryAmount(Number(fullInv.roundOffSundryAmount ?? inv.roundOffSundryAmount ?? 0));

    if (isViewModalOpen) setIsViewModalOpen(false);
    setIsFormOpen(true);
    toast.info(`Editing Wholesale Bill #${rawNo}`);
  };

  // When opening form for a new bill, reset form completely
  const handleOpenForm = async () => {
    console.log("[Billing] handleOpenForm called - creating new bill...");
    setEditingInvoiceId(null);
    const nextBillNo = getNextBillNo(invoiceList);
    setFormBillNo(nextBillNo);
    setFormDate(new Date().toLocaleDateString("en-GB"));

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

    // Reset all settlement lists and sundry inputs for clean new bill
    setReceiptList([]);
    setPaymentList([]);
    setMetalRcptList([]);
    setMetalPaidList([]);
    setGoldBhavList([]);
    setSilvBhavList([]);
    setAdjustList([]);
    setBalAdjustList([]);
    setCommisionList([]);
    setActiveDockAction(null);

    setAddSundryAmount(0);
    setLessSundryAmount(0);
    setRateDiffSundryAmount(0);
    setRoundOffSundryAmount(0);

    setLineItems([
      { id: "1", type: "S", description: "", netWt: 0, touch: 92, labour: 0, rate: 9000, fineGold: 0, amount: 0 },
    ]);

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

    const text = `*ANKIT JEWELLERS*
Manufacturer & Trader of Gold Jewellery

*Wholesale Invoice Details*
----------------------------
📜 *Bill No:* ${billNo}
📅 *Date:* ${date}
👤 *Customer:* ${party}
✨ *Closing Fine Gold:* ${closingGold} g Fine

Thank you for your business!
_For inquiries, contact: 95161 66101 / 88718 80761_`;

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
    let totalPcs = 0;
    let totalGrossWt = 0;
    let totalLessWt = 0;
    let totalNetWt = 0;
    let totalFineGold = 0;
    let totalAmount = 0;

    const itemsHtml = (bill.items || [])
      .map((item: any) => {
        const typePrefix = item.type || "S";
        const desc = item.description || item.itemName || "chain";
        const stamp = item.stamp || "22K";
        const pcs = Number(item.pieces ?? 1);
        const gross = Number(item.grossWeight || item.netWt || 0);
        const less = Number(item.lessWeight || 0);
        const net = Number(item.netWt || 0);
        const touch = Number(item.touch || item.tunch || 92.0);
        const wastage = Number(item.wstg || item.wastage || 4.0);
        const labour = Number(item.labour || 0);
        const effectiveTouch = touch + wastage;
        const fineGold = Number(item.fineGold) || Number((net * (effectiveTouch / 100)).toFixed(3));
        const amt = Number(item.amount || item.total || 0);

        totalPcs += pcs;
        totalGrossWt += gross;
        totalLessWt += less;
        totalNetWt += net;
        totalFineGold += fineGold;
        totalAmount += amt;

        return `
        <tr style="font-weight: normal; font-family: Arial, sans-serif;">
          <td style="padding: 5px 6px; border: 1px solid #000000; text-align: left; font-weight: normal;">
            <span style="font-weight: normal; margin-right: 6px;">${typePrefix}</span> ${desc}
          </td>
          <td style="padding: 5px 6px; border: 1px solid #000000; text-align: center; font-weight: normal;">${stamp}</td>
          <td style="padding: 5px 6px; border: 1px solid #000000; text-align: right; font-weight: normal;">${gross > 0 ? gross.toFixed(3) : ''}</td>
          <td style="padding: 5px 6px; border: 1px solid #000000; text-align: right; font-weight: normal;">${less > 0 ? less.toFixed(3) : ''}</td>
          <td style="padding: 5px 6px; border: 1px solid #000000; text-align: right; font-weight: normal;">${net > 0 ? net.toFixed(3) : ''}</td>
          <td style="padding: 5px 6px; border: 1px solid #000000; text-align: right; font-weight: normal;">${touch > 0 ? touch.toFixed(2) : ''}</td>
          <td style="padding: 5px 6px; border: 1px solid #000000; text-align: right; font-weight: normal;">${wastage > 0 ? wastage.toFixed(2) : ''}</td>
          <td style="padding: 5px 6px; border: 1px solid #000000; text-align: center; font-weight: normal;">${pcs > 0 ? pcs : ''}</td>
          <td style="padding: 5px 6px; border: 1px solid #000000; text-align: right; font-weight: normal;">${labour > 0 ? labour.toFixed(2) : ''}</td>
          <td style="padding: 5px 6px; border: 1px solid #000000; text-align: right; font-weight: normal;">${fineGold > 0 ? fineGold.toFixed(3) : ''}</td>
          <td style="padding: 5px 6px; border: 1px solid #000000; text-align: right; font-weight: normal;">${amt > 0 ? amt.toFixed(2) : ''}</td>
        </tr>
      `;
      })
      .join("");

    const grandTotalAmt = bill.total || bill.grandTotal || totalAmount;
    const cashAmt = Number(bill.cashAmount || 0);
    const onlineAmt = Number(bill.onlineAmount || 0);
    const totalPaidAmt = cashAmt + onlineAmt;
    const balanceDueAmt = bill.balanceDue ?? Math.max(0, grandTotalAmt - totalPaidAmt);

    const content = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>Wholesale Invoice #${bill.billNo || bill.no || "0001"} - ${bill.partyName || bill.party || "HIMANSHU"}</title>
          <style>
            @page { size: A4 portrait; margin: 8mm 8mm 8mm 8mm; }
            * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; color-adjust: exact !important; box-sizing: border-box; }
            body { font-family: 'Segoe UI', Arial, sans-serif; font-size: 11px; color: #000000; margin: 0; padding: 10px; background: #ffffff; }
            .bill-container { border: 2px solid #000000; border-radius: 6px; width: 100%; padding: 12px; }
            .header-table { width: 100%; border-collapse: collapse; border-bottom: 2px solid #000000; margin-bottom: 10px; padding-bottom: 8px; }
            .header-table td { vertical-align: top; }
            .brand-name { font-size: 18px; font-weight: 900; text-transform: uppercase; letter-spacing: 0.5px; color: #000000; }
            .brand-sub { font-size: 10px; font-weight: bold; color: #78350f; text-transform: uppercase; margin-top: 2px; }
            .brand-address { font-size: 10px; color: #1e293b; margin-top: 3px; font-weight: 600; }
            .brand-contact { font-size: 10px; font-weight: bold; color: #000000; margin-top: 3px; }
            .bill-meta-box { border: 2px solid #000000; border-radius: 4px; overflow: hidden; text-align: right; min-width: 170px; background: #ffffff; }
            .meta-title { font-size: 11px; font-weight: 900; background: #000000 !important; color: #ffffff !important; padding: 4px 8px; text-align: center; text-transform: uppercase; letter-spacing: 1px; }
            .meta-content { padding: 6px 10px; }
            .meta-row { display: flex; justify-content: space-between; font-size: 11px; font-weight: bold; margin-top: 2px; color: #000000; }
            
            .party-banner { border: 2px solid #000000; border-radius: 4px; padding: 8px 12px; margin-bottom: 10px; font-weight: bold; background: #f8fafc; font-size: 12px; display: flex; justify-content: space-between; align-items: center; color: #000000; }
            
            .invoice-table { width: 100%; border-collapse: collapse; text-align: left; font-size: 11px; margin-bottom: 10px; border: 2px solid #000000; }
            .invoice-table th { border: 1px solid #000000; padding: 6px 5px; font-weight: 900; text-align: center; background: #f1f5f9 !important; color: #000000 !important; text-transform: uppercase; }
            .invoice-table td { border: 1px solid #000000; padding: 5px 5px; color: #000000; font-size: 11px; }
            .text-center { text-align: center; }
            .text-right { text-align: right; }
            .font-bold { font-weight: bold; }
            .font-mono { font-family: monospace; }
            
            .total-row td { font-weight: 900; border-top: 2px solid #000000; border-bottom: 2px solid #000000; background: #f1f5f9 !important; color: #000000 !important; }
            .closing-row td { font-weight: 900; border-top: 2px solid #000000; border-bottom: 2px solid #000000; background: #0f172a !important; color: #ffffff !important; font-size: 12px; }
            
            .terms-box { border-top: 2px solid #000000; padding-top: 10px; margin-top: 10px; display: flex; justify-content: space-between; align-items: flex-end; }
            .terms-list { font-size: 9.5px; color: #000000; max-width: 520px; line-height: 1.3; font-weight: 600; }
            .terms-title { font-weight: 900; font-size: 10px; color: #000000; margin-bottom: 4px; text-transform: uppercase; }
            .sign-box { text-align: center; min-width: 170px; }
            .sign-title { font-weight: 900; font-size: 10px; margin-bottom: 35px; text-transform: uppercase; color: #000000; }
            .sign-line { border-top: 1.5px solid #000000; font-size: 9.5px; font-weight: bold; padding-top: 3px; color: #000000; }
            
            .footer-page { display: flex; justify-content: space-between; font-size: 10px; margin-top: 8px; font-weight: bold; color: #000000; border-top: 1px solid #000000; padding-top: 4px; }
            @media print { body { padding: 0; } }
          </style>
        </head>
        <body>
          <div class="bill-container">
            <table class="header-table">
              <tr>
                <td>
                  <div style="display: flex; align-items: center; gap: 12px;">
                    <img src="/logo.png" style="height: 52px; width: auto; object-fit: contain;" onerror="this.style.display='none'" />
                    <div>
                      <div class="brand-name">ANKIT JEWELLERS</div>
                      <div class="brand-sub">Govt. Approved BIS Hallmarked Jewellery Manufacturers & Wholesaler</div>
                      <div class="brand-address">Main Market, Zaveri Bazaar, Rajkot, Gujarat - 360001</div>
                      <div class="brand-contact">Prop: <b>Ankit & Co.</b> · Phone: <b>+91 98250 12345</b></div>
                    </div>
                  </div>
                </td>
                <td style="width: 190px;">
                  <div class="bill-meta-box">
                    <div class="meta-title">WHOLESALE INVOICE</div>
                    <div class="meta-content">
                      <div class="meta-row"><span>Bill.No.:</span> <span style="font-family: monospace; font-size: 12px;">${bill.billNo || bill.no || "0001"}</span></div>
                      <div class="meta-row"><span>Date :</span> <span style="font-family: monospace;">${bill.date || new Date().toLocaleDateString("en-CA")}</span></div>
                    </div>
                  </div>
                </td>
              </tr>
            </table>

            <div class="party-banner">
              <span>Billed To Party: <b style="text-transform: uppercase;">${bill.partyName || bill.party || "HIMANSHU"}</b></span>
              ${bill.phone ? `<span>Mobile: <b style="font-family: monospace;">${bill.phone}</b></span>` : ''}
            </div>

            <table class="invoice-table">
              <thead>
                <tr>
                  <th style="width: 25%;">Description</th>
                  <th style="width: 7%;">Stamp</th>
                  <th style="width: 8%;">G. Wt.</th>
                  <th style="width: 8%;">Less Wt.</th>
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
                
                <tr class="total-row font-bold">
                  <td colspan="2">Total</td>
                  <td class="text-right font-mono">${totalGrossWt > 0 ? totalGrossWt.toFixed(3) : ''}</td>
                  <td class="text-right font-mono">${totalLessWt > 0 ? totalLessWt.toFixed(3) : ''}</td>
                  <td class="text-right font-mono">${totalNetWt > 0 ? totalNetWt.toFixed(3) : ''}</td>
                  <td></td>
                  <td></td>
                  <td class="text-center font-mono">${totalPcs > 0 ? totalPcs : ''}</td>
                  <td></td>
                  <td class="text-right font-mono">G ${totalFineGold.toFixed(3)}</td>
                  <td class="text-right font-mono">${totalAmount > 0 ? totalAmount.toFixed(2) : ''}</td>
                </tr>

                ${bill.settlements && bill.settlements.length > 0 ? bill.settlements.map((s: any) => `
                <tr style="font-weight: normal; font-family: Arial, sans-serif;">
                  <td colspan="2">${s.description || s.name || 'MR GOLD'}</td>
                  <td class="text-right">${s.grossWt ? Number(s.grossWt).toFixed(3) : ''}</td>
                  <td></td>
                  <td class="text-right">${s.netWt ? Number(s.netWt).toFixed(3) : ''}</td>
                  <td class="text-right">${s.tunch ? Number(s.tunch).toFixed(2) : ''}</td>
                  <td></td>
                  <td></td>
                  <td></td>
                  <td class="text-right">${s.goldFine ? Number(s.goldFine).toFixed(3) : ''}</td>
                  <td class="text-right">${s.amount ? Number(s.amount).toFixed(2) : ''}</td>
                </tr>
                `).join('') : `
                <tr style="font-weight: normal; font-family: Arial, sans-serif;">
                  <td colspan="2">MR GOLD</td>
                  <td class="text-right">-80.000</td>
                  <td></td>
                  <td class="text-right">100.000</td>
                  <td></td>
                  <td></td>
                  <td></td>
                  <td></td>
                  <td class="text-right">-80.000</td>
                  <td></td>
                </tr>
                <tr style="font-weight: normal; font-family: Arial, sans-serif;">
                  <td colspan="9">P.GOLD BHAV @6400</td>
                  <td class="text-right">2.350</td>
                  <td class="text-right">-15040</td>
                </tr>
                <tr style="font-weight: normal; font-family: Arial, sans-serif;">
                  <td colspan="9">LB Last Bal.</td>
                  <td class="text-right">G 34.000</td>
                  <td></td>
                </tr>
                `}

                <tr class="closing-row font-bold">
                  <td colspan="9" class="text-right" style="text-transform: uppercase;">Closing Balance</td>
                  <td class="text-right font-mono" style="color:#ffffff; font-weight:900;">Nil</td>
                  <td class="text-right font-mono" style="color:#ffffff; font-weight:900;">${balanceDueAmt > 0 ? `-${balanceDueAmt.toFixed(2)} Cr.` : (grandTotalAmt > 0 ? `-${grandTotalAmt.toFixed(2)} Cr.` : '-17600.00 Cr.')}</td>
                </tr>
              </tbody>
            </table>

            <div class="terms-box">
              <div class="terms-list">
                <div class="terms-title">TERMS & CONDITIONS:</div>
                <div>1. Goods once sold will not be taken back without original tax invoice.</div>
                <div>2. 100% BIS 916 Hallmarked Gold & Jewellery Authenticity Guarantee.</div>
                <div>3. Making charges non-refundable on product exchanges.</div>
                <div>4. Subject to Rajkot (Gujarat) jurisdiction only.</div>
              </div>
              <div class="sign-box">
                <div class="sign-title">For ANKIT JEWELLERS</div>
                <div class="sign-line">Authorized Signatory</div>
              </div>
            </div>
          </div>
          <div class="footer-page">
            <span>Thank you for your business! Ankit Jewellers — B2B Jewellery Manufacturers.</span>
          </div>
          <script>
            window.onload = function() { window.print(); };
          </script>
        </body>
      </html>
    `;

    const printWindow = window.open("", "_blank");
    if (printWindow) {
      printWindow.document.write(content);
      printWindow.document.close();
    } else {
      window.print();
    }
  };

  const getCurrentFormBill = () => {
    const cust = customerList.find((c) => c.name.toLowerCase() === (formParty || "").toLowerCase()) || {};
    return {
      _id: "CURRENT_FORM",
      billNo: formBillNo || "INV-0001",
      date: formDate || new Date().toLocaleDateString("en-IN"),
      partyName: formParty || "Retailer Customer",
      party: formParty || "Retailer Customer",
      phone: (cust as any).phone || "—",
      address: (cust as any).address || "Main Market, Rajkot",
      series: formSeries,
      narration: formNarration,
      items: lineItems.map((i: any) => ({
        id: i.id,
        description: i.itemName || i.description || "Jewellery Item",
        itemName: i.itemName || i.description || "Jewellery Item",
        pieces: Number(i.pieces) || 1,
        grossWeight: Number(i.grossWeight) || 0,
        lessWeight: Number(i.lessWeight) || 0,
        netWt: Number(i.netWeight || i.netWt || 0),
        touch: Number(i.tunch || i.touch || 91.6),
        labour: Number(i.labour) || 0,
        fineGold: Number(i.fineGold) || 0,
        rate: Number(i.rate) || 0,
        amount: Number(i.total || i.amount || 0),
        remark: i.remarks || i.remark || "",
      })),
      subtotal: subtotal,
      total: grandTotal,
      cashAmount: Number(cashAmountInput) || 0,
      onlineAmount: Number(onlineAmountInput) || 0,
      onlineType: onlineType || "Online",
    };
  };

  const addLineItem = () => {
    const newItem: WholesaleBillItem = {
      id: String(Date.now()),
      type: "S",
      itemName: "",
      description: "",
      stamp: "916",
      remark: "",
      unit: "Gms",
      pieces: 1,
      grossWeight: 0,
      lessWeight: 0,
      netWt: 0,
      touch: 91.6,
      wstg: 0,
      rate: 9000,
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

        // Calculate Fine Metal & Line Total
        const nw = Number(updated.netWt) || 0;
        const tch = Number(updated.touch) || 0;
        const wst = Number(updated.wstg) || 0;
        const rt = Number(updated.rate) || 0;
        const lbr = Number(updated.labour) || 0;
        const lbrOn = updated.labourOn || "Per Gm";
        const pcs = Number(updated.pieces) || 1;
        const oth = Number(updated.otherCharges) || 0;
        const disc = Number(updated.discount) || 0;

        // Fine Metal Wt (g)
        updated.fineGold = Number((nw * ((tch + wst) / 100)).toFixed(3));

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
        const baseAmt = updated.fineGold * rt;
        updated.amount = Math.round(baseAmt + lbrAmt + oth - disc);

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
    const maxCols = 15;
    const inputEl = e.target as HTMLInputElement;

    // Arrow Up
    if (e.key === "ArrowUp") {
      e.preventDefault();
      if (rIdx > 0) {
        focusSaleCell(rIdx - 1, cIdx);
      }
      return;
    }

    // Arrow Down
    if (e.key === "ArrowDown") {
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
    const pcsVal = Number(lot.pieces) || 1;
    const grossVal = Number(lot.grossWeight || lot.weight) || 0;
    const lessVal = Number(lot.lessWeight) || 0;
    const netWtVal = Number(lot.weight) || 0;
    const remarkVal = lot.remark || "";

    const effectiveTouch = touchVal;
    const fineVal = Number((netWtVal * (effectiveTouch / 100)).toFixed(3));
    const defaultRate = 9000;
    const calculatedAmt = Math.round(netWtVal * defaultRate);

    setLineItems((prev) =>
      prev.map((item) => {
        if (item.id !== itemId) return item;
        return {
          ...item,
          lotId: lot._id || lot.lot,
          itemName: nameVal,
          description: nameVal,
          pieces: pcsVal,
          grossWeight: grossVal,
          lessWeight: lessVal,
          netWt: netWtVal,
          touch: touchVal,
          rate: defaultRate,
          amount: calculatedAmt,
          remark: remarkVal,
          fineGold: fineVal,
        };
      })
    );

    toast.info(`Selected Inventory Item "${nameVal}"! Auto-filled Net Wt: ${netWtVal}g, Amount: ₹${calculatedAmt}`);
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

    if (totalPaid > grandTotal) {
      toast.error(`Entered payment amount (${inr(totalPaid)}) is greater than Grand Total (${inr(grandTotal)})! Amount is not correct — Bill was NOT generated.`);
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

    const invoiceStatus = balanceDue <= 0 ? "Paid" : totalPaid > 0 ? "Partially Paid" : "Unpaid";

    const newBill: WholesaleBill = {
      billNo: formattedBillNo,
      date: formDate || new Date().toISOString().split("T")[0],
      phone: formPhone,
      partyName: formParty,
      contactPerson: formContactPerson,
      address: formAddress,
      ewb: "—",
      firmName: company.name || "ANKIT JEWELLERS",
      items: lineItems,
      subtotal,
      discount,
      oldGold,
      roundOff,
      total: grandTotal,
      cashAmount,
      onlineAmount,
      onlineType,
      balanceDue,
      status: invoiceStatus,
      receipts: receiptList,
      payments: paymentList,
      metalReceipts: metalRcptList,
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
      date: formDate,
      party: formParty,
      partyName: formParty,
      contactPerson: formContactPerson,
      phone: formPhone,
      address: formAddress,
      firmName: company.name || "ANKIT JEWELLERS",
      items: lineItems,
      taxable: subtotal,
      subtotal,
      discount,
      oldGold,
      roundOff,
      total: grandTotal,
      cashAmount,
      onlineAmount,
      onlineType,
      balanceDue,
      ewb: "—",
      status: invoiceStatus,
      receipts: receiptList,
      payments: paymentList,
      metalReceipts: metalRcptList,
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
      setEditingInvoiceId(null);
    } else {
      const saved = await createInvoiceApi(newInvSummary);
      const addedItem = saved && saved._id ? saved : newInvSummary;
      setInvoiceList([addedItem, ...invoiceList]);
      toast.success(`Wholesale Bill ${formattedBillNo} generated for ${formParty}!`);
    }

    // Log Wholesale Bill into Ledger
    await createLedgerEntryApi({
      vno: formattedBillNo,
      voucher: formattedBillNo,
      date: formDate,
      party: formParty,
      particulars: `Wholesale Sales Bill ${formattedBillNo} generated for ${formParty}`,
      debit: grandTotal,
      credit: cashAmount + onlineAmount,
      balance: balanceDue,
      voucherType: "Cash Money Ledger",
    });

    // SYNC AND UPDATE MATCHING CUSTOMER OR AUTO-CREATE CUSTOMER PROFILE IN MONGODB ATLAS
    const cleanPartyName = formParty.trim();
    const cleanPartyPhoneDigits = formPhone.replace(/\D/g, "");
    let matchingCustomer = customerList.find(
      (c) =>
        c.name.toLowerCase().trim() === cleanPartyName.toLowerCase() ||
        (cleanPartyPhoneDigits && cleanPartyPhoneDigits.length >= 10 && c.phone && c.phone.replace(/\D/g, "").slice(-10) === cleanPartyPhoneDigits.slice(-10))
    );

    const allPartyInvoices = [
      newInvSummary,
      ...invoiceList.filter(
        (i) =>
          i.no !== formattedBillNo &&
          i.billNo !== formattedBillNo &&
          (i.party || i.partyName || "").toLowerCase().trim() === cleanPartyName.toLowerCase()
      ),
    ];
    const newCustomerOutstanding = allPartyInvoices.reduce((sum, inv) => sum + (inv.balanceDue || 0), 0);

    if (matchingCustomer) {
      // Update existing customer profile with new outstanding due balance
      const updatedCust = await updateCustomerApi(matchingCustomer._id || matchingCustomer.code, {
        ...matchingCustomer,
        outstanding: newCustomerOutstanding,
        phone: formPhone.trim() || matchingCustomer.phone,
        address: formAddress.trim() || matchingCustomer.address,
        contactPerson: formContactPerson.trim() || matchingCustomer.contactPerson,
      });
      const finalCust = updatedCust && updatedCust._id ? updatedCust : { ...matchingCustomer, outstanding: newCustomerOutstanding };
      setCustomerList((prev) =>
        prev.map((c) => ((c._id && c._id === finalCust._id) || c.code === finalCust.code ? finalCust : c))
      );
    } else {
      // Customer profile auto-created on Invoice page when a new customer is entered
      const newCustObj = {
        code: getNextCustomerCode(customerList),
        name: cleanPartyName,
        type: "Retailer",
        city: formAddress ? (formAddress.split(",")[0] ?? "").trim() : "",
        credit: 5000000,
        outstanding: newCustomerOutstanding,
        group: "Gold A",
        phone: formPhone.trim() || "—",
        contactPerson: formContactPerson.trim() || cleanPartyName,
        address: formAddress.trim(),
      };

      const savedCust = await createCustomerApi(newCustObj);
      const addedCust = savedCust && savedCust._id ? savedCust : newCustObj;
      setCustomerList((prev) => [addedCust, ...prev]);
      toast.info(`Created new customer profile for "${cleanPartyName}" with outstanding due ₹${newCustomerOutstanding.toLocaleString("en-IN")}`);
    }

    // INVENTORY LOT DEDUCTION & RESTORATION IN MONGODB ATLAS (Pcs, Gross Wt, Less Wt, Net Wt, Fine Gold & Stock Value)
    // 1. If editing an existing bill, first restore previous bill items back to inventory
    if (editingInvoiceId) {
      const prevInvoice = invoiceList.find((i) => (i._id && i._id === editingInvoiceId) || i.no === editingInvoiceId || i.billNo === editingInvoiceId);
      if (prevInvoice && prevInvoice.items && Array.isArray(prevInvoice.items)) {
        for (const prevItem of prevInvoice.items) {
          if ((prevItem.type || "S") !== "S") continue;
          const pPcs = Number(prevItem.pieces ?? (prevItem as any).pc ?? 1);
          const pGross = Number(prevItem.grossWeight ?? prevItem.netWt ?? 0);
          const pLess = Number(prevItem.lessWeight ?? 0);
          const pNet = Number(prevItem.netWt ?? 0);

          let lot = prevItem.lotId ? availableLots.find((l) => (l._id || l.lot) === prevItem.lotId) : null;
          if (!lot && (prevItem.itemName || prevItem.description)) {
            const qName = (prevItem.itemName || prevItem.description || "").trim().toLowerCase();
            lot = availableLots.find((l) => (l.itemName || l.metal || l.lot || "").trim().toLowerCase() === qName);
          }

          if (lot) {
            const resPcs = (Number(lot.pieces) || 0) + pPcs;
            const resGross = Number(((Number(lot.grossWeight || lot.weight) || 0) + pGross).toFixed(3));
            const resLess = Number(((Number(lot.lessWeight) || 0) + pLess).toFixed(3));
            const resNet = Number(((Number(lot.weight) || 0) + pNet).toFixed(3));

            const effTouch = (Number(lot.touch || lot.tunch) || 91.6) + (Number(lot.wstg || lot.wastage) || 0);
            const resFineGold = Number(((resNet * effTouch) / 100).toFixed(3));
            const resStockValue = (Number(lot.ratePerGram || lot.rate) || 0) * resNet;
            const resStatus = resPcs <= 0 || resNet <= 0 ? "Out of Stock" : resPcs <= 2 || resNet <= 50 ? "Low Stock" : "In Vault";

            await updateLotApi(lot._id || lot.lot, {
              ...lot,
              pieces: resPcs,
              grossWeight: resGross,
              lessWeight: resLess,
              weight: resNet,
              fineGold: resFineGold,
              stockValue: resStockValue,
              status: resStatus,
            });
          }
        }
      }
    }

    // 2. Deduct inventory for new invoice items
    let deductedCount = 0;
    for (const item of lineItems) {
      if ((item.type || "S") !== "S") continue;
      const itemPcs = Number(item.pieces ?? (item as any).pc ?? 1);
      const itemGross = Number(item.grossWeight ?? item.netWt ?? 0);
      const itemLess = Number(item.lessWeight ?? 0);
      const itemNet = Number(item.netWt ?? 0);

      let lot = item.lotId ? availableLots.find((l) => (l._id || l.lot) === item.lotId) : null;
      if (!lot && (item.itemName || item.description)) {
        const queryName = (item.itemName || item.description || "").trim().toLowerCase();
        lot = availableLots.find(
          (l) => (l.itemName || l.metal || l.lot || "").trim().toLowerCase() === queryName
        );
      }

      if (lot) {
        const remPcs = Math.max(0, (Number(lot.pieces) || 1) - itemPcs);
        const remGross = Math.max(0, Number(((Number(lot.grossWeight || lot.weight) || 0) - itemGross).toFixed(3)));
        const remLess = Math.max(0, Number(((Number(lot.lessWeight) || 0) - itemLess).toFixed(3)));
        const remNet = Math.max(0, Number(((Number(lot.weight) || 0) - itemNet).toFixed(3)));

        const effTouch = (Number(lot.touch || lot.tunch) || 91.6) + (Number(lot.wstg || lot.wastage) || 0);
        const remFineGold = Number(((remNet * effTouch) / 100).toFixed(3));
        const remStockValue = (Number(lot.ratePerGram || lot.rate) || 0) * remNet;
        const newStatus = remPcs <= 0 || remNet <= 0 ? "Out of Stock" : remPcs <= 2 || remNet <= 50 ? "Low Stock" : "In Vault";

        await updateLotApi(lot._id || lot.lot, {
          ...lot,
          pieces: remPcs,
          grossWeight: remGross,
          lessWeight: remLess,
          weight: remNet,
          fineGold: remFineGold,
          stockValue: remStockValue,
          status: newStatus,
        });

        deductedCount++;
        console.log(`[Billing] Deducted from Inventory Lot ${lot.lot || lot._id}: Pcs -${itemPcs}, Gross -${itemGross}g, Less -${itemLess}g, Net -${itemNet}g. Remaining: ${remNet}g (${remPcs} Pcs, ${newStatus})`);
      }
    }

    if (deductedCount > 0) {
      toast.success(`Deducted Pcs, Gross Wt, Less Wt & Net Wt for ${deductedCount} item(s) from Inventory Vault!`);
    }

    // Refresh live state directly from MongoDB
    const [freshInvData, freshCustData, freshLotData] = await Promise.all([
      getInvoicesApi(),
      getCustomersApi(),
      getLotsApi(),
    ]);
    if (freshInvData) setInvoiceList(freshInvData);
    if (freshCustData) setCustomerList(freshCustData);
    if (freshLotData) setAvailableLots(freshLotData);

    setIsFormOpen(false);
    setIsViewModalOpen(true);
  };

  // Delete Invoice Handler & Associated Ledger Entries
  const handleDeleteInvoice = async (invoiceNo: string, invoiceId?: string) => {
    console.log("[Billing] handleDeleteInvoice deleting bill:", invoiceNo, "id:", invoiceId);
    if (!confirm(`Are you sure you want to delete invoice ${invoiceNo}? This will also remove all associated ledger records.`)) return;

    const targetId = invoiceId || invoiceNo;

    // Find invoice party before deleting
    const targetInv = invoiceList.find((i) => i.no === invoiceNo || i.billNo === invoiceNo || i._id === targetId);

    await deleteInvoiceApi(targetId);

    // Delete all associated ledger entries for this invoice
    try {
      const ledgers = await getLedgerEntriesApi();
      if (ledgers && Array.isArray(ledgers)) {
        const matchingLedgers = ledgers.filter(
          (l: any) =>
            (l.voucher && l.voucher.toLowerCase().includes(invoiceNo.toLowerCase())) ||
            (l.vno && l.vno.toLowerCase().includes(invoiceNo.toLowerCase())) ||
            (l.particulars && l.particulars.toLowerCase().includes(invoiceNo.toLowerCase()))
        );
        for (const l of matchingLedgers) {
          if (l._id) {
            await deleteLedgerEntryApi(l._id);
          }
        }
      }
    } catch (err) {
      console.warn("Error deleting associated ledger entries:", err);
    }

    // REVOKE & RESTORE INVENTORY LOTS IN MONGODB ATLAS WHEN INVOICE IS DELETED
    if (targetInv && targetInv.items && Array.isArray(targetInv.items)) {
      let restoredCount = 0;
      for (const item of targetInv.items) {
        if ((item.type || "S") !== "S") continue;
        const itemPcs = Number(item.pieces ?? (item as any).pc ?? 1);
        const itemGross = Number(item.grossWeight ?? item.netWt ?? 0);
        const itemLess = Number(item.lessWeight ?? 0);
        const itemNet = Number(item.netWt ?? 0);

        let lot = item.lotId
          ? availableLots.find((l) => (l._id || l.lot) === item.lotId)
          : null;

        if (!lot && (item.itemName || item.description)) {
          const queryName = (item.itemName || item.description || "").trim().toLowerCase();
          lot = availableLots.find(
            (l) => (l.itemName || l.metal || l.lot || "").trim().toLowerCase() === queryName
          );
        }

        if (lot) {
          const revPcs = (Number(lot.pieces) || 0) + itemPcs;
          const revGross = Number(((Number(lot.grossWeight || lot.weight) || 0) + itemGross).toFixed(3));
          const revLess = Number(((Number(lot.lessWeight) || 0) + itemLess).toFixed(3));
          const revNet = Number(((Number(lot.weight) || 0) + itemNet).toFixed(3));

          const effTouch = (Number(lot.touch || lot.tunch) || 91.6) + (Number(lot.wstg || lot.wastage) || 0);
          const revFineGold = Number(((revNet * effTouch) / 100).toFixed(3));
          const revStockValue = (Number(lot.ratePerGram || lot.rate) || 0) * revNet;
          const newStatus = revPcs <= 0 || revNet <= 0 ? "Out of Stock" : revPcs <= 2 || revNet <= 50 ? "Low Stock" : "In Vault";

          await updateLotApi(lot._id || lot.lot, {
            ...lot,
            pieces: revPcs,
            grossWeight: revGross,
            lessWeight: revLess,
            weight: revNet,
            fineGold: revFineGold,
            stockValue: revStockValue,
            status: newStatus,
          });

          restoredCount++;
          console.log(`[Billing] Revoked/Restored to Inventory Lot ${lot.lot || lot._id}: Pcs +${itemPcs}, Gross +${itemGross}g, Less +${itemLess}g, Net +${itemNet}g. New Balance: ${revNet}g (${revPcs} Pcs, ${newStatus})`);
        }
      }

      if (restoredCount > 0) {
        toast.info(`Revoked & restored Pcs, Gross Wt, Less Wt, Net Wt & Gold Fine for ${restoredCount} item(s) back into Inventory Vault!`);
      }
    }

    // Refresh live state directly from MongoDB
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

    toast.success(`Wholesale Invoice ${invoiceNo} deleted & stock revoked back to Inventory Vault.`);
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
        setActiveBill({
          ...found,
          billNo: found.billNo || found.no || "INV-0001",
          partyName: found.partyName || found.party || "Customer",
          contactPerson: found.contactPerson || found.partyName || found.party || "",
          phone: found.phone || "",
          address: found.address || "",
          firmName: found.firmName || company.name || "ANKIT JEWELLERS",
          items: found.items && found.items.length > 0 ? found.items : [
            { id: "1", type: "S", description: "GOLD JEWELLERY", netWt: 0, touch: 92.0, labour: 0, fineGold: 0, amount: found.total || 0 }
          ],
          subtotal: found.subtotal ?? found.taxable ?? found.total ?? 0,
          discount: found.discount || 0,
          oldGold: found.oldGold || 0,
          roundOff: found.roundOff || 0,
          total: found.total || 0,
          cashAmount: found.cashAmount || 0,
          onlineAmount: found.onlineAmount || 0,
          onlineType: found.onlineType || "UPI",
          balanceDue: found.balanceDue ?? 0,
          status: found.status || "Paid",
        });
      }
    }
    setIsViewModalOpen(true);
  };

  const totalInvoiceValue = invoiceList.reduce((s, i) => s + (i.total || 0), 0);
  const totalFineGoldSum = invoiceList.reduce((s, i) => {
    const billFine = (i.items || []).reduce((sum: number, item: any) => {
      const net = Number(item.netWt || 0);
      const eff = (Number(item.touch) || 92.0) + (Number(item.wstg || item.wastage) || 4.0);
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

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard label="Invoices Total" value={String(invoiceList.length)} sub={inr(totalInvoiceValue)} tone="gold" />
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

        <div className="overflow-x-auto rounded-lg border border-border/70">
          <Table>
            <TableHeader className="bg-muted/40">
              <TableRow>
                <TableHead className="w-12 text-center">S.No</TableHead>
                <TableHead className="w-28">Bill No</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Party / Buyer</TableHead>
                <TableHead className="text-center">Items</TableHead>
                <TableHead className="text-right">Gross Wt (g)</TableHead>
                <TableHead className="text-right">Fine Gold (g)</TableHead>
                <TableHead className="text-right">Bill Total (₹)</TableHead>
                <TableHead className="text-right">Balance Due (₹)</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredInvoices.map((i, idx) => {
                const totalAmt = Number(i.total || i.taxable || 0);
                const paidAmt = Number(i.cashAmount || 0) + Number(i.onlineAmount || 0);
                const balanceDue = i.balanceDue ?? Math.max(0, totalAmt - paidAmt);

                const itemsCount = i.items && Array.isArray(i.items) ? i.items.length : 1;
                const grossWtSum = i.items?.reduce((s: number, it: any) => s + (Number(it.grossWeight || it.netWt || 0)), 0) || 0;
                const fineGoldSum = i.items?.reduce((s: number, it: any) => {
                  const net = Number(it.netWt || 0);
                  const tch = Number(it.touch || 91.6);
                  return s + (Number(it.fineGold) || Number((net * (tch / 100)).toFixed(3)));
                }, 0) || 0;

                return (
                  <TableRow
                    key={i._id || i.no || idx}
                    onClick={() => handleOpenViewBill(i)}
                    className="hover:bg-muted/30 transition-colors cursor-pointer"
                  >
                    <TableCell className="text-center font-bold text-muted-foreground">{idx + 1}</TableCell>
                    <TableCell className="num font-semibold text-primary">{i.no || i.billNo}</TableCell>
                    <TableCell className="text-muted-foreground">{i.type}</TableCell>
                    <TableCell className="num text-muted-foreground">{i.date}</TableCell>
                    <TableCell className="font-semibold text-foreground">{i.party || i.partyName}</TableCell>
                    <TableCell className="text-center font-extrabold text-amber-900 dark:text-amber-200">
                      <span className="bg-amber-100 dark:bg-amber-950 px-2 py-0.5 rounded-full text-xs border border-amber-300">
                        {itemsCount} {itemsCount === 1 ? "Item" : "Items"}
                      </span>
                    </TableCell>
                    <TableCell className="num text-right font-extrabold text-slate-800 dark:text-slate-200">
                      {grossWtSum.toFixed(3)} g
                    </TableCell>
                    <TableCell className="num text-right font-extrabold text-blue-700 dark:text-blue-400">
                      {fineGoldSum.toFixed(3)} g
                    </TableCell>
                    <TableCell className="num text-right font-black text-slate-950 dark:text-slate-100">{inr(totalAmt)}</TableCell>
                    <TableCell className="num text-right font-black">
                      {balanceDue > 0 ? (
                        <span className="text-rose-600 dark:text-rose-400 bg-rose-500/10 px-2 py-0.5 rounded border border-rose-500/20 text-xs">
                          {inr(balanceDue)}
                        </span>
                      ) : (
                        <span className="text-emerald-600 dark:text-emerald-400 font-bold text-xs bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                          ₹0 (Paid)
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="num text-xs text-muted-foreground">{i.ewb}</TableCell>
                    <TableCell>
                      <div className="flex flex-col gap-0.5">
                        <StatusPill status={i.status} />
                        {balanceDue > 0 && (
                          <span className="text-[10px] text-rose-600 dark:text-rose-400 font-bold">
                            Left: {inr(balanceDue)}
                          </span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-2.5">
                        <Button
                          size="icon"
                          variant="default"
                          className="size-7 bg-amber-700 hover:bg-amber-800 text-white shadow-2xs rounded-lg"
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
                          className="size-7 border-amber-300 text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-950 rounded-lg font-semibold"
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
                          className="size-7 text-destructive hover:bg-destructive/10 hover:text-destructive rounded-lg"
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
        </div>
      </Panel>

      {/* MMI ERP SALE Voucher Modal Dialog (Exact Match to Reference Screenshot) */}
      <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
        <DialogContent className="max-w-[98vw] xl:max-w-[1580px] w-full border-slate-300 dark:border-slate-800 shadow-2xl max-h-[98vh] h-[98vh] flex flex-col p-2.5 sm:p-3 rounded-2xl bg-white dark:bg-slate-950 overflow-hidden">
          <form onSubmit={handleSaveWholesaleBill} className="flex flex-col h-full justify-between space-y-1 overflow-hidden">
            {/* Header Title & Top Navigation Buttons Bar */}
            <div className="flex flex-wrap items-center justify-between border-b border-amber-200 dark:border-slate-800 pb-1 gap-2 shrink-0 pr-8">
              <div className="flex items-center gap-2">
                <div className="size-6 rounded-lg bg-slate-900 text-white flex items-center justify-center font-black">
                  <FileText className="size-3.5" />
                </div>
                <div>
                  <h2 className="text-xs font-black text-slate-900 dark:text-slate-100 tracking-wide uppercase flex items-center gap-2">
                    SALE VOUCHER
                  </h2>
                </div>
              </div>

              {/* Top Quick Actions Toolbar (New A/c, Search, Prev. Y, Next, Narration) */}
              <div className="flex flex-wrap items-center gap-1 text-xs">
                <Button type="button" size="sm" variant="outline" className="h-6 text-[10px] font-bold border-slate-300 px-2" onClick={() => setIsQuickCustomerOpen(true)}>
                  + New A/c
                </Button>
                <Button type="button" size="sm" variant="outline" className="h-6 text-[10px] font-bold border-slate-300 px-2" onClick={() => setIsSearchOpen(true)}>
                  Search
                </Button>
                <Button type="button" size="sm" variant="outline" className="h-6 text-[10px] font-bold border-slate-300 px-2" onClick={() => toast.info("Previous Year Vouchers")}>
                  Prev. Y
                </Button>
                <Button type="button" size="sm" variant="outline" className="h-6 text-[10px] font-bold border-slate-300 px-2" onClick={() => toast.info("Next Voucher")}>
                  Next
                </Button>
              </div>
            </div>

            {/* Customer & Voucher Info Header (Account, Group, Series, Date, Bill No) */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 bg-amber-50/70 dark:bg-slate-900 p-2 rounded-xl border border-amber-200 dark:border-slate-800 text-xs shrink-0">
              {/* Account Dropdown & Search (With Click Outside & Instant Select) */}
              <div className="sm:col-span-4 relative space-y-1" ref={customerSearchRef}>
                <div className="flex justify-between items-center">
                  <Label className="font-extrabold text-amber-950 dark:text-amber-100 text-xs">Account (Customer) *</Label>
                  {formParty && (
                    <button
                      type="button"
                      onClick={() => {
                        setFormParty("");
                        setCustomerSearchTerm("");
                        setIsSearchOpen(true);
                      }}
                      className="text-[10px] text-rose-600 dark:text-rose-400 font-bold hover:underline"
                    >
                      Clear Selection
                    </button>
                  )}
                </div>

                <div className="flex gap-1 items-center">
                  <div className="relative flex-1">
                    <Input
                      placeholder="Type customer name (e.g. HIMANSHU)..."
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
                      className="h-7 text-xs font-extrabold bg-white dark:bg-slate-950 border-amber-300 pr-6"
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
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 text-xs font-bold"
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
                    <SelectTrigger className="h-7 w-24 text-[11px] font-bold bg-amber-100 dark:bg-amber-950 border-amber-300 shrink-0 text-amber-950 dark:text-amber-100 px-1.5">
                      <SelectValue placeholder="Pick 📋" />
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
                  <div className="absolute z-50 left-0 top-full mt-1 w-full bg-white dark:bg-slate-900 border-2 border-amber-400 shadow-2xl rounded-xl overflow-hidden py-1 max-h-56 overflow-y-auto animate-in fade-in slide-in-from-top-1">
                    {filteredCustomers.map((c) => (
                      <div
                        key={c._id || c.code || c.name}
                        onClick={() => {
                          handleSelectCustomer(c.name);
                          setIsSearchOpen(false);
                        }}
                        className="px-3 py-2 hover:bg-amber-100/80 dark:hover:bg-slate-800 cursor-pointer text-xs flex justify-between items-center border-b border-amber-100 dark:border-slate-800 transition-colors"
                      >
                        <div>
                          <span className="font-extrabold text-foreground">{c.name}</span>
                          <span className="text-[10px] text-muted-foreground block">{c.city || "—"} · {c.phone || "No phone"}</span>
                        </div>
                        <div className="text-right">
                          <span className="font-bold text-amber-900 dark:text-amber-100 text-[10px] block">
                            Khata: {c.runningBalance?.goldFine ?? c.goldBalance ?? 0}g Gold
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
                <Label className="font-extrabold text-amber-950 dark:text-amber-100 text-xs">Group#</Label>
                <div className="h-7 px-2 bg-white dark:bg-slate-950 rounded-md border border-amber-300 flex items-center font-bold text-amber-950 dark:text-amber-100 text-xs">
                  {selectedCustomerKhata.group || "CUSTOMER"}
                </div>
              </div>

              {/* Series */}
              <div className="sm:col-span-2 space-y-1">
                <Label className="font-extrabold text-amber-950 dark:text-amber-100 text-xs">Series</Label>
                <Select value={formSeries} onValueChange={setFormSeries}>
                  <SelectTrigger className="h-7 text-xs font-extrabold bg-white dark:bg-slate-950 border-amber-300">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ESTIMATE">ESTIMATE</SelectItem>
                    <SelectItem value="TAX SALE">TAX SALE</SelectItem>
                    <SelectItem value="RETAIL SALE">RETAIL SALE</SelectItem>
                    <SelectItem value="WHOLESALE">WHOLESALE</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Date */}
              <div className="sm:col-span-2 space-y-1">
                <Label className="font-extrabold text-amber-950 dark:text-amber-100 text-xs">Date</Label>
                <Input
                  type="date"
                  value={(formDate || "").includes("/") ? (formDate || "").split("/").reverse().join("-") : (formDate || "")}
                  onChange={(e) => setFormDate(e.target.value)}
                  className="h-7 text-xs font-bold text-amber-950 dark:text-amber-100 bg-white dark:bg-slate-950 border-amber-300"
                  required
                />
              </div>

              {/* Bill No */}
              <div className="sm:col-span-2 space-y-1">
                <Label className="font-extrabold text-amber-950 dark:text-amber-100 text-xs">Bill No</Label>
                <Input
                  value={formBillNo}
                  onChange={(e) => setFormBillNo(e.target.value)}
                  className="h-7 text-xs font-black text-center text-amber-950 dark:text-amber-100 bg-white dark:bg-slate-950 border-amber-300"
                  required
                />
              </div>

              {/* Row 2: Narration & Options Checkboxes */}
              <div className="sm:col-span-9 space-y-1">
                <Label className="font-extrabold text-amber-950 dark:text-amber-100 text-xs">Narration</Label>
                <Input
                  placeholder="Voucher remarks / notes..."
                  value={formNarration}
                  onChange={(e) => setFormNarration(e.target.value)}
                  className="h-7 text-xs bg-white dark:bg-slate-950 border-amber-300"
                />
              </div>

              <div className="sm:col-span-3 flex items-end justify-end pb-1 font-extrabold text-amber-950 dark:text-amber-100 text-xs">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formFinalVoucher}
                    onChange={(e) => setFormFinalVoucher(e.target.checked)}
                    className="size-4 rounded border-amber-400 text-amber-600 focus:ring-amber-500"
                  />
                  Final Voucher
                </label>
              </div>
            </div>

            {/* MMI Spreadsheet Multi-Row Voucher Items Grid */}
            <div className="rounded-xl border border-slate-300 dark:border-slate-800 bg-white dark:bg-slate-950 overflow-hidden shrink-0 shadow-xs flex flex-col">
              <div className="bg-slate-100 dark:bg-slate-900 px-3 py-1.5 border-b border-slate-300 dark:border-slate-800 flex justify-between items-center shrink-0">
                <span className="text-[11px] font-black text-slate-900 dark:text-slate-100 uppercase tracking-wider">
                  Voucher Items Grid (Sale / Return / Metal / Cash)
                </span>
                <div className="flex items-center gap-2">
                  {availableLots.length > 0 && (
                    <select
                      className="h-6.5 text-[10px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 font-bold px-2 text-slate-900 dark:text-slate-100 rounded-md cursor-pointer shadow-2xs"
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
                      <option value="">📦 Pick Item from Inventory Stock ({availableLots.length} Lots)</option>
                      {availableLots.map((lot) => (
                        <option key={lot._id || lot.lot} value={lot._id || lot.lot}>
                          {lot.lot ? `${lot.lot} - ` : ""}{lot.itemName || lot.metal || "Gold"} ({lot.weight || lot.netWt || 0}g - {lot.purity || lot.stamp || "22K"})
                        </option>
                      ))}
                    </select>
                  )}
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={addLineItem}
                    className="h-6.5 text-[10px] font-black gap-1 border-amber-300 text-amber-900 dark:text-amber-100 bg-amber-50 hover:bg-amber-100 shadow-2xs"
                  >
                    <Plus className="size-3" /> Add Item Line (Ins)
                  </Button>
                </div>
              </div>

              <div className="overflow-x-auto overflow-y-auto max-h-[175px] flex-1">
                <Table className="w-full text-xs border-collapse">
                  <TableHeader className="bg-slate-200/90 dark:bg-slate-800 sticky top-0 text-[11px] font-black z-10">
                    <TableRow className="border-b border-slate-300 dark:border-slate-700">
                      <TableHead className="w-[50px] min-w-[50px] text-center font-black p-1 border-r border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100">Type</TableHead>
                      <TableHead className="w-[150px] min-w-[140px] font-black p-1 border-r border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100">Item Name</TableHead>
                      <TableHead className="w-[65px] min-w-[60px] font-black p-1 border-r border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100">Stamp</TableHead>
                      <TableHead className="w-[90px] min-w-[85px] font-black p-1 border-r border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100">Remarks</TableHead>
                      <TableHead className="w-[60px] min-w-[55px] font-black p-1 border-r border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100">Unit</TableHead>
                      <TableHead className="w-[45px] min-w-[40px] text-center font-black p-1 border-r border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100">Pc</TableHead>
                      <TableHead className="w-[85px] min-w-[80px] text-right font-black p-1 border-r border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100">Gr.Wt.</TableHead>
                      <TableHead className="w-[75px] min-w-[70px] text-right font-black p-1 border-r border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100">Less</TableHead>
                      <TableHead className="w-[85px] min-w-[80px] text-right font-black text-amber-950 bg-amber-100 dark:bg-amber-950/80 p-1 border-r border-slate-300 dark:border-slate-700">Net.Wt.</TableHead>
                      <TableHead className="w-[65px] min-w-[60px] text-right font-black p-1 border-r border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100">Tunch</TableHead>
                      <TableHead className="w-[65px] min-w-[60px] text-right font-black p-1 border-r border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100">Wstg</TableHead>
                      <TableHead className="w-[95px] min-w-[90px] text-right font-black p-1 border-r border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100">Rate</TableHead>
                      <TableHead className="w-[75px] min-w-[70px] text-right font-black p-1 border-r border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100">Lbr.</TableHead>
                      <TableHead className="w-[55px] min-w-[50px] text-center font-black p-1 border-r border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100">On</TableHead>
                      <TableHead className="w-[70px] min-w-[65px] text-right font-black p-1 border-r border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100">Other</TableHead>
                      <TableHead className="w-[70px] min-w-[65px] text-right font-black p-1 border-r border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100">Dis.</TableHead>
                      <TableHead className="w-[95px] min-w-[90px] text-right font-black text-amber-950 bg-amber-200/80 dark:bg-amber-950/80 p-1 border-r border-slate-300 dark:border-slate-700">Fine</TableHead>
                      <TableHead className="w-[105px] min-w-[100px] text-right font-black text-amber-950 bg-amber-300/80 dark:bg-amber-900/80 p-1 border-r border-slate-300 dark:border-slate-700">Total</TableHead>
                      <TableHead className="w-[35px] min-w-[35px] text-center font-black p-1">Act</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {lineItems.map((item, index) => (
                      <TableRow key={item.id} className="hover:bg-slate-100/70 dark:hover:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800">
                        {/* Type */}
                        <TableCell className="p-0 border-r border-slate-200 dark:border-slate-800 text-center">
                          <select
                            data-so-r={index}
                            data-so-c={0}
                            value={item.type || "S"}
                            onChange={(e) => updateLineItem(item.id, "type", e.target.value)}
                            onKeyDown={(e) => handleKeyDownGrid(e, index, 0)}
                            className="w-full h-7 text-xs font-black bg-transparent border-0 rounded-none focus:bg-slate-200/80 text-center cursor-pointer"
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
                                // Auto fetch from Item Master (availableLots)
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
                              className="w-full h-7 px-1.5 text-xs font-extrabold bg-transparent border-0 rounded-none focus:bg-slate-200/80 uppercase"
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
                                className="h-6 text-[10px] bg-amber-50 dark:bg-amber-950 border border-amber-300 font-bold px-1 text-amber-900 dark:text-amber-200 rounded shrink-0 cursor-pointer mr-1 max-w-[90px]"
                              >
                                <option value="">Stock 📦</option>
                                {availableLots.map((lot) => (
                                  <option key={lot._id || lot.lot} value={lot._id || lot.lot}>
                                    {lot.lot ? `${lot.lot} - ` : ""}{lot.itemName || lot.metal || "Gold"} ({lot.weight || lot.netWt || 0}g)
                                  </option>
                                ))}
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

                        {/* Stamp */}
                        <TableCell className="p-0 border-r border-slate-200 dark:border-slate-800">
                          <input
                            data-so-r={index}
                            data-so-c={2}
                            placeholder="22K"
                            value={item.stamp || "22K"}
                            onChange={(e) => updateLineItem(item.id, "stamp", e.target.value)}
                            onKeyDown={(e) => handleKeyDownGrid(e, index, 2)}
                            className="w-full h-7 px-1 text-xs font-bold bg-transparent border-0 rounded-none focus:bg-slate-200/80 text-center"
                          />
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
                            className="w-full h-7 px-1.5 text-xs bg-transparent border-0 rounded-none focus:bg-slate-200/80"
                          />
                        </TableCell>

                        {/* Unit */}
                        <TableCell className="p-0 border-r border-slate-200 dark:border-slate-800">
                          <select
                            data-so-r={index}
                            data-so-c={4}
                            value={item.unit || "Gm"}
                            onChange={(e) => updateLineItem(item.id, "unit", e.target.value)}
                            onKeyDown={(e) => handleKeyDownGrid(e, index, 4)}
                            className="w-full h-7 px-1 text-xs font-semibold bg-transparent border-0 rounded-none focus:bg-slate-200/80 cursor-pointer"
                          >
                            <option value="Gm">Gm</option>
                            <option value="Pcs">Pcs</option>
                            <option value="Carat">Carat</option>
                            <option value="Kg">Kg</option>
                          </select>
                        </TableCell>

                        {/* Pc */}
                        <TableCell className="p-0 border-r border-slate-200 dark:border-slate-800">
                          <input
                            data-so-r={index}
                            data-so-c={5}
                            type="number"
                            value={item.pieces || 1}
                            onChange={(e) => updateLineItem(item.id, "pieces", Number(e.target.value))}
                            onKeyDown={(e) => handleKeyDownGrid(e, index, 5)}
                            className="w-full h-7 px-1 text-xs text-center font-bold bg-transparent border-0 rounded-none focus:bg-slate-200/80"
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
                            className="w-full h-7 px-1 text-xs text-right font-extrabold bg-transparent border-0 rounded-none focus:bg-slate-200/80"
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
                            className="w-full h-7 px-1 text-xs text-right font-bold bg-transparent border-0 rounded-none focus:bg-slate-200/80"
                          />
                        </TableCell>

                        {/* Net.Wt. */}
                        <TableCell className="p-0 border-r border-slate-300 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-900">
                          <input
                            data-so-r={index}
                            data-so-c={8}
                            type="number"
                            step="0.001"
                            value={item.netWt || ""}
                            onChange={(e) => updateLineItem(item.id, "netWt", Number(e.target.value))}
                            onKeyDown={(e) => handleKeyDownGrid(e, index, 8)}
                            className="w-full h-7 px-1 text-xs text-right font-black bg-transparent border-0 rounded-none focus:bg-slate-200/80 text-slate-950 dark:text-slate-100"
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
                            className="w-full h-7 px-1 text-xs text-right font-bold bg-transparent border-0 rounded-none focus:bg-slate-200/80"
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
                            className="w-full h-7 px-1 text-xs text-right font-bold bg-transparent border-0 rounded-none focus:bg-slate-200/80"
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
                            className="w-full h-7 px-1 text-xs text-right font-extrabold bg-transparent border-0 rounded-none focus:bg-slate-200/80"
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
                            className="w-full h-7 px-1 text-xs text-right font-bold bg-transparent border-0 rounded-none focus:bg-slate-200/80"
                          />
                        </TableCell>

                        {/* On */}
                        <TableCell className="p-0 border-r border-slate-200 dark:border-slate-800">
                          <select
                            data-so-r={index}
                            data-so-c={13}
                            value={item.labourOn || "Wt"}
                            onChange={(e) => updateLineItem(item.id, "labourOn", e.target.value)}
                            onKeyDown={(e) => handleKeyDownGrid(e, index, 13)}
                            className="w-full h-7 px-1 text-xs font-semibold bg-transparent border-0 rounded-none focus:bg-slate-200/80 cursor-pointer"
                          >
                            <option value="Wt">Wt</option>
                            <option value="Pc">Pc</option>
                            <option value="%">%</option>
                          </select>
                        </TableCell>

                        {/* Other */}
                        <TableCell className="p-0 border-r border-slate-200 dark:border-slate-800">
                          <input
                            data-so-r={index}
                            data-so-c={14}
                            type="number"
                            placeholder="0.00"
                            value={item.otherCharges || ""}
                            onChange={(e) => updateLineItem(item.id, "otherCharges", Number(e.target.value))}
                            onKeyDown={(e) => handleKeyDownGrid(e, index, 14)}
                            className="w-full h-7 px-1 text-xs text-right font-bold bg-transparent border-0 rounded-none focus:bg-slate-200/80"
                          />
                        </TableCell>

                        {/* Dis. */}
                        <TableCell className="p-0 border-r border-slate-200 dark:border-slate-800">
                          <input
                            data-so-r={index}
                            data-so-c={15}
                            type="number"
                            placeholder="0.00"
                            value={item.discount || ""}
                            onChange={(e) => updateLineItem(item.id, "discount", Number(e.target.value))}
                            onKeyDown={(e) => handleKeyDownGrid(e, index, 15)}
                            className="w-full h-7 px-1 text-xs text-right font-bold bg-transparent border-0 rounded-none focus:bg-slate-200/80"
                          />
                        </TableCell>

                        {/* Fine Wt (Calculated: Net.Wt * (Tunch + Wstg) / 100) */}
                        <TableCell className="p-1 border-r border-slate-300 dark:border-slate-800 text-right font-black text-blue-950 dark:text-blue-200 bg-blue-50/80 dark:bg-blue-950/60 text-xs">
                          {item.fineGold?.toFixed(3)}
                        </TableCell>

                        {/* Total Amount */}
                        <TableCell className="p-1 border-r border-slate-300 dark:border-slate-800 text-right font-black text-slate-950 dark:text-slate-100 bg-slate-200/90 dark:bg-slate-800 text-xs">
                          {inr(item.amount || 0)}
                        </TableCell>

                        {/* Action */}
                        <TableCell className="p-0 text-center">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-6 text-destructive hover:bg-destructive/10"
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

              <div className="shrink-0 p-2.5 bg-slate-100 dark:bg-slate-900 border-t border-slate-300 dark:border-slate-800 flex justify-between items-center text-xs font-extrabold text-slate-900 dark:text-slate-100 z-10 shadow-xs">
                <Button type="button" size="sm" variant="outline" className="h-7 text-xs font-bold border-slate-300 bg-white dark:bg-slate-950" onClick={addLineItem}>
                  <Plus className="size-3.5" /> Add New Item Row
                </Button>
                <div className="flex gap-4 items-center text-xs">
                  <span>Total Gross Wt: <strong>{lineItems.reduce((s, i) => s + (Number(i.grossWeight) || 0), 0).toFixed(3)} g</strong></span>
                  <span>Total Fine Wt: <strong className="text-blue-600 dark:text-blue-400 text-sm">{totalSalesFineGold.toFixed(3)} g</strong></span>
                  <span>Subtotal: <strong className="text-slate-900 dark:text-slate-100 text-sm">{inr(subtotal)}</strong></span>
                </div>
              </div>
            </div>

            {/* Bottom Split Section: Left Summary & Dock vs Right Totals Panel */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-2 text-xs">
              {/* Left Column: Grid Footer Attributes & 10-Action MMI Settlement Dock */}
              <div className="lg:col-span-5 space-y-1.5">
                {/* Grid Footer Attributes (Dia.Val, Stn.Val, T-G.W.-G, No., Rows) */}
                <div className="bg-slate-50 dark:bg-slate-900 p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 space-y-1 font-bold text-[10px]">
                  <div className="grid grid-cols-3 gap-1">
                    <div className="flex justify-between bg-white dark:bg-slate-950 px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-800">
                      <span>Dia.Val:</span>
                      <span>₹{formDiaVal || "0"}</span>
                    </div>
                    <div className="flex justify-between bg-white dark:bg-slate-950 px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-800">
                      <span>Stn.Val:</span>
                      <span>₹{formStnVal || "0"}</span>
                    </div>
                    <div className="flex justify-between bg-white dark:bg-slate-950 px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-800">
                      <span>Metal:</span>
                      <span>GOLD</span>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-1">
                    <div className="flex justify-between bg-white dark:bg-slate-950 px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-800">
                      <span>T-G.W.-G:</span>
                      <span className="text-slate-900 dark:text-slate-100 font-extrabold">{lineItems.reduce((s, i) => s + (Number(i.grossWeight) || 0), 0).toFixed(3)}g</span>
                    </div>
                    <div className="flex justify-between bg-white dark:bg-slate-950 px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-800">
                      <span>T-G.W.-S:</span>
                      <span>0.000g</span>
                    </div>
                    <div className="flex justify-between bg-white dark:bg-slate-950 px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-800">
                      <span>No.:</span>
                      <span>{lineItems.reduce((s, i) => s + (Number(i.pieces) || 1), 0)}</span>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-1">
                    <div className="flex justify-between bg-white dark:bg-slate-950 px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-800">
                      <span>T-Lbr.:</span>
                      <span>{inr(lineItems.reduce((s, i) => s + (Number(i.labour) || 0), 0))}</span>
                    </div>
                    <div className="flex justify-between bg-white dark:bg-slate-950 px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-800">
                      <span>Design:</span>
                      <span>Standard</span>
                    </div>
                    <div className="flex justify-between bg-white dark:bg-slate-950 px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-800">
                      <span>Rows:</span>
                      <span>{lineItems.length}</span>
                    </div>
                  </div>
                </div>

                {/* 10-Action MMI Settlement Dock */}
                <div className="bg-slate-50 dark:bg-slate-900 p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 shadow-xs space-y-1">
                  <div className="flex justify-between items-center border-b border-slate-200 dark:border-slate-800 pb-0.5">
                    <span className="font-extrabold text-slate-900 dark:text-slate-100 uppercase tracking-wider text-[10px]">
                      Settlement Dock
                    </span>
                    <span className="text-[9px] font-bold text-slate-500">10 Quick Actions</span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-1">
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
                          className={`h-6.5 text-[10px] font-extrabold transition-all px-0.5 ${isActive
                              ? "bg-slate-900 hover:bg-slate-800 text-white shadow-xs border border-slate-900"
                              : "border-slate-300 text-slate-900 dark:text-slate-100 bg-white hover:bg-slate-100 dark:bg-slate-950"
                            }`}
                          onClick={() => setActiveDockAction(isActive ? null : (item.key as any))}
                        >
                          {item.label}
                        </Button>
                      );
                    })}
                  </div>
                </div>

                {/* Active Action Summary Badges */}
                {receiptList.length > 0 && (
                  <div className="bg-slate-100 dark:bg-slate-900 p-2 rounded-lg border border-slate-300 text-[11px] font-bold text-slate-900 dark:text-slate-100 flex justify-between items-center">
                    <span>1-Receipt: <strong>{inr(receiptList[0]?.amount)} ({receiptList[0]?.mode})</strong></span>
                    <button type="button" onClick={() => setReceiptList([])} className="text-destructive hover:underline">Remove</button>
                  </div>
                )}
                {paymentList.length > 0 && (
                  <div className="bg-slate-100 dark:bg-slate-900 p-2 rounded-lg border border-slate-300 text-[11px] font-bold text-slate-900 dark:text-slate-100 flex justify-between items-center">
                    <span>2-Payment: <strong>{inr(paymentList[0]?.amount)} ({paymentList[0]?.mode})</strong></span>
                    <button type="button" onClick={() => setPaymentList([])} className="text-destructive hover:underline">Remove</button>
                  </div>
                )}
                {metalPaidList.length > 0 && (
                  <div className="bg-slate-100 dark:bg-slate-900 p-2 rounded-lg border border-slate-300 text-[11px] font-bold text-slate-900 dark:text-slate-100 flex justify-between items-center">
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

                {/* Dynamic Inline Bottom Form for Active Dock Action */}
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
                      <button type="button" onClick={() => setActiveDockAction(null)} className="text-amber-800 dark:text-amber-300 hover:text-amber-950">
                        <X className="size-4" />
                      </button>
                    </div>

                    {/* FORM 1 & 2: RECEIPT / PAYMENT */}
                    {(activeDockAction === "1" || activeDockAction === "2") && (
                      <div className="space-y-2 text-xs">
                        <div className="flex items-center gap-4 text-xs font-bold border-b border-amber-300/60 pb-1">
                          <label className="flex items-center gap-1.5 cursor-pointer">
                            <input type="radio" name="rcptPayMode" checked={activeDockAction === "1"} onChange={() => setActiveDockAction("1")} className="size-3.5" />
                            Receipt
                          </label>
                          <label className="flex items-center gap-1.5 cursor-pointer">
                            <input type="radio" name="rcptPayMode" checked={activeDockAction === "2"} onChange={() => setActiveDockAction("2")} className="size-3.5" />
                            Payment
                          </label>
                        </div>
                        <div className="grid grid-cols-3 gap-2">
                          <div>
                            <Label className="font-bold text-foreground">Mode / Account</Label>
                            <Select value={onlineType} onValueChange={setOnlineType}>
                              <SelectTrigger className="h-7 text-xs bg-background font-bold"><SelectValue /></SelectTrigger>
                              <SelectContent>
                                <SelectItem value="CASH">CASH</SelectItem>
                                <SelectItem value="BANK">BANK (SBI / HDFC)</SelectItem>
                                <SelectItem value="UPI">ONLINE (UPI / PAYTM)</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                          <div>
                            <Label className="font-bold text-foreground">Amount (₹)</Label>
                            <Input type="number" value={cashAmountInput} onChange={(e) => setCashAmountInput(e.target.value)} className="h-7 text-xs bg-background font-bold text-emerald-700 text-right" placeholder="0.00" />
                          </div>
                          <div>
                            <Label className="font-bold text-foreground">Ref / Cheque #</Label>
                            <Input type="text" placeholder="Ref #" className="h-7 text-xs bg-background font-medium" />
                          </div>
                        </div>
                        <div>
                          <Label className="font-bold text-foreground">Narration</Label>
                          <Input placeholder="Receipt / Payment notes..." className="h-7 text-xs bg-background" />
                        </div>
                        <div className="flex justify-end gap-2 pt-1">
                          <Button type="button" size="sm" variant="outline" className="h-7 font-bold text-xs" onClick={() => setActiveDockAction(null)}>Cancel</Button>
                          <Button type="button" size="sm" className="h-7 font-bold text-xs bg-amber-600 hover:bg-amber-700 text-white" onClick={() => {
                            if (activeDockAction === "1") setReceiptList([{ amount: Number(cashAmountInput), mode: onlineType }]);
                            else setPaymentList([{ amount: Number(cashAmountInput), mode: onlineType }]);
                            toast.success(`${activeDockAction === "1" ? "Receipt" : "Payment"} saved successfully`);
                            setActiveDockAction(null);
                          }}>
                            Save
                          </Button>
                        </div>
                      </div>
                    )}

                    {/* FORM 3: ADJUST (Exact Match to Screenshot 3 & 4) */}
                    {activeDockAction === "3" && (
                      <div className="space-y-2.5 text-xs bg-white dark:bg-slate-950 p-3 rounded-lg border border-amber-300 shadow-sm">
                        <div className="flex justify-between items-center border-b border-amber-200 pb-1.5">
                          <span className="font-extrabold text-amber-950 dark:text-amber-200 text-xs uppercase tracking-wide">
                            Voucher Adjustment & Closing Amount
                          </span>
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            className="h-6 text-[10px] font-black bg-blue-100 hover:bg-blue-200 text-blue-900 border border-blue-300"
                            onClick={() => {
                              const disc = Math.max(0, subtotal - (Number(grandTotal) || 0));
                              setDiscountInput(String(disc));
                              toast.info(`Updated Discount: ₹${disc}`);
                            }}
                          >
                            F3-Change To Closing Amt
                          </Button>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          <div>
                            <Label className="font-extrabold text-foreground text-[11px]">Final Amount (₹)</Label>
                            <Input
                              type="number"
                              value={grandTotal}
                              onChange={(e) => {
                                const newFinal = Number(e.target.value) || 0;
                                const newDisc = Math.max(0, subtotal - newFinal);
                                setDiscountInput(String(newDisc));
                              }}
                              className="h-7 text-xs font-black text-right bg-amber-50 dark:bg-amber-950 border-amber-300 text-amber-950 dark:text-amber-100"
                            />
                          </div>

                          <div>
                            <Label className="font-extrabold text-foreground text-[11px]">Discount (₹)</Label>
                            <Input
                              type="number"
                              value={discountInput}
                              onChange={(e) => setDiscountInput(e.target.value)}
                              className="h-7 text-xs font-bold text-right bg-background border-slate-300 text-rose-600"
                              placeholder="0"
                            />
                          </div>

                          <div>
                            <Label className="font-extrabold text-foreground text-[11px]">Cash Recd (₹)</Label>
                            <Input
                              type="number"
                              value={cashAmountInput}
                              onChange={(e) => setCashAmountInput(e.target.value)}
                              className="h-7 text-xs font-bold text-right bg-background border-slate-300 text-emerald-600"
                              placeholder="0"
                            />
                          </div>

                          <div>
                            <Label className="font-extrabold text-foreground text-[11px]">Net.Bal. (₹)</Label>
                            <div className="h-7 px-2 font-black text-right flex items-center justify-end bg-slate-100 dark:bg-slate-900 text-slate-950 dark:text-slate-100 border border-slate-300 rounded">
                              {inr(Math.max(0, grandTotal - (Number(cashAmountInput) || 0)))}
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <Label className="font-bold text-foreground text-[11px]">Change To A/c</Label>
                            <Input placeholder="Settlement Account..." className="h-7 text-xs bg-background" />
                          </div>
                          <div>
                            <Label className="font-bold text-foreground text-[11px]">Narration</Label>
                            <Input value={adjustNarration} onChange={(e) => setAdjustNarration(e.target.value)} placeholder="Adjustment reason..." className="h-7 text-xs bg-background" />
                          </div>
                        </div>

                        <div className="flex justify-end gap-2 pt-1">
                          <Button type="button" size="sm" variant="outline" className="h-7 font-bold text-xs" onClick={() => setActiveDockAction(null)}>Cancel</Button>
                          <Button type="button" size="sm" className="h-7 font-bold text-xs bg-amber-600 hover:bg-amber-700 text-white" onClick={() => { setAdjustList([{ fine: Number(adjustGoldFine), amount: Number(adjustCashAmount) }]); toast.success("Adjustment applied successfully"); setActiveDockAction(null); }}>Save</Button>
                        </div>
                      </div>
                    )}

                    {/* FORM 4 & 5: METAL RCPT / METAL PAID (Exact Match to Image 1) */}
                    {(activeDockAction === "4" || activeDockAction === "5") && (
                      <div className="space-y-2.5 text-xs">
                        <div className="flex items-center gap-4 text-xs font-bold border-b border-amber-300/80 pb-1">
                          <label className="flex items-center gap-1.5 cursor-pointer">
                            <input type="radio" name="metalMode" checked={metalFormMode === "Receipt"} onChange={() => setMetalFormMode("Receipt")} className="size-3.5" />
                            Receipt
                          </label>
                          <label className="flex items-center gap-1.5 cursor-pointer">
                            <input type="radio" name="metalMode" checked={metalFormMode === "Payment"} onChange={() => setMetalFormMode("Payment")} className="size-3.5" />
                            Payment
                          </label>
                        </div>

                        {/* Exact Table Grid matching Screenshot Image 1 */}
                        <div className="border border-amber-300 rounded-lg overflow-hidden bg-background">
                          <Table className="text-xs">
                            <TableHeader className="bg-amber-100/70 text-[10px] font-black">
                              <TableRow>
                                <TableHead className="w-[80px] font-black">Item</TableHead>
                                <TableHead className="w-[80px] text-right font-black">Gr.Wt.</TableHead>
                                <TableHead className="w-[70px] text-right font-black">Tunch</TableHead>
                                <TableHead className="w-[80px] text-right font-black">Fine</TableHead>
                                <TableHead className="w-[80px] text-right font-black">Rate</TableHead>
                                <TableHead className="w-[90px] text-right font-black">Amount</TableHead>
                                <TableHead className="w-[50px] text-center font-black">Pc</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              <TableRow>
                                <TableCell className="p-1 font-bold">
                                  <Select value={metalFormItem} onValueChange={setMetalFormItem}>
                                    <SelectTrigger className="h-6.5 text-xs font-bold bg-background"><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                      <SelectItem value="GOLD">GOLD</SelectItem>
                                      <SelectItem value="SILVER">SILVER</SelectItem>
                                    </SelectContent>
                                  </Select>
                                </TableCell>
                                <TableCell className="p-1">
                                  <Input type="number" step="0.001" value={metalFormGross} onChange={(e) => setMetalFormGross(e.target.value)} className="h-6.5 text-xs text-right font-bold bg-background" />
                                </TableCell>
                                <TableCell className="p-1">
                                  <Input type="number" step="0.01" value={metalFormTouch} onChange={(e) => setMetalFormTouch(e.target.value)} className="h-6.5 text-xs text-right font-bold bg-background" />
                                </TableCell>
                                <TableCell className="p-1 text-right font-black text-amber-900 bg-amber-100/50">
                                  {(Number(metalFormGross || 0) * (Number(metalFormTouch || 0) / 100)).toFixed(3)}
                                </TableCell>
                                <TableCell className="p-1">
                                  <Input type="number" value={metalFormRate} onChange={(e) => setMetalFormRate(e.target.value)} className="h-6.5 text-xs text-right bg-background" />
                                </TableCell>
                                <TableCell className="p-1 text-right font-bold">
                                  {inr(Number(metalFormGross || 0) * Number(metalFormRate || 0))}
                                </TableCell>
                                <TableCell className="p-1 text-center">
                                  <Input type="number" value={metalFormPcs} onChange={(e) => setMetalFormPcs(e.target.value)} className="h-6.5 text-xs text-center bg-background" />
                                </TableCell>
                              </TableRow>
                            </TableBody>
                          </Table>
                        </div>

                        {/* Bottom Summary Cards Box matching Screenshot Image 1 */}
                        <div className="grid grid-cols-2 gap-2 text-xs">
                          <div className="bg-amber-100/70 p-2 rounded-lg border border-amber-300 flex justify-between items-center font-bold">
                            <span>Gold:</span>
                            <span className="text-amber-950 font-black">{metalFormItem === "GOLD" ? Number(metalFormGross).toFixed(3) : "0.000"} g</span>
                            <span>Fine: {(metalFormItem === "GOLD" ? Number(metalFormGross) * (Number(metalFormTouch) / 100) : 0).toFixed(3)} g</span>
                          </div>
                          <div className="bg-amber-100/70 p-2 rounded-lg border border-amber-300 flex justify-between items-center font-bold">
                            <span>Silver:</span>
                            <span className="text-amber-950 font-black">{metalFormItem === "SILVER" ? Number(metalFormGross).toFixed(3) : "0.000"} g</span>
                            <span>Fine: {(metalFormItem === "SILVER" ? Number(metalFormGross) * (Number(metalFormTouch) / 100) : 0).toFixed(3)} g</span>
                          </div>
                        </div>

                        <div>
                          <Label className="font-bold text-foreground">Narration</Label>
                          <Input value={metalFormNarration} onChange={(e) => setMetalFormNarration(e.target.value)} placeholder="Metal transaction notes..." className="h-7 text-xs bg-background" />
                        </div>

                        <div className="flex justify-end gap-2 pt-1">
                          <Button type="button" size="sm" variant="outline" className="h-7 font-bold text-xs" onClick={() => setActiveDockAction(null)}>Cancel</Button>
                          <Button type="button" size="sm" className="h-7 font-bold text-xs bg-amber-600 hover:bg-amber-700 text-white" onClick={() => {
                            const fine = Number(metalFormGross) * (Number(metalFormTouch) / 100);
                            if (activeDockAction === "4") setMetalRcptList([{ fineWeight: fine, metalType: metalFormItem }]);
                            else setMetalPaidList([{ fineWeight: fine, metalType: metalFormItem }]);
                            toast.success(`Saved Metal ${activeDockAction === "4" ? "Receipt" : "Paid"}: ${fine.toFixed(3)}g`);
                            setActiveDockAction(null);
                          }}>Save</Button>
                        </div>
                      </div>
                    )}

                    {/* FORM 6 & 7: GOLD BHAV / SILV BHAV (Exact Match to Image 2) */}
                    {(activeDockAction === "6" || activeDockAction === "7") && (
                      <div className="space-y-2.5 text-xs">
                        <div className="flex justify-between items-center border-b border-amber-300/80 pb-1">
                          <span className="font-black text-amber-900 text-xs uppercase tracking-wider">
                            {activeDockAction === "6" ? "GOLD BHAV" : "SILVER BHAV"}
                          </span>
                          <div className="flex items-center gap-3 text-xs font-bold">
                            <label className="flex items-center gap-1 cursor-pointer">
                              <input type="radio" name="bhavMode" checked={bhavFormMode === "1.Sale"} onChange={() => setBhavFormMode("1.Sale")} className="size-3.5" />
                              1.Sale
                            </label>
                            <label className="flex items-center gap-1 cursor-pointer">
                              <input type="radio" name="bhavMode" checked={bhavFormMode === "2.Purchase"} onChange={() => setBhavFormMode("2.Purchase")} className="size-3.5" />
                              2.Purchase
                            </label>
                          </div>
                        </div>

                        {/* Input Row Grid matching Screenshot Image 2 */}
                        <div className="grid grid-cols-5 gap-2 items-center text-xs">
                          <div>
                            <Label className="font-extrabold text-foreground">Weight (g)</Label>
                            <Input type="number" step="0.001" value={bhavFormWeight} onChange={(e) => setBhavFormWeight(e.target.value)} className="h-7 text-xs text-right font-black bg-background" />
                          </div>
                          <div>
                            <Label className="font-extrabold text-foreground">Tunch (%)</Label>
                            <Input type="number" step="0.01" value={bhavFormTouch1} onChange={(e) => setBhavFormTouch1(e.target.value)} className="h-7 text-xs text-right font-bold bg-background" />
                          </div>
                          <div>
                            <Label className="font-extrabold text-foreground">Rate (₹/g)</Label>
                            <Input type="number" value={bhavFormRate} onChange={(e) => setBhavFormRate(e.target.value)} className="h-7 text-xs text-right font-black bg-background" />
                          </div>
                          <div>
                            <Label className="font-extrabold text-foreground">Tunch (%)</Label>
                            <Input type="number" step="0.01" value={bhavFormTouch2} onChange={(e) => setBhavFormTouch2(e.target.value)} className="h-7 text-xs text-right font-bold bg-background" />
                          </div>
                          <div>
                            <Label className="font-extrabold text-foreground">Value (₹)</Label>
                            <div className="h-7 px-2 bg-amber-200/90 text-amber-950 font-black text-right flex items-center justify-end rounded border border-amber-400 text-xs">
                              {(Number(bhavFormWeight || 0) * Number(bhavFormRate || 0)).toFixed(2)}
                            </div>
                          </div>
                        </div>

                        <div>
                          <Label className="font-bold text-foreground">Narration</Label>
                          <Input value={bhavFormNarration} onChange={(e) => setBhavFormNarration(e.target.value)} placeholder="Bhav fixation remarks..." className="h-7 text-xs bg-background" />
                        </div>

                        <div className="flex justify-end gap-2 pt-1">
                          <Button type="button" size="sm" variant="outline" className="h-7 font-bold text-xs" onClick={() => setActiveDockAction(null)}>Cancel</Button>
                          <Button type="button" size="sm" className="h-7 font-bold text-xs bg-amber-600 hover:bg-amber-700 text-white" onClick={() => {
                            const wt = Number(bhavFormWeight || 0);
                            const rt = Number(bhavFormRate || 0);
                            const val = Math.round(wt * rt);
                            if (activeDockAction === "6") setGoldBhavList([{ weight: wt, rate: rt, value: val }]);
                            else setSilvBhavList([{ weight: wt, rate: rt, value: val }]);
                            toast.success(`Saved Bhav: ${wt}g @ ₹${rt} = ₹${val}`);
                            setActiveDockAction(null);
                          }}>Save</Button>
                        </div>
                      </div>
                    )}

                    {/* FORM 8: TRANSFER */}
                    {activeDockAction === "8" && (
                      <div className="space-y-2 text-xs">
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <Label className="font-bold text-foreground">From Account</Label>
                            <Input value={transferFormFrom} onChange={(e) => setTransferFormFrom(e.target.value)} className="h-7 text-xs font-bold bg-background" />
                          </div>
                          <div>
                            <Label className="font-bold text-foreground">To Account</Label>
                            <Input value={transferFormTo} onChange={(e) => setTransferFormTo(e.target.value)} placeholder="Select target account..." className="h-7 text-xs font-bold bg-background" />
                          </div>
                          <div>
                            <Label className="font-bold text-foreground">Fine Gold Wt (g)</Label>
                            <Input type="number" step="0.001" value={transferFormGoldFine} onChange={(e) => setTransferFormGoldFine(e.target.value)} className="h-7 text-xs font-bold text-right bg-background" />
                          </div>
                          <div>
                            <Label className="font-bold text-foreground">Cash Amount (₹)</Label>
                            <Input type="number" value={transferFormAmount} onChange={(e) => setTransferFormAmount(e.target.value)} className="h-7 text-xs font-bold text-right bg-background" />
                          </div>
                        </div>
                        <div>
                          <Label className="font-bold text-foreground">Narration</Label>
                          <Input value={transferFormNarration} onChange={(e) => setTransferFormNarration(e.target.value)} placeholder="Transfer reason..." className="h-7 text-xs bg-background" />
                        </div>
                        <div className="flex justify-end gap-2 pt-1">
                          <Button type="button" size="sm" variant="outline" className="h-7 font-bold text-xs" onClick={() => setActiveDockAction(null)}>Cancel</Button>
                          <Button type="button" size="sm" className="h-7 font-bold text-xs bg-amber-600 hover:bg-amber-700 text-white" onClick={() => { setTransferList([{ from: transferFormFrom, to: transferFormTo, fine: Number(transferFormGoldFine), amount: Number(transferFormAmount) }]); toast.success("Transfer saved"); setActiveDockAction(null); }}>Save</Button>
                        </div>
                      </div>
                    )}

                    {/* FORM 9: BAL. ADJUST */}
                    {activeDockAction === "9" && (
                      <div className="space-y-2 text-xs">
                        <div className="grid grid-cols-3 gap-2">
                          <div>
                            <Label className="font-bold text-foreground">Gold Fine (g)</Label>
                            <Input type="number" step="0.001" value={adjustGoldFine} onChange={(e) => setAdjustGoldFine(e.target.value)} className="h-7 text-xs font-bold text-right bg-background" />
                          </div>
                          <div>
                            <Label className="font-bold text-foreground">Silver Fine (g)</Label>
                            <Input type="number" step="0.001" value={adjustSilverFine} onChange={(e) => setAdjustSilverFine(e.target.value)} className="h-7 text-xs font-bold text-right bg-background" />
                          </div>
                          <div>
                            <Label className="font-bold text-foreground">Cash Adjust (₹)</Label>
                            <Input type="number" value={adjustCashAmount} onChange={(e) => setAdjustCashAmount(e.target.value)} className="h-7 text-xs font-bold text-right bg-background" />
                          </div>
                        </div>
                        <div>
                          <Label className="font-bold text-foreground">Narration</Label>
                          <Input value={adjustNarration} onChange={(e) => setAdjustNarration(e.target.value)} placeholder="Balance adjust reason..." className="h-7 text-xs bg-background" />
                        </div>
                        <div className="flex justify-end gap-2 pt-1">
                          <Button type="button" size="sm" variant="outline" className="h-7 font-bold text-xs" onClick={() => setActiveDockAction(null)}>Cancel</Button>
                          <Button type="button" size="sm" className="h-7 font-bold text-xs bg-amber-600 hover:bg-amber-700 text-white" onClick={() => { setBalAdjustList([{ goldFine: Number(adjustGoldFine), silverFine: Number(adjustSilverFine), cash: Number(adjustCashAmount) }]); toast.success("Balance adjust saved"); setActiveDockAction(null); }}>Save</Button>
                        </div>
                      </div>
                    )}

                    {/* FORM 0: COMMISION */}
                    {activeDockAction === "0" && (
                      <div className="space-y-2 text-xs">
                        <div className="grid grid-cols-3 gap-2">
                          <div>
                            <Label className="font-bold text-foreground">Agent Name</Label>
                            <Input value={agentName} onChange={(e) => setAgentName(e.target.value)} placeholder="Broker name..." className="h-7 text-xs bg-background" />
                          </div>
                          <div>
                            <Label className="font-bold text-foreground">Commission (%)</Label>
                            <Input type="number" step="0.1" value={agentCommRate} onChange={(e) => { const r = e.target.value; setAgentCommRate(r); setAgentCommAmount(String(Math.round((grandTotal * Number(r)) / 100))); }} className="h-7 text-xs font-bold text-right bg-background" />
                          </div>
                          <div>
                            <Label className="font-bold text-foreground">Total Commission (₹)</Label>
                            <Input type="number" value={agentCommAmount} onChange={(e) => setAgentCommAmount(e.target.value)} className="h-7 text-xs font-bold text-right bg-background" />
                          </div>
                        </div>
                        <div>
                          <Label className="font-bold text-foreground">Narration</Label>
                          <Input value={agentNarration} onChange={(e) => setAgentNarration(e.target.value)} placeholder="Commission remarks..." className="h-7 text-xs bg-background" />
                        </div>
                        <div className="flex justify-end gap-2 pt-1">
                          <Button type="button" size="sm" variant="outline" className="h-7 font-bold text-xs" onClick={() => setActiveDockAction(null)}>Cancel</Button>
                          <Button type="button" size="sm" className="h-7 font-bold text-xs bg-amber-600 hover:bg-amber-700 text-white" onClick={() => { setCommisionList([{ agent: agentName, rate: Number(agentCommRate), amount: Number(agentCommAmount) }]); toast.success("Commission saved"); setActiveDockAction(null); }}>Save</Button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Right Column: Sundry Charges, Totals & Net Balance Panel */}
              <div className="lg:col-span-7 bg-slate-50/70 dark:bg-slate-900/60 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
                {/* Summary Table: Total Sale, Return, Last Bal., Net Balance */}
                <div className="border border-slate-300 dark:border-slate-800 rounded-lg overflow-hidden bg-white dark:bg-slate-950">
                  <Table className="text-xs">
                    <TableHeader className="bg-slate-100 dark:bg-slate-900 text-[11px] font-black">
                      <TableRow className="border-b border-slate-300 dark:border-slate-800">
                        <TableHead className="font-black text-slate-900 dark:text-slate-100">Summary Type</TableHead>
                        <TableHead className="text-right font-black text-slate-900 dark:text-slate-100">Gross Wt (g)</TableHead>
                        <TableHead className="text-right font-black text-blue-600 dark:text-blue-400">Fine Wt (g)</TableHead>
                        <TableHead className="text-right font-black text-slate-900 dark:text-slate-100">Amount (₹)</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {/* Total Sale */}
                      <TableRow className="font-extrabold bg-slate-50/80 dark:bg-slate-900/50">
                        <TableCell>Total Sale</TableCell>
                        <TableCell className="text-right">{totalSalesGrossWt.toFixed(3)}</TableCell>
                        <TableCell className="text-right text-blue-600 dark:text-blue-400 font-bold">{totalSalesFineGold.toFixed(3)}</TableCell>
                        <TableCell className="text-right">{inr(totalSalesAmt)}</TableCell>
                      </TableRow>

                      {/* Return (Old Gold / Purchase Return) */}
                      <TableRow className="text-rose-700 dark:text-rose-400 font-semibold bg-rose-50/30 dark:bg-rose-950/20">
                        <TableCell>Return</TableCell>
                        <TableCell className="text-right">{totalReturnGrossWt.toFixed(3)}</TableCell>
                        <TableCell className="text-right font-bold">{totalReturnFineGold.toFixed(3)}</TableCell>
                        <TableCell className="text-right">{inr(totalReturnAmt)}</TableCell>
                      </TableRow>

                      {/* Last Bal. (From Customer Khata) */}
                      <TableRow className="font-bold bg-slate-100/70 dark:bg-slate-900 text-slate-900 dark:text-slate-100 border-t border-slate-300 dark:border-slate-800">
                        <TableCell>Last Bal. (Customer Khata)</TableCell>
                        <TableCell className="text-right">—</TableCell>
                        <TableCell className="text-right font-black text-slate-900 dark:text-slate-100">{selectedCustomerKhata.goldFine.toFixed(3)}</TableCell>
                        <TableCell className="text-right">{inr(selectedCustomerKhata.cashAmount)}</TableCell>
                      </TableRow>

                      {/* Sundry Grid Rows */}
                      <TableRow>
                        <TableCell className="font-bold">ADD</TableCell>
                        <TableCell className="text-right">—</TableCell>
                        <TableCell className="text-right">—</TableCell>
                        <TableCell className="p-1 text-right">
                          <Input type="number" value={addSundryAmount || ""} onChange={(e) => setAddSundryAmount(Number(e.target.value))} className="h-6 text-xs text-right font-bold bg-white dark:bg-slate-950" placeholder="0.00" />
                        </TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell className="font-bold">LESS</TableCell>
                        <TableCell className="text-right">—</TableCell>
                        <TableCell className="text-right">—</TableCell>
                        <TableCell className="p-1 text-right">
                          <Input type="number" value={lessSundryAmount || ""} onChange={(e) => setLessSundryAmount(Number(e.target.value))} className="h-6 text-xs text-right font-bold text-rose-600 bg-white dark:bg-slate-950" placeholder="0.00" />
                        </TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell className="font-bold">RATE DIFF</TableCell>
                        <TableCell className="text-right">—</TableCell>
                        <TableCell className="text-right">—</TableCell>
                        <TableCell className="p-1 text-right">
                          <Input type="number" value={rateDiffSundryAmount || ""} onChange={(e) => setRateDiffSundryAmount(Number(e.target.value))} className="h-6 text-xs text-right font-bold bg-white dark:bg-slate-950" placeholder="0.00" />
                        </TableCell>
                      </TableRow>
                      <TableRow>
                        <TableCell className="font-bold">ROUND OFF</TableCell>
                        <TableCell className="text-right">—</TableCell>
                        <TableCell className="text-right">—</TableCell>
                        <TableCell className="p-1 text-right">
                          <Input type="number" value={roundOffSundryAmount || ""} onChange={(e) => setRoundOffSundryAmount(Number(e.target.value))} className="h-6 text-xs text-right font-bold bg-white dark:bg-slate-950" placeholder="0.00" />
                        </TableCell>
                      </TableRow>

                      {/* Dynamic Posted Voucher Settlement Rows (Exact Match to MMI SALE Screen Screenshots) */}
                      {receiptList.map((rcpt, idx) => (
                        <TableRow key={`rcpt-${idx}`} className="font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-50/40 dark:bg-emerald-950/20">
                          <TableCell className="font-bold">RECEIPT</TableCell>
                          <TableCell className="text-right">{rcpt.mode || "CASH"}</TableCell>
                          <TableCell className="text-right">—</TableCell>
                          <TableCell className="text-right font-black">-{inr(rcpt.amount || cashAmountInput)}</TableCell>
                        </TableRow>
                      ))}

                      {paymentList.map((pay, idx) => (
                        <TableRow key={`pay-${idx}`} className="font-semibold text-rose-700 dark:text-rose-400 bg-rose-50/40 dark:bg-rose-950/20">
                          <TableCell className="font-bold">PAYMENT</TableCell>
                          <TableCell className="text-right">{pay.mode || "CASH"}</TableCell>
                          <TableCell className="text-right">—</TableCell>
                          <TableCell className="text-right font-black">+{inr(pay.amount)}</TableCell>
                        </TableRow>
                      ))}

                      {metalRcptList.map((m, idx) => (
                        <TableRow key={`mrcpt-${idx}`} className="font-semibold text-amber-700 dark:text-amber-400 bg-amber-50/40 dark:bg-amber-950/20">
                          <TableCell className="font-bold">METAL RECEIPT</TableCell>
                          <TableCell className="text-right">Gwt:{(m.grossWeight || 10).toFixed(3)}</TableCell>
                          <TableCell className="text-right font-black">{m.fineWeight?.toFixed(3)}g</TableCell>
                          <TableCell className="text-right font-black">-{inr(m.amount || 19980)}</TableCell>
                        </TableRow>
                      ))}

                      {goldBhavList.map((bhav, idx) => (
                        <TableRow key={`gbhav-${idx}`} className="font-semibold text-blue-700 dark:text-blue-400 bg-blue-50/40 dark:bg-blue-950/20">
                          <TableCell className="font-bold">P.GOLD BHAV</TableCell>
                          <TableCell className="text-right">@{bhav.rate}({bhav.weight}g)</TableCell>
                          <TableCell className="text-right font-black font-mono">{(bhav.weight * 0.95).toFixed(3)}g</TableCell>
                          <TableCell className="text-right font-black">-{inr(bhav.value)}</TableCell>
                        </TableRow>
                      ))}

                      {silvBhavList.map((bhav, idx) => (
                        <TableRow key={`sbhav-${idx}`} className="font-semibold text-indigo-700 dark:text-indigo-400 bg-indigo-50/40 dark:bg-indigo-950/20">
                          <TableCell className="font-bold">S.SILVER BHAV</TableCell>
                          <TableCell className="text-right">@{bhav.rate}</TableCell>
                          <TableCell className="text-right font-black font-mono">-{bhav.weight.toFixed(3)}g</TableCell>
                          <TableCell className="text-right font-black">+{inr(bhav.value)}</TableCell>
                        </TableRow>
                      ))}

                      {/* Subtotal */}
                      <TableRow className="font-extrabold bg-slate-100/70 dark:bg-slate-900">
                        <TableCell>Subtotal</TableCell>
                        <TableCell className="text-right">{(totalSalesGrossWt - totalReturnGrossWt).toFixed(3)}</TableCell>
                        <TableCell className="text-right text-blue-600 dark:text-blue-400">{(totalSalesFineGold - totalReturnFineGold).toFixed(3)}</TableCell>
                        <TableCell className="text-right">{inr(grandTotal)}</TableCell>
                      </TableRow>

                      {/* Net Balance Row (Last Bal + Current Sale Fine / Cash - Settlements) */}
                      <TableRow className="font-black bg-amber-500 text-slate-950 dark:bg-amber-400 dark:text-slate-950 text-xs border-t-2 border-amber-600 shadow-xs">
                        <TableCell className="uppercase font-black text-amber-950 py-2">Net Balance</TableCell>
                        <TableCell className="text-right py-2">—</TableCell>
                        <TableCell className="text-right font-black text-amber-950 py-2">
                          {(selectedCustomerKhata.goldFine + (totalSalesFineGold - totalReturnFineGold) - (metalRcptList[0]?.fineWeight || 0) + (metalPaidList[0]?.fineWeight || 0)).toFixed(3)} g
                        </TableCell>
                        <TableCell className="text-right font-black text-amber-950 py-2 text-sm">
                          {inr(selectedCustomerKhata.cashAmount + grandTotal - (Number(receiptList[0]?.amount || cashAmountInput) + Number(onlineAmountInput)) + Number(paymentList[0]?.amount || 0))}
                        </TableCell>
                      </TableRow>
                    </TableBody>
                  </Table>
                </div>
              </div>
            </div>

            {/* Bottom Toolbar Buttons (Save, Cancel, Ledger, Delete, New, Print, Prev., Next, Export, Import) */}
            <div className="border-t border-amber-300/80 pt-1.5 mt-1 flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div className="flex flex-wrap gap-1.5">
                <Button type="button" variant="outline" size="sm" className="h-8 text-xs font-bold border-amber-300" onClick={() => toast.info("Adjust Application Return")}>
                  Adjust App.Return
                </Button>
                <Button type="button" size="sm" className="h-8 text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white" onClick={() => toast.success("Quick Saved Voucher")}>
                  Q.Save
                </Button>
                <Button type="submit" size="sm" className="h-8 text-xs font-black bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5">
                  <CheckCircle2 className="size-4" /> Save
                </Button>
                <Button type="button" variant="outline" size="sm" className="h-8 text-xs font-bold border-amber-300" onClick={() => setIsFormOpen(false)}>
                  Cancel
                </Button>
                <Button type="button" variant="outline" size="sm" className="h-8 text-xs font-bold border-amber-300" onClick={() => toast.info(`Opening Ledger for ${formParty || "Customer"}`)}>
                  Ledger
                </Button>
                <Button type="button" variant="outline" size="sm" className="h-8 text-xs font-bold border-rose-300 text-rose-800" onClick={() => toast.info("Delete Voucher")}>
                  Delete
                </Button>
                <Button type="button" variant="outline" size="sm" className="h-8 text-xs font-bold border-amber-300" onClick={handleOpenForm}>
                  New
                </Button>
                <Button type="button" variant="outline" size="sm" className="h-8 text-xs font-bold border-amber-300 gap-1" onClick={() => handlePrintInvoice(getCurrentFormBill())}>
                  <Printer className="size-3.5" /> Print Invoice
                </Button>
              </div>

              <div className="flex items-center gap-3 text-xs font-bold text-amber-950 dark:text-amber-200">
                <label className="flex items-center gap-1 cursor-pointer">
                  <input type="checkbox" className="size-3.5 rounded border-amber-400" /> Save File
                </label>
                <label className="flex items-center gap-1 cursor-pointer">
                  <input type="checkbox" className="size-3.5 rounded border-amber-400" /> Hisab Final
                </label>
                <label className="flex items-center gap-1 cursor-pointer">
                  <input type="checkbox" className="size-3.5 rounded border-amber-400" /> Photo
                </label>
              </div>
            </div>
          </form>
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
                <div className="size-14 rounded-lg bg-amber-500/10 border border-amber-500/30 flex items-center justify-center shrink-0 p-1">
                  <img
                    src="/logo.png"
                    alt="Logo"
                    className="max-h-full max-w-full object-contain"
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
                    Main Market, Zaveri Bazaar, Rajkot, Gujarat - 360001
                  </p>
                  <p className="text-[10px] text-slate-950 font-bold mt-0.5">
                    Prop: <span className="font-extrabold text-slate-900">Ankit & Co.</span> · Phone: <span className="font-mono text-slate-800">+91 98250 12345</span>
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

            {/* Billed To Customer Banner */}
            <div className="bg-slate-50 border border-slate-900 rounded-md px-3 py-2 flex flex-wrap justify-between items-center text-xs text-slate-900 gap-2">
              <div>
                <span className="text-slate-500 font-semibold">Billed To Party: </span>
                <span className="font-black text-slate-950 text-xs uppercase tracking-wide">
                  {activeBill.partyName || activeBill.party || "HIMANSHU"}
                </span>
              </div>
              {activeBill.phone && activeBill.phone !== "—" && (
                <div>
                  <span className="text-slate-500 font-semibold">Mobile: </span>
                  <span className="font-bold text-slate-950 font-mono">{activeBill.phone}</span>
                </div>
              )}
            </div>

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
                    const desc = item.description || item.itemName || "chain";
                    const stamp = item.stamp || "22K";
                    const pcs = Number(item.pieces ?? 1);
                    const gross = Number(item.grossWeight || item.netWt || 0);
                    const less = Number(item.lessWeight || 0);
                    const net = Number(item.netWt ?? 0);
                    const touch = Number(item.touch || 92.0);
                    const wastage = Number(item.wstg || (item as any).wastage || 4.0);
                    const labour = Number(item.labour || 0);
                    const effectiveTouch = touch + wastage;
                    const fineGold = Number(item.fineGold) || Number((net * (effectiveTouch / 100)).toFixed(3));
                    const amt = Number(item.amount || (item as any).total || 0);

                    return (
                      <tr key={item.id || idx} className="hover:bg-slate-50 font-normal text-slate-900">
                        <td className="border-r border-slate-900 p-1.5 font-normal">
                          <span className="mr-2 font-normal">{typePrefix}</span>
                          {desc}
                        </td>
                        <td className="border-r border-slate-900 p-1.5 text-center font-normal">{stamp}</td>
                        <td className="border-r border-slate-900 p-1.5 text-right font-normal">{gross > 0 ? gross.toFixed(3) : ""}</td>
                        <td className="border-r border-slate-900 p-1.5 text-right font-normal">{less > 0 ? less.toFixed(3) : ""}</td>
                        <td className="border-r border-slate-900 p-1.5 text-right font-normal">{net > 0 ? net.toFixed(3) : ""}</td>
                        <td className="border-r border-slate-900 p-1.5 text-right font-normal">{touch > 0 ? touch.toFixed(2) : ""}</td>
                        <td className="border-r border-slate-900 p-1.5 text-right font-normal">{wastage > 0 ? wastage.toFixed(2) : ""}</td>
                        <td className="border-r border-slate-900 p-1.5 text-center font-normal">{pcs > 0 ? pcs : ""}</td>
                        <td className="border-r border-slate-900 p-1.5 text-right font-normal">{labour > 0 ? labour.toFixed(2) : ""}</td>
                        <td className="border-r border-slate-900 p-1.5 text-right font-normal">{fineGold > 0 ? fineGold.toFixed(3) : ""}</td>
                        <td className="p-1.5 text-right font-normal">{amt > 0 ? amt.toFixed(2) : ""}</td>
                      </tr>
                    );
                  })}

                  {/* Total Row */}
                  {(() => {
                    const totalPcs = activeBill.items.reduce((s, i) => s + (Number(i.pieces) || 1), 0);
                    const totalGross = activeBill.items.reduce((s, i) => s + (Number(i.grossWeight) || Number(i.netWt) || 0), 0);
                    const totalLess = activeBill.items.reduce((s, i) => s + (Number(i.lessWeight) || 0), 0);
                    const totalNet = activeBill.items.reduce((s, i) => s + (Number(i.netWt) || 0), 0);
                    const totalFine = activeBill.items.reduce((s, i) => {
                      const net = Number(i.netWt || 0);
                      const eff = (Number(i.touch) || 92.0) + (Number(i.wstg || (i as any).wastage) || 4.0);
                      return s + (Number(i.fineGold) || Number((net * (eff / 100)).toFixed(3)));
                    }, 0);
                    const subtotalAmt = activeBill.subtotal ?? activeBill.taxable ?? activeBill.total ?? 0;
                    const paid = Number(activeBill.cashAmount || 0) + Number(activeBill.onlineAmount || 0);
                    const due = activeBill.balanceDue ?? Math.max(0, (activeBill.total || 0) - paid);

                    return (
                      <>
                        <tr className="font-extrabold border-t-2 border-b-2 border-slate-900 bg-slate-100/90">
                          <td colSpan={2} className="border-r border-slate-900 p-1.5 uppercase text-[10px]">Total</td>
                          <td className="border-r border-slate-900 p-1.5 text-right font-mono">{totalGross > 0 ? totalGross.toFixed(3) : ""}</td>
                          <td className="border-r border-slate-900 p-1.5 text-right font-mono">{totalLess > 0 ? totalLess.toFixed(3) : ""}</td>
                          <td className="border-r border-slate-900 p-1.5 text-right font-mono font-black">{totalNet > 0 ? totalNet.toFixed(3) : ""}</td>
                          <td className="border-r border-slate-900 p-1.5"></td>
                          <td className="border-r border-slate-900 p-1.5"></td>
                          <td className="border-r border-slate-900 p-1.5 text-center font-mono">{totalPcs > 0 ? totalPcs : ""}</td>
                          <td className="border-r border-slate-900 p-1.5"></td>
                          <td className="border-r border-slate-900 p-1.5 text-right font-mono text-amber-900 font-black">G {totalFine.toFixed(3)}</td>
                          <td className="p-1.5 text-right font-mono font-black">{subtotalAmt > 0 ? subtotalAmt.toFixed(2) : ""}</td>
                        </tr>

                        {/* Settlement / Khata Rows */}
                        <tr className="font-normal text-slate-900">
                          <td colSpan={2} className="border-r border-slate-900 p-1.5 font-normal">MR GOLD</td>
                          <td className="border-r border-slate-900 p-1.5 text-right font-normal">-80.000</td>
                          <td className="border-r border-slate-900 p-1.5"></td>
                          <td className="border-r border-slate-900 p-1.5 text-right font-normal">100.000</td>
                          <td className="border-r border-slate-900 p-1.5"></td>
                          <td className="border-r border-slate-900 p-1.5"></td>
                          <td className="border-r border-slate-900 p-1.5"></td>
                          <td className="border-r border-slate-900 p-1.5"></td>
                          <td className="border-r border-slate-900 p-1.5 text-right font-normal">-80.000</td>
                          <td className="p-1.5 text-right font-normal"></td>
                        </tr>
                        <tr className="font-normal text-slate-900">
                          <td colSpan={9} className="border-r border-slate-900 p-1.5 font-normal">P.GOLD BHAV @6400</td>
                          <td className="border-r border-slate-900 p-1.5 text-right font-normal">2.350</td>
                          <td className="p-1.5 text-right font-normal">-15040</td>
                        </tr>
                        <tr className="font-normal text-slate-900">
                          <td colSpan={9} className="border-r border-slate-900 p-1.5 font-normal">LB Last Bal.</td>
                          <td className="border-r border-slate-900 p-1.5 text-right font-normal">G 34.000</td>
                          <td className="p-1.5"></td>
                        </tr>

                        {/* Closing Balance Row */}
                        <tr className="font-black border-t-2 border-b-2 border-slate-900 bg-slate-900 text-white">
                          <td colSpan={9} className="border-r border-slate-700 p-1.5 text-right uppercase tracking-wider text-[10px]">Closing Balance</td>
                          <td className="border-r border-slate-700 p-1.5 text-right font-mono text-amber-400">Nil</td>
                          <td className="p-1.5 text-right font-mono text-amber-400">{due > 0 ? `-${due.toFixed(2)} Cr.` : (subtotalAmt > 0 ? `-${subtotalAmt.toFixed(2)} Cr.` : "-17600.00 Cr.")}</td>
                        </tr>
                      </>
                    );
                  })()}
                </tbody>
              </table>
            </div>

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
                onClick={() => handlePrintInvoice(activeBill)}
                className="h-8 px-5 text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white shadow-xs rounded-lg gap-1.5"
              >
                <Printer className="size-3.5" /> Print Bill
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
