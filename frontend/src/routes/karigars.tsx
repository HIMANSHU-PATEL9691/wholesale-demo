import { useState, useEffect, useMemo } from "react";
import { Link, useLocation } from "react-router-dom";
import { toast } from "sonner";
import {
  UserCheck,
  Key,
  Eye,
  EyeOff,
  Trash2,
  Search,
  Loader2,
  Plus,
  Filter,
  Sparkles,
  Hammer,
  CheckCircle2,
  ArrowRight,
  ArrowUpRight,
  ArrowDownLeft,
  AlertTriangle,
  ShieldCheck,
  Coins,
  Boxes,
  Scale,
  Receipt,
  ShoppingCart,
  Layers,
  Award,
  Users,
  Printer,
  FileSpreadsheet,
  RefreshCw,
  Minus,
  User,
  FileText,
  Building,
  Pencil,
  Maximize2,
  Minimize2,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
} from "lucide-react";
import { Textarea } from "@/components/ui/textarea";

import { PageHeader, Panel, StatCard, StatusPill } from "@/components/erp/ui";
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
import {
  getKarigarsApi,
  createKarigarApi,
  updateKarigarApi,
  deleteKarigarApi,
  getKarigarLedgerApi,
  getKarigarProfileApi,
  getKarigarWipSummaryApi,
  getLotsApi,
  createLotApi,
  getPurchaseOrdersApi,
  updatePurchaseOrderApi,
  getCustomersApi,
  getKarigarVouchersApi,
  createKarigarIssueVoucherApi,
  createKarigarReceiveVoucherApi,
  deleteKarigarVoucherApi,
  deleteJobworkApi,
  getKarigarRegisterReportApi,
  getKarigarKhataStatementApi,
  settleKarigarKhataApi,
  clearKarigarProfileApi,
} from "@/lib/api";

import { grams, inr } from "@/lib/erp-data";
import { KarigarReceiveWizardModal } from "@/components/karigar/KarigarReceiveWizardModal";

