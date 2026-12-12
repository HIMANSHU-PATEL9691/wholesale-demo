import { Link, useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import {
  LayoutDashboard,
  Building2,
  Users,
  Truck,
  Gem,
  LineChart,
  ShoppingCart,
  Boxes,
  Hammer,
  Receipt,
  FileText,
  Palette,
  Landmark,
  HeartHandshake,
  BarChart3,
  TrendingDown,
  Bell,
  UserCheck,
  LogOut,
  Wallet,
} from "lucide-react";

import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarFooter,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { company } from "@/lib/erp-data";
import { cn } from "@/lib/utils";

const groups: { label: string; items: { title: string; url: string; icon: typeof Gem; shortcut?: string }[] }[] = [
  {
    label: "Main",
    items: [
      { title: "Dashboard", url: "/", icon: LayoutDashboard, shortcut: "Alt+1" },
      { title: "Notifications", url: "/notifications", icon: Bell, shortcut: "F10" },
    ],
  },
  {
    label: "Sales & Stock",
    items: [
      { title: "Billing POS", url: "/billing", icon: FileText, shortcut: "F1" },
      { title: "Invoice Designer", url: "/invoice-designer", icon: Palette },
      { title: "Inventory Stock", url: "/inventory", icon: Boxes, shortcut: "F2" },
      { title: "Karigars", url: "/karigars", icon: UserCheck, shortcut: "F3" },
      { title: "Purchase Orders", url: "/purchase", icon: ShoppingCart, shortcut: "F4" },
      { title: "Suppliers", url: "/suppliers", icon: Truck, shortcut: "F6" },
      { title: "Customers", url: "/customers", icon: Users, shortcut: "F7" },
    ],
  },
  {
    label: "Accounts & MIS",
    items: [
      { title: "Accounts & Ledger", url: "/accounts", icon: Landmark, shortcut: "F5" },
      { title: "Cashbook & Treasury", url: "/cashbook", icon: Wallet, shortcut: "Alt+C" },
      { title: "Expense Vouchers", url: "/expenses", icon: Receipt, shortcut: "F8" },
      { title: "Reports & Tax", url: "/reports", icon: BarChart3, shortcut: "F9" },
    ],
  },
];

export function AppSidebar() {
  const { state } = useSidebar();
  const collapsed = state === "collapsed";
  const location = useLocation();
  const navigate = useNavigate();
  const pathname = location.pathname;

  // Retrieve logged in user from localStorage
  const sessionStr = localStorage.getItem("aurum_user");
  const user = sessionStr ? JSON.parse(sessionStr) : null;
  const userName = user?.name || "Rakesh Mehta";
  const userRole = String(user?.role || "").toLowerCase() === "karigar" ? "Karigar Artisan" : "Owner / Admin";
  const initials = userName
    .split(" ")
    .map((n: string) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  const handleLogout = () => {
    localStorage.removeItem("aurum_user");
    localStorage.removeItem("aurum_token");
    toast.success("Logged out successfully");
    navigate("/login");
  };

  return (
    <Sidebar collapsible="icon" className="border-r border-sidebar-border bg-sidebar shadow-md">
      <SidebarHeader className="border-b border-sidebar-border px-3.5 py-3.5 bg-muted/20">
        <div className="flex items-center gap-3">
          <div className="relative flex size-10 shrink-0 items-center justify-center rounded-xl bg-black p-0.5 shadow-md border border-amber-400/50 overflow-hidden">
            <img
              src="/logo.png"
              alt="JEWELLARIEFY ERP Logo"
              className="size-full rounded-[10px] object-contain bg-black"
              onError={(e) => {
                (e.target as HTMLImageElement).src = "/favicon.png";
              }}
            />
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <p className="truncate font-sans text-sm leading-tight font-extrabold text-foreground tracking-tight">
                  JEWELLARIEFY ERP
                </p>
                <span className="rounded-md bg-amber-500/20 text-amber-700 dark:text-amber-300 text-[9px] font-extrabold px-1.5 py-0.5 border border-amber-500/30">
                  PRO
                </span>
              </div>
            </div>
          )}
        </div>
      </SidebarHeader>

      <SidebarContent className="px-2 py-3 space-y-1 no-scrollbar overflow-y-auto">
        {(String(user?.role || "").toLowerCase() === "karigar"
          ? [
              {
                label: "Artisan Work Portal",
                items: [
                  { title: "My Work Dashboard", url: "/karigars", icon: UserCheck, shortcut: "F3" },
                  { title: "Notifications", url: "/notifications", icon: Bell },
                ],
              },
            ]
          : groups
        ).map((group) => (
          <SidebarGroup key={group.label} className="py-1">
            <SidebarGroupLabel className="text-[10px] font-black tracking-[0.16em] text-amber-800 dark:text-amber-400 uppercase px-2 mb-1">
              {group.label}
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {group.items.map((item) => {
                  const isActive = pathname === item.url;
                  return (
                    <SidebarMenuItem key={item.url}>
                      <SidebarMenuButton
                        asChild
                        isActive={isActive}
                        tooltip={item.title}
                        className={cn(
                          "rounded-lg px-2.5 py-2 text-xs font-bold transition-all duration-150 relative group",
                          isActive
                            ? "bg-amber-500/20 text-amber-950 font-extrabold border-l-4 border-amber-500 border-y border-r border-amber-500/30 shadow-xs dark:bg-amber-950/80 dark:text-amber-100"
                            : "text-foreground/90 hover:bg-muted/70 hover:text-foreground font-semibold"
                        )}
                      >
                        <Link to={item.url} className="flex items-center justify-between w-full">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <item.icon className={cn("size-4 shrink-0 transition-colors", isActive ? "text-amber-600 dark:text-amber-400" : "text-muted-foreground")} />
                            <span className="truncate">{item.title}</span>
                          </div>
                          {!collapsed && item.shortcut && (
                            <span className="shortcut-key shrink-0 ml-1">
                              {item.shortcut}
                            </span>
                          )}
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border p-3 space-y-2 bg-muted/20">
        {!collapsed ? (
          <div className="space-y-2">
            <div className="flex items-center gap-2.5 rounded-lg bg-card p-2 border border-border/60 shadow-2xs">
              <div className="grid size-8 shrink-0 place-items-center rounded-full bg-amber-100 dark:bg-amber-950 font-extrabold text-xs text-amber-900 dark:text-amber-300 border border-amber-300/40">
                {initials}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-extrabold text-foreground">{userName}</p>
                <p className="truncate text-[10px] text-amber-600 font-bold uppercase">{userRole}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="w-full flex items-center justify-center gap-2 py-1.5 px-3 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:hover:bg-rose-950/80 dark:text-rose-300 border border-rose-200/80 dark:border-rose-900/60 text-xs font-bold transition-all shadow-2xs cursor-pointer"
            >
              <LogOut className="size-3.5" />
              <span>Logout</span>
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={handleLogout}
            title="Exit JEWELLARIEFY ERP"
            className="grid size-9 place-items-center rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold transition-all cursor-pointer"
          >
            <LogOut className="size-4" />
          </button>
        )}
      </SidebarFooter>
    </Sidebar>
  );
}

