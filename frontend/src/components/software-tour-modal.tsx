import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  Sparkles,
  BookOpen,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  X,
  Receipt,
  Boxes,
  Users,
  ShoppingCart,
  Landmark,
  FileText,
  Keyboard,
  Compass,
  Truck,
  HeartHandshake,
  Bell,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export interface TourStep {
  title: string;
  subtitle: string;
  description: string;
  route: string;
  icon: any;
  shortcut: string;
  highlights: string[];
}

export const TOUR_STEPS: TourStep[] = [
  {
    title: "1. Executive Dashboard",
    subtitle: "Real-time ERP Metrics & Live Bullion Ticker",
    description: "Welcome to JEWELLARIEFY ERP! The dashboard gives you an instant overview of total gold & silver stock weight, live customer receivables, daily sales, active jobwork orders, and live bullion market rates.",
    route: "/",
    icon: Compass,
    shortcut: "Alt + 1 or Alt + D",
    highlights: [
      "Live Gold (24K, 22K, 18K) & Silver ticker (click to update rates)",
      "Total gold/silver stock in grams & fine weight balance",
      "Customer receivables & pending balances",
      "Quick action buttons & operational shortcuts",
    ],
  },
  {
    title: "2. Wholesale Billing POS",
    subtitle: "Fast Invoice Generation & Automatic Stock Deduction",
    description: "Generate B2B wholesale GST invoices in seconds. Calculates metal rate, making charges, waste %, stone weight, and auto-deducts sold items from stock lot inventory.",
    route: "/billing?new=1",
    icon: Receipt,
    shortcut: "F1 or Alt + B / Alt + N",
    highlights: [
      "F1 / Alt + B: Instant New Sales Invoice Modal",
      "Barcode item scanner & lot lookup",
      "Auto-calculation of Net Weight = Gross Wt - Stone Wt",
      "Instant PDF invoice printing & WhatsApp sharing",
    ],
  },
  {
    title: "3. Complete Inventory Engine",
    subtitle: "Accounting-Ledger Stock, Vaults & Barcode Tags",
    description: "Maintain accurate stock for Fine Jewellery & Bullion Lots. Every stock movement (purchase, sale, return, adjustment, vault transfer) is tracked in an accounting stock ledger.",
    route: "/inventory?new=1",
    icon: Boxes,
    shortcut: "F2 or Alt + P / Alt + I",
    highlights: [
      "F2 / Alt + P: Add New Product & Stock Lot",
      "Alt + S: OPEN.STOCK Fast Voucher Grid Entry",
      "Alt + A: Physical Stock Audit & Adjustment",
      "Alt + T: Multi-Vault Inter-Location Transfers",
    ],
  },
  {
    title: "4. Karigars & MMI Jobwork Manufacturing",
    subtitle: "Issue 100% Pure Gold, 3-Stage Workflow & Scrap Reconciliation",
    description: "Manage artisan jobwork orders with MMI System logic. Issue 100% pure gold to Karigar 1 (Casting), track Karigar 2 (Setting), Karigar 3 (Polishing/Scraping), and calculate original pure gold balance remaining.",
    route: "/karigars?new=1",
    icon: Users,
    shortcut: "F3 or Alt + K (Issue Gold: Alt + J)",
    highlights: [
      "F3 / Alt + K: Create Karigar Credentials",
      "Alt + J: Issue 100% Pure Gold to 3 Karigars",
      "3-Stage Multi-Karigar Workflow (Casting -> Setting -> Polish)",
      "Original Pure Gold Remaining Balance Reconciliation",
    ],
  },
  {
    title: "5. Inward Purchase Orders & Bullion Procurement",
    subtitle: "Pure Gold Supplier Purchases & Rate Locking",
    description: "Record pure gold and silver raw material purchases from suppliers & refineries. Automatically logs inward stock movements and updates accounts payable.",
    route: "/purchase?new=1",
    icon: ShoppingCart,
    shortcut: "F4 or Alt + O",
    highlights: [
      "F4 / Alt + O: Raise New Supplier Purchase Order",
      "Gold rate lock & purity specs (99.9%, 99.5%)",
      "Direct inward stock ledger posting",
      "Link PO gold directly to Karigar Jobwork orders",
    ],
  },
  {
    title: "6. Metal & Cash Accounts Ledger",
    subtitle: "Double-Entry Vouchers & Customer Metal Balances",
    description: "Complete financial accounting. Record daily cash receipts, payments, bank transfers, and gold/silver metal ledger entries for customers and suppliers.",
    route: "/accounts?new=1",
    icon: Landmark,
    shortcut: "F5 or Alt + L",
    highlights: [
      "F5 / Alt + L: Post Cash/Metal Ledger Voucher",
      "Daily Day Book & Cash Register",
      "Customer/Supplier Triple Balance (Gold + Silver + Cash)",
      "Trial Balance & Account Statements",
    ],
  },
  {
    title: "7. Suppliers & Refineries Directory",
    subtitle: "Bullion Dealer Accounts & Settlement Vouchers",
    description: "Manage bullion refineries, trade suppliers, and manufacturers. Maintain metal balances, settlements, and contact profiles.",
    route: "/suppliers?new=1",
    icon: Truck,
    shortcut: "F6 or Alt + R",
    highlights: [
      "F6 / Alt + R: Create New Supplier Account",
      "Supplier ledger & metal balance tracking",
      "Quick cash & fine metal settlement vouchers",
    ],
  },
  {
    title: "8. B2B Customers Master",
    subtitle: "Wholesale Customer Accounts & Credit Limits",
    description: "Manage retail showroom clients and B2B buyers. Track credit terms, outstanding balances, address profiles, and GST numbers.",
    route: "/customers?new=1",
    icon: HeartHandshake,
    shortcut: "F7 or Alt + C",
    highlights: [
      "F7 / Alt + C: Add New Customer Account",
      "B2B party balance ledger & statement print",
      "GSTIN verification & credit limit alerts",
    ],
  },
  {
    title: "9. Expenses Tracker",
    subtitle: "Refining, Hallmarking & Operational Charges",
    description: "Track direct and indirect business expenses such as BIS Hallmarking fees, assaying charges, staff salaries, rent, and melting losses.",
    route: "/expenses?new=1",
    icon: Receipt,
    shortcut: "F8 or Alt + E",
    highlights: [
      "F8 / Alt + E: Record Expense Voucher Modal",
      "Category breakdown (Direct vs Indirect Expenses)",
      "Cash, Bank & Fine Metal expense payment modes",
    ],
  },
  {
    title: "10. MIS Analytics & Tax Reports",
    subtitle: "Sales Registers, GST B2B & Valuation Reports",
    description: "Comprehensive reporting module. View sales registers, GST summary, stock valuation report, low/dead stock analysis, and audit trails.",
    route: "/reports",
    icon: FileText,
    shortcut: "F9 or Alt + 8",
    highlights: [
      "F9 / Alt + 8: Open MIS Analytics & Tax Reports",
      "GST B2B Tax invoice summary",
      "Stock valuation at current gold market rates",
      "Low stock alerts & dead stock identification",
    ],
  },
  {
    title: "11. Notifications & System Alerts",
    subtitle: "Stock Level Warnings & Payment Reminders",
    description: "Stay notified of critical events such as low inventory thresholds, pending customer payments, and jobwork completion updates.",
    route: "/notifications",
    icon: Bell,
    shortcut: "F10 or Alt + 9",
    highlights: [
      "F10 / Alt + 9: View System Notifications",
      "Low stock alerts for fast-moving items",
      "Pending jobwork delivery reminders",
    ],
  },
  {
    title: "12. Keyboard Shortcuts Master Cheat Sheet",
    subtitle: "Operate 100% of ERP High-Speed Without Mouse",
    description: "Designed for high-speed counter operations. Use function keys (F1-F10) and Alt keys to navigate pages, open direct forms, and save transactions instantly.",
    route: "/",
    icon: Keyboard,
    shortcut: "Alt + H or Shift + ? / Ctrl + K",
    highlights: [
      "Ctrl + K: Focus Global Search Bar",
      "F1 to F8: Instant Page & Form Modals",
      "Ctrl + S / Ctrl + Enter: Submit/Save Form",
      "Enter: Move Next Field / Auto-Add Grid Row",
      "Arrow Keys (↑/↓): Grid Cell Navigation",
      "Esc: Close Modal / Cancel Action",
    ],
  },
];