export function KarigarsPage() {
  const [karigarList, setKarigarList] = useState<any[]>([]);
  const [inventoryLots, setInventoryLots] = useState<any[]>([]);
  const [purchaseOrders, setPurchaseOrders] = useState<any[]>([]);
  const [vouchersList, setVouchersList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // User Session Detection
  const sessionStr = localStorage.getItem("aurum_user");
  const currentUser = sessionStr ? JSON.parse(sessionStr) : null;
  const isKarigarUser = String(currentUser?.role || "").toLowerCase() === "karigar";
  const loggedKarigarName = currentUser?.name || "";

  // Password Visibility Toggle
  const [visiblePasswords, setVisiblePasswords] = useState<Record<string, boolean>>({});

  // Main Suppliers List
  const [mainSuppliersList, setMainSuppliersList] = useState<any[]>([]);

  // Modals Control
  const [isCredentialOpen, setIsCredentialOpen] = useState(false);
  const [isIssueGoldOpen, setIsIssueGoldOpen] = useState(false);
  const [isReceiveItemOpen, setIsReceiveItemOpen] = useState(false);
  const [selectedJob, setSelectedJob] = useState<any | null>(null);

  // STK ISSUE M & STK RECEIVE M Modals
  const [isStkIssueModalOpen, setIsStkIssueModalOpen] = useState(false);
  const [isStkReceiveModalOpen, setIsStkReceiveModalOpen] = useState(false);
  const [isReceiveWizardOpen, setIsReceiveWizardOpen] = useState(false);

  // Dedicated Karigar Profile Modal State (Isolated Data View)
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [isProfileFullScreen, setIsProfileFullScreen] = useState(true);
  const [profileRegPage, setProfileRegPage] = useState(1);
  const [profileLedgerPage, setProfileLedgerPage] = useState(1);
  const [karigarListPage, setKarigarListPage] = useState(1);
  const [selectedProfileKarigar, setSelectedProfileKarigar] = useState<any>(null);
  const [profileData, setProfileData] = useState<any>({
    karigar: null,
    vouchers: [],
    ledgerEntries: [],
    registerRows: [],
    summary: { grWtGold: 0, ntWtGold: 0, diaWeight: 0, diaPc: 0, goldFineBalance: 0 },
  });
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [clearingProfile, setClearingProfile] = useState(false);

  // Advanced Modals Control
  const [isStageChallanOpen, setIsStageChallanOpen] = useState(false);
  const [isLabourSettlementOpen, setIsLabourSettlementOpen] = useState(false);
  const [isLedgerModalOpen, setIsLedgerModalOpen] = useState(false);

  // Selected Karigar for Fine Metal & Cash Ledger Statement
  const [selectedKarigarLedger, setSelectedKarigarLedger] = useState<any>(null);
  const [karigarLedgerEntries, setKarigarLedgerEntries] = useState<any[]>([]);
  const [wipSummaryList, setWipSummaryList] = useState<any[]>([]);

  // Form State for Karigar Creation
  const [name, setName] = useState("");
  const [karigarCode, setKarigarCode] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [specialization, setSpecialization] = useState("banane wala");
  const [status, setStatus] = useState("Active");

  const getNextKarigarCode = (list: any[], isSub: boolean = false) => {
    let maxNum = 100;
    (list || []).forEach((k: any) => {
      if (k.code) {
        const match = String(k.code).match(/(\d+)/);
        if (match && match[1]) {
          const num = parseInt(match[1], 10);
          if (num > maxNum) maxNum = num;
        }
      }
    });
    const prefix = isSub ? "SUB-" : "KRG-";
    return `${prefix}${maxNum + 1}`;
  };

  // Sub-Supplier & Rate Contract Fields
  const [isSubSupplier, setIsSubSupplier] = useState(false);
  const [parentSupplierId, setParentSupplierId] = useState("");
  const [openingFineGold, setOpeningFineGold] = useState("");
  const [openingCash, setOpeningCash] = useState("");
  const [castingRatePerGm, setCastingRatePerGm] = useState("");
  const [settingRatePerPc, setSettingRatePerPc] = useState("");
  const [polishingRatePerGm, setPolishingRatePerGm] = useState("");

  // Stage Handover Challan Form State
  const [challanJob, setChallanJob] = useState<any>(null);
  const [challanFromKarigarId, setChallanFromKarigarId] = useState("");
  const [challanToKarigarId, setChallanToKarigarId] = useState("");
  const [challanStageRole, setChallanStageRole] = useState("");
  const [challanGrossWt, setChallanGrossWt] = useState("");
  const [challanTouch, setChallanTouch] = useState("");
  const [challanRemarks, setChallanRemarks] = useState("");

  // Labour Settlement Form State
  const [settleKarigarId, setSettleKarigarId] = useState("");
  const [settleAmount, setSettleAmount] = useState("");
  const [settleMode, setSettleMode] = useState<"CASH" | "BANK" | "FINE_GOLD">("CASH");
  const [settleFineGms, setSettleFineGms] = useState("");
  const [settleNarration, setSettleNarration] = useState("");

  // STK ISSUE M Form State
  const [vchAccount, setVchAccount] = useState("");
  const [vchSeries, setVchSeries] = useState("STK ISSUE M");
  const [vchDate, setVchDate] = useState(() => new Date().toLocaleDateString("en-GB"));
  const [vchBillNo, setVchBillNo] = useState("");
  const [vchFinal, setVchFinal] = useState(true);
  const [vchNarration, setVchNarration] = useState("");
  const [vchItems, setVchItems] = useState<any[]>([
    {
      sourceLotId: "",
      tagNo: "",
      itemName: "Fine Gold Bullion 24K",
      stamp: "24K",
      grossWeight: 0,
      tunch: 99.9,
      fineGold: 0,
    },
  ]);

  // STK RECEIVE M Form State
  const [recAccount, setRecAccount] = useState("");
  const [recSeries, setRecSeries] = useState("STK RECEIVE M");
  const [recDate, setRecDate] = useState(() => new Date().toLocaleDateString("en-GB"));
  const [recBillNo, setRecBillNo] = useState("");
  const [recFinal, setRecFinal] = useState(true);
  const [recNarration, setRecNarration] = useState("");
  const [recItems, setRecItems] = useState<any[]>([
    {
      tagNo: "",
      itemName: "Finished Gold Jewellery",
      stamp: "22K",
      grossWeight: 0,
      tunch: 91.6,
      fineGold: 0,
    },
  ]);

  // Calculator Simulator State (3-Karigar Chain)
  const [simPureGold, setSimPureGold] = useState("100.000");
  const [simK1Ret, setSimK1Ret] = useState("95.000");
  const [simK2Ret, setSimK2Ret] = useState("93.000");
  const [simK3Add, setSimK3Add] = useState("7.000");

  // Search & Filter State
  const [searchQuery, setSearchQuery] = useState("");
  const [specFilter, setSpecFilter] = useState("ALL");

  // Step 2 & 3 Production Continuity from Profile state
  const [wizardInitialStep, setWizardInitialStep] = useState<1 | 2 | 3>(1);
  const [wizardInitialKarigarId, setWizardInitialKarigarId] = useState<string>("");
  const [wizardInitialItems, setWizardInitialItems] = useState<any[]>([]);

  const handleOpenReceiveWizardForItems = (karigarId: string, items: any[], startStep: 1 | 2 | 3 = 2) => {
    setWizardInitialKarigarId(karigarId);
    setWizardInitialItems(items);
    setWizardInitialStep(startStep);
    setIsReceiveWizardOpen(true);
  };

  const loadData = async () => {
    setLoading(true);
    const [kData, lData, poData, custData, wipData, vData] = await Promise.all([
      getKarigarsApi(),
      getLotsApi(),
      getPurchaseOrdersApi(),
      getCustomersApi(),
      getKarigarWipSummaryApi(),
      getKarigarVouchersApi(),
    ]);

    if (vData) setVouchersList(vData);
    if (kData) setKarigarList(kData);
    if (lData) setInventoryLots(lData);
    if (poData) setPurchaseOrders(poData);
    if (custData) setMainSuppliersList(custData.filter((c) => c.group === "SUPPLIER" || c.type === "Bullion Dealer"));
    if (wipData) setWipSummaryList(wipData);

    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  // HANDLER: Open Dedicated Isolated Karigar Profile & History Drawer
  const handleOpenKarigarProfile = async (karigar: any) => {
    setSelectedProfileKarigar(karigar);
    setProfileRegPage(1);
    setProfileLedgerPage(1);
    setIsProfileModalOpen(true);
    setLoadingProfile(true);

    const id = karigar._id || karigar.code || karigar.name;
    const res = await getKarigarProfileApi(id);
    if (res) {
      setProfileData(res);
    } else {
      setProfileData({
        karigar,
        vouchers: [],
        ledgerEntries: [],
        registerRows: [],
        summary: {
          grWtGold: karigar.goldIssued - karigar.goldReturned,
          ntWtGold: karigar.goldIssued - karigar.goldReturned,
          diaWeight: karigar.diamondBalance || 0,
          diaPc: karigar.diamondPcs || 0,
          goldFineBalance: karigar.fineGoldBalance || 0,
        },
      });
    }
    setLoadingProfile(false);
  };

  // HANDLER: Delete Voucher from Isolated Profile & Automatically Restock Inventory
  const handleDeleteVoucherRow = async (row: any) => {
    if (!row) return;
    const refNo = row.refNo || row.billNo || "Voucher";
    const itemName = row.itemName || "Metal Item";
    const wtStr = row.wt ? `${Math.abs(row.wt).toFixed(3)}g` : row.grWt ? `${Math.abs(row.grWt).toFixed(3)}g` : "";
    const isIssue = row.type === "I";

    const confirmMsg = `Are you sure you want to delete ${refNo} (${itemName} ${wtStr})?\n\n` +
      (isIssue
        ? "Action: This will DELETE the voucher, RESTOCK the issued gold back to Inventory Lots, and update Karigar ledger balance."
        : "Action: This will DELETE the receipt voucher and update Karigar ledger balance.");

    if (!window.confirm(confirmMsg)) {
      return;
    }

    try {
      setLoadingProfile(true);
      const targetId = row.voucherId || row.refNo || row._id;

      if (row.isJobwork || (row.refNo && (String(row.refNo).startsWith("JOB") || String(row.refNo).startsWith("JW")))) {
        await deleteJobworkApi(row.jobworkId || row.refNo);
      } else {
        await deleteKarigarVoucherApi(targetId);
      }

      toast.success(`Voucher #${refNo} deleted successfully! Metal restocked to Inventory.`);

      // Refresh current Karigar profile and global karigar data
      if (selectedProfileKarigar) {
        const id = selectedProfileKarigar._id || selectedProfileKarigar.code || selectedProfileKarigar.name;
        const updatedProfile = await getKarigarProfileApi(id);
        if (updatedProfile) {
          setProfileData(updatedProfile);
        }
      }
      await loadData();
    } catch (err: any) {
      console.error("Failed to delete voucher:", err);
      toast.error(err?.message || "Failed to delete voucher");
    } finally {
      setLoadingProfile(false);
    }
  };

  // HANDLER: Dedicated Professional A4 Print for Karigar Passbook & Statement
  const handlePrintKarigarPassbook = () => {
    if (!selectedProfileKarigar) {
      toast.error("No Karigar selected for printing");
      return;
    }

    const regRows = profileData.registerRows || [];
    const summary = profileData.summary || {};
    const fineBal = summary.goldFineBalance !== undefined
      ? summary.goldFineBalance
      : (selectedProfileKarigar.fineGoldBalance || 0);
    const cashBal = selectedProfileKarigar.cashBalance || summary.cashBalance || 0;
    const issuedFine = summary.totalIssuedFine || 0;
    const receivedFine = summary.totalReceivedFine || 0;

    let totalPc = 0;
    let totalGr = 0;
    let totalNet = 0;
    let totalFine = 0;

    const rowsHtml = regRows
      .map((r: any) => {
        const pc = Number(r.pc) || 0;
        const gr = Number(r.grWt) || 0;
        const wt = Number(r.wt) || 0;
        const fine = Number(r.fine) || 0;
        totalPc += pc;
        totalGr += gr;
        totalNet += wt;
        totalFine += fine;

        const isIssue = r.type === "I";
        const typeLabel = isIssue ? "ISSUE" : "RETURN";
        const typeBg = isIssue ? "#fef3c7" : "#d1fae5";
        const typeColor = isIssue ? "#92400e" : "#065f46";

        return `
        <tr>
          <td style="padding: 5px 6px; border: 1px solid #000; text-align: center; color: #475569;">${r.date || "—"}</td>
          <td style="padding: 5px 6px; border: 1px solid #000; text-align: center;">
            <span style="display: inline-block; padding: 1px 6px; border-radius: 3px; font-size: 9px; font-weight: 900; background: ${typeBg}; color: ${typeColor};">
              ${typeLabel}
            </span>
          </td>
          <td style="padding: 5px 6px; border: 1px solid #000; text-align: center; font-weight: bold; color: #b45309;">${r.refNo || "—"}</td>
          <td style="padding: 5px 6px; border: 1px solid #000; font-weight: 600;">${r.itemName || "—"}</td>
          <td style="padding: 5px 6px; border: 1px solid #000; text-align: center;">${r.stamp || "—"}</td>
          <td style="padding: 5px 6px; border: 1px solid #000; text-align: right; font-family: monospace;">${pc !== 0 ? pc : "—"}</td>
          <td style="padding: 5px 6px; border: 1px solid #000; text-align: right; font-family: monospace;">${gr !== 0 ? gr.toFixed(3) : "—"}</td>
          <td style="padding: 5px 6px; border: 1px solid #000; text-align: right; font-family: monospace; font-weight: bold;">${wt !== 0 ? wt.toFixed(3) : "—"}</td>
          <td style="padding: 5px 6px; border: 1px solid #000; text-align: right; font-family: monospace; color: #475569;">${r.tunch ? Number(r.tunch).toFixed(2) : "—"}</td>
          <td style="padding: 5px 6px; border: 1px solid #000; text-align: right; font-family: monospace; color: #475569;">${r.wstg ? Number(r.wstg).toFixed(2) : "—"}</td>
          <td style="padding: 5px 6px; border: 1px solid #000; text-align: right; font-family: monospace; font-weight: 900; color: ${fine < 0 ? "#b91c1c" : fine > 0 ? "#047857" : "#000000"};">
            ${fine !== 0 ? (fine > 0 ? `+${fine.toFixed(3)}` : fine.toFixed(3)) : "0.000"}
          </td>
        </tr>
      `;
      })
      .join("");



    const netBalText =
      fineBal < 0
        ? `+${Math.abs(fineBal).toFixed(3)} g (Metal Added by Karigar · Store owes Karigar)`
        : fineBal > 0
          ? `-${fineBal.toFixed(3)} g (Metal Deducted / Loss (Dr) · Karigar owes Store)`
          : `0.000 g (Entire Metal Balance Settled)`;

    const netBalColor = fineBal < 0 ? "#047857" : fineBal > 0 ? "#b91c1c" : "#334155";
    const netBalBg = fineBal < 0 ? "#f0fdf4" : fineBal > 0 ? "#fef2f2" : "#f8fafc";
    const printDate = new Date().toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });

    const htmlContent = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>Karigar Passbook - ${selectedProfileKarigar.name} (${selectedProfileKarigar.code})</title>
          <style>
            @page {
              size: A4 portrait;
              margin: 8mm 10mm 10mm 10mm;
            }
            * {
              box-sizing: border-box;
              -webkit-print-color-adjust: exact !important;
              print-color-adjust: exact !important;
            }
            body {
              font-family: 'Segoe UI', Arial, sans-serif;
              font-size: 11px;
              color: #000000;
              margin: 0;
              padding: 0;
              background: #ffffff;
            }
            .header-table {
              width: 100%;
              border-collapse: collapse;
              border-bottom: 2px solid #000000;
              margin-bottom: 8px;
              padding-bottom: 6px;
            }
            .header-table td {
              vertical-align: middle;
            }
            .brand-name {
              font-size: 20px;
              font-weight: 900;
              text-transform: uppercase;
              letter-spacing: 0.5px;
              color: #000000;
            }
            .brand-sub {
              font-size: 10px;
              font-weight: bold;
              color: #78350f;
              text-transform: uppercase;
              margin-top: 1px;
            }
            .brand-address {
              font-size: 9.5px;
              color: #334155;
              margin-top: 2px;
            }
            .doc-card {
              border: 1.5px solid #000000;
              border-radius: 4px;
              padding: 6px 10px;
              text-align: right;
              background: #f8fafc;
            }
            .doc-title {
              font-size: 11.5px;
              font-weight: 900;
              text-transform: uppercase;
              letter-spacing: 0.5px;
              color: #000000;
            }
            .doc-meta {
              font-size: 9.5px;
              font-weight: 600;
              color: #475569;
              margin-top: 2px;
            }
            .profile-bar {
              border: 1.5px solid #000000;
              border-radius: 4px;
              padding: 8px 12px;
              margin-bottom: 8px;
              background: #f8fafc;
              display: flex;
              justify-content: space-between;
              align-items: center;
            }
            .profile-name {
              font-size: 16px;
              font-weight: 900;
              text-transform: uppercase;
              color: #000000;
            }
            .profile-code {
              display: inline-block;
              margin-left: 8px;
              background: #000000;
              color: #ffffff;
              padding: 2px 7px;
              border-radius: 3px;
              font-family: monospace;
              font-size: 11px;
              font-weight: bold;
            }
            .profile-meta {
              font-size: 10px;
              font-weight: 600;
              color: #334155;
              margin-top: 2px;
            }
            .kpi-grid {
              display: grid;
              grid-template-columns: repeat(4, 1fr);
              gap: 6px;
              margin-bottom: 8px;
            }
            .kpi-box {
              border: 1.5px solid #000000;
              border-radius: 4px;
              padding: 5px 8px;
              background: #ffffff;
            }
            .kpi-title {
              font-size: 8.5px;
              font-weight: 800;
              text-transform: uppercase;
              color: #64748b;
              display: block;
            }
            .kpi-value {
              font-size: 13px;
              font-weight: 900;
              font-family: monospace;
              margin-top: 1px;
              display: block;
            }
            .net-banner {
              border: 2px solid ${netBalColor};
              border-radius: 4px;
              padding: 6px 12px;
              margin-bottom: 10px;
              display: flex;
              justify-content: space-between;
              align-items: center;
              background: ${netBalBg};
            }
            .net-banner-title {
              font-size: 11px;
              font-weight: 900;
              text-transform: uppercase;
              color: #000000;
            }
            .net-banner-sub {
              font-size: 9.5px;
              font-weight: bold;
              color: ${netBalColor};
              margin-top: 1px;
            }
            .net-banner-amount {
              font-size: 16px;
              font-weight: 900;
              font-family: monospace;
              color: ${netBalColor};
            }
            .section-header {
              margin-bottom: 4px;
              font-size: 10.5px;
              font-weight: 900;
              text-transform: uppercase;
              letter-spacing: 0.5px;
              color: #000000;
            }
            .table-container {
              width: 100%;
              border-collapse: collapse;
              font-size: 9.5px;
              border: 1.5px solid #000000;
              margin-bottom: 10px;
            }
            .table-container th {
              border: 1px solid #000000;
              padding: 5px 4px;
              font-weight: 900;
              text-align: center;
              background: #f1f5f9 !important;
              color: #000000 !important;
              text-transform: uppercase;
              font-size: 9px;
            }
            .table-container td {
              border: 1px solid #000000;
              padding: 4px 5px;
              color: #000000;
            }
            .table-container tr:nth-child(even) td {
              background: #fafafa;
            }
            .total-row td {
              font-weight: 900 !important;
              border-top: 2px solid #000000 !important;
              border-bottom: 2px solid #000000 !important;
              background: #f1f5f9 !important;
              color: #000000 !important;
            }
            .footer-box {
              margin-top: 16px;
              display: flex;
              justify-content: space-between;
              align-items: flex-end;
              border-top: 1.5px solid #000000;
              padding-top: 8px;
            }
            .footer-disclaimer {
              font-size: 8.5px;
              color: #475569;
              max-width: 420px;
              line-height: 1.4;
            }
            .sign-col {
              text-align: center;
              min-width: 150px;
            }
            .sign-head {
              font-weight: 900;
              font-size: 9.5px;
              margin-bottom: 30px;
              text-transform: uppercase;
              color: #000000;
            }
            .sign-border {
              border-top: 1.5px solid #000000;
              font-size: 9px;
              font-weight: bold;
              padding-top: 2px;
              color: #000000;
            }
            @media print {
              body { padding: 0; }
            }
          </style>
        </head>
        <body>
          <table class="header-table">
            <tr>
              <td>
                <div style="display: flex; align-items: center; gap: 10px;">
                  <img src="${window.location.origin}/logo.png" alt="JEWELLARIEFY ERP Logo" style="height: 44px; width: 44px; object-fit: contain; background: #000000; border-radius: 6px; padding: 2px;" onerror="this.style.display='none'" />
                  <div>
                    <div class="brand-name">ANKIT JEWELLERS</div>
                    <div class="brand-sub">Govt. Approved BIS Hallmarked Jewellery Manufacturers & Wholesalers</div>
                    <div class="brand-address">Zaveri Bazaar, Rajkot, Gujarat · Phone: +91 95161 66101</div>
                  </div>
                </div>
              </td>
              <td style="text-align: right; width: 230px;">
                <div class="doc-card">
                  <div class="doc-title">KARIGAR PASSBOOK & STATEMENT</div>
                  <div class="doc-meta">Statement Date: ${printDate}</div>
                </div>
              </td>
            </tr>
          </table>

          <div class="profile-bar">
            <div>
              <span class="profile-name">${selectedProfileKarigar.name}</span>
              <span class="profile-code">${selectedProfileKarigar.code}</span>
              <div class="profile-meta">
                Username: <b>${selectedProfileKarigar.username}</b> · Phone: <b>${selectedProfileKarigar.phone || "—"}</b> · Specialization: <b>${selectedProfileKarigar.specialization || "General Ornaments"}</b>
              </div>
            </div>
            <div style="text-align: right; font-size: 10px; font-weight: bold; color: #475569;">
              ${selectedProfileKarigar.isSubSupplier ? "Sub-Supplier & Artisan Master" : "Artisan / Karigar Master"}
            </div>
          </div>

          <div class="kpi-grid">
            <div class="kpi-box">
              <span class="kpi-title">Total Fine Issued</span>
              <span class="kpi-value" style="color: #b45309;">${issuedFine.toFixed(3)} g</span>
            </div>
            <div class="kpi-box">
              <span class="kpi-title">Total Fine Returned</span>
              <span class="kpi-value" style="color: #047857;">${receivedFine.toFixed(3)} g</span>
            </div>
            <div class="kpi-box">
              <span class="kpi-title">Cash Balance</span>
              <span class="kpi-value">₹${(cashBal || 0).toLocaleString("en-IN")}</span>
            </div>
            <div class="kpi-box">
              <span class="kpi-title">Total Vouchers</span>
              <span class="kpi-value">${(profileData.vouchers?.length || regRows.length || 0)} Entries</span>
            </div>
          </div>

          <div class="net-banner">
            <div>
              <div class="net-banner-title">Net Gold Fine Balance (Due / Receivable):</div>
              <div class="net-banner-sub">${netBalText}</div>
            </div>
            <div class="net-banner-amount">
              ${fineBal < 0 ? `+${Math.abs(fineBal).toFixed(3)} g` : fineBal > 0 ? `-${fineBal.toFixed(3)} g` : "0.000 g"}
            </div>
          </div>

          <div class="section-header">
            Isolated Stock & Pure Metal Voucher Register (${regRows.length} entries)
          </div>
          <table class="table-container">
            <thead>
              <tr>
                <th style="width: 10%;">Date</th>
                <th style="width: 8%;">Type</th>
                <th style="width: 11%;">Ref. No</th>
                <th>Item Name / Description</th>
                <th style="width: 8%;">Stamp</th>
                <th style="width: 6%;">Pc</th>
                <th style="width: 9%;">Gr. Wt</th>
                <th style="width: 9%;">Net Wt</th>
                <th style="width: 7%;">Tunch</th>
                <th style="width: 6%;">Wstg</th>
                <th style="width: 10%;">Fine Gold</th>
              </tr>
            </thead>
            <tbody>
              ${rowsHtml || `<tr><td colspan="11" style="text-align: center; padding: 14px; color: #64748b;">No stock voucher movements recorded for this Karigar.</td></tr>`}
              <tr class="total-row">
                <td colspan="5" style="font-weight: 900; text-transform: uppercase;">Total Active Movements</td>
                <td style="text-align: right; font-family: monospace; font-weight: bold;">${totalPc !== 0 ? totalPc : "—"}</td>
                <td style="text-align: right; font-family: monospace; font-weight: bold;">${totalGr !== 0 ? totalGr.toFixed(3) : "—"}</td>
                <td style="text-align: right; font-family: monospace; font-weight: 900;">${totalNet !== 0 ? totalNet.toFixed(3) : "—"}</td>
                <td></td>
                <td></td>
                <td style="text-align: right; font-family: monospace; font-weight: 900; color: ${totalFine < 0 ? "#b91c1c" : totalFine > 0 ? "#047857" : "#000000"};">
                  ${totalFine !== 0 ? (totalFine > 0 ? `+${totalFine.toFixed(3)}` : totalFine.toFixed(3)) : "0.000"}
                </td>
              </tr>
            </tbody>
          </table>

          <div class="footer-box">
            <div class="footer-disclaimer">
              <div><b>Audit Verification:</b> This is an official Karigar Passbook & Metal Statement issued by JEWELLARIEFY ERP.</div>
              <div>Please reconcile all issued bullion lots, loss percentage, and returned ornaments. Report any variation within 24 hours.</div>
            </div>
            <div style="display: flex; gap: 36px;">
              <div class="sign-col">
                <div class="sign-head">Karigar Signature</div>
                <div class="sign-border">${selectedProfileKarigar.name} (${selectedProfileKarigar.code})</div>
              </div>
              <div class="sign-col">
                <div class="sign-head">Authorized Signatory</div>
                <div class="sign-border">For ANKIT JEWELLERS</div>
              </div>
            </div>
          </div>
        </body>
      </html>
    `;

    const iframe = document.createElement("iframe");
    iframe.style.position = "fixed";
    iframe.style.right = "0";
    iframe.style.bottom = "0";
    iframe.style.width = "0";
    iframe.style.height = "0";
    iframe.style.border = "0";
    iframe.style.visibility = "hidden";
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow?.document;
    if (doc) {
      doc.open();
      doc.write(htmlContent);
      doc.close();

      setTimeout(() => {
        try {
          iframe.contentWindow?.focus();
          iframe.contentWindow?.print();
        } catch (e) {
          console.error("Print error:", e);
          window.print();
        } finally {
          setTimeout(() => {
            try {
              if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
            } catch (_) { }
          }, 2000);
        }
      }, 250);
    } else {
      window.print();
    }
  };

  // STK ISSUE M Row Helpers
  const addVchRow = () => {
    setVchItems([
      ...vchItems,
      {
        sourceLotId: "",
        tagNo: "",
        itemName: "Fine Gold Bullion 24K",
        stamp: "24K",
        grossWeight: 0,
        tunch: 99.9,
        fineGold: 0,
      },
    ]);
  };

  const removeVchRow = (index: number) => {
    if (vchItems.length > 1) {
      setVchItems(vchItems.filter((_, i) => i !== index));
    }
  };

  const updateVchRow = (index: number, field: string, value: any) => {
    const updated = [...vchItems];
    updated[index][field] = value;

    if (field === "sourceLotId") {
      if (value === "manual" || !value) {
        updated[index].sourceLotId = "";
      } else {
        const lot = inventoryLots.find((l) => (l._id || l.lot) === value);
        if (lot) {
          const availWt = Number(lot.currentNetWeight !== undefined && lot.currentNetWeight !== null ? lot.currentNetWeight : (lot.weight || lot.grossWeight || 0));
          updated[index].sourceLotId = lot._id || lot.lot;
          updated[index].itemName = lot.itemName || "Fine Gold Bullion";
          updated[index].stamp = lot.stamp || (lot.purity ? String(lot.purity).split(" ")[0] : "24K");
          updated[index].grossWeight = availWt > 0 ? availWt : updated[index].grossWeight;
          const purity = Number(lot.tunch || parsePurityValue(updated[index].stamp, updated[index].itemName));
          updated[index].tunch = purity;
          const wt = Number(updated[index].grossWeight) || 0;
          updated[index].fineGold = parseFloat(((wt * purity) / 100).toFixed(3));
        }
      }
    }

    if (field === "stamp" && value) {
      const parsedPurity = parsePurityValue(value, updated[index].itemName);
      updated[index].tunch = parsedPurity;
    } else if (field === "itemName" && value && (!updated[index].tunch || updated[index].tunch === 0)) {
      updated[index].tunch = parsePurityValue(updated[index].stamp, value);
    }

    const wt = parseFloat(updated[index].grossWeight) || 0;
    const tch = parseFloat(updated[index].tunch) || 0;
    updated[index].netWeight = wt;
    if (tch > 0) {
      updated[index].fineGold = parseFloat(((wt * tch) / 100).toFixed(3));
    } else {
      updated[index].fineGold = 0;
    }

    setVchItems(updated);
  };

  // STK RECEIVE M Row Helpers
  const addRecRow = () => {
    setRecItems([
      ...recItems,
      {
        tagNo: "",
        itemName: "Finished Gold Jewellery",
        stamp: "22K",
        grossWeight: 0,
        tunch: 91.6,
        fineGold: 0,
      },
    ]);
  };

  const removeRecRow = (index: number) => {
    if (recItems.length > 1) {
      setRecItems(recItems.filter((_, i) => i !== index));
    }
  };

  const updateRecRow = (index: number, field: string, value: any) => {
    const updated = [...recItems];
    updated[index][field] = value;

    if (field === "stamp" && value) {
      updated[index].tunch = parsePurityValue(value, updated[index].itemName);
    } else if (field === "itemName" && value && (!updated[index].tunch || updated[index].tunch === 0)) {
      updated[index].tunch = parsePurityValue(updated[index].stamp, value);
    }

    const wt = parseFloat(updated[index].grossWeight) || 0;
    const tch = parseFloat(updated[index].tunch) || 0;
    updated[index].netWeight = wt;
    if (tch > 0) {
      updated[index].fineGold = parseFloat(((wt * tch) / 100).toFixed(3));
    } else {
      updated[index].fineGold = 0;
    }
    setRecItems(updated);
  };

  // HANDLER: Submit STK ISSUE M Voucher
  const handleStkIssueSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vchAccount) {
      toast.error("Please select Karigar Account");
      return;
    }

    const validItems = vchItems.filter((it) => (Number(it.grossWeight) || 0) > 0);
    if (validItems.length === 0) {
      toast.error("Please enter metal weight (wt) greater than 0");
      return;
    }

    const karigar = karigarList.find((k) => k.name === vchAccount || k._id === vchAccount || k.code === vchAccount);
    const kId = karigar ? (karigar._id || karigar.code) : "KRG-001";
    const kName = karigar ? karigar.name : vchAccount;

    const voucherPayload = {
      voucherType: "ISSUE",
      series: vchSeries || "STK ISSUE M",
      billNo: vchBillNo || `IVL\\${Math.floor(Math.random() * 1000)}`,
      date: vchDate,
      karigarId: kId,
      karigarName: kName,
      isFinalVoucher: vchFinal,
      narration: vchNarration,
      items: vchItems.map((r) => ({
        sourceLotId: r.sourceLotId || "",
        tagNo: r.tagNo || "",
        itemName: r.itemName || "Fine Gold Bullion",
        stamp: r.stamp || "24K",
        grossWeight: Number(r.grossWeight) || 0,
        netWeight: Number(r.grossWeight) || 0,
        tunch: Number(r.tunch) || 99.9,
        fineGold: Number(r.fineGold) || 0,
      })),
    };

    try {
      await createKarigarIssueVoucherApi(voucherPayload);
      toast.success(`Metal issued successfully to Karigar ${kName}!`);
      setIsStkIssueModalOpen(false);
      setVchItems([
        {
          sourceLotId: "",
          itemName: "Fine Gold Bullion 24K",
          stamp: "24K",
          grossWeight: 0,
          tunch: 99.9,
          fineGold: 0,
        },
      ]);
      await loadData();
    } catch (err: any) {
      toast.error(err.message || "Failed to issue metal");
    }
  };

  // HANDLER: Submit STK RECEIVE M Voucher
  const handleStkReceiveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recAccount) {
      toast.error("Please select Karigar Account");
      return;
    }

    const validItems = recItems.filter((it) => (Number(it.grossWeight) || 0) > 0);
    if (validItems.length === 0) {
      toast.error("Please enter metal weight (wt) greater than 0");
      return;
    }

    const karigar = karigarList.find((k) => k.name === recAccount || k._id === recAccount || k.code === recAccount);
    const kId = karigar ? (karigar._id || karigar.code) : "KRG-001";
    const kName = karigar ? karigar.name : recAccount;

    const voucherPayload = {
      voucherType: "RECEIVE",
      series: recSeries || "STK RECEIVE M",
      billNo: recBillNo || `RVL\\${Math.floor(Math.random() * 1000)}`,
      date: recDate,
      karigarId: kId,
      karigarName: kName,
      isFinalVoucher: recFinal,
      narration: recNarration,
      items: recItems.map((r) => ({
        tagNo: r.tagNo || "",
        itemName: r.itemName || "Finished Gold Jewellery",
        stamp: r.stamp || "22K",
        grossWeight: Number(r.grossWeight) || 0,
        netWeight: Number(r.grossWeight) || 0,
        tunch: Number(r.tunch) || 91.6,
        fineGold: Number(r.fineGold) || 0,
      })),
    };

    try {
      await createKarigarReceiveVoucherApi(voucherPayload);
      toast.success(`Items received successfully from Karigar ${kName}! Finished stock restocked into Vault.`);
      setIsStkReceiveModalOpen(false);
      setRecItems([
        {
          tagNo: "",
          itemName: "Finished Gold Jewellery",
          stamp: "22K",
          grossWeight: 0,
          tunch: 91.6,
          fineGold: 0,
        },
      ]);
      await loadData();
    } catch (err: any) {
      toast.error(err.message || "Failed to receive voucher");
    }
  };

  // Handler: Create Karigar Profile (No Login Credentials Required)
  const handleCreateKarigar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error("Please enter Goldsmith / Karigar Name");
      return;
    }

    const assignedCode = (karigarCode.trim() || getNextKarigarCode(karigarList, isSubSupplier)).toUpperCase();
    const pSupplier = mainSuppliersList.find((s) => (s._id || s.code) === parentSupplierId);
    const autoUsername = name.toLowerCase().replace(/[^a-z0-9]/g, "") + "_" + assignedCode.toLowerCase();

    const newKarigar = {
      code: assignedCode,
      name: name.trim(),
      username: autoUsername,
      password: "N/A",
      phone: phone || "",
      specialization: specialization || "banane wala",
      status,
      goldIssued: 0,
      goldReturned: 0,
      jobCount: 0,

      isSubSupplier,
      parentSupplierId: parentSupplierId || "",
      parentSupplierName: pSupplier ? (pSupplier.name || pSupplier.firmName) : "",
      openingFineGold: parseFloat(openingFineGold) || 0,
      fineGoldBalance: parseFloat(openingFineGold) || 0,
      openingCash: parseFloat(openingCash) || 0,
      cashBalance: parseFloat(openingCash) || 0,
      labourRates: {
        castingRatePerGm: parseFloat(castingRatePerGm) || 2.0,
        settingRatePerPc: parseFloat(settingRatePerPc) || 15.0,
        polishingRatePerGm: parseFloat(polishingRatePerGm) || 1.0,
      },
    };

    try {
      const saved = await createKarigarApi(newKarigar);
      const addedItem = saved || newKarigar;
      setKarigarList([addedItem, ...karigarList]);
      toast.success(`Karigar Profile (${addedItem.code || assignedCode}) created for ${name}!`);

      setName("");
      setKarigarCode("");
      setUsername("");
      setPassword("");
      setPhone("");
      setSpecialization("banane wala");
      setIsCredentialOpen(false);
    } catch (err: any) {
      toast.error(err.message || "Failed to create Karigar profile");
    }
  };

  const handleDeleteKarigar = async (karigar: any) => {
    if (!confirm(`Delete Karigar "${karigar.name}" (${karigar.username})?`)) return;
    const id = karigar._id || karigar.code;
    await deleteKarigarApi(id);
    toast.success(`Karigar "${karigar.name}" deleted`);
    await loadData();
  };

  const handleClearKarigarProfile = async (karigar: any) => {
    if (!karigar) return;
    const kName = karigar.name || "Karigar";
    const kCode = karigar.code || "";

    const confirmed = window.confirm(
      `Are you sure you want to clear the profile of Karigar "${kName}" (${kCode})?\n\n• All transactions, vouchers, jobworks, and ledger entries for this karigar will be cleared.\n• Balances will be reset to 0.000 g.\n• Karigar ID (${kCode}) and personal profile details will NOT be deleted.`
    );
    if (!confirmed) return;

    try {
      setClearingProfile(true);
      const id = karigar._id || karigar.code;
      const res = await clearKarigarProfileApi(id);
      toast.success(res?.message || `Profile of "${kName}" (${kCode}) cleared successfully!`);

      // Refresh isolated profile view if modal is open
      if (isProfileModalOpen) {
        await handleOpenKarigarProfile(karigar);
      }
      // Refresh directory and overview list
      await loadData();
    } catch (err: any) {
      toast.error(err.message || "Failed to clear Karigar profile");
    } finally {
      setClearingProfile(false);
    }
  };


  const parsePurityValue = (purityStr?: string | number, itemName?: string): number => {
    if (typeof purityStr === "number") {
      if (purityStr > 24) return purityStr;
      if (purityStr === 24) return 99.9;
      if (purityStr === 22) return 91.6;
      if (purityStr === 20) return 83.3;
      if (purityStr === 18) return 75.0;
      if (purityStr === 14) return 58.5;
      if (purityStr > 0) return purityStr;
    }
    const str = String(purityStr || "").trim();
    if (!str) return (itemName || "").toLowerCase().includes("fine") ? 99.9 : 91.6;

    const pctMatch = str.match(/([0-9]+(\.[0-9]+)?)\s*%/);
    if (pctMatch && pctMatch[1]) {
      const pVal = parseFloat(pctMatch[1]);
      if (!isNaN(pVal) && pVal > 0) return pVal;
    }

    if (/\b24k\b/i.test(str) || (itemName || "").toLowerCase().includes("fine")) return 99.9;
    if (/\b22k\b/i.test(str)) return 91.6;
    if (/\b20k\b/i.test(str)) return 83.3;
    if (/\b18k\b/i.test(str)) return 75.0;
    if (/\b14k\b/i.test(str)) return 58.5;

    const match = str.match(/([0-9]+(\.[0-9]+)?)/);
    if (match && match[1]) {
      const val = parseFloat(match[1]);
      if (!isNaN(val) && val > 24) return val;
      if (val === 24) return 99.9;
      if (val === 22) return 91.6;
      if (val === 20) return 83.3;
      if (val === 18) return 75.0;
      if (val === 14) return 58.5;
    }
    return (itemName || "").toLowerCase().includes("fine") ? 99.9 : 91.6;
  };


  const handleOpenNewKarigarModal = () => {
    setKarigarCode(getNextKarigarCode(karigarList, isSubSupplier));
    setName("");
    setPhone("");
    setSpecialization("banane wala");
    setIsCredentialOpen(true);
  };

  // Live Comprehensive Karigar Gold Stats (Total Diya, Total Lena Hai, Total Aaya, Total Dena Hai)
  const karigarLiveStats = useMemo(() => {
    let totalGoldLenaHai = 0;
    let totalGoldDenaHai = 0;

    const list = karigarList.map((k) => {
      const kId = String(k._id || "");
      const kCode = String(k.code || "");
      const kName = (k.name || "").toLowerCase().trim();

      const kIssueVouchers = (vouchersList || []).filter(
        (v: any) =>
          (v.voucherType === "ISSUE" || v.type === "ISSUE" || v.series === "STK ISSUE M") &&
          (String(v.karigarId) === kId || String(v.karigarId) === kCode || (v.karigarName || "").toLowerCase().trim() === kName)
      );
      const kRecvVouchers = (vouchersList || []).filter(
        (v: any) =>
          (v.voucherType === "RECEIVE" || v.type === "RECEIVE" || v.series === "STK RECEIVE M") &&
          (String(v.karigarId) === kId || String(v.karigarId) === kCode || (v.karigarName || "").toLowerCase().trim() === kName)
      );

      const voucherIssueFine = kIssueVouchers.reduce((s: number, v: any) => {
        const itemSum = (v.items || []).reduce(
          (itS: number, it: any) =>
            itS + Number(it.fineGold || (Number(it.netWeight || 0) * (Number(it.tunch || 91.6) / 100))),
          0
        );
        return s + (itemSum > 0 ? itemSum : Number(v.totalFineGold || v.pureWeightGrams || v.netWeight || 0));
      }, 0);

      const voucherRecvFine = kRecvVouchers.reduce((s: number, v: any) => {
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

      // +ve means Karigar owes Shop gold (Lena Hai)
      // -ve means Shop owes Karigar gold (Dena Hai)
      const netGoldDue = Number((openingFine + (issued - returned)).toFixed(3));

      if (netGoldDue > 0) {
        totalGoldLenaHai += netGoldDue;
      } else if (netGoldDue < 0) {
        totalGoldDenaHai += Math.abs(netGoldDue);
      }

      return {
        ...k,
        issued,
        returned,
        netGoldDue,
      };
    });

    const totalGoldDiya = list.reduce((sum, k) => sum + k.issued, 0);
    const totalGoldWapasAaya = list.reduce((sum, k) => sum + k.returned, 0);

    return {
      list,
      totalGoldDiya,
      totalGoldLenaHai,
      totalGoldWapasAaya,
      totalGoldDenaHai,
    };
  }, [karigarList, vouchersList]);

  const filteredKarigars = karigarLiveStats.list.filter((k) => {
    if (isKarigarUser) {
      return (
        k.name.toLowerCase() === loggedKarigarName.toLowerCase() ||
        k.username.toLowerCase() === currentUser?.username?.toLowerCase()
      );
    }

    const matchesSearch =
      !searchQuery.trim() ||
      k.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      k.username?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      k.specialization?.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesSpec = specFilter === "ALL" || k.specialization === specFilter;

    return matchesSearch && matchesSpec;
  });

  return (
    <div className="mx-auto max-w-[1600px] space-y-5">
      <PageHeader
        title={isKarigarUser ? `Artisan Profile — ${loggedKarigarName}` : "Karigar Master Directory & Stock Register"}
        actions={
          !isKarigarUser && (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                onClick={() => setIsStkIssueModalOpen(true)}
                size="sm"
                className="gap-1.5 font-bold bg-amber-600 hover:bg-amber-700 text-white shadow-2xs rounded-lg text-xs"
              >
                <Plus className="size-3.5" /> Issue Metal
              </Button>
              <Button
                onClick={() => setIsReceiveWizardOpen(true)}
                size="sm"
                className="gap-1.5 font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-2xs rounded-lg text-xs"
              >
                <Boxes className="size-3.5" /> Receive Metal / Goods
              </Button>
              <Button
                onClick={handleOpenNewKarigarModal}
                size="sm"
                variant="outline"
                className="gap-1.5 font-semibold border-border shadow-2xs rounded-lg text-xs hover:bg-accent"
              >
                <User className="size-3.5 text-amber-600 dark:text-amber-400" /> New Karigar Profile
              </Button>
            </div>
          )
        }
      />

      {/* KPI Stats: Total Issued, Balance Due, Received, Credit Balance */}
      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total Metal Issued (Debit / Dr)"
          value={grams(karigarLiveStats.totalGoldDiya)}
          sub="Metal Issued to Artisans"
          tone="gold"
          icon={ArrowUpRight}
        />
        <StatCard
          label="Metal Balance Due (Debit / Dr)"
          value={grams(karigarLiveStats.totalGoldLenaHai)}
          sub="WIP Metal with Artisans"
          tone="diamond"
          icon={AlertTriangle}
        />
        <StatCard
          label="Total Metal Received (Credit / Cr)"
          value={grams(karigarLiveStats.totalGoldWapasAaya)}
          sub="Finished Goods / Inward Stock"
          tone="platinum"
          icon={ArrowDownLeft}
        />
        <StatCard
          label="Artisan Metal Credit (Credit / Cr)"
          value={grams(karigarLiveStats.totalGoldDenaHai)}
          sub="Artisans Advance Balance"
          tone="silver"
          icon={ShieldCheck}
        />
      </div>

      {/* TABS NAVIGATION */}
      <Tabs defaultValue="credentials" className="w-full">
        <TabsList className="bg-muted/70 p-1 border border-border/80 rounded-xl flex flex-wrap h-auto gap-1 shadow-2xs">
          <TabsTrigger
            value="credentials"
            className="text-xs font-bold gap-2 rounded-lg px-4 py-2 text-muted-foreground transition-all data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-xs data-[state=active]:border data-[state=active]:border-border/80"
          >
            <UserCheck className="size-3.5 text-amber-600 dark:text-amber-400" /> Karigar Master Directory ({karigarList.length})
          </TabsTrigger>
          <TabsTrigger
            value="karigar-ledger"
            className="text-xs font-bold gap-2 rounded-lg px-4 py-2 text-muted-foreground transition-all data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-xs data-[state=active]:border data-[state=active]:border-border/80"
          >
            <Sparkles className="size-3.5 text-indigo-600 dark:text-indigo-400" /> Universal Karigar Metal Ledger
          </TabsTrigger>
        </TabsList>

        <TabsContent value="karigar-ledger" className="mt-4">
          <UniversalLedger module="KARIGAR" hideHeader={true} hideStats={true} />
        </TabsContent>

        {/* TAB 1: GOLDSMITH MASTER & PROFILES DIRECTORY */}
        <TabsContent value="credentials" className="mt-4 space-y-4">
          {/* Search & Filter Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-card border border-border/80 shadow-2xs">
            <div className="relative flex-1 min-w-[240px]">
              <Search className="size-4 absolute left-3 top-2.5 text-muted-foreground pointer-events-none" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search Karigar by Name, Code, Specialization..."
                className="h-9 pl-9 text-xs bg-background border-border/80 shadow-2xs focus-visible:ring-amber-500"
              />
            </div>

            <div className="flex items-center gap-2">
              <Select value={specFilter} onValueChange={setSpecFilter}>
                <SelectTrigger className="h-9 text-xs w-44 bg-background font-semibold rounded-lg">
                  <SelectValue placeholder="Specialization" />
                </SelectTrigger>
                <SelectContent className="font-semibold">
                  <SelectItem value="ALL">All Specializations</SelectItem>
                  <SelectItem value="polish wala">polish wala</SelectItem>
                  <SelectItem value="mina wala">mina wala</SelectItem>
                  <SelectItem value="banane wala">banane wala</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <Panel
            title="Individual Karigar Profiles Directory"
            subtitle="Click on any Karigar to view their balance passbook, job history, and stock register"
            action={
              !isKarigarUser && (
                <Button size="sm" onClick={handleOpenNewKarigarModal} className="h-8 text-xs gap-1.5 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-lg shadow-2xs">
                  <Plus className="size-3.5" /> Add Karigar
                </Button>
              )
            }
          >
            <div className="rounded-xl border border-border/80 overflow-x-auto bg-card shadow-2xs">
              <Table className="text-xs">
                <TableHeader className="bg-muted/50 border-b border-border/80">
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="w-24 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">ID</TableHead>
                    <TableHead className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Artisan / Karigar Name</TableHead>
                    <TableHead className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Phone</TableHead>
                    <TableHead className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Specialization</TableHead>
                    <TableHead className="text-right text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">Gold Issued (Debit / Dr)</TableHead>
                    <TableHead className="text-right text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">Gold Returned (Credit / Cr)</TableHead>
                    <TableHead className="text-right text-[11px] font-bold uppercase tracking-wider text-foreground">Fine Balance (Debit / Credit)</TableHead>
                    <TableHead className="text-right text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">Cash Balance</TableHead>
                    <TableHead className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Status</TableHead>
                    <TableHead className="text-right w-44 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredKarigars.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={10} className="py-12 text-center">
                        <div className="flex flex-col items-center justify-center max-w-sm mx-auto">
                          <div className="size-11 rounded-xl bg-muted/80 border border-border/80 flex items-center justify-center text-muted-foreground mb-3 shadow-2xs">
                            <UserCheck className="size-5 text-amber-600 dark:text-amber-400" />
                          </div>
                          <p className="text-sm font-bold text-foreground">No Karigar Profiles Found</p>
                          <p className="text-xs text-muted-foreground mt-1 mb-4">
                            Register artisan goldsmiths and specialists to track metal issuance and stock vouchers.
                          </p>
                          <Button
                            size="sm"
                            onClick={handleOpenNewKarigarModal}
                            className="h-8 text-xs gap-1.5 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-lg shadow-2xs"
                          >
                            <Plus className="size-3.5" /> Add First Karigar
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ) : (
                    (() => {
                      const totalPages = Math.ceil(filteredKarigars.length / 15) || 1;
                      const currentPage = Math.min(karigarListPage, totalPages);
                      const pagedKarigars = filteredKarigars.slice((currentPage - 1) * 15, currentPage * 15);
                      return pagedKarigars.map((k) => (
                        <TableRow key={k._id || k.code} className="hover:bg-amber-500/5 transition-colors text-xs cursor-pointer" onClick={() => handleOpenKarigarProfile(k)}>
                          <TableCell className="num font-black text-amber-700 dark:text-amber-400">{k.code}</TableCell>
                          <TableCell className="font-extrabold text-foreground">
                            <div className="flex items-center gap-2">
                              <div className="size-7 rounded-full bg-amber-600 text-white font-bold text-xs flex items-center justify-center shrink-0">
                                {k.name.charAt(0)}
                              </div>
                              <div>
                                <div className="font-extrabold text-amber-950 dark:text-amber-200">{k.name}</div>
                                {k.isSubSupplier && (
                                  <Badge variant="outline" className="text-[9px] bg-blue-100 text-blue-900 border-blue-300 font-bold px-1 py-0">
                                    Sub-Supplier
                                  </Badge>
                                )}
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="num font-semibold">{k.phone || "—"}</TableCell>
                          <TableCell>
                            <Badge variant="outline" className="text-[11px] font-semibold bg-amber-50 text-amber-800 border-amber-200">
                              {k.specialization || "Artisan"}
                            </Badge>
                          </TableCell>

                          {/* GOLD ISSUED */}
                          <TableCell className="num text-right font-bold text-amber-900 dark:text-amber-200">
                            <div className="flex flex-col items-end">
                              <span className="font-mono font-black text-xs text-amber-900 dark:text-amber-300">
                                {(Number(k.issued || 0)).toFixed(3)} g
                              </span>
                              <span className="text-[9px] text-muted-foreground font-semibold">
                                Issued / Debit (Dr)
                              </span>
                            </div>
                          </TableCell>

                          {/* GOLD RETURNED */}
                          <TableCell className="num text-right font-bold text-emerald-900 dark:text-emerald-200">
                            <div className="flex flex-col items-end">
                              <span className="font-mono font-black text-xs text-emerald-700 dark:text-emerald-300">
                                {(Number(k.returned || 0)).toFixed(3)} g
                              </span>
                              <span className="text-[9px] text-muted-foreground font-semibold">
                                Returned / Credit (Cr)
                              </span>
                            </div>
                          </TableCell>

                          {/* FINE BALANCE (LENA / DENA) */}
                          <TableCell className="num text-right font-black bg-amber-500/5 px-3">
                            {(() => {
                              const bal = k.netGoldDue || 0;
                              if (bal > 0) {
                                return (
                                  <div className="flex flex-col items-end">
                                    <span className="text-rose-700 dark:text-rose-300 font-black text-xs font-mono">
                                      ⚠️ Due (Dr): {bal.toFixed(3)} g
                                    </span>
                                    <Badge className="bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 border-rose-300 font-extrabold text-[9px] px-1.5 py-0">
                                      Artisan Due (Dr)
                                    </Badge>
                                  </div>
                                );
                              } else if (bal < 0) {
                                return (
                                  <div className="flex flex-col items-end">
                                    <span className="text-emerald-700 dark:text-emerald-300 font-black text-xs font-mono">
                                      ✓ Advance (Cr): {Math.abs(bal).toFixed(3)} g
                                    </span>
                                    <Badge className="bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border-emerald-300 font-black text-[9px] px-1.5 py-0">
                                      Artisan Credit (Cr)
                                    </Badge>
                                  </div>
                                );
                              }
                              return <span className="text-muted-foreground font-semibold text-xs">0.000 g (Settled)</span>;
                            })()}
                          </TableCell>
                          <TableCell className="num text-right font-bold text-emerald-700">
                            {inr(k.cashBalance || 0)}
                          </TableCell>
                          <TableCell>
                            <StatusPill status={k.status || "Active"} />
                          </TableCell>
                          <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                            <div className="flex items-center justify-end gap-1">
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 text-[11px] font-bold gap-1 bg-amber-50 border-amber-300 text-amber-900 hover:bg-amber-100"
                                onClick={() => handleOpenKarigarProfile(k)}
                              >
                                <User className="size-3.5" /> View Profile
                              </Button>
                              {!isKarigarUser && (
                                <>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="h-7 text-[11px] font-semibold gap-1 bg-rose-50 hover:bg-rose-100 border-rose-200 text-rose-700 dark:bg-rose-950/30 dark:border-rose-800 dark:text-rose-300"
                                    onClick={() => handleClearKarigarProfile(k)}
                                    disabled={clearingProfile}
                                    title={`Clear profile transactions of ${k.name} without deleting ID (${k.code})`}
                                  >
                                    <RotateCcw className="size-3" /> Clear Profile
                                  </Button>
                                  <Button
                                    size="icon"
                                    variant="ghost"
                                    className="size-7 text-destructive hover:bg-destructive/10"
                                    onClick={() => handleDeleteKarigar(k)}
                                    title={`Delete Karigar ${k.name}`}
                                  >
                                    <Trash2 className="size-3.5" />
                                  </Button>
                                </>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      ));
                    })()
                  )}
                </TableBody>
              </Table>
            </div>
            {filteredKarigars.length > 0 && (
              <div className="flex items-center justify-between px-3 py-2 bg-muted/30 border border-border/60 rounded-xl text-xs mt-2">
                <span className="text-muted-foreground font-medium">
                  Showing {(Math.min(karigarListPage, Math.ceil(filteredKarigars.length / 15) || 1) - 1) * 15 + 1} to {Math.min(Math.min(karigarListPage, Math.ceil(filteredKarigars.length / 15) || 1) * 15, filteredKarigars.length)} of {filteredKarigars.length} entries (15 per page)
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 text-xs px-2 gap-1"
                    disabled={karigarListPage <= 1}
                    onClick={() => setKarigarListPage((p) => Math.max(1, p - 1))}
                  >
                    <ChevronLeft className="size-3.5" /> Previous
                  </Button>
                  <span className="font-bold text-muted-foreground">
                    Page {Math.min(karigarListPage, Math.ceil(filteredKarigars.length / 15) || 1)} of {Math.ceil(filteredKarigars.length / 15) || 1}
                  </span>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 text-xs px-2 gap-1"
                    disabled={karigarListPage >= (Math.ceil(filteredKarigars.length / 15) || 1)}
                    onClick={() => setKarigarListPage((p) => Math.min(Math.ceil(filteredKarigars.length / 15) || 1, p + 1))}
                  >
                    Next <ChevronRight className="size-3.5" />
                  </Button>
                </div>
              </div>
            )}
          </Panel>
        </TabsContent>
      </Tabs>

      {/* DEDICATED INDIVIDUAL KARIGAR PROFILE & ISOLATED STATEMENT MODAL */}
      <Dialog open={isProfileModalOpen} onOpenChange={setIsProfileModalOpen}>
        <DialogContent id="print-statement" className={`${isProfileFullScreen ? "w-[98vw] max-w-[98vw] sm:max-w-[98vw] h-[96vh] max-h-[96vh]" : "sm:max-w-5xl max-h-[92vh]"} border-amber-400 shadow-2xl overflow-y-auto p-4 sm:p-6 bg-background transition-all duration-200 print:max-w-none print:w-full print:border-none print:shadow-none print:p-0 print:m-0 print:static print:transform-none`}>
          {selectedProfileKarigar && (
            <div className="space-y-4 text-xs">
              <DialogHeader className="border-b border-border pb-3">
                <DialogTitle className="flex items-center justify-between text-base font-bold">
                  <div className="flex items-center gap-2.5">
                    <div className="size-10 rounded-full bg-amber-600 text-white font-extrabold text-sm flex items-center justify-center shadow-md">
                      {selectedProfileKarigar.name.charAt(0)}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-lg font-black text-amber-950 dark:text-amber-200">{selectedProfileKarigar.name}</span>
                        <Badge className="bg-amber-600 text-white font-mono font-bold text-xs">{selectedProfileKarigar.code}</Badge>
                        {selectedProfileKarigar.isSubSupplier && (
                          <Badge variant="outline" className="bg-blue-100 text-blue-900 border-blue-300 font-bold text-[10px]">Sub-Supplier</Badge>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground font-normal">
                        Username ID: <strong className="text-primary font-mono">{selectedProfileKarigar.username}</strong> | Phone: <strong>{selectedProfileKarigar.phone}</strong> | Spec: <strong>{selectedProfileKarigar.specialization}</strong>
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 print:hidden">
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 text-xs gap-1 font-bold border-amber-300"
                      onClick={() => setIsProfileFullScreen(!isProfileFullScreen)}
                      title={isProfileFullScreen ? "Restore Window" : "Open Full Page"}
                    >
                      {isProfileFullScreen ? <Minimize2 className="size-3.5" /> : <Maximize2 className="size-3.5" />}
                      {isProfileFullScreen ? "Restore Window" : "Full Page"}
                    </Button>
                    <Button size="sm" variant="outline" className="h-8 text-xs gap-1 font-bold border-amber-300" onClick={handlePrintKarigarPassbook}>
                      <Printer className="size-3.5" /> Print Individual Passbook
                    </Button>
                    {!isKarigarUser && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 text-xs gap-1 font-bold bg-rose-50 hover:bg-rose-100 border-rose-300 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800 shadow-2xs"
                        onClick={() => handleClearKarigarProfile(selectedProfileKarigar)}
                        disabled={clearingProfile}
                        title="Clear all transactions, vouchers, and reset balances without deleting Karigar ID"
                      >
                        {clearingProfile ? <Loader2 className="size-3.5 animate-spin" /> : <RotateCcw className="size-3.5" />}
                        Clear Profile
                      </Button>
                    )}
                  </div>
                </DialogTitle>
              </DialogHeader>

              {/* Individual Karigar Isolated Balances Cards */}
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-300 shadow-2xs">
                  <span className="text-[10px] text-amber-900 dark:text-amber-300 font-bold uppercase block">Fine Gold Balance</span>
                  {(() => {
                    const bal = profileData.summary?.goldFineBalance !== undefined
                      ? profileData.summary.goldFineBalance
                      : (selectedProfileKarigar.fineGoldBalance || 0);
                    return (
                      <div className="flex items-baseline gap-1">
                        <span className={`text-lg font-black font-mono ${bal < 0 ? "text-emerald-700 dark:text-emerald-300" : bal > 0 ? "text-rose-700 dark:text-rose-300" : "text-muted-foreground"}`}>
                          {bal < 0 ? `+${grams(Math.abs(bal))}` : bal > 0 ? `-${grams(bal)}` : "0.000 g"}
                        </span>
                        <span className={`text-[10px] font-extrabold ${bal < 0 ? "text-emerald-700 dark:text-emerald-300" : bal > 0 ? "text-rose-700 dark:text-rose-300" : "text-muted-foreground"}`}>
                          {bal < 0 ? "(Metal Added / Cr)" : bal > 0 ? "(Metal Deducted / Dr)" : "(Settled)"}
                        </span>
                      </div>
                    );
                  })()}
                </div>

                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-300 shadow-2xs">
                  <span className="text-[10px] text-emerald-900 dark:text-emerald-300 font-bold uppercase block">Cash Balance</span>
                  <span className="text-lg font-black font-mono text-emerald-700 dark:text-emerald-200">
                    {inr(selectedProfileKarigar.cashBalance || profileData.summary?.cashBalance || 0)}
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-300 shadow-2xs">
                  <span className="text-[10px] text-amber-900 dark:text-amber-300 font-bold uppercase block">Voucher Transactions</span>
                  <span className="text-lg font-black font-mono text-amber-800 dark:text-amber-200">
                    {(profileData.vouchers?.length || profileData.registerRows?.length || 0)} Entries
                  </span>
                </div>
              </div>

              {/* Detailed Metal Summary Breakdown Banner */}
              {profileData.summary && (
                <div className="p-3 rounded-xl bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-950/40 dark:to-orange-950/40 border border-amber-300 flex flex-wrap items-center justify-between gap-3 text-xs font-bold">
                  <div className="flex items-center gap-4">
                    <div>
                      <span className="text-[10px] text-muted-foreground block">Total Fine Issued</span>
                      <span className="font-mono text-amber-900 font-extrabold">{grams(profileData.summary.totalIssuedFine || 0)}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-muted-foreground block">Total Fine Returned</span>
                      <span className="font-mono text-emerald-800 font-extrabold">{grams(profileData.summary.totalReceivedFine || 0)}</span>
                    </div>
                  </div>

                  <div>
                    {(() => {
                      const netBal = profileData.summary.goldFineBalance || 0;
                      if (netBal < 0) {
                        return (
                          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-100 text-emerald-950 border border-emerald-400 font-black">
                            <span className="text-sm">+ Metal Added by Karigar:</span>
                            <span className="font-mono text-base font-black text-emerald-700">{grams(Math.abs(netBal))}</span>
                            <span className="text-[10px] font-bold text-emerald-900 ml-1">(Store owes Karigar)</span>
                          </div>
                        );
                      } else if (netBal > 0) {
                        return (
                          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-100 text-rose-950 border border-rose-400 font-black">
                            <span className="text-sm">- Metal Deducted / Loss (Dr):</span>
                            <span className="font-mono text-base font-black text-rose-700">-{grams(netBal)}</span>
                            <span className="text-[10px] font-bold text-rose-900 ml-1">(Karigar owes Store)</span>
                          </div>
                        );
                      }
                      return (
                        <div className="px-3 py-1.5 rounded-lg bg-muted text-muted-foreground font-bold">
                          Entire Metal Balance Settled (0.000 g)
                        </div>
                      );
                    })()}
                  </div>
                </div>
              )}

              {/* Sub-Tabs for Isolated Profile View */}
              <Tabs defaultValue="stock-register" className="w-full">
                <TabsList className="bg-muted/50 p-1 border border-border rounded-xl print:hidden">
                  <TabsTrigger value="stock-register" className="text-xs font-bold gap-1">
                    <Scale className="size-3.5" /> Isolated Stock Register ({profileData.registerRows?.length || 0})
                  </TabsTrigger>
                  <TabsTrigger value="ledger" className="text-xs font-bold gap-1">
                    <Receipt className="size-3.5" /> Financial & Metal Ledger ({profileData.ledgerEntries?.length || 0})
                  </TabsTrigger>
                </TabsList>

                {/* Sub-Tab 1: Isolated Stock Register */}
                <TabsContent value="stock-register" className="mt-3">
                  {(() => {
                    const regRows = profileData.registerRows || [];
                    const receiveRows = regRows.filter((r: any) => r.type === "R");
                    const totalPages = Math.ceil(regRows.length / 15) || 1;
                    const currentPage = Math.min(profileRegPage, totalPages);
                    const pagedRows = regRows.slice((currentPage - 1) * 15, currentPage * 15);

                    return (
                      <>
                        {receiveRows.length > 0 && (
                          <div className="mb-3 p-3 bg-gradient-to-r from-amber-500/15 via-amber-500/5 to-amber-500/10 border border-amber-300 dark:border-amber-700/60 rounded-xl flex flex-wrap items-center justify-between gap-2 shadow-2xs">
                            <div className="flex items-center gap-2">
                              <Sparkles className="size-4 text-amber-600 shrink-0 animate-pulse" />
                              <div>
                                <span className="font-extrabold text-xs text-amber-950 dark:text-amber-100 flex items-center gap-2">
                                  <span>{receiveRows.length} Received / Manufactured Item(s) in {selectedProfileKarigar.name}'s Profile</span>
                                  <Badge className="bg-amber-600 text-white font-bold text-[10px]">
                                    Ready for Step 2 Jadau & Step 3 Polish
                                  </Badge>
                                </span>
                                <div className="text-[11px] text-muted-foreground font-medium">
                                  Fine gold is credited in khata. Continue process to add Jadau (Stone Setting), Polish Lab & Inward to Inventory!
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-2">
                              <Button
                                size="sm"
                                onClick={() => handleOpenReceiveWizardForItems(selectedProfileKarigar._id || selectedProfileKarigar.code, receiveRows, 2)}
                                className="h-7 text-xs px-3 font-black bg-amber-600 hover:bg-amber-700 text-white gap-1 shadow-sm"
                              >
                                <Sparkles className="size-3" /> ⚡ Send All ({receiveRows.length}) Items to Step 2 (Jadau) ➔
                              </Button>
                            </div>
                          </div>
                        )}

                        <div className="rounded-xl border border-border/80 overflow-x-auto">
                          <Table className="text-xs">
                            <TableHeader className="bg-amber-500/10 text-[11px] uppercase font-bold">
                              <TableRow>
                                <TableHead>Date</TableHead>
                                <TableHead>TYPE</TableHead>
                                <TableHead>Ref.no</TableHead>
                                <TableHead>Item Name</TableHead>
                                <TableHead>Stamp</TableHead>
                                <TableHead className="text-right">Pc</TableHead>
                                <TableHead className="text-right">GR.Wt</TableHead>
                                <TableHead className="text-right">Wt</TableHead>
                                <TableHead className="text-right">Tunch</TableHead>
                                <TableHead className="text-right">Wstg</TableHead>
                                <TableHead className="text-right font-extrabold text-amber-900 dark:text-amber-300">Fine Gold</TableHead>
                                <TableHead className="text-center print:hidden w-36">Action</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {loadingProfile ? (
                                <TableRow>
                                  <TableCell colSpan={12} className="py-8 text-center text-muted-foreground">
                                    <Loader2 className="size-4 animate-spin inline mr-2" /> Loading {selectedProfileKarigar.name}'s isolated register...
                                  </TableCell>
                                </TableRow>
                              ) : regRows.length === 0 ? (
                                <TableRow>
                                  <TableCell colSpan={12} className="py-8 text-center text-muted-foreground">
                                    No voucher history for {selectedProfileKarigar.name}.
                                  </TableCell>
                                </TableRow>
                              ) : (
                                pagedRows.map((r: any, idx: number) => (
                                  <TableRow key={idx}>
                                    <TableCell className="text-muted-foreground">{r.date}</TableCell>
                                    <TableCell>
                                      <Badge className={r.type === "I" ? "bg-amber-600 text-white font-bold text-[10px]" : "bg-emerald-600 text-white font-bold text-[10px]"}>
                                        {r.type}
                                      </Badge>
                                    </TableCell>
                                    <TableCell className="font-bold text-amber-700">{r.refNo}</TableCell>
                                    <TableCell className="font-medium">{r.itemName}</TableCell>
                                    <TableCell>{r.stamp || "—"}</TableCell>
                                    <TableCell className="num text-right">{r.pc || "—"}</TableCell>
                                    <TableCell className="num text-right">{r.grWt ? r.grWt.toFixed(3) : "—"}</TableCell>
                                    <TableCell className="num text-right font-bold">{r.wt ? r.wt.toFixed(3) : "—"}</TableCell>
                                    <TableCell className="num text-right text-muted-foreground">{r.tunch ? r.tunch.toFixed(2) : "—"}</TableCell>
                                    <TableCell className="num text-right text-muted-foreground">{r.wstg ? r.wstg.toFixed(2) : "—"}</TableCell>
                                    <TableCell className="num text-right font-black text-amber-800 dark:text-amber-300">{r.fine ? r.fine.toFixed(3) : "0.000"}</TableCell>
                                    <TableCell className="text-center print:hidden">
                                      <div className="flex items-center justify-center gap-1">
                                        {r.type === "R" && (
                                          <Button
                                            size="sm"
                                            variant="outline"
                                            className="h-6 text-[11px] px-2 gap-1 border-amber-300 text-amber-900 bg-amber-50 dark:bg-slate-900 font-bold hover:bg-amber-100 hover:text-amber-950 shrink-0"
                                            title="Send this item to Step 2: Jadau & Polish"
                                            onClick={() => handleOpenReceiveWizardForItems(selectedProfileKarigar._id || selectedProfileKarigar.code, [r], 2)}
                                          >
                                            <Sparkles className="size-3 text-amber-600" /> Step 2 (Jadau)
                                          </Button>
                                        )}
                                        <Button
                                          size="icon"
                                          variant="ghost"
                                          className="h-6 w-6 text-rose-600 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/50 shrink-0"
                                          title="Delete Metal & Restock to Inventory"
                                          onClick={() => handleDeleteVoucherRow(r)}
                                        >
                                          <Trash2 className="size-3" />
                                        </Button>
                                      </div>
                                    </TableCell>
                                  </TableRow>
                                ))
                              )}
                            </TableBody>
                          </Table>
                        </div>
                        {regRows.length > 0 && (
                          <div className="flex items-center justify-between px-3 py-2 bg-muted/30 border border-border/60 rounded-xl text-xs mt-2 print:hidden">
                            <span className="text-muted-foreground font-medium">
                              Showing {(currentPage - 1) * 15 + 1} to {Math.min(currentPage * 15, regRows.length)} of {regRows.length} entries (15 per page)
                            </span>
                            <div className="flex items-center gap-2">
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 text-xs px-2 gap-1"
                                disabled={currentPage <= 1}
                                onClick={() => setProfileRegPage((p) => Math.max(1, p - 1))}
                              >
                                <ChevronLeft className="size-3.5" /> Previous
                              </Button>
                              <span className="font-bold text-muted-foreground">
                                Page {currentPage} of {totalPages}
                              </span>
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 text-xs px-2 gap-1"
                                disabled={currentPage >= totalPages}
                                onClick={() => setProfileRegPage((p) => Math.min(totalPages, p + 1))}
                              >
                                Next <ChevronRight className="size-3.5" />
                              </Button>
                            </div>
                          </div>
                        )}
                      </>
                    );
                  })()}
                </TabsContent>

                {/* Sub-Tab 2: Isolated Ledger Entries */}
                <TabsContent value="ledger" className="mt-3">
                  {(() => {
                    const ledgerRows = profileData.ledgerEntries || [];
                    const totalPages = Math.ceil(ledgerRows.length / 15) || 1;
                    const currentPage = Math.min(profileLedgerPage, totalPages);
                    const pagedRows = ledgerRows.slice((currentPage - 1) * 15, currentPage * 15);

                    return (
                      <>
                        <div className="rounded-xl border border-border overflow-x-auto">
                          <Table className="text-xs">
                            <TableHeader className="bg-muted/40 font-bold">
                              <TableRow>
                                <TableHead>Date</TableHead>
                                <TableHead>Voucher</TableHead>
                                <TableHead>Particulars</TableHead>
                                <TableHead className="text-right">Debit</TableHead>
                                <TableHead className="text-right">Credit</TableHead>
                                <TableHead className="text-center print:hidden w-16">Action</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {ledgerRows.length === 0 ? (
                                <TableRow>
                                  <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">
                                    No ledger transactions recorded for {selectedProfileKarigar.name}.
                                  </TableCell>
                                </TableRow>
                              ) : (
                                pagedRows.map((e: any, idx: number) => (
                                  <TableRow key={idx}>
                                    <TableCell className="text-muted-foreground">{e.date}</TableCell>
                                    <TableCell className="font-bold text-amber-700">{e.vno || e.voucher}</TableCell>
                                    <TableCell className="font-medium">{e.particulars}</TableCell>
                                    <TableCell className="num text-right font-bold text-rose-600">{e.debit ? (e.debit > 100 ? inr(e.debit) : grams(e.debit)) : "—"}</TableCell>
                                    <TableCell className="num text-right font-bold text-emerald-600">{e.credit ? (e.credit > 100 ? inr(e.credit) : grams(e.credit)) : "—"}</TableCell>
                                    <TableCell className="text-center print:hidden">
                                      <Button
                                        size="icon"
                                        variant="ghost"
                                        className="h-7 w-7 text-rose-600 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/50"
                                        title="Delete Metal & Restock to Inventory"
                                        onClick={() => handleDeleteVoucherRow({ refNo: e.vno || e.voucher, itemName: e.particulars || "Transaction", wt: e.debit || e.credit })}
                                      >
                                        <Trash2 className="size-3.5" />
                                      </Button>
                                    </TableCell>
                                  </TableRow>
                                ))
                              )}
                            </TableBody>
                          </Table>
                        </div>
                        {ledgerRows.length > 0 && (
                          <div className="flex items-center justify-between px-3 py-2 bg-muted/30 border border-border/60 rounded-xl text-xs mt-2 print:hidden">
                            <span className="text-muted-foreground font-medium">
                              Showing {(currentPage - 1) * 15 + 1} to {Math.min(currentPage * 15, ledgerRows.length)} of {ledgerRows.length} entries (15 per page)
                            </span>
                            <div className="flex items-center gap-2">
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 text-xs px-2 gap-1"
                                disabled={currentPage <= 1}
                                onClick={() => setProfileLedgerPage((p) => Math.max(1, p - 1))}
                              >
                                <ChevronLeft className="size-3.5" /> Previous
                              </Button>
                              <span className="font-bold text-muted-foreground">
                                Page {currentPage} of {totalPages}
                              </span>
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 text-xs px-2 gap-1"
                                disabled={currentPage >= totalPages}
                                onClick={() => setProfileLedgerPage((p) => Math.min(totalPages, p + 1))}
                              >
                                Next <ChevronRight className="size-3.5" />
                              </Button>
                            </div>
                          </div>
                        )}
                      </>
                    );
                  })()}
                </TabsContent>
              </Tabs>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* DIALOG 1: ISSUE METAL TO KARIGAR */}
      <Dialog open={isStkIssueModalOpen} onOpenChange={setIsStkIssueModalOpen}>
        <DialogContent className="max-w-5xl w-full max-h-[92vh] border border-border shadow-2xl flex flex-col overflow-hidden p-0 bg-background rounded-2xl">
          <form onSubmit={handleStkIssueSubmit} className="flex flex-col h-full overflow-hidden">
            <DialogHeader className="p-5 pb-4 border-b border-border bg-muted/30">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex size-10 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30">
                    <Scale className="size-5" />
                  </div>
                  <div>
                    <DialogTitle className="text-base font-bold text-foreground flex items-center gap-2">
                      Issue Metal to Karigar
                      <Badge variant="outline" className="font-mono text-[11px] font-semibold text-amber-700 dark:text-amber-400 border-amber-300 dark:border-amber-700 bg-amber-50/50 dark:bg-amber-950/30">
                        {vchSeries || "STK ISSUE M"}
                      </Badge>
                    </DialogTitle>
                    <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                      Allocate fine bullion or stock metal directly from inventory to artisan account
                    </DialogDescription>
                  </div>
                </div>
                {(() => {
                  const targetK = karigarList.find((k) => k.name === vchAccount || (k._id || k.code) === vchAccount);
                  if (!targetK) return null;
                  return (
                    <div className="hidden sm:flex flex-col items-end text-xs">
                      <span className="text-muted-foreground text-[11px]">Current Fine Balance</span>
                      <span className={`font-mono font-bold ${(targetK.fineGoldBalance || 0) > 0 ? "text-amber-600 dark:text-amber-400" : "text-foreground"}`}>
                        {(targetK.fineGoldBalance || 0).toFixed(3)} g
                      </span>
                    </div>
                  );
                })()}
              </div>
            </DialogHeader>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {/* Header Info Card: Karigar Selection, Date, Bill No */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 p-3.5 rounded-xl bg-muted/40 border border-border/80 text-xs">
                <div>
                  <Label className="font-semibold text-foreground text-xs mb-1.5 block">
                    Select Karigar / Artisan <span className="text-destructive">*</span>
                  </Label>
                  <Select value={vchAccount} onValueChange={setVchAccount}>
                    <SelectTrigger className="h-9 text-xs bg-background font-medium border-input">
                      <SelectValue placeholder="Choose artisan / karigar..." />
                    </SelectTrigger>
                    <SelectContent className="max-h-60">
                      {karigarList.map((k) => (
                        <SelectItem key={k._id || k.code} value={k.name}>
                          <div className="flex items-center justify-between gap-3 w-full">
                            <span>{k.name} ({k.code})</span>
                            <span className="text-[11px] text-muted-foreground font-mono">
                              Bal: {(k.fineGoldBalance || 0).toFixed(3)}g
                            </span>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label className="font-semibold text-foreground text-xs mb-1.5 block">Issue Date</Label>
                  <Input
                    value={vchDate}
                    onChange={(e) => setVchDate(e.target.value)}
                    className="h-9 text-xs font-medium bg-background"
                  />
                </div>

                <div>
                  <Label className="font-semibold text-foreground text-xs mb-1.5 block">Voucher / Bill No</Label>
                  <Input
                    value={vchBillNo}
                    onChange={(e) => setVchBillNo(e.target.value)}
                    placeholder="e.g. IVL-101"
                    className="h-9 text-xs font-mono font-medium bg-background"
                  />
                </div>
              </div>

              {/* Items Section - Row & Column Table Form */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-xs font-bold text-foreground">Metal Issue Items</h4>
                    <p className="text-[11px] text-muted-foreground">Select from inventory stock or enter metal details directly</p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 text-xs gap-1 font-semibold border-border hover:bg-accent"
                    onClick={addVchRow}
                  >
                    <Plus className="size-3.5 text-primary" /> Add Metal Line
                  </Button>
                </div>

                <div className="rounded-xl border border-border overflow-x-auto bg-card">
                  <Table className="w-full text-xs min-w-[840px]">
                    <TableHeader className="bg-muted/60 font-semibold text-[11px] text-muted-foreground uppercase border-b border-border">
                      <TableRow className="hover:bg-transparent">
                        <TableHead className="w-10 px-2.5 py-2.5 text-center">#</TableHead>
                        <TableHead className="w-[26%] px-3 py-2.5">Select from Inventory</TableHead>
                        <TableHead className="w-[24%] px-3 py-2.5">Name</TableHead>
                        <TableHead className="w-[12%] px-2.5 py-2.5 text-center">Stamp</TableHead>
                        <TableHead className="w-[13%] px-2.5 py-2.5 text-right">Wt (g)</TableHead>
                        <TableHead className="w-[11%] px-2.5 py-2.5 text-right">Tounch (%)</TableHead>
                        <TableHead className="w-[14%] px-2.5 py-2.5 text-right font-bold text-amber-700 dark:text-amber-400">Fine (g)</TableHead>
                        <TableHead className="w-10 px-2 py-2.5 text-center"></TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {vchItems.map((row, idx) => (
                        <TableRow key={idx} className="hover:bg-muted/30 transition-colors">
                          {/* Row Index */}
                          <TableCell className="p-2 text-center align-middle font-mono text-muted-foreground font-semibold text-xs">
                            {idx + 1}
                          </TableCell>

                          {/* Inventory Lot Selector Dropdown */}
                          <TableCell className="p-2 align-middle">
                            <Select
                              value={row.sourceLotId || "manual"}
                              onValueChange={(val) => updateVchRow(idx, "sourceLotId", val)}
                            >
                              <SelectTrigger className="h-9 text-xs bg-background border-border">
                                <SelectValue placeholder="Pick from inventory..." />
                              </SelectTrigger>
                              <SelectContent className="max-h-60">
                                <SelectItem value="manual" className="font-semibold text-muted-foreground">
                                  Custom / Manual Metal Entry
                                </SelectItem>
                                {inventoryLots
                                  .filter((l) => (Number(l.currentNetWeight !== undefined && l.currentNetWeight !== null ? l.currentNetWeight : (l.weight || l.grossWeight || 0))) > 0)
                                  .map((lot) => {
                                    const avail = (Number(lot.currentNetWeight !== undefined && lot.currentNetWeight !== null ? lot.currentNetWeight : (lot.weight || lot.grossWeight || 0))).toFixed(3);
                                    return (
                                      <SelectItem key={lot._id || lot.lot} value={lot._id || lot.lot}>
                                        <span className="font-medium">{lot.itemName}</span>{" "}
                                        <span className="text-[11px] text-muted-foreground">({lot.stamp || lot.purity || "24K"} • {avail}g avail)</span>
                                      </SelectItem>
                                    );
                                  })}
                              </SelectContent>
                            </Select>
                          </TableCell>

                          {/* Metal / Item Name */}
                          <TableCell className="p-2 align-middle">
                            <Input
                              value={row.itemName}
                              onChange={(e) => updateVchRow(idx, "itemName", e.target.value)}
                              placeholder="Metal Name (e.g. Fine Gold 24K)"
                              className="h-9 text-xs font-semibold bg-background"
                            />
                          </TableCell>

                          {/* Stamp */}
                          <TableCell className="p-2 align-middle">
                            <Input
                              value={row.stamp}
                              onChange={(e) => updateVchRow(idx, "stamp", e.target.value)}
                              placeholder="24K, 22K"
                              className="h-9 text-xs font-bold text-center bg-background uppercase"
                            />
                          </TableCell>

                          {/* Weight (Clean Manual Input) */}
                          <TableCell className="p-2 align-middle">
                            <Input
                              type="number"
                              step="any"
                              value={row.grossWeight === 0 ? "" : row.grossWeight}
                              onChange={(e) => updateVchRow(idx, "grossWeight", e.target.value)}
                              placeholder="0.000"
                              className="h-9 text-xs font-mono text-right font-bold bg-background [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                            />
                          </TableCell>

                          {/* Tounch (Clean Manual Input) */}
                          <TableCell className="p-2 align-middle">
                            <Input
                              type="number"
                              step="any"
                              value={row.tunch === 0 ? "" : row.tunch}
                              onChange={(e) => updateVchRow(idx, "tunch", e.target.value)}
                              placeholder="99.9"
                              className="h-9 text-xs font-mono text-right font-semibold bg-background [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                            />
                          </TableCell>

                          {/* Fine (Auto Calculated) */}
                          <TableCell className="p-2 align-middle">
                            <Input
                              readOnly
                              tabIndex={-1}
                              value={`${(Number(row.fineGold) || 0).toFixed(3)} g`}
                              className="h-9 text-xs font-mono font-bold text-right bg-amber-50/70 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border-amber-300/80 dark:border-amber-700/80 cursor-default focus-visible:ring-0"
                            />
                          </TableCell>

                          {/* Remove Button */}
                          <TableCell className="p-2 text-center align-middle">
                            {vchItems.length > 1 && (
                              <Button
                                type="button"
                                size="icon"
                                variant="ghost"
                                className="size-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                                onClick={() => removeVchRow(idx)}
                              >
                                <Minus className="size-4" />
                              </Button>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>

              {/* Total Summary Footer */}
              {(() => {
                const totGross = vchItems.reduce((sum, r) => sum + (parseFloat(r.grossWeight) || 0), 0);
                const totFine = vchItems.reduce((sum, r) => sum + (parseFloat(r.fineGold) || 0), 0);

                return (
                  <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-muted/40 border border-border/80 text-xs">
                    <span className="text-muted-foreground font-medium">
                      Summary: <span className="font-bold text-foreground">{vchItems.length} Metal Line{vchItems.length > 1 ? "s" : ""}</span>
                    </span>
                    <div className="flex items-center gap-4">
                      <span>Total Wt: <span className="font-mono font-bold text-foreground">{totGross.toFixed(3)} g</span></span>
                      <span className="px-3 py-1 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-800 dark:text-amber-300 font-bold font-mono">
                        Total Fine Gold: {totFine.toFixed(3)} g
                      </span>
                    </div>
                  </div>
                );
              })()}
            </div>

            <DialogFooter className="p-4 border-t border-border bg-muted/30 flex items-center justify-end gap-2">
              <Button type="button" variant="outline" className="h-9 text-xs font-semibold" onClick={() => setIsStkIssueModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" className="h-9 text-xs gap-2 font-bold bg-amber-600 hover:bg-amber-700 text-white shadow-sm px-6">
                <Hammer className="size-4" /> Save Issue Voucher
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* DIALOG 2: RECEIVE METAL / GOODS FROM KARIGAR */}
      <Dialog open={isStkReceiveModalOpen} onOpenChange={setIsStkReceiveModalOpen}>
        <DialogContent className="max-w-5xl w-full max-h-[92vh] border border-border shadow-2xl flex flex-col overflow-hidden p-0 bg-background rounded-2xl">
          <form onSubmit={handleStkReceiveSubmit} className="flex flex-col h-full overflow-hidden">
            <DialogHeader className="p-5 pb-4 border-b border-border bg-muted/30">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex size-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                    <Boxes className="size-5" />
                  </div>
                  <div>
                    <DialogTitle className="text-base font-bold text-foreground flex items-center gap-2">
                      Receive Metal & Goods from Karigar
                      <Badge variant="outline" className="font-mono text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 border-emerald-300 dark:border-emerald-700 bg-emerald-50/50 dark:bg-emerald-950/30">
                        {recSeries || "STK RECEIVE M"}
                      </Badge>
                    </DialogTitle>
                    <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                      Receive finished jewellery, scrap metal, or bullion back into stock vault
                    </DialogDescription>
                  </div>
                </div>
              </div>
            </DialogHeader>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {/* Header Info Card */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 p-3.5 rounded-xl bg-muted/40 border border-border/80 text-xs">
                <div>
                  <Label className="font-semibold text-foreground text-xs mb-1.5 block">
                    Select Karigar / Artisan <span className="text-destructive">*</span>
                  </Label>
                  <Select value={recAccount} onValueChange={setRecAccount}>
                    <SelectTrigger className="h-9 text-xs bg-background font-medium border-input">
                      <SelectValue placeholder="Choose artisan / karigar..." />
                    </SelectTrigger>
                    <SelectContent className="max-h-60">
                      {karigarList.map((k) => (
                        <SelectItem key={k._id || k.code} value={k.name}>
                          <div className="flex items-center justify-between gap-3 w-full">
                            <span>{k.name} ({k.code})</span>
                            <span className="text-[11px] text-muted-foreground font-mono">
                              Bal: {(k.fineGoldBalance || 0).toFixed(3)}g
                            </span>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label className="font-semibold text-foreground text-xs mb-1.5 block">Receive Date</Label>
                  <Input
                    value={recDate}
                    onChange={(e) => setRecDate(e.target.value)}
                    className="h-9 text-xs font-medium bg-background"
                  />
                </div>

                <div>
                  <Label className="font-semibold text-foreground text-xs mb-1.5 block">Voucher / Bill No</Label>
                  <Input
                    value={recBillNo}
                    onChange={(e) => setRecBillNo(e.target.value)}
                    placeholder="e.g. RVL-101"
                    className="h-9 text-xs font-mono font-medium bg-background"
                  />
                </div>
              </div>

              {/* Items Section - Row & Column Table Form */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-xs font-bold text-foreground">Received Items & Metal</h4>
                    <p className="text-[11px] text-muted-foreground">List items, finished jewellery, or scrap gold received</p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 text-xs gap-1 font-semibold border-border hover:bg-accent"
                    onClick={addRecRow}
                  >
                    <Plus className="size-3.5 text-primary" /> Add Item Line
                  </Button>
                </div>

                <div className="rounded-xl border border-border overflow-x-auto bg-card">
                  <Table className="w-full text-xs min-w-[760px]">
                    <TableHeader className="bg-muted/60 font-semibold text-[11px] text-muted-foreground uppercase border-b border-border">
                      <TableRow className="hover:bg-transparent">
                        <TableHead className="w-10 px-2.5 py-2.5 text-center">#</TableHead>
                        <TableHead className="w-[38%] px-3 py-2.5">Name</TableHead>
                        <TableHead className="w-[14%] px-2.5 py-2.5 text-center">Stamp</TableHead>
                        <TableHead className="w-[16%] px-2.5 py-2.5 text-right">Wt (g)</TableHead>
                        <TableHead className="w-[14%] px-2.5 py-2.5 text-right">Tounch (%)</TableHead>
                        <TableHead className="w-[16%] px-2.5 py-2.5 text-right font-bold text-emerald-700 dark:text-emerald-400">Fine (g)</TableHead>
                        <TableHead className="w-10 px-2 py-2.5 text-center"></TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {recItems.map((row, idx) => (
                        <TableRow key={idx} className="hover:bg-muted/30 transition-colors">
                          {/* Row Index */}
                          <TableCell className="p-2 text-center align-middle font-mono text-muted-foreground font-semibold text-xs">
                            {idx + 1}
                          </TableCell>

                          {/* Item Name */}
                          <TableCell className="p-2 align-middle">
                            <Input
                              value={row.itemName}
                              onChange={(e) => updateRecRow(idx, "itemName", e.target.value)}
                              placeholder="Item Name (e.g. Gold Ring / Scrap)"
                              className="h-9 text-xs font-semibold bg-background"
                            />
                          </TableCell>

                          {/* Stamp */}
                          <TableCell className="p-2 align-middle">
                            <Input
                              value={row.stamp}
                              onChange={(e) => updateRecRow(idx, "stamp", e.target.value)}
                              placeholder="22K, 18K"
                              className="h-9 text-xs font-bold text-center bg-background uppercase"
                            />
                          </TableCell>

                          {/* Weight */}
                          <TableCell className="p-2 align-middle">
                            <Input
                              type="number"
                              step="0.001"
                              value={row.grossWeight === 0 ? "" : row.grossWeight}
                              onChange={(e) => updateRecRow(idx, "grossWeight", e.target.value)}
                              placeholder="0.000"
                              className="h-9 text-xs font-mono text-right font-bold bg-background"
                            />
                          </TableCell>

                          {/* Tounch */}
                          <TableCell className="p-2 align-middle">
                            <Input
                              type="number"
                              step="0.1"
                              value={row.tunch === 0 ? "" : row.tunch}
                              onChange={(e) => updateRecRow(idx, "tunch", e.target.value)}
                              placeholder="91.6"
                              className="h-9 text-xs font-mono text-right font-semibold bg-background"
                            />
                          </TableCell>

                          {/* Fine (Auto Calculated) */}
                          <TableCell className="p-2 align-middle">
                            <Input
                              readOnly
                              tabIndex={-1}
                              value={`${(Number(row.fineGold) || 0).toFixed(3)} g`}
                              className="h-9 text-xs font-mono font-bold text-right bg-emerald-50/70 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border-emerald-300/80 dark:border-emerald-700/80 cursor-default focus-visible:ring-0"
                            />
                          </TableCell>

                          {/* Remove Button */}
                          <TableCell className="p-2 text-center align-middle">
                            {recItems.length > 1 && (
                              <Button
                                type="button"
                                size="icon"
                                variant="ghost"
                                className="size-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                                onClick={() => removeRecRow(idx)}
                              >
                                <Minus className="size-4" />
                              </Button>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>

              {/* Total Summary Footer */}
              {(() => {
                const targetK = karigarList.find((k) => k.name === recAccount);
                const lastBal = targetK ? (targetK.fineGoldBalance || 0) : 0;
                const totGross = recItems.reduce((sum, r) => sum + (parseFloat(r.grossWeight) || 0), 0);
                const totFineRet = recItems.reduce((sum, r) => sum + (parseFloat(r.fineGold) || 0), 0);
                const netBal = lastBal - totFineRet;

                return (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 rounded-xl bg-muted/40 border border-border/80 text-xs font-medium">
                    <div>
                      <span className="text-[11px] text-muted-foreground block">Prior Fine Balance</span>
                      <span className="font-mono font-bold text-foreground">{lastBal.toFixed(3)} g</span>
                    </div>
                    <div>
                      <span className="text-[11px] text-muted-foreground block">Total Wt Received</span>
                      <span className="font-mono font-bold text-foreground">{totGross.toFixed(3)} g</span>
                    </div>
                    <div>
                      <span className="text-[11px] text-muted-foreground block">Fine Gold Returned</span>
                      <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">-{totFineRet.toFixed(3)} g</span>
                    </div>
                    <div>
                      <span className="text-[11px] text-muted-foreground block">Closing Fine Balance</span>
                      <span className="font-mono font-bold text-primary">{netBal.toFixed(3)} g</span>
                    </div>
                  </div>
                );
              })()}
            </div>

            <DialogFooter className="p-4 border-t border-border bg-muted/30 flex items-center justify-end gap-2">
              <Button type="button" variant="outline" className="h-9 text-xs font-semibold" onClick={() => setIsStkReceiveModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" className="h-9 text-xs gap-2 font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm px-6">
                <Boxes className="size-4" /> Save Receive Voucher
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* DIALOG 3: Create Karigar Profile */}
      <Dialog open={isCredentialOpen} onOpenChange={setIsCredentialOpen}>
        <DialogContent className="sm:max-w-md border-amber-200 shadow-2xl">
          <form onSubmit={handleCreateKarigar}>
            <DialogHeader className="border-b border-border pb-3">
              <DialogTitle className="flex items-center gap-2 text-base font-bold">
                <div className="flex size-8 items-center justify-center rounded-lg bg-amber-600 text-white shadow-xs">
                  <User className="size-4" />
                </div>
                Create Karigar Profile
              </DialogTitle>
            </DialogHeader>

            <div className="grid gap-3.5 py-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div className="grid gap-1.5">
                  <Label className="font-semibold text-xs flex items-center justify-between">
                    <span>Karigar ID *</span>
                    <span className="text-[10px] text-muted-foreground font-normal">Auto-suggested</span>
                  </Label>
                  <Input
                    value={karigarCode}
                    onChange={(e) => setKarigarCode(e.target.value.toUpperCase())}
                    placeholder="e.g. KRG-105"
                    className="h-9 font-mono font-bold uppercase text-amber-700 dark:text-amber-400 bg-amber-50/50 dark:bg-amber-950/20 border-amber-300 dark:border-amber-700"
                    required
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label className="font-semibold text-xs">Phone Number</Label>
                  <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Enter Phone Number" className="h-9" />
                </div>
              </div>

              <div className="grid gap-1.5">
                <Label className="font-semibold text-xs">Goldsmith / Karigar Name *</Label>
                <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Enter Goldsmith / Karigar Name" className="h-9" required />
              </div>

              <div className="grid gap-1.5">
                <Label className="font-semibold text-xs">Specialization</Label>
                <Select value={specialization} onValueChange={setSpecialization}>
                  <SelectTrigger className="h-9 bg-background">
                    <SelectValue placeholder="Select Specialization..." />
                  </SelectTrigger>
                  <SelectContent className="font-semibold">
                    <SelectItem value="polish wala">polish wala</SelectItem>
                    <SelectItem value="mina wala">mina wala</SelectItem>
                    <SelectItem value="banane wala">banane wala</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <DialogFooter className="border-t border-border pt-3">
              <Button type="button" variant="outline" onClick={() => setIsCredentialOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" className="gap-1.5 font-bold bg-amber-600 hover:bg-amber-700 text-white">
                <Plus className="size-4" /> Create Profile
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* 3-STEP KARIGAR RECEIPT & INVENTORY INWARD WIZARD */}
      <KarigarReceiveWizardModal
        open={isReceiveWizardOpen}
        onOpenChange={(op) => {
          setIsReceiveWizardOpen(op);
          if (!op) {
            setWizardInitialItems([]);
            setWizardInitialStep(1);
            setWizardInitialKarigarId("");
          }
        }}
        onSuccess={async () => {
          await loadData();
          if (selectedProfileKarigar) {
            const id = selectedProfileKarigar._id || selectedProfileKarigar.code || selectedProfileKarigar.name;
            const updatedProfile = await getKarigarProfileApi(id);
            if (updatedProfile) setProfileData(updatedProfile);
          }
        }}
        defaultKarigarId={wizardInitialKarigarId}
        initialStep={wizardInitialStep}
        initialItems={wizardInitialItems}
      />
    </div>
  );
}
