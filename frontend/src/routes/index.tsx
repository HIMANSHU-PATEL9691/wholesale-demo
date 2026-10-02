import React, { useState, useEffect, useMemo, useCallback } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import {
  Calendar as CalendarIcon,
  RefreshCw,
  FileText,
  Boxes,
  UserCheck,
  ShoppingCart,
  Truck,
  Users,
  Landmark,
  Receipt,
  BarChart3,
  Bell,
  ArrowUpRight,
  ArrowDownLeft,
  ChevronRight,
  Sparkles,
  Coins,
  Scale,
  Search,
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  ShieldCheck,
  Zap,
} from "lucide-react";

import {
  getInvoicesApi,
  getPurchaseOrdersApi,
  getLedgerEntriesApi,
  getKarigarsApi,
  getCustomersApi,
  getKarigarVouchersApi,
  getLotsApi,
  getSuppliersApi,
} from "@/lib/api";
import { inr, grams } from "@/lib/erp-data";
import { Button } from "@/components/ui/button";

export function Dashboard() {
  const navigate = useNavigate();

  // Selected date for daily entries inspection (default: today)
  const todayStr = useMemo(() => new Date().toISOString().split("T")[0] || "", []);
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);

  // User session
  const sessionStr = typeof window !== "undefined" ? localStorage.getItem("aurum_user") : null;
  const user = sessionStr ? JSON.parse(sessionStr) : null;
  const userName = user?.name || "Rakesh Mehta";

  // Data states
  const [loading, setLoading] = useState(true);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [purchases, setPurchases] = useState<any[]>([]);
  const [ledgerEntries, setLedgerEntries] = useState<any[]>([]);
  const [karigarVouchers, setKarigarVouchers] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [karigars, setKarigars] = useState<any[]>([]);
  const [lots, setLots] = useState<any[]>([]);
  const [suppliers, setSuppliers] = useState<any[]>([]);

  // Search & Filter states for Customer, Karigar & Supplier Gold Hub
  const [customerSearch, setCustomerSearch] = useState("");
  const [customerTab, setCustomerTab] = useState<"ALL" | "PENDING" | "DENA">("ALL");
  const [karigarSearch, setKarigarSearch] = useState("");
  const [karigarTab, setKarigarTab] = useState<"ALL" | "PENDING" | "DENA">("ALL");
  const [supplierSearch, setSupplierSearch] = useState("");
  const [supplierTab, setSupplierTab] = useState<"ALL" | "PENDING" | "DENA">("ALL");
  const [activeGoldHubTab, setActiveGoldHubTab] = useState<"ALL" | "CUSTOMERS" | "KARIGARS" | "SUPPLIERS">("ALL");

  // Fetch data
  const refreshData = useCallback(async () => {
    setLoading(true);
    try {
      const [inv, pur, led, kv, cust, kar, lt, sup] = await Promise.all([
        getInvoicesApi(),
        getPurchaseOrdersApi(),
        getLedgerEntriesApi(),
        getKarigarVouchersApi(),
        getCustomersApi(),
        getKarigarsApi(),
        getLotsApi(),
        getSuppliersApi(),
      ]);

      setInvoices(inv || []);
      setPurchases(pur || []);
      setLedgerEntries(led || []);
      setKarigarVouchers(kv || []);
      setCustomers(cust || []);
      setKarigars(kar || []);
      setLots(lt || []);
      setSuppliers(sup || []);
      toast.success("Dashboard data synced live with database");
    } catch (err) {
      console.error("Error refreshing dashboard data:", err);
      toast.error("Failed to refresh live data");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshData();
  }, [refreshData]);

  // Karigar Detailed Gold Stats (Total Diya, Total Lena Hai, Total Aaya, Total Dena Hai)
  const karigarGoldStats = useMemo(() => {
    let totalGoldLenaHai = 0;
    let totalGoldDenaHai = 0;
    let totalCashDena = 0;

    const list = karigars.map((k) => {
      const kId = String(k._id || "");
      const kName = (k.name || "").toLowerCase().trim();

      const kIssueVouchers = karigarVouchers.filter(
        (v) =>
          (v.voucherType === "ISSUE" || v.type === "ISSUE") &&
          (String(v.karigarId) === kId || (v.karigarName || "").toLowerCase().trim() === kName)
      );
      const kRecvVouchers = karigarVouchers.filter(
        (v) =>
          (v.voucherType === "RECEIVE" || v.type === "RECEIVE") &&
          (String(v.karigarId) === kId || (v.karigarName || "").toLowerCase().trim() === kName)
      );

      const voucherIssueFine = kIssueVouchers.reduce((s, v) => {
        const itemSum = (v.items || []).reduce(
          (itS: number, it: any) =>
            itS + Number(it.fineGold || (Number(it.netWeight || 0) * (Number(it.tunch || 91.6) / 100))),
          0
        );
        return s + (itemSum > 0 ? itemSum : Number(v.totalFineGold || v.pureWeightGrams || v.netWeight || 0));
      }, 0);

      const voucherRecvFine = kRecvVouchers.reduce((s, v) => {
        const itemSum = (v.items || []).reduce(
          (itS: number, it: any) =>
            itS + Number(it.fineGold || (Number(it.netWeight || 0) * (Number(it.tunch || 91.6) / 100))),
          0
        );
        return s + (itemSum > 0 ? itemSum : Number(v.totalFineGold || v.pureWeightGrams || v.netWeight || 0));
      }, 0);

      const issued = Math.max(Number(k.goldIssued || 0), voucherIssueFine);
      const returned = Math.max(Number(k.goldReturned || 0), voucherRecvFine);
      const openingFine = Number(k.openingFineGold || 0);

      // Live Fine Balance:
      // +ve means Karigar owes Shop gold (Lena Hai: Karigar ke paas sona baki hai)
      // -ve means Shop owes Karigar gold (Dena Hai: Karigar ne extra sona jama karwaya)
      const netGoldDue = Number((openingFine + (issued - returned)).toFixed(3));
      const cashBal = Number(k.cashKhataBalance ?? k.cashBalance ?? 0);
      const jobMat = Number(k.jobMaterialBalance || 0);

      if (netGoldDue > 0) {
        totalGoldLenaHai += netGoldDue;
      } else if (netGoldDue < 0) {
        totalGoldDenaHai += Math.abs(netGoldDue);
      }

      if (cashBal < 0) {
        totalCashDena += Math.abs(cashBal);
      }

      return {
        ...k,
        issued,
        returned,
        fineBal: netGoldDue,
        jobMat,
        netGoldDue,
        cashBal,
      };
    });

    const totalGoldDiya = list.reduce((sum, k) => sum + k.issued, 0);
    const totalGoldWapasAaya = list.reduce((sum, k) => sum + k.returned, 0);

    return {
      totalGoldDiya,
      totalGoldWapasAaya,
      totalGoldLenaHai,
      totalGoldDenaHai,
      totalCashDena,
      list,
    };
  }, [karigars, karigarVouchers]);

  // Customer Detailed Gold Stats (Total Diya, Total Lena Hai, Total Aaya, Total Dena Hai)
  const customerGoldStats = useMemo(() => {
    let totalGoldLenaHai = 0;
    let totalGoldDenaHai = 0;

    const list = customers.map((c) => {
      const cId = String(c._id || "");
      const cName = (c.name || "").toLowerCase().trim();

      const cEntries = ledgerEntries.filter(
        (e) =>
          !e.isCancelled &&
          !e.isReversed &&
          (String(e.partyId) === cId || (e.party || "").toLowerCase().trim() === cName)
      );

      const cInvoices = invoices.filter(
        (inv) =>
          !inv.isCancelled &&
          (String(inv.partyId) === cId || (inv.party || inv.partyName || "").toLowerCase().trim() === cName)
      );

      const ledgerGoldDebit = cEntries.reduce((s, e) => s + Number(e.goldDebit || 0), 0);
      const ledgerGoldCredit = cEntries.reduce((s, e) => s + Number(e.goldCredit || 0), 0);

      const openingGold = Number(c.openingGoldFine || c.openingGoldBalance || c.goldFineOpening || 0);
      const openingGoldType = c.openingGoldType || c.goldFineType || (openingGold >= 0 ? "Dr" : "Cr");
      const signedOpeningGold = openingGoldType === "Cr" ? -Math.abs(openingGold) : Math.abs(openingGold);

      // Customer pure metal balance (Dr = Lena, Cr = Dena)
      // Note: Finished jewellery sold via cash invoice is recorded in Cash Khata, not metal balance
      const gBal = Number(
        (c.goldBalance !== undefined && c.goldBalance !== null
          ? Number(c.goldBalance)
          : signedOpeningGold + (ledgerGoldDebit - ledgerGoldCredit)
        ).toFixed(3)
      );

      const issued = Number((ledgerGoldDebit + Number(c.totalGoldIssued || 0)).toFixed(3));
      const received = Number((ledgerGoldCredit + Number(c.totalGoldReceived || 0)).toFixed(3));

      // Live Cash Dues from DB + Unpaid Invoices
      const invoiceCashDue = cInvoices.reduce(
        (s, inv) =>
          s +
          (inv.balanceDue !== undefined && inv.balanceDue !== null
            ? Number(inv.balanceDue)
            : Math.max(0, Number(inv.total || inv.taxable || 0) - (Number(inv.cashAmount || 0) + Number(inv.onlineAmount || 0)))),
        0
      );
      const cashBal = Math.max(Number(c.outstanding ?? c.balance ?? 0), invoiceCashDue);

      if (gBal > 0) {
        totalGoldLenaHai += gBal;
      } else if (gBal < 0) {
        totalGoldDenaHai += Math.abs(gBal);
      }

      return {
        ...c,
        issued,
        received,
        gBal,
        cashBal,
      };
    });

    const totalGoldDiya = list.reduce((sum, c) => sum + c.issued, 0);
    const totalGoldAaya = list.reduce((sum, c) => sum + c.received, 0);

    return {
      totalGoldDiya,
      totalGoldAaya,
      totalGoldLenaHai,
      totalGoldDenaHai,
      list,
    };
  }, [customers, ledgerEntries, invoices]);

  // Supplier Detailed Bullion & Metal Stats
  const supplierGoldStats = useMemo(() => {
    let totalGoldDiya = 0;
    let totalGoldAaya = 0;
    let totalGoldLenaHai = 0;
    let totalGoldDenaHai = 0;
    let totalCashDena = 0;
    let totalCashLena = 0;

    const list = suppliers.map((s) => {
      const sId = String(s._id || "");
      const sName = (s.name || "").toLowerCase().trim();

      const sEntries = ledgerEntries.filter(
        (e) =>
          !e.isCancelled &&
          !e.isReversed &&
          (String(e.partyId) === sId || (e.party || "").toLowerCase().trim() === sName)
      );

      const sPurchases = purchases.filter(
        (po) =>
          (String(po.supplierId) === sId || (po.supplierName || po.supplier || "").toLowerCase().trim() === sName)
      );

      const ledgerGoldDebit = sEntries.reduce((sum, e) => sum + Number(e.goldDebit || 0), 0);
      const ledgerGoldCredit = sEntries.reduce((sum, e) => sum + Number(e.goldCredit || 0), 0);
      const poFineGold = sPurchases.reduce((sum, p) => sum + Number(p.fineGoldWeight || p.fineGold || 0), 0);

      const openingGold = Number(s.openingGold ?? s.goldFineOpening ?? 0);
      const openingGoldType = s.openingGoldType || s.goldFineType || "Dr";
      const signedOpeningGold = openingGoldType === "Cr" ? -openingGold : openingGold;

      // Inward gold from purchase POs is a credit to supplier khata (we received gold, we owe)
      // Issued gold settlement is a debit (we paid/issued gold)
      const gBal = Number((s.fineGoldBalance !== undefined && s.fineGoldBalance !== null
        ? Number(s.fineGoldBalance)
        : signedOpeningGold + (ledgerGoldDebit - (ledgerGoldCredit + poFineGold))).toFixed(3));

      const cBal = Number((s.outstanding !== undefined && s.outstanding !== null
        ? Number(s.outstanding)
        : (s.openingCashType === "Cr" ? -Number(s.openingCash || 0) : Number(s.openingCash || 0))).toFixed(2));

      const issuedGold = Number((ledgerGoldDebit).toFixed(3));
      const receivedGold = Number((ledgerGoldCredit + poFineGold).toFixed(3));

      if (gBal > 0) {
        totalGoldLenaHai += gBal;
      } else if (gBal < 0) {
        totalGoldDenaHai += Math.abs(gBal);
      }

      if (cBal < 0) {
        totalCashDena += Math.abs(cBal);
      } else if (cBal > 0) {
        totalCashLena += cBal;
      }

      totalGoldDiya += issuedGold;
      totalGoldAaya += receivedGold;

      return {
        ...s,
        issuedGold,
        receivedGold,
        gBal,
        cBal,
      };
    });

    return {
      totalGoldDiya,
      totalGoldAaya,
      totalGoldLenaHai,
      totalGoldDenaHai,
      totalCashDena,
      totalCashLena,
      list,
    };
  }, [suppliers, ledgerEntries, purchases]);

  // Master Metal Position & Reconciliation across the Entire Software
  const masterMetalMetrics = useMemo(() => {
    // 1. Vault Physical Gold (In-store physical fine gold)
    let vaultGoldFine = 0;
    let vaultGoldGross = 0;
    let vaultGoldNet = 0;
    let vaultSilverNet = 0;
    let vaultLotsInStock = 0;

    lots.forEach((item) => {
      const net =
        item.currentNetWeight !== undefined && item.currentNetWeight !== null
          ? Number(item.currentNetWeight)
          : Number(item.weight || 0);
      const gr =
        item.currentGrossWeight !== undefined && item.currentGrossWeight !== null
          ? Number(item.currentGrossWeight)
          : Number(item.grossWeight || 0);
      const isOut = item.status === "Out of Stock" || net <= 0;

      if (!isOut && net > 0) {
        vaultLotsInStock++;
        const metal = (item.metal || "").toLowerCase();
        if (metal.includes("silver") || item.stamp === "925") {
          vaultSilverNet += net;
        } else {
          vaultGoldGross += gr > 0 ? gr : net;
          vaultGoldNet += net;

          if (item.goldFineWeight !== undefined && item.goldFineWeight !== null && Number(item.goldFineWeight) > 0) {
            const origNet = Number(item.weight || item.openingNetWeight || net);
            if (origNet > 0 && origNet !== net) {
              vaultGoldFine += (Number(item.goldFineWeight) / origNet) * net;
            } else {
              vaultGoldFine += Number(item.goldFineWeight);
            }
          } else {
            const isFine =
              (item.itemName || "").toLowerCase().includes("fine") ||
              item.stamp === "24K" ||
              item.purity === "24K";
            const tunch = Number(item.tunch) > 0 ? Number(item.tunch) : isFine ? 99.9 : 91.6;
            const wstg = Number(item.wstg) || 0;
            vaultGoldFine += (net * (tunch + wstg)) / 100;
          }
        }
      }
    });

    // 2. Karigar WIP Metal (Artisan WIP fine gold)
    const karigarWipGold = karigarGoldStats.totalGoldLenaHai;

    // Total Physical Gold = Vault Stock + Metal with Karigars
    const totalPhysicalGold = Number((vaultGoldFine + karigarWipGold).toFixed(3));

    // 3. Metal Receivables (Total Gold Receivables / Debit)
    const customerGoldLenaHai = Number(customerGoldStats.totalGoldLenaHai.toFixed(3));
    const karigarGoldLenaHai = Number(karigarGoldStats.totalGoldLenaHai.toFixed(3));
    const supplierGoldLenaHai = Number(supplierGoldStats.totalGoldLenaHai.toFixed(3));
    const totalGoldLenaHai = Number((customerGoldLenaHai + karigarGoldLenaHai + supplierGoldLenaHai).toFixed(3));

    // 4. Metal Payables (Total Gold Payables / Credit)
    const supplierGoldDenaHai = Number(supplierGoldStats.totalGoldDenaHai.toFixed(3));
    const karigarGoldDenaHai = Number(karigarGoldStats.totalGoldDenaHai.toFixed(3));
    const customerGoldDenaHai = Number(customerGoldStats.totalGoldDenaHai.toFixed(3));
    const totalGoldDenaHai = Number((supplierGoldDenaHai + karigarGoldDenaHai + customerGoldDenaHai).toFixed(3));

    // 5. Net Reconciled Metal Position
    // Formula: Total Physical Stock + Total Receivables (Dr) - Total Payables (Cr)
    const netGoldPosition = Number(
      (totalPhysicalGold + customerGoldLenaHai + supplierGoldLenaHai - (supplierGoldDenaHai + customerGoldDenaHai + karigarGoldDenaHai)).toFixed(3)
    );

    return {
      vaultGoldFine: Number(vaultGoldFine.toFixed(3)),
      vaultGoldGross: Number(vaultGoldGross.toFixed(3)),
      vaultGoldNet: Number(vaultGoldNet.toFixed(3)),
      vaultSilverNet: Number(vaultSilverNet.toFixed(3)),
      vaultLotsInStock,
      karigarWipGold: Number(karigarWipGold.toFixed(3)),
      totalPhysicalGold,
      customerGoldLenaHai,
      karigarGoldLenaHai,
      supplierGoldLenaHai,
      totalGoldLenaHai,
      supplierGoldDenaHai,
      karigarGoldDenaHai,
      customerGoldDenaHai,
      totalGoldDenaHai,
      netGoldPosition,
    };
  }, [lots, karigarGoldStats, customerGoldStats, supplierGoldStats]);

  // Filtered Customer List
  const filteredCustomerList = useMemo(() => {
    return customerGoldStats.list.filter((c) => {
      if (customerTab === "PENDING" && c.gBal <= 0) return false;
      if (customerTab === "DENA" && c.gBal >= 0) return false;
      if (!customerSearch.trim()) return true;
      const q = customerSearch.toLowerCase().trim();
      return (
        (c.name || "").toLowerCase().includes(q) ||
        (c.code || "").toLowerCase().includes(q) ||
        (c.phone || "").toLowerCase().includes(q) ||
        (c.city || "").toLowerCase().includes(q)
      );
    });
  }, [customerGoldStats.list, customerSearch, customerTab]);

  // Filtered Karigar List
  const filteredKarigarList = useMemo(() => {
    return karigarGoldStats.list.filter((k) => {
      if (karigarTab === "PENDING" && k.netGoldDue <= 0) return false;
      if (karigarTab === "DENA" && k.netGoldDue >= 0) return false;
      if (!karigarSearch.trim()) return true;
      const q = karigarSearch.toLowerCase().trim();
      return (
        (k.name || "").toLowerCase().includes(q) ||
        (k.code || "").toLowerCase().includes(q) ||
        (k.phone || "").toLowerCase().includes(q) ||
        (k.specialization || "").toLowerCase().includes(q)
      );
    });
  }, [karigarGoldStats.list, karigarSearch, karigarTab]);

  // Filtered Supplier List
  const filteredSupplierList = useMemo(() => {
    return supplierGoldStats.list.filter((s) => {
      if (supplierTab === "PENDING" && s.gBal <= 0) return false;
      if (supplierTab === "DENA" && s.gBal >= 0) return false;
      if (!supplierSearch.trim()) return true;
      const q = supplierSearch.toLowerCase().trim();
      return (
        (s.name || "").toLowerCase().includes(q) ||
        (s.code || "").toLowerCase().includes(q) ||
        (s.firmName || "").toLowerCase().includes(q) ||
        (s.phone || "").toLowerCase().includes(q) ||
        (s.city || "").toLowerCase().includes(q)
      );
    });
  }, [supplierGoldStats.list, supplierSearch, supplierTab]);

  // Overall Financial & Khata Metrics requested by user
  const khataMetrics = useMemo(() => {
    // 1. Purchase Total (kitne ka purchase kiya)
    const totalPurchase = purchases.reduce(
      (sum, p) => sum + Number(p.amount || p.totalAmount || p.grandTotal || p.total || p.totalPrice || 0),
      0
    );

    // 2. Supplier Paid & Outstanding (supplier ko kitna diya & kitna lena/dena hai)
    const supplierNames = new Set(suppliers.map((s) => (s.name || "").toLowerCase().trim()));
    const customerNames = new Set(customers.map((c) => (c.name || "").toLowerCase().trim()));
    const supplierPaid = ledgerEntries
      .filter((e) => {
        if (e.isCancelled || e.isReversed) return false;
        const type = (e.voucherType || e.type || "").toLowerCase();
        const partyType = (e.partyType || "").toLowerCase();
        const src = (e.sourceType || "").toUpperCase();
        const party = (e.party || "").toLowerCase().trim();
        return (
          partyType === "supplier" ||
          supplierNames.has(party) ||
          src === "PAYMENT_SETTLEMENT" ||
          type.includes("payment") ||
          (type.includes("diya") && !type.includes("gold") && !type.includes("silver"))
        ) && Number(e.debit || 0) > 0;
      })
      .reduce((sum, e) => sum + Number(e.debit || e.debitAmount || e.amount || 0), 0);

    const supplierOutstanding = suppliers.reduce(
      (sum, s) => sum + Math.max(0, -Number(s.outstanding || s.balance || s.netBalance || 0)),
      0
    );

    // 3. Customer Cash Udhaar & Collection
    const customerTotalUdhaar = customers.reduce(
      (sum, c) => sum + Math.max(0, Number(c.outstanding ?? c.balance ?? 0)),
      0
    );

    const customerTotalAaya = ledgerEntries
      .filter((e) => {
        if (e.isCancelled || e.isReversed) return false;
        const type = (e.voucherType || e.type || "").toLowerCase();
        const partyType = (e.partyType || "").toLowerCase();
        const src = (e.sourceType || "").toUpperCase();
        const party = (e.party || "").toLowerCase().trim();
        const isSupplier = partyType === "supplier" || supplierNames.has(party);
        if (isSupplier) return false;
        if (src === "PURCHASE" || type === "purchase" || src === "REVERSAL" || type === "reversal") return false;

        return (
          partyType === "customer" ||
          customerNames.has(party) ||
          src === "CASH_RECEIPT" ||
          (e.voucher && String(e.voucher).startsWith("JAM")) ||
          type === "jama" ||
          type === "receipt"
        ) && Number(e.credit || 0) > 0;
      })
      .reduce((sum, e) => sum + Number(e.credit || e.creditAmount || e.amount || 0), 0);

    return {
      totalPurchase,
      supplierPaid,
      supplierOutstanding,
      karigarTotalGoldDiya: karigarGoldStats.totalGoldDiya,
      karigarTotalGoldLenaHai: karigarGoldStats.totalGoldLenaHai,
      karigarTotalGoldWapasAaya: karigarGoldStats.totalGoldWapasAaya,
      karigarTotalGoldDenaHai: karigarGoldStats.totalGoldDenaHai,
      karigarDenaCashAmt: karigarGoldStats.totalCashDena,
      customerTotalGoldDiya: customerGoldStats.totalGoldDiya,
      customerTotalGoldLenaHai: customerGoldStats.totalGoldLenaHai,
      customerTotalGoldAaya: customerGoldStats.totalGoldAaya,
      customerTotalGoldDenaHai: customerGoldStats.totalGoldDenaHai,
      customerTotalUdhaar,
      customerTotalAaya,
    };
  }, [purchases, ledgerEntries, suppliers, karigarGoldStats, customerGoldStats, customers]);

  // Overall Inventory & Vault Stock Metrics
  const inventoryMetrics = useMemo(() => {
    let totalGrossWeight = 0;
    let totalNetWeight = 0;
    let totalFineGoldWeight = 0;
    let totalSilverWeight = 0;
    let totalPieces = 0;
    let totalValuation = 0;
    let inStockCount = 0;
    let lowStockCount = 0;
    let outOfStockCount = 0;

    lots.forEach((item) => {
      const net =
        item.currentNetWeight !== undefined && item.currentNetWeight !== null
          ? Number(item.currentNetWeight)
          : Number(item.weight || 0);
      const gr =
        item.currentGrossWeight !== undefined && item.currentGrossWeight !== null
          ? Number(item.currentGrossWeight)
          : Number(item.grossWeight || 0);
      const pcs = Number(item.pieces || item.quantity || item.availableQuantity || 0);
      const isOut = item.status === "Out of Stock" || net <= 0;

      if (isOut) {
        outOfStockCount++;
      } else {
        inStockCount++;
        totalGrossWeight += Math.max(0, gr);
        totalNetWeight += Math.max(0, net);
        totalPieces += Math.max(0, pcs);

        // Fine Gold calculation
        const metal = (item.metal || "").toLowerCase();
        if (metal.includes("silver") || item.stamp === "925") {
          totalSilverWeight += Math.max(0, net);
        } else {
          if (item.goldFineWeight !== undefined && item.goldFineWeight !== null && Number(item.goldFineWeight) > 0) {
            totalFineGoldWeight += Number(item.goldFineWeight);
          } else {
            const isFine =
              (item.itemName || "").toLowerCase().includes("fine") ||
              item.stamp === "24K" ||
              item.purity === "24K";
            const tunch = Number(item.tunch) > 0 ? Number(item.tunch) : isFine ? 99.9 : 91.6;
            const wstg = Number(item.wstg) || 0;
            totalFineGoldWeight += (net * (tunch + wstg)) / 100;
          }
        }

        // Valuation
        const rate = Number(item.ratePerGram) || 0;
        const val = (item.currentStockValue !== undefined && item.currentStockValue !== null && Number(item.currentStockValue) > 0)
          ? Number(item.currentStockValue)
          : (rate > 0 ? Math.round(net * rate) : 0);
        totalValuation += val;

        if (pcs <= 2 || net <= 5) {
          lowStockCount++;
        }
      }
    });

    return {
      totalLots: lots.length,
      inStockCount,
      outOfStockCount,
      lowStockCount,
      totalGrossWeight,
      totalNetWeight,
      totalFineGoldWeight,
      totalSilverWeight,
      totalPieces,
      totalValuation,
    };
  }, [lots]);

  // Global Keyboard Shortcuts Listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.tagName === "SELECT" ||
        target.isContentEditable
      ) {
        return;
      }

      const key = e.key;
      const lowerKey = key.toLowerCase();

      // Number keys (1..9, 0)
      if (key === "1") {
        e.preventDefault();
        navigate("/billing");
      } else if (key === "2") {
        e.preventDefault();
        navigate("/purchase");
      } else if (key === "3" || key === "4") {
        e.preventDefault();
        navigate("/karigars");
      } else if (key === "5" || key === "6") {
        e.preventDefault();
        navigate("/accounts");
      } else if (key === "7") {
        e.preventDefault();
        navigate("/expenses");
      } else if (key === "8") {
        e.preventDefault();
        navigate("/inventory");
      } else if (key === "9") {
        e.preventDefault();
        navigate("/customers");
      } else if (key === "0") {
        e.preventDefault();
        navigate("/suppliers");
      }
      // Letter Keys A - J
      else if (lowerKey === "a") {
        e.preventDefault();
        navigate("/billing");
      } else if (lowerKey === "b") {
        e.preventDefault();
        navigate("/inventory");
      } else if (lowerKey === "c") {
        e.preventDefault();
        navigate("/karigars");
      } else if (lowerKey === "d") {
        e.preventDefault();
        navigate("/purchase");
      } else if (lowerKey === "e") {
        e.preventDefault();
        navigate("/accounts");
      } else if (lowerKey === "f" && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        navigate("/suppliers");
      } else if (lowerKey === "g") {
        e.preventDefault();
        navigate("/customers");
      } else if (lowerKey === "h" && !e.ctrlKey) {
        e.preventDefault();
        navigate("/expenses");
      } else if (lowerKey === "i") {
        e.preventDefault();
        navigate("/reports");
      } else if (lowerKey === "j") {
        e.preventDefault();
        navigate("/notifications");
      }
      // Function keys F1 - F10
      else if (key === "F1") {
        e.preventDefault();
        navigate("/billing");
      } else if (key === "F2") {
        e.preventDefault();
        navigate("/inventory");
      } else if (key === "F3") {
        e.preventDefault();
        navigate("/karigars");
      } else if (key === "F4") {
        e.preventDefault();
        navigate("/purchase");
      } else if (key === "F5") {
        e.preventDefault();
        navigate("/accounts");
      } else if (key === "F6") {
        e.preventDefault();
        navigate("/suppliers");
      } else if (key === "F7") {
        e.preventDefault();
        navigate("/customers");
      } else if (key === "F8") {
        e.preventDefault();
        navigate("/expenses");
      } else if (key === "F9") {
        e.preventDefault();
        navigate("/reports");
      } else if (key === "F10") {
        e.preventDefault();
        navigate("/notifications");
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [navigate]);

  // Date Day Formatter
  const formattedDay = useMemo(() => {
    const d = new Date(selectedDate);
    return isNaN(d.getTime())
      ? ""
      : d.toLocaleDateString("en-US", { weekday: "long" });
  }, [selectedDate]);

  const formattedDateDisplay = useMemo(() => {
    const d = new Date(selectedDate);
    if (isNaN(d.getTime())) return selectedDate;
    const day = String(d.getDate()).padStart(2, "0");
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const year = d.getFullYear();
    return `${day}/${month}/${year}`;
  }, [selectedDate]);

  // Fast shortcut buttons for bottom quick bar
  const quickModules = [
    { label: "1. Billing POS", url: "/billing", icon: FileText, color: "text-sky-600 dark:text-sky-400" },
    { label: "2. Inward Purchase", url: "/purchase", icon: ShoppingCart, color: "text-blue-600 dark:text-blue-400" },
    { label: "3. Karigar Hub", url: "/karigars", icon: UserCheck, color: "text-amber-600 dark:text-amber-400" },
    { label: "4. Inventory Vault", url: "/inventory", icon: Boxes, color: "text-emerald-600 dark:text-emerald-400" },
    { label: "5. Accounts Ledger", url: "/accounts", icon: Landmark, color: "text-purple-600 dark:text-purple-400" },
    { label: "6. Customers Khata", url: "/customers", icon: Users, color: "text-indigo-600 dark:text-indigo-400" },
    { label: "7. Suppliers Directory", url: "/suppliers", icon: Truck, color: "text-teal-600 dark:text-teal-400" },
    { label: "8. Store Expenses", url: "/expenses", icon: Receipt, color: "text-rose-600 dark:text-rose-400" },
    { label: "9. Reports MIS", url: "/reports", icon: BarChart3, color: "text-orange-600 dark:text-orange-400" },
  ];

  return (
    <div className="mx-auto max-w-[1440px] space-y-4 pb-12 font-sans select-none">
      {/* Outer Dashboard Container */}
      <div className="rounded-xl border border-slate-300 dark:border-slate-800 bg-slate-100/80 dark:bg-slate-950/80 p-3.5 md:p-5 shadow-xl space-y-4">
        {/* Header Title & Date Bar */}
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-gradient-to-r from-amber-50/60 via-card to-amber-50/40 dark:from-slate-900 dark:via-slate-900 dark:to-slate-900/90 p-3.5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="size-3 rounded-full bg-amber-500 animate-pulse" />
            <div>
              <h1 className="text-xl md:text-2xl font-black text-slate-900 dark:text-slate-100 tracking-tight flex items-center gap-2">
                Jewellarify ERP Live Dashboard
              </h1>
              <p className="text-xs text-muted-foreground font-semibold">
                Customer & Karigar Live Gold Khata, Outstanding & Dues Overview
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <div className="flex items-center gap-2 bg-card border border-border px-3 py-1.5 rounded-lg shadow-2xs">
              <CalendarIcon className="size-4 text-amber-600 dark:text-amber-400" />
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="bg-transparent text-sm font-black text-slate-800 dark:text-slate-100 focus:outline-none cursor-pointer"
              />
              <span className="text-xs font-bold text-amber-600 dark:text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded">
                {formattedDateDisplay}
              </span>
            </div>
            <div className="text-xs font-black text-slate-700 dark:text-slate-300 px-3 py-2 rounded-lg bg-card border border-border/80 text-center">
              {formattedDay}
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={refreshData}
              disabled={loading}
              className="gap-1.5 text-xs font-bold h-9 bg-card hover:bg-amber-500/10 hover:border-amber-500/50"
            >
              <RefreshCw className={`size-3.5 text-amber-600 ${loading ? "animate-spin" : ""}`} />
              Sync
            </Button>
          </div>
        </div>

        {/* Top 4 Live Summary Cards (Purchases, Karigars, Customers, Stock) */}
        <div className="rounded-xl border border-slate-300 dark:border-slate-800 bg-card p-4 shadow-sm space-y-3">
          <div className="flex items-center justify-between border-b border-border pb-2">
            <span className="text-xs font-black tracking-wider uppercase text-slate-700 dark:text-slate-300 flex items-center gap-2">
              <Sparkles className="size-4 text-amber-500" />
              Financial & Ledger Overview (Accounts Summary)
            </span>
            <span className="text-[11px] font-bold text-muted-foreground">Real-time Live Balances</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
            {/* 1. Purchases & Suppliers */}
            <div className="rounded-lg border border-blue-200 dark:border-blue-900/60 bg-blue-50/40 dark:bg-blue-950/20 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-blue-900 dark:text-blue-300 flex items-center gap-1.5">
                  <ShoppingCart className="size-3.5 text-blue-600 dark:text-blue-400" />
                  Purchases & Suppliers
                </span>
                <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-blue-600/10 text-blue-700 dark:text-blue-400">
                  {suppliers.length} Suppliers
                </span>
              </div>
              <div className="space-y-1 text-xs">
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground font-semibold">Total Purchases:</span>
                  <span className="font-extrabold text-slate-900 dark:text-slate-100">{inr(khataMetrics.totalPurchase)}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground font-semibold">Paid to Suppliers:</span>
                  <span className="font-extrabold text-emerald-600 dark:text-emerald-400">{inr(khataMetrics.supplierPaid)}</span>
                </div>
                <div className="flex justify-between items-center pt-1 border-t border-blue-200/60 dark:border-blue-900/40">
                  <span className="font-bold text-slate-800 dark:text-slate-200">Supplier Payables (Credit / Cr):</span>
                  <span className="font-black text-blue-700 dark:text-blue-400">{inr(khataMetrics.supplierOutstanding)}</span>
                </div>
              </div>
            </div>

            {/* 2. Karigar Live Metal & Balances */}
            <div className="rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50/40 dark:bg-amber-950/20 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-amber-900 dark:text-amber-300 flex items-center gap-1.5">
                  <UserCheck className="size-3.5 text-amber-600 dark:text-amber-400" />
                  Karigar Metal & Dues
                </span>
                <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-amber-600/10 text-amber-700 dark:text-amber-400">
                  {karigars.length} Karigars
                </span>
              </div>
              <div className="space-y-1 text-xs">
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground font-semibold">Metal Issued to Artisans:</span>
                  <span className="font-black text-amber-700 dark:text-amber-400">
                    {khataMetrics.karigarTotalGoldDiya.toFixed(3)}g Fine
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground font-semibold">Metal Received from Artisans:</span>
                  <span className="font-extrabold text-emerald-600 dark:text-emerald-400">
                    {khataMetrics.karigarTotalGoldWapasAaya.toFixed(3)}g Fine
                  </span>
                </div>
                <div className="flex justify-between items-center pt-1 border-t border-amber-200/60 dark:border-amber-900/40">
                  <span className="font-bold text-slate-800 dark:text-slate-200">Artisans Balance Due (Debit / Dr):</span>
                  <span className="font-black text-rose-600 dark:text-rose-400">
                    {khataMetrics.karigarTotalGoldLenaHai.toFixed(3)}g Fine
                  </span>
                </div>
              </div>
            </div>

            {/* 3. Customer Gold & Cash Udhaar */}
            <div className="rounded-lg border border-indigo-200 dark:border-indigo-900/60 bg-indigo-50/40 dark:bg-indigo-950/20 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-indigo-900 dark:text-indigo-300 flex items-center gap-1.5">
                  <Users className="size-3.5 text-indigo-600 dark:text-indigo-400" />
                  Customer Gold & Khata
                </span>
                <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-indigo-600/10 text-indigo-700 dark:text-indigo-400">
                  {customers.length} Customers
                </span>
              </div>
              <div className="space-y-1 text-xs">
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground font-semibold">Customer Metal Issued:</span>
                  <span className="font-black text-indigo-700 dark:text-indigo-400">
                    {khataMetrics.customerTotalGoldDiya.toFixed(3)}g Fine
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground font-semibold">
                    {khataMetrics.customerTotalGoldLenaHai > 0
                      ? "Customer Receivable (Debit / Dr):"
                      : khataMetrics.customerTotalGoldDenaHai > 0
                      ? "Customer Payable (Credit / Cr):"
                      : "Customer Gold Balance:"}
                  </span>
                  <span
                    className={`font-black ${
                      khataMetrics.customerTotalGoldLenaHai > 0
                        ? "text-rose-600 dark:text-rose-400"
                        : khataMetrics.customerTotalGoldDenaHai > 0
                        ? "text-blue-600 dark:text-blue-400"
                        : "text-emerald-600 dark:text-emerald-400"
                    }`}
                  >
                    {khataMetrics.customerTotalGoldLenaHai > 0
                      ? `${khataMetrics.customerTotalGoldLenaHai.toFixed(3)}g Fine`
                      : khataMetrics.customerTotalGoldDenaHai > 0
                      ? `${khataMetrics.customerTotalGoldDenaHai.toFixed(3)}g Fine`
                      : "0.000g (Settled)"}
                  </span>
                </div>
                <div className="flex justify-between items-center pt-1 border-t border-indigo-200/60 dark:border-indigo-900/40">
                  <span className="font-bold text-slate-800 dark:text-slate-200">Cash Receivables (Debit / Dr):</span>
                  <span className="font-black text-indigo-700 dark:text-indigo-400">{inr(khataMetrics.customerTotalUdhaar)}</span>
                </div>
              </div>
            </div>

            {/* 4. Vault & Inventory Stock */}
            <div className="rounded-lg border border-teal-200 dark:border-teal-900/60 bg-teal-50/40 dark:bg-teal-950/20 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-teal-900 dark:text-teal-300 flex items-center gap-1.5">
                  <Boxes className="size-3.5 text-teal-600 dark:text-teal-400" />
                  Inventory & Vault Stock
                </span>
                <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-teal-600/10 text-teal-700 dark:text-teal-400">
                  {inventoryMetrics.inStockCount > 0 ? `${inventoryMetrics.inStockCount} In Stock` : `${inventoryMetrics.totalLots} Lots`}
                </span>
              </div>
              <div className="space-y-1 text-xs">
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground font-semibold">Available Gold Stock:</span>
                  <span className="font-black text-amber-600 dark:text-amber-400">
                    {inventoryMetrics.totalFineGoldWeight.toFixed(3)}g Fine
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground font-semibold">Net Weight / Pieces:</span>
                  <span className="font-extrabold text-teal-700 dark:text-teal-400">
                    {inventoryMetrics.totalNetWeight.toFixed(3)}g • {inventoryMetrics.totalPieces} Pcs
                  </span>
                </div>
                <div className="flex justify-between items-center pt-1 border-t border-teal-200/60 dark:border-teal-900/40">
                  <span className="font-bold text-slate-800 dark:text-slate-200">Stock Valuation:</span>
                  <span className="font-black text-emerald-600 dark:text-emerald-400">{inr(inventoryMetrics.totalValuation)}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* MASTER METAL POSITION & RECONCILIATION AUDIT STRIP */}
        <div className="rounded-xl border border-amber-300/80 dark:border-amber-800/80 bg-gradient-to-r from-amber-500/10 via-card to-amber-500/5 p-4 shadow-md space-y-3.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-amber-200/80 dark:border-amber-900/50 pb-2.5">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-lg bg-amber-500 text-white shadow-2xs">
                <Scale className="size-5" />
              </div>
              <div>
                <h2 className="text-base md:text-lg font-black text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  Master Metal Position & Reconciliation
                </h2>
                <p className="text-xs text-muted-foreground font-semibold">
                  Live in-store physical gold stock, market receivables (Dr), trade payables (Cr) & net position
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-black px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-900 dark:text-amber-200 border border-amber-300 dark:border-amber-700">
                Live Metal Audit • Pure 24K Eqv.
              </span>
            </div>
          </div>

          {/* 4 Hero Metal Metrics */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
            {/* 1. TOTAL PHYSICAL STOCK */}
            <div className="rounded-xl border border-amber-300 dark:border-amber-800/80 bg-amber-50/50 dark:bg-amber-950/20 p-3.5 space-y-2 relative overflow-hidden">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-black uppercase text-amber-900 dark:text-amber-300 flex items-center gap-1.5">
                  <Boxes className="size-3.5 text-amber-600" />
                  1. Total Physical Stock
                </span>
                <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-800 dark:text-amber-300">
                  In Hand
                </span>
              </div>
              <div className="text-2xl font-black text-amber-700 dark:text-amber-300 tracking-tight">
                {masterMetalMetrics.totalPhysicalGold.toFixed(3)} <span className="text-sm font-bold">g Fine</span>
              </div>
              <div className="space-y-1 text-[11px] font-semibold text-slate-700 dark:text-slate-300 pt-1.5 border-t border-amber-200/80 dark:border-amber-900/50">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">🏛️ In Vault (Physical Stock):</span>
                  <span className="font-bold text-slate-900 dark:text-slate-100">{masterMetalMetrics.vaultGoldFine.toFixed(3)}g</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">🔨 With Artisans (WIP Stock):</span>
                  <span className="font-bold text-amber-800 dark:text-amber-300">{masterMetalMetrics.karigarWipGold.toFixed(3)}g</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">🥈 Silver in Stock:</span>
                  <span className="font-bold text-slate-600 dark:text-slate-400">{masterMetalMetrics.vaultSilverNet.toFixed(3)}g</span>
                </div>
              </div>
            </div>

            {/* 2. TOTAL METAL RECEIVABLES */}
            <div className="rounded-xl border border-rose-300 dark:border-rose-800/80 bg-rose-50/50 dark:bg-rose-950/20 p-3.5 space-y-2 relative overflow-hidden">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-black uppercase text-rose-900 dark:text-rose-300 flex items-center gap-1.5">
                  <AlertTriangle className="size-3.5 text-rose-600" />
                  2. Total Metal Receivables (Dr)
                </span>
                <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-800 dark:text-rose-300">
                  Debit (Dr)
                </span>
              </div>
              <div className="text-2xl font-black text-rose-600 dark:text-rose-400 tracking-tight">
                {masterMetalMetrics.totalGoldLenaHai.toFixed(3)} <span className="text-sm font-bold">g Fine</span>
              </div>
              <div className="space-y-1 text-[11px] font-semibold text-slate-700 dark:text-slate-300 pt-1.5 border-t border-rose-200/80 dark:border-rose-900/50">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">👥 Customer Receivables (Dr):</span>
                  <span className="font-bold text-rose-700 dark:text-rose-400">{masterMetalMetrics.customerGoldLenaHai.toFixed(3)}g</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">🔨 Artisan Receivables (Dr):</span>
                  <span className="font-bold text-rose-700 dark:text-rose-400">{masterMetalMetrics.karigarGoldLenaHai.toFixed(3)}g</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">🚚 Supplier Advance Paid (Dr):</span>
                  <span className="font-bold text-slate-900 dark:text-slate-100">{masterMetalMetrics.supplierGoldLenaHai.toFixed(3)}g</span>
                </div>
              </div>
            </div>

            {/* 3. TOTAL METAL PAYABLES */}
            <div className="rounded-xl border border-blue-300 dark:border-blue-800/80 bg-blue-50/50 dark:bg-blue-950/20 p-3.5 space-y-2 relative overflow-hidden">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-black uppercase text-blue-900 dark:text-blue-300 flex items-center gap-1.5">
                  <ShieldCheck className="size-3.5 text-blue-600" />
                  3. Total Metal Payables (Cr)
                </span>
                <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-800 dark:text-blue-300">
                  Credit (Cr)
                </span>
              </div>
              <div className="text-2xl font-black text-blue-700 dark:text-blue-400 tracking-tight">
                {masterMetalMetrics.totalGoldDenaHai.toFixed(3)} <span className="text-sm font-bold">g Fine</span>
              </div>
              <div className="space-y-1 text-[11px] font-semibold text-slate-700 dark:text-slate-300 pt-1.5 border-t border-blue-200/80 dark:border-blue-900/50">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">🚚 Supplier Payables (Cr):</span>
                  <span className="font-bold text-blue-700 dark:text-blue-400">{masterMetalMetrics.supplierGoldDenaHai.toFixed(3)}g</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">🔨 Artisan Metal Credit (Cr):</span>
                  <span className="font-bold text-blue-700 dark:text-blue-400">{masterMetalMetrics.karigarGoldDenaHai.toFixed(3)}g</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">👥 Customer Advance Credit (Cr):</span>
                  <span className="font-bold text-slate-900 dark:text-slate-100">{masterMetalMetrics.customerGoldDenaHai.toFixed(3)}g</span>
                </div>
              </div>
            </div>

            {/* 4. NET RECONCILED POSITION */}
            <div className="rounded-xl border border-emerald-300 dark:border-emerald-800/80 bg-emerald-50/50 dark:bg-emerald-950/20 p-3.5 space-y-2 relative overflow-hidden">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-black uppercase text-emerald-900 dark:text-emerald-300 flex items-center gap-1.5">
                  <Sparkles className="size-3.5 text-emerald-600" />
                  4. Net Metal Position
                </span>
                <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-800 dark:text-emerald-300">
                  {masterMetalMetrics.netGoldPosition >= 0 ? "Surplus" : "Deficit"}
                </span>
              </div>
              <div className={`text-2xl font-black tracking-tight ${masterMetalMetrics.netGoldPosition >= 0 ? "text-emerald-700 dark:text-emerald-300" : "text-rose-600"}`}>
                {masterMetalMetrics.netGoldPosition.toFixed(3)} <span className="text-sm font-bold">g Fine</span>
              </div>
              <div className="space-y-1 text-[11px] font-semibold text-slate-700 dark:text-slate-300 pt-1.5 border-t border-emerald-200/80 dark:border-emerald-900/50">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">⚖️ Reconciled Formula:</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">Stock + Dr - Cr</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">📊 Store Liquidity:</span>
                  <span className="font-extrabold text-emerald-600 dark:text-emerald-400">
                    {masterMetalMetrics.netGoldPosition >= 0 ? "Surplus Position (Safe)" : "Deficit / High Payables"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">💰 Cash Receivables (Dr):</span>
                  <span className="font-bold text-indigo-700 dark:text-indigo-400">{inr(khataMetrics.customerTotalUdhaar)}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* PRIMARY LIVE METAL KHATA HUB: CUSTOMERS, KARIGARS & SUPPLIERS */}
        <div className="space-y-3">
          {/* Section Navigation Tabs */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-card border border-border p-2.5 rounded-xl shadow-2xs">
            <div className="flex items-center gap-2">
              <span className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <Coins className="size-4 text-amber-500" />
                Live Metal Accounts & Ledger Hub
              </span>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                onClick={() => setActiveGoldHubTab("ALL")}
                className={`px-3 py-1.5 text-xs font-black rounded-lg transition-all ${
                  activeGoldHubTab === "ALL"
                    ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 shadow-xs"
                    : "bg-muted text-muted-foreground hover:bg-muted/80"
                }`}
              >
                All 3 Accounts
              </button>
              <button
                onClick={() => setActiveGoldHubTab("CUSTOMERS")}
                className={`px-3 py-1.5 text-xs font-black rounded-lg transition-all ${
                  activeGoldHubTab === "CUSTOMERS"
                    ? "bg-indigo-600 text-white shadow-xs"
                    : "bg-muted text-muted-foreground hover:bg-muted/80"
                }`}
              >
                👥 Customers ({customers.length})
              </button>
              <button
                onClick={() => setActiveGoldHubTab("KARIGARS")}
                className={`px-3 py-1.5 text-xs font-black rounded-lg transition-all ${
                  activeGoldHubTab === "KARIGARS"
                    ? "bg-amber-600 text-white shadow-xs"
                    : "bg-muted text-muted-foreground hover:bg-muted/80"
                }`}
              >
                🔨 Karigars ({karigars.length})
              </button>
              <button
                onClick={() => setActiveGoldHubTab("SUPPLIERS")}
                className={`px-3 py-1.5 text-xs font-black rounded-lg transition-all ${
                  activeGoldHubTab === "SUPPLIERS"
                    ? "bg-teal-600 text-white shadow-xs"
                    : "bg-muted text-muted-foreground hover:bg-muted/80"
                }`}
              >
                🚚 Suppliers ({suppliers.length})
              </button>
            </div>
          </div>

          {/* Hub Panels Grid */}
          <div className={`grid gap-4 ${activeGoldHubTab === "ALL" ? "grid-cols-1 lg:grid-cols-3" : "grid-cols-1"}`}>
            {/* ================= PANEL 1: CUSTOMER GOLD KHATA ================= */}
            {(activeGoldHubTab === "ALL" || activeGoldHubTab === "CUSTOMERS") && (
              <div className="rounded-xl border border-indigo-200 dark:border-indigo-900/70 bg-card p-4 shadow-sm flex flex-col justify-between space-y-3.5">
                {/* Header */}
                <div className="flex items-center justify-between gap-2 border-b border-border pb-2.5">
                  <div className="flex items-center gap-2">
                    <div className="p-2 rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                      <Users className="size-4" />
                    </div>
                    <div>
                      <h2 className="text-sm font-black text-slate-900 dark:text-slate-100 flex items-center gap-2">
                        Customer Metal Account
                      </h2>
                      <p className="text-[11px] font-semibold text-muted-foreground">
                        Receivable (Dr): <strong className="text-rose-600">{customerGoldStats.totalGoldLenaHai.toFixed(3)}g</strong> • Payable (Cr): <strong className="text-indigo-600">{customerGoldStats.totalGoldDenaHai.toFixed(3)}g</strong>
                      </p>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => navigate("/customers")}
                    className="h-7 text-xs font-bold text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 p-1.5"
                  >
                    View All <ChevronRight className="size-3.5" />
                  </Button>
                </div>

                {/* Stat Tiles */}
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-lg border border-rose-300/80 dark:border-rose-900/60 bg-rose-50/50 dark:bg-rose-950/30 p-2 space-y-0.5">
                    <span className="text-[10px] font-black uppercase text-rose-800 dark:text-rose-300 flex items-center gap-1">
                      <AlertTriangle className="size-3 text-rose-600" />
                      Receivable (Debit / Dr)
                    </span>
                    <div className="text-sm font-black text-rose-600 dark:text-rose-400">
                      {customerGoldStats.totalGoldLenaHai.toFixed(3)} <span className="text-[10px] font-bold">g</span>
                    </div>
                  </div>

                  <div className="rounded-lg border border-indigo-300/80 dark:border-indigo-900/60 bg-indigo-50/50 dark:bg-indigo-950/30 p-2 space-y-0.5">
                    <span className="text-[10px] font-black uppercase text-indigo-800 dark:text-indigo-300 flex items-center gap-1">
                      <ShieldCheck className="size-3 text-indigo-600" />
                      Payable (Credit / Cr)
                    </span>
                    <div className="text-sm font-black text-indigo-700 dark:text-indigo-400">
                      {customerGoldStats.totalGoldDenaHai.toFixed(3)} <span className="text-[10px] font-bold">g</span>
                    </div>
                  </div>
                </div>

                {/* Filter Bar & Search */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
                  <div className="relative flex-1">
                    <Search className="size-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
                    <input
                      type="text"
                      placeholder="Search customer..."
                      value={customerSearch}
                      onChange={(e) => setCustomerSearch(e.target.value)}
                      className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-border bg-background focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    />
                  </div>
                  <div className="flex items-center gap-1 self-end sm:self-auto">
                    <button
                      onClick={() => setCustomerTab("ALL")}
                      className={`px-2 py-1 text-[10px] font-bold rounded-md transition-colors ${
                        customerTab === "ALL"
                          ? "bg-indigo-600 text-white shadow-2xs"
                          : "bg-muted text-muted-foreground hover:bg-muted/80"
                      }`}
                    >
                      All ({customerGoldStats.list.length})
                    </button>
                    <button
                      onClick={() => setCustomerTab("PENDING")}
                      className={`px-2 py-1 text-[10px] font-bold rounded-md transition-colors ${
                        customerTab === "PENDING"
                          ? "bg-rose-600 text-white shadow-2xs"
                          : "bg-muted text-muted-foreground hover:bg-muted/80"
                      }`}
                    >
                      Due ({customerGoldStats.list.filter((c) => c.gBal > 0).length})
                    </button>
                    <button
                      onClick={() => setCustomerTab("DENA")}
                      className={`px-2 py-1 text-[10px] font-bold rounded-md transition-colors ${
                        customerTab === "DENA"
                          ? "bg-indigo-700 text-white shadow-2xs"
                          : "bg-muted text-muted-foreground hover:bg-muted/80"
                      }`}
                    >
                      Advance ({customerGoldStats.list.filter((c) => c.gBal < 0).length})
                    </button>
                  </div>
                </div>

                {/* Customer List Live Breakdown */}
                <div className="rounded-lg border border-border bg-slate-50/50 dark:bg-slate-900/40 overflow-hidden">
                  <div className="max-h-[280px] overflow-y-auto divide-y divide-border">
                    {filteredCustomerList.length === 0 ? (
                      <div className="p-6 text-center text-xs text-muted-foreground font-semibold">
                        No customers found matching filter
                      </div>
                    ) : (
                      filteredCustomerList.map((c) => {
                        const isLena = c.gBal > 0;
                        const isDena = c.gBal < 0;
                        return (
                          <div
                            key={c._id || c.code}
                            onClick={() => navigate(`/customers?id=${c._id}`)}
                            className="p-2.5 hover:bg-indigo-50/60 dark:hover:bg-indigo-950/30 transition-colors flex items-center justify-between gap-3 cursor-pointer group"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-black text-slate-800 dark:text-slate-100 truncate group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                                  {c.name}
                                </span>
                                <span className="text-[10px] font-mono px-1 py-0.2 rounded bg-muted text-muted-foreground">
                                  {c.code || "CUST"}
                                </span>
                              </div>
                              <div className="text-[10px] text-muted-foreground font-semibold flex items-center gap-1.5 mt-0.5">
                                {c.city && <span>{c.city} • </span>}
                                <span>Cash: <strong className="text-slate-700 dark:text-slate-300">{inr(c.cashBal)}</strong></span>
                              </div>
                            </div>

                            <div className="text-right shrink-0 space-y-0.5">
                              {isLena ? (
                                <span className="inline-flex items-center gap-1 text-[10px] font-black px-1.5 py-0.5 rounded bg-rose-100 dark:bg-rose-950/80 text-rose-700 dark:text-rose-400 border border-rose-300 dark:border-rose-900">
                                  <AlertTriangle className="size-2.5" />
                                  Due (Dr): {c.gBal.toFixed(3)}g
                                </span>
                              ) : isDena ? (
                                <span className="inline-flex items-center gap-1 text-[10px] font-black px-1.5 py-0.5 rounded bg-indigo-100 dark:bg-indigo-950/80 text-indigo-700 dark:text-indigo-300 border border-indigo-300 dark:border-indigo-900">
                                  <ShieldCheck className="size-2.5" />
                                  Advance (Cr): {Math.abs(c.gBal).toFixed(3)}g
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400">
                                  <CheckCircle2 className="size-2.5" />
                                  0.000g
                                </span>
                              )}
                              <div className="text-[9px] text-muted-foreground font-mono">
                                Issued: {c.issued.toFixed(3)}g | Recd: {c.received.toFixed(3)}g
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* ================= PANEL 2: KARIGAR METAL KHATA ================= */}
            {(activeGoldHubTab === "ALL" || activeGoldHubTab === "KARIGARS") && (
              <div className="rounded-xl border border-amber-200 dark:border-amber-900/70 bg-card p-4 shadow-sm flex flex-col justify-between space-y-3.5">
                {/* Header */}
                <div className="flex items-center justify-between gap-2 border-b border-border pb-2.5">
                  <div className="flex items-center gap-2">
                    <div className="p-2 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
                      <UserCheck className="size-4" />
                    </div>
                    <div>
                      <h2 className="text-sm font-black text-slate-900 dark:text-slate-100 flex items-center gap-2">
                        Karigar Metal Account
                      </h2>
                      <p className="text-[11px] font-semibold text-muted-foreground">
                        Due (Dr): <strong className="text-rose-600">{karigarGoldStats.totalGoldLenaHai.toFixed(3)}g</strong> • Advance (Cr): <strong className="text-blue-600">{karigarGoldStats.totalGoldDenaHai.toFixed(3)}g</strong>
                      </p>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => navigate("/karigars")}
                    className="h-7 text-xs font-bold text-amber-600 hover:text-amber-700 hover:bg-amber-50 dark:hover:bg-amber-950/50 p-1.5"
                  >
                    View All <ChevronRight className="size-3.5" />
                  </Button>
                </div>

                {/* Stat Tiles */}
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-lg border border-rose-300/80 dark:border-rose-900/60 bg-rose-50/50 dark:bg-rose-950/30 p-2 space-y-0.5">
                    <span className="text-[10px] font-black uppercase text-rose-800 dark:text-rose-300 flex items-center gap-1">
                      <AlertTriangle className="size-3 text-rose-600" />
                      Artisan Due (Debit / Dr)
                    </span>
                    <div className="text-sm font-black text-rose-600 dark:text-rose-400">
                      {karigarGoldStats.totalGoldLenaHai.toFixed(3)} <span className="text-[10px] font-bold">g</span>
                    </div>
                  </div>

                  <div className="rounded-lg border border-blue-300/80 dark:border-blue-900/60 bg-blue-50/50 dark:bg-blue-950/30 p-2 space-y-0.5">
                    <span className="text-[10px] font-black uppercase text-blue-800 dark:text-blue-300 flex items-center gap-1">
                      <ShieldCheck className="size-3 text-blue-600" />
                      Artisan Credit (Credit / Cr)
                    </span>
                    <div className="text-sm font-black text-blue-700 dark:text-blue-400">
                      {karigarGoldStats.totalGoldDenaHai.toFixed(3)} <span className="text-[10px] font-bold">g</span>
                    </div>
                  </div>
                </div>

                {/* Filter Bar & Search */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
                  <div className="relative flex-1">
                    <Search className="size-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
                    <input
                      type="text"
                      placeholder="Search karigar..."
                      value={karigarSearch}
                      onChange={(e) => setKarigarSearch(e.target.value)}
                      className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-border bg-background focus:outline-none focus:ring-1 focus:ring-amber-500"
                    />
                  </div>
                  <div className="flex items-center gap-1 self-end sm:self-auto">
                    <button
                      onClick={() => setKarigarTab("ALL")}
                      className={`px-2 py-1 text-[10px] font-bold rounded-md transition-colors ${
                        karigarTab === "ALL"
                          ? "bg-amber-600 text-white shadow-2xs"
                          : "bg-muted text-muted-foreground hover:bg-muted/80"
                      }`}
                    >
                      All ({karigarGoldStats.list.length})
                    </button>
                    <button
                      onClick={() => setKarigarTab("PENDING")}
                      className={`px-2 py-1 text-[10px] font-bold rounded-md transition-colors ${
                        karigarTab === "PENDING"
                          ? "bg-rose-600 text-white shadow-2xs"
                          : "bg-muted text-muted-foreground hover:bg-muted/80"
                      }`}
                    >
                      Due ({karigarGoldStats.list.filter((k) => k.netGoldDue > 0).length})
                    </button>
                    <button
                      onClick={() => setKarigarTab("DENA")}
                      className={`px-2 py-1 text-[10px] font-bold rounded-md transition-colors ${
                        karigarTab === "DENA"
                          ? "bg-blue-700 text-white shadow-2xs"
                          : "bg-muted text-muted-foreground hover:bg-muted/80"
                      }`}
                    >
                      Advance ({karigarGoldStats.list.filter((k) => k.netGoldDue < 0).length})
                    </button>
                  </div>
                </div>

                {/* Karigar List Live Breakdown */}
                <div className="rounded-lg border border-border bg-slate-50/50 dark:bg-slate-900/40 overflow-hidden">
                  <div className="max-h-[280px] overflow-y-auto divide-y divide-border">
                    {filteredKarigarList.length === 0 ? (
                      <div className="p-6 text-center text-xs text-muted-foreground font-semibold">
                        No karigars found matching filter
                      </div>
                    ) : (
                      filteredKarigarList.map((k) => {
                        const isLena = k.netGoldDue > 0;
                        const isDena = k.netGoldDue < 0;
                        return (
                          <div
                            key={k._id || k.code}
                            onClick={() => navigate(`/karigars?id=${k._id}`)}
                            className="p-2.5 hover:bg-amber-50/60 dark:hover:bg-amber-950/30 transition-colors flex items-center justify-between gap-3 cursor-pointer group"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-black text-slate-800 dark:text-slate-100 truncate group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors">
                                  {k.name}
                                </span>
                                <span className="text-[10px] font-mono px-1 py-0.2 rounded bg-muted text-muted-foreground">
                                  {k.code || "KG"}
                                </span>
                              </div>
                              <div className="text-[10px] text-muted-foreground font-semibold flex items-center gap-1.5 mt-0.5">
                                <span>{k.specialization || "General"}</span>
                                {k.jobMat > 0 && <span className="text-amber-700 dark:text-amber-400">• Job: {k.jobMat.toFixed(3)}g</span>}
                              </div>
                            </div>

                            <div className="text-right shrink-0 space-y-0.5">
                              {isLena ? (
                                <span className="inline-flex items-center gap-1 text-[10px] font-black px-1.5 py-0.5 rounded bg-rose-100 dark:bg-rose-950/80 text-rose-700 dark:text-rose-400 border border-rose-300 dark:border-rose-900">
                                  <AlertTriangle className="size-2.5" />
                                  Due (Dr): {k.netGoldDue.toFixed(3)}g
                                </span>
                              ) : isDena ? (
                                <span className="inline-flex items-center gap-1 text-[10px] font-black px-1.5 py-0.5 rounded bg-blue-100 dark:bg-blue-950/80 text-blue-700 dark:text-blue-300 border border-blue-300 dark:border-blue-900">
                                  <ShieldCheck className="size-2.5" />
                                  Advance (Cr): {Math.abs(k.netGoldDue).toFixed(3)}g
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400">
                                  <CheckCircle2 className="size-2.5" />
                                  0.000g
                                </span>
                              )}
                              <div className="text-[9px] text-muted-foreground font-mono">
                                Issued: {k.issued.toFixed(3)}g | Recd: {k.returned.toFixed(3)}g
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* ================= PANEL 3: SUPPLIER BULLION KHATA ================= */}
            {(activeGoldHubTab === "ALL" || activeGoldHubTab === "SUPPLIERS") && (
              <div className="rounded-xl border border-teal-200 dark:border-teal-900/70 bg-card p-4 shadow-sm flex flex-col justify-between space-y-3.5">
                {/* Header */}
                <div className="flex items-center justify-between gap-2 border-b border-border pb-2.5">
                  <div className="flex items-center gap-2">
                    <div className="p-2 rounded-lg bg-teal-500/10 text-teal-600 dark:text-teal-400">
                      <Truck className="size-4" />
                    </div>
                    <div>
                      <h2 className="text-sm font-black text-slate-900 dark:text-slate-100 flex items-center gap-2">
                        Supplier Metal Account
                      </h2>
                      <p className="text-[11px] font-semibold text-muted-foreground">
                        Payable (Cr): <strong className="text-blue-600">{supplierGoldStats.totalGoldDenaHai.toFixed(3)}g</strong> • Advance (Dr): <strong className="text-emerald-600">{supplierGoldStats.totalGoldLenaHai.toFixed(3)}g</strong>
                      </p>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => navigate("/suppliers")}
                    className="h-7 text-xs font-bold text-teal-600 hover:text-teal-700 hover:bg-teal-50 dark:hover:bg-teal-950/50 p-1.5"
                  >
                    View All <ChevronRight className="size-3.5" />
                  </Button>
                </div>

                {/* Stat Tiles */}
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-lg border border-blue-300/80 dark:border-blue-900/60 bg-blue-50/50 dark:bg-blue-950/30 p-2 space-y-0.5">
                    <span className="text-[10px] font-black uppercase text-blue-800 dark:text-blue-300 flex items-center gap-1">
                      <ShieldCheck className="size-3 text-blue-600" />
                      Metal Payable (Cr)
                    </span>
                    <div className="text-sm font-black text-blue-700 dark:text-blue-400">
                      {supplierGoldStats.totalGoldDenaHai.toFixed(3)} <span className="text-[10px] font-bold">g</span>
                    </div>
                  </div>

                  <div className="rounded-lg border border-emerald-300/80 dark:border-emerald-900/60 bg-emerald-50/50 dark:bg-emerald-950/30 p-2 space-y-0.5">
                    <span className="text-[10px] font-black uppercase text-emerald-800 dark:text-emerald-300 flex items-center gap-1">
                      <ArrowUpRight className="size-3 text-emerald-600" />
                      Advance Metal (Dr)
                    </span>
                    <div className="text-sm font-black text-emerald-600 dark:text-emerald-400">
                      {supplierGoldStats.totalGoldLenaHai.toFixed(3)} <span className="text-[10px] font-bold">g</span>
                    </div>
                  </div>
                </div>

                {/* Filter Bar & Search */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
                  <div className="relative flex-1">
                    <Search className="size-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
                    <input
                      type="text"
                      placeholder="Search supplier..."
                      value={supplierSearch}
                      onChange={(e) => setSupplierSearch(e.target.value)}
                      className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-border bg-background focus:outline-none focus:ring-1 focus:ring-teal-500"
                    />
                  </div>
                  <div className="flex items-center gap-1 self-end sm:self-auto">
                    <button
                      onClick={() => setSupplierTab("ALL")}
                      className={`px-2 py-1 text-[10px] font-bold rounded-md transition-colors ${
                        supplierTab === "ALL"
                          ? "bg-teal-600 text-white shadow-2xs"
                          : "bg-muted text-muted-foreground hover:bg-muted/80"
                      }`}
                    >
                      All ({supplierGoldStats.list.length})
                    </button>
                    <button
                      onClick={() => setSupplierTab("DENA")}
                      className={`px-2 py-1 text-[10px] font-bold rounded-md transition-colors ${
                        supplierTab === "DENA"
                          ? "bg-blue-700 text-white shadow-2xs"
                          : "bg-muted text-muted-foreground hover:bg-muted/80"
                      }`}
                    >
                      Payable ({supplierGoldStats.list.filter((s) => s.gBal < 0).length})
                    </button>
                    <button
                      onClick={() => setSupplierTab("PENDING")}
                      className={`px-2 py-1 text-[10px] font-bold rounded-md transition-colors ${
                        supplierTab === "PENDING"
                          ? "bg-emerald-600 text-white shadow-2xs"
                          : "bg-muted text-muted-foreground hover:bg-muted/80"
                      }`}
                    >
                      Advance ({supplierGoldStats.list.filter((s) => s.gBal > 0).length})
                    </button>
                  </div>
                </div>

                {/* Supplier List Live Breakdown */}
                <div className="rounded-lg border border-border bg-slate-50/50 dark:bg-slate-900/40 overflow-hidden">
                  <div className="max-h-[280px] overflow-y-auto divide-y divide-border">
                    {filteredSupplierList.length === 0 ? (
                      <div className="p-6 text-center text-xs text-muted-foreground font-semibold">
                        No suppliers found matching filter
                      </div>
                    ) : (
                      filteredSupplierList.map((s) => {
                        const isLena = s.gBal > 0;
                        const isDena = s.gBal < 0;
                        return (
                          <div
                            key={s._id || s.code}
                            onClick={() => navigate(`/suppliers?id=${s._id}`)}
                            className="p-2.5 hover:bg-teal-50/60 dark:hover:bg-teal-950/30 transition-colors flex items-center justify-between gap-3 cursor-pointer group"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-black text-slate-800 dark:text-slate-100 truncate group-hover:text-teal-600 dark:group-hover:text-teal-400 transition-colors">
                                  {s.name}
                                </span>
                                <span className="text-[10px] font-mono px-1 py-0.2 rounded bg-muted text-muted-foreground">
                                  {s.code || "SUPP"}
                                </span>
                              </div>
                              <div className="text-[10px] text-muted-foreground font-semibold flex items-center gap-1.5 mt-0.5">
                                <span>{s.city || s.type || "Bullion"}</span>
                                <span>• Cash: <strong className="text-slate-700 dark:text-slate-300">{inr(Math.abs(s.cBal))} {s.cBal < 0 ? "Dr" : "Cr"}</strong></span>
                              </div>
                            </div>

                            <div className="text-right shrink-0 space-y-0.5">
                              {isDena ? (
                                <span className="inline-flex items-center gap-1 text-[10px] font-black px-1.5 py-0.5 rounded bg-blue-100 dark:bg-blue-950/80 text-blue-700 dark:text-blue-300 border border-blue-300 dark:border-blue-900">
                                  <ShieldCheck className="size-2.5" />
                                  Payable (Cr): {Math.abs(s.gBal).toFixed(3)}g
                                </span>
                              ) : isLena ? (
                                <span className="inline-flex items-center gap-1 text-[10px] font-black px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-400 border border-emerald-300 dark:border-emerald-900">
                                  <ArrowUpRight className="size-2.5" />
                                  Advance (Dr): {s.gBal.toFixed(3)}g
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400">
                                  <CheckCircle2 className="size-2.5" />
                                  0.000g
                                </span>
                              )}
                              <div className="text-[9px] text-muted-foreground font-mono">
                                Issued: {s.issuedGold.toFixed(3)}g | Recd: {s.receivedGold.toFixed(3)}g
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* COMPACT BOTTOM QUICK MODULE NAVIGATION BAR */}
        <div className="rounded-xl border border-slate-300 dark:border-slate-800 bg-card p-3 shadow-xs space-y-2">
          <div className="flex items-center justify-between px-1">
            <span className="text-[11px] font-black uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
              <Zap className="size-3.5 text-amber-500" />
              Quick Module Navigation (Press 1..9, 0 or A..J)
            </span>
            <span className="text-[10px] font-bold text-muted-foreground">Press number key to navigate anywhere</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 xl:grid-cols-9 gap-2">
            {quickModules.map((m) => {
              const Icon = m.icon;
              return (
                <button
                  key={m.url}
                  onClick={() => navigate(m.url)}
                  className="flex items-center gap-2 px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/60 hover:bg-amber-500/10 hover:border-amber-500/50 text-left text-xs font-bold text-slate-800 dark:text-slate-200 transition-all hover:text-amber-600 dark:hover:text-amber-400 cursor-pointer group"
                >
                  <Icon className={`size-3.5 ${m.color} group-hover:scale-110 transition-transform`} />
                  <span className="truncate">{m.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* FOOTER BAR */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-2 px-2 text-xs text-muted-foreground font-semibold">
        <div className="flex items-center gap-2">
          <span className="font-extrabold text-slate-800 dark:text-slate-200">Jewellarify ERP</span>
          <span>• Customer & Karigar Live Metal Khata</span>
        </div>
        <div className="flex items-center gap-4">
          <span>Shortcuts: <kbd className="px-1.5 py-0.5 rounded bg-muted border border-border">1..0</kbd> Modules, <kbd className="px-1.5 py-0.5 rounded bg-muted border border-border">A..J</kbd> Quick Link, <kbd className="px-1.5 py-0.5 rounded bg-muted border border-border">F1..F10</kbd> Function Keys</span>
        </div>
      </div>
    </div>
  );
}