export function SoftwareTourModal({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const [currentStepIndex, setCurrentStepIndex] = useState(0);

  const step: TourStep = (TOUR_STEPS[currentStepIndex] || TOUR_STEPS[0])!;
  const IconComponent = step.icon;

  const handleNext = () => {
    if (currentStepIndex < TOUR_STEPS.length - 1) {
      const nextIdx = currentStepIndex + 1;
      setCurrentStepIndex(nextIdx);
      const targetStep = TOUR_STEPS[nextIdx];
      if (targetStep) navigate(targetStep.route);
    } else {
      localStorage.setItem("aurum_tour_completed", "true");
      onClose();
    }
  };

  const handlePrev = () => {
    if (currentStepIndex > 0) {
      const prevIdx = currentStepIndex - 1;
      setCurrentStepIndex(prevIdx);
      const targetStep = TOUR_STEPS[prevIdx];
      if (targetStep) navigate(targetStep.route);
    }
  };

  const handleJumpToStep = (index: number) => {
    setCurrentStepIndex(index);
    const targetStep = TOUR_STEPS[index];
    if (targetStep) navigate(targetStep.route);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-4 animate-in fade-in duration-200">
      <div className="w-full max-w-2xl rounded-2xl border border-amber-500/30 bg-card shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Top Tour Banner Header */}
        <div className="bg-gradient-to-r from-amber-600 via-amber-700 to-amber-900 text-white px-6 py-4 flex items-center justify-between shrink-0 shadow-md">
          <div className="flex items-center gap-3">
            <div className="p-1 rounded-xl bg-black ring-1 ring-white/30 overflow-hidden size-10 flex items-center justify-center">
              <img src="/logo.png" alt="JEWELLARIEFY ERP" className="size-full object-contain rounded-lg" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold uppercase tracking-wider text-[10px] bg-white/20 px-2 py-0.5 rounded-full">
                  Interactive Software Guide
                </span>
                <span className="text-xs font-mono opacity-80">
                  Step {currentStepIndex + 1} of {TOUR_STEPS.length}
                </span>
              </div>
              <h2 className="font-display text-lg font-bold text-white mt-0.5">
                {step.title}
              </h2>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-white/80 hover:text-white text-lg font-bold p-1.5 rounded-lg hover:bg-white/10 cursor-pointer transition-colors"
          >
            ✕
          </button>
        </div>

        {/* Progress Bar */}
        <div className="w-full bg-muted h-1.5 shrink-0">
          <div
            className="bg-amber-500 h-full transition-all duration-300 ease-out"
            style={{ width: `${((currentStepIndex + 1) / TOUR_STEPS.length) * 100}%` }}
          />
        </div>

        {/* Tour Body */}
        <div className="p-6 space-y-5 overflow-y-auto flex-1 text-foreground">
          <div className="flex items-start gap-4 p-4 rounded-xl bg-amber-500/10 border border-amber-500/20">
            <div className="p-2.5 rounded-xl bg-amber-500 text-white shrink-0 mt-0.5">
              <IconComponent className="size-6" />
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-bold text-base text-foreground">
                  {step.subtitle}
                </h3>
                <Badge variant="outline" className="font-mono text-[10px] bg-background border-amber-500/40 text-amber-700 dark:text-amber-300 font-bold">
                  Key: {step.shortcut}
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                {step.description}
              </p>
            </div>
          </div>

          <div>
            <h4 className="font-bold text-amber-600 dark:text-amber-400 uppercase text-[11px] tracking-wider mb-3">
              Key Features & Workflow Highlights
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {step.highlights.map((h, i) => (
                <div
                  key={i}
                  className="flex items-center gap-2.5 p-3 rounded-lg border border-border/70 bg-muted/30 hover:bg-muted/60 transition-colors"
                >
                  <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span className="text-xs font-medium text-foreground">{h}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Quick Step Indicators */}
          <div className="pt-2">
            <p className="text-[11px] font-bold text-muted-foreground uppercase mb-2">Jump to Module Guide:</p>
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
              {TOUR_STEPS.map((s, idx) => (
                <button
                  key={idx}
                  onClick={() => handleJumpToStep(idx)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap transition-all cursor-pointer ${
                    idx === currentStepIndex
                      ? "bg-amber-600 text-white shadow-xs"
                      : "bg-muted text-muted-foreground hover:bg-accent hover:text-foreground"
                  }`}
                >
                  {idx + 1}. {s.title.split(". ")[1]}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Modal Footer Controls */}
        <div className="flex items-center justify-between border-t border-border px-6 py-4 bg-muted/20 shrink-0">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handlePrev}
            disabled={currentStepIndex === 0}
            className="font-bold"
          >
            <ArrowLeft className="size-4 mr-1.5" /> Previous
          </Button>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onClose}
              className="text-muted-foreground text-xs font-semibold"
            >
              Skip Tour
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={handleNext}
              className="bg-amber-600 hover:bg-amber-700 text-white font-bold px-5"
            >
              {currentStepIndex === TOUR_STEPS.length - 1 ? (
                "Finish Guided Tour 🎉"
              ) : (
                <>
                  Next Module <ArrowRight className="size-4 ml-1.5" />
                </>
              )}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
