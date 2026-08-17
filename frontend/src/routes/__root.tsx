import { useState, useEffect } from "react";
import { Outlet, Link, useNavigate, useLocation } from "react-router-dom";
import { Bell, Search, LogOut, UserCheck, ShieldCheck } from "lucide-react";
import { toast } from "sonner";

import { AppSidebar } from "@/components/app-sidebar";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { Toaster } from "@/components/ui/sonner";
import { Button } from "@/components/ui/button";
import { company } from "@/lib/erp-data";
import { getMetalRatesApi } from "@/lib/api";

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
      <div className="flex min-h-screen w-full">
        <AppSidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <TopBar currentUser={currentUser} />
          <main className="flex-1 px-4 py-6 md:px-8">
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
  const [liveRates, setLiveRates] = useState<any[]>([]);

  useEffect(() => {
    getMetalRatesApi().then((data) => {
      if (data && data.length > 0) setLiveRates(data.slice(0, 3));
    });
  }, []);

  const handleLogout = () => {
    localStorage.removeItem("aurum_user");
    toast.success("Logged out successfully");
    navigate("/login");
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
    <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-border/80 bg-background/90 px-4 backdrop-blur-md md:px-8">
      <SidebarTrigger />

      <div className="hidden sm:flex items-center relative ml-2 md:ml-4 w-72 md:w-80 lg:w-96 transition-all">
        <Search className="size-4 absolute left-3 text-muted-foreground/80 pointer-events-none" />
        <input
          type="text"
          placeholder="Search items, invoices, customers..."
          className="h-9 w-full rounded-full border border-amber-500/20 bg-muted/40 hover:bg-muted/60 pl-9 pr-16 text-xs text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:border-amber-500 focus:bg-background transition-all shadow-2xs"
        />
        <kbd className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 select-none items-center gap-0.5 rounded-md border border-border/80 bg-background/80 px-1.5 py-0.5 font-mono text-[10px] font-bold text-muted-foreground shadow-2xs hidden md:inline-flex">
          <span className="text-[9px]">Ctrl+</span>K
        </kbd>
      </div>

      <div className="ml-auto flex items-center gap-2.5">
        <div className="hidden items-center gap-3 rounded-full border border-amber-200/60 bg-amber-50/50 px-3.5 py-1 text-xs sm:flex shadow-2xs">
          <span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-ping" />
          {liveRates.length > 0 ? (
            liveRates.map((r) => (
              <span key={r.metal || r._id} className="num whitespace-nowrap text-[11px]">
                <span className="text-muted-foreground font-medium">{r.metal}</span>{" "}
                <span className="font-bold text-amber-700">₹{(r.rate || 0).toLocaleString("en-IN")}</span>
              </span>
            ))
          ) : (
            <span className="text-[11px] text-muted-foreground">No rates set</span>
          )}
        </div>

        <Link
          to="/notifications"
          className="relative grid size-8.5 place-items-center rounded-lg border border-border bg-card text-foreground transition-colors hover:bg-accent hover:border-border"
          aria-label="Notifications"
        >
          <Bell className="size-4 text-muted-foreground" />
          <span className="absolute top-1.5 right-1.5 size-2 rounded-full bg-amber-500 ring-2 ring-background animate-pulse" />
        </Link>

        {/* Current User Badge */}
        <div className="flex items-center gap-2 pl-1 border-l border-border/80">
          <div className="flex items-center gap-2">
            <div className="relative grid size-8.5 place-items-center rounded-full bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-300 font-extrabold text-xs ring-1 ring-amber-400/40">
              {initials}
              <span className="absolute bottom-0 right-0 size-2 rounded-full bg-emerald-500 ring-2 ring-background" />
            </div>
            <div className="hidden xl:block text-left text-xs leading-tight">
              <p className="font-bold text-foreground truncate max-w-[120px]">{currentUser?.name || "Rakesh Mehta"}</p>
              <p className="text-[10px] text-amber-600 font-semibold uppercase">{currentUser?.role === "karigar" ? "Karigar" : "Admin"}</p>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
