import { useState, useEffect } from "react";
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
  getJobworksApi,
  createJobworkApi,
  updateJobworkApi,
  deleteJobworkApi,
  addStageChallanApi,
  settleKarigarLabourApi,
  getLotsApi,
  createLotApi,
  getPurchaseOrdersApi,
  updatePurchaseOrderApi,
  getCustomersApi,
  getKarigarVouchersApi,
  createKarigarIssueVoucherApi,
  createKarigarReceiveVoucherApi,
  getKarigarRegisterReportApi,
  advanceJobworkStageApi,
  completeAndRestockJobworkApi,
  handoverJobworkApi,
  receiveJobworkToVaultApi,
  addJobworkMetalApi,
  subtractJobworkMetalApi,
  getKarigarKhataStatementApi,
  settleKarigarKhataApi,
} from "@/lib/api";

import { grams, inr } from "@/lib/erp-data";

export function KarigarsPage() {
  const [karigarList, setKarigarList] = useState<any[]>([]);
  const [jobworkList, setJobworkList] = useState<any[]>([]);
  const [inventoryLots, setInventoryLots] = useState<any[]>([]);
  const [purchaseOrders, setPurchaseOrders] = useState<any[]>([]);
  const [vouchersList, setVouchersList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // User Session Detection
  const sessionStr = localStorage.getItem("aurum_user");
  const currentUser = sessionStr ? JSON.parse(sessionStr) : null;
  const isKarigarUser = currentUser?.role === "karigar";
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

  // Dedicated Karigar Profile Modal State (Isolated Data View)
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [isProfileFullScreen, setIsProfileFullScreen] = useState(true);
  const [profileRegPage, setProfileRegPage] = useState(1);
  const [profileLedgerPage, setProfileLedgerPage] = useState(1);
  const [profileJobPage, setProfileJobPage] = useState(1);
  const [karigarListPage, setKarigarListPage] = useState(1);
  const [jobworkListPage, setJobworkListPage] = useState(1);
  const [selectedProfileKarigar, setSelectedProfileKarigar] = useState<any>(null);
  const [profileData, setProfileData] = useState<any>({
    karigar: null,
    vouchers: [],
    jobworks: [],
    ledgerEntries: [],
    registerRows: [],
    summary: { grWtGold: 0, ntWtGold: 0, diaWeight: 0, diaPc: 0, goldFineBalance: 0 },
  });
  const [loadingProfile, setLoadingProfile] = useState(false);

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
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [specialization, setSpecialization] = useState("");
  const [status, setStatus] = useState("Active");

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
      tagNo: "",
      itemName: "",
      pc: 0,
      remarks: "",
      stamp: "",
      grossWeight: 0,
      lessWeight: 0,
      netWeight: 0,
      tunch: 0,
      wastage: 0,
      rate: 0,
      diamondWeight: 0,
      labour: 0,
      calcOn: "Wt",
      fineGold: 0,
      total: 0,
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
      itemName: "",
      pc: 0,
      remarks: "",
      stamp: "",
      grossWeight: 0,
      lessWeight: 0,
      netWeight: 0,
      tunch: 0,
      wastage: 0,
      rate: 0,
      diamondWeight: 0,
      labour: 0,
      calcOn: "Wt",
      fineGold: 0,
      total: 0,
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

  // Complete & Restock Finished Item Modal State
  const [isRestockModalOpen, setIsRestockModalOpen] = useState(false);
  const [restockJob, setRestockJob] = useState<any>(null);
  const [restockForm, setRestockForm] = useState<any>({
    tagNo: "",
    itemName: "",
    category: "Gold Jewellery",
    grossWeight: "",
    lessWeight: "0",
    netWeight: "",
    touchPurity: "91.6",
    wastageGms: "0",
    labourRate: "150",
    labourOn: "Wt",
    ratePerGram: "",
    scrapWeight: "0",
    remark: "",
  });

  // Multi-Karigar Stage Handover Modal State
  const [isHandoverModalOpen, setIsHandoverModalOpen] = useState(false);
  const [handoverJob, setHandoverJob] = useState<any>(null);
  const [handoverTargetStage, setHandoverTargetStage] = useState(2);
  const [handoverRetWeight, setHandoverRetWeight] = useState("");
  const [handoverTouch, setHandoverTouch] = useState("");
  const [handoverNextKarigarId, setHandoverNextKarigarId] = useState("");
  const [handoverNextStageRole, setHandoverNextStageRole] = useState("");

  // Edit Stage Work Details Modal State
  const [isEditStageModalOpen, setIsEditStageModalOpen] = useState(false);
  const [editStageJob, setEditStageJob] = useState<any>(null);
  const [editStageNo, setEditStageNo] = useState<number>(1);
  const [editStageKarigarId, setEditStageKarigarId] = useState("");
  const [editStageKarigarName, setEditStageKarigarName] = useState("");
  const [editStageRole, setEditStageRole] = useState("");
  const [editStageInstruction, setEditStageInstruction] = useState("");
  const [editStageInputWeight, setEditStageInputWeight] = useState("");
  const [editStageBaseOutputWeight, setEditStageBaseOutputWeight] = useState(""); // weight BEFORE labour
  const [editStageOutputWeight, setEditStageOutputWeight] = useState(""); // final weight AFTER labour
  const [editStageWtAdded, setEditStageWtAdded] = useState("");
  const [editStageTouch, setEditStageTouch] = useState("");
  const [editStageLabour, setEditStageLabour] = useState("");

  const loadData = async () => {
    setLoading(true);
    const [kData, jData, lData, poData, custData, wipData, vData] = await Promise.all([
      getKarigarsApi(),
      getJobworksApi(),
      getLotsApi(),
      getPurchaseOrdersApi(),
      getCustomersApi(),
      getKarigarWipSummaryApi(),
      getKarigarVouchersApi(),
    ]);

    if (vData) setVouchersList(vData);

    if (kData) {
      setKarigarList(kData);
      if (kData.length === 0) {
        setJobworkList([]);
      } else if (jData) {
        const validKarigarNames = new Set(kData.map((k: any) => k.name.trim().toLowerCase()));
        const validKarigarIds = new Set(kData.map((k: any) => (k._id || k.code)?.toString()));
        setJobworkList(
          jData.filter(
            (j: any) =>
              validKarigarNames.has(j.karigarName?.trim().toLowerCase()) ||
              validKarigarIds.has(j.karigarId?.toString())
          )
        );
      }
    } else if (jData) {
      setJobworkList(jData);
    }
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
    setProfileJobPage(1);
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
        jobworks: [],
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
                <div class="brand-name">ANKIT JEWELLERS</div>
                <div class="brand-sub">Govt. Approved BIS Hallmarked Jewellery Manufacturers & Wholesalers</div>
                <div class="brand-address">Zaveri Bazaar, Rajkot, Gujarat · Phone: +91 98250 12345</div>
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
              <span class="kpi-title">Active Jobworks</span>
              <span class="kpi-value">${selectedProfileKarigar.jobCount || profileData.jobworks?.length || 0} Active</span>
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
              <div><b>Audit Verification:</b> This is an official Karigar Passbook & Metal Statement issued by Ankit Jewellers ERP.</div>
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
            } catch (_) {}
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
        tagNo: "",
        itemName: "",
        pc: 0,
        remarks: "",
        stamp: "",
        grossWeight: 0,
        lessWeight: 0,
        netWeight: 0,
        tunch: 0,
        wastage: 0,
        rate: 0,
        diamondWeight: 0,
        labour: 0,
        calcOn: "Wt",
        fineGold: 0,
        total: 0,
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

    if (field === "stamp" && value) {
      updated[index].tunch = parsePurityValue(value, updated[index].itemName);
    } else if (field === "itemName" && value && (!updated[index].tunch || updated[index].tunch === 0)) {
      updated[index].tunch = parsePurityValue(updated[index].stamp, value);
    }

    const gr = parseFloat(updated[index].grossWeight) || 0;
    const ls = parseFloat(updated[index].lessWeight) || 0;
    const net = Math.max(0, gr - ls);
    updated[index].netWeight = net;

    const tch = parseFloat(updated[index].tunch) || 0;
    const wst = parseFloat(updated[index].wastage) || 0;
    if (tch > 0) {
      updated[index].fineGold = parseFloat(((net * (tch + wst)) / 100).toFixed(3));
    }
    setVchItems(updated);
  };

  // STK RECEIVE M Row Helpers
  const addRecRow = () => {
    setRecItems([
      ...recItems,
      {
        tagNo: "",
        itemName: "",
        pc: 0,
        remarks: "",
        stamp: "",
        grossWeight: 0,
        lessWeight: 0,
        netWeight: 0,
        tunch: 0,
        wastage: 0,
        rate: 0,
        diamondWeight: 0,
        labour: 0,
        calcOn: "Wt",
        fineGold: 0,
        total: 0,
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

    const gr = parseFloat(updated[index].grossWeight) || 0;
    const ls = parseFloat(updated[index].lessWeight) || 0;
    const net = Math.max(0, gr - ls);
    updated[index].netWeight = net;

    const tch = parseFloat(updated[index].tunch) || 0;
    const wst = parseFloat(updated[index].wastage) || 0;
    if (tch > 0) {
      updated[index].fineGold = parseFloat(((net * (tch + wst)) / 100).toFixed(3));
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

    const karigar = karigarList.find((k) => k.name === vchAccount || k._id === vchAccount || k.code === vchAccount);
    const kId = karigar ? (karigar._id || karigar.code) : "KRG-001";
    const kName = karigar ? karigar.name : vchAccount;

    const voucherPayload = {
      voucherType: "ISSUE",
      series: vchSeries,
      billNo: vchBillNo || `IVL\\${Math.floor(Math.random() * 100)}`,
      date: vchDate,
      karigarId: kId,
      karigarName: kName,
      isFinalVoucher: vchFinal,
      narration: vchNarration,
      items: vchItems,
    };

    await createKarigarIssueVoucherApi(voucherPayload);
    toast.success(`STK ISSUE M Voucher ${vchBillNo} created for ${kName}!`);
    setIsStkIssueModalOpen(false);
    await loadData();
  };

  // HANDLER: Submit STK RECEIVE M Voucher
  const handleStkReceiveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recAccount) {
      toast.error("Please select Karigar Account");
      return;
    }

    const karigar = karigarList.find((k) => k.name === recAccount || k._id === recAccount || k.code === recAccount);
    const kId = karigar ? (karigar._id || karigar.code) : "KRG-001";
    const kName = karigar ? karigar.name : recAccount;

    const voucherPayload = {
      voucherType: "RECEIVE",
      series: recSeries,
      billNo: recBillNo || `RVL\\${Math.floor(Math.random() * 100)}`,
      date: recDate,
      karigarId: kId,
      karigarName: kName,
      isFinalVoucher: recFinal,
      narration: recNarration,
      items: recItems,
    };

    await createKarigarReceiveVoucherApi(voucherPayload);
    toast.success(`STK RECEIVE M Voucher ${recBillNo} created for ${kName}! Finished lots auto-saved to Vault.`);
    setIsStkReceiveModalOpen(false);
    await loadData();
  };

  // Handler: Create Karigar Profile (No Login Credentials Required)
  const handleCreateKarigar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name) {
      toast.error("Please enter Goldsmith / Karigar Name");
      return;
    }

    const code = isSubSupplier ? `SUB-${100 + karigarList.length + 1}` : `KRG-${100 + karigarList.length + 1}`;
    const pSupplier = mainSuppliersList.find((s) => (s._id || s.code) === parentSupplierId);
    const autoUsername = name.toLowerCase().replace(/[^a-z0-9]/g, "") + "_" + code.toLowerCase();

    const newKarigar = {
      code,
      name,
      username: autoUsername,
      password: "N/A",
      phone: phone || "",
      specialization: specialization || "General Ornaments",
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

    const saved = await createKarigarApi(newKarigar);
    const addedItem = saved || newKarigar;
    setKarigarList([addedItem, ...karigarList]);
    toast.success(`Karigar Profile (${code}) created for ${name}!`);

    setName("");
    setUsername("");
    setPassword("");
    setPhone("");
    setIsCredentialOpen(false);
  };

  const handleDeleteKarigar = async (karigar: any) => {
    if (!confirm(`Delete Karigar "${karigar.name}" (${karigar.username})?`)) return;
    const id = karigar._id || karigar.code;
    await deleteKarigarApi(id);
    toast.success(`Karigar "${karigar.name}" deleted`);
    await loadData();
  };

  const handleDeleteJobwork = async (job: any) => {
    if (!confirm(`Delete Jobwork Order ${job.jobNo}? This will permanently remove the item from inventory, revert Karigar balances, and purge all ledger records.`)) return;
    const id = job._id || job.jobNo;
    try {
      await deleteJobworkApi(id);
      setJobworkList((prev) => prev.filter((j) => (j._id || j.jobNo) !== id));
      toast.success(`Jobwork Order ${job.jobNo} and all associated inventory & ledger entries deleted.`);
      await loadData();
    } catch (err: any) {
      toast.error(err.message || "Failed to delete jobwork order");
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

  const handleOpenRestockModal = (job: any) => {
    setRestockJob(job);
    const lastChallan = job.stageChallans && job.stageChallans.length > 0 
      ? job.stageChallans[job.stageChallans.length - 1] 
      : null;

    const isFineItem = (job.itemName || "").toLowerCase().includes("fine");
    const initialIssued = Number(job.pureGoldIssued || job.fineGoldIssued) || 0;
    const stg1Net = initialIssued + (Number(job.stage1MetalAdded) || 0);
    const stg2Net = stg1Net + (Number(job.stage2MetalAdded) || 0);
    const stg3Net = stg2Net + (Number(job.stage3MetalAdded) || 0) - (Number(job.stage3GramsSubtracted) || 0);

    const actualNet = job.netWeight || (stg3Net > 0 ? stg3Net : (stg2Net > 0 ? stg2Net : (stg1Net > 0 ? stg1Net : initialIssued)));
    const actualGross = job.grossWeight || actualNet;
    const actualTouch = job.stage3Touch || job.touchPurity || (job.targetPurity ? parsePurityValue(job.targetPurity, job.itemName) : (isFineItem ? 99.9 : 91.6));
    const actualLess = job.lessWeight !== undefined ? job.lessWeight : "0.000";
    const actualLabour = job.stage3Labour || job.stage2Labour || job.stage1Labour || job.labourRate || "";
    const activeKarigarName = job.karigar3Name || job.karigar2Name || job.karigarName;

    setRestockForm({
      tagNo: `TAG-${job.jobNo}-${Date.now().toString().slice(-4)}`,
      itemName: job.itemName || "",
      category: isFineItem ? "Bullion" : "Gold Jewellery",
      grossWeight: actualGross ? String(actualGross) : "",
      lessWeight: String(actualLess),
      netWeight: actualNet ? String(actualNet) : "",
      touchPurity: String(actualTouch),
      wastageGms: String(job.wastage || "0.000"),
      labourRate: actualLabour ? String(actualLabour) : "",
      labourOn: "Wt",
      ratePerGram: job.ratePerGram ? String(job.ratePerGram) : "",
      scrapWeight: String(job.returnedScrapWeight || "0.000"),
      scrapPurity: String(job.returnedScrapPurity || ""),
      warehouse: "",
      remark: `Restocked finished item from Job #${job.jobNo} (${activeKarigarName})`,
    });
    setIsRestockModalOpen(true);
  };

  const handleOpenHandoverModal = (job: any, targetStage: number) => {
    setHandoverJob(job);
    setHandoverTargetStage(targetStage);
    setHandoverRetWeight("");
    const isFineItem = (job.itemName || "").toLowerCase().includes("fine");
    const initTouch = job.touchPurity || (job.targetPurity ? parsePurityValue(job.targetPurity, job.itemName) : null) || (isFineItem ? 99.9 : 91.6);
    setHandoverTouch(initTouch ? String(initTouch) : "");
    setHandoverNextKarigarId("");
    setHandoverNextStageRole(targetStage === 2 ? "Making & Setting" : "Polishing & BIS Hallmarking");
    setIsHandoverModalOpen(true);
  };

  const handleOpenEditStageModal = (job: any, stageNo: number) => {
    setEditStageJob(job);
    setEditStageNo(stageNo);

    // CRITICAL: Use fineGoldIssued (the purity-adjusted fine gold issued to karigar e.g. 99.5g fine), not raw gross weight (100g)
    const initialIssued = Number(job.fineGoldIssued) > 0
      ? Number(job.fineGoldIssued)
      : (Number(job.pureGoldIssued) > 0
        ? parseFloat(((Number(job.pureGoldIssued) * (Number(job.stage1Touch || job.touchPurity) || 99.5)) / 100).toFixed(3))
        : 0);

    const isFineItem = (job.itemName || "").toLowerCase().includes("fine");
    const stg1Added = Number(job.stage1MetalAdded) || 0;
    const stg1Net = stg1Added !== 0 ? initialIssued + stg1Added : (job.grossWeight || initialIssued);

    const stg2Added = Number(job.stage2MetalAdded) || 0;
    const stg2Net = stg2Added !== 0 ? stg1Net + stg2Added : stg1Net;

    if (stageNo === 1) {
      setEditStageKarigarId(job.karigarId || "");
      setEditStageKarigarName(job.karigarName || "");
      setEditStageRole(job.karigar1Role || "Melting & Casting");
      setEditStageInstruction(job.karigar1Instruction || "");
      setEditStageInputWeight(String(initialIssued));
      const s1WtAdded = stg1Added !== 0 ? String(stg1Added) : "";
      setEditStageWtAdded(s1WtAdded);
      const s1BaseOutput = initialIssued + stg1Added;
      setEditStageBaseOutputWeight(String(s1BaseOutput));
      const s1Labour = job.stage1Labour ? Number(job.stage1Labour) : 0;
      const s1FinalOutput = s1Labour > 0 && s1Labour <= 100
        ? parseFloat((s1BaseOutput + (s1BaseOutput * s1Labour) / 100).toFixed(3))
        : s1BaseOutput;
      setEditStageOutputWeight(String(s1FinalOutput));
      
      const s1Touch = (job.stage1Touch !== undefined && job.stage1Touch !== null && String(job.stage1Touch).trim() !== "")
        ? String(job.stage1Touch)
        : (job.touchPurity ? String(job.touchPurity) : (isFineItem ? "99.9" : "99.5"));
      setEditStageTouch(s1Touch);
      setEditStageLabour(job.stage1Labour ? String(job.stage1Labour) : "");
    } else if (stageNo === 2) {
      setEditStageKarigarId(job.karigar2Id || "");
      setEditStageKarigarName(job.karigar2Name || "");
      setEditStageRole(job.karigar2Role || "Handcrafting & Stone Setting");
      setEditStageInstruction(job.karigar2Instruction || "");
      setEditStageInputWeight(String(stg1Net));
      const s2WtAdded = stg2Added !== 0 ? String(stg2Added) : "";
      setEditStageWtAdded(s2WtAdded);
      const s2BaseOutput = stg2Added !== 0 ? stg1Net + stg2Added : stg1Net;
      setEditStageBaseOutputWeight(String(s2BaseOutput));
      const s2Labour = job.stage2Labour ? Number(job.stage2Labour) : 0;
      const s2FinalOutput = s2Labour > 0 && s2Labour <= 100
        ? parseFloat((s2BaseOutput + (s2BaseOutput * s2Labour) / 100).toFixed(3))
        : s2BaseOutput;
      setEditStageOutputWeight(String(s2FinalOutput));
      
      const s2Touch = (job.stage2Touch !== undefined && job.stage2Touch !== null && String(job.stage2Touch).trim() !== "")
        ? String(job.stage2Touch)
        // Fall back to TARGET purity (e.g. 91.6% for 22K), NOT job.touchPurity (which is stage-1 touch)
        : (job.targetPurity ? String(parsePurityValue(job.targetPurity, job.itemName)) : "91.6");
      setEditStageTouch(s2Touch);
      setEditStageLabour(job.stage2Labour ? String(job.stage2Labour) : "");
    } else {
      setEditStageKarigarId(job.karigar3Id || "");
      setEditStageKarigarName(job.karigar3Name || "");
      setEditStageRole(job.karigar3Role || "Polishing & BIS Hallmarking");
      setEditStageInstruction(job.karigar3Instruction || "");
      setEditStageInputWeight(String(stg2Net));
      const stg3Added = Number(job.stage3MetalAdded) || 0;
      const stg3Sub = Number(job.stage3GramsSubtracted) || 0;
      const s3WtAdded = (stg3Added !== 0 || stg3Sub !== 0) ? String(stg3Added - stg3Sub) : "";
      setEditStageWtAdded(s3WtAdded);
      const s3BaseOutput = (stg3Added !== 0 || stg3Sub !== 0) ? stg2Net + stg3Added - stg3Sub : stg2Net;
      setEditStageBaseOutputWeight(String(s3BaseOutput));
      const s3Labour = job.stage3Labour ? Number(job.stage3Labour) : 0;
      const s3FinalOutput = s3Labour > 0 && s3Labour <= 100
        ? parseFloat((s3BaseOutput + (s3BaseOutput * s3Labour) / 100).toFixed(3))
        : s3BaseOutput;
      setEditStageOutputWeight(String(s3FinalOutput));
      
      const s3Touch = (job.stage3Touch !== undefined && job.stage3Touch !== null && String(job.stage3Touch).trim() !== "")
        ? String(job.stage3Touch)
        // Fall back to TARGET purity (e.g. 91.6% for 22K), NOT job.touchPurity (which is stage-1 or 2 touch)
        : (job.targetPurity ? String(parsePurityValue(job.targetPurity, job.itemName)) : "91.6");
      setEditStageTouch(s3Touch);
      setEditStageLabour(job.stage3Labour ? String(job.stage3Labour) : "");
    }

    setIsEditStageModalOpen(true);
  };

  const handleSaveEditStageSubmit = async (e?: React.FormEvent, advanceNext: boolean = false) => {
    if (e) e.preventDefault();
    if (!editStageJob) return;

    if (!editStageTouch || isNaN(Number(editStageTouch)) || Number(editStageTouch) <= 0) {
      toast.error(`Please enter Touch / Purity (%) for Step ${editStageNo}`);
      return;
    }

    const kObj = karigarList.find((k) => (k._id || k.code) === editStageKarigarId || k.name === editStageKarigarName);
    const resolvedKId = kObj ? (kObj._id || kObj.code) : editStageKarigarId;
    const resolvedKName = kObj ? kObj.name : editStageKarigarName;

    const inputWt = Number(editStageInputWeight) || 0;
    const outputWt = editStageOutputWeight !== "" ? Number(editStageOutputWeight) : inputWt;
    const metalChangeVal = parseFloat((outputWt - inputWt).toFixed(3));
    const touchVal = Number(editStageTouch);
    const lbrVal = editStageLabour !== "" ? Number(editStageLabour) : undefined;

    const payload: any = {};

    if (editStageNo === 1) {
      if (resolvedKId) payload.karigarId = resolvedKId;
      if (resolvedKName) payload.karigarName = resolvedKName;
      payload.karigar1Role = editStageRole;
      payload.karigar1Instruction = editStageInstruction;
      payload.stage1MetalAdded = metalChangeVal;
      payload.stage1Touch = touchVal;
      if (lbrVal !== undefined) payload.stage1Labour = lbrVal;
      if (advanceNext) {
        payload.currentStage = 2;
      }
    } else if (editStageNo === 2) {
      if (resolvedKId) payload.karigar2Id = resolvedKId;
      if (resolvedKName) payload.karigar2Name = resolvedKName;
      payload.karigar2Role = editStageRole;
      payload.karigar2Instruction = editStageInstruction;
      payload.stage2MetalAdded = metalChangeVal;
      payload.stage2Touch = touchVal;
      if (lbrVal !== undefined) payload.stage2Labour = lbrVal;
      if (advanceNext) {
        payload.currentStage = 3;
      }
    } else if (editStageNo === 3) {
      if (resolvedKId) payload.karigar3Id = resolvedKId;
      if (resolvedKName) payload.karigar3Name = resolvedKName;
      payload.karigar3Role = editStageRole;
      payload.karigar3Instruction = editStageInstruction;
      payload.stage3MetalAdded = metalChangeVal;
      payload.stage3Touch = touchVal;
      if (lbrVal !== undefined) payload.stage3Labour = lbrVal;
    }

    // Only update top-level touchPurity from the FINAL stage (stage 3) or when there's only one stage
    // Stages 1 & 2 should NOT overwrite touchPurity as it would poison subsequent stage defaults
    if (editStageNo === 3 || (!editStageJob.karigar2Name && !editStageJob.karigar3Name)) {
      payload.touchPurity = touchVal;
    }
    if (outputWt > 0) {
      payload.netWeight = outputWt;
      payload.grossWeight = Math.max(Number(editStageJob.grossWeight) || 0, outputWt);
      payload.fineGoldReturned = parseFloat(((outputWt * touchVal) / 100).toFixed(3));
    }

    try {
      const id = editStageJob._id || editStageJob.jobNo;
      const updatedJob = await updateJobworkApi(id, payload);
      
      const refreshedJobs = await getJobworksApi();
      if (refreshedJobs) {
        setJobworkList(refreshedJobs);
      }
      await loadData();

      const latestJob = (refreshedJobs || []).find((j: any) => (j._id || j.jobNo) === id) || updatedJob || { ...editStageJob, ...payload };

      if (advanceNext && editStageNo === 1) {
        toast.success(`Step 1 (Casting) saved! Opening Step 2 (Setting & Stones)...`);
        handleOpenEditStageModal(latestJob, 2);
      } else if (advanceNext && editStageNo === 2) {
        toast.success(`Step 2 (Setting) saved! Opening Step 3 (Polishing & BIS)...`);
        handleOpenEditStageModal(latestJob, 3);
      } else {
        toast.success(`Step ${editStageNo} work details saved for Jobwork ${editStageJob.jobNo}!`);
        setIsEditStageModalOpen(false);
      }
    } catch (err: any) {
      toast.error(err.message || "Failed to update stage work details");
    }
  };

  const handleHandoverSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!handoverJob) return;

    if (!handoverRetWeight || !handoverNextKarigarId) {
      toast.error("Please fill in Forwarded Weight and select Next Karigar");
      return;
    }

    const nextK = karigarList.find((k) => (k._id || k.code) === handoverNextKarigarId);
    const currentStageNo = (handoverJob.currentStage || 1);
    const isFineItem = (handoverJob.itemName || "").toLowerCase().includes("fine");
    const defaultHandoverTouch = handoverJob.touchPurity || (handoverJob.targetPurity ? parsePurityValue(handoverJob.targetPurity, handoverJob.itemName) : (isFineItem ? 99.9 : 91.6));
    const resolvedHandoverTouch = handoverTouch !== "" ? Number(handoverTouch) : defaultHandoverTouch;

    try {
      const res = await handoverJobworkApi(handoverJob._id || handoverJob.jobNo, {
        currentStageNo,
        forwardedWeight: Number(handoverRetWeight) || 0,
        touchPurity: resolvedHandoverTouch,
        nextKarigarId: handoverNextKarigarId,
        nextKarigarName: nextK ? nextK.name : "",
        nextStageRole: handoverNextStageRole,
      });

      if (res) {
        toast.success(`Handover complete! Metal passed to Karigar ${nextK ? nextK.name : ""} for Step ${currentStageNo + 1}.`);
        setIsHandoverModalOpen(false);
        loadData();
      }
    } catch (err: any) {
      console.warn("Handover fallback to advance stage...", err);
      try {
        const res = await advanceJobworkStageApi(handoverJob._id || handoverJob.jobNo, {
          stageNo: handoverTargetStage,
          returnedWeight: Number(handoverRetWeight) || 0,
          touchPurity: resolvedHandoverTouch,
          nextKarigarId: handoverNextKarigarId,
          nextKarigarName: nextK ? nextK.name : "",
          nextStageRole: handoverNextStageRole,
        });

        if (res) {
          toast.success(`Handover complete! Metal passed to Karigar ${nextK ? nextK.name : ""} for Step ${handoverTargetStage}.`);
          setIsHandoverModalOpen(false);
          loadData();
        }
      } catch (fallbackErr: any) {
        toast.error(fallbackErr.message || "Failed to submit stage handover");
      }
    }
  };

  const handleCompleteAndRestockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restockJob) return;

    if (!restockForm.grossWeight || !restockForm.touchPurity) {
      toast.error("Please fill in Gross Weight and Touch Purity");
      return;
    }

    try {
      const gr = Number(restockForm.grossWeight) || 0;
      const less = Number(restockForm.lessWeight) || 0;
      const net = Number(restockForm.netWeight) || Math.max(0, gr - less);
      const isFineItem = (restockJob.itemName || "").toLowerCase().includes("fine");
      const defaultRestockTouch = restockJob.touchPurity || (restockJob.targetPurity ? parsePurityValue(restockJob.targetPurity, restockJob.itemName) : (isFineItem ? 99.9 : 91.6));
      const resolvedRestockTouch = Number(restockForm.touchPurity) || defaultRestockTouch;

      const res = await receiveJobworkToVaultApi(restockJob._id || restockJob.jobNo, {
        finalWeight: net,
        touchPurity: resolvedRestockTouch,
        tagNo: restockForm.tagNo,
        itemName: restockForm.itemName,
        category: restockForm.category,
        warehouse: restockForm.warehouse,
        locationId: "MAIN_VAULT",
        remarks: restockForm.remark,
      });

      if (res && (res.inventoryLot || res.newInventoryLot)) {
        const lot = res.inventoryLot || res.newInventoryLot;
        toast.success(
          `Finished item Tag #${lot.lot} (${lot.itemName}) restocked into Vault! Karigar fine gold liability updated & job reconciled.`
        );
        setIsRestockModalOpen(false);
        loadData();
      } else {
        // Fallback
        const fallbackRes = await completeAndRestockJobworkApi(restockJob._id || restockJob.jobNo, {
          tagNo: restockForm.tagNo,
          itemName: restockForm.itemName,
          category: restockForm.category,
          grossWeight: gr,
          lessWeight: less,
          netWeight: net,
          touchPurity: resolvedRestockTouch,
          wastageGms: Number(restockForm.wastageGms) || 0,
          labourRate: Number(restockForm.labourRate) || 0,
          labourOn: restockForm.labourOn,
          ratePerGram: Number(restockForm.ratePerGram) || 0,
          scrapWeight: Number(restockForm.scrapWeight) || 0,
          scrapPurity: Number(restockForm.scrapPurity) || resolvedRestockTouch,
          warehouse: restockForm.warehouse,
          locationId: "MAIN_VAULT",
          remark: restockForm.remark,
        });

        if (fallbackRes) {
          toast.success("Finished item restocked into Vault successfully!");
          setIsRestockModalOpen(false);
          loadData();
        }
      }
    } catch (err: any) {
      toast.error(err.message || "Error completing jobwork");
    }
  };


  const totalFineGoldPurchased = purchaseOrders.reduce((sum, po) => sum + (po.weight || 0), 0);
  const totalFineGoldIssuedToKarigars = karigarList.reduce((sum, k) => sum + (k.fineGoldBalance || 0), 0);
  
  // Calculate Fine Gold Actually Inwarded / Returned to Stock Vault
  const completedJobworksFine = jobworkList
    .filter(
      (j) =>
        j.status === "Completed & Restocked" ||
        j.status === "Completed & Inwarded" ||
        j.status === "COMPLETED" ||
        j.status === "Completed"
    )
    .reduce((sum, j) => {
      const fineRet = Number(j.fineGoldReturned) || 0;
      const scrapFine =
        (Number(j.returnedScrapWeight) || 0) * ((Number(j.returnedScrapPurity) || 0) / 100);
      return sum + fineRet + scrapFine;
    }, 0);

  const receiveVouchersFine = (vouchersList || [])
    .filter((v: any) => v.voucherType === "RECEIVE" || v.series === "STK RECEIVE M")
    .reduce((sum: number, v: any) => sum + (Number(v.totalFineGold) || 0), 0);

  const totalFineGoldReturnedFromKarigars = parseFloat((completedJobworksFine + receiveVouchersFine).toFixed(3));
  const totalActiveJobs = jobworkList.filter((j) => j.status === "Issued / In Production").length;

  const filteredKarigars = karigarList.filter((k) => {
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
                className="gap-1.5 font-bold bg-amber-600 hover:bg-amber-700 text-white shadow-xs"
              >
                <Plus className="size-4" /> STK ISSUE M (Issue Gold/Items)
              </Button>
              <Button
                onClick={() => setIsStkReceiveModalOpen(true)}
                size="sm"
                className="gap-1.5 font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs"
              >
                <Boxes className="size-4" /> STK RECEIVE M (Receive Gold/Items)
              </Button>
              <Button
                onClick={() => setIsCredentialOpen(true)}
                size="sm"
                variant="outline"
                className="gap-1.5 font-bold border-amber-300 shadow-xs"
              >
                <User className="size-4 text-amber-600" /> Create Karigar Profile
              </Button>
            </div>
          )
        }
      />

      {/* KPI Stats */}
      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Procured Fine Gold"
          value={grams(totalFineGoldPurchased)}
          sub="Fine Bullion Stock"
          tone="gold"
          icon={ShoppingCart}
        />
        <StatCard
          label="Karigar Fine Gold Balance"
          value={
            totalFineGoldIssuedToKarigars < 0
              ? `+${grams(Math.abs(totalFineGoldIssuedToKarigars))} (Cr)`
              : grams(totalFineGoldIssuedToKarigars)
          }
          sub={`${totalActiveJobs} Active Jobs`}
          tone="diamond"
          icon={Hammer}
        />
        <StatCard
          label="Fine Gold Returned"
          value={grams(totalFineGoldReturnedFromKarigars)}
          sub="Inwarded to Stock Vault"
          tone="platinum"
          icon={Boxes}
        />
        <StatCard
          label="Active Goldsmith Profiles"
          value={String(karigarList.filter((k) => k.status === "Active").length)}
          sub="Registered Artisans"
          tone="gold"
          icon={UserCheck}
        />
      </div>

      {/* TABS NAVIGATION */}
      <Tabs defaultValue="credentials" className="w-full">
        <TabsList className="bg-muted/60 p-1.5 border border-border/70 rounded-2xl flex flex-wrap h-auto gap-1">
          <TabsTrigger value="credentials" className="text-xs font-bold gap-1.5 rounded-xl px-4 py-2 text-muted-foreground data-[state=active]:bg-amber-600 data-[state=active]:text-white">
            <UserCheck className="size-4" /> Karigar Profiles & Master Directory ({karigarList.length})
          </TabsTrigger>
          <TabsTrigger value="karigar-ledger" className="text-xs font-bold gap-1.5 rounded-xl px-4 py-2 text-muted-foreground data-[state=active]:bg-amber-600 data-[state=active]:text-white">
            <Sparkles className="size-4" /> Universal Karigar Metal Ledger
          </TabsTrigger>
          <TabsTrigger value="jobwork" className="text-xs font-bold gap-1.5 rounded-xl px-4 py-2 text-muted-foreground data-[state=active]:bg-amber-600 data-[state=active]:text-white">
            <Hammer className="size-4" /> Artisan Production Tracker ({jobworkList.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="karigar-ledger" className="mt-4">
          <UniversalLedger module="KARIGAR" title="Universal Karigar Live Metal Ledger" subtitle="Complete Traceability of Metal Issued, Returned & Karigar-to-Karigar Transfers" />
        </TabsContent>

        {/* TAB 1: GOLDSMITH MASTER & PROFILES DIRECTORY */}
        <TabsContent value="credentials" className="mt-4 space-y-4">
          {/* Search & Filter Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-muted/30 border border-border/70">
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
                <SelectTrigger className="h-9 text-xs w-44 bg-background font-semibold">
                  <SelectValue placeholder="Specialization" />
                </SelectTrigger>
                <SelectContent className="font-semibold">
                  <SelectItem value="ALL">All Specializations</SelectItem>
                  <SelectItem value="Casting & Moulding">Casting & Moulding</SelectItem>
                  <SelectItem value="Antique Kundan">Antique Kundan</SelectItem>
                  <SelectItem value="Diamond Setting">Diamond Setting</SelectItem>
                  <SelectItem value="Polish & Finishing">Polish & Finishing</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <Panel
            title="Individual Karigar Profiles Directory"
            subtitle="Click on any Karigar to open their isolated profile, balance passbook, and stock register"
            action={
              !isKarigarUser && (
                <Button size="sm" onClick={() => setIsCredentialOpen(true)} className="h-8 text-xs gap-1 bg-amber-600 hover:bg-amber-700 text-white font-bold">
                  <Plus className="size-3.5" /> Create Karigar Profile
                </Button>
              )
            }
          >
            <div className="rounded-xl border border-border/70 overflow-x-auto">
              <Table className="text-xs">
                <TableHeader className="bg-amber-500/10 font-bold">
                  <TableRow>
                    <TableHead className="w-24">Karigar ID</TableHead>
                    <TableHead>Artisan / Karigar Name</TableHead>
                    <TableHead>Phone Number</TableHead>
                    <TableHead>Specialization</TableHead>
                    <TableHead className="text-right font-bold text-amber-900 dark:text-amber-300">Gold Issued</TableHead>
                    <TableHead className="text-right font-bold text-emerald-900 dark:text-emerald-300">Gold Returned</TableHead>
                    <TableHead className="text-right font-bold text-amber-950 dark:text-amber-200">Fine Gold Balance</TableHead>
                    <TableHead className="text-right font-bold text-emerald-700">Cash Balance</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right w-44">Profile & Statement</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredKarigars.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={10} className="py-12 text-center text-muted-foreground text-sm">
                        No Karigars registered yet. Click "Create Karigar Profile" to add one!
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
                              {(Number(k.goldIssued ?? k.totalIssuedFine) || 0).toFixed(3)} g
                            </span>
                            <span className="text-[9px] text-muted-foreground font-semibold">
                              Issued / Input
                            </span>
                          </div>
                        </TableCell>

                        {/* GOLD RETURNED */}
                        <TableCell className="num text-right font-bold text-emerald-900 dark:text-emerald-200">
                          <div className="flex flex-col items-end">
                            <span className="font-mono font-black text-xs text-emerald-700 dark:text-emerald-300">
                              {(Number(k.goldReturned ?? k.totalReceivedFine) || 0).toFixed(3)} g
                            </span>
                            <span className="text-[9px] text-muted-foreground font-semibold">
                              Returned / Output
                            </span>
                          </div>
                        </TableCell>

                        <TableCell className="num text-right font-black bg-amber-500/5 px-3">
                          {(() => {
                            const bal = k.fineGoldBalance || 0;
                            if (bal < 0) {
                              return (
                                <div className="flex flex-col items-end">
                                  <span className="text-emerald-700 dark:text-emerald-300 font-black text-xs">+{grams(Math.abs(bal))}</span>
                                  <Badge className="bg-emerald-100 text-emerald-900 border-emerald-300 font-black text-[9px] px-1 py-0">
                                    Metal Added (Cr)
                                  </Badge>
                                </div>
                              );
                            } else if (bal > 0) {
                              return (
                                <div className="flex flex-col items-end">
                                  <span className="text-rose-700 dark:text-rose-300 font-black text-xs">-{grams(bal)}</span>
                                  <Badge className="bg-rose-100 text-rose-900 border-rose-300 font-extrabold text-[9px] px-1 py-0">
                                    {(k.jobCount || 0) > 0 && (k.goldReturned || 0) === 0 ? "Metal in Hand (Dr)" : "Metal Loss / Deducted (Dr)"}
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
                              <Button
                                size="icon"
                                variant="ghost"
                                className="size-7 text-destructive hover:bg-destructive/10"
                                onClick={() => handleDeleteKarigar(k)}
                              >
                                <Trash2 className="size-3.5" />
                              </Button>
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

        {/* TAB 3: ARTISAN JOBWORK & PRODUCTION TRACKER */}
        <TabsContent value="jobwork" className="mt-4 space-y-4">
          <Panel
            title="Artisan Production Register"
            subtitle="Track 100% Pure Gold Issued, 3-Stage Metal Additions/Subtractions, and Pure Gold Balance"
          >
            <div className="rounded-xl border border-border/70 overflow-x-auto">
              <Table className="text-xs">
                <TableHeader className="bg-amber-500/10 text-[11px] uppercase font-black border-b border-amber-500/20">
                  <TableRow>
                    <TableHead className="w-20 font-extrabold text-amber-950 dark:text-amber-300 px-2 py-2">Voucher</TableHead>
                    <TableHead className="w-20 font-extrabold px-1.5 py-2">Date</TableHead>
                    <TableHead className="font-extrabold px-2 py-2">Karigar Team</TableHead>
                    <TableHead className="font-extrabold px-2 py-2">Ornament / Item</TableHead>
                    <TableHead className="text-right font-extrabold text-amber-800 dark:text-amber-300 bg-amber-500/10 px-2 py-2">Issued Pure Gold</TableHead>
                    <TableHead className="w-64 font-extrabold text-center px-2 py-2">3-Step Manufacturing Lifecycle</TableHead>
                    <TableHead className="text-right font-extrabold text-emerald-800 dark:text-emerald-300 bg-emerald-500/10 px-2 py-2">Ret Net Wt</TableHead>
                    <TableHead className="text-right font-extrabold text-emerald-800 dark:text-emerald-300 px-2 py-2">Ret Fine</TableHead>
                    <TableHead className="font-extrabold px-2 py-2 text-center">Status / Restock</TableHead>
                    <TableHead className="text-right font-extrabold px-2 py-2">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {jobworkList.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={10} className="py-12 text-center text-muted-foreground text-sm">
                        No jobwork orders recorded. Use STK ISSUE M button or Issue Pure Metal from Inventory to start!
                      </TableCell>
                    </TableRow>
                  ) : (
                    (() => {
                      const totalPages = Math.ceil(jobworkList.length / 15) || 1;
                      const currentPage = Math.min(jobworkListPage, totalPages);
                      const pagedJobs = jobworkList.slice((currentPage - 1) * 15, currentPage * 15);
                      return pagedJobs.map((job) => {
                      const issuedPure = Number(job.pureGoldIssued || job.fineGoldIssued) || 0;
                      const initialIssued = issuedPure;
                      const isFineItem = (job.itemName || "").toLowerCase().includes("fine");
                      const stage = job.currentStage || (job.status === "Completed & Restocked" ? 4 : 1);
                      const isCompleted = job.status === "Completed & Restocked" || job.status === "Completed & Inwarded" || stage >= 4;

                      // Stage 1 (Casting)
                      const stg1Added = Number(job.stage1MetalAdded) || 0;
                      const stg1Net = stg1Added !== 0 ? initialIssued + stg1Added : initialIssued;
                      const stg1Touch = Number(job.stage1Touch) || (isFineItem ? 99.9 : 99.5);
                      const stg1Fine = parseFloat(((stg1Net * stg1Touch) / 100).toFixed(3));

                      // Stage 2 (Setting)
                      const stg2Added = Number(job.stage2MetalAdded) || 0;
                      const stg2Net = stg2Added !== 0 ? stg1Net + stg2Added : stg1Net;
                      const stg2Touch = Number(job.stage2Touch) || 91.6;
                      const stg2Fine = parseFloat(((stg2Net * stg2Touch) / 100).toFixed(3));

                      // Stage 3 (Polish/HUID)
                      const stg3Added = Number(job.stage3MetalAdded) || 0;
                      const stg3Sub = Number(job.stage3GramsSubtracted) || 0;
                      const stg3Net = job.netWeight || ((stg3Added !== 0 || stg3Sub !== 0) ? stg2Net + stg3Added - stg3Sub : stg2Net);
                      const stg3Touch = Number(job.stage3Touch) || 91.6;
                      const stg3Fine = parseFloat(((stg3Net * stg3Touch) / 100).toFixed(3));

                      // Active Stage Net, Touch, and Calculated Fine Gold
                      let activeNet = initialIssued;
                      let activeTouch = stg1Touch;
                      let activeFine = stg1Fine;
                      let stageName = "Stage 1 (Casting)";

                      if (stage === 1) {
                        activeNet = stg1Net > 0 ? stg1Net : initialIssued;
                        activeTouch = stg1Touch;
                        activeFine = stg1Fine;
                        stageName = "Stage 1 (Casting)";
                      } else if (stage === 2) {
                        activeNet = stg2Net > 0 ? stg2Net : stg1Net;
                        activeTouch = stg2Touch;
                        activeFine = stg2Fine;
                        stageName = "Stage 2 (Setting)";
                      } else if (stage === 3) {
                        activeNet = stg3Net > 0 ? stg3Net : stg2Net;
                        activeTouch = stg3Touch;
                        activeFine = stg3Fine;
                        stageName = "Stage 3 (Polish/HUID)";
                      } else {
                        activeNet = job.netWeight || stg3Net;
                        activeTouch = job.touchPurity || stg3Touch;
                        activeFine = job.fineGoldReturned || parseFloat(((activeNet * activeTouch) / 100).toFixed(3));
                        stageName = "Vault Restocked";
                      }

                      return (
                        <TableRow key={job._id || job.jobNo} className="hover:bg-muted/30 transition-colors">
                          <TableCell className="num font-black text-amber-700 dark:text-amber-400 whitespace-nowrap">{job.jobNo}</TableCell>
                          <TableCell className="text-muted-foreground text-[11px] whitespace-nowrap">{job.issueDate}</TableCell>
                          <TableCell className="font-bold text-foreground">{job.karigarName}</TableCell>
                          <TableCell className="font-medium text-foreground">
                            <div>
                              <span className="font-extrabold">{job.itemName}</span>
                              <div className="text-[10px] text-muted-foreground">Target: {job.targetPurity || "22K"} | Active: @{activeTouch}%</div>
                            </div>
                          </TableCell>
                          <TableCell className="num text-right font-extrabold text-amber-800 dark:text-amber-300 bg-amber-500/5">{grams(issuedPure)}</TableCell>
                          
                          {/* 3-STEP MANUFACTURING LIFECYCLE STEPPER */}
                          <TableCell className="px-2 py-2">
                            <div className="flex items-center justify-between gap-1 p-1.5 rounded-lg bg-amber-500/5 border border-amber-300/40 text-[10px]">
                              {/* Step 1 */}
                              <button
                                type="button"
                                onClick={() => handleOpenEditStageModal(job, 1)}
                                title={`Step 1 (Casting): ${stg1Net.toFixed(3)}g @ ${stg1Touch}% Touch (${job.karigarName})`}
                                className={`flex items-center gap-1 px-2 py-1 rounded font-bold cursor-pointer transition-all hover:scale-105 hover:shadow-xs ${
                                  stage >= 1 ? "bg-amber-500 text-white hover:bg-amber-600" : "bg-muted text-muted-foreground hover:bg-muted/80"
                                }`}
                              >
                                <span>1. Casting ({stg1Touch}%)</span>
                                <Pencil className="size-2.5 opacity-80" />
                              </button>
                              <ArrowRight className="size-3 text-muted-foreground shrink-0" />
                              {/* Step 2 */}
                              <button
                                type="button"
                                onClick={() => handleOpenEditStageModal(job, 2)}
                                title={`Step 2 (Setting): ${stg2Net.toFixed(3)}g @ ${stg2Touch}% Touch (${job.karigar2Name || "Unassigned"})`}
                                className={`flex items-center gap-1 px-2 py-1 rounded font-bold cursor-pointer transition-all hover:scale-105 hover:shadow-xs ${
                                  stage >= 2 ? "bg-blue-600 text-white hover:bg-blue-700" : "bg-muted text-muted-foreground hover:bg-muted/80"
                                }`}
                              >
                                <span>2. Setting ({stg2Touch}%)</span>
                                <Pencil className="size-2.5 opacity-80" />
                              </button>
                              <ArrowRight className="size-3 text-muted-foreground shrink-0" />
                              {/* Step 3 */}
                              <button
                                type="button"
                                onClick={() => handleOpenEditStageModal(job, 3)}
                                title={`Step 3 (Polish/HUID): ${stg3Net.toFixed(3)}g @ ${stg3Touch}% Touch (${job.karigar3Name || "Unassigned"})`}
                                className={`flex items-center gap-1 px-2 py-1 rounded font-bold cursor-pointer transition-all hover:scale-105 hover:shadow-xs ${
                                  stage >= 3 ? "bg-emerald-600 text-white hover:bg-emerald-700" : "bg-muted text-muted-foreground hover:bg-muted/80"
                                }`}
                              >
                                <span>3. Polish ({stg3Touch}%)</span>
                                <Pencil className="size-2.5 opacity-80" />
                              </button>
                            </div>
                          </TableCell>

                          <TableCell className="num text-right font-extrabold text-emerald-700 dark:text-emerald-300 bg-emerald-500/5">
                            {grams(activeNet)}
                          </TableCell>
                          <TableCell className="num text-right font-bold text-emerald-600">
                            <div>
                              <span className="font-extrabold font-mono text-sm">{grams(activeFine)}</span>
                              <div className="text-[10px] text-muted-foreground font-semibold">@{activeTouch}% Touch ({stageName})</div>
                            </div>
                          </TableCell>

                          {/* ACTION BUTTON / STAGE ADVANCEMENT */}
                          <TableCell className="text-center">
                            {isCompleted ? (
                              <Badge className="bg-emerald-100 text-emerald-900 border-emerald-400 font-extrabold text-[10px] px-2 py-0.5">
                                <CheckCircle2 className="size-3 mr-1 inline" /> Vault Restocked
                              </Badge>
                            ) : stage === 1 ? (
                              <Button size="sm" onClick={() => handleOpenHandoverModal(job, 2)} className="h-7 text-[10px] font-bold bg-amber-600 hover:bg-amber-700 text-white gap-1 shadow-2xs">
                                Handover to Karigar 2 <ArrowRight className="size-3" />
                              </Button>
                            ) : stage === 2 ? (
                              <Button size="sm" onClick={() => handleOpenHandoverModal(job, 3)} className="h-7 text-[10px] font-bold bg-blue-600 hover:bg-blue-700 text-white gap-1 shadow-2xs">
                                Handover to Karigar 3 <ArrowRight className="size-3" />
                              </Button>
                            ) : (
                              <Button size="sm" onClick={() => handleOpenRestockModal(job)} className="h-7 text-[10px] font-extrabold bg-emerald-600 hover:bg-emerald-700 text-white gap-1 shadow-xs animate-pulse">
                                <Boxes className="size-3" /> Restock to Vault
                              </Button>
                            )}
                          </TableCell>

                          <TableCell className="text-right">
                            <Button size="icon" variant="ghost" className="size-7 text-destructive hover:bg-destructive/10" onClick={() => handleDeleteJobwork(job)}>
                              <Trash2 className="size-3.5" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    });
                    })()
                  )}
                </TableBody>
              </Table>
            </div>
            {jobworkList.length > 0 && (
              <div className="flex items-center justify-between px-3 py-2 bg-muted/30 border border-border/60 rounded-xl text-xs mt-2">
                <span className="text-muted-foreground font-medium">
                  Showing {(Math.min(jobworkListPage, Math.ceil(jobworkList.length / 15) || 1) - 1) * 15 + 1} to {Math.min(Math.min(jobworkListPage, Math.ceil(jobworkList.length / 15) || 1) * 15, jobworkList.length)} of {jobworkList.length} entries (15 per page)
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 text-xs px-2 gap-1"
                    disabled={jobworkListPage <= 1}
                    onClick={() => setJobworkListPage((p) => Math.max(1, p - 1))}
                  >
                    <ChevronLeft className="size-3.5" /> Previous
                  </Button>
                  <span className="font-bold text-muted-foreground">
                    Page {Math.min(jobworkListPage, Math.ceil(jobworkList.length / 15) || 1)} of {Math.ceil(jobworkList.length / 15) || 1}
                  </span>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 text-xs px-2 gap-1"
                    disabled={jobworkListPage >= (Math.ceil(jobworkList.length / 15) || 1)}
                    onClick={() => setJobworkListPage((p) => Math.min(Math.ceil(jobworkList.length / 15) || 1, p + 1))}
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
                  <span className="text-[10px] text-amber-900 dark:text-amber-300 font-bold uppercase block">Active Production Jobs</span>
                  <span className="text-lg font-black font-mono text-amber-800 dark:text-amber-200">
                    {selectedProfileKarigar.jobCount || profileData.jobworks?.length || 0} Active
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
                  <TabsTrigger value="jobworks" className="text-xs font-bold gap-1">
                    <Hammer className="size-3.5" /> Production Jobworks ({profileData.jobworks?.length || 0})
                  </TabsTrigger>
                </TabsList>

                {/* Sub-Tab 1: Isolated Stock Register */}
                <TabsContent value="stock-register" className="mt-3">
                  {(() => {
                    const regRows = profileData.registerRows || [];
                    const totalPages = Math.ceil(regRows.length / 15) || 1;
                    const currentPage = Math.min(profileRegPage, totalPages);
                    const pagedRows = regRows.slice((currentPage - 1) * 15, currentPage * 15);

                    return (
                      <>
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
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {loadingProfile ? (
                                <TableRow>
                                  <TableCell colSpan={11} className="py-8 text-center text-muted-foreground">
                                    <Loader2 className="size-4 animate-spin inline mr-2" /> Loading {selectedProfileKarigar.name}'s isolated register...
                                  </TableCell>
                                </TableRow>
                              ) : regRows.length === 0 ? (
                                <TableRow>
                                  <TableCell colSpan={11} className="py-8 text-center text-muted-foreground">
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
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {ledgerRows.length === 0 ? (
                                <TableRow>
                                  <TableCell colSpan={5} className="py-8 text-center text-muted-foreground">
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

                {/* Sub-Tab 3: Isolated Jobwork Orders */}
                <TabsContent value="jobworks" className="mt-3">
                  {(() => {
                    const jobs = profileData.jobworks || [];
                    const totalPages = Math.ceil(jobs.length / 15) || 1;
                    const currentPage = Math.min(profileJobPage, totalPages);
                    const pagedRows = jobs.slice((currentPage - 1) * 15, currentPage * 15);

                    return (
                      <>
                        <div className="rounded-xl border border-border overflow-x-auto">
                          <Table className="text-xs">
                            <TableHeader className="bg-amber-500/10 font-bold">
                              <TableRow>
                                <TableHead>Job No</TableHead>
                                <TableHead>Date</TableHead>
                                <TableHead>Item Name</TableHead>
                                <TableHead>Target Purity</TableHead>
                                <TableHead className="text-right">Issued Fine</TableHead>
                                <TableHead className="text-right">Returned Fine</TableHead>
                                <TableHead>Status</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {jobs.length === 0 ? (
                                <TableRow>
                                  <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">
                                    No jobwork orders assigned to {selectedProfileKarigar.name}.
                                  </TableCell>
                                </TableRow>
                              ) : (
                                pagedRows.map((j: any) => (
                                  <TableRow key={j._id || j.jobNo}>
                                    <TableCell className="font-bold text-amber-700">{j.jobNo}</TableCell>
                                    <TableCell className="text-muted-foreground">{j.issueDate}</TableCell>
                                    <TableCell className="font-medium">{j.itemName}</TableCell>
                                    <TableCell>{j.targetPurity}</TableCell>
                                    <TableCell className="num text-right font-bold text-amber-800">{grams(j.fineGoldIssued || 0)}</TableCell>
                                    <TableCell className="num text-right font-bold text-emerald-700">{j.fineGoldReturned ? grams(j.fineGoldReturned) : "—"}</TableCell>
                                    <TableCell>
                                      <StatusPill status={j.status || "Issued / In Production"} />
                                    </TableCell>
                                  </TableRow>
                                ))
                              )}
                            </TableBody>
                          </Table>
                        </div>
                        {jobs.length > 0 && (
                          <div className="flex items-center justify-between px-3 py-2 bg-muted/30 border border-border/60 rounded-xl text-xs mt-2 print:hidden">
                            <span className="text-muted-foreground font-medium">
                              Showing {(currentPage - 1) * 15 + 1} to {Math.min(currentPage * 15, jobs.length)} of {jobs.length} entries (15 per page)
                            </span>
                            <div className="flex items-center gap-2">
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 text-xs px-2 gap-1"
                                disabled={currentPage <= 1}
                                onClick={() => setProfileJobPage((p) => Math.max(1, p - 1))}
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
                                onClick={() => setProfileJobPage((p) => Math.min(totalPages, p + 1))}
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

      {/* DIALOG 1: STK ISSUE M MODAL — ONE LOOK FULL PAGE VIEW (NO SCROLLBARS) */}
      <Dialog open={isStkIssueModalOpen} onOpenChange={setIsStkIssueModalOpen}>
        <DialogContent className="max-w-[99vw] w-[99vw] sm:max-w-[99vw] max-h-[96vh] border-amber-400 shadow-2xl flex flex-col overflow-hidden p-3.5 sm:p-4 bg-background">
          <form onSubmit={handleStkIssueSubmit} className="flex flex-col justify-between overflow-hidden gap-2.5">
            <div className="space-y-2.5">
              <DialogHeader className="border-b border-border pb-2">
                <DialogTitle className="flex items-center justify-between text-base font-extrabold text-amber-950 dark:text-amber-200">
                  <div className="flex items-center gap-2">
                    <div className="flex size-8 items-center justify-center rounded-lg bg-amber-600 text-white shadow-xs">
                      <Hammer className="size-4" />
                    </div>
                    <span>ISSUE VOUCHER (STK ISSUE M)</span>
                  </div>
                  <Badge className="bg-amber-600 text-white text-xs font-mono font-extrabold px-2.5 py-0.5">Group # KARIGAR</Badge>
                </DialogTitle>
                <DialogDescription className="text-xs font-medium">
                  Issue fine gold bullion, ornaments, and diamonds to Karigar. (One-Look View — No Scrollbars)
                </DialogDescription>
              </DialogHeader>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 p-2.5 rounded-xl bg-amber-500/10 border border-amber-300 text-xs">
                <div>
                  <Label className="font-extrabold text-amber-950 dark:text-amber-200 text-[11px]">Account (Karigar) *</Label>
                  <Select value={vchAccount} onValueChange={setVchAccount}>
                    <SelectTrigger className="h-8 text-xs bg-background font-bold border-amber-300">
                      <SelectValue placeholder="Select Karigar..." />
                    </SelectTrigger>
                    <SelectContent className="font-bold">
                      {karigarList.map((k) => (
                        <SelectItem key={k._id || k.code} value={k.name}>
                          {k.name} ({k.code})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label className="font-extrabold text-muted-foreground text-[11px]">Group #</Label>
                  <Input value="KARIGAR" disabled className="h-8 text-xs font-bold bg-muted" />
                </div>

                <div>
                  <Label className="font-extrabold text-amber-950 dark:text-amber-200 text-[11px]">Series</Label>
                  <Input value={vchSeries} onChange={(e) => setVchSeries(e.target.value)} onFocus={(e) => e.target.select()} className="h-8 text-xs font-mono font-bold" />
                </div>

                <div>
                  <Label className="font-extrabold text-amber-950 dark:text-amber-200 text-[11px]">Date</Label>
                  <Input value={vchDate} onChange={(e) => setVchDate(e.target.value)} onFocus={(e) => e.target.select()} className="h-8 text-xs font-mono font-bold" />
                </div>

                <div>
                  <Label className="font-extrabold text-amber-950 dark:text-amber-200 text-[11px]">Bill No</Label>
                  <Input value={vchBillNo} onChange={(e) => setVchBillNo(e.target.value)} onFocus={(e) => e.target.select()} placeholder="e.g. IVL\101" className="h-8 text-xs font-mono font-bold text-amber-800" />
                </div>
              </div>

              {/* TABLE CONTAINER: NO INTERNAL SCROLLBARS */}
              <div className="rounded-xl border border-amber-300 overflow-hidden">
                <Table className="w-full text-xs">
                  <TableHeader className="bg-amber-500/20 font-black text-[11px] uppercase border-b border-amber-400">
                    <TableRow className="hover:bg-transparent">
                      <TableHead className="w-[8%] px-1 py-1.5 text-center">Tag.No</TableHead>
                      <TableHead className="w-[16%] px-1 py-1.5">Item Name</TableHead>
                      <TableHead className="w-[5%] px-1 py-1.5 text-right">Pc</TableHead>
                      <TableHead className="w-[11%] px-1 py-1.5">Remarks</TableHead>
                      <TableHead className="w-[7%] px-1 py-1.5">Stamp</TableHead>
                      <TableHead className="w-[8%] px-1 py-1.5 text-right">Wt.</TableHead>
                      <TableHead className="w-[7%] px-1 py-1.5 text-right">Less</TableHead>
                      <TableHead className="w-[8%] px-1 py-1.5 text-right">Net.Wt</TableHead>
                      <TableHead className="w-[6%] px-1 py-1.5 text-right">Tunch</TableHead>
                      <TableHead className="w-[6%] px-1 py-1.5 text-right">Wstg</TableHead>
                      <TableHead className="w-[7%] px-1 py-1.5 text-right">Dia.Wt</TableHead>
                      <TableHead className="w-[10%] px-1 py-1.5 text-right font-black text-amber-900 dark:text-amber-300">Fine</TableHead>
                      <TableHead className="w-[4%] px-0 py-1.5 text-center"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {vchItems.map((row, idx) => (
                      <TableRow key={idx} className="hover:bg-amber-500/5 transition-colors">
                        <TableCell className="p-1">
                          <Input value={row.tagNo} onChange={(e) => updateVchRow(idx, "tagNo", e.target.value)} onFocus={(e) => e.target.select()} className="h-8 text-xs font-mono font-bold px-1.5" placeholder="Tag#" />
                        </TableCell>
                        <TableCell className="p-1">
                          <Input value={row.itemName} onChange={(e) => updateVchRow(idx, "itemName", e.target.value)} onFocus={(e) => e.target.select()} className="h-8 text-xs font-extrabold px-1.5" placeholder="Fine Gold / Item" />
                        </TableCell>
                        <TableCell className="p-1">
                          <Input type="number" value={row.pc === 0 ? "" : row.pc} onChange={(e) => updateVchRow(idx, "pc", e.target.value)} onFocus={(e) => e.target.select()} placeholder="0" className="h-8 text-xs font-mono text-right font-bold px-1" />
                        </TableCell>
                        <TableCell className="p-1">
                          <Input value={row.remarks} onChange={(e) => updateVchRow(idx, "remarks", e.target.value)} onFocus={(e) => e.target.select()} placeholder="Remarks" className="h-8 text-xs px-1.5" />
                        </TableCell>
                        <TableCell className="p-1">
                          <Input value={row.stamp} onChange={(e) => updateVchRow(idx, "stamp", e.target.value)} onFocus={(e) => e.target.select()} className="h-8 text-xs font-bold px-1" placeholder="24K" />
                        </TableCell>
                        <TableCell className="p-1">
                          <Input type="number" step="0.001" value={row.grossWeight === 0 ? "" : row.grossWeight} onChange={(e) => updateVchRow(idx, "grossWeight", e.target.value)} onFocus={(e) => e.target.select()} placeholder="0.000" className="h-8 text-xs font-mono text-right font-extrabold text-amber-900 border-amber-300 px-1" />
                        </TableCell>
                        <TableCell className="p-1">
                          <Input type="number" step="0.001" value={row.lessWeight === 0 ? "" : row.lessWeight} onChange={(e) => updateVchRow(idx, "lessWeight", e.target.value)} onFocus={(e) => e.target.select()} placeholder="0.000" className="h-8 text-xs font-mono text-right font-bold px-1" />
                        </TableCell>
                        <TableCell className="p-1">
                          <Input type="number" step="0.001" value={row.netWeight === 0 ? "" : row.netWeight} readOnly className="h-8 text-xs font-mono text-right font-black bg-muted text-amber-950 px-1" />
                        </TableCell>
                        <TableCell className="p-1">
                          <Input type="number" step="0.1" value={row.tunch === 0 ? "" : row.tunch} onChange={(e) => updateVchRow(idx, "tunch", e.target.value)} onFocus={(e) => e.target.select()} placeholder="99.9" className="h-8 text-xs font-mono text-right font-bold px-1" />
                        </TableCell>
                        <TableCell className="p-1">
                          <Input type="number" step="0.1" value={row.wastage === 0 ? "" : row.wastage} onChange={(e) => updateVchRow(idx, "wastage", e.target.value)} onFocus={(e) => e.target.select()} placeholder="0.0" className="h-8 text-xs font-mono text-right font-bold px-1" />
                        </TableCell>
                        <TableCell className="p-1">
                          <Input type="number" step="0.01" value={row.diamondWeight === 0 ? "" : row.diamondWeight} onChange={(e) => updateVchRow(idx, "diamondWeight", e.target.value)} onFocus={(e) => e.target.select()} placeholder="0.00" className="h-8 text-xs font-mono text-right text-blue-700 font-extrabold px-1" />
                        </TableCell>
                        <TableCell className="p-1">
                          <Input type="number" step="0.001" value={row.fineGold === 0 ? "" : row.fineGold} onChange={(e) => updateVchRow(idx, "fineGold", e.target.value)} onFocus={(e) => e.target.select()} placeholder="0.000" className="h-8 text-xs font-mono text-right font-black text-amber-900 bg-amber-100/60 border-amber-400 px-1" />
                        </TableCell>
                        <TableCell className="p-0.5 text-center">
                          <Button type="button" size="icon" variant="ghost" className="size-6 text-destructive hover:bg-destructive/10" onClick={() => removeVchRow(idx)}>
                            <Minus className="size-3.5" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              <div className="flex flex-wrap justify-between items-center gap-2">
                <Button type="button" size="sm" variant="outline" className="h-8 text-xs gap-1 font-extrabold border-amber-400 text-amber-900 hover:bg-amber-100" onClick={addVchRow}>
                  <Plus className="size-3.5" /> Add Item Line
                </Button>

                {(() => {
                  const totGross = vchItems.reduce((sum, r) => sum + (parseFloat(r.grossWeight) || 0), 0);
                  const totFine = vchItems.reduce((sum, r) => sum + (parseFloat(r.fineGold) || 0), 0);
                  const totDia = vchItems.reduce((sum, r) => sum + (parseFloat(r.diamondWeight) || 0), 0);

                  return (
                    <div className="flex flex-wrap items-center gap-3.5 text-xs font-bold p-2 rounded-xl bg-amber-500/10 border border-amber-300">
                      <span>Total Gross Wt: <span className="font-mono text-amber-950 font-black">{totGross.toFixed(3)}g</span></span>
                      <span>Total Dia Wt: <span className="font-mono text-blue-900 font-black">{totDia.toFixed(2)}ct</span></span>
                      <span className="text-xs sm:text-sm bg-amber-600 text-white px-2.5 py-0.5 rounded-lg font-black shadow-2xs">
                        Fine Gold Issued: {totFine.toFixed(3)}g
                      </span>
                    </div>
                  );
                })()}
              </div>
            </div>

            <DialogFooter className="border-t border-border pt-2.5">
              <Button type="button" variant="outline" className="h-9 text-xs font-bold" onClick={() => setIsStkIssueModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" className="h-9 text-xs gap-2 font-black bg-amber-600 hover:bg-amber-700 text-white shadow-sm px-5">
                <Hammer className="size-4" /> Save Issue Voucher (STK ISSUE M)
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* DIALOG 2: STK RECEIVE M MODAL — ONE LOOK FULL PAGE VIEW (NO SCROLLBARS) */}
      <Dialog open={isStkReceiveModalOpen} onOpenChange={setIsStkReceiveModalOpen}>
        <DialogContent className="max-w-[99vw] w-[99vw] sm:max-w-[99vw] max-h-[96vh] border-emerald-400 shadow-2xl flex flex-col overflow-hidden p-3.5 sm:p-4 bg-background">
          <form onSubmit={handleStkReceiveSubmit} className="flex flex-col justify-between overflow-hidden gap-2.5">
            <div className="space-y-2.5">
              <DialogHeader className="border-b border-border pb-2">
                <DialogTitle className="flex items-center justify-between text-base font-extrabold text-emerald-950 dark:text-emerald-200">
                  <div className="flex items-center gap-2">
                    <div className="flex size-8 items-center justify-center rounded-lg bg-emerald-600 text-white shadow-xs">
                      <Boxes className="size-4" />
                    </div>
                    <span>RECEIVE VOUCHER (STK RECEIVE M)</span>
                  </div>
                  <Badge className="bg-emerald-600 text-white text-xs font-mono font-extrabold px-2.5 py-0.5">Group # KARIGAR</Badge>
                </DialogTitle>
                <DialogDescription className="text-xs font-medium">
                  Receive finished ornaments, scrap gold, and diamonds from Karigar. (One-Look View — No Scrollbars)
                </DialogDescription>
              </DialogHeader>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-300 text-xs">
                <div>
                  <Label className="font-extrabold text-emerald-950 dark:text-emerald-200 text-[11px]">Account (Karigar) *</Label>
                  <Select value={recAccount} onValueChange={setRecAccount}>
                    <SelectTrigger className="h-8 text-xs bg-background font-bold border-emerald-300">
                      <SelectValue placeholder="Select Karigar..." />
                    </SelectTrigger>
                    <SelectContent className="font-bold">
                      {karigarList.map((k) => (
                        <SelectItem key={k._id || k.code} value={k.name}>
                          {k.name} ({k.code})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label className="font-extrabold text-muted-foreground text-[11px]">Group #</Label>
                  <Input value="KARIGAR" disabled className="h-8 text-xs font-bold bg-muted" />
                </div>

                <div>
                  <Label className="font-extrabold text-emerald-950 dark:text-emerald-200 text-[11px]">Series</Label>
                  <Input value={recSeries} onChange={(e) => setRecSeries(e.target.value)} onFocus={(e) => e.target.select()} className="h-8 text-xs font-mono font-bold" />
                </div>

                <div>
                  <Label className="font-extrabold text-emerald-950 dark:text-emerald-200 text-[11px]">Date</Label>
                  <Input value={recDate} onChange={(e) => setRecDate(e.target.value)} onFocus={(e) => e.target.select()} className="h-8 text-xs font-mono font-bold" />
                </div>

                <div>
                  <Label className="font-extrabold text-emerald-950 dark:text-emerald-200 text-[11px]">Bill No</Label>
                  <Input value={recBillNo} onChange={(e) => setRecBillNo(e.target.value)} onFocus={(e) => e.target.select()} placeholder="e.g. RVL\101" className="h-8 text-xs font-mono font-bold text-emerald-800" />
                </div>
              </div>

              {/* TABLE CONTAINER: NO INTERNAL SCROLLBARS */}
              <div className="rounded-xl border border-emerald-300 overflow-hidden">
                <Table className="w-full text-xs">
                  <TableHeader className="bg-emerald-500/20 font-black text-[11px] uppercase border-b border-emerald-400">
                    <TableRow className="hover:bg-transparent">
                      <TableHead className="w-[8%] px-1 py-1.5 text-center">Tag.No</TableHead>
                      <TableHead className="w-[16%] px-1 py-1.5">Item Name</TableHead>
                      <TableHead className="w-[5%] px-1 py-1.5 text-right">Pc</TableHead>
                      <TableHead className="w-[11%] px-1 py-1.5">Remarks</TableHead>
                      <TableHead className="w-[7%] px-1 py-1.5">Stamp</TableHead>
                      <TableHead className="w-[8%] px-1 py-1.5 text-right">Wt.</TableHead>
                      <TableHead className="w-[7%] px-1 py-1.5 text-right">Less</TableHead>
                      <TableHead className="w-[8%] px-1 py-1.5 text-right">Net.Wt</TableHead>
                      <TableHead className="w-[6%] px-1 py-1.5 text-right">Tunch</TableHead>
                      <TableHead className="w-[6%] px-1 py-1.5 text-right">Wstg</TableHead>
                      <TableHead className="w-[7%] px-1 py-1.5 text-right">Dia.Wt</TableHead>
                      <TableHead className="w-[10%] px-1 py-1.5 text-right font-black text-emerald-900 dark:text-emerald-300">Fine</TableHead>
                      <TableHead className="w-[4%] px-0 py-1.5 text-center"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {recItems.map((row, idx) => (
                      <TableRow key={idx} className="hover:bg-emerald-500/5 transition-colors">
                        <TableCell className="p-1">
                          <Input value={row.tagNo} onChange={(e) => updateRecRow(idx, "tagNo", e.target.value)} onFocus={(e) => e.target.select()} className="h-8 text-xs font-mono font-bold px-1.5" placeholder="Tag#" />
                        </TableCell>
                        <TableCell className="p-1">
                          <Input value={row.itemName} onChange={(e) => updateRecRow(idx, "itemName", e.target.value)} onFocus={(e) => e.target.select()} className="h-8 text-xs font-extrabold px-1.5" placeholder="GOLD RING / Item" />
                        </TableCell>
                        <TableCell className="p-1">
                          <Input type="number" value={row.pc === 0 ? "" : row.pc} onChange={(e) => updateRecRow(idx, "pc", e.target.value)} onFocus={(e) => e.target.select()} placeholder="0" className="h-8 text-xs font-mono text-right font-bold px-1" />
                        </TableCell>
                        <TableCell className="p-1">
                          <Input value={row.remarks} onChange={(e) => updateRecRow(idx, "remarks", e.target.value)} onFocus={(e) => e.target.select()} placeholder="Remarks" className="h-8 text-xs px-1.5" />
                        </TableCell>
                        <TableCell className="p-1">
                          <Input value={row.stamp} onChange={(e) => updateRecRow(idx, "stamp", e.target.value)} onFocus={(e) => e.target.select()} className="h-8 text-xs font-bold px-1" placeholder="18K" />
                        </TableCell>
                        <TableCell className="p-1">
                          <Input type="number" step="0.001" value={row.grossWeight === 0 ? "" : row.grossWeight} onChange={(e) => updateRecRow(idx, "grossWeight", e.target.value)} onFocus={(e) => e.target.select()} placeholder="0.000" className="h-8 text-xs font-mono text-right font-extrabold text-emerald-900 border-emerald-300 px-1" />
                        </TableCell>
                        <TableCell className="p-1">
                          <Input type="number" step="0.001" value={row.lessWeight === 0 ? "" : row.lessWeight} onChange={(e) => updateRecRow(idx, "lessWeight", e.target.value)} onFocus={(e) => e.target.select()} placeholder="0.000" className="h-8 text-xs font-mono text-right font-bold px-1" />
                        </TableCell>
                        <TableCell className="p-1">
                          <Input type="number" step="0.001" value={row.netWeight === 0 ? "" : row.netWeight} readOnly className="h-8 text-xs font-mono text-right font-black bg-muted text-emerald-950 px-1" />
                        </TableCell>
                        <TableCell className="p-1">
                          <Input type="number" step="0.1" value={row.tunch === 0 ? "" : row.tunch} onChange={(e) => updateRecRow(idx, "tunch", e.target.value)} onFocus={(e) => e.target.select()} placeholder="80.0" className="h-8 text-xs font-mono text-right font-bold px-1" />
                        </TableCell>
                        <TableCell className="p-1">
                          <Input type="number" step="0.1" value={row.wastage === 0 ? "" : row.wastage} onChange={(e) => updateRecRow(idx, "wastage", e.target.value)} onFocus={(e) => e.target.select()} placeholder="0.0" className="h-8 text-xs font-mono text-right font-bold px-1" />
                        </TableCell>
                        <TableCell className="p-1">
                          <Input type="number" step="0.01" value={row.diamondWeight === 0 ? "" : row.diamondWeight} onChange={(e) => updateRecRow(idx, "diamondWeight", e.target.value)} onFocus={(e) => e.target.select()} placeholder="0.00" className="h-8 text-xs font-mono text-right text-blue-700 font-extrabold px-1" />
                        </TableCell>
                        <TableCell className="p-1">
                          <Input type="number" step="0.001" value={row.fineGold === 0 ? "" : row.fineGold} onChange={(e) => updateRecRow(idx, "fineGold", e.target.value)} onFocus={(e) => e.target.select()} placeholder="0.000" className="h-8 text-xs font-mono text-right font-black text-emerald-900 bg-emerald-100/60 border-emerald-400 px-1" />
                        </TableCell>
                        <TableCell className="p-0.5 text-center">
                          <Button type="button" size="icon" variant="ghost" className="size-6 text-destructive hover:bg-destructive/10" onClick={() => removeRecRow(idx)}>
                            <Minus className="size-3.5" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              <div className="flex flex-wrap justify-between items-center gap-2">
                <Button type="button" size="sm" variant="outline" className="h-8 text-xs gap-1 font-extrabold border-emerald-400 text-emerald-900 hover:bg-emerald-100" onClick={addRecRow}>
                  <Plus className="size-3.5" /> Add Item Line
                </Button>

                {(() => {
                  const targetK = karigarList.find((k) => k.name === recAccount);
                  const lastBal = targetK ? (targetK.fineGoldBalance || 0) : 0;
                  const totNet = recItems.reduce((sum, r) => sum + (parseFloat(r.netWeight) || 0), 0);
                  const totFineRet = recItems.reduce((sum, r) => sum + (parseFloat(r.fineGold) || 0), 0);
                  const totDiaRet = recItems.reduce((sum, r) => sum + (parseFloat(r.diamondWeight) || 0), 0);
                  const netBal = lastBal - totFineRet;
                  const opDia = targetK ? (targetK.diamondBalance || 0) : 0;
                  const clDia = opDia - totDiaRet;

                  return (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-bold p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-300">
                      <div>
                        <span className="text-[10px] text-muted-foreground block">Last Fine Bal</span>
                        <span className="font-mono text-amber-900 font-black">{lastBal.toFixed(3)}g</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-muted-foreground block">Fine Returned</span>
                        <span className="font-mono text-emerald-800 font-black">-{totFineRet.toFixed(3)}g</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-muted-foreground block">Closing Fine Bal</span>
                        <span className="font-mono text-blue-900 text-sm font-black">{netBal.toFixed(3)}g</span>
                      </div>
                      <div>
                        <span className="text-[10px] text-muted-foreground block">Cl.Dia Wt</span>
                        <span className="font-mono text-purple-900 font-black">{clDia.toFixed(2)}ct</span>
                      </div>
                    </div>
                  );
                })()}
              </div>
            </div>

            <DialogFooter className="border-t border-border pt-2.5">
              <Button type="button" variant="outline" className="h-9 text-xs font-bold" onClick={() => setIsStkReceiveModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" className="h-9 text-xs gap-2 font-black bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm px-5">
                <Boxes className="size-4" /> Save Receive Voucher (STK RECEIVE M)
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
              <div className="grid gap-1.5">
                <Label className="font-semibold">Goldsmith / Karigar Name *</Label>
                <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Enter Goldsmith / Karigar Name" required />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="grid gap-1.5">
                  <Label className="font-semibold">Phone Number</Label>
                  <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Enter Phone Number" />
                </div>
                <div className="grid gap-1.5">
                  <Label className="font-semibold">Specialization</Label>
                  <Select value={specialization} onValueChange={setSpecialization}>
                    <SelectTrigger className="bg-background">
                      <SelectValue placeholder="Select..." />
                    </SelectTrigger>
                    <SelectContent className="font-semibold">
                      <SelectItem value="Casting & Moulding">Casting & Moulding</SelectItem>
                      <SelectItem value="Antique Kundan">Antique Kundan</SelectItem>
                      <SelectItem value="Diamond Setting">Diamond Setting</SelectItem>
                      <SelectItem value="Polish & Finishing">Polish & Finishing</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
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

      {/* DIALOG: COMPLETE JOBWORK & RESTOCK FINISHED ITEM TO INVENTORY VAULT */}
      <Dialog open={isRestockModalOpen} onOpenChange={setIsRestockModalOpen}>
        <DialogContent className="sm:max-w-xl border-emerald-400 shadow-2xl bg-background">
          <form onSubmit={handleCompleteAndRestockSubmit} className="space-y-4 text-xs">
            <DialogHeader className="border-b border-border pb-3">
              <DialogTitle className="flex items-center gap-2 text-base font-extrabold text-emerald-950 dark:text-emerald-200">
                <div className="size-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center font-bold">
                  <Boxes className="size-4" />
                </div>
                <span>Complete Jobwork & Restock Item to Inventory Vault</span>
              </DialogTitle>
              <DialogDescription className="text-xs">
                Enter finished item specs (Gross Wt, Net Wt, Touch %). This item will be restocked directly into Inventory Vault and Karigar gold liability reduced.
              </DialogDescription>
            </DialogHeader>

            {restockJob && (
              <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-300 flex items-center justify-between text-xs font-semibold">
                <div>
                  <span className="font-extrabold text-amber-900 dark:text-amber-300">Job No: {restockJob.jobNo}</span>
                  <div className="text-[11px] text-muted-foreground">Karigar: <strong>{restockJob.karigar3Name || restockJob.karigar2Name || restockJob.karigarName}</strong></div>
                </div>
                <div className="text-right">
                  <span className="text-[10px] uppercase font-bold text-muted-foreground block">Pure Gold Issued</span>
                  <span className="font-mono font-extrabold text-amber-800">{grams(restockJob.pureGoldIssued || restockJob.fineGoldIssued || 0)}</span>
                </div>
              </div>
            )}

            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="font-extrabold text-xs">Finished Tag / Lot # *</Label>
                  <Input
                    placeholder="e.g. TAG-22K-BANG-001"
                    value={restockForm.tagNo}
                    onChange={(e) => setRestockForm({ ...restockForm, tagNo: e.target.value })}
                    className="h-9 text-xs font-mono font-extrabold border-emerald-300"
                  />
                </div>

                <div>
                  <Label className="font-extrabold text-xs">Finished Item Name *</Label>
                  <Input
                    placeholder="e.g. 22K Designer Gold Bangle"
                    value={restockForm.itemName}
                    onChange={(e) => setRestockForm({ ...restockForm, itemName: e.target.value })}
                    className="h-9 text-xs font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <Label className="font-extrabold text-xs">Gross Weight (gms) *</Label>
                  <Input
                    type="number"
                    step="0.001"
                    value={restockForm.grossWeight}
                    onChange={(e) => {
                      const gr = e.target.value;
                      const less = Number(restockForm.lessWeight) || 0;
                      const net = Math.max(0, (Number(gr) || 0) - less);
                      setRestockForm({ ...restockForm, grossWeight: gr, netWeight: String(net.toFixed(3)) });
                    }}
                    className="h-9 text-xs font-mono font-extrabold text-emerald-900 border-emerald-300"
                  />
                </div>

                <div>
                  <Label className="font-extrabold text-xs">Less / Stones Wt (gms)</Label>
                  <Input
                    type="number"
                    step="0.001"
                    value={restockForm.lessWeight}
                    onChange={(e) => {
                      const less = e.target.value;
                      const gr = Number(restockForm.grossWeight) || 0;
                      const net = Math.max(0, gr - (Number(less) || 0));
                      setRestockForm({ ...restockForm, lessWeight: less, netWeight: String(net.toFixed(3)) });
                    }}
                    className="h-9 text-xs font-mono font-bold"
                  />
                </div>

                <div>
                  <Label className="font-extrabold text-xs">Net Weight (gms)</Label>
                  <Input
                    type="number"
                    step="0.001"
                    readOnly
                    value={restockForm.netWeight}
                    className="h-9 text-xs font-mono font-black bg-muted text-emerald-950"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <Label className="font-extrabold text-xs">Touch / Purity (%) *</Label>
                  <div className="flex items-center gap-1.5">
                    <Input
                      type="number"
                      step="0.1"
                      placeholder="e.g. 91.6 or 99.5"
                      value={restockForm.touchPurity}
                      onChange={(e) => setRestockForm({ ...restockForm, touchPurity: e.target.value })}
                      className="h-9 text-xs font-mono font-bold flex-1"
                    />
                    <Select
                      onValueChange={(val) => setRestockForm({ ...restockForm, touchPurity: val })}
                    >
                      <SelectTrigger className="h-9 w-24 text-xs font-semibold px-2 bg-muted/40 shrink-0">
                        <SelectValue placeholder="Quick Pick" />
                      </SelectTrigger>
                      <SelectContent className="font-bold">
                        <SelectItem value="99.5">99.5% (24K)</SelectItem>
                        <SelectItem value="91.6">91.6% (22K)</SelectItem>
                        <SelectItem value="83.3">83.3% (20K)</SelectItem>
                        <SelectItem value="75.0">75.0% (18K)</SelectItem>
                        <SelectItem value="58.5">58.5% (14K)</SelectItem>
                        <SelectItem value="99.9">99.9%</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div>
                  <Label className="font-extrabold text-xs">Wastage (%)</Label>
                  <Input
                    type="number"
                    step="0.1"
                    value={restockForm.wastageGms}
                    onChange={(e) => setRestockForm({ ...restockForm, wastageGms: e.target.value })}
                    className="h-9 text-xs font-mono font-bold"
                  />
                </div>

                <div>
                  <Label className="font-extrabold text-xs">Calculated Fine Gold</Label>
                  <div className="h-9 rounded-md border border-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 flex items-center justify-center font-mono font-black text-emerald-900 dark:text-emerald-200">
                    {grams(
                      ((Number(restockForm.netWeight) || 0) *
                        ((Number(restockForm.touchPurity) || 91.6) + (Number(restockForm.wastageGms) || 0))) /
                        100
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <Label className="font-extrabold text-xs">Labour Rate (₹)</Label>
                  <Input
                    type="number"
                    value={restockForm.labourRate}
                    onChange={(e) => setRestockForm({ ...restockForm, labourRate: e.target.value })}
                    className="h-9 text-xs font-bold"
                  />
                </div>

                <div>
                  <Label className="font-extrabold text-xs">Labour Basis</Label>
                  <Select
                    value={restockForm.labourOn}
                    onValueChange={(val) => setRestockForm({ ...restockForm, labourOn: val })}
                  >
                    <SelectTrigger className="h-9 text-xs font-semibold">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="font-semibold">
                      <SelectItem value="Wt">Per Gram Weight</SelectItem>
                      <SelectItem value="Pc">Per Piece</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label className="font-extrabold text-xs">Stock Gold Rate (₹/g)</Label>
                  <Input
                    type="number"
                    value={restockForm.ratePerGram}
                    onChange={(e) => setRestockForm({ ...restockForm, ratePerGram: e.target.value })}
                    className="h-9 text-xs font-bold"
                  />
                </div>

                <div>
                  <Label className="font-extrabold text-xs">Vault / Location</Label>
                  <Input
                    type="text"
                    value={restockForm.warehouse || ""}
                    onChange={(e) => setRestockForm({ ...restockForm, warehouse: e.target.value })}
                    placeholder="Enter location manually..."
                    className="h-9 text-xs font-bold"
                  />
                </div>
              </div>
            </div>

            <DialogFooter className="border-t border-border pt-3 flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setIsRestockModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" className="font-extrabold bg-emerald-600 hover:bg-emerald-700 text-white gap-1">
                <Boxes className="size-4" /> Restock Item to Inventory Vault & Settle Khata
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      {/* DIALOG: MULTI-KARIGAR STAGE HANDOVER MODAL */}
      <Dialog open={isHandoverModalOpen} onOpenChange={setIsHandoverModalOpen}>
        <DialogContent className="sm:max-w-xl border-amber-400 shadow-2xl bg-background">
          <form onSubmit={handleHandoverSubmit} className="space-y-4 text-xs">
            <DialogHeader className="border-b border-border pb-3">
              <DialogTitle className="flex items-center gap-2 text-base font-extrabold text-amber-950 dark:text-amber-200">
                <div className="size-8 rounded-lg bg-amber-600 text-white flex items-center justify-center font-bold">
                  <ArrowRight className="size-4" />
                </div>
                <span>Multi-Karigar Stage Handover (Step {handoverTargetStage - 1} → Step {handoverTargetStage})</span>
              </DialogTitle>
              <DialogDescription className="text-xs">
                Pass metal between Karigars. The metal difference (shortfall/loss) will automatically stay as a Fine Gold liability in the sending Karigar's Khata balance.
              </DialogDescription>
            </DialogHeader>

            {handoverJob && (
              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-300 space-y-2 text-xs">
                <div className="flex items-center justify-between font-bold">
                  <span>Job No: <strong className="text-amber-800">{handoverJob.jobNo}</strong> ({handoverJob.itemName})</span>
                  <span>Sending Karigar: <strong className="text-amber-950 dark:text-amber-200">{handoverTargetStage === 2 ? handoverJob.karigarName : (handoverJob.karigar2Name || handoverJob.karigarName)}</strong></span>
                </div>
              </div>
            )}

            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="font-extrabold text-xs">Returned Weight by Sender (gms) *</Label>
                  <Input
                    type="number"
                    step="0.001"
                    value={handoverRetWeight}
                    onChange={(e) => setHandoverRetWeight(e.target.value)}
                    placeholder="e.g. 95.000"
                    className="h-9 text-xs font-mono font-extrabold text-amber-900 border-amber-300"
                    required
                  />
                </div>

                <div>
                  <Label className="font-extrabold text-xs">Touch / Purity (%) *</Label>
                  <div className="flex items-center gap-1.5">
                    <Input
                      type="number"
                      step="0.1"
                      value={handoverTouch}
                      onChange={(e) => setHandoverTouch(e.target.value)}
                      placeholder="e.g. 99.5"
                      className="h-9 text-xs font-mono font-bold flex-1"
                      required
                    />
                    <Select
                      onValueChange={(val) => setHandoverTouch(val)}
                    >
                      <SelectTrigger className="h-9 w-24 text-xs font-semibold px-2 bg-muted/40 shrink-0">
                        <SelectValue placeholder="Quick Pick" />
                      </SelectTrigger>
                      <SelectContent className="font-bold">
                        <SelectItem value="99.5">99.5% (24K)</SelectItem>
                        <SelectItem value="91.6">91.6% (22K)</SelectItem>
                        <SelectItem value="83.3">83.3% (20K)</SelectItem>
                        <SelectItem value="75.0">75.0% (18K)</SelectItem>
                        <SelectItem value="58.5">58.5% (14K)</SelectItem>
                        <SelectItem value="99.9">99.9%</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>

              {/* Calculated Fine & Shortfall Liability Summary */}
              {handoverJob && (
                (() => {
                  const issuedFine = handoverTargetStage === 2 ? (handoverJob.pureGoldIssued || handoverJob.fineGoldIssued || 0) : (handoverJob.stage1MetalAdded || handoverJob.pureGoldIssued || handoverJob.fineGoldIssued || 0);
                  const retWt = Number(handoverRetWeight) || 0;
                  const tch = Number(handoverTouch) || 99.5;
                  const retFine = parseFloat(((retWt * tch) / 100).toFixed(3));
                  const shortfall = parseFloat((issuedFine - retFine).toFixed(3));
                  const senderName = handoverTargetStage === 2 ? handoverJob.karigarName : (handoverJob.karigar2Name || handoverJob.karigarName);

                  return (
                    <div className="p-3 rounded-xl bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-950/40 dark:to-orange-950/40 border border-amber-300 space-y-1.5 text-xs">
                      <div className="flex items-center justify-between font-bold">
                        <span>Calculated Fine Gold Handed Over:</span>
                        <span className="font-mono font-extrabold text-emerald-700">{retFine.toFixed(3)}g</span>
                      </div>
                      <div className="flex items-center justify-between font-bold text-amber-900 dark:text-amber-200">
                        <span>Shortfall / Loss remaining with {senderName}:</span>
                        <span className="font-mono font-black text-rose-600">{shortfall > 0 ? `${shortfall.toFixed(3)}g` : `0.000g`}</span>
                      </div>
                      <p className="text-[11px] text-muted-foreground italic">
                        * Note: {shortfall > 0 ? `${shortfall.toFixed(3)}g Fine Gold will remain as a Debit balance in ${senderName}'s Khata account (Karigar owes ${shortfall.toFixed(3)}g fine gold).` : `Zero shortfall. Entire metal transferred to next Karigar.`}
                      </p>
                    </div>
                  );
                })()
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="font-extrabold text-xs">Select Next Karigar (Karigar {handoverTargetStage}) *</Label>
                  <Select value={handoverNextKarigarId} onValueChange={setHandoverNextKarigarId}>
                    <SelectTrigger className="h-9 text-xs font-bold border-amber-300 bg-background">
                      <SelectValue placeholder="Select Karigar..." />
                    </SelectTrigger>
                    <SelectContent className="font-bold">
                      {karigarList.map((k) => (
                        <SelectItem key={k._id || k.code} value={k._id || k.code}>
                          {k.name} ({k.specialization || k.code})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label className="font-extrabold text-xs">Next Stage Role / Work</Label>
                  <Input
                    value={handoverNextStageRole}
                    onChange={(e) => setHandoverNextStageRole(e.target.value)}
                    placeholder="e.g. Making & Setting"
                    className="h-9 text-xs font-bold"
                  />
                </div>
              </div>
            </div>

            <DialogFooter className="border-t border-border pt-3 flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setIsHandoverModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" className="font-extrabold bg-amber-600 hover:bg-amber-700 text-white gap-1">
                <ArrowRight className="size-4" /> Confirm Stage Handover & Post Ledger
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* DIALOG: EDIT 3-STEP MANUFACTURING STAGE WORK DETAILS */}
      <Dialog open={isEditStageModalOpen} onOpenChange={setIsEditStageModalOpen}>
        <DialogContent className="sm:max-w-lg border-amber-400 shadow-2xl bg-background">
          <form onSubmit={(e) => handleSaveEditStageSubmit(e, false)} className="space-y-4 text-xs">
            <DialogHeader className="border-b border-border pb-3">
              <DialogTitle className="flex items-center gap-2 text-base font-extrabold text-amber-950 dark:text-amber-200">
                <div className="size-8 rounded-lg bg-amber-600 text-white flex items-center justify-center font-bold">
                  <Hammer className="size-4" />
                </div>
                <span>
                  Edit Stage {editStageNo} Work — {editStageNo === 1 ? "1. Casting & Moulding" : editStageNo === 2 ? "2. Setting & Stones" : "3. Polishing & BIS"}
                </span>
              </DialogTitle>
              <DialogDescription className="text-xs font-medium">
                Set exact returned weight, touch purity (%), and karigar details for Step {editStageNo}.
              </DialogDescription>
            </DialogHeader>

            {editStageJob && (
              <div className="space-y-2">
                {/* 3-Stage Workflow Stepper Banner */}
                <div className="grid grid-cols-3 gap-1.5 p-2 rounded-xl bg-amber-500/10 border border-amber-300 text-[10px] font-bold">
                  <div className={`p-1.5 rounded-lg text-center transition-all ${editStageNo === 1 ? "bg-amber-600 text-white shadow-xs font-black" : "bg-muted/50 text-foreground"}`}>
                    <div>1. Casting</div>
                    <div className="text-[9px] opacity-90">{editStageJob.stage1Touch || 99.5}% Touch</div>
                  </div>
                  <div className={`p-1.5 rounded-lg text-center transition-all ${editStageNo === 2 ? "bg-blue-600 text-white shadow-xs font-black" : "bg-muted/50 text-foreground"}`}>
                    <div>2. Setting</div>
                    <div className="text-[9px] opacity-90">{editStageJob.stage2Touch || 91.6}% Touch</div>
                  </div>
                  <div className={`p-1.5 rounded-lg text-center transition-all ${editStageNo === 3 ? "bg-emerald-600 text-white shadow-xs font-black" : "bg-muted/50 text-foreground"}`}>
                    <div>3. Polish/HUID</div>
                    <div className="text-[9px] opacity-90">{editStageJob.stage3Touch || 91.6}% Touch</div>
                  </div>
                </div>

                <div className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-muted/40 border border-border text-xs font-bold">
                  <span>Job: <strong className="text-amber-700">{editStageJob.jobNo}</strong> ({editStageJob.itemName})</span>
                  <span className="text-muted-foreground">Target: <strong className="text-foreground">{editStageJob.targetPurity || "22K"}</strong></span>
                </div>
              </div>
            )}

            <div className="space-y-3">
              <div>
                <Label className="font-extrabold text-xs">Assigned Artisan / Karigar *</Label>
                <Select
                  value={editStageKarigarId}
                  onValueChange={(val) => {
                    setEditStageKarigarId(val);
                    const k = karigarList.find((k) => (k._id || k.code) === val);
                    if (k) setEditStageKarigarName(k.name);
                  }}
                >
                  <SelectTrigger className="h-9 text-xs font-bold bg-background border-amber-300">
                    <SelectValue placeholder="Select Karigar..." />
                  </SelectTrigger>
                  <SelectContent className="font-bold">
                    {karigarList.map((k) => (
                      <SelectItem key={k._id || k.code} value={k._id || k.code}>
                        {k.name} ({k.code}) — {k.specialization || "Artisan"}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label className="font-extrabold text-xs">Stage Work Role / Description</Label>
                <Input
                  value={editStageRole}
                  onChange={(e) => setEditStageRole(e.target.value)}
                  placeholder="e.g. Melting & Casting / Stone Setting / Polish"
                  className="h-9 text-xs font-semibold"
                />
              </div>

              {/* Stage Metal Input, Wt Added, Returned Weight & Touch Purity */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="font-extrabold text-xs">Metal Input (gms)</Label>
                  <Input
                    type="number"
                    step="0.001"
                    readOnly
                    value={editStageInputWeight}
                    className="h-9 text-xs font-mono font-black bg-muted text-amber-950 text-center"
                  />
                </div>

                <div>
                  <Label className="font-extrabold text-xs text-blue-700 dark:text-blue-400">
                    {editStageNo === 2 ? "Wt Added — Metal / Stones (gms)" : "Wt Added — Metal / Alloy (gms)"}
                  </Label>
                  <Input
                    type="number"
                    step="0.001"
                    value={editStageWtAdded}
                    onChange={(e) => {
                      const added = e.target.value;
                      setEditStageWtAdded(added);
                      const inputWt = Number(editStageInputWeight) || 0;
                      const addedWt = Number(added) || 0;
                      const baseWt = parseFloat((inputWt + addedWt).toFixed(3));
                      setEditStageBaseOutputWeight(String(baseWt));
                      // Re-apply labour on top of new base
                      const lbrRate = Number(editStageLabour);
                      const finalWt = lbrRate > 0 && lbrRate <= 100
                        ? parseFloat((baseWt + (baseWt * lbrRate) / 100).toFixed(3))
                        : baseWt;
                      setEditStageOutputWeight(String(finalWt));
                    }}
                    placeholder="0.000 (leave blank if none)"
                    className="h-9 text-xs font-mono font-bold text-blue-700 dark:text-blue-400 border-blue-400 text-center focus:ring-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="font-extrabold text-xs">Returned Wt (gms) *</Label>
                  <Input
                    type="number"
                    step="0.001"
                    value={editStageOutputWeight}
                    onChange={(e) => {
                      const outVal = e.target.value;
                      // When user types directly → treat as base (pre-labour), clear labour
                      setEditStageOutputWeight(outVal);
                      setEditStageBaseOutputWeight(outVal);
                      setEditStageLabour("");
                      const inputWt = Number(editStageInputWeight) || 0;
                      const outWt = Number(outVal) || 0;
                      const implied = parseFloat((outWt - inputWt).toFixed(3));
                      setEditStageWtAdded(implied !== 0 ? String(implied) : "");
                    }}
                    placeholder="e.g. 50.000"
                    className="h-9 text-xs font-mono font-black text-amber-900 border-amber-400 text-center focus:ring-amber-500"
                    required
                  />
                </div>

                <div>
                  <Label className="font-extrabold text-xs">Touch / Purity (%) *</Label>
                  <Input
                    type="number"
                    step="0.01"
                    value={editStageTouch}
                    onChange={(e) => setEditStageTouch(e.target.value)}
                    placeholder={editStageNo === 1 ? "99.5" : "91.6"}
                    className="h-9 text-xs font-mono font-black text-amber-900 border-amber-400 text-center bg-amber-500/5 focus:bg-background focus:ring-amber-500"
                    required
                  />
                </div>
              </div>

              {/* Quick Preset Purity Buttons */}
              <div className="flex items-center justify-between gap-1 pt-0.5">
                <span className="text-[11px] font-bold text-muted-foreground whitespace-nowrap">Quick Touch:</span>
                <div className="flex items-center gap-1 flex-wrap justify-end">
                  {[
                    { label: "99.9%", val: "99.9" },
                    { label: "99.5% (24K)", val: "99.5" },
                    { label: "91.6% (22K)", val: "91.6" },
                    { label: "83.3% (20K)", val: "83.3" },
                    { label: "75.0% (18K)", val: "75.0" },
                    { label: "58.5% (14K)", val: "58.5" },
                  ].map((p) => (
                    <button
                      key={p.val}
                      type="button"
                      onClick={() => setEditStageTouch(p.val)}
                      className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold border transition-all cursor-pointer ${
                        String(editStageTouch) === p.val
                          ? "bg-amber-600 text-white border-amber-600 shadow-xs scale-105"
                          : "bg-muted/60 hover:bg-amber-100 dark:hover:bg-amber-950 text-foreground border-border"
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Calculated Stage Output Summary Card */}
              {(() => {
                const inputWt = Number(editStageInputWeight) || 0;
                const netOutputWt = Number(editStageOutputWeight) || 0;
                const addedWt = Number(editStageWtAdded) || 0;
                const changeWt = parseFloat((netOutputWt - inputWt).toFixed(3));
                const touchPurity = Number(editStageTouch) || (editStageNo === 1 ? 99.5 : 91.6);
                const fineOutput = parseFloat(((netOutputWt * touchPurity) / 100).toFixed(3));
                const nextRecipient = editStageNo === 1 ? (editStageJob?.karigar2Name || "Karigar 2 (Setting)") : editStageNo === 2 ? (editStageJob?.karigar3Name || "Karigar 3 (Polish)") : "Inventory Vault";

                return (
                  <div className="p-3 rounded-xl bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-950/40 dark:to-orange-950/40 border border-amber-300 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between font-bold">
                      <span className="text-amber-950 dark:text-amber-200">Stage Net Handover Weight:</span>
                      <span className="font-mono text-sm font-black text-amber-900">{netOutputWt.toFixed(3)} g</span>
                    </div>
                    {addedWt !== 0 && (
                      <div className="flex items-center justify-between font-bold">
                        <span className="text-blue-700 dark:text-blue-300">Wt Added this Stage:</span>
                        <span className="font-mono text-sm font-black text-blue-700 dark:text-blue-400">
                          {addedWt >= 0 ? "+" : ""}{addedWt.toFixed(3)} g
                        </span>
                      </div>
                    )}
                    <div className="flex items-center justify-between font-bold">
                      <span className="text-emerald-950 dark:text-emerald-200">Calculated Fine Gold Output ({nextRecipient}):</span>
                      <span className="font-mono text-sm font-black text-emerald-700">
                        {fineOutput.toFixed(3)} g <span className="text-[11px] font-semibold text-muted-foreground">({netOutputWt.toFixed(3)}g × {touchPurity}%)</span>
                      </span>
                    </div>
                    <p className="text-[11px] text-muted-foreground italic">
                      * Net metal change: {changeWt >= 0 ? `+${changeWt.toFixed(3)}g (Metal Added / Cr)` : `${changeWt.toFixed(3)}g (Metal Loss / Dr)`} recorded in {editStageKarigarName || 'Karigar'}'s Khata balance.
                    </p>
                  </div>
                );
              })()}

              {/* Labour Rate & Calculated Labour Amount */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="font-extrabold text-xs">Stage Labour Rate / %</Label>
                  <Input
                    type="number"
                    step="0.01"
                    value={editStageLabour}
                    onChange={(e) => {
                      const rate = e.target.value;
                      setEditStageLabour(rate);
                      const baseWt = Number(editStageBaseOutputWeight) || Number(editStageOutputWeight) || 0;
                      const labourRate = Number(rate);
                      if (labourRate > 0 && labourRate <= 100) {
                        // Add labour grams to base weight → update Returned Wt
                        const labourGrams = (baseWt * labourRate) / 100;
                        const finalWt = parseFloat((baseWt + labourGrams).toFixed(3));
                        setEditStageOutputWeight(String(finalWt));
                      } else {
                        // Flat ₹/g or cleared → restore base weight
                        setEditStageOutputWeight(String(parseFloat(Number(baseWt).toFixed(3))));
                      }
                    }}
                    placeholder="e.g. 150 or 2%"
                    className="h-9 text-xs font-mono font-bold"
                  />
                </div>

                <div>
                  <Label className="font-extrabold text-xs">Instructions / Artisan Notes</Label>
                  <Input
                    value={editStageInstruction}
                    onChange={(e) => setEditStageInstruction(e.target.value)}
                    placeholder="Enter specific instructions or notes..."
                    className="h-9 text-xs font-medium"
                  />
                </div>
              </div>

              {/* Labour Calculation Summary */}
              {editStageLabour !== "" && Number(editStageLabour) > 0 && (() => {
                const baseWt = Number(editStageBaseOutputWeight) || 0;
                const finalWt = Number(editStageOutputWeight) || 0;
                const labourRate = Number(editStageLabour);
                const isPercent = labourRate <= 100;
                const labourGrams = isPercent ? parseFloat((finalWt - baseWt).toFixed(4)) : 0;
                const labourRs = !isPercent ? parseFloat((finalWt * labourRate).toFixed(2)) : 0;
                return (
                  <div className="p-3 rounded-xl bg-gradient-to-r from-violet-50 to-purple-50 dark:from-violet-950/30 dark:to-purple-950/30 border border-violet-300 dark:border-violet-700 space-y-1 text-xs">
                    <div className="flex items-center justify-between font-black text-[11px] text-violet-800 dark:text-violet-300 mb-1 uppercase tracking-wide">
                      <span>Labour Calculation — Step {editStageNo}</span>
                    </div>
                    <div className="flex items-center justify-between font-bold">
                      <span className="text-muted-foreground">Base Weight (pre-labour):</span>
                      <span className="font-mono font-black">{baseWt.toFixed(3)} g</span>
                    </div>
                    <div className="flex items-center justify-between font-bold">
                      <span className="text-muted-foreground">Labour Rate:</span>
                      <span className="font-mono font-black">{labourRate}{isPercent ? "%" : " \u20b9/g"}</span>
                    </div>
                    {isPercent && (
                      <div className="flex items-center justify-between font-bold">
                        <span className="text-violet-700 dark:text-violet-300">+ Labour Added (gms):</span>
                        <span className="font-mono font-black text-violet-700 dark:text-violet-300">
                          +{labourGrams.toFixed(4)} g <span className="text-[10px] font-semibold text-muted-foreground">({baseWt.toFixed(3)}g \u00d7 {labourRate}%)</span>
                        </span>
                      </div>
                    )}
                    <div className="flex items-center justify-between font-bold border-t border-violet-200 dark:border-violet-800 pt-1 mt-1">
                      <span className="text-violet-900 dark:text-violet-200 font-black">
                        {isPercent ? "Final Returned Wt (with Labour):" : "Labour Charge:"}
                      </span>
                      <span className="font-mono text-sm font-black text-violet-700 dark:text-violet-300">
                        {isPercent
                          ? <>{finalWt.toFixed(3)} g <span className="text-[10px] font-semibold text-muted-foreground">({baseWt.toFixed(3)} + {labourGrams.toFixed(4)}g labour)</span></>
                          : <>\u20b9 {labourRs.toFixed(2)} <span className="text-[10px] font-semibold text-muted-foreground">({finalWt.toFixed(3)}g \u00d7 \u20b9{labourRate}/g)</span></>
                        }
                      </span>
                    </div>
                  </div>
                );
              })()}
            </div>

            <DialogFooter className="border-t border-border pt-3 flex flex-wrap items-center justify-between gap-2">
              <Button type="button" variant="outline" onClick={() => setIsEditStageModalOpen(false)}>
                Cancel
              </Button>
              <div className="flex items-center gap-2">
                <Button type="submit" className="font-extrabold bg-amber-600 hover:bg-amber-700 text-white gap-1">
                  <CheckCircle2 className="size-4" /> Save Step {editStageNo}
                </Button>
                {editStageNo === 1 && (
                  <Button
                    type="button"
                    onClick={() => handleSaveEditStageSubmit(undefined, true)}
                    className="font-extrabold bg-blue-600 hover:bg-blue-700 text-white gap-1 shadow-xs"
                  >
                    <span>Save & Next Step (to Step 2)</span>
                    <ArrowRight className="size-4" />
                  </Button>
                )}
                {editStageNo === 2 && (
                  <Button
                    type="button"
                    onClick={() => handleSaveEditStageSubmit(undefined, true)}
                    className="font-extrabold bg-emerald-600 hover:bg-emerald-700 text-white gap-1 shadow-xs"
                  >
                    <span>Save & Next Step (to Step 3)</span>
                    <ArrowRight className="size-4" />
                  </Button>
                )}
                {editStageNo === 3 && (
                  <Button
                    type="button"
                    onClick={async () => {
                      if (!editStageTouch || isNaN(Number(editStageTouch)) || Number(editStageTouch) <= 0) {
                        toast.error("Please enter Step 3 Touch / Purity (%)");
                        return;
                      }
                      await handleSaveEditStageSubmit(undefined, false);
                      setIsEditStageModalOpen(false);
                      const currentJobObj = {
                        ...editStageJob,
                        grossWeight: editStageOutputWeight ? Number(editStageOutputWeight) : editStageJob.grossWeight,
                        netWeight: editStageOutputWeight ? Number(editStageOutputWeight) : editStageJob.netWeight,
                        stage3Touch: Number(editStageTouch),
                        touchPurity: Number(editStageTouch),
                        currentStage: 3,
                      };
                      handleOpenRestockModal(currentJobObj);
                    }}
                    className="font-extrabold bg-emerald-600 hover:bg-emerald-700 text-white gap-1 shadow-sm"
                  >
                    <Boxes className="size-4" /> Save & Restock Vault
                  </Button>
                )}
              </div>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
