import { useState, useEffect, useRef } from "react";
import { Outlet, Link, useNavigate, useLocation } from "react-router-dom";
import { Bell, Search, Keyboard, Command, HelpCircle, GraduationCap, Sparkles } from "lucide-react";
import { toast } from "sonner";

import { AppSidebar } from "@/components/app-sidebar";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { Toaster } from "@/components/ui/sonner";
import { Button } from "@/components/ui/button";
import { getMetalRatesApi } from "@/lib/api";
import { SoftwareTourModal } from "@/components/software-tour-modal";

export function RootLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const [currentUser, setCurrentUser] = useState<any>(null);

  useEffect(() => {
    const session = localStorage.getItem("aurum_user");
    if (!session) {
      if (location.pathname !== "/login") {
        navigate("/login");
      }
    } else {
      try {
        setCurrentUser(JSON.parse(session));
      } catch (e) {
        localStorage.removeItem("aurum_user");
        navigate("/login");
      }
    }
  }, [navigate, location.pathname]);

  return (
    <SidebarProvider>
      <div className="flex min-h-screen w-full bg-background text-foreground">
        <AppSidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <TopBar currentUser={currentUser} />
          <main className="flex-1 px-3 py-4 md:px-6 min-w-0">
            <Outlet />
          </main>
        </div>
      </div>
      <Toaster />
    </SidebarProvider>
  );
}

