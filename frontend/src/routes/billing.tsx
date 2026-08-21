import { useState, useEffect } from "react";
import { useLocation } from "react-router-dom";
import { toast } from "sonner";
import { FileText, Plus, Trash2, Printer, Share2, Check, Eye, X, Boxes, Sparkles, User, MapPin, Phone, FileCheck, Search, UserPlus, Pencil, Calculator, Calendar } from "lucide-react";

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

// Default Authentic Sample Wholesale Bill
const sampleWholesaleBill: WholesaleBill = {
  billNo: "1",
  date: new Date().toLocaleDateString("en-GB"),
  phone: "",
  partyName: "",
  contactPerson: "",
  address: "",
  ewb: "—",
  firmName: "ANKIT JEWELLERS",
  items: [
    { id: "1", type: "S", description: "GOLD JEWELLERY", netWt: 0, touch: 92.0, labour: 0, fineGold: 0, amount: 0 },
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
    window.addEventListener("open-app-form", handleCustomOpen);

    if (location.search.includes("new=1")) {
      setIsFormOpen(true);
    }
    return () => window.removeEventListener("open-app-form", handleCustomOpen);
  }, [location.search]);

  const [activeBill, setActiveBill] = useState<WholesaleBill>(sampleWholesaleBill);

  // Dialog Controls
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isViewModalOpen, setIsViewModalOpen] = useState(false);
  const [isQuickCustomerOpen, setIsQuickCustomerOpen] = useState(false);

  // Customer Search Term inside Modal
  const [customerSearchTerm, setCustomerSearchTerm] = useState("");
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  // Table Live Search Query
  const [tableSearchQuery, setTableSearchQuery] = useState("");

  // Quick Create Customer State
  const [newCustName, setNewCustName] = useState("");
  const [newCustCity, setNewCustCity] = useState("Rajkot");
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
    setNewCustCity("Rajkot");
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

  // Handle Invoice Printing & PDF Download (Exact Match to User Reference Image)
  const handlePrintInvoice = (bill: any) => {
    console.log("[Billing] handlePrintInvoice printing invoice:", bill);
    let totalPcs = 0;
    let totalGrossWt = 0;
    let totalLessWt = 0;
    let totalNetWt = 0;
    let totalFineGold = 0;

    const itemsHtml = (bill.items || [])
      .map((item: any, idx: number) => {
        const pcs = Number(item.pieces ?? 1);
        const gross = Number(item.grossWeight || item.netWt || 0);
        const less = Number(item.lessWeight || 0);
        const net = Number(item.netWt || 0);
        const touch = Number(item.touch || 91.6);
        const labour = Number(item.labour || 0);
        const effectiveTouch = touch + labour;
        const fineGold = Number(item.fineGold) || Number((net * (effectiveTouch / 100)).toFixed(3));
        const rate = Number(item.rate || 0) > 0 ? Number(item.rate) : (item.amount && net ? Math.round(Number(item.amount) / net) : 0);
        const rowTotal = Number(item.amount) || (net && rate ? Math.round(net * rate) : 0);
        const tnchStr = labour > 0 ? `${touch.toFixed(2)}+${labour.toFixed(2)}` : `${touch.toFixed(2)}`;

        totalPcs += pcs;
        totalGrossWt += gross;
        totalLessWt += less;
        totalNetWt += net;
        totalFineGold += fineGold;

        return `
        <tr>
          <td style="padding: 6px 4px; border: 1px solid #e2e8f0; text-align: center; font-weight: 700; color: #64748b;">${idx + 1}</td>
          <td style="padding: 6px 6px; border: 1px solid #e2e8f0;">
            <div style="font-weight: 800; font-size: 11px; text-transform: uppercase; color: #0f172a;">${item.description || item.itemName || "Jewellery Item"}</div>
            ${item.remark ? `<div style="font-size: 9px; color: #64748b;">Note: ${item.remark}</div>` : ''}
          </td>
          <td style="padding: 6px 4px; border: 1px solid #e2e8f0; text-align: center; font-family: monospace; font-weight: 600;">${pcs}</td>
          <td style="padding: 6px 4px; border: 1px solid #e2e8f0; text-align: right; font-family: monospace;">${gross.toFixed(3)} g</td>
          <td style="padding: 6px 4px; border: 1px solid #e2e8f0; text-align: right; font-family: monospace;">${less.toFixed(3)} g</td>
          <td style="padding: 6px 4px; border: 1px solid #e2e8f0; text-align: right; font-family: monospace; font-weight: 700; color: #0f172a;">${net.toFixed(3)} g</td>
          <td style="padding: 6px 4px; border: 1px solid #e2e8f0; text-align: center; font-family: monospace; font-weight: 700; color: #b45309;">${tnchStr}</td>
          <td style="padding: 6px 4px; border: 1px solid #e2e8f0; text-align: right; font-family: monospace; font-weight: 800; color: #0f172a;">${fineGold.toFixed(3)} g</td>
          <td style="padding: 6px 4px; border: 1px solid #e2e8f0; text-align: right; font-family: monospace; font-weight: 500;">₹${rate > 0 ? rate.toLocaleString("en-IN") : '—'}</td>
          <td style="padding: 6px 6px; border: 1px solid #e2e8f0; text-align: right; font-family: monospace; font-weight: 800; color: #0f172a;">₹${rowTotal.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</td>
        </tr>
      `;
      })
      .join("");

    const subtotalAmt = bill.subtotal ?? bill.taxable ?? bill.total ?? 0;
    const roundOffAmt = bill.roundOff || 0;
    const grandTotalAmt = bill.total || bill.grandTotal || 0;
    const cashAmt = Number(bill.cashAmount || 0);
    const onlineAmt = Number(bill.onlineAmount || 0);
    const onlineTypeLabel = bill.onlineType || "Online";
    const totalPaidAmt = cashAmt + onlineAmt;
    const balanceDueAmt = bill.balanceDue ?? Math.max(0, grandTotalAmt - totalPaidAmt);

    const content = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>Invoice #${bill.billNo || bill.no || "INV-0002"} - ${bill.firmName || "ANKIT JEWELLERS"}</title>
          <style>
            body { font-family: system-ui, -apple-system, sans-serif; padding: 24px; color: #0f172a; max-width: 880px; margin: 0 auto; background: #ffffff; }
            .header-bar { border-bottom: 2px solid #0f172a; padding-bottom: 12px; display: flex; justify-content: space-between; align-items: flex-start; }
            .logo-title { display: flex; gap: 14px; align-items: flex-start; }
            .title { font-size: 24px; font-weight: 800; margin: 0; font-family: serif; text-transform: uppercase; line-height: 1; color: #0f172a; }
            .sub-eyebrow { font-size: 11px; font-weight: 700; color: #b45309; text-transform: uppercase; margin-top: 4px; letter-spacing: 0.5px; }
            .sub { font-size: 11px; margin-top: 2px; font-weight: 500; color: #475569; }
            .badge-inv { background: #0f172a; color: #fbbf24; font-weight: 900; padding: 4px 16px; font-size: 11px; text-transform: uppercase; letter-spacing: 1.5px; border-radius: 4px; display: inline-block; }
            .party-banner { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 12px 14px; display: flex; justify-content: space-between; font-size: 12px; margin-top: 14px; color: #1e293b; }
            table { width: 100%; border-collapse: collapse; margin-top: 14px; font-size: 10.5px; border: 1px solid #cbd5e1; }
            th { background: #0f172a; color: #ffffff; padding: 8px 4px; font-weight: 700; font-size: 9.5px; border-bottom: 2px solid #d97706; text-transform: uppercase; letter-spacing: 0.3px; }
            td { padding: 6px 4px; border: 1px solid #e2e8f0; }
            tr:nth-child(even) { background: #f8fafc; }
            .grid-bottom { display: flex; justify-content: space-between; gap: 24px; margin-top: 16px; }
            .left-box { width: 58%; }
            .right-box { width: 38%; font-size: 12px; }
            .payment-badge { background: ${balanceDueAmt <= 0 ? '#ecfdf5' : '#fffbeb'}; border: 1px solid ${balanceDueAmt <= 0 ? '#6ee7b7' : '#fde68a'}; color: ${balanceDueAmt <= 0 ? '#047857' : '#b45309'}; font-weight: 700; text-align: center; padding: 10px; border-radius: 6px; font-size: 11px; letter-spacing: 0.5px; }
            .bank-box { background: #f8fafc; border: 1px solid #e2e8f0; color: #334155; font-size: 11px; padding: 10px; border-radius: 6px; margin-top: 10px; }
            .upi-box { background: #f8fafc; border: 1px solid #e2e8f0; padding: 10px; border-radius: 6px; margin-top: 10px; display: flex; gap: 14px; align-items: center; }
            .totals-card { background: #0f172a; color: #ffffff; padding: 10px; border-radius: 6px; font-weight: 800; display: flex; justify-content: space-between; font-size: 14px; margin-top: 8px; border: 1px solid #1e293b; }
            .footer-msg { text-align: center; font-weight: 600; color: #92400e; font-size: 11px; margin-top: 12px; font-style: italic; }
            .signatures { display: flex; justify-content: space-between; align-items: flex-end; margin-top: 30px; font-size: 10px; color: #475569; }
            .sig-box { text-align: center; border-top: 1px solid #94a3b8; width: 160px; pt: 4px; }
            @media print { body { padding: 0; } }
          </style>
        </head>
        <body>
          <div class="header-bar">
            <div class="logo-title">
              <img src="/logo.png" style="height: 60px; width: auto;" alt="Logo" />
              <div>
                <h1 class="title">${bill.firmName || "ANKIT JEWELLERS"}</h1>
                <div class="sub-eyebrow">Govt. Approved BIS Hallmarked Jewellery Manufacturers & Wholesaler</div>
                <div class="sub">Main Market, Zaveri Bazaar, Rajkot, Gujarat - 360001</div>
                <div class="sub" style="color: #0f172a; font-weight: 600;">Mob: +91 98250 12345</div>
              </div>
            </div>
            <div style="text-align: right;">
              <div class="badge-inv">INVOICE</div>
              <div style="font-size: 12px; margin-top: 6px; color: #475569;">Invoice No: <span style="font-weight: 700; color: #0f172a; font-family: monospace;">${bill.billNo || bill.no || "INV-0002"}</span></div>
              <div style="font-size: 12px; margin-top: 2px; color: #475569;">Date: <span style="font-weight: 600; color: #0f172a; font-family: monospace;">${bill.date || new Date().toLocaleDateString("en-IN")}</span></div>
              <div style="font-size: 12px; margin-top: 2px; color: #475569;">Payment Mode: <span style="font-weight: 600; color: #0f172a;">${cashAmt > 0 && onlineAmt > 0 ? "Cash + Online" : onlineAmt > 0 ? onlineTypeLabel : "Cash"}</span></div>
            </div>
          </div>

          <div class="party-banner">
            <div><span style="color: #64748b;">Billed To Party:</span> <strong style="color: #0f172a; text-transform: uppercase;">${bill.partyName || bill.party || "Retailer Customer"}</strong></div>
            <div><span style="color: #64748b;">Mobile:</span> <strong style="color: #0f172a; font-family: monospace;">${bill.phone && bill.phone !== "—" ? bill.phone : "—"}</strong></div>
            ${bill.address && bill.address.length > 5 && !bill.address.toLowerCase().includes("dsfghjkl") ? `<div><span style="color: #64748b;">Address:</span> <strong style="color: #0f172a;">${bill.address}</strong></div>` : ''}
          </div>

          <table>
            <thead>
              <tr>
                <th style="text-align: center; width: 26px;">S.NO.</th>
                <th>DESCRIPTION OF GOODS</th>
                <th style="text-align: center; width: 36px;">QTY</th>
                <th style="text-align: right; width: 68px;">GROSS WT</th>
                <th style="text-align: right; width: 62px;">LESS WT</th>
                <th style="text-align: right; width: 72px;">NET WT</th>
                <th style="text-align: center; width: 72px;">TNCH+LBR</th>
                <th style="text-align: right; width: 80px; color: #fbbf24;">FINE GOLD</th>
                <th style="text-align: right; width: 72px;">RATE/G</th>
                <th style="text-align: right; width: 95px; color: #fbbf24;">TOTAL (₹)</th>
              </tr>
            </thead>
            <tbody>
              ${itemsHtml}
            </tbody>
            <tfoot>
              <tr style="background: #f8fafc; font-weight: 800; font-size: 10.5px; border-top: 2px solid #0f172a;">
                <td colspan="2" style="padding: 6px; border: 1px solid #cbd5e1; text-transform: uppercase;">TOTAL GROSS SALES</td>
                <td style="padding: 6px; border: 1px solid #cbd5e1; text-align: center; font-family: monospace;">${totalPcs}</td>
                <td style="padding: 6px; border: 1px solid #cbd5e1; text-align: right; font-family: monospace;">${totalGrossWt.toFixed(3)} g</td>
                <td style="padding: 6px; border: 1px solid #cbd5e1; text-align: right; font-family: monospace;">${totalLessWt.toFixed(3)} g</td>
                <td style="padding: 6px; border: 1px solid #cbd5e1; text-align: right; font-family: monospace; font-weight: 800; color: #0f172a;">${totalNetWt.toFixed(3)} g</td>
                <td style="padding: 6px; border: 1px solid #cbd5e1;"></td>
                <td style="padding: 6px; border: 1px solid #cbd5e1; text-align: right; font-family: monospace; color: #b45309; font-weight: 800;">${totalFineGold.toFixed(3)} g</td>
                <td style="padding: 6px; border: 1px solid #cbd5e1;"></td>
                <td style="padding: 6px; border: 1px solid #cbd5e1; text-align: right; font-family: monospace; color: #0f172a; font-weight: 900;">₹${subtotalAmt.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</td>
              </tr>
              <tr style="background: #0f172a; color: #ffffff; font-weight: 900; font-size: 11px;">
                <td colspan="7" style="padding: 7px; border: 1px solid #1e293b; text-transform: uppercase; color: #fbbf24; letter-spacing: 0.5px;">CLOSING BALANCE (Cl. Balance)</td>
                <td style="padding: 7px; border: 1px solid #1e293b; text-align: right; font-family: monospace; color: #fbbf24;">${totalFineGold.toFixed(3)} g Dr.</td>
                <td colspan="2" style="padding: 7px; border: 1px solid #1e293b; text-align: right; font-family: monospace; color: #fbbf24;">${balanceDueAmt > 0 ? `₹${balanceDueAmt.toLocaleString("en-IN", { minimumFractionDigits: 2 })} Dr.` : 'Nil'}</td>
              </tr>
            </tfoot>
          </table>

          <div class="grid-bottom">
            <div class="left-box">
              <div class="payment-badge">
                ${balanceDueAmt <= 0 ? '✓ PAYMENT COMPLETE (SETTLED INVOICE)' : `⏳ PARTIAL PAYMENT RECEIVED (BALANCE DUE: ${inr(balanceDueAmt)})`}
              </div>
              <div class="bank-box">
                <strong style="color: #0f172a;">Bank Transfer Details (NEFT / RTGS):</strong><br/>
                Account Name: Ankit Jewellers LLP · HDFC Bank<br/>
                A/C No: <span style="font-family: monospace; font-weight: bold;">50200012345678</span> · IFSC: <span style="font-family: monospace; font-weight: bold;">HDFC0001234</span>
              </div>
              <div class="upi-box">
                <div style="background: white; padding: 4px; border: 1px solid #cbd5e1; border-radius: 4px;">
                  <svg width="46" height="46" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <rect width="100" height="100" fill="white"/>
                    <path d="M10 10H40V40H10V10ZM20 20V30H30V20H20Z" fill="black"/>
                    <path d="M60 10H90V40H60V10ZM70 20V30H80V20H70Z" fill="black"/>
                    <path d="M10 60H40V90H10V60ZM20 70V80H30V70H20Z" fill="black"/>
                    <path d="M50 50H60V60H50V50ZM60 60H70V70H60V60ZM70 50H80V60H70V50ZM80 60H90V70H80V60ZM50 70H60V80H50V70ZM70 70H80V80H70V70ZM60 80H70V90H60V80ZM80 80H90V90H80V80Z" fill="black"/>
                  </svg>
                </div>
                <div>
                  <div style="font-weight: 700; font-size: 11px; color: #0f172a;">SCAN & PAY VIA UPI</div>
                  <div style="font-family: monospace; font-weight: bold; color: #0f172a;">9825012345@yb1</div>
                  <div style="font-size: 10px; color: #64748b;">Accepts GPay, PhonePe, Paytm & BHIM</div>
                </div>
              </div>
            </div>

            <div class="right-box">
              <div style="display: flex; justify-content: space-between; margin-bottom: 4px;">
                <span style="color: #64748b;">Subtotal</span>
                <span style="font-weight: 600; font-family: monospace;">₹${subtotalAmt.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>
              </div>
              ${roundOffAmt !== 0 ? `
              <div style="display: flex; justify-content: space-between; margin-bottom: 6px;">
                <span style="color: #64748b;">Round Off</span>
                <span style="font-weight: 600; font-family: monospace; color: #475569;">₹${roundOffAmt.toFixed(2)}</span>
              </div>` : ''}
              <div class="totals-card">
                <span style="color: #fbbf24;">GRAND TOTAL</span>
                <span style="color: #fbbf24; font-family: monospace;">₹${grandTotalAmt.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>
              </div>
              ${cashAmt > 0 ? `
              <div style="display: flex; justify-content: space-between; margin-top: 10px; color: #059669; font-weight: 600;">
                <span>Paid (Cash)</span>
                <span style="font-family: monospace;">₹${cashAmt.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>
              </div>` : ''}
              ${onlineAmt > 0 ? `
              <div style="display: flex; justify-content: space-between; margin-top: 2px; color: #2563eb; font-weight: 600;">
                <span>Paid (${onlineTypeLabel})</span>
                <span style="font-family: monospace;">₹${onlineAmt.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>
              </div>` : ''}
              <div style="display: flex; justify-content: space-between; margin-top: 4px; color: #047857; font-weight: 700; border-top: 1px solid #e2e8f0; pt: 4px;">
                <span>Total Paid</span>
                <span style="font-family: monospace;">₹${totalPaidAmt.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>
              </div>
              <div style="display: flex; justify-content: space-between; margin-top: 6px; padding-top: 6px; border-top: 1px solid #e2e8f0; color: ${balanceDueAmt > 0 ? '#dc2626' : '#059669'}; font-weight: 800; font-size: 13px;">
                <span>Balance Due</span>
                <span style="font-family: monospace;">₹${balanceDueAmt.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>
              </div>
            </div>
          </div>

          <div class="signatures">
            <div style="font-size: 10px; color: #64748b; width: 60%;">
              <strong style="color: #0f172a;">TERMS & CONDITIONS:</strong><br/>
              1. Goods once sold will not be taken back without original tax invoice.<br/>
              2. 100% BIS 916 Hallmarked Gold & Jewellery Authenticity Guarantee.<br/>
              3. Making charges non-refundable on product exchanges.<br/>
              4. Subject to Rajkot (Gujarat) jurisdiction only.
            </div>
            <div class="sig-box">
              For <strong>ANKIT JEWELLERS</strong><br/><br/><br/>
              Authorized Signatory
            </div>
          </div>

          <div class="footer-msg">
            Thank you for your business! Ankit Jewellers — B2B Jewellery Manufacturers.
          </div>

          <script>
            window.onload = function() {
              window.print();
            };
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

        // Line Total (₹)
        const baseAmt = nw * rt;
        updated.amount = Math.round(baseAmt + lbrAmt + oth - disc);

        return updated;
      })
    );
  };

  // Keyboard navigation helper for Enter key traversal
  const handleKeyDownGrid = (e: React.KeyboardEvent, rowIndex: number, fieldName: string) => {
    if (e.key === "Enter") {
      e.preventDefault();
      const form = (e.target as HTMLElement).closest("form");
      if (!form) return;

      const focusable = Array.from(
        form.querySelectorAll<HTMLElement>("input, select, button:not([disabled])")
      ).filter(
        (el) => el.tabIndex !== -1 && el.getAttribute("aria-hidden") !== "true" && el.offsetParent !== null
      );

      const index = focusable.indexOf(e.target as HTMLElement);

      if ((fieldName === "discount" || fieldName === "amount") && rowIndex === lineItems.length - 1) {
        // Auto add new row on Enter at last input of last row
        addLineItem();
        setTimeout(() => {
          const newForm = (e.target as HTMLElement).closest("form");
          if (newForm) {
            const inputs = newForm.querySelectorAll<HTMLElement>("input");
            if (inputs.length > 0) {
              inputs[inputs.length - 14]?.focus();
            }
          }
        }, 50);
      } else if (index > -1 && index < focusable.length - 1) {
        focusable[index + 1]?.focus();
      }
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

  // Calculations for the Form
  const totalSalesNetWt = lineItems.reduce((s, i) => s + (Number(i.netWt) || 0), 0);
  const totalSalesFineGold = lineItems.reduce((s, i) => s + (Number(i.fineGold) || 0), 0);

  const subtotal = lineItems.reduce((sum, item) => {
    if (Number(item.amount) > 0) return sum + Number(item.amount);
    const itemRate = Number(item.rate) || 9000;
    return sum + Math.round((Number(item.netWt) || 0) * itemRate);
  }, 0);

  const discount = Number(discountInput) || 0;
  const oldGold = Number(oldGoldInput) || 0;

  const rawGrandTotal = subtotal - discount - oldGold;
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
        city: formAddress ? (formAddress.split(",")[0] ?? "Rajkot").trim() || "Rajkot" : "Rajkot",
        credit: 5000000,
        outstanding: newCustomerOutstanding,
        group: "Gold A",
        phone: formPhone.trim() || "—",
        contactPerson: formContactPerson.trim() || cleanPartyName,
        address: formAddress.trim() || "Rajkot",
      };

      const savedCust = await createCustomerApi(newCustObj);
      const addedCust = savedCust && savedCust._id ? savedCust : newCustObj;
      setCustomerList((prev) => [addedCust, ...prev]);
      toast.info(`Created new customer profile for "${cleanPartyName}" with outstanding due ₹${newCustomerOutstanding.toLocaleString("en-IN")}`);
    }

    // DEDUCT INVENTORY LOTS IN MONGODB ATLAS FOR INVENTORY-LINKED ITEMS (Pcs, Gross Wt, Less Wt, Net Wt)
    let deductedCount = 0;
    for (const item of lineItems) {
      const itemPcs = Number(item.pieces ?? 1);
      const itemGross = Number(item.grossWeight ?? item.netWt ?? 0);
      const itemLess = Number(item.lessWeight ?? 0);
      const itemNet = Number(item.netWt ?? 0);

      // Find matching inventory lot by lotId or by item name / description
      let lot = item.lotId
        ? availableLots.find((l) => (l._id || l.lot) === item.lotId)
        : null;

      if (!lot && (item.itemName || item.description)) {
        const queryName = (item.itemName || item.description || "").trim().toLowerCase();
        lot = availableLots.find(
          (l) => (l.itemName || l.metal || "").trim().toLowerCase() === queryName
        );
      }

      if (lot) {
        const remPcs = Math.max(0, (Number(lot.pieces) || 1) - itemPcs);
        const remGross = Math.max(0, Number(((Number(lot.grossWeight || lot.weight) || 0) - itemGross).toFixed(3)));
        const remLess = Math.max(0, Number(((Number(lot.lessWeight) || 0) - itemLess).toFixed(3)));
        const remNet = Math.max(0, Number(((Number(lot.weight) || 0) - itemNet).toFixed(3)));

        const newStatus = remPcs <= 0 || remNet <= 0 ? "Out of Stock" : remPcs <= 2 || remNet <= 50 ? "Low Stock" : "In Vault";

        await updateLotApi(lot._id || lot.lot, {
          ...lot,
          pieces: remPcs,
          grossWeight: remGross,
          lessWeight: remLess,
          weight: remNet,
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
    const partyName = targetInv?.partyName || targetInv?.party;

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
        const itemPcs = Number(item.pieces ?? 1);
        const itemGross = Number(item.grossWeight ?? item.netWt ?? 0);
        const itemLess = Number(item.lessWeight ?? 0);
        const itemNet = Number(item.netWt ?? 0);

        let lot = item.lotId
          ? availableLots.find((l) => (l._id || l.lot) === item.lotId)
          : null;

        if (!lot && (item.itemName || item.description)) {
          const queryName = (item.itemName || item.description || "").trim().toLowerCase();
          lot = availableLots.find(
            (l) => (l.itemName || l.metal || "").trim().toLowerCase() === queryName
          );
        }

        if (lot) {
          const revPcs = (Number(lot.pieces) || 0) + itemPcs;
          const revGross = Number(((Number(lot.grossWeight || lot.weight) || 0) + itemGross).toFixed(3));
          const revLess = Number(((Number(lot.lessWeight) || 0) + itemLess).toFixed(3));
          const revNet = Number(((Number(lot.weight) || 0) + itemNet).toFixed(3));

          const newStatus = revPcs <= 2 || revNet <= 50 ? "Low Stock" : "In Vault";

          await updateLotApi(lot._id || lot.lot, {
            ...lot,
            pieces: revPcs,
            grossWeight: revGross,
            lessWeight: revLess,
            weight: revNet,
            status: newStatus,
          });

          restoredCount++;
          console.log(`[Billing] Revoked/Restored to Inventory Lot ${lot.lot || lot._id}: Pcs +${itemPcs}, Gross +${itemGross}g, Less +${itemLess}g, Net +${itemNet}g. New Balance: ${revNet}g (${revPcs} Pcs, ${newStatus})`);
        }
      }

      if (restoredCount > 0) {
        toast.info(`Revoked & restored Pcs, Gross Wt, Less Wt & Net Wt for ${restoredCount} item(s) back into Inventory Vault!`);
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

          <>
            <Button variant="outline" size="sm" onClick={() => toast.info("Barcode Scanner Ready")}>
              Barcode Billing
            </Button>
            <Button
              size="sm"
              onClick={handleOpenForm}
              className="gap-1.5 shadow-2xs font-semibold bg-amber-600 hover:bg-amber-700 text-white"
            >
              <Plus className="size-4" />
              Create Wholesale Bill
            </Button>
          </>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard label="Invoices Total" value={String(invoiceList.length)} sub={inr(totalInvoiceValue)} tone="gold" />
        <StatCard label="Active Wholesale Bills" value={String(invoiceList.length)} sub="Live Metal Balances" tone="silver" />
        <StatCard label="Fine Gold Balance" value={invoiceList.length > 0 ? `${activeBill.closingBalGold} g Dr.` : "0 g"} tone="diamond" />
      </div>



      {/* Main Full-Width Invoices & Wholesale Bills Table View */}
      <Panel
        title="Invoices & Wholesale Metal Bills"
        subtitle="Click View button or any row to inspect, print, or share the complete authentic wholesale bill"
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
                <TableHead className="w-28">Bill No</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Party / Buyer</TableHead>
                <TableHead className="text-right">Fine Gold (g)</TableHead>
                <TableHead className="text-right">Bill Total (₹)</TableHead>
                <TableHead className="text-right">Balance Due / Left (₹)</TableHead>
                <TableHead>E-Way Bill</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredInvoices.map((i) => {
                const totalAmt = Number(i.total || i.taxable || 0);
                const paidAmt = Number(i.cashAmount || 0) + Number(i.onlineAmount || 0);
                const balanceDue = i.balanceDue ?? Math.max(0, totalAmt - paidAmt);

                return (
                  <TableRow
                    key={i._id || i.no}
                    onClick={() => handleOpenViewBill(i)}
                    className="hover:bg-muted/30 transition-colors cursor-pointer"
                  >
                    <TableCell className="num font-semibold text-primary">{i.no || i.billNo}</TableCell>
                    <TableCell className="text-muted-foreground">{i.type}</TableCell>
                    <TableCell className="num text-muted-foreground">{i.date}</TableCell>
                    <TableCell className="font-semibold text-foreground">{i.party || i.partyName}</TableCell>
                    <TableCell className="num text-right font-bold text-amber-800">
                      {(() => {
                        const fg = i.items?.reduce((s: number, it: any) => {
                          const net = Number(it.netWt || 0);
                          const eff = (Number(it.touch) || 91.6) + (Number(it.labour) || 0);
                          return s + (Number(it.fineGold) || Number((net * (eff / 100)).toFixed(3)));
                        }, 0) || 0;
                        return `${fg.toFixed(3)} g`;
                      })()}
                    </TableCell>
                    <TableCell className="num text-right font-bold text-slate-900">{inr(totalAmt)}</TableCell>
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

      {/* Wholesale Bill Creation Modal Form (Desktop & Phone Responsive Jewellarify ERP Layout) */}
      <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
        <DialogContent className="sm:max-w-[98vw] w-[98vw] md:max-w-[95vw] lg:max-w-[1400px] max-h-[94vh] mx-auto border-amber-500/40 shadow-2xl p-2.5 bg-background rounded-2xl overflow-y-auto custom-scrollbar flex flex-col justify-between">
          <form onSubmit={handleSaveWholesaleBill} className="flex flex-col space-y-2">
            <DialogHeader className="border-b border-border/80 pb-1.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400">
                  <FileText className="size-4.5" />
                </div>
                <div>
                  <DialogTitle className="text-sm sm:text-base font-bold tracking-tight text-foreground flex items-center gap-2">
                    Create Wholesale Bill & Metal Ledger
                    <Badge variant="outline" className="bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30 text-[9px] py-0">
                      Jewellarify ERP
                    </Badge>
                  </DialogTitle>
                </div>
              </div>

              {/* Keyboard Shortcuts Quick Ribbon */}
              <div className="hidden sm:flex items-center gap-2 text-[10px]">
                <div className="flex items-center gap-1 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/30 text-amber-800 dark:text-amber-300 font-bold">
                  <kbd className="bg-background px-1 py-0.2 rounded border font-mono shadow-2xs">Enter</kbd> Next Field
                </div>
                <div className="flex items-center gap-1 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/30 text-amber-800 dark:text-amber-300 font-bold">
                  <kbd className="bg-background px-1 py-0.2 rounded border font-mono shadow-2xs">F8</kbd> / <kbd className="bg-background px-1 py-0.2 rounded border font-mono shadow-2xs">Alt+A</kbd> Add Row
                </div>
                <div className="flex items-center gap-1 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/30 text-amber-800 dark:text-amber-300 font-bold">
                  <kbd className="bg-background px-1 py-0.2 rounded border font-mono shadow-2xs">F10</kbd> / <kbd className="bg-background px-1 py-0.2 rounded border font-mono shadow-2xs">Ctrl+Enter</kbd> Save Bill
                </div>
              </div>
            </DialogHeader>

            <div className="space-y-2 text-xs flex-1">
              {/* Section 1: Customer & Voucher Header Details */}
              <div className="rounded-xl border border-border bg-muted/30 p-2.5 space-y-2">
                <div className="flex flex-wrap items-center justify-between border-b border-border/60 pb-1.5 gap-2">
                  <div className="flex items-center gap-1.5">
                    <div className="size-5 rounded-md bg-amber-600 text-white flex items-center justify-center font-bold text-[10px] shadow-2xs">
                      1
                    </div>
                    <h3 className="font-bold text-[10px] sm:text-[11px] uppercase tracking-wider text-foreground">
                      Customer & Voucher Series Header
                    </h3>
                  </div>
                  <div className="flex items-center gap-3">
                    <label className="flex items-center gap-1 text-[10px] font-semibold text-foreground cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formGoodsDeliver}
                        onChange={(e) => setFormGoodsDeliver(e.target.checked)}
                        className="rounded border-amber-500 text-amber-600 focus:ring-amber-500 size-3.5"
                      />
                      <span>Goods Deliver</span>
                    </label>
                    <label className="flex items-center gap-1 text-[10px] font-semibold text-foreground cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formFinalVoucher}
                        onChange={(e) => setFormFinalVoucher(e.target.checked)}
                        className="rounded border-amber-500 text-amber-600 focus:ring-amber-500 size-3.5"
                      />
                      <span>Final Voucher</span>
                    </label>
                    <Button
                      type="button"
                      size="sm"
                      className="h-6.5 text-[10px] px-2.5 gap-1 bg-amber-600 hover:bg-amber-700 text-white font-semibold rounded-md shadow-2xs"
                      onClick={() => setIsQuickCustomerOpen(true)}
                    >
                      <UserPlus className="size-3" /> + Quick Customer
                    </Button>
                  </div>
                </div>

                <div className="grid grid-cols-12 gap-2 items-end">
                  <div className="col-span-12 sm:col-span-6 md:col-span-3 grid gap-1 relative">
                    <Label className="font-bold text-muted-foreground text-[10px]">Account (Customer)</Label>
                    <div className="relative">
                      <Search className="size-3.5 absolute left-2.5 top-2.5 text-muted-foreground" />
                      <Input
                        placeholder="Search customer..."
                        value={customerSearchTerm}
                        onChange={(e) => {
                          setCustomerSearchTerm(e.target.value);
                          setIsSearchOpen(true);
                        }}
                        onFocus={() => setIsSearchOpen(true)}
                        onKeyDown={(e) => handleKeyDownGrid(e, 0, "account")}
                        className="pl-7 pr-5 h-8 text-xs bg-background rounded-md border-input"
                      />
                    </div>
                    {isSearchOpen && (customerSearchTerm.trim().length > 0 || customerList.length > 0) && (
                      <div className="absolute z-50 left-0 top-full mt-1 w-full min-w-[240px] bg-background border border-amber-500/40 shadow-2xl rounded-lg overflow-hidden py-1 max-h-40 overflow-y-auto">
                        {filteredCustomers.map((c) => (
                          <div
                            key={c._id || c.code || c.name}
                            onClick={() => {
                              handleSelectCustomer(c.name);
                              setCustomerSearchTerm(c.name);
                              setIsSearchOpen(false);
                            }}
                            className="px-2.5 py-1.5 hover:bg-amber-500/10 cursor-pointer text-xs flex justify-between"
                          >
                            <span className="font-bold">{c.name}</span>
                            <span className="text-[10px] text-muted-foreground">{c.city || "Rajkot"}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="col-span-12 sm:col-span-6 md:col-span-3 grid gap-1">
                    <Label htmlFor="party-name-input" className="font-bold text-foreground text-[10px]">
                      Customer / Firm Name *
                    </Label>
                    <Input
                      id="party-name-input"
                      placeholder="CASH CUSTOMER *"
                      value={formParty}
                      onChange={(e) => setFormParty(e.target.value)}
                      onKeyDown={(e) => handleKeyDownGrid(e, 0, "party")}
                      className="h-8 bg-background font-bold text-xs border-amber-500/50 rounded-md"
                      required
                    />
                  </div>

                  <div className="col-span-6 sm:col-span-4 md:col-span-2 grid gap-1">
                    <Label className="font-bold text-foreground text-[10px]">Series</Label>
                    <Select value={formSeries} onValueChange={setFormSeries}>
                      <SelectTrigger className="h-8 text-xs bg-background border-amber-500/40 rounded-md font-bold">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="ESTIMATE">ESTIMATE</SelectItem>
                        <SelectItem value="TAX INVOICE">TAX INVOICE</SelectItem>
                        <SelectItem value="RETAIL SALE">RETAIL SALE</SelectItem>
                        <SelectItem value="WHOLESALE">WHOLESALE</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="col-span-6 sm:col-span-4 md:col-span-2 grid gap-1">
                    <Label htmlFor="b-no" className="font-bold text-foreground text-[10px]">Bill No. *</Label>
                    <Input
                      id="b-no"
                      value={formBillNo}
                      onChange={(e) => setFormBillNo(e.target.value)}
                      onKeyDown={(e) => handleKeyDownGrid(e, 0, "billNo")}
                      className="h-8 bg-background font-bold text-center border-amber-500/40 text-amber-900 dark:text-amber-300 rounded-md"
                      required
                    />
                  </div>

                  <div className="col-span-12 sm:col-span-4 md:col-span-2 grid gap-1">
                    <Label htmlFor="b-date" className="font-bold text-foreground text-[10px]">Date</Label>
                    <Input
                      id="b-date"
                      type="date"
                      value={
                        (formDate || "").includes("/")
                          ? (formDate || "").split("/").reverse().join("-")
                          : (formDate || "")
                      }
                      onChange={(e) => setFormDate(e.target.value)}
                      onKeyDown={(e) => handleKeyDownGrid(e, 0, "date")}
                      className="bg-background h-8 text-xs rounded-md font-medium"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-12 gap-2 items-center text-[10px]">
                  <div className="col-span-12 sm:col-span-3">
                    <Input
                      placeholder="Contact Person / Ref"
                      value={formContactPerson}
                      onChange={(e) => setFormContactPerson(e.target.value)}
                      onKeyDown={(e) => handleKeyDownGrid(e, 0, "contact")}
                      className="bg-background h-7 text-xs rounded-md"
                    />
                  </div>
                  <div className="col-span-12 sm:col-span-3">
                    <Input
                      placeholder="Phone Number"
                      value={formPhone}
                      onChange={(e) => setFormPhone(e.target.value)}
                      onKeyDown={(e) => handleKeyDownGrid(e, 0, "phone")}
                      className="bg-background h-7 text-xs rounded-md"
                    />
                  </div>
                  <div className="col-span-12 sm:col-span-6">
                    <Input
                      placeholder="Narration / Voucher Notes (Ref #31)"
                      value={formNarration}
                      onChange={(e) => setFormNarration(e.target.value)}
                      onKeyDown={(e) => handleKeyDownGrid(e, 0, "narration")}
                      className="bg-background h-7 text-xs rounded-md font-mono text-muted-foreground"
                    />
                  </div>
                </div>
              </div>

              {/* Section 2: Sales Items Form - Dual View (Desktop Grid & Phone Responsive Cards) */}
              <div className="rounded-xl border border-amber-500/30 bg-card p-2 space-y-2">
                <div className="flex justify-between items-center border-b border-border/60 pb-1.5">
                  <div className="flex items-center gap-1.5">
                    <div className="size-5 rounded-md bg-amber-600 text-white flex items-center justify-center font-bold text-[10px] shadow-2xs">
                      2
                    </div>
                    <h3 className="font-bold text-[10px] sm:text-[11px] uppercase tracking-wider text-foreground">
                      Sales Item Form ({lineItems.length} Items)
                    </h3>
                  </div>
                  <Button type="button" size="sm" variant="outline" className="h-6.5 text-[10px] sm:text-xs px-2.5 gap-1 border-amber-500/30 hover:bg-amber-500/10 font-bold rounded-md text-amber-700 dark:text-amber-300" onClick={addLineItem}>
                    <Plus className="size-3 text-amber-600" /> Add Item Row (F8)
                  </Button>
                </div>

                {/* VIEW A: Desktop Table View (Hidden on Phone screens < md) */}
                <div className="hidden md:block border border-border/70 rounded-lg max-h-[320px] overflow-y-auto custom-scrollbar bg-background my-1">
                  <table className="w-full text-left text-[11px] border-collapse table-fixed">
                    <thead className="sticky top-0 bg-slate-900 dark:bg-slate-950 text-slate-100 font-bold uppercase tracking-wider text-[9px] shadow-xs z-10">
                      <tr>
                        <th className="p-1 w-[3%] text-center border-r border-slate-700">Type</th>
                        <th className="p-1 w-[16%] border-r border-slate-700">Item Name *</th>
                        <th className="p-1 w-[4.5%] border-r border-slate-700">Stamp</th>
                        <th className="p-1 w-[6.5%] border-r border-slate-700">Remarks</th>
                        <th className="p-1 w-[4.5%] border-r border-slate-700">Unit</th>
                        <th className="p-1 w-[3.5%] text-center border-r border-slate-700">Pc</th>
                        <th className="p-1 w-[6%] text-right border-r border-slate-700">Gr.Wt</th>
                        <th className="p-1 w-[5%] text-right border-r border-slate-700">Less</th>
                        <th className="p-1 w-[6.5%] text-right border-r border-slate-700">Net.Wt</th>
                        <th className="p-1 w-[4.5%] text-center border-r border-slate-700">Tunch</th>
                        <th className="p-1 w-[4.5%] text-center border-r border-slate-700">Wstg</th>
                        <th className="p-1 w-[6.5%] text-right border-r border-slate-700">Rate (₹)</th>
                        <th className="p-1 w-[4.5%] text-right border-r border-slate-700">Lbr.</th>
                        <th className="p-1 w-[5%] text-center border-r border-slate-700">On</th>
                        <th className="p-1 w-[4.5%] text-right border-r border-slate-700">Other</th>
                        <th className="p-1 w-[4.5%] text-right border-r border-slate-700">Dis.</th>
                        <th className="p-1 w-[5.5%] text-right border-r border-slate-700">Fine</th>
                        <th className="p-1 w-[7%] text-right border-r border-slate-700">Total (₹)</th>
                        <th className="p-1 w-[3%] text-center">Act</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/60">
                      {lineItems.map((item, index) => (
                        <tr key={item.id} className="hover:bg-amber-500/5 transition-colors">
                          {/* 1. Type */}
                          <td className="p-0.5 border-r border-border/40 text-center">
                            <select
                              value={item.type || "S"}
                              onChange={(e) => updateLineItem(item.id, "type", e.target.value)}
                              onKeyDown={(e) => handleKeyDownGrid(e, index, "type")}
                              className="h-6 w-full text-[10px] font-bold bg-background text-center rounded border border-input focus:ring-2 focus:ring-amber-500"
                            >
                              <option value="S">S</option>
                              <option value="MR">MR</option>
                              <option value="LB">LB</option>
                              <option value="CASH">CASH</option>
                            </select>
                          </td>

                          {/* 2. Item Name */}
                          <td className="p-0.5 border-r border-border/40">
                            <div className="flex flex-col gap-0.5">
                              <Input
                                placeholder="Item name..."
                                value={item.description || item.itemName || ""}
                                onChange={(e) => {
                                  updateLineItem(item.id, "description", e.target.value);
                                  updateLineItem(item.id, "itemName", e.target.value);
                                }}
                                onKeyDown={(e) => handleKeyDownGrid(e, index, "itemName")}
                                className="h-6 text-xs bg-background font-bold px-1 rounded border-amber-300 dark:border-amber-900 focus:ring-2 focus:ring-amber-500"
                                required
                              />
                            </div>
                          </td>

                          {/* 3. Stamp */}
                          <td className="p-0.5 border-r border-border/40">
                            <Input
                              placeholder="916"
                              value={item.stamp || "916"}
                              onChange={(e) => updateLineItem(item.id, "stamp", e.target.value)}
                              onKeyDown={(e) => handleKeyDownGrid(e, index, "stamp")}
                              className="h-6 text-xs text-center bg-background font-mono px-0.5 rounded"
                            />
                          </td>

                          {/* 4. Remarks */}
                          <td className="p-0.5 border-r border-border/40">
                            <Input
                              placeholder="Tag/HUID"
                              value={item.remark || ""}
                              onChange={(e) => updateLineItem(item.id, "remark", e.target.value)}
                              onKeyDown={(e) => handleKeyDownGrid(e, index, "remark")}
                              className="h-6 text-xs bg-background px-1 rounded"
                            />
                          </td>

                          {/* 5. Unit */}
                          <td className="p-0.5 border-r border-border/40">
                            <select
                              value={item.unit || "Gms"}
                              onChange={(e) => updateLineItem(item.id, "unit", e.target.value)}
                              onKeyDown={(e) => handleKeyDownGrid(e, index, "unit")}
                              className="h-6 w-full text-[10px] font-semibold bg-background border border-input rounded px-0.5"
                            >
                              <option value="Gms">Gms</option>
                              <option value="Pcs">Pcs</option>
                              <option value="Carat">Carat</option>
                              <option value="Kg">Kg</option>
                            </select>
                          </td>

                          {/* 6. Pc */}
                          <td className="p-0.5 border-r border-border/40 text-center">
                            <Input
                              type="number"
                              min="1"
                              value={item.pieces ?? 1}
                              onChange={(e) => updateLineItem(item.id, "pieces", Number(e.target.value))}
                              onKeyDown={(e) => handleKeyDownGrid(e, index, "pieces")}
                              className="h-6 text-xs num text-center font-bold bg-background px-0.5 rounded"
                              required
                            />
                          </td>

                          {/* 7. Gr.Wt */}
                          <td className="p-0.5 border-r border-border/40">
                            <Input
                              type="number"
                              step="0.001"
                              placeholder="0.000"
                              value={item.grossWeight || ""}
                              onChange={(e) => updateLineItem(item.id, "grossWeight", e.target.value)}
                              onKeyDown={(e) => handleKeyDownGrid(e, index, "grossWeight")}
                              className="h-6 text-xs num text-right bg-background font-semibold px-1 rounded"
                              required
                            />
                          </td>

                          {/* 8. Less */}
                          <td className="p-0.5 border-r border-border/40">
                            <Input
                              type="number"
                              step="0.001"
                              placeholder="0.000"
                              value={item.lessWeight || ""}
                              onChange={(e) => updateLineItem(item.id, "lessWeight", e.target.value)}
                              onKeyDown={(e) => handleKeyDownGrid(e, index, "lessWeight")}
                              className="h-6 text-xs num text-right bg-background text-rose-600 dark:text-rose-400 font-semibold px-1 rounded"
                            />
                          </td>

                          {/* 9. Net.Wt */}
                          <td className="p-0.5 border-r border-border/40">
                            <Input
                              type="number"
                              step="0.001"
                              placeholder="0.000"
                              value={item.netWt || ""}
                              onChange={(e) => updateLineItem(item.id, "netWt", e.target.value)}
                              onKeyDown={(e) => handleKeyDownGrid(e, index, "netWt")}
                              className="h-6 text-xs num text-right bg-amber-500/10 font-extrabold text-amber-900 dark:text-amber-100 border-amber-500/40 px-1 rounded"
                              required
                            />
                          </td>

                          {/* 10. Tunch */}
                          <td className="p-0.5 border-r border-border/40">
                            <Input
                              type="number"
                              step="0.1"
                              placeholder="91.6"
                              value={item.touch || ""}
                              onChange={(e) => updateLineItem(item.id, "touch", e.target.value)}
                              onKeyDown={(e) => handleKeyDownGrid(e, index, "touch")}
                              className="h-6 text-xs num text-center font-bold text-amber-800 dark:text-amber-200 bg-background px-0.5 rounded"
                              required
                            />
                          </td>

                          {/* 11. Wstg */}
                          <td className="p-0.5 border-r border-border/40">
                            <Input
                              type="number"
                              step="0.1"
                              placeholder="0.0"
                              value={item.wstg || ""}
                              onChange={(e) => updateLineItem(item.id, "wstg", e.target.value)}
                              onKeyDown={(e) => handleKeyDownGrid(e, index, "wstg")}
                              className="h-6 text-xs num text-center font-semibold bg-background px-0.5 rounded"
                            />
                          </td>

                          {/* 12. Rate */}
                          <td className="p-0.5 border-r border-border/40">
                            <Input
                              type="number"
                              placeholder="9000"
                              value={item.rate || ""}
                              onChange={(e) => updateLineItem(item.id, "rate", e.target.value)}
                              onKeyDown={(e) => handleKeyDownGrid(e, index, "rate")}
                              className="h-6 text-xs num text-right font-semibold bg-background px-1 rounded"
                            />
                          </td>

                          {/* 13. Lbr */}
                          <td className="p-0.5 border-r border-border/40">
                            <Input
                              type="number"
                              step="0.1"
                              placeholder="0"
                              value={item.labour || ""}
                              onChange={(e) => updateLineItem(item.id, "labour", e.target.value)}
                              onKeyDown={(e) => handleKeyDownGrid(e, index, "labour")}
                              className="h-6 text-xs num text-right font-semibold bg-background px-0.5 rounded"
                            />
                          </td>

                          {/* 14. On */}
                          <td className="p-0.5 border-r border-border/40">
                            <select
                              value={item.labourOn || "Per Gm"}
                              onChange={(e) => updateLineItem(item.id, "labourOn", e.target.value)}
                              onKeyDown={(e) => handleKeyDownGrid(e, index, "labourOn")}
                              className="h-6 w-full text-[9px] font-semibold bg-background border border-input rounded px-0.5"
                            >
                              <option value="Per Gm">Per Gm</option>
                              <option value="Per Pc">Per Pc</option>
                              <option value="%">%</option>
                              <option value="Total Wt">Total Wt</option>
                            </select>
                          </td>

                          {/* 15. Other */}
                          <td className="p-0.5 border-r border-border/40">
                            <Input
                              type="number"
                              placeholder="0"
                              value={item.otherCharges || ""}
                              onChange={(e) => updateLineItem(item.id, "otherCharges", e.target.value)}
                              onKeyDown={(e) => handleKeyDownGrid(e, index, "otherCharges")}
                              className="h-6 text-xs num text-right bg-background px-0.5 rounded"
                            />
                          </td>

                          {/* 16. Dis */}
                          <td className="p-0.5 border-r border-border/40">
                            <Input
                              type="number"
                              placeholder="0"
                              value={item.discount || ""}
                              onChange={(e) => updateLineItem(item.id, "discount", e.target.value)}
                              onKeyDown={(e) => handleKeyDownGrid(e, index, "discount")}
                              className="h-6 text-xs num text-right bg-background text-rose-600 px-0.5 rounded"
                            />
                          </td>

                          {/* 17. Fine */}
                          <td className="p-0.5 border-r border-border/40 text-right font-bold num text-amber-800 dark:text-amber-300 bg-amber-500/5 px-1 truncate">
                            {item.fineGold.toFixed(3)}
                          </td>

                          {/* 18. Total */}
                          <td className="p-0.5 border-r border-border/40 text-right font-extrabold num text-foreground bg-amber-500/10 px-1 truncate">
                            {inr(item.amount || 0)}
                          </td>

                          {/* Action */}
                          <td className="p-0.5 text-center">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="size-5 text-destructive hover:bg-destructive/10 rounded"
                              onClick={() => removeLineItem(item.id)}
                              disabled={lineItems.length === 1}
                              title="Remove Item Row"
                            >
                              <Trash2 className="size-3" />
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* VIEW B: Mobile Touch Cards View (Shown on Phone screens < md) */}
                <div className="block md:hidden space-y-2 max-h-[360px] overflow-y-auto custom-scrollbar p-1">
                  {lineItems.map((item, index) => (
                    <div key={item.id} className="border border-amber-500/30 bg-background rounded-xl p-2.5 space-y-2 shadow-xs">
                      <div className="flex justify-between items-center border-b border-border/60 pb-1 text-xs">
                        <span className="font-bold text-amber-700 dark:text-amber-300">Item #{index + 1}</span>
                        <div className="flex items-center gap-2">
                          <Badge variant="outline" className="bg-amber-500/10 text-amber-800 dark:text-amber-300 text-[10px] font-bold">
                            Fine: {item.fineGold.toFixed(3)} g
                          </Badge>
                          <Badge variant="outline" className="bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-[10px] font-extrabold">
                            {inr(item.amount || 0)}
                          </Badge>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-6 text-destructive"
                            onClick={() => removeLineItem(item.id)}
                            disabled={lineItems.length === 1}
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div className="col-span-2 grid gap-1">
                          <Label className="text-[10px] font-bold">Item Name *</Label>
                          <Input
                            placeholder="Item name..."
                            value={item.description || item.itemName || ""}
                            onChange={(e) => {
                              updateLineItem(item.id, "description", e.target.value);
                              updateLineItem(item.id, "itemName", e.target.value);
                            }}
                            className="h-8 font-bold bg-background text-xs"
                            required
                          />
                        </div>
                        <div className="grid gap-1">
                          <Label className="text-[10px] font-bold">Gross Wt (g) *</Label>
                          <Input
                            type="number"
                            step="0.001"
                            placeholder="0.000"
                            value={item.grossWeight || ""}
                            onChange={(e) => updateLineItem(item.id, "grossWeight", e.target.value)}
                            className="h-8 font-semibold text-xs"
                            required
                          />
                        </div>
                        <div className="grid gap-1">
                          <Label className="text-[10px] font-bold">Less Wt (g)</Label>
                          <Input
                            type="number"
                            step="0.001"
                            placeholder="0.000"
                            value={item.lessWeight || ""}
                            onChange={(e) => updateLineItem(item.id, "lessWeight", e.target.value)}
                            className="h-8 text-rose-600 font-semibold text-xs"
                          />
                        </div>
                        <div className="grid gap-1">
                          <Label className="text-[10px] font-bold">Net Wt (g) *</Label>
                          <Input
                            type="number"
                            step="0.001"
                            value={item.netWt || ""}
                            onChange={(e) => updateLineItem(item.id, "netWt", e.target.value)}
                            className="h-8 bg-amber-500/10 font-extrabold text-amber-900 dark:text-amber-100 text-xs"
                            required
                          />
                        </div>
                        <div className="grid gap-1">
                          <Label className="text-[10px] font-bold">Tunch % *</Label>
                          <Input
                            type="number"
                            step="0.1"
                            placeholder="91.6"
                            value={item.touch || ""}
                            onChange={(e) => updateLineItem(item.id, "touch", e.target.value)}
                            className="h-8 font-bold text-center text-xs"
                            required
                          />
                        </div>
                        <div className="grid gap-1">
                          <Label className="text-[10px] font-bold">Rate (₹)</Label>
                          <Input
                            type="number"
                            placeholder="9000"
                            value={item.rate || ""}
                            onChange={(e) => updateLineItem(item.id, "rate", e.target.value)}
                            className="h-8 font-semibold text-xs"
                          />
                        </div>
                        <div className="grid gap-1">
                          <Label className="text-[10px] font-bold">Labour Charge</Label>
                          <Input
                            type="number"
                            step="0.1"
                            placeholder="0"
                            value={item.labour || ""}
                            onChange={(e) => updateLineItem(item.id, "labour", e.target.value)}
                            className="h-8 font-semibold text-xs"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex justify-between items-center px-2.5 py-1.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs font-bold">
                  <span className="text-foreground font-semibold text-[10px] sm:text-xs">Sales Subtotal ({lineItems.length} items)</span>
                  <span className="num text-amber-900 dark:text-amber-300 text-xs font-extrabold flex items-center gap-2 sm:gap-3">
                    <span>Net Wt: <strong>{totalSalesNetWt.toFixed(3)} g</strong></span>
                    <span>·</span>
                    <span>Subtotal: <strong>{inr(subtotal)}</strong></span>
                  </span>
                </div>
              </div>

              {/* Section 3: Summary Breakdown & Payment (Scroller Free Footer Panel) */}
              <div className="rounded-xl border border-border/80 bg-card p-2.5 space-y-2">
                <div className="grid grid-cols-12 gap-3 text-xs">
                  {/* Left Breakdown Panel */}
                  <div className="col-span-12 md:col-span-7 bg-muted/30 border border-border/60 rounded-xl p-2.5 space-y-1.5">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300 border-b border-border/50 pb-1">
                      Metal & Weight Breakdown Panel
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-[10px] sm:text-xs">
                      <div className="flex justify-between items-center bg-background px-2 py-1 rounded-md border">
                        <span className="text-muted-foreground font-semibold">Dia.Val:</span>
                        <Input
                          type="number"
                          placeholder="0"
                          value={formDiaVal}
                          onChange={(e) => setFormDiaVal(e.target.value)}
                          className="w-18 h-5.5 text-right text-[10px] sm:text-xs font-bold num px-1"
                        />
                      </div>
                      <div className="flex justify-between items-center bg-background px-2 py-1 rounded-md border">
                        <span className="text-muted-foreground font-semibold">Stn.Val:</span>
                        <Input
                          type="number"
                          placeholder="0"
                          value={formStnVal}
                          onChange={(e) => setFormStnVal(e.target.value)}
                          className="w-18 h-5.5 text-right text-[10px] sm:text-xs font-bold num px-1"
                        />
                      </div>
                      <div className="flex justify-between items-center bg-background px-2 py-1 rounded-md border">
                        <span className="text-muted-foreground font-semibold">T-G.W.-Gold:</span>
                        <span className="font-bold num text-amber-800 dark:text-amber-200">
                          {lineItems.reduce((acc, i) => acc + (Number(i.grossWeight) || 0), 0).toFixed(3)} g
                        </span>
                      </div>
                      <div className="flex justify-between items-center bg-background px-2 py-1 rounded-md border">
                        <span className="text-muted-foreground font-semibold">T-G.W.-Silver:</span>
                        <span className="font-bold num">0.000 g</span>
                      </div>
                      <div className="flex justify-between items-center bg-background px-2 py-1 rounded-md border">
                        <span className="text-muted-foreground font-semibold">T-Fine Gold:</span>
                        <span className="font-extrabold num text-amber-800 dark:text-amber-200">
                          {totalSalesFineGold.toFixed(3)} g
                        </span>
                      </div>
                      <div className="flex justify-between items-center bg-background px-2 py-1 rounded-md border">
                        <span className="text-muted-foreground font-semibold">Total Labour:</span>
                        <span className="font-bold num">
                          {inr(lineItems.reduce((acc, i) => acc + (Number(i.netWt || 0) * (Number(i.labour) || 0)), 0))}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Right Settlement Container */}
                  <div className="col-span-12 md:col-span-5 space-y-1.5">
                    <div className="flex justify-between items-center text-xs">
                      <span className="font-semibold text-muted-foreground text-[10px] sm:text-xs">Subtotal</span>
                      <span className="font-extrabold text-foreground num text-xs sm:text-sm">{inr(subtotal)}</span>
                    </div>

                    <div className="flex justify-between items-center gap-2">
                      <Label htmlFor="b-discount" className="font-semibold text-muted-foreground text-[10px] sm:text-xs">Discount (LESS)</Label>
                      <Input
                        id="b-discount"
                        type="number"
                        placeholder="0"
                        value={discountInput}
                        onChange={(e) => setDiscountInput(e.target.value)}
                        className="w-28 sm:w-32 text-right font-bold h-6.5 bg-background num rounded-md text-xs"
                      />
                    </div>

                    <div className="flex justify-between items-center gap-2">
                      <div className="flex items-center gap-1">
                        <Label htmlFor="b-oldgold" className="font-semibold text-muted-foreground text-[10px] sm:text-xs">Old Gold / Silver (₹)</Label>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => setIsOldGoldCalcOpen(true)}
                          className="h-4.5 px-1.5 text-[9px] bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30 font-bold rounded"
                        >
                          Calc
                        </Button>
                      </div>
                      <Input
                        id="b-oldgold"
                        type="number"
                        placeholder="0"
                        value={oldGoldInput}
                        onChange={(e) => setOldGoldInput(e.target.value)}
                        className="w-28 sm:w-32 text-right font-bold h-6.5 bg-background num text-amber-700 dark:text-amber-300 rounded-md text-xs"
                      />
                    </div>

                    <div className="flex justify-between items-center gap-2">
                      <Label className="font-semibold text-muted-foreground text-[10px] sm:text-xs">RATE DIFF (₹)</Label>
                      <Input
                        type="number"
                        placeholder="0"
                        value={formRateDiff}
                        onChange={(e) => setFormRateDiff(e.target.value)}
                        className="w-28 sm:w-32 text-right font-bold h-6.5 bg-background num rounded-md text-xs"
                      />
                    </div>

                    {/* Grand Total Banner */}
                    <div className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-amber-600 to-amber-700 text-white flex justify-between items-center shadow-2xs">
                      <span className="font-extrabold text-[10px] sm:text-xs uppercase tracking-wider">NET BALANCE / GRAND TOTAL</span>
                      <span className="num font-black text-sm sm:text-base">{inr(grandTotal)}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <DialogFooter className="border-t border-border pt-2 flex flex-col sm:flex-row items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-3 text-xs w-full sm:w-auto">
                <div className="flex items-center gap-1">
                  <Label htmlFor="b-cash" className="font-bold text-foreground text-[10px]">Cash:</Label>
                  <Input
                    id="b-cash"
                    type="number"
                    placeholder="0"
                    value={cashAmountInput}
                    onChange={(e) => setCashAmountInput(e.target.value)}
                    className="w-24 text-right font-extrabold h-7 bg-background num text-emerald-600 dark:text-emerald-400 rounded-md text-xs"
                  />
                </div>
                <div className="flex items-center gap-1">
                  <Label htmlFor="b-online" className="font-bold text-foreground text-[10px]">Online:</Label>
                  <Input
                    id="b-online"
                    type="number"
                    placeholder="0"
                    value={onlineAmountInput}
                    onChange={(e) => setOnlineAmountInput(e.target.value)}
                    className="w-24 text-right font-extrabold h-7 bg-background num text-blue-600 dark:text-blue-400 rounded-md text-xs"
                  />
                </div>
                <div className="flex items-center gap-1.5 font-extrabold text-xs">
                  <span className="text-muted-foreground">Due:</span>
                  <span className={`num ${balanceDue <= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"}`}>
                    {inr(Math.max(0, balanceDue))}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                <Button type="button" variant="outline" onClick={() => setIsFormOpen(false)} className="h-7.5 px-3 rounded-md font-medium text-xs">
                  Cancel
                </Button>
                <Button type="submit" className="h-7.5 px-4 gap-1 font-bold text-xs bg-amber-600 hover:bg-amber-700 text-white shadow-xs rounded-md">
                  <FileText className="size-3.5" /> Save Wholesale Bill (F10)
                </Button>
              </div>
            </DialogFooter>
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

          {/* Clean Printable Invoice Sheet */}
          <div
            id="printable-invoice"
            className="w-full max-w-[820px] bg-white text-slate-900 p-5 shadow-2xl border border-slate-200 text-xs leading-normal space-y-3.5 rounded-xl font-sans"
          >
            {/* Header: Showroom Emblem, Title & Invoice Metadata */}
            <div className="flex flex-col sm:flex-row justify-between items-start gap-3 pb-3 border-b-2 border-slate-900">
              <div className="flex items-start gap-3">
                <img src="/logo.png" className="h-12 w-auto shrink-0 object-contain" alt="Showroom Logo" />
                <div>
                  <h1 className="font-extrabold text-xl tracking-tight text-slate-900 font-serif uppercase leading-none">
                    ANKIT JEWELLERS
                  </h1>
                  <p className="text-[10.5px] font-bold text-amber-700 mt-0.5 uppercase tracking-wider">
                    Govt. Approved BIS Hallmarked Jewellery Manufacturers & Wholesaler
                  </p>
                  <p className="text-[10.5px] text-slate-600 font-medium">
                    Main Market, Zaveri Bazaar, Rajkot, Gujarat - 360001
                  </p>
                  <p className="text-[10.5px] text-slate-900 font-bold mt-0.5">
                    Phone: <span className="font-mono text-slate-700">+91 98250 12345</span>
                  </p>
                </div>
              </div>

              <div className="text-left sm:text-right space-y-1 w-full sm:w-auto">
                <div className="inline-block bg-slate-900 text-amber-400 font-black px-3.5 py-0.5 text-[11px] tracking-widest uppercase rounded">
                  INVOICE
                </div>
                <p className="text-[11px] font-semibold text-slate-600 pt-0.5">
                  Invoice No: <strong className="font-bold text-slate-950 font-mono text-xs">{activeBill.billNo || "INV-0002"}</strong>
                </p>
                <p className="text-[11px] font-semibold text-slate-600">
                  Date: <strong className="font-bold text-slate-950 font-mono">{activeBill.date || new Date().toLocaleDateString("en-IN")}</strong>
                </p>
                <p className="text-[11px] font-semibold text-slate-600">
                  Payment Mode: <strong className="font-bold text-slate-950">
                    {Number(activeBill.cashAmount || 0) > 0 && Number(activeBill.onlineAmount || 0) > 0
                      ? "Cash + Online"
                      : Number(activeBill.onlineAmount || 0) > 0
                      ? (activeBill.onlineType || "Online")
                      : "Cash"}
                  </strong>
                </p>
              </div>
            </div>

            {/* Billed To Customer Banner */}
            <div className="bg-slate-50 border border-slate-200 rounded-md p-2.5 flex flex-wrap justify-between items-center text-xs text-slate-800 gap-2">
              <div>
                <span className="text-slate-500 font-medium">Billed To Party: </span>
                <span className="font-extrabold text-slate-950 text-xs uppercase tracking-wide">{activeBill.partyName || activeBill.party || "Retailer Customer"}</span>
              </div>
              <div>
                <span className="text-slate-500 font-medium">Mobile: </span>
                <span className="font-bold text-slate-950 font-mono">{activeBill.phone && activeBill.phone !== "—" ? activeBill.phone : "—"}</span>
              </div>
              {activeBill.address && activeBill.address.length > 5 && !activeBill.address.toLowerCase().includes("dsfghjkl") && (
                <div>
                  <span className="text-slate-500 font-medium">Address: </span>
                  <span className="font-semibold text-slate-800">{activeBill.address}</span>
                </div>
              )}
            </div>

            {/* Description of Goods Table with Dual Gold Wt & Amount Data */}
            <div className="border border-slate-300 rounded-md overflow-hidden shadow-2xs">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="bg-slate-900 text-white font-bold text-[9.5px] uppercase tracking-wider border-b-2 border-amber-600">
                    <th className="border-r border-slate-700 p-1.5 text-center w-6">S.NO.</th>
                    <th className="border-r border-slate-700 p-1.5">DESCRIPTION OF GOODS</th>
                    <th className="border-r border-slate-700 p-1.5 text-center w-9">QTY</th>
                    <th className="border-r border-slate-700 p-1.5 text-right w-16">GROSS WT</th>
                    <th className="border-r border-slate-700 p-1.5 text-right w-14">LESS WT</th>
                    <th className="border-r border-slate-700 p-1.5 text-right w-16">NET WT</th>
                    <th className="border-r border-slate-700 p-1.5 text-center w-16">TNCH+LBR</th>
                    <th className="border-r border-slate-700 p-1.5 text-right w-20 text-amber-400">FINE GOLD</th>
                    <th className="border-r border-slate-700 p-1.5 text-right w-16">RATE/G</th>
                    <th className="p-1.5 text-right w-22 text-amber-400">TOTAL (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-[10.5px]">
                  {activeBill.items.map((item, idx) => {
                    const pcs = Number(item.pieces ?? 1);
                    const gross = Number(item.grossWeight || item.netWt || 0);
                    const less = Number(item.lessWeight || 0);
                    const net = Number(item.netWt ?? 0);
                    const touch = Number(item.touch || 91.6);
                    const labour = Number(item.labour || 0);
                    const effectiveTouch = touch + labour;
                    const fineGold = Number(item.fineGold) || Number((net * (effectiveTouch / 100)).toFixed(3));
                    const rate = Number(item.rate || 0) > 0 ? Number(item.rate) : (item.amount && net ? Math.round(Number(item.amount) / net) : 0);
                    const rowTotal = Number(item.amount) || (net && rate ? Math.round(net * rate) : 0);
                    const tnchStr = labour > 0 ? `${touch.toFixed(2)}+${labour.toFixed(2)}` : `${touch.toFixed(2)}`;

                    return (
                      <tr key={item.id || idx} className="hover:bg-slate-50/80 text-slate-800 even:bg-slate-50/40">
                        <td className="border-r border-slate-200 p-1.5 text-center font-bold text-slate-500">{idx + 1}</td>
                        <td className="border-r border-slate-200 p-1.5">
                          <p className="font-extrabold text-slate-900 uppercase text-[10.5px]">{item.description || item.itemName || "Jewellery Item"}</p>
                          {item.remark && <p className="text-[9px] text-slate-500">Note: {item.remark}</p>}
                        </td>
                        <td className="border-r border-slate-200 p-1.5 text-center font-mono font-semibold">{pcs}</td>
                        <td className="border-r border-slate-200 p-1.5 text-right font-mono">{gross.toFixed(3)} g</td>
                        <td className="border-r border-slate-200 p-1.5 text-right font-mono">{less.toFixed(3)} g</td>
                        <td className="border-r border-slate-200 p-1.5 text-right font-mono font-bold text-slate-900">{net.toFixed(3)} g</td>
                        <td className="border-r border-slate-200 p-1.5 text-center font-mono font-bold text-amber-800">{tnchStr}</td>
                        <td className="border-r border-slate-200 p-1.5 text-right font-mono font-extrabold text-slate-950">{fineGold.toFixed(3)} g</td>
                        <td className="border-r border-slate-200 p-1.5 text-right font-mono font-medium">₹{rate > 0 ? rate.toLocaleString("en-IN") : '—'}</td>
                        <td className="p-1.5 text-right font-mono font-extrabold text-slate-950">₹{rowTotal.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  {(() => {
                    const totalPcs = activeBill.items.reduce((s, i) => s + (Number(i.pieces) || 1), 0);
                    const totalGross = activeBill.items.reduce((s, i) => s + (Number(i.grossWeight) || Number(i.netWt) || 0), 0);
                    const totalLess = activeBill.items.reduce((s, i) => s + (Number(i.lessWeight) || 0), 0);
                    const totalNet = activeBill.items.reduce((s, i) => s + (Number(i.netWt) || 0), 0);
                    const totalFine = activeBill.items.reduce((s, i) => {
                      const net = Number(i.netWt || 0);
                      const eff = (Number(i.touch) || 91.6) + (Number(i.labour) || 0);
                      return s + (Number(i.fineGold) || Number((net * (eff / 100)).toFixed(3)));
                    }, 0);
                    const subtotalAmt = activeBill.subtotal ?? activeBill.taxable ?? activeBill.total ?? 0;
                    const paid = Number(activeBill.cashAmount || 0) + Number(activeBill.onlineAmount || 0);
                    const due = activeBill.balanceDue ?? Math.max(0, (activeBill.total || 0) - paid);

                    return (
                      <>
                        <tr className="bg-slate-50 font-bold text-xs border-t-2 border-slate-900">
                          <td colSpan={2} className="border-r border-slate-300 p-1.5 text-slate-900 uppercase text-[10px]">TOTAL GROSS SALES</td>
                          <td className="border-r border-slate-300 p-1.5 text-center font-mono">{totalPcs}</td>
                          <td className="border-r border-slate-300 p-1.5 text-right font-mono">{totalGross.toFixed(3)} g</td>
                          <td className="border-r border-slate-300 p-1.5 text-right font-mono">{totalLess.toFixed(3)} g</td>
                          <td className="border-r border-slate-300 p-1.5 text-right font-mono font-extrabold text-slate-950">{totalNet.toFixed(3)} g</td>
                          <td className="border-r border-slate-300 p-1.5"></td>
                          <td className="border-r border-slate-300 p-1.5 text-right font-mono text-amber-800 font-extrabold">{totalFine.toFixed(3)} g</td>
                          <td className="border-r border-slate-300 p-1.5"></td>
                          <td className="p-1.5 text-right font-mono font-extrabold text-slate-950">₹{subtotalAmt.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</td>
                        </tr>
                        <tr className="bg-slate-900 text-white font-extrabold text-xs">
                          <td colSpan={7} className="border-r border-slate-700 p-1.5 text-amber-400 uppercase tracking-wider text-[10px]">CLOSING BALANCE (Cl. Balance)</td>
                          <td className="border-r border-slate-700 p-1.5 text-right font-mono text-amber-400 font-black">{totalFine.toFixed(3)} g Dr.</td>
                          <td colSpan={2} className="p-1.5 text-right font-mono text-amber-400 font-black">{due > 0 ? `₹${due.toLocaleString("en-IN", { minimumFractionDigits: 2 })} Dr.` : "Nil"}</td>
                        </tr>
                      </>
                    );
                  })()}
                </tfoot>
              </table>
            </div>

            {/* Bottom Section: Payment Status, Bank Box, UPI & Financial Totals */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 pt-0.5">
              {/* Left Side */}
              <div className="sm:col-span-7 space-y-2.5">
                {(() => {
                  const paid = Number(activeBill.cashAmount || 0) + Number(activeBill.onlineAmount || 0);
                  const due = activeBill.balanceDue ?? Math.max(0, (activeBill.total || 0) - paid);
                  const isFullyPaid = due <= 0;
                  const isPartiallyPaid = paid > 0 && due > 0;

                  return (
                    <div className={`font-black text-center py-2 rounded-md text-[11px] tracking-wider border shadow-2xs ${
                      isFullyPaid
                        ? "bg-emerald-50 border-emerald-300 text-emerald-800"
                        : isPartiallyPaid
                        ? "bg-amber-50 border-amber-300 text-amber-900"
                        : "bg-rose-50 border-rose-300 text-rose-800"
                    }`}>
                      {isFullyPaid
                        ? "✓ PAYMENT COMPLETE (SETTLED INVOICE)"
                        : isPartiallyPaid
                        ? `⏳ PARTIAL PAYMENT RECEIVED (BALANCE DUE: ${inr(due)})`
                        : `⚠️ UNPAID INVOICE (BALANCE DUE: ${inr(due)})`}
                    </div>
                  );
                })()}

                {/* Bank Details Box */}
                <div className="bg-slate-50 border border-slate-200 text-slate-800 text-[10.5px] p-2.5 rounded-md space-y-0.5">
                  <p className="font-bold text-slate-900">
                    Bank Transfer Details (NEFT / RTGS):
                  </p>
                  <p className="text-slate-600 font-mono text-[10.5px]">
                    Account Name: <strong className="text-slate-900 font-sans">Ankit Jewellers LLP</strong> · HDFC Bank <br />
                    A/C No: <strong className="text-slate-900 font-mono">50200012345678</strong> · IFSC Code: <strong className="text-slate-900 font-mono">HDFC0001234</strong>
                  </p>
                </div>

                {/* UPI QR Code Box */}
                <div className="bg-slate-50 border border-slate-200 p-2.5 rounded-md flex items-center gap-3">
                  <div className="bg-white p-1 border border-slate-300 rounded shrink-0 shadow-2xs">
                    <svg className="size-10" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <rect width="100" height="100" fill="white" />
                      <path d="M10 10H40V40H10V10ZM20 20V30H30V20H20Z" fill="black" />
                      <path d="M60 10H90V40H60V10ZM70 20V30H80V20H70Z" fill="black" />
                      <path d="M10 60H40V90H10V60ZM20 70V80H30V70H20Z" fill="black" />
                      <path d="M50 50H60V60H50V50ZM60 60H70V70H60V60ZM70 50H80V60H70V50ZM80 60H90V70H80V60ZM50 70H60V80H50V70ZM70 70H80V80H70V70ZM60 80H70V90H60V80ZM80 80H90V90H80V80Z" fill="black" />
                    </svg>
                  </div>
                  <div className="space-y-0.5 text-slate-700 text-[11px]">
                    <p className="font-extrabold text-slate-900 uppercase text-[10.5px] tracking-wider">SCAN & PAY VIA UPI</p>
                    <p className="font-bold text-slate-900 font-mono text-[11px]">9825012345@yb1</p>
                    <p className="text-[9.5px] text-slate-500 font-medium">Accepts GPay, PhonePe, Paytm & BHIM</p>
                  </div>
                </div>
              </div>

              {/* Right Side: Totals Breakdown */}
              <div className="sm:col-span-5 space-y-1.5 text-[11px] text-slate-700 font-medium pl-0 sm:pl-3">
                <div className="flex justify-between items-center py-0.5">
                  <span>Subtotal</span>
                  <span className="font-bold font-mono text-slate-900">{inr(activeBill.subtotal ?? activeBill.taxable ?? activeBill.total ?? 0)}</span>
                </div>
                {Number(activeBill.discount || 0) > 0 && (
                  <div className="flex justify-between items-center py-0.5 text-amber-700">
                    <span>Discount</span>
                    <span className="font-bold font-mono">-{inr(activeBill.discount || 0)}</span>
                  </div>
                )}
                {Number(activeBill.oldGold || 0) > 0 && (
                  <div className="flex justify-between items-center py-0.5 text-amber-700">
                    <span>Old Gold Return</span>
                    <span className="font-bold font-mono">-{inr(activeBill.oldGold || 0)}</span>
                  </div>
                )}
                {Number(activeBill.roundOff || 0) !== 0 && (
                  <div className="flex justify-between items-center py-0.5">
                    <span>Round Off</span>
                    <span className="font-bold font-mono text-slate-700">{inr(activeBill.roundOff || 0)}</span>
                  </div>
                )}

                <div className="pt-1.5 border-t-2 border-slate-900 flex justify-between items-center bg-slate-900 text-white p-2 rounded-md shadow-2xs">
                  <span className="font-extrabold text-amber-400 tracking-wide text-[11px]">GRAND TOTAL</span>
                  <span className="font-black text-sm text-amber-400 font-mono">{inr(activeBill.total || 0)}</span>
                </div>

                {Number(activeBill.cashAmount || 0) > 0 && (
                  <div className="flex justify-between items-center py-0.5 pt-1 text-emerald-700">
                    <span>Paid (Cash)</span>
                    <span className="font-bold font-mono">{inr(activeBill.cashAmount || 0)}</span>
                  </div>
                )}
                {Number(activeBill.onlineAmount || 0) > 0 && (
                  <div className="flex justify-between items-center py-0.5 text-blue-700">
                    <span>Paid ({activeBill.onlineType || "Online"})</span>
                    <span className="font-bold font-mono">{inr(activeBill.onlineAmount || 0)}</span>
                  </div>
                )}
                <div className="flex justify-between items-center py-0.5 text-emerald-800 font-bold border-t border-slate-200 pt-1">
                  <span>Total Paid</span>
                  <span className="font-mono">{inr((activeBill.cashAmount || 0) + (activeBill.onlineAmount || 0))}</span>
                </div>

                <div className="pt-1 border-t border-slate-200 flex justify-between items-center font-black text-rose-600 text-xs">
                  <span>Balance Due</span>
                  <span className="font-mono text-sm">{inr(Math.max(0, activeBill.balanceDue ?? ((activeBill.total || 0) - ((activeBill.cashAmount || 0) + (activeBill.onlineAmount || 0)))))}</span>
                </div>
              </div>
            </div>

            {/* Terms & Conditions Section */}
            <div className="pt-2 border-t border-slate-200 space-y-1.5">
              <div className="space-y-0.5 text-[9.5px] text-slate-500 font-medium leading-tight">
                <p className="font-bold text-slate-900 uppercase tracking-wider text-[9.5px]">TERMS & CONDITIONS:</p>
                <p>1. Goods once sold will not be taken back without original tax invoice.</p>
                <p>2. 100% BIS 916 Hallmarked Gold & Jewellery Authenticity Guarantee.</p>
                <p>3. Making charges non-refundable on product exchanges.</p>
                <p>4. Subject to Rajkot (Gujarat) jurisdiction only.</p>
              </div>

              <div className="flex justify-between items-end pt-2">
                <p className="font-bold text-[10.5px] text-amber-800 italic">
                  Thank you for your business! Ankit Jewellers — B2B Jewellery Manufacturers.
                </p>
                <div className="text-center text-[9.5px] text-slate-600 font-medium border-t border-slate-400 pt-0.5 w-36">
                  Authorized Signatory
                </div>
              </div>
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
