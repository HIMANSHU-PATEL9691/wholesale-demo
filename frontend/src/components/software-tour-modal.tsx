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
    subtitle: "Real-time ERP Metrics & Market Rates",
    description: "Welcome to Jewellarify ERP! The dashboard gives you an instant overview of total gold & silver net weight, live customer receivables, daily sales, active jobwork orders, and live bullion market rates.",
    route: "/",
    icon: Compass,
    shortcut: "Alt + 1",
    highlights: [
      "Live Gold & Silver ticker (click to update rates)",
      "Total gold/silver stock in grams & fine weight",
      "Customer receivables & pending balances",
      "Quick action buttons & operational shortcuts",
    ],
  },
  {
    title: "2. Wholesale Billing POS",
    subtitle: "Fast Invoice Generation & Automatic Stock Deduction",
    description: "Generate B2B wholesale GST invoices in seconds. Calculates metal rate, making charges, waste %, stone weight, and auto-deducts sold items from stock.",
    route: "/billing?new=1",
    icon: Receipt,
    shortcut: "Alt + N or F1",
    highlights: [
      "Barcode item scanner & lot lookup",
      "Auto-calculation of Net Weight = Gross Wt - Stone Wt",
      "Gold/Silver Purity calculation (916, 750, 999)",
      "Instant PDF invoice printing & WhatsApp sharing",
    ],
  },
  {
    title: "3. Complete Inventory Engine",
    subtitle: "Accounting-Ledger Stock, Vaults & Barcode Tags",
    description: "Maintain accurate stock for Fine Jewellery & Imitation Items. Every stock movement (purchase, sale, return, adjustment, vault transfer) is tracked in an accounting stock ledger.",
    route: "/inventory?new=1",
    icon: Boxes,
    shortcut: "Alt + P or F2",
    highlights: [
      "Add new product & opening stock lot",
      "Multi-vault location transfers (HQ Vault -> Showroom)",
      "Physical count stock audit & adjustments",
      "Print thermal barcode labels & tags",
    ],
  },
  {
    title: "4. Karigars & Jobwork Manufacturing",
    subtitle: "Issue Fine Gold & Track Melting / Loss",
    description: "Manage artisan jobwork orders. Issue raw gold/silver to Karigars with target purity, track work in progress, and receive manufactured finished items into inventory.",
    route: "/karigars?new=1",
    icon: Users,
    shortcut: "Alt + K or F3",
    highlights: [
      "Issue 24K pure gold to Karigars",
      "Multi-stage manufacturing (Casting -> Setting -> Polish)",
      "Track wastage, melting loss & return weights",
      "Karigar login portal credentials generator",
    ],
  },
  {
    title: "5. Inward Purchase Orders",
    subtitle: "Pure Gold Supplier Purchases & Rate Locking",
    description: "Record pure gold and silver raw material purchases from suppliers. Automatically logs inward stock movements and updates accounts payable.",
    route: "/purchase?new=1",
    icon: ShoppingCart,
    shortcut: "Alt + O or F5",
    highlights: [
      "Supplier purchase order generation",
      "Gold rate lock & purity specs (99.9%, 99.5%)",
      "Direct inward stock ledger posting",
    ],
  },
  {
    title: "6. Metal & Cash Accounts Ledger",
    subtitle: "Double-Entry Vouchers & Customer Ledgers",
    description: "Complete financial accounting. Record daily cash receipts, payments, bank transfers, and gold metal ledger entries for customers and suppliers.",
    route: "/accounts?new=1",
    icon: Landmark,
    shortcut: "Alt + L or F4",
    highlights: [
      "Daily Day Book & Cash Register",
      "Monthly Ledger Breakdown & Trial Balance",
      "Post Receipt, Payment, Journal & Metal Vouchers",
    ],
  },
  {
    title: "7. MIS Analytics & Tax Reports",
    subtitle: "Sales Registers, GST B2B & Valuation Reports",
    description: "Comprehensive reporting module. View sales registers, GST summary, stock valuation report, low/dead stock analysis, and audit trails.",
    route: "/reports",
    icon: FileText,
    shortcut: "F6 or Alt + 8",
    highlights: [
      "GST B2B Tax invoice summary",
      "Stock valuation at current gold market rates",
      "Low stock alerts & dead stock identification",
    ],
  },
  {
    title: "8. Keyboard Shortcuts System",
    subtitle: "Operate 100% of ERP Without Mouse",
    description: "Designed for high-speed counter operations. Use keyboard shortcuts to navigate pages, open direct forms, and save transactions instantly.",
    route: "/",
    icon: Keyboard,
    shortcut: "Alt + H or Shift + ?",
    highlights: [
      "Enter: Move Next Field / Auto-Add New Row",
      "Arrow Keys (↑/↓): Navigate Grid Cells",
      "Alt + A / Insert: Add New Table Row",
      "Ctrl + S / Ctrl + Enter: Save Transaction",
      "F1 to F8: Direct Page & Voucher Openers",
      "Esc: Close Modal / Cancel",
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
            <div className="p-2 rounded-xl bg-white/10 backdrop-blur-md ring-1 ring-white/20">
              <Sparkles className="size-6 text-amber-200 animate-pulse" />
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