function TopBar({ currentUser }: { currentUser: any }) {
  const navigate = useNavigate();
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [isShortcutsHelpOpen, setIsShortcutsHelpOpen] = useState(false);
  const [isTourOpen, setIsTourOpen] = useState(false);
  const [liveRates, setLiveRates] = useState<any[]>([
    { metal: "Gold 24K", rate: 78500, unit: "10g" },
    { metal: "Gold 22K (916)", rate: 72400, unit: "10g" },
    { metal: "Gold 18K (750)", rate: 59800, unit: "10g" },
    { metal: "Silver 99.9", rate: 94500, unit: "1kg" },
  ]);
  const [editingRate, setEditingRate] = useState(false);
  const [gold24kInput, setGold24kInput] = useState(78500);
  const [silverInput, setSilverInput] = useState(94500);

  useEffect(() => {
    getMetalRatesApi().then((data) => {
      if (data && data.length > 0) setLiveRates(data.slice(0, 4));
    });

    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore shortcut keys if user is typing inside an input/textarea UNLESS it's Ctrl+K, Esc, Ctrl+S, or Ctrl+Enter
      const target = e.target as HTMLElement;
      const isInput = target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT";

      // 1. Global Search Shortcut (Ctrl+K or Cmd+K)
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        e.stopPropagation();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
        return;
      }

      // 2. Keyboard Shortcuts Cheat Sheet Help (Shift + / or Alt + H or ?)
      if ((e.altKey && e.key.toLowerCase() === "h") || (e.shiftKey && e.key === "?")) {
        e.preventDefault();
        setIsShortcutsHelpOpen((prev) => !prev);
        return;
      }

      const triggerFormOpen = (url: string, formId: string) => {
        const urlWithNew = url.includes("?") ? `${url}&t=${Date.now()}` : `${url}?new=1&t=${Date.now()}`;
        navigate(urlWithNew);
        setTimeout(() => {
          window.dispatchEvent(new CustomEvent("open-app-form", { detail: formId }));
        }, 20);
      };

      // 3. Alt Navigation & Form Direct Open Shortcuts
      if (e.altKey) {
        const k = e.key.toLowerCase();
        if (k === "1") { e.preventDefault(); navigate("/"); }
        if (k === "2" || k === "b" || k === "n") { e.preventDefault(); triggerFormOpen("/billing?new=1", "new_invoice"); }
        if (k === "3" || k === "p") { e.preventDefault(); triggerFormOpen("/inventory?new=1", "new_product"); }
        if (k === "4" || k === "c") { e.preventDefault(); triggerFormOpen("/customers?new=1", "new_customer"); }
        if (k === "5" || k === "o") { e.preventDefault(); triggerFormOpen("/purchase?new=1", "new_po"); }
        if (k === "6" || k === "k") { e.preventDefault(); triggerFormOpen("/karigars?new=1", "new_karigar"); }
        if (k === "j") { e.preventDefault(); triggerFormOpen("/karigars?new_job=1", "new_jobwork"); }
        if (k === "7" || k === "l") { e.preventDefault(); triggerFormOpen("/accounts?new=1", "new_voucher"); }
        if (k === "s") { e.preventDefault(); triggerFormOpen("/inventory?open_stock=1", "open_stock"); }
        if (k === "a") { e.preventDefault(); triggerFormOpen("/inventory?action=adjustment", "new_adjustment"); }
        if (k === "t") { e.preventDefault(); triggerFormOpen("/inventory?action=transfer", "new_transfer"); }
        if (k === "8") { e.preventDefault(); navigate("/reports"); }
        if (k === "9") { e.preventDefault(); navigate("/notifications"); }
      }

      // 4. Function Key Navigation & Direct Open (MMI Standard)
      if (e.key === "F1") { e.preventDefault(); triggerFormOpen("/billing?new=1", "new_invoice"); }
      if (e.key === "F2") { e.preventDefault(); triggerFormOpen("/inventory?new=1", "new_product"); }
      if (e.key === "F3") { e.preventDefault(); triggerFormOpen("/karigars?new=1", "new_karigar"); }
      if (e.key === "F4") { e.preventDefault(); triggerFormOpen("/purchase?new=1", "new_po"); }
      if (e.key === "F5") { e.preventDefault(); triggerFormOpen("/accounts?new=1", "new_voucher"); }
      if (e.key === "F6") { e.preventDefault(); triggerFormOpen("/suppliers?new=1", "new_supplier"); }
      if (e.key === "F7") { e.preventDefault(); triggerFormOpen("/customers?new=1", "new_customer"); }
      if (e.key === "F8") { e.preventDefault(); triggerFormOpen("/expenses?new=1", "new_expense"); }
      if (e.key === "F9") { e.preventDefault(); navigate("/reports"); }
      if (e.key === "F10") { e.preventDefault(); navigate("/notifications"); }

      // 5. Enter / Insert Key: Open current page's primary form if no modal is active
      if (e.key === "Enter" || e.key === "Insert") {
        const activeModal = document.querySelector('[role="dialog"]');
        if (!activeModal) {
          if (target.tagName === "TEXTAREA" || target.tagName === "BUTTON" || target.tagName === "A") {
            return;
          }
          e.preventDefault();
          e.stopPropagation();

          const path = window.location.pathname;
          if (path.includes("/billing")) { triggerFormOpen("/billing", "new_invoice"); }
          else if (path.includes("/purchase")) { triggerFormOpen("/purchase", "new_po"); }
          else if (path.includes("/inventory")) { triggerFormOpen("/inventory", "open_stock"); }
          else if (path.includes("/suppliers")) { triggerFormOpen("/suppliers", "new_supplier"); }
          else if (path.includes("/customers")) { triggerFormOpen("/customers", "new_customer"); }
          else if (path.includes("/karigars")) { triggerFormOpen("/karigars", "new_jobwork"); }
          else if (path.includes("/accounts")) { triggerFormOpen("/accounts", "new_voucher"); }
          else if (path.includes("/expenses")) { triggerFormOpen("/expenses", "new_expense"); }
          else if (path.includes("/notifications")) { triggerFormOpen("/notifications", "new_announcement"); }
          else if (path === "/") { triggerFormOpen("/billing?new=1", "new_invoice"); }
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown, true);
    return () => window.removeEventListener("keydown", handleKeyDown, true);
  }, [navigate]);

  const handleUpdateRates = (e: React.FormEvent) => {
    e.preventDefault();
    setLiveRates([
      { metal: "Gold 24K", rate: Number(gold24kInput), unit: "10g" },
      { metal: "Gold 22K (916)", rate: Math.round(Number(gold24kInput) * 0.916), unit: "10g" },
      { metal: "Gold 18K (750)", rate: Math.round(Number(gold24kInput) * 0.75), unit: "10g" },
      { metal: "Silver 99.9", rate: Number(silverInput), unit: "1kg" },
    ]);
    setEditingRate(false);
    toast.success("Live Gold & Silver rates updated successfully!");
  };

  const initials = currentUser?.name
    ? currentUser.name
        .split(" ")
        .map((n: string) => n[0])
        .join("")
        .toUpperCase()
        .slice(0, 2)
    : "RM";

  return (
    <>
      <header className="sticky top-0 z-30 flex h-14 w-full flex-nowrap items-center justify-between gap-3 border-b border-border/80 bg-background/95 px-4 backdrop-blur-md md:px-6 shadow-2xs">
        {/* Left Section: Sidebar Trigger */}
        <div className="flex items-center gap-3 shrink-0">
          <SidebarTrigger />
        </div>

        {/* Center Section: Global Search Bar */}
        <div className="hidden md:flex items-center relative min-w-0 flex-1 max-w-md mx-2">
          <Search className="size-4 absolute left-3 text-muted-foreground/80 pointer-events-none" />
          <input
            ref={searchInputRef}
            type="text"
            placeholder="Search items, tags, customers, invoices... (Ctrl+K)"
            className="h-9 w-full rounded-full border border-amber-500/20 bg-muted/40 hover:bg-muted/60 pl-9 pr-14 text-xs text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:border-amber-500 focus:bg-background transition-all shadow-2xs"
          />
          <button
            type="button"
            onClick={() => {
              searchInputRef.current?.focus();
              searchInputRef.current?.select();
            }}
            className="pointer-events-auto absolute right-2.5 top-1/2 -translate-y-1/2 select-none items-center gap-0.5 rounded-md border border-border/80 bg-background/80 px-1.5 py-0.5 font-mono text-[10px] font-bold text-muted-foreground hover:bg-accent shadow-2xs hidden lg:inline-flex cursor-pointer"
          >
            Ctrl+K
          </button>
        </div>

        {/* Right Section: Live Rates Ticker, Shortcuts Help & User Controls */}
        <div className="flex items-center gap-2 shrink-0 ml-auto">
          {/* Learn Software Guided Tour Button */}
          <button
            type="button"
            onClick={() => setIsTourOpen(true)}
            title="Start Interactive Software Learning Guide"
            className="flex items-center gap-1.5 shrink-0 rounded-lg border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 px-2.5 py-1 text-xs font-bold text-amber-800 dark:text-amber-300 transition-all cursor-pointer shadow-2xs animate-pulse hover:animate-none"
          >
            <GraduationCap className="size-4 text-amber-600 dark:text-amber-400" />
            <span>Learn Software</span>
          </button>

          {/* Keyboard Shortcuts Button */}
          <button
            type="button"
            onClick={() => setIsShortcutsHelpOpen(true)}
            title="Keyboard Shortcuts (Alt+H)"
            className="hidden md:flex items-center gap-1.5 shrink-0 rounded-lg border border-border bg-card hover:bg-accent px-2.5 py-1 text-xs font-semibold text-muted-foreground hover:text-foreground transition-all cursor-pointer shadow-2xs"
          >
            <Keyboard className="size-3.5 text-amber-600 dark:text-amber-400" />
            <span>Shortcuts</span>
            <span className="font-mono text-[10px] bg-muted px-1 rounded text-muted-foreground">Alt+H</span>
          </button>

          {/* Interactive Live Rates Ticker Button */}
          <button
            type="button"
            onClick={() => setEditingRate(true)}
            title="Click to update live market rates"
            className="hidden sm:flex items-center gap-2 shrink-0 rounded-full border border-amber-400/60 bg-amber-500/10 hover:bg-amber-500/20 px-3 py-1 text-xs shadow-2xs cursor-pointer transition-all duration-200 whitespace-nowrap"
          >
            <span className="h-2 w-2 rounded-full bg-amber-500 animate-ping shrink-0" />
            <span className="text-[10px] font-black text-amber-700 dark:text-amber-400 uppercase tracking-wider shrink-0">LIVE</span>
            <div className="flex items-center gap-2 text-[11px] font-bold text-foreground overflow-hidden max-w-[320px] lg:max-w-none">
              {liveRates.slice(0, 2).map((r) => (
                <span key={r.metal || r._id} className="num whitespace-nowrap">
                  <span className="text-muted-foreground font-medium">{r.metal}:</span>{" "}
                  <span className="font-bold text-amber-800 dark:text-amber-300">₹{(r.rate || 0).toLocaleString("en-IN")}</span>
                </span>
              ))}
            </div>
            <span className="text-[10px] font-extrabold text-amber-600 underline ml-0.5 shrink-0">Edit</span>
          </button>

          <Link
            to="/notifications"
            className="relative grid size-8.5 shrink-0 place-items-center rounded-lg border border-border bg-card text-foreground transition-colors hover:bg-accent hover:border-border"
            aria-label="Notifications"
          >
            <Bell className="size-4 text-muted-foreground" />
            <span className="absolute top-1.5 right-1.5 size-2 rounded-full bg-amber-500 ring-2 ring-background animate-pulse" />
          </Link>
        </div>
      </header>

      {/* MMI Live Rate Edit Modal */}
      {editingRate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-200">
          <div className="w-full max-w-md rounded-2xl border border-amber-500/30 bg-card p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div className="flex items-center gap-2">
                <span className="text-xl">✨</span>
                <h3 className="font-display text-lg font-bold text-foreground">Update Jewellarify Live Bullion Rates</h3>
              </div>
              <button
                onClick={() => setEditingRate(false)}
                className="text-muted-foreground hover:text-foreground text-sm font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleUpdateRates} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-muted-foreground uppercase mb-1">
                  Gold 24K Rate (₹ per 10 grams)
                </label>
                <input
                  type="number"
                  value={gold24kInput}
                  onChange={(e) => setGold24kInput(Number(e.target.value))}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm font-bold text-foreground focus:outline-none focus:ring-2 focus:ring-amber-500"
                  required
                />
                <p className="text-[11px] text-muted-foreground mt-1">
                  22K (916) will auto-calculate at 91.6% (₹{Math.round(gold24kInput * 0.916).toLocaleString("en-IN")})
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-muted-foreground uppercase mb-1">
                  Silver 99.9 Rate (₹ per 1 kg)
                </label>
                <input
                  type="number"
                  value={silverInput}
                  onChange={(e) => setSilverInput(Number(e.target.value))}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm font-bold text-foreground focus:outline-none focus:ring-2 focus:ring-amber-500"
                  required
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setEditingRate(false)}>
                  Cancel
                </Button>
                <Button type="submit" size="sm" className="bg-amber-600 hover:bg-amber-700 text-white font-bold">
                  Save & Update Ticker
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Keyboard Shortcuts Cheat Sheet Modal */}
      {isShortcutsHelpOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-200">
          <div className="w-full max-w-2xl rounded-2xl border border-amber-500/30 bg-card shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-border px-6 py-4 bg-muted/30 shrink-0">
              <div className="flex items-center gap-2">
                <Keyboard className="size-5 text-amber-500" />
                <h3 className="font-display text-base font-bold text-foreground">Keyboard Shortcuts Cheat Sheet</h3>
              </div>
              <button
                onClick={() => setIsShortcutsHelpOpen(false)}
                className="text-muted-foreground hover:text-foreground text-sm font-bold cursor-pointer p-1 rounded-md hover:bg-muted"
              >
                ✕
              </button>
            </div>

            {/* Modal Body (Scrollable) */}
            <div className="p-6 space-y-6 text-xs overflow-y-auto flex-1">
              {/* Section 1: Direct Form Openers */}
              <div>
                <h4 className="font-bold text-amber-600 dark:text-amber-400 uppercase text-[11px] tracking-wider mb-2.5 flex items-center gap-1.5">
                  <span>✨</span> Direct Modal Form Openers (Instant Launch)
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  <div className="flex items-center justify-between bg-muted/40 p-2.5 rounded-lg border border-border/60">
                    <span className="font-medium text-foreground">New Sales Bill / Invoice</span>
                    <kbd className="font-mono bg-background border border-border px-2 py-0.5 rounded font-bold text-amber-700 dark:text-amber-300 text-[11px] whitespace-nowrap shrink-0">F1 or Alt + B / N</kbd>
                  </div>
                  <div className="flex items-center justify-between bg-muted/40 p-2.5 rounded-lg border border-border/60">
                    <span className="font-medium text-foreground">New Product & Stock</span>
                    <kbd className="font-mono bg-background border border-border px-2 py-0.5 rounded font-bold text-amber-700 dark:text-amber-300 text-[11px] whitespace-nowrap shrink-0">F2 or Alt + P</kbd>
                  </div>
                  <div className="flex items-center justify-between bg-muted/40 p-2.5 rounded-lg border border-border/60">
                    <span className="font-medium text-foreground">Add New B2B Customer</span>
                    <kbd className="font-mono bg-background border border-border px-2 py-0.5 rounded font-bold text-amber-700 dark:text-amber-300 text-[11px] whitespace-nowrap shrink-0">F7 or Alt + C</kbd>
                  </div>
                  <div className="flex items-center justify-between bg-muted/40 p-2.5 rounded-lg border border-border/60">
                    <span className="font-medium text-foreground">Raise Purchase Order</span>
                    <kbd className="font-mono bg-background border border-border px-2 py-0.5 rounded font-bold text-amber-700 dark:text-amber-300 text-[11px] whitespace-nowrap shrink-0">F5 or Alt + O</kbd>
                  </div>
                  <div className="flex items-center justify-between bg-muted/40 p-2.5 rounded-lg border border-border/60">
                    <span className="font-medium text-foreground">Add Karigar Artisan</span>
                    <kbd className="font-mono bg-background border border-border px-2 py-0.5 rounded font-bold text-amber-700 dark:text-amber-300 text-[11px] whitespace-nowrap shrink-0">F3 or Alt + K</kbd>
                  </div>
                  <div className="flex items-center justify-between bg-muted/40 p-2.5 rounded-lg border border-border/60">
                    <span className="font-medium text-foreground">Issue Jobwork Gold</span>
                    <kbd className="font-mono bg-background border border-border px-2 py-0.5 rounded font-bold text-amber-700 dark:text-amber-300 text-[11px] whitespace-nowrap shrink-0">Alt + J</kbd>
                  </div>
                  <div className="flex items-center justify-between bg-muted/40 p-2.5 rounded-lg border border-border/60">
                    <span className="font-medium text-foreground">Post Cash/Metal Voucher</span>
                    <kbd className="font-mono bg-background border border-border px-2 py-0.5 rounded font-bold text-amber-700 dark:text-amber-300 text-[11px] whitespace-nowrap shrink-0">F4 or Alt + L</kbd>
                  </div>
                  <div className="flex items-center justify-between bg-muted/40 p-2.5 rounded-lg border border-border/60">
                    <span className="font-medium text-foreground">OPEN.STOCK Entry Voucher</span>
                    <kbd className="font-mono bg-background border border-border px-2 py-0.5 rounded font-bold text-amber-700 dark:text-amber-300 text-[11px] whitespace-nowrap shrink-0">Alt + S</kbd>
                  </div>
                  <div className="flex items-center justify-between bg-muted/40 p-2.5 rounded-lg border border-border/60">
                    <span className="font-medium text-foreground">Stock Audit Adjustment</span>
                    <kbd className="font-mono bg-background border border-border px-2 py-0.5 rounded font-bold text-amber-700 dark:text-amber-300 text-[11px] whitespace-nowrap shrink-0">Alt + A</kbd>
                  </div>
                  <div className="flex items-center justify-between bg-muted/40 p-2.5 rounded-lg border border-border/60">
                    <span className="font-medium text-foreground">Inter-Vault Stock Transfer</span>
                    <kbd className="font-mono bg-background border border-border px-2 py-0.5 rounded font-bold text-amber-700 dark:text-amber-300 text-[11px] whitespace-nowrap shrink-0">Alt + T</kbd>
                  </div>
                </div>
              </div>

              {/* Section 2: Navigation & Utility */}
              <div>
                <h4 className="font-bold text-amber-600 dark:text-amber-400 uppercase text-[11px] tracking-wider mb-2.5">
                  Global Navigation & Utility
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  <div className="flex items-center justify-between bg-muted/40 p-2.5 rounded-lg border border-border/60">
                    <span className="font-medium text-foreground">Global Search</span>
                    <kbd className="font-mono bg-background border border-border px-2 py-0.5 rounded font-bold text-amber-700 dark:text-amber-300 text-[11px] whitespace-nowrap shrink-0">Ctrl + K</kbd>
                  </div>
                  <div className="flex items-center justify-between bg-muted/40 p-2.5 rounded-lg border border-border/60">
                    <span className="font-medium text-foreground">Shortcuts Cheat Sheet</span>
                    <kbd className="font-mono bg-background border border-border px-2 py-0.5 rounded font-bold text-amber-700 dark:text-amber-300 text-[11px] whitespace-nowrap shrink-0">Alt + H or Shift + ?</kbd>
                  </div>
                  <div className="flex items-center justify-between bg-muted/40 p-2.5 rounded-lg border border-border/60">
                    <span className="font-medium text-foreground">Dashboard Overview</span>
                    <kbd className="font-mono bg-background border border-border px-2 py-0.5 rounded font-bold text-amber-700 dark:text-amber-300 text-[11px] whitespace-nowrap shrink-0">Alt + 1</kbd>
                  </div>
                  <div className="flex items-center justify-between bg-muted/40 p-2.5 rounded-lg border border-border/60">
                    <span className="font-medium text-foreground">MIS Reports & Tax</span>
                    <kbd className="font-mono bg-background border border-border px-2 py-0.5 rounded font-bold text-amber-700 dark:text-amber-300 text-[11px] whitespace-nowrap shrink-0">F6 or Alt + 8</kbd>
                  </div>
                </div>
              </div>

              {/* Section 3: OPEN.STOCK & Table Grid Navigation */}
              <div>
                <h4 className="font-bold text-amber-600 dark:text-amber-400 uppercase text-[11px] tracking-wider mb-2.5 flex items-center gap-1.5">
                  <span>⌨️</span> OPEN.STOCK & Table Grid Navigation (Counter Mode)
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  <div className="flex items-center justify-between bg-muted/40 p-2.5 rounded-lg border border-border/60">
                    <span className="font-medium text-foreground">Next Field / Auto Add New Row</span>
                    <kbd className="font-mono bg-background border border-border px-2 py-0.5 rounded font-bold text-amber-700 dark:text-amber-300 text-[11px] whitespace-nowrap shrink-0">Enter</kbd>
                  </div>
                  <div className="flex items-center justify-between bg-muted/40 p-2.5 rounded-lg border border-border/60">
                    <span className="font-medium text-foreground">Move Up / Down Cell</span>
                    <kbd className="font-mono bg-background border border-border px-2 py-0.5 rounded font-bold text-amber-700 dark:text-amber-300 text-[11px] whitespace-nowrap shrink-0">↑ / ↓ Arrow Keys</kbd>
                  </div>
                  <div className="flex items-center justify-between bg-muted/40 p-2.5 rounded-lg border border-border/60">
                    <span className="font-medium text-foreground">Add New Item Row</span>
                    <kbd className="font-mono bg-background border border-border px-2 py-0.5 rounded font-bold text-amber-700 dark:text-amber-300 text-[11px] whitespace-nowrap shrink-0">Alt + A or Insert</kbd>
                  </div>
                  <div className="flex items-center justify-between bg-muted/40 p-2.5 rounded-lg border border-border/60">
                    <span className="font-medium text-foreground">Save Opening Stock Voucher</span>
                    <kbd className="font-mono bg-background border border-border px-2 py-0.5 rounded font-bold text-emerald-600 dark:text-emerald-400 text-[11px] whitespace-nowrap shrink-0">Ctrl + S</kbd>
                  </div>
                </div>
              </div>

              {/* Section 4: Universal Form Actions */}
              <div>
                <h4 className="font-bold text-amber-600 dark:text-amber-400 uppercase text-[11px] tracking-wider mb-2.5">
                  Universal Form & Modal Actions
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  <div className="flex items-center justify-between bg-muted/40 p-2.5 rounded-lg border border-border/60">
                    <span className="font-medium text-foreground">Save / Submit Active Form</span>
                    <kbd className="font-mono bg-background border border-border px-2 py-0.5 rounded font-bold text-emerald-600 dark:text-emerald-400 text-[11px] whitespace-nowrap shrink-0">Ctrl + Enter or Ctrl + S</kbd>
                  </div>
                  <div className="flex items-center justify-between bg-muted/40 p-2.5 rounded-lg border border-border/60">
                    <span className="font-medium text-foreground">Close Modal / Cancel</span>
                    <kbd className="font-mono bg-background border border-border px-2 py-0.5 rounded font-bold text-rose-600 dark:text-rose-400 text-[11px] whitespace-nowrap shrink-0">Esc</kbd>
                  </div>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="flex justify-end border-t border-border px-6 py-3 bg-muted/20 shrink-0">
              <Button size="sm" onClick={() => setIsShortcutsHelpOpen(false)} className="bg-amber-600 hover:bg-amber-700 text-white font-bold px-5">
                Got it
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Interactive Guided Software Tour Modal */}
      <SoftwareTourModal isOpen={isTourOpen} onClose={() => setIsTourOpen(false)} />
    </>
  );
}
