import { useState, useEffect } from "react";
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
} from "lucide-react";
import { toast } from "sonner";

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
import { inr, getNextCustomerCode } from "@/lib/erp-data";
import {
  getCustomersApi,
  createCustomerApi,
  updateCustomerApi,
  deleteCustomerApi,
  createNotificationApi,
  getInvoicesApi,
  updateInvoiceApi,
  createLedgerEntryApi,
  getLedgerEntriesApi,
  deleteLedgerEntryApi,
} from "@/lib/api";

export function CustomersPage() {
  const [customerList, setCustomerList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // View Mode: 'table' or 'grid'
  const [viewMode, setViewMode] = useState<"table" | "grid">("table");

  // Search & Filter State
  const [q, setQ] = useState("");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [duesFilter, setDuesFilter] = useState("ALL");
  const [selectedNameFilter, setSelectedNameFilter] = useState("ALL");

  const [invoiceList, setInvoiceList] = useState<any[]>([]);
  const [ledgerList, setLedgerList] = useState<any[]>([]);
  const [selectedBillId, setSelectedBillId] = useState<string>("ALL");

  const loadData = async () => {
    setLoading(true);
    const [custData, invData, ledData] = await Promise.all([
      getCustomersApi(),
      getInvoicesApi(),
      getLedgerEntriesApi(),
    ]);
    setCustomerList(custData || []);
    setInvoiceList(invData || []);
    setLedgerList(ledData || []);
    setLoading(false);
  };

  const location = useLocation();

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    const handleCustomOpen = (e: any) => {
      if (e.detail === "new_customer") setIsAddOpen(true);
    };
    window.addEventListener("open-app-form", handleCustomOpen);

    if (location.search.includes("new=1")) {
      setIsAddOpen(true);
    }
    return () => window.removeEventListener("open-app-form", handleCustomOpen);
  }, [location.search]);

  const handleDeleteCustomer = async (cust: any) => {
    if (!confirm(`Are you sure you want to delete customer "${cust.name}"?`)) return;
    await deleteCustomerApi(cust._id || cust.code);
    setCustomerList((prev) => prev.filter((c) => c.code !== cust.code && c._id !== cust._id));
    if (selectedCustomer?.code === cust.code) setSelectedCustomer(null);
    toast.success(`Customer "${cust.name}" deleted successfully`);
  };

  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isPaymentOpen, setIsPaymentOpen] = useState(false);

  // Currently selected customer for profile/edit/payment
  const [selectedCustomer, setSelectedCustomer] = useState<any | null>(null);

  // Customer Ledgers State
  const [customerLedgers, setCustomerLedgers] = useState<Record<string, any[]>>({});

  // Form State for Adding / Editing Customer Profile
  const [editId, setEditId] = useState("");
  const [name, setName] = useState("");
  const [contactPerson, setContactPerson] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [type, setType] = useState("Retailer");
  const [group, setGroup] = useState("Gold Retailer");
  const [city, setCity] = useState("");
  const [state, setState] = useState("Gujarat");
  const [address, setAddress] = useState("");
  const [pan, setPan] = useState("");
  const [notes, setNotes] = useState("");

  // Step Payment Form State
  const [payAmount, setPayAmount] = useState("");
  const [payMode, setPayMode] = useState("RTGS / NEFT");
  const [payRef, setPayRef] = useState("");
  const [payNotes, setPayNotes] = useState("");
  const [payDate, setPayDate] = useState<string>(new Date().toISOString().split("T")[0] || "");

  const [isReminderOpen, setIsReminderOpen] = useState(false);
  const [reminderMessage, setReminderMessage] = useState("");
  const [reminderPhone, setReminderPhone] = useState("");

  const [selectedInvoiceSteps, setSelectedInvoiceSteps] = useState<any | null>(null);
  const [isStepsOpen, setIsStepsOpen] = useState(false);

  // Metal (Gold) Entry State
  const [isMetalOpen, setIsMetalOpen] = useState(false);
  const [metalType, setMetalType] = useState("Jama (Credit Gold Received)");
  const [grossWeight, setGrossWeight] = useState("");
  const [purity, setPurity] = useState("99.90");
  const [metalNotes, setMetalNotes] = useState("");
  const [metalDate, setMetalDate] = useState<string>(new Date().toISOString().split("T")[0] || "");

  // Money Entry State
  const [isMoneyOpen, setIsMoneyOpen] = useState(false);
  const [moneyType, setMoneyType] = useState("Jama (Credit Payment Received)");
  const [moneyAmount, setMoneyAmount] = useState("");
  const [moneyMode, setMoneyMode] = useState("RTGS / NEFT");
  const [moneyRef, setMoneyRef] = useState("");
  const [moneyNotes, setMoneyNotes] = useState("");
  const [moneyDate, setMoneyDate] = useState<string>(new Date().toISOString().split("T")[0] || "");

  // Submit Metal Entry (Fine Gold Jama / Udhar)
  const handleSaveMetalEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomer || !grossWeight || Number(grossWeight) <= 0) {
      toast.error("Please enter a valid fine gold weight");
      return;
    }
    const grossWt = Number(grossWeight);
    const pur = Number(purity) || 100;
    const fineWt = (grossWt * pur) / 100;

    const isJama = metalType.includes("Jama");
    const custGoldEntries = ledgerList.filter(
      (l) =>
        (l.party || l.account || "").toLowerCase().trim() === selectedCustomer.name.toLowerCase().trim() &&
        (l.voucherType === "Gold Metal Ledger" || (l.particulars && l.particulars.toLowerCase().includes("gold")))
    );

    const currentGoldBal = custGoldEntries.length > 0
      ? custGoldEntries.reduce((s, l) => s + Number(l.debit || 0) - Number(l.credit || 0), 0)
      : (selectedCustomer.goldBalance || 0);

    const newGoldBal = isJama ? currentGoldBal - fineWt : currentGoldBal + fineWt;

    const updatedCust = {
      ...selectedCustomer,
      goldBalance: newGoldBal,
    };

    try {
      await updateCustomerApi(selectedCustomer._id || selectedCustomer.code, { goldBalance: newGoldBal });

      const vnum = `GLD-${Date.now().toString().slice(-6)}`;
      await createLedgerEntryApi({
        vno: vnum,
        voucher: vnum,
        date: metalDate || new Date().toISOString().split("T")[0],
        party: selectedCustomer.name,
        account: selectedCustomer.name,
        particulars: `Fine Gold ${isJama ? "Jama (Credit Deposit)" : "Udhar (Debit Issue)"} - ${grossWt}g @ ${pur}% touch (${fineWt.toFixed(3)}g fine) ${metalNotes ? `- ${metalNotes}` : ""}`,
        debit: isJama ? 0 : fineWt,
        credit: isJama ? fineWt : 0,
        balance: newGoldBal,
        voucherType: "Gold Metal Ledger",
      });

      const [custData, invData, ledData] = await Promise.all([getCustomersApi(), getInvoicesApi(), getLedgerEntriesApi()]);
      if (custData) {
        setCustomerList(custData);
        const fresh = custData.find((c: any) => (c._id && c._id === selectedCustomer._id) || c.code === selectedCustomer.code);
        if (fresh) setSelectedCustomer(fresh);
        else setSelectedCustomer(updatedCust);
      } else {
        setSelectedCustomer(updatedCust);
      }
      if (invData) setInvoiceList(invData);
      if (ledData) setLedgerList(ledData);
      setIsMetalOpen(false);
      setGrossWeight("");
      setMetalNotes("");
      toast.success(`Fine Gold ${isJama ? "Credit (Jama)" : "Udhar (Debit)"} of ${fineWt.toFixed(3)}g recorded for ${selectedCustomer.name}`);
    } catch (err: any) {
      console.error("Error saving metal entry:", err);
      toast.error(`Failed to save Fine Gold entry: ${err?.message || "Unknown error"}`);
    }
  };

  // Submit Money Entry (Cash / Bank Jama / Udhar)
  const handleSaveMoneyEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomer || !moneyAmount || Number(moneyAmount) <= 0) {
      toast.error("Please enter a valid money amount");
      return;
    }
    const amt = Number(moneyAmount);
    const isJama = moneyType.includes("Jama");
    const currentMoney = selectedCustomer.outstanding || 0;
    const newMoneyBal = isJama ? currentMoney - amt : currentMoney + amt;

    const updatedCust = {
      ...selectedCustomer,
      outstanding: newMoneyBal,
    };

    try {
      await updateCustomerApi(selectedCustomer._id || selectedCustomer.code, { outstanding: newMoneyBal });

      const vnum = `CSH-${Date.now().toString().slice(-6)}`;
      await createLedgerEntryApi({
        vno: vnum,
        voucher: vnum,
        date: moneyDate || new Date().toISOString().split("T")[0],
        party: selectedCustomer.name,
        account: selectedCustomer.name,
        particulars: `Money ${isJama ? "Jama (Credit Received)" : "Udhar (Debit Charge)"} via ${moneyMode} ${moneyRef ? `- UTR: ${moneyRef}` : ""} ${moneyNotes ? `(${moneyNotes})` : ""}`,
        debit: isJama ? 0 : amt,
        credit: isJama ? amt : 0,
        balance: newMoneyBal,
        voucherType: "Cash Money Ledger",
      });

      // If Jama money received, allocate payment across open customer invoices (oldest first)
      if (isJama && amt > 0) {
        const custInvoices = invoiceList
          .filter(
            (inv) =>
              (inv.party || inv.partyName || "").toLowerCase().trim() === selectedCustomer.name.toLowerCase().trim() ||
              (inv.phone && selectedCustomer.phone && selectedCustomer.phone !== "—" && inv.phone.replace(/\D/g, "") === selectedCustomer.phone.replace(/\D/g, ""))
          )
          .sort((a, b) => new Date(a.createdAt || a.date).getTime() - new Date(b.createdAt || b.date).getTime());

        let remainingPay = amt;
        for (const inv of custInvoices) {
          if (remainingPay <= 0) break;
          const currentPaid = (inv.cashAmount || 0) + (inv.onlineAmount || 0);
          const currentDue = inv.balanceDue !== undefined ? inv.balanceDue : Math.max(0, (inv.total || 0) - currentPaid);
          if (currentDue > 0) {
            const payToThisInv = Math.min(remainingPay, currentDue);
            remainingPay -= payToThisInv;

            let newCash = inv.cashAmount || 0;
            let newOnline = inv.onlineAmount || 0;
            if (moneyMode.toLowerCase().includes("cash")) {
              newCash += payToThisInv;
            } else {
              newOnline += payToThisInv;
            }
            const newBalDue = Math.max(0, (inv.total || 0) - (newCash + newOnline));
            const newStatus = newBalDue <= 0 ? "Paid" : "Partially Paid";

            const updatedInvObj = {
              ...inv,
              cashAmount: newCash,
              onlineAmount: newOnline,
              balanceDue: newBalDue,
              status: newStatus,
              payments: [
                ...(inv.payments || []),
                {
                  date: moneyDate || new Date().toISOString().split("T")[0],
                  amount: payToThisInv,
                  mode: moneyMode,
                  ref: moneyRef || "",
                  notes: moneyNotes || "Account Jama Payment",
                  voucher: vnum,
                },
              ],
            };

            await updateInvoiceApi(inv._id || inv.no || inv.billNo, updatedInvObj);
          }
        }
      }

      const [custData, invData, ledData] = await Promise.all([getCustomersApi(), getInvoicesApi(), getLedgerEntriesApi()]);
      if (custData) {
        setCustomerList(custData);
        const fresh = custData.find((c: any) => (c._id && c._id === selectedCustomer._id) || c.code === selectedCustomer.code);
        if (fresh) setSelectedCustomer(fresh);
        else setSelectedCustomer(updatedCust);
      } else {
        setSelectedCustomer(updatedCust);
      }
      if (invData) setInvoiceList(invData);
      if (ledData) setLedgerList(ledData);
      setIsMoneyOpen(false);
      setMoneyAmount("");
      setMoneyRef("");
      setMoneyNotes("");
      toast.success(`Money ${isJama ? "Credit (Jama)" : "Udhar (Debit)"} of ${inr(amt)} recorded for ${selectedCustomer.name}`);
    } catch (err: any) {
      console.error("Error saving money entry:", err);
      toast.error(`Failed to save Money entry: ${err?.message || "Unknown error"}`);
    }
  };

  // Delete Fine Gold Metal Ledger Entry & Re-adjust Customer Gold Balance
  const handleDeleteGoldLedgerEntry = async (entry: any) => {
    if (!selectedCustomer) return;
    if (!window.confirm("Are you sure you want to delete this Fine Gold entry? This will re-adjust the customer's fine gold balance.")) return;

    const creditWt = Number(entry.credit || 0);
    const debitWt = Number(entry.debit || 0);
    const currentGold = selectedCustomer.goldBalance || 0;

    // Reverse transaction: credit Jama deleted -> add back to balance; debit Udhar deleted -> subtract from balance
    const newGoldBal = currentGold + creditWt - debitWt;

    if (entry._id) {
      await deleteLedgerEntryApi(entry._id);
    }
    await updateCustomerApi(selectedCustomer._id || selectedCustomer.code, { goldBalance: newGoldBal });

    const [custData, ledData] = await Promise.all([getCustomersApi(), getLedgerEntriesApi()]);
    if (custData) setCustomerList(custData);
    if (ledData) setLedgerList(ledData);

    const updatedCust = { ...selectedCustomer, goldBalance: newGoldBal };
    setSelectedCustomer(updatedCust);
    toast.success("Fine Gold entry deleted and balance re-adjusted!");
  };

  // Delete Cash & Bank Money Ledger Entry & Re-adjust Customer Money Balance
  const handleDeleteMoneyLedgerEntry = async (entry: any) => {
    if (!selectedCustomer) return;
    if (!window.confirm("Are you sure you want to delete this Money ledger entry? This will re-adjust the customer's money balance.")) return;

    const creditAmt = Number(entry.credit || 0);
    const debitAmt = Number(entry.debit || 0);
    const currentMoney = selectedCustomer.outstanding || 0;

    // Reverse transaction: credit Jama deleted -> add back to outstanding due; debit Udhar deleted -> subtract from due
    const newMoneyBal = Math.max(0, currentMoney + creditAmt - debitAmt);

    if (entry._id) {
      await deleteLedgerEntryApi(entry._id);
    }
    await updateCustomerApi(selectedCustomer._id || selectedCustomer.code, { outstanding: newMoneyBal });

    const [custData, ledData] = await Promise.all([getCustomersApi(), getLedgerEntriesApi()]);
    if (custData) setCustomerList(custData);
    if (ledData) setLedgerList(ledData);

    const updatedCust = { ...selectedCustomer, outstanding: newMoneyBal };
    setSelectedCustomer(updatedCust);
    toast.success("Money ledger entry deleted and balance re-adjusted!");
  };

  // Printable B2B Wholesale Sales Bill Generator
  const handlePrintInvoice = (inv: any) => {
    const billNo = inv.no || inv.billNo || "INV-0001";
    const date = inv.date || new Date().toLocaleDateString("en-IN");
    const partyName = inv.partyName || inv.party || selectedCustomer?.name || "Retailer Customer";
    const phone = inv.phone || selectedCustomer?.phone || "";
    const address = inv.address || selectedCustomer?.address || "";
    
    const itemsList = inv.items && inv.items.length > 0 ? inv.items : [
      { itemName: "Gold Jewellery Lot", grossWeight: 10.00, lessWeight: 0, netWt: 10.00, touch: 91.6, amount: inv.total || inv.subtotal || 0 }
    ];

    const itemsHtml = itemsList
      .map((item: any, idx: number) => {
        const net = item.netWt || item.grossWeight || 1.0;
        const rate = item.amount && net ? Math.round(item.amount / net) : 0;
        const rowTotal = item.amount || (inv.total || 0);
        return `
        <tr>
          <td style="padding: 8px; border: 1px solid #e2e8f0; text-align: center; font-weight: normal;">${idx + 1}</td>
          <td style="padding: 8px; border: 1px solid #e2e8f0;">
            <div style="font-weight: 500; font-size: 12px; text-transform: uppercase;">${item.description || item.itemName || "Jewellery Item"}</div>
            <div style="font-size: 10px; color: #64748b;">Purity: ${item.touch || 91.6}%</div>
          </td>
          <td style="padding: 8px; border: 1px solid #e2e8f0; text-align: center; font-weight: normal;">${item.pieces || 1}</td>
          <td style="padding: 8px; border: 1px solid #e2e8f0; text-align: right; font-weight: normal;">${(item.grossWeight || net).toFixed(2)} g</td>
          <td style="padding: 8px; border: 1px solid #e2e8f0; text-align: right; color: #64748b; font-weight: normal;">${(item.lessWeight || 0).toFixed(2)} g</td>
          <td style="padding: 8px; border: 1px solid #e2e8f0; text-align: right; font-weight: normal;">${net.toFixed(2)} g</td>
          <td style="padding: 8px; border: 1px solid #e2e8f0; text-align: right; font-weight: normal;">₹${rate.toLocaleString("en-IN")}.00</td>
          <td style="padding: 8px; border: 1px solid #e2e8f0; text-align: center; font-weight: normal;">${item.labour || 0}%</td>
          <td style="padding: 8px; border: 1px solid #e2e8f0; text-align: right; font-weight: 500;">₹${rowTotal.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</td>
        </tr>
      `;
      })
      .join("");

    const subtotalAmt = inv.subtotal ?? inv.taxable ?? inv.total ?? 0;
    const grandTotalAmt = inv.total || 0;
    const cashAmt = inv.cashAmount || 0;
    const onlineAmt = inv.onlineAmount || 0;
    const totalPaidAmt = cashAmt + onlineAmt;
    const balanceDueAmt = inv.balanceDue ?? Math.max(0, grandTotalAmt - totalPaidAmt);

    const content = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>Wholesale Sales Bill #${billNo} - ${partyName}</title>
          <style>
            body { font-family: system-ui, -apple-system, sans-serif; padding: 24px; color: #0f172a; max-width: 850px; margin: 0 auto; background: #ffffff; }
            .orange-bar { height: 4px; background: #d97706; width: 100%; margin-bottom: 16px; }
            .header { display: flex; justify-content: space-between; align-items: flex-start; }
            .title { font-size: 24px; font-weight: 700; margin: 0; font-family: serif; text-transform: uppercase; color: #92400e; }
            .sub { font-size: 11px; margin-top: 4px; font-weight: normal; color: #475569; }
            .badge-inv { background: #fff8e7; color: #92400e; border: 1px solid #fde68a; font-weight: 600; padding: 4px 14px; font-size: 12px; text-transform: uppercase; letter-spacing: 1px; border-radius: 4px; display: inline-block; }
            .divider { height: 2px; background: #d97706; margin: 12px 0; }
            .party-banner { background: #fff9e6; border: 1px solid #fde68a; border-radius: 4px; padding: 10px 14px; display: flex; justify-content: space-between; font-size: 12px; font-weight: normal; color: #78350f; }
            table { width: 100%; border-collapse: collapse; margin-top: 14px; font-size: 11px; }
            th { background: #fde68a; color: #78350f; padding: 8px; font-weight: 600; font-size: 10px; border-bottom: 2px solid #f59e0b; text-transform: uppercase; }
            .grid-bottom { display: flex; justify-content: space-between; gap: 24px; margin-top: 16px; }
            .left-box { width: 58%; }
            .right-box { width: 38%; font-size: 12px; }
            .payment-badge { background: #ecfdf5; border: 1px solid #6ee7b7; color: #047857; font-weight: 600; text-align: center; padding: 8px; border-radius: 4px; font-size: 12px; letter-spacing: 1px; }
            .bank-box { background: #fffbeb; border: 1px solid #fde68a; color: #78350f; font-size: 11px; padding: 10px; border-radius: 4px; margin-top: 10px; font-weight: normal; }
            .footer-msg { text-align: center; font-weight: normal; color: #b45309; font-size: 11px; margin-top: 20px; }
            @media print { body { padding: 0; } }
          </style>
        </head>
        <body>
          <div class="orange-bar"></div>
          <div class="header">
            <div>
              <h1 class="title">ANKIT JEWELLERS B2B WHOLESALE</h1>
              <div class="sub">Govt. Approved BIS Hallmarked Gold Jewellery Manufacturer & Wholesaler</div>
              <div class="sub">Zaveri Bazar, Indore, Madhya Pradesh | Contact: 95161 66101</div>
            </div>
            <div style="text-align: right;">
              <div class="badge-inv">WHOLESALE BILL</div>
              <div style="font-size: 12px; margin-top: 6px;">Bill No: <span style="font-weight: normal;">${billNo}</span></div>
              <div style="font-size: 12px; margin-top: 2px;">Date: <span style="font-weight: normal;">${date}</span></div>
            </div>
          </div>

          <div class="divider"></div>

          <div class="party-banner">
            <div><span>Billed To Retailer:</span> <span style="font-weight: normal;">${partyName.toUpperCase()}</span></div>
            <div><span>Phone:</span> <span style="font-weight: normal;">${phone || "—"}</span></div>
            <div><span>Address:</span> <span style="font-weight: normal;">${address || "—"}</span></div>
          </div>

          <table>
            <thead>
              <tr>
                <th style="text-align: center;">#</th>
                <th>DESCRIPTION OF GOODS</th>
                <th style="text-align: center;">QTY</th>
                <th style="text-align: right;">GROSS WT</th>
                <th style="text-align: right;">LESS WT</th>
                <th style="text-align: right;">NET WT</th>
                <th style="text-align: right;">RATE/G</th>
                <th style="text-align: center;">MAKING %</th>
                <th style="text-align: right;">TOTAL (₹)</th>
              </tr>
            </thead>
            <tbody>
              ${itemsHtml}
            </tbody>
          </table>

          <div class="grid-bottom">
            <div class="left-box">
              <div class="payment-badge" style="background: ${balanceDueAmt <= 0 ? '#ecfdf5' : '#fffbeb'}; color: ${balanceDueAmt <= 0 ? '#047857' : '#b45309'}; border-color: ${balanceDueAmt <= 0 ? '#6ee7b7' : '#fde68a'};">
                ${balanceDueAmt <= 0 ? '✓ SETTLED INVOICE' : '⏳ BALANCE DUE INVOICE'}
              </div>
              <div class="bank-box">
                <span style="font-weight: 500;">Bank Details:</span> HDFC Bank | A/C: 50200012345678 | IFSC: HDFC0001234
              </div>
            </div>

            <div class="right-box">
              <div style="display: flex; justify-content: space-between; margin-bottom: 4px;">
                <span>Subtotal</span>
                <span style="font-weight: normal;">₹${subtotalAmt.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>
              </div>
              <div style="display: flex; justify-content: space-between; padding-top: 6px; border-top: 1px solid #e2e8f0; font-weight: 500; color: #92400e; font-size: 14px;">
                <span>Grand Total</span>
                <span>₹${grandTotalAmt.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>
              </div>
              <div style="display: flex; justify-content: space-between; margin-top: 4px; color: #047857; font-weight: normal;">
                <span>Total Paid</span>
                <span>₹${totalPaidAmt.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>
              </div>
              <div style="display: flex; justify-content: space-between; margin-top: 6px; padding-top: 6px; border-top: 1px solid #e2e8f0; color: ${balanceDueAmt > 0 ? '#dc2626' : '#059669'}; font-weight: 500;">
                <span>Balance Due</span>
                <span>₹${balanceDueAmt.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>
              </div>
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
      toast.success(`Printing Wholesale Sales Bill ${billNo}...`);
    } else {
      window.print();
    }
  };

  const handleOpenReminder = (cust: any) => {
    setSelectedCustomer(cust);
    setReminderPhone(cust.phone && cust.phone !== "—" ? cust.phone : "");
    const dueAmt = inr(cust.outstanding || 0);
    const defaultMsg = `Dear ${cust.name},\n\nThis is a payment reminder from Ankit Jewellers regarding your outstanding account balance of ${dueAmt}.\n\nKindly arrange for early payment settlement via RTGS / Bank / UPI.\n\nBank Account: Ankit Jewellers (HDFC Bank)\nIFSC: HDFC0001234\nA/C No: 50200012345678\n\nThank you!`;
    setReminderMessage(defaultMsg);
    setIsProfileOpen(false);
    setIsReminderOpen(true);
  };

  const getWhatsAppUrls = () => {
    let clean = reminderPhone.replace(/\D/g, "");
    if (!clean) return { webUrl: "", appUrl: "" };
    if (clean.length === 10) {
      clean = "91" + clean;
    } else if (clean.length === 12 && clean.startsWith("91")) {
      // already valid
    } else if (clean.length > 10 && !clean.startsWith("91")) {
      clean = "91" + clean.slice(-10);
    }
    const encoded = encodeURIComponent(reminderMessage);
    return {
      webUrl: `https://web.whatsapp.com/send?phone=${clean}&text=${encoded}`,
      appUrl: `https://wa.me/${clean}?text=${encoded}`,
    };
  };

  const handleSendWhatsAppReminder = (useMobile = false) => {
    const urls = getWhatsAppUrls();
    const targetUrl = useMobile ? urls.appUrl : urls.webUrl;
    if (!targetUrl) {
      toast.error("Please enter a valid 10-digit mobile number for WhatsApp.");
      return;
    }
    window.open(targetUrl, "_blank");

    createNotificationApi({
      title: "Payment Reminder Sent",
      message: `Payment reminder of ${inr(selectedCustomer?.outstanding || 0)} sent to ${selectedCustomer?.name} via WhatsApp.`,
      type: "Reminder",
      date: "Just now",
    });

    toast.success(`WhatsApp reminder launched for ${selectedCustomer?.name}!`);
    setIsReminderOpen(false);
  };

  const handleSendLogReminderOnly = async () => {
    await createNotificationApi({
      title: "Payment Reminder Logged",
      message: `Payment reminder of ${inr(selectedCustomer?.outstanding || 0)} recorded for ${selectedCustomer?.name}.`,
      type: "Reminder",
      date: "Just now",
    });
    toast.success(`Payment reminder logged in ERP notifications for ${selectedCustomer?.name}!`);
    setIsReminderOpen(false);
  };

  // Open Profile Modal
  const handleOpenProfile = (cust: any) => {
    setSelectedCustomer(cust);
    setIsProfileOpen(true);
  };

  // Open Edit Modal with Pre-filled Customer Data
  const handleOpenEdit = (cust: any) => {
    setSelectedCustomer(cust);
    setEditId(cust._id || cust.code);
    setName(cust.name || "");
    setContactPerson(cust.contactPerson || "");
    setPhone(cust.phone || "");
    setEmail(cust.email || "");
    setType(cust.type || "Retailer");
    setGroup(cust.group || "Gold Retailer");
    setCity(cust.city || "");
    setState(cust.state || "Gujarat");
    setAddress(cust.address || "");
    setPan(cust.pan || "");
    setNotes(cust.notes || "");
    setIsEditOpen(true);
  };

  // Save New Customer
  const handleSaveCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim().toLowerCase();
    const cleanPhoneDigits = phone.replace(/\D/g, "");

    const existing = customerList.find(
      (c) =>
        c.name.toLowerCase().trim() === cleanName ||
        (cleanPhoneDigits && cleanPhoneDigits.length >= 10 && c.phone && c.phone.replace(/\D/g, "").slice(-10) === cleanPhoneDigits.slice(-10))
    );

    if (existing) {
      toast.error(`A customer with name "${existing.name}" or phone number already exists!`);
      return;
    }

    const code = getNextCustomerCode(customerList);

    const newCustomer = {
      code,
      name,
      contactPerson: contactPerson || name,
      phone: phone || "—",
      email: email || "—",
      type,
      group,
      city,
      state: state || "Gujarat",
      address: address || `${city}, ${state || "Gujarat"}`,
      pan: pan || "—",
      outstanding: 0,
      notes: notes || "",
    };

    const saved = await createCustomerApi(newCustomer);
    const addedItem = saved || newCustomer;
    setCustomerList([addedItem, ...customerList]);

    setCustomerLedgers((prev) => ({
      ...prev,
      [code]: [],
    }));

    toast.success(`Customer profile for "${name}" created successfully!`);

    // Reset form
    setName("");
    setContactPerson("");
    setPhone("");
    setEmail("");
    setCity("");
    setAddress("");
    setPan("");
    setNotes("");
    setIsAddOpen(false);
  };

  // Save Updated Customer Profile
  const handleUpdateCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !city) {
      toast.error("Please fill in required fields (Name & City)");
      return;
    }

    const updatedData = {
      name,
      contactPerson,
      phone,
      email,
      type,
      group,
      city,
      state,
      address,
      pan,
      notes,
    };

    const updated = await updateCustomerApi(editId, updatedData);
    const updatedCustomerObj = updated || { ...selectedCustomer, ...updatedData };

    setCustomerList((prev) =>
      prev.map((c) => (c._id === editId || c.code === editId ? updatedCustomerObj : c))
    );

    if (selectedCustomer) {
      setSelectedCustomer(updatedCustomerObj);
    }
    toast.success(`Customer profile for "${name}" updated successfully!`);
    setIsEditOpen(false);
  };

  // Handle Step Payment submission on invoices / customer profile
  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomer || !payAmount || Number(payAmount) <= 0) {
      toast.error("Please enter a valid payment amount");
      return;
    }

    const amt = Number(payAmount);
    const formattedStepDate = payDate || new Date().toISOString().split("T")[0];
    const voucherNo = `RCPT-${Math.floor(10000 + Math.random() * 90000)}`;

    const custInvoices = invoiceList.filter(
      (inv) =>
        (inv.party || inv.partyName || "").toLowerCase().trim() === selectedCustomer.name.toLowerCase().trim() ||
        (inv.phone && selectedCustomer.phone && selectedCustomer.phone !== "—" && inv.phone.replace(/\D/g, "") === selectedCustomer.phone.replace(/\D/g, ""))
    );

    let remainingPayment = amt;
    const updatedInvoices: any[] = [];

    const stepEntry = {
      date: formattedStepDate,
      amount: amt,
      mode: payMode,
      ref: payRef || "",
      notes: payNotes || "",
      voucher: voucherNo,
    };

    if (selectedBillId !== "ALL") {
      const targetInv = custInvoices.find((i) => i._id === selectedBillId || i.no === selectedBillId || i.billNo === selectedBillId);
      if (targetInv) {
        let newCash = targetInv.cashAmount || 0;
        let newOnline = targetInv.onlineAmount || 0;
        if (payMode.toLowerCase().includes("cash")) {
          newCash += amt;
        } else {
          newOnline += amt;
        }
        const newBalDue = Math.max(0, (targetInv.total || 0) - (newCash + newOnline));
        const newStatus = newBalDue <= 0 ? "Paid" : "Partially Paid";

        const updatedInvObj = {
          ...targetInv,
          cashAmount: newCash,
          onlineAmount: newOnline,
          balanceDue: newBalDue,
          status: newStatus,
          payments: [...(targetInv.payments || []), stepEntry],
        };

        await updateInvoiceApi(targetInv._id || targetInv.no || targetInv.billNo, updatedInvObj);
        updatedInvoices.push(updatedInvObj);
      }
    } else {
      for (const inv of custInvoices) {
        if (remainingPayment <= 0) break;
        const curDue = inv.balanceDue || Math.max(0, (inv.total || 0) - ((inv.cashAmount || 0) + (inv.onlineAmount || 0)));
        if (curDue <= 0) continue;

        const payToBill = Math.min(remainingPayment, curDue);
        remainingPayment -= payToBill;

        let newCash = inv.cashAmount || 0;
        let newOnline = inv.onlineAmount || 0;
        if (payMode.toLowerCase().includes("cash")) {
          newCash += payToBill;
        } else {
          newOnline += payToBill;
        }
        const newBalDue = Math.max(0, (inv.total || 0) - (newCash + newOnline));
        const newStatus = newBalDue <= 0 ? "Paid" : "Partially Paid";

        const updatedInvObj = {
          ...inv,
          cashAmount: newCash,
          onlineAmount: newOnline,
          balanceDue: newBalDue,
          status: newStatus,
          payments: [
            ...(inv.payments || []),
            {
              date: formattedStepDate,
              amount: payToBill,
              mode: payMode,
              ref: payRef || "",
              notes: payNotes || "",
              voucher: voucherNo,
            },
          ],
        };

        await updateInvoiceApi(inv._id || inv.no || inv.billNo, updatedInvObj);
        updatedInvoices.push(updatedInvObj);
      }
    }

    if (updatedInvoices.length > 0) {
      setInvoiceList((prev) =>
        prev.map((i) => {
          const match = updatedInvoices.find((u) => u._id === i._id || u.no === i.no || u.billNo === i.billNo);
          return match ? { ...i, ...match } : i;
        })
      );
    }

    const newOutstanding = Math.max(0, (selectedCustomer.outstanding || 0) - amt);

    await updateCustomerApi(selectedCustomer._id || selectedCustomer.code, {
      ...selectedCustomer,
      outstanding: newOutstanding,
    });

    await createLedgerEntryApi({
      vno: voucherNo,
      voucher: voucherNo,
      date: formattedStepDate,
      party: selectedCustomer.name,
      particulars: `Step payment received from ${selectedCustomer.name} via ${payMode} ${payRef ? `- UTR: ${payRef}` : ""} ${payNotes ? `(${payNotes})` : ""}`,
      debit: 0,
      credit: amt,
      balance: newOutstanding,
      voucherType: "Cash Money Ledger",
    });

    setCustomerList((prev) =>
      prev.map((c) => (c.code === selectedCustomer.code || c._id === selectedCustomer._id ? { ...c, outstanding: newOutstanding } : c))
    );
    setSelectedCustomer((prev: any) => (prev ? { ...prev, outstanding: newOutstanding } : null));

    toast.success(`Payment of ${inr(amt)} recorded for ${selectedCustomer.name}! New Due: ${inr(newOutstanding)}`);

    setPayAmount("");
    setPayRef("");
    setPayNotes("");
    setSelectedBillId("ALL");
    setIsPaymentOpen(false);
  };

  // Filtered customer list
  const filteredCustomers = customerList.filter((c) => {
    const matchesSearch =
      !q.trim() ||
      (c.name && c.name.toLowerCase().includes(q.toLowerCase())) ||
      (c.city && c.city.toLowerCase().includes(q.toLowerCase())) ||
      (c.code && c.code.toLowerCase().includes(q.toLowerCase())) ||
      (c.phone && c.phone.includes(q));

    const matchesType = typeFilter === "ALL" || c.type === typeFilter;

    const matchesDues =
      duesFilter === "ALL"
        ? true
        : duesFilter === "DUES"
        ? (c.outstanding || 0) > 0
        : (c.outstanding || 0) === 0;

    const matchesName = selectedNameFilter === "ALL" || c.name === selectedNameFilter;

    return matchesSearch && matchesType && matchesDues && matchesName;
  });

  const totalOutstanding = customerList.reduce((s, c) => s + (c.outstanding || 0), 0);
  const dueCustomersCount = customerList.filter((c) => (c.outstanding || 0) > 0).length;
  const selectedLedger = selectedCustomer ? customerLedgers[selectedCustomer.code] || [] : [];

  return (
    <div className="mx-auto max-w-[1600px] space-y-6">
      <PageHeader
        title="Customers & Ledger"
        actions={

          <Button
            onClick={() => setIsAddOpen(true)}
            size="sm"
            className="gap-1.5 shadow-2xs font-semibold bg-amber-600 hover:bg-amber-700 text-white"
          >
            <Plus className="size-3.5" />
            Add New Customer Profile
          </Button>
        }
      />

      {/* Real-time Top Summary Stat Cards */}
      {(() => {
        const totalSalesBilled = invoiceList.reduce((s, i) => s + (i.total || i.subtotal || 0), 0);
        const totalMoneyDue = customerList.reduce((s, c) => {
          const custInvs = invoiceList.filter(
            (inv) =>
              (inv.party || inv.partyName || "").toLowerCase().trim() === c.name.toLowerCase().trim() ||
              (inv.phone && c.phone && c.phone !== "—" && inv.phone.replace(/\D/g, "") === c.phone.replace(/\D/g, ""))
          );
          if (custInvs.length > 0) {
            return s + custInvs.reduce((idue, i) => idue + (i.balanceDue !== undefined ? i.balanceDue : Math.max(0, (i.total || 0) - ((i.cashAmount || 0) + (i.onlineAmount || 0)))), 0);
          }
          return s + (c.outstanding || 0);
        }, 0);
        const totalFineGoldBal = customerList.reduce((s, c) => s + (c.goldBalance || 0), 0);

        return (
          <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Total Active Retailers" value={String(customerList.length)} sub="registered party accounts" tone="gold" icon={Users} />
            <StatCard label="Total Lifetime Sales Billed" value={inr(totalSalesBilled)} sub={`${invoiceList.length} Invoices`} tone="diamond" icon={TrendingUp} />
            <StatCard label="Total Outstanding Dues (₹)" value={inr(totalMoneyDue)} sub="money receivable" tone="silver" icon={CreditCard} />
            <StatCard label="Total Fine Gold Balance (gms)" value={`${totalFineGoldBal.toFixed(3)}g`} sub="metal account balance" tone="platinum" icon={Sparkles} />
          </div>
        );
      })()}

      <Panel
        title="Customer Directory & Accounts Master"
        subtitle="Real-time listing of wholesale and retail customer accounts"
        action={
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant={viewMode === "table" ? "default" : "outline"}
              className={`h-8 px-2.5 text-xs gap-1 font-semibold ${viewMode === "table" ? "bg-amber-600 hover:bg-amber-700 text-white" : ""}`}
              onClick={() => setViewMode("table")}
            >
              <ListFilter className="size-3.5" /> Table
            </Button>
            <Button
              size="sm"
              variant={viewMode === "grid" ? "default" : "outline"}
              className={`h-8 px-2.5 text-xs gap-1 font-semibold ${viewMode === "grid" ? "bg-amber-600 hover:bg-amber-700 text-white" : ""}`}
              onClick={() => setViewMode("grid")}
            >
              <LayoutGrid className="size-3.5" /> Grid Cards
            </Button>
          </div>
        }
      >
        {/* Search & Multi-Filter Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4 p-3 rounded-xl bg-muted/30 border border-border/70">
          <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[320px]">
            {/* Field 1: Search Customer */}
            <div className="relative flex-1 min-w-[200px]">
              <Search className="size-4 absolute left-3 top-2.5 text-muted-foreground pointer-events-none" />
              <Input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search customer by name, city, code, phone..."
                className="h-9 pl-9 text-xs bg-background border-border/80 shadow-2xs focus-visible:ring-amber-500 rounded-lg"
              />
            </div>

            {/* Field 2: Select Customer Name Dropdown */}
            <div className="w-52">
              <Select value={selectedNameFilter} onValueChange={setSelectedNameFilter}>
                <SelectTrigger className="h-9 text-xs bg-background font-bold border-amber-500/40 focus:ring-amber-500 rounded-lg">
                  <SelectValue placeholder="-- Select Customer Name --" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Customers ({customerList.length})</SelectItem>
                  {customerList.map((c) => (
                    <SelectItem key={c._id || c.code || c.name} value={c.name}>
                      {c.name} ({c.city || "Gujarat"})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Category Filter */}
            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger className="h-9 text-xs w-36 bg-background rounded-lg">
                <SelectValue placeholder="Category" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Categories</SelectItem>
                <SelectItem value="Retailer">Retailers</SelectItem>
                <SelectItem value="Wholesaler">Wholesalers</SelectItem>
                <SelectItem value="Dealer">Bullion Dealers</SelectItem>
                <SelectItem value="Exporter">Exporters</SelectItem>
              </SelectContent>
            </Select>

            {/* Dues Status Filter */}
            <Select value={duesFilter} onValueChange={setDuesFilter}>
              <SelectTrigger className="h-9 text-xs w-36 bg-background rounded-lg">
                <SelectValue placeholder="Due Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Balances</SelectItem>
                <SelectItem value="DUES">Outstanding Dues Only</SelectItem>
                <SelectItem value="NIL">Nil Balance</SelectItem>
              </SelectContent>
            </Select>

            <div className="text-xs text-muted-foreground font-medium pl-2">
              Showing <strong className="text-foreground">{filteredCustomers.length}</strong> of {customerList.length}
            </div>
          </div>
        </div>

        {/* --- VIEW MODE 1: MASTER TABLE VIEW --- */}
        {viewMode === "table" ? (
          <div className="rounded-lg border border-border/70 overflow-hidden">
            <Table>
              <TableHeader className="bg-muted/40 text-[11px] font-extrabold uppercase">
                <TableRow>
                  <TableHead className="w-20 font-extrabold">Code</TableHead>
                  <TableHead className="font-extrabold">Customer / Firm Name</TableHead>
                  <TableHead className="font-extrabold">Contact Person</TableHead>
                  <TableHead className="font-extrabold">City / State</TableHead>
                  <TableHead className="font-extrabold">Phone</TableHead>
                  <TableHead className="text-right font-extrabold">Total Billed (LTV)</TableHead>
                  <TableHead className="text-right font-extrabold text-amber-700">Gold Balance (gms)</TableHead>
                  <TableHead className="text-right font-extrabold">Money Outstanding</TableHead>
                  <TableHead className="text-right w-44 font-extrabold">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredCustomers.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={9} className="py-12 text-center text-sm text-muted-foreground">
                      No matching customer accounts found. Click "+ Add New Customer Profile" above!
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredCustomers.map((c) => {
                    const custInvoices = invoiceList.filter(
                      (inv) =>
                        (inv.party || inv.partyName || "").toLowerCase().trim() === c.name.toLowerCase().trim() ||
                        (inv.phone && c.phone && c.phone !== "—" && inv.phone.replace(/\D/g, "") === c.phone.replace(/\D/g, ""))
                    );
                    const totalBilled = custInvoices.reduce((s, i) => s + (i.total || i.subtotal || 0), 0);
                    const totalInvoicesDue = custInvoices.reduce(
                      (s, i) => s + (i.balanceDue !== undefined ? i.balanceDue : Math.max(0, (i.total || 0) - ((i.cashAmount || 0) + (i.onlineAmount || 0)))),
                      0
                    );
                    const custMoneyEntries = ledgerList.filter(
                      (l) =>
                        (l.party || l.account || "").toLowerCase().trim() === c.name.toLowerCase().trim() &&
                        (l.voucherType === "Cash Money Ledger" || (l.particulars && l.particulars.toLowerCase().includes("money")))
                    );
                    const effectiveOutstanding = custInvoices.length > 0
                      ? totalInvoicesDue
                      : custMoneyEntries.length > 0
                      ? (c.outstanding || 0)
                      : 0;

                    const custGoldEntries = ledgerList.filter(
                      (l) =>
                        (l.party || l.account || "").toLowerCase().trim() === c.name.toLowerCase().trim() &&
                        (l.voucherType === "Gold Metal Ledger" || (l.particulars && l.particulars.toLowerCase().includes("gold")))
                    );
                    const goldBal = custGoldEntries.length > 0
                      ? custGoldEntries.reduce((s, l) => s + Number(l.debit || 0) - Number(l.credit || 0), 0)
                      : (c.goldBalance || 0);

                    return (
                      <TableRow key={c._id || c.code} className="hover:bg-muted/30 transition-colors text-xs">
                        <TableCell className="num font-bold text-amber-700 dark:text-amber-400">{c.code}</TableCell>
                        <TableCell className="font-semibold text-foreground">
                          <div className="flex items-center gap-2.5">
                            <div className="size-8 rounded-full bg-amber-600 text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-xs">
                              {c.name.charAt(0)}
                            </div>
                            <div>
                              <p className="font-bold leading-tight text-sm text-foreground">{c.name}</p>
                              <span className="inline-block text-[10px] font-semibold text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950 px-1.5 py-0.5 rounded border border-amber-200/50 mt-0.5">
                                {c.type || "Retailer"}
                              </span>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="text-muted-foreground font-medium">{c.contactPerson || c.name}</TableCell>
                        <TableCell className="text-muted-foreground">{c.city}, {c.state || "GJ"}</TableCell>
                        <TableCell className="num font-mono font-semibold text-foreground">{c.phone || "—"}</TableCell>
                        <TableCell className="num text-right font-extrabold text-foreground">{inr(totalBilled)}</TableCell>
                        <TableCell className="num text-right font-black text-amber-800 dark:text-amber-300">{goldBal.toFixed(3)}g</TableCell>
                        <TableCell className="num text-right font-extrabold">
                          <span className={effectiveOutstanding > 0 ? "text-rose-600 dark:text-rose-400 font-black" : "text-emerald-600 dark:text-emerald-400 font-bold"}>
                            {inr(effectiveOutstanding)}
                          </span>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-2.5">
                          <Button
                            size="icon"
                            variant="outline"
                            className="size-7 border-amber-300 text-amber-800 dark:text-amber-300 hover:bg-amber-100"
                            onClick={() => handleOpenProfile(c)}
                            title="View Profile"
                          >
                            <Eye className="size-3.5" />
                          </Button>
                          {c.outstanding > 0 && (
                            <Button
                              size="icon"
                              variant="outline"
                              className="size-7 border-amber-400 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 hover:bg-amber-100"
                              onClick={() => handleOpenReminder(c)}
                              title="Send Payment Reminder"
                            >
                              <Bell className="size-3.5 text-amber-600 animate-pulse" />
                            </Button>
                          )}
                          <Button
                            size="icon"
                            variant="outline"
                            className="size-7 border-blue-200 text-blue-700 dark:text-blue-300 hover:bg-blue-50"
                            onClick={() => handleOpenEdit(c)}
                            title="Edit Customer"
                          >
                            <Edit className="size-3.5" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="size-7 text-destructive hover:bg-destructive/10"
                            onClick={() => handleDeleteCustomer(c)}
                            title="Delete Customer"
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
          </div>
        ) : (
          /* --- VIEW MODE 2: VISUAL GRID CARDS VIEW --- */
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredCustomers.length === 0 ? (
              <div className="col-span-full py-12 text-center text-muted-foreground text-sm">
                No matching customer accounts found. Click "+ Add New Customer Profile" above!
              </div>
            ) : (
              filteredCustomers.map((c) => (
                <div
                  key={c._id || c.code}
                  className="rounded-xl border border-amber-200/80 bg-card hover:shadow-md transition-all p-4 space-y-3 relative overflow-hidden"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div className="size-10 rounded-full bg-gradient-to-br from-amber-500 to-amber-700 text-white font-black text-base flex items-center justify-center shadow-xs shrink-0">
                        {c.name.charAt(0)}
                      </div>
                      <div>
                        <h4 className="font-extrabold text-sm text-foreground leading-tight">{c.name}</h4>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <span className="text-[10px] font-bold font-mono text-amber-700 dark:text-amber-400">{c.code}</span>
                          <span className="text-[10px] text-muted-foreground font-medium">· {c.type || "Retailer"}</span>
                        </div>
                      </div>
                    </div>

                    <Badge
                      variant="outline"
                      className={`text-[11px] font-bold ${
                        (c.outstanding || 0) > 0
                          ? "bg-amber-50 text-amber-800 border-amber-300 dark:bg-amber-950 dark:text-amber-300"
                          : "bg-emerald-50 text-emerald-800 border-emerald-300 dark:bg-emerald-950 dark:text-emerald-300"
                      }`}
                    >
                      {inr(c.outstanding || 0)}
                    </Badge>
                  </div>

                  <div className="grid grid-cols-2 gap-2 py-2 border-y border-border/60 text-xs">
                    <div>
                      <span className="text-[10px] text-muted-foreground block font-medium">Fine Gold Balance</span>
                      <span className="font-black text-amber-800 dark:text-amber-300 text-xs">{(c.goldBalance || 0).toFixed(3)} gms</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-muted-foreground block font-medium">City / State</span>
                      <span className="font-semibold text-foreground text-xs">{c.city}, {c.state || "GJ"}</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    {c.phone && c.phone !== "—" ? (
                      <a
                        href={`https://web.whatsapp.com/send?phone=91${c.phone.replace(/\D/g, "").slice(-10)}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 hover:text-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-1 rounded border border-emerald-200/60"
                      >
                        <MessageSquare className="size-3 text-emerald-600" /> WhatsApp
                      </a>
                    ) : (
                      <span className="text-[11px] text-muted-foreground italic">No Phone</span>
                    )}

                    <div className="flex items-center gap-1">
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 text-xs px-2 gap-1 border-amber-300 text-amber-800 dark:text-amber-300 hover:bg-amber-100 font-semibold"
                        onClick={() => handleOpenProfile(c)}
                      >
                        <Eye className="size-3" /> Profile
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 text-xs px-2 gap-1 border-blue-200 text-blue-700 dark:text-blue-300 hover:bg-blue-50 font-semibold"
                        onClick={() => handleOpenEdit(c)}
                      >
                        <Edit className="size-3" /> Edit
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="size-7 text-destructive hover:bg-destructive/10"
                        onClick={() => handleDeleteCustomer(c)}
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </Panel>

      {/* --- CUSTOMER PROFILE POPUP DOSSIER MODAL --- */}
      {selectedCustomer && (
        <Dialog open={isProfileOpen} onOpenChange={setIsProfileOpen}>
          <DialogContent className="sm:max-w-6xl w-[95vw] border-amber-200/80 shadow-2xl max-h-[92vh] flex flex-col p-6 overflow-hidden">
            <DialogHeader className="border-b border-border pb-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <DialogTitle className="flex items-center gap-3 text-base font-semibold">
                  <div className="flex size-10 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500 to-amber-700 text-white font-black text-base shadow-xs shrink-0">
                    {selectedCustomer.name.charAt(0)}
                  </div>
                  <div>
                    <h3 className="font-extrabold text-base text-foreground leading-tight">{selectedCustomer.name}</h3>
                    <p className="text-xs text-muted-foreground font-normal mt-0.5">
                      Account Code: <span className="font-bold text-amber-700 dark:text-amber-400 font-mono">{selectedCustomer.code}</span>
                    </p>
                  </div>
                </DialogTitle>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-8 text-xs gap-1.5 border-amber-400 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 hover:bg-amber-100 font-bold"
                    onClick={() => setIsMetalOpen(true)}
                  >
                    <Sparkles className="size-3.5 text-amber-600" /> + Metal (Gold) Entry
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-8 text-xs gap-1.5 border-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 hover:bg-emerald-100 font-bold"
                    onClick={() => setIsMoneyOpen(true)}
                  >
                    <DollarSign className="size-3.5 text-emerald-600" /> + Money Entry
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-8 text-xs gap-1.5 border-border hover:bg-muted font-bold"
                    onClick={() => handleOpenReminder(selectedCustomer)}
                  >
                    <Bell className="size-3.5 text-amber-600" /> Send Reminder
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-8 text-xs gap-1 border-blue-200 text-blue-700 dark:text-blue-300 hover:bg-blue-50 font-semibold"
                    onClick={() => {
                      setIsProfileOpen(false);
                      handleOpenEdit(selectedCustomer);
                    }}
                  >
                    <Edit className="size-3" /> Edit Profile
                  </Button>
                </div>
              </div>
            </DialogHeader>

            <div className="flex-1 overflow-y-auto overflow-x-hidden space-y-4 py-3 text-xs pr-1.5 scrollbar-thin">
              {/* Profile Details Dossier Card */}
              <div className="rounded-xl border border-amber-200/80 bg-amber-50/50 dark:bg-amber-950/20 p-4 space-y-3">
                <div className="grid gap-3 grid-cols-1 sm:grid-cols-3">
                  <div className="flex items-center gap-2.5">
                    <UserCheck className="size-4 text-amber-600 shrink-0" />
                    <div>
                      <span className="text-muted-foreground block text-[11px] font-medium">Contact Person</span>
                      <span className="font-bold text-foreground text-xs">{selectedCustomer.contactPerson || selectedCustomer.name}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <Phone className="size-4 text-amber-600 shrink-0" />
                    <div>
                      <span className="text-muted-foreground block text-[11px] font-medium">Phone / WhatsApp</span>
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono font-bold text-foreground text-xs">{selectedCustomer.phone || "—"}</span>
                        {selectedCustomer.phone && selectedCustomer.phone !== "—" && (
                          <a
                            href={`https://web.whatsapp.com/send?phone=91${selectedCustomer.phone.replace(/\D/g, "").slice(-10)}`}
                            target="_blank"
                            rel="noreferrer"
                            className="text-emerald-600 hover:text-emerald-700 font-semibold text-[10px] flex items-center gap-0.5"
                          >
                            <MessageSquare className="size-3" /> Chat
                          </a>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <Mail className="size-4 text-amber-600 shrink-0" />
                    <div>
                      <span className="text-muted-foreground block text-[11px] font-medium">Email Address</span>
                      <span className="font-semibold text-foreground text-xs truncate block max-w-[180px]">{selectedCustomer.email || "—"}</span>
                    </div>
                  </div>
                </div>

                <div className="grid gap-3 grid-cols-1 sm:grid-cols-3 border-t border-amber-200/60 dark:border-amber-900/40 pt-3">
                  <div className="flex items-center gap-2.5 sm:col-span-2">
                    <MapPin className="size-4 text-amber-600 shrink-0" />
                    <div>
                      <span className="text-muted-foreground block text-[11px] font-medium">Registered Address</span>
                      <span className="font-semibold text-foreground text-xs">{selectedCustomer.address || `${selectedCustomer.city}, ${selectedCustomer.state || "Gujarat"}`}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <FileText className="size-4 text-amber-600 shrink-0" />
                    <div>
                      <span className="text-muted-foreground block text-[11px] font-medium">PAN Card</span>
                      <span className="font-mono font-bold text-foreground text-xs">{selectedCustomer.pan || "—"}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Exact Design Matching Reference Image */}
              {(() => {
                const custInvoices = invoiceList.filter(
                  (inv) =>
                    (inv.party || inv.partyName || "").toLowerCase().trim() === selectedCustomer.name.toLowerCase().trim() ||
                    (inv.phone && selectedCustomer.phone && selectedCustomer.phone !== "—" && inv.phone.replace(/\D/g, "") === selectedCustomer.phone.replace(/\D/g, ""))
                );
                const custLedgerEntries = ledgerList.filter(
                  (led) =>
                    (led.party || led.account || "").toLowerCase().trim() === selectedCustomer.name.toLowerCase().trim()
                );

                const totalCustBilled = custInvoices.reduce((s, i) => s + (i.total || i.subtotal || 0), 0);
                const totalCustPaidFromInvoices = custInvoices.reduce((s, i) => s + ((i.cashAmount || 0) + (i.onlineAmount || 0)), 0);
                const standaloneLedgerPaid = custLedgerEntries
                  .filter((l: any) => l.voucherType === "Cash Money Ledger" && (l.credit || 0) > 0)
                  .reduce((s: number, l: any) => s + (l.credit || 0), 0);

                const totalCustPaid = custInvoices.length > 0
                  ? Math.max(totalCustPaidFromInvoices, standaloneLedgerPaid)
                  : (selectedCustomer.outstanding && selectedCustomer.outstanding < 0 ? Math.abs(selectedCustomer.outstanding) : 0);

                return (
                  <div className="space-y-4 pt-1">
                    {/* Top 4 KPI Stat Cards */}
                    <div className="grid gap-3.5 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
                      {/* Card 1: Lifetime Sales (LTV) */}
                      <div className="p-4 rounded-2xl border border-amber-200/80 bg-gradient-to-br from-amber-50/60 via-card to-background space-y-1.5 shadow-2xs">
                        <div className="flex items-center justify-between text-xs font-bold text-muted-foreground">
                          <span>Lifetime Sales (LTV)</span>
                          <TrendingUp className="size-4 text-amber-500" />
                        </div>
                        <p className="text-2xl font-black text-foreground num tracking-tight">
                          {inr(totalCustBilled)}
                        </p>
                        <p className="text-[11px] text-muted-foreground font-medium">{custInvoices.length} Bills Generated</p>
                      </div>

                      {/* Card 2: Total Paid */}
                      <div className="p-4 rounded-2xl border border-emerald-200/80 bg-gradient-to-br from-emerald-50/60 via-card to-background space-y-1.5 shadow-2xs">
                        <div className="flex items-center justify-between text-xs font-bold text-emerald-800 dark:text-emerald-300">
                          <span>Total Paid</span>
                          <Wallet className="size-4 text-emerald-600" />
                        </div>
                        <p className="text-2xl font-black text-emerald-600 num tracking-tight">
                          {inr(totalCustPaid)}
                        </p>
                        <p className="text-[11px] text-muted-foreground font-medium">Cash / Bank Received</p>
                      </div>

                      {/* Card 3: Current Money Due */}
                      <div className="p-4 rounded-2xl border border-rose-200/80 bg-gradient-to-br from-rose-50/60 via-card to-background space-y-1.5 shadow-2xs">
                        <div className="flex items-center justify-between text-xs font-bold text-rose-800 dark:text-rose-300">
                          <span>Current Money Balance</span>
                          <Receipt className="size-4 text-rose-600" />
                        </div>
                        {(() => {
                          const invoicesDue = custInvoices.reduce((sum: number, inv: any) => {
                            const currentPaid = (inv.cashAmount || 0) + (inv.onlineAmount || 0);
                            const rawDue = inv.balanceDue !== undefined ? inv.balanceDue : Math.max(0, (inv.total || 0) - currentPaid);
                            return sum + rawDue;
                          }, 0);

                          const moneyLedgerEntries = custLedgerEntries.filter(
                            (l: any) => l.voucherType === "Cash Money Ledger" || (l.particulars && l.particulars.toLowerCase().includes("money"))
                          );

                          const effectiveMoneyBal = custInvoices.length > 0
                            ? Math.max(0, invoicesDue)
                            : moneyLedgerEntries.length > 0
                            ? Math.max(0, moneyLedgerEntries.reduce((s: number, l: any) => s + Number(l.debit || 0) - Number(l.credit || 0), 0))
                            : Math.max(0, selectedCustomer.outstanding || 0);

                          return (
                            <p className="text-2xl font-black text-rose-600 num tracking-tight">
                              {inr(effectiveMoneyBal)}
                            </p>
                          );
                        })()}
                        <div className="flex items-center gap-1">
                          <Badge variant="outline" className="text-[10px] font-bold bg-amber-100/70 text-amber-900 border-amber-300 px-2 py-0">
                            Money Due (Retailer)
                          </Badge>
                        </div>
                      </div>

                      {/* Card 4: Fine Gold Balance */}
                      {(() => {
                        const custGoldEntries = custLedgerEntries.filter(
                          (l: any) => l.voucherType === "Gold Metal Ledger" || (l.particulars && l.particulars.toLowerCase().includes("gold"))
                        );
                        const effectiveGoldBal = custGoldEntries.length > 0
                          ? custGoldEntries.reduce((s: number, l: any) => s + Number(l.debit || 0) - Number(l.credit || 0), 0)
                          : (selectedCustomer.goldBalance || 0);

                        return (
                          <div className="p-4 rounded-2xl border border-amber-300/80 bg-gradient-to-br from-amber-100/60 via-card to-background space-y-1.5 shadow-2xs">
                            <div className="flex items-center justify-between text-xs font-bold text-amber-900 dark:text-amber-300">
                              <span>Fine Gold Balance</span>
                              <Sparkles className="size-4 text-amber-600" />
                            </div>
                            <p className="text-2xl font-black text-amber-900 dark:text-amber-200 num tracking-tight">
                              {effectiveGoldBal.toFixed(3)} <span className="text-xs font-bold text-muted-foreground">gms</span>
                            </p>
                            <p className="text-[11px] text-muted-foreground font-medium">
                              {effectiveGoldBal >= 0 ? "Gold Receivable" : "Gold Advance (Credit)"}
                            </p>
                          </div>
                        );
                      })()}
                    </div>

                    {/* Navigation Category Tabs Bar (Tailored for Gold Wholesale B2B) */}
                    <Tabs defaultValue="billing" className="w-full">
                      <TabsList className="bg-amber-500/10 p-1 border border-amber-200 rounded-2xl flex flex-wrap h-auto gap-1">
                        <TabsTrigger value="billing" className="text-xs font-bold gap-1.5 rounded-xl px-4 py-1.5 data-[state=active]:bg-amber-600 data-[state=active]:text-white">
                          Wholesale Sales Bills <Badge className="ml-1 bg-amber-700 text-white font-mono text-[10px] px-1.5 py-0">{custInvoices.length}</Badge>
                        </TabsTrigger>
                        <TabsTrigger value="items-taken" className="text-xs font-bold gap-1.5 rounded-xl px-4 py-1.5 text-muted-foreground data-[state=active]:bg-amber-600 data-[state=active]:text-white">
                          Items Taken Ledger (Products & Weights)
                        </TabsTrigger>
                        <TabsTrigger value="gold-ledger" className="text-xs font-bold gap-1.5 rounded-xl px-4 py-1.5 text-muted-foreground data-[state=active]:bg-amber-600 data-[state=active]:text-white">
                          Fine Gold Metal Ledger (Khatta)
                        </TabsTrigger>
                        <TabsTrigger value="cash-ledger" className="text-xs font-bold gap-1.5 rounded-xl px-4 py-1.5 text-muted-foreground data-[state=active]:bg-amber-600 data-[state=active]:text-white">
                          Cash & Bank Ledger (Khatta)
                        </TabsTrigger>
                      </TabsList>

                      {/* 1. Billing Tab: Sales Invoices & Payment Steps Table */}
                      <TabsContent value="billing" className="mt-4 space-y-3">
                        <div className="flex items-center justify-between">
                          <h4 className="font-extrabold text-sm text-amber-950 dark:text-amber-200 flex items-center gap-2">
                            <Receipt className="size-4 text-amber-600" />
                            Wholesale Sales Invoices & Payment Steps
                          </h4>
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 text-xs font-bold border-amber-300 text-amber-900 hover:bg-amber-50 rounded-xl"
                            onClick={() => setIsMoneyOpen(true)}
                          >
                            + Credit / Debit Money
                          </Button>
                        </div>

                        <div className="rounded-2xl border border-amber-200/80 bg-card overflow-hidden text-xs shadow-xs max-h-[380px] overflow-y-auto scroll-smooth">
                          <Table>
                            <TableHeader className="bg-amber-50 dark:bg-amber-950 sticky top-0 z-10 text-[11px] font-extrabold text-muted-foreground uppercase shadow-2xs">
                              <TableRow>
                                <TableHead className="w-28 font-extrabold">INVOICE #</TableHead>
                                <TableHead className="font-extrabold">DATE</TableHead>
                                <TableHead className="font-extrabold">ITEMS</TableHead>
                                <TableHead className="text-right font-extrabold">TOTAL</TableHead>
                                <TableHead className="text-right font-extrabold">PAID</TableHead>
                                <TableHead className="text-right font-extrabold">BALANCE DUE</TableHead>
                                <TableHead className="font-extrabold text-center">STATUS</TableHead>
                                <TableHead className="font-extrabold text-center">STEPS HISTORY</TableHead>
                                <TableHead className="text-right font-extrabold">ACTION</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {custInvoices.length === 0 ? (
                                <TableRow>
                                  <TableCell colSpan={9} className="py-8 text-center text-xs text-muted-foreground">
                                    No sales invoices generated yet for this customer profile.
                                  </TableCell>
                                </TableRow>
                              ) : (
                                custInvoices.map((inv: any) => {
                                  const billNo = inv.no || inv.billNo || "INV-0001";
                                  const totalAmt = inv.total || inv.subtotal || 0;
                                  const rawPaidAmt = (inv.cashAmount || 0) + (inv.onlineAmount || 0);
                                  const rawDueAmt = inv.balanceDue !== undefined ? inv.balanceDue : Math.max(0, totalAmt - rawPaidAmt);

                                  const dueAmt = Math.min(rawDueAmt, selectedCustomer.outstanding !== undefined ? selectedCustomer.outstanding : rawDueAmt);
                                  const paidAmt = Math.max(rawPaidAmt, totalAmt - dueAmt);

                                  const itemsText = inv.items && inv.items.length > 0
                                    ? inv.items.map((i: any) => i.itemName || i.description || "Jewellery").join(", ")
                                    : "Jewellery Lot";

                                  const stepsCount = (inv.payments && inv.payments.length) || (paidAmt > 0 ? 1 : 0);

                                  const statusBadge = dueAmt <= 0
                                    ? <Badge className="bg-emerald-100 text-emerald-800 border-emerald-300 text-[10px] font-bold px-2 py-0.5">Paid</Badge>
                                    : paidAmt > 0
                                    ? <Badge className="bg-amber-100 text-amber-900 border-amber-300 text-[10px] font-bold px-2 py-0.5">Partial</Badge>
                                    : <Badge className="bg-rose-100 text-rose-900 border-rose-300 text-[10px] font-bold px-2 py-0.5">Due</Badge>;

                                  return (
                                    <TableRow key={inv._id || billNo} className="hover:bg-amber-500/5 transition-colors">
                                      <TableCell className="num font-black text-amber-900 dark:text-amber-300">{billNo}</TableCell>
                                      <TableCell className="text-muted-foreground text-xs font-mono">{inv.date}</TableCell>
                                      <TableCell className="font-semibold text-foreground max-w-[140px] truncate" title={itemsText}>{itemsText}</TableCell>
                                      <TableCell className="num text-right font-extrabold text-foreground">{inr(totalAmt)}</TableCell>
                                      <TableCell className="num text-right font-extrabold text-emerald-600">{inr(paidAmt)}</TableCell>
                                      <TableCell className="num text-right font-black text-rose-600">{inr(dueAmt)}</TableCell>
                                      <TableCell className="text-center">{statusBadge}</TableCell>
                                      <TableCell className="text-center">
                                        <Button
                                          size="sm"
                                          variant="outline"
                                          className="h-6 text-[10px] px-2.5 font-bold border-amber-300 text-amber-900 hover:bg-amber-100 gap-1 rounded-full"
                                          onClick={() => {
                                            setSelectedInvoiceSteps(inv);
                                            setIsStepsOpen(true);
                                          }}
                                        >
                                          <Clock className="size-3 text-amber-600" />
                                          {stepsCount} {stepsCount === 1 ? "Step" : "Steps"}
                                        </Button>
                                      </TableCell>
                                      <TableCell className="text-right">
                                        <div className="flex items-center justify-end gap-1.5">
                                          <Button
                                            size="sm"
                                            variant="outline"
                                            className="h-7 text-xs px-2.5 font-semibold text-muted-foreground hover:bg-muted gap-1 border-border rounded-lg"
                                            onClick={() => handlePrintInvoice(inv)}
                                          >
                                            <Printer className="size-3.5" /> Print
                                          </Button>
                                          <Button
                                            size="sm"
                                            className="h-7 text-xs px-3 font-bold bg-emerald-600 hover:bg-emerald-700 text-white gap-1 rounded-lg shadow-xs"
                                            onClick={() => {
                                              setSelectedBillId(inv._id || billNo);
                                              setPayAmount(String(dueAmt));
                                              setIsProfileOpen(false);
                                              setIsPaymentOpen(true);
                                            }}
                                          >
                                            <DollarSign className="size-3.5" /> Receive
                                          </Button>
                                        </div>
                                      </TableCell>
                                    </TableRow>
                                  );
                                })
                              )}
                            </TableBody>
                          </Table>
                        </div>
                      </TabsContent>

                      {/* 1.5. Items Taken Ledger (Products & Weights) Tab */}
                      <TabsContent value="items-taken" className="mt-4 space-y-3">
                        <div className="flex items-center justify-between">
                          <h4 className="font-extrabold text-sm text-amber-950 dark:text-amber-200 flex items-center gap-2">
                            <Boxes className="size-4 text-amber-600" />
                            Itemized Stock Purchase Ledger (What Items & Quantities Taken)
                          </h4>
                        </div>

                        <div className="rounded-2xl border border-amber-200/80 bg-card overflow-hidden text-xs shadow-xs max-h-[380px] overflow-y-auto scroll-smooth">
                          <Table>
                            <TableHeader className="bg-amber-50 dark:bg-amber-950 sticky top-0 z-10 text-[11px] font-extrabold text-muted-foreground uppercase shadow-2xs">
                              <TableRow>
                                <TableHead className="w-24 font-extrabold">DATE</TableHead>
                                <TableHead className="w-28 font-extrabold">INVOICE #</TableHead>
                                <TableHead className="font-extrabold">ITEM NAME / DESCRIPTION</TableHead>
                                <TableHead className="font-extrabold">PURITY / STAMP</TableHead>
                                <TableHead className="text-right font-extrabold">QUANTITY</TableHead>
                                <TableHead className="text-right font-extrabold">GROSS WT (g)</TableHead>
                                <TableHead className="text-right font-extrabold">LESS WT (g)</TableHead>
                                <TableHead className="text-right font-extrabold">NET WT (g)</TableHead>
                                <TableHead className="text-right font-extrabold">FINE GOLD (g)</TableHead>
                                <TableHead className="text-right font-extrabold">TOTAL AMOUNT (₹)</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {(() => {
                                const allItemsTaken: any[] = [];
                                custInvoices.forEach((inv: any) => {
                                  const billNo = inv.no || inv.billNo || "INV-0001";
                                  const date = inv.date || "—";
                                  const itemsArr = inv.items && inv.items.length > 0 ? inv.items : [];
                                  itemsArr.forEach((item: any) => {
                                    allItemsTaken.push({
                                      billNo,
                                      date,
                                      itemName: item.description || item.itemName || "Gold Jewellery",
                                      purity: item.stamp || item.type || (item.touch ? `${item.touch}%` : "22K (916)"),
                                      pieces: item.pieces || item.pcs || 1,
                                      grossWeight: Number(item.grossWeight || item.gross || item.netWt || 0),
                                      lessWeight: Number(item.lessWeight || item.stone || 0),
                                      netWeight: Number(item.netWt || item.net || item.grossWeight || 0),
                                      fineGold: Number(item.fineGold || (item.netWt && item.touch ? (item.netWt * item.touch) / 100 : 0)),
                                      amount: Number(item.amount || item.total || 0),
                                    });
                                  });
                                });

                                if (allItemsTaken.length === 0) {
                                  return (
                                    <TableRow>
                                      <TableCell colSpan={10} className="py-8 text-center text-xs text-muted-foreground">
                                        No individual jewellery items or products recorded for {selectedCustomer.name} yet.
                                      </TableCell>
                                    </TableRow>
                                  );
                                }

                                return allItemsTaken.map((item, idx) => (
                                  <TableRow key={idx} className="hover:bg-amber-500/5 transition-colors">
                                    <TableCell className="text-muted-foreground text-xs font-mono">{item.date}</TableCell>
                                    <TableCell className="num font-black text-amber-900 dark:text-amber-300">{item.billNo}</TableCell>
                                    <TableCell className="font-bold text-foreground">{item.itemName}</TableCell>
                                    <TableCell className="font-semibold text-amber-700 dark:text-amber-400">{item.purity}</TableCell>
                                    <TableCell className="num text-right font-extrabold text-foreground">{item.pieces} pcs</TableCell>
                                    <TableCell className="num text-right font-medium">{item.grossWeight.toFixed(2)} g</TableCell>
                                    <TableCell className="num text-right text-muted-foreground">{item.lessWeight.toFixed(2)} g</TableCell>
                                    <TableCell className="num text-right font-bold text-foreground">{item.netWeight.toFixed(2)} g</TableCell>
                                    <TableCell className="num text-right font-bold text-amber-700">{item.fineGold.toFixed(3)} g</TableCell>
                                    <TableCell className="num text-right font-black text-emerald-600">{inr(item.amount)}</TableCell>
                                  </TableRow>
                                ));
                              })()}
                            </TableBody>
                          </Table>
                        </div>
                      </TabsContent>

                      {/* 2. Fine Gold Metal Ledger Tab */}
                      <TabsContent value="gold-ledger" className="mt-4 space-y-3">
                        <div className="flex items-center justify-between">
                          <h4 className="font-extrabold text-sm text-amber-950 dark:text-amber-200 flex items-center gap-2">
                            <Sparkles className="size-4 text-amber-600" />
                            Fine Gold Metal Account Statement (Jama / Udhar)
                          </h4>
                          <Button
                            size="sm"
                            className="h-7 text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white rounded-xl gap-1 shadow-xs"
                            onClick={() => setIsMetalOpen(true)}
                          >
                            + Credit / Debit Fine Gold
                          </Button>
                        </div>

                        <div className="rounded-2xl border border-amber-200/80 bg-card overflow-hidden text-xs shadow-xs max-h-[380px] overflow-y-auto scroll-smooth">
                          <Table>
                            <TableHeader className="bg-amber-50 dark:bg-amber-950 sticky top-0 z-10 text-[11px] font-extrabold text-muted-foreground uppercase shadow-2xs">
                              <TableRow>
                                <TableHead className="w-24 font-extrabold">DATE</TableHead>
                                <TableHead className="w-28 font-extrabold">VOUCHER #</TableHead>
                                <TableHead className="font-extrabold">TRANSACTION PARTICULARS</TableHead>
                                <TableHead className="text-right font-extrabold text-amber-700">JAMA (CREDIT gms)</TableHead>
                                <TableHead className="text-right font-extrabold text-rose-700">UDHAR (DEBIT gms)</TableHead>
                                <TableHead className="text-right font-extrabold">GOLD BALANCE (gms)</TableHead>
                                <TableHead className="text-right font-extrabold w-16">ACTION</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {(() => {
                                const goldEntries = custLedgerEntries.filter(
                                  (l) => l.voucherType === "Gold Metal Ledger" || (l.particulars && l.particulars.toLowerCase().includes("gold"))
                                );
                                if (goldEntries.length === 0) {
                                  return (
                                    <TableRow>
                                      <TableCell colSpan={7} className="py-8 text-center text-xs text-muted-foreground">
                                        No fine gold metal transactions recorded yet for {selectedCustomer.name}.
                                      </TableCell>
                                    </TableRow>
                                  );
                                }

                                // Compute running balance in chronological order (oldest to newest)
                                const chronological = [...goldEntries].sort((a, b) => {
                                  const timeA = new Date(a.createdAt || a.date).getTime() || 0;
                                  const timeB = new Date(b.createdAt || b.date).getTime() || 0;
                                  return timeA - timeB;
                                });

                                let runningBal = 0;
                                const balanceMap = new Map<string, number>();
                                chronological.forEach((e) => {
                                  runningBal += Number(e.debit || 0) - Number(e.credit || 0);
                                  const key = String(e._id || e.vno || e.voucher);
                                  balanceMap.set(key, runningBal);
                                });

                                return goldEntries.map((l: any, idx: number) => {
                                  const key = String(l._id || l.vno || l.voucher);
                                  const rowBal = balanceMap.has(key) ? balanceMap.get(key)! : Number(l.balance || 0);

                                  return (
                                    <TableRow key={l._id || idx} className="hover:bg-amber-500/5">
                                      <TableCell className="font-mono text-xs text-muted-foreground">{l.date}</TableCell>
                                      <TableCell className="num font-bold text-amber-800">{l.vno || l.voucher || "GLD"}</TableCell>
                                      <TableCell className="font-semibold text-foreground text-xs">{l.particulars}</TableCell>
                                      <TableCell className="num text-right font-black text-emerald-600">{l.credit ? `${Number(l.credit).toFixed(3)}g` : "—"}</TableCell>
                                      <TableCell className="num text-right font-black text-rose-600">{l.debit ? `${Number(l.debit).toFixed(3)}g` : "—"}</TableCell>
                                      <TableCell className="num text-right font-black text-amber-900 dark:text-amber-200">
                                        {rowBal.toFixed(3)}g
                                      </TableCell>
                                      <TableCell className="text-right">
                                        <Button
                                          size="icon"
                                          variant="ghost"
                                          className="size-7 text-destructive hover:bg-destructive/10 rounded-lg"
                                          onClick={() => handleDeleteGoldLedgerEntry(l)}
                                          title="Delete Fine Gold Entry"
                                        >
                                          <Trash2 className="size-3.5" />
                                        </Button>
                                      </TableCell>
                                    </TableRow>
                                  );
                                });
                              })()}
                            </TableBody>
                          </Table>
                        </div>
                      </TabsContent>

                      {/* 3. Cash & Bank Ledger Tab */}
                      <TabsContent value="cash-ledger" className="mt-4 space-y-3">
                        <div className="flex items-center justify-between">
                          <h4 className="font-extrabold text-sm text-emerald-950 dark:text-emerald-200 flex items-center gap-2">
                            <Wallet className="size-4 text-emerald-600" />
                            Cash & Bank Account Statement (Jama / Udhar)
                          </h4>
                          <Button
                            size="sm"
                            className="h-7 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl gap-1 shadow-xs"
                            onClick={() => setIsMoneyOpen(true)}
                          >
                            + Credit / Debit Money
                          </Button>
                        </div>

                        <div className="rounded-2xl border border-emerald-200/80 bg-card overflow-hidden text-xs shadow-xs max-h-[380px] overflow-y-auto scroll-smooth">
                          <Table>
                            <TableHeader className="bg-emerald-50 dark:bg-emerald-950 sticky top-0 z-10 text-[11px] font-extrabold text-muted-foreground uppercase shadow-2xs">
                              <TableRow>
                                <TableHead className="w-24 font-extrabold">DATE</TableHead>
                                <TableHead className="w-28 font-extrabold">VOUCHER #</TableHead>
                                <TableHead className="font-extrabold">PARTICULARS</TableHead>
                                <TableHead className="text-right font-extrabold text-emerald-700">JAMA (CREDIT ₹)</TableHead>
                                <TableHead className="text-right font-extrabold text-rose-700">UDHAR (DEBIT ₹)</TableHead>
                                <TableHead className="text-right font-extrabold">MONEY DUE (₹)</TableHead>
                                <TableHead className="text-right font-extrabold w-16">ACTION</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {(() => {
                                const moneyEntries = custLedgerEntries.filter(
                                  (l) => l.voucherType !== "Gold Metal Ledger" && !(l.particulars && l.particulars.toLowerCase().includes("fine gold"))
                                );
                                if (moneyEntries.length === 0) {
                                  return (
                                    <TableRow>
                                      <TableCell colSpan={7} className="py-8 text-center text-xs text-muted-foreground">
                                        No cash/bank ledger entries recorded yet for {selectedCustomer.name}.
                                      </TableCell>
                                    </TableRow>
                                  );
                                }

                                const chronological = [...moneyEntries].sort((a, b) => {
                                  const timeA = new Date(a.createdAt || a.date).getTime() || 0;
                                  const timeB = new Date(b.createdAt || b.date).getTime() || 0;
                                  return timeA - timeB;
                                });

                                let runningBal = 0;
                                const balanceMap = new Map<string, number>();
                                chronological.forEach((e) => {
                                  runningBal += Number(e.debit || 0) - Number(e.credit || 0);
                                  const key = String(e._id || e.vno || e.voucher);
                                  balanceMap.set(key, runningBal);
                                });

                                return moneyEntries.map((l: any, idx: number) => {
                                  const key = String(l._id || l.vno || l.voucher);
                                  const rowBal = balanceMap.has(key) ? balanceMap.get(key)! : Number(l.balance || 0);

                                  return (
                                    <TableRow key={l._id || idx} className="hover:bg-emerald-500/5">
                                      <TableCell className="font-mono text-xs text-muted-foreground">{l.date}</TableCell>
                                      <TableCell className="num font-bold text-emerald-800">{l.vno || l.voucher || "CSH"}</TableCell>
                                      <TableCell className="font-semibold text-foreground text-xs">{l.particulars}</TableCell>
                                      <TableCell className="num text-right font-black text-emerald-600">{l.credit ? inr(l.credit) : "—"}</TableCell>
                                      <TableCell className="num text-right font-black text-rose-600">{l.debit ? inr(l.debit) : "—"}</TableCell>
                                      <TableCell className="num text-right font-black text-foreground">{inr(rowBal)}</TableCell>
                                      <TableCell className="text-right">
                                        <Button
                                          size="icon"
                                          variant="ghost"
                                          className="size-7 text-destructive hover:bg-destructive/10 rounded-lg"
                                          onClick={() => handleDeleteMoneyLedgerEntry(l)}
                                          title="Delete Money Entry"
                                        >
                                          <Trash2 className="size-3.5" />
                                        </Button>
                                      </TableCell>
                                    </TableRow>
                                  );
                                });
                              })()}
                            </TableBody>
                          </Table>
                        </div>
                      </TabsContent>
                    </Tabs>
                  </div>
                );
              })()}
            </div>

            <DialogFooter className="border-t border-border pt-3">
              <Button variant="outline" onClick={() => setIsProfileOpen(false)}>
                Close
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* --- ADD CUSTOMER MODAL FORM --- */}
      <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
        <DialogContent className="sm:max-w-2xl border-amber-200/60 shadow-2xl max-h-[90vh] overflow-y-auto">
          <form onSubmit={handleSaveCustomer}>
            <DialogHeader className="border-b border-border pb-3">
              <DialogTitle className="flex items-center gap-2 text-base font-bold">
                <div className="flex size-8 items-center justify-center rounded-lg bg-amber-600 text-white shadow-xs">
                  <Users className="size-4" />
                </div>
                Create Customer Profile & Account
              </DialogTitle>
              <DialogDescription className="text-xs">
                Register customer firm details, contact info, registered address, and PAN details.
              </DialogDescription>
            </DialogHeader>

            <div className="grid gap-4 py-4 text-xs">
              <div className="rounded-lg border border-border/80 bg-muted/20 p-3.5 space-y-3">
                <p className="text-[11px] font-bold uppercase tracking-wider text-amber-900 dark:text-amber-300">1. Business & Contact Information</p>

                <div className="grid grid-cols-2 gap-3">
                  <div className="grid gap-1.5 col-span-2 sm:col-span-1">
                    <Label htmlFor="cust-name" className="font-semibold">
                      Customer / Shop Name <span className="text-amber-500 font-bold">*</span>
                    </Label>
                    <Input
                      id="cust-name"
                      placeholder="e.g. Royal Jewellers & Artisans"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                    />
                  </div>

                  <div className="grid gap-1.5 col-span-2 sm:col-span-1">
                    <Label htmlFor="cust-cp" className="font-semibold">Contact Person Name</Label>
                    <Input
                      id="cust-cp"
                      placeholder="e.g. Rajesh Mehta (Owner)"
                      value={contactPerson}
                      onChange={(e) => setContactPerson(e.target.value)}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="grid gap-1.5">
                    <Label htmlFor="cust-phone" className="font-semibold">Phone / Mobile Number</Label>
                    <Input
                      id="cust-phone"
                      placeholder="9826049083"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                    />
                  </div>

                  <div className="grid gap-1.5">
                    <Label htmlFor="cust-email" className="font-semibold">Email Address</Label>
                    <Input
                      id="cust-email"
                      type="email"
                      placeholder="rajesh@royaljewellers.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </div>
                </div>
              </div>

              <div className="rounded-lg border border-border/80 bg-muted/20 p-3.5 space-y-3">
                <p className="text-[11px] font-bold uppercase tracking-wider text-amber-900 dark:text-amber-300">2. Registered Address & Taxes</p>

                <div className="grid grid-cols-2 gap-3">
                  <div className="grid gap-1.5">
                    <Label htmlFor="cust-city" className="font-semibold">
                      City <span className="text-amber-500 font-bold">*</span>
                    </Label>
                    <Input
                      id="cust-city"
                      placeholder="e.g. Ahmedabad"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      required
                    />
                  </div>

                  <div className="grid gap-1.5">
                    <Label htmlFor="cust-state" className="font-semibold">State</Label>
                    <Input
                      id="cust-state"
                      placeholder="Gujarat"
                      value={state}
                      onChange={(e) => setState(e.target.value)}
                    />
                  </div>
                </div>

                <div className="grid gap-1.5">
                  <Label htmlFor="cust-addr" className="font-semibold">Registered Address</Label>
                  <Input
                    id="cust-addr"
                    placeholder="e.g. 102 Zaveri Bazar, CG Road, Ahmedabad 380009"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                  />
                </div>

                <div className="grid gap-1.5">
                  <Label htmlFor="cust-pan" className="font-semibold">PAN Card Number</Label>
                  <Input
                    id="cust-pan"
                    placeholder="ABCDE1234F"
                    value={pan}
                    onChange={(e) => setPan(e.target.value)}
                  />
                </div>
              </div>

              <div className="rounded-lg border border-amber-200/80 bg-amber-50/40 dark:bg-amber-950/20 p-3.5 space-y-3">
                <p className="text-[11px] font-bold uppercase tracking-wider text-amber-900 dark:text-amber-300">3. Business Category & Notes</p>

                <div className="grid grid-cols-2 gap-3">
                  <div className="grid gap-1.5">
                    <Label className="font-semibold">Business Category</Label>
                    <Select value={type} onValueChange={setType}>
                      <SelectTrigger className="bg-background">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Retailer">Retailer Showroom</SelectItem>
                        <SelectItem value="Wholesaler">Wholesaler</SelectItem>
                        <SelectItem value="Dealer">Bullion Dealer</SelectItem>
                        <SelectItem value="Exporter">Exporter House</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="grid gap-1.5">
                    <Label className="font-semibold">Account Group</Label>
                    <Select value={group} onValueChange={setGroup}>
                      <SelectTrigger className="bg-background">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Gold Retailer">Gold Retailer</SelectItem>
                        <SelectItem value="Diamond Retailer">Diamond Retailer</SelectItem>
                        <SelectItem value="Bullion Dealer">Bullion Dealer</SelectItem>
                        <SelectItem value="Export House">Export House</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="grid gap-1.5">
                  <Label htmlFor="cust-notes" className="font-semibold">Profile Notes / Remarks</Label>
                  <Input
                    id="cust-notes"
                    placeholder="e.g. VIP wholesale buyer, net 15 days payment terms"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                  />
                </div>
              </div>
            </div>

            <DialogFooter className="border-t border-border pt-3">
              <Button type="button" variant="outline" onClick={() => setIsAddOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" className="gap-1.5 font-semibold bg-amber-600 hover:bg-amber-700 text-white shadow-xs">
                <Plus className="size-4" /> Save Customer Profile
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* --- EDIT CUSTOMER PROFILE MODAL FORM --- */}
      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent className="sm:max-w-2xl border-blue-200/50 shadow-2xl max-h-[90vh] overflow-y-auto">
          <form onSubmit={handleUpdateCustomer}>
            <DialogHeader className="border-b border-border pb-3">
              <DialogTitle className="flex items-center gap-2 text-base font-bold text-blue-700 dark:text-blue-400">
                <div className="flex size-8 items-center justify-center rounded-lg bg-blue-600 text-white shadow-xs">
                  <Edit className="size-4" />
                </div>
                Edit Customer Profile — {name}
              </DialogTitle>
              <DialogDescription className="text-xs">
                Update customer contact info, registered address, and PAN details.
              </DialogDescription>
            </DialogHeader>

            <div className="grid gap-4 py-4 text-xs">
              <div className="rounded-lg border border-border/80 bg-muted/20 p-3.5 space-y-3">
                <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">General Firm Details</p>

                <div className="grid grid-cols-2 gap-3">
                  <div className="grid gap-1.5 col-span-2 sm:col-span-1">
                    <Label htmlFor="edit-name" className="font-semibold">
                      Customer / Shop Name <span className="text-amber-500 font-bold">*</span>
                    </Label>
                    <Input
                      id="edit-name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                    />
                  </div>

                  <div className="grid gap-1.5 col-span-2 sm:col-span-1">
                    <Label htmlFor="edit-cp" className="font-semibold">Contact Person Name</Label>
                    <Input
                      id="edit-cp"
                      value={contactPerson}
                      onChange={(e) => setContactPerson(e.target.value)}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="grid gap-1.5">
                    <Label htmlFor="edit-phone" className="font-semibold">Phone / Mobile Number</Label>
                    <Input
                      id="edit-phone"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                    />
                  </div>

                  <div className="grid gap-1.5">
                    <Label htmlFor="edit-email" className="font-semibold">Email Address</Label>
                    <Input
                      id="edit-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </div>
                </div>
              </div>

              <div className="rounded-lg border border-border/80 bg-muted/20 p-3.5 space-y-3">
                <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Location & Taxes</p>

                <div className="grid grid-cols-2 gap-3">
                  <div className="grid gap-1.5">
                    <Label htmlFor="edit-city" className="font-semibold">
                      City <span className="text-amber-500 font-bold">*</span>
                    </Label>
                    <Input
                      id="edit-city"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      required
                    />
                  </div>

                  <div className="grid gap-1.5">
                    <Label htmlFor="edit-state" className="font-semibold">State</Label>
                    <Input
                      id="edit-state"
                      value={state}
                      onChange={(e) => setState(e.target.value)}
                    />
                  </div>
                </div>

                <div className="grid gap-1.5">
                  <Label htmlFor="edit-addr" className="font-semibold">Registered Address</Label>
                  <Input
                    id="edit-addr"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                  />
                </div>

                <div className="grid gap-1.5">
                  <Label htmlFor="edit-pan" className="font-semibold">PAN Card Number</Label>
                  <Input
                    id="edit-pan"
                    value={pan}
                    onChange={(e) => setPan(e.target.value)}
                  />
                </div>
              </div>

              <div className="rounded-lg border border-blue-200/80 bg-blue-50/40 dark:bg-blue-950/20 p-3.5 space-y-3">
                <p className="text-[11px] font-bold uppercase tracking-wider text-blue-800 dark:text-blue-300">Category & Notes</p>

                <div className="grid grid-cols-2 gap-3">
                  <div className="grid gap-1.5">
                    <Label className="font-semibold">Business Category</Label>
                    <Select value={type} onValueChange={setType}>
                      <SelectTrigger className="bg-background">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Retailer">Retailer Showroom</SelectItem>
                        <SelectItem value="Wholesaler">Wholesaler</SelectItem>
                        <SelectItem value="Dealer">Bullion Dealer</SelectItem>
                        <SelectItem value="Exporter">Exporter House</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="grid gap-1.5">
                    <Label className="font-semibold">Account Group</Label>
                    <Select value={group} onValueChange={setGroup}>
                      <SelectTrigger className="bg-background">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Gold Retailer">Gold Retailer</SelectItem>
                        <SelectItem value="Diamond Retailer">Diamond Retailer</SelectItem>
                        <SelectItem value="Bullion Dealer">Bullion Dealer</SelectItem>
                        <SelectItem value="Export House">Export House</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="grid gap-1.5">
                  <Label htmlFor="edit-notes" className="font-semibold">Notes / Remarks</Label>
                  <Input
                    id="edit-notes"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                  />
                </div>
              </div>
            </div>

            <DialogFooter className="border-t border-border pt-3">
              <Button type="button" variant="outline" onClick={() => setIsEditOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" className="gap-1.5 font-semibold bg-blue-600 hover:bg-blue-700 text-white shadow-xs">
                <CheckCircle2 className="size-4" /> Save Profile Changes
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* --- RECORD STEP PAYMENT MODAL FORM --- */}
      {selectedCustomer && (
        <Dialog open={isPaymentOpen} onOpenChange={setIsPaymentOpen}>
          <DialogContent className="sm:max-w-lg border-emerald-200/50 shadow-2xl">
            <form onSubmit={handleRecordPayment}>
              <DialogHeader className="border-b border-border pb-3">
                <DialogTitle className="flex items-center gap-2 text-base font-bold text-emerald-700 dark:text-emerald-400">
                  <div className="flex size-8 items-center justify-center rounded-lg bg-emerald-600 text-white shadow-xs">
                    <DollarSign className="size-4" />
                  </div>
                  Record Step / Partial Payment
                </DialogTitle>
                <DialogDescription className="text-xs">
                  Record a payment received for <strong>{selectedCustomer.name}</strong>.
                </DialogDescription>
              </DialogHeader>

              <div className="grid gap-4 py-4 text-xs">
                <div className="rounded-xl border border-amber-300 bg-amber-50/80 dark:bg-amber-950/30 p-3.5 flex items-center justify-between">
                  <div>
                    <p className="text-[11px] font-bold text-amber-900 dark:text-amber-300 uppercase tracking-wider">Current Account Due</p>
                    <p className="text-xs text-muted-foreground">{selectedCustomer.code} · {selectedCustomer.city}</p>
                  </div>
                  <p className="num text-2xl font-black text-amber-700 dark:text-amber-400">{inr(selectedCustomer.outstanding)}</p>
                </div>

                <div className="rounded-lg border border-border/80 bg-muted/20 p-3.5 space-y-3">
                  {(() => {
                    const custInvoices = invoiceList.filter(
                      (inv) =>
                        (inv.party || inv.partyName || "").toLowerCase().trim() === selectedCustomer.name.toLowerCase().trim() ||
                        (inv.phone && selectedCustomer.phone && selectedCustomer.phone !== "—" && inv.phone.replace(/\D/g, "") === selectedCustomer.phone.replace(/\D/g, ""))
                    );
                    return (
                      <div className="grid gap-1.5">
                        <Label className="font-semibold text-foreground">Target Invoice / Account</Label>
                        <Select
                          value={selectedBillId}
                          onValueChange={(val) => {
                            setSelectedBillId(val);
                            if (val !== "ALL") {
                              const target = custInvoices.find((i) => (i._id || i.no || i.billNo) === val);
                              if (target) {
                                const due = target.balanceDue || Math.max(0, (target.total || 0) - ((target.cashAmount || 0) + (target.onlineAmount || 0)));
                                setPayAmount(String(due));
                              }
                            } else {
                              setPayAmount(String(selectedCustomer.outstanding || 0));
                            }
                          }}
                        >
                          <SelectTrigger className="bg-background">
                            <SelectValue placeholder="All Unpaid Bills / Account Due" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="ALL">All Unpaid Bills (Auto-Allocate Total Due)</SelectItem>
                            {custInvoices.map((inv: any) => {
                              const billNo = inv.no || inv.billNo || "INV";
                              const due = inv.balanceDue || Math.max(0, (inv.total || 0) - ((inv.cashAmount || 0) + (inv.onlineAmount || 0)));
                              return (
                                <SelectItem key={inv._id || billNo} value={inv._id || billNo}>
                                  {billNo} — Total: {inr(inv.total || 0)} (Due: {inr(due)})
                                </SelectItem>
                              );
                            })}
                          </SelectContent>
                        </Select>
                      </div>
                    );
                  })()}

                  <div className="grid grid-cols-2 gap-3">
                    <div className="grid gap-1.5">
                      <Label htmlFor="pay-date" className="font-semibold text-foreground">
                        Step Payment Date <span className="text-amber-500 font-bold">*</span>
                      </Label>
                      <Input
                        id="pay-date"
                        type="date"
                        value={payDate}
                        onChange={(e) => setPayDate(e.target.value)}
                        className="font-mono text-xs font-bold"
                        required
                      />
                    </div>

                    <div className="grid gap-1.5">
                      <Label htmlFor="pay-amt" className="font-semibold text-foreground">
                        Amount Received (₹) <span className="text-amber-500 font-bold">*</span>
                      </Label>
                      <Input
                        id="pay-amt"
                        type="number"
                        placeholder={`Max ${selectedCustomer.outstanding}`}
                        value={payAmount}
                        onChange={(e) => setPayAmount(e.target.value)}
                        className="font-mono font-bold text-emerald-700 text-base"
                        required
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="grid gap-1.5">
                      <Label className="font-semibold">Payment Mode</Label>
                      <Select value={payMode} onValueChange={setPayMode}>
                        <SelectTrigger className="bg-background">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="RTGS / NEFT">RTGS / NEFT</SelectItem>
                          <SelectItem value="UPI / Online">UPI / Online</SelectItem>
                          <SelectItem value="Cheque">Cheque</SelectItem>
                          <SelectItem value="Cash">Cash</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="grid gap-1.5">
                      <Label htmlFor="pay-ref" className="font-semibold">UTR / Cheque Ref No.</Label>
                      <Input
                        id="pay-ref"
                        placeholder="e.g. UTR-8819023"
                        value={payRef}
                        onChange={(e) => setPayRef(e.target.value)}
                        className="font-mono"
                      />
                    </div>
                  </div>

                  <div className="grid gap-1.5">
                    <Label htmlFor="pay-notes" className="font-semibold">Transaction Remarks / Ref #</Label>
                    <Input
                      id="pay-notes"
                      placeholder="e.g. Part payment against Invoice INV-26-2201"
                      value={payNotes}
                      onChange={(e) => setPayNotes(e.target.value)}
                    />
                  </div>
                </div>
              </div>

              <DialogFooter className="border-t border-border pt-3">
                <Button type="button" variant="outline" onClick={() => setIsPaymentOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold gap-1.5 shadow-xs">
                  <Receipt className="size-4" />
                  Confirm & Post Payment Receipt
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      )}

      {/* --- PAYMENT REMINDER MODAL DIALOG --- */}
      {selectedCustomer && (
        <Dialog open={isReminderOpen} onOpenChange={setIsReminderOpen}>
          <DialogContent className="sm:max-w-xl border-amber-300/80 shadow-2xl rounded-2xl">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-base font-extrabold text-amber-900 dark:text-amber-200">
                <Bell className="size-5 text-amber-600 animate-pulse" />
                Send Payment Due Reminder
              </DialogTitle>
              <DialogDescription className="text-xs">
                Send an official B2B payment reminder to <strong className="text-foreground">{selectedCustomer.name}</strong>.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3.5 py-3 text-xs">
              <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 flex justify-between items-center font-bold">
                <span className="text-amber-900 dark:text-amber-200 text-xs">Current Outstanding Balance:</span>
                <span className="num text-lg font-black text-amber-900 dark:text-amber-100">{inr(selectedCustomer.outstanding || 0)}</span>
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="reminder-phone" className="font-bold text-foreground">WhatsApp Mobile Number</Label>
                <Input
                  id="reminder-phone"
                  placeholder="e.g. 98250 12345"
                  value={reminderPhone}
                  onChange={(e) => setReminderPhone(e.target.value)}
                  className="font-mono text-xs font-bold"
                />
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="reminder-text" className="font-bold text-foreground">Reminder Message Template</Label>
                <textarea
                  id="reminder-text"
                  rows={5}
                  value={reminderMessage}
                  onChange={(e) => setReminderMessage(e.target.value)}
                  className="bg-background text-xs rounded-xl p-3 border border-input font-medium focus:outline-none focus:ring-2 focus:ring-amber-500/50 leading-relaxed resize-none custom-scrollbar"
                />
              </div>

              <div className="text-[11px] text-muted-foreground italic flex items-center gap-1.5">
                <MessageSquare className="size-3.5 text-emerald-600 shrink-0" />
                <span>Tip: You can edit the phone number or message template above before sending!</span>
              </div>
            </div>

            <DialogFooter className="flex flex-col sm:flex-row items-center justify-between gap-2.5 border-t border-border pt-3.5 mt-1">
              <Button type="button" variant="outline" size="sm" className="w-full sm:w-auto shrink-0" onClick={() => setIsReminderOpen(false)}>
                Cancel
              </Button>
              <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 w-full sm:w-auto justify-end">
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  className="gap-1.5 font-semibold text-xs whitespace-nowrap shrink-0"
                  onClick={handleSendLogReminderOnly}
                >
                  <Bell className="size-3.5 text-amber-600 shrink-0" /> Log Reminder Only
                </Button>
                {getWhatsAppUrls().webUrl ? (
                  <>
                    <a
                      href={getWhatsAppUrls().webUrl}
                      target="_blank"
                      rel="noreferrer"
                      onClick={() => {
                        createNotificationApi({
                          title: "Payment Reminder Sent",
                          message: `Payment reminder of ${inr(selectedCustomer?.outstanding || 0)} sent to ${selectedCustomer?.name} via WhatsApp Web.`,
                          type: "Reminder",
                          date: "Just now",
                        });
                        toast.success(`WhatsApp Web chat opened for ${selectedCustomer?.name}!`);
                        setIsReminderOpen(false);
                      }}
                      className="inline-flex items-center justify-center h-9 px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white font-bold text-xs gap-1.5 shadow-xs whitespace-nowrap shrink-0 transition-colors"
                    >
                      <MessageSquare className="size-3.5 shrink-0" /> Direct WhatsApp Web
                    </a>
                    <a
                      href={getWhatsAppUrls().appUrl}
                      target="_blank"
                      rel="noreferrer"
                      onClick={() => {
                        createNotificationApi({
                          title: "Payment Reminder Sent",
                          message: `Payment reminder of ${inr(selectedCustomer?.outstanding || 0)} sent to ${selectedCustomer?.name} via WhatsApp App.`,
                          type: "Reminder",
                          date: "Just now",
                        });
                        toast.success(`WhatsApp App opened for ${selectedCustomer?.name}!`);
                        setIsReminderOpen(false);
                      }}
                      className="inline-flex items-center justify-center h-9 px-3 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 active:bg-emerald-500/30 text-emerald-800 dark:text-emerald-200 border border-emerald-500/40 font-semibold text-xs whitespace-nowrap shrink-0 transition-colors"
                    >
                      <Smartphone className="size-3.5 shrink-0" /> Mobile App
                    </a>
                  </>
                ) : (
                  <Button
                    type="button"
                    size="sm"
                    className="gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-xs whitespace-nowrap shrink-0"
                    onClick={() => handleSendWhatsAppReminder(false)}
                  >
                    <MessageSquare className="size-3.5 shrink-0" /> Send via WhatsApp
                  </Button>
                )}
              </div>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* --- STEPS HISTORY MODAL DIALOG --- */}
      {selectedInvoiceSteps && (
        <Dialog open={isStepsOpen} onOpenChange={setIsStepsOpen}>
          <DialogContent className="sm:max-w-lg border-amber-300/80 shadow-2xl rounded-2xl">
            <DialogHeader className="border-b border-border pb-3">
              <DialogTitle className="flex items-center gap-2 text-base font-extrabold text-foreground">
                <Clock className="size-5 text-amber-600" />
                Payment Steps History — {selectedInvoiceSteps.no || selectedInvoiceSteps.billNo}
              </DialogTitle>
              <DialogDescription className="text-xs">
                Detailed step-by-step payment collections for bill total <strong>{inr(selectedInvoiceSteps.total || 0)}</strong>.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3 py-3 text-xs">
              <div className="grid grid-cols-3 gap-2 p-3 rounded-xl bg-muted/40 border border-border text-center">
                <div>
                  <span className="text-[10px] text-muted-foreground block font-bold uppercase">Total Bill</span>
                  <span className="font-extrabold text-foreground">{inr(selectedInvoiceSteps.total || 0)}</span>
                </div>
                <div>
                  <span className="text-[10px] text-muted-foreground block font-bold uppercase">Total Paid</span>
                  <span className="font-extrabold text-emerald-600">{inr((selectedInvoiceSteps.cashAmount || 0) + (selectedInvoiceSteps.onlineAmount || 0))}</span>
                </div>
                <div>
                  <span className="text-[10px] text-muted-foreground block font-bold uppercase">Balance Due</span>
                  <span className="font-extrabold text-rose-600">{inr(selectedInvoiceSteps.balanceDue || 0)}</span>
                </div>
              </div>

              <div className="rounded-xl border border-border overflow-hidden">
                <Table>
                  <TableHeader className="bg-muted/50">
                    <TableRow>
                      <TableHead className="font-bold">Step #</TableHead>
                      <TableHead className="font-bold">Payment Date</TableHead>
                      <TableHead className="font-bold">Mode</TableHead>
                      <TableHead className="text-right font-bold">Amount Paid</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(!selectedInvoiceSteps.payments || selectedInvoiceSteps.payments.length === 0) &&
                    (selectedInvoiceSteps.cashAmount || 0) + (selectedInvoiceSteps.onlineAmount || 0) <= 0 ? (
                      <TableRow>
                        <TableCell colSpan={4} className="py-6 text-center text-muted-foreground">
                          No step payments recorded yet for this invoice.
                        </TableCell>
                      </TableRow>
                    ) : (
                      <>
                        {selectedInvoiceSteps.payments && selectedInvoiceSteps.payments.length > 0 ? (
                          selectedInvoiceSteps.payments.map((p: any, idx: number) => (
                            <TableRow key={idx}>
                              <TableCell className="num font-bold text-amber-700">Step {idx + 1}</TableCell>
                              <TableCell className="font-mono text-xs">{p.date || selectedInvoiceSteps.date}</TableCell>
                              <TableCell className="font-semibold">
                                {p.mode || "Cash"}
                                {p.ref ? <span className="font-mono text-[10px] text-muted-foreground block">Ref: {p.ref}</span> : null}
                                {p.notes ? <span className="text-[10px] italic text-muted-foreground block">{p.notes}</span> : null}
                              </TableCell>
                              <TableCell className="num text-right font-extrabold text-emerald-600">{inr(p.amount || 0)}</TableCell>
                            </TableRow>
                          ))
                        ) : (
                          <TableRow>
                            <TableCell className="num font-bold text-amber-700">Step 1</TableCell>
                            <TableCell className="font-mono text-xs">{selectedInvoiceSteps.date}</TableCell>
                            <TableCell className="font-semibold">
                              {selectedInvoiceSteps.cashAmount > 0 && selectedInvoiceSteps.onlineAmount > 0
                                ? "Cash + Online"
                                : selectedInvoiceSteps.cashAmount > 0
                                ? "Cash"
                                : selectedInvoiceSteps.onlineType || "Online"}
                            </TableCell>
                            <TableCell className="num text-right font-extrabold text-emerald-600">
                              {inr((selectedInvoiceSteps.cashAmount || 0) + (selectedInvoiceSteps.onlineAmount || 0))}
                            </TableCell>
                          </TableRow>
                        )}
                      </>
                    )}
                  </TableBody>
                </Table>
              </div>
            </div>

            <DialogFooter className="border-t border-border pt-3">
              <Button variant="outline" size="sm" onClick={() => setIsStepsOpen(false)}>
                Close
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* --- CREDIT / DEBIT FINE GOLD METAL DIALOG --- */}
      {selectedCustomer && (
        <Dialog open={isMetalOpen} onOpenChange={setIsMetalOpen}>
          <DialogContent className="sm:max-w-lg border-amber-300/80 shadow-2xl rounded-2xl">
            <form onSubmit={handleSaveMetalEntry}>
              <DialogHeader className="border-b border-border pb-3">
                <DialogTitle className="flex items-center gap-2 text-base font-extrabold text-amber-900 dark:text-amber-200">
                  <Sparkles className="size-5 text-amber-600" />
                  Fine Gold Metal Entry — Jama / Udhar
                </DialogTitle>
                <DialogDescription className="text-xs">
                  Record fine gold metal credit or debit for B2B Retailer <strong>{selectedCustomer.name}</strong>.
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-3 py-3 text-xs">
                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-300 flex justify-between items-center">
                  <div>
                    <span className="text-[10px] text-amber-900 dark:text-amber-300 uppercase font-extrabold block">Current Fine Gold Balance</span>
                    <span className="text-xs text-muted-foreground">B2B Account Khatta</span>
                  </div>
                  <span className="num text-xl font-black text-amber-900 dark:text-amber-100">
                    {(() => {
                      const modalGoldEntries = ledgerList.filter(
                        (l) =>
                          (l.party || l.account || "").toLowerCase().trim() === (selectedCustomer?.name || "").toLowerCase().trim() &&
                          (l.voucherType === "Gold Metal Ledger" || (l.particulars && l.particulars.toLowerCase().includes("gold")))
                      );
                      const currentGoldDisplay = modalGoldEntries.length > 0
                        ? modalGoldEntries.reduce((s, l) => s + Number(l.debit || 0) - Number(l.credit || 0), 0)
                        : (selectedCustomer?.goldBalance || 0);
                      return currentGoldDisplay.toFixed(3);
                    })()} gms
                  </span>
                </div>

                <div className="grid gap-1.5">
                  <Label className="font-bold text-foreground">Transaction Type</Label>
                  <Select value={metalType} onValueChange={setMetalType}>
                    <SelectTrigger className="bg-background font-bold text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Jama (Credit Gold Received)" className="text-emerald-700 font-bold">
                        Jama (Credit — Fine Gold Received from Retailer)
                      </SelectItem>
                      <SelectItem value="Udhar (Debit Gold Issued)" className="text-rose-700 font-bold">
                        Udhar (Debit — Fine Gold Issued to Retailer)
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="grid gap-1.5">
                    <Label htmlFor="gross-wt" className="font-bold text-foreground">Gross Weight (gms) *</Label>
                    <Input
                      id="gross-wt"
                      type="number"
                      step="0.001"
                      placeholder="e.g. 50.250"
                      value={grossWeight}
                      onChange={(e) => setGrossWeight(e.target.value)}
                      className="font-mono text-xs font-bold"
                      required
                    />
                  </div>

                  <div className="grid gap-1.5">
                    <Label htmlFor="purity" className="font-bold text-foreground">Purity / Touch (%) *</Label>
                    <Input
                      id="purity"
                      type="number"
                      step="0.01"
                      placeholder="e.g. 99.90"
                      value={purity}
                      onChange={(e) => setPurity(e.target.value)}
                      className="font-mono text-xs font-bold"
                      required
                    />
                  </div>
                </div>

                {grossWeight && (
                  <div className="p-2.5 rounded-xl bg-muted/50 border border-border flex justify-between items-center text-xs font-bold">
                    <span className="text-muted-foreground">Calculated Net Fine Gold Weight:</span>
                    <span className="num font-black text-amber-700 dark:text-amber-300 text-sm">
                      {((Number(grossWeight) * (Number(purity) || 100)) / 100).toFixed(3)} gms
                    </span>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div className="grid gap-1.5">
                    <Label htmlFor="metal-date" className="font-bold text-foreground">Transaction Date *</Label>
                    <Input
                      id="metal-date"
                      type="date"
                      value={metalDate}
                      onChange={(e) => setMetalDate(e.target.value)}
                      className="font-mono text-xs font-bold"
                      required
                    />
                  </div>

                  <div className="grid gap-1.5">
                    <Label htmlFor="metal-notes" className="font-bold text-foreground">Reference / Remarks</Label>
                    <Input
                      id="metal-notes"
                      placeholder="e.g. Old Gold Melting 99.9"
                      value={metalNotes}
                      onChange={(e) => setMetalNotes(e.target.value)}
                      className="text-xs"
                    />
                  </div>
                </div>
              </div>

              <DialogFooter className="border-t border-border pt-3">
                <Button type="button" variant="outline" size="sm" onClick={() => setIsMetalOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" size="sm" className="bg-amber-600 hover:bg-amber-700 text-white font-bold gap-1 shadow-xs">
                  <CheckCircle2 className="size-3.5" /> Save Fine Gold Entry
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      )}

      {/* --- CREDIT / DEBIT MONEY DIALOG --- */}
      {selectedCustomer && (
        <Dialog open={isMoneyOpen} onOpenChange={setIsMoneyOpen}>
          <DialogContent className="sm:max-w-lg border-emerald-300/80 shadow-2xl rounded-2xl">
            <form onSubmit={handleSaveMoneyEntry}>
              <DialogHeader className="border-b border-border pb-3">
                <DialogTitle className="flex items-center gap-2 text-base font-extrabold text-emerald-900 dark:text-emerald-200">
                  <DollarSign className="size-5 text-emerald-600" />
                  Cash & Bank Money Entry — Jama / Udhar
                </DialogTitle>
                <DialogDescription className="text-xs">
                  Record money credit (jama) or debit (udhar) for B2B Retailer <strong>{selectedCustomer.name}</strong>.
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-3 py-3 text-xs">
                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-300 flex justify-between items-center">
                  <div>
                    <span className="text-[10px] text-emerald-900 dark:text-emerald-300 uppercase font-extrabold block">Current Money Balance Due</span>
                    <span className="text-xs text-muted-foreground">Money Outstanding Account</span>
                  </div>
                  <span className="num text-xl font-black text-emerald-700 dark:text-emerald-300">
                    {inr(selectedCustomer.outstanding || 0)}
                  </span>
                </div>

                <div className="grid gap-1.5">
                  <Label className="font-bold text-foreground">Transaction Type</Label>
                  <Select value={moneyType} onValueChange={setMoneyType}>
                    <SelectTrigger className="bg-background font-bold text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Jama (Credit Payment Received)" className="text-emerald-700 font-bold">
                        Jama (Credit — Cash / Bank Received from Retailer)
                      </SelectItem>
                      <SelectItem value="Udhar (Debit Charge Issued)" className="text-rose-700 font-bold">
                        Udhar (Debit — Charge / Manual Due to Retailer)
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="grid gap-1.5">
                    <Label htmlFor="money-amt" className="font-bold text-foreground">Amount (₹) *</Label>
                    <Input
                      id="money-amt"
                      type="number"
                      placeholder="e.g. 50000"
                      value={moneyAmount}
                      onChange={(e) => setMoneyAmount(e.target.value)}
                      className="font-mono text-xs font-bold text-emerald-700"
                      required
                    />
                  </div>

                  <div className="grid gap-1.5">
                    <Label className="font-bold text-foreground">Payment Mode</Label>
                    <Select value={moneyMode} onValueChange={setMoneyMode}>
                      <SelectTrigger className="bg-background text-xs font-semibold">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="RTGS / NEFT">RTGS / NEFT</SelectItem>
                        <SelectItem value="UPI / Online">UPI / Online</SelectItem>
                        <SelectItem value="Cheque">Cheque</SelectItem>
                        <SelectItem value="Cash">Cash</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="grid gap-1.5">
                    <Label htmlFor="money-date" className="font-bold text-foreground">Transaction Date *</Label>
                    <Input
                      id="money-date"
                      type="date"
                      value={moneyDate}
                      onChange={(e) => setMoneyDate(e.target.value)}
                      className="font-mono text-xs font-bold"
                      required
                    />
                  </div>

                  <div className="grid gap-1.5">
                    <Label htmlFor="money-ref" className="font-bold text-foreground">UTR / Cheque Ref No.</Label>
                    <Input
                      id="money-ref"
                      placeholder="e.g. UTR-998102"
                      value={moneyRef}
                      onChange={(e) => setMoneyRef(e.target.value)}
                      className="font-mono text-xs"
                    />
                  </div>
                </div>

                <div className="grid gap-1.5">
                  <Label htmlFor="money-notes" className="font-bold text-foreground">Remarks / Particulars</Label>
                  <Input
                    id="money-notes"
                    placeholder="e.g. Advance cash deposit against order"
                    value={moneyNotes}
                    onChange={(e) => setMoneyNotes(e.target.value)}
                    className="text-xs"
                  />
                </div>
              </div>

              <DialogFooter className="border-t border-border pt-3">
                <Button type="button" variant="outline" size="sm" onClick={() => setIsMoneyOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" size="sm" className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold gap-1 shadow-xs">
                  <CheckCircle2 className="size-3.5" /> Save Money Entry
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
