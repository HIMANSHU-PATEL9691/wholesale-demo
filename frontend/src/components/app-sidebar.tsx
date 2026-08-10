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
  Landmark,
  HeartHandshake,
  BarChart3,
  TrendingDown,
  Bell,
  UserCheck,
  LogOut,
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

const groups: { label: string; items: { title: string; url: string; icon: typeof Gem }[] }[] = [
  {
    label: "Overview",
    items: [
      { title: "Dashboard", url: "/", icon: LayoutDashboard },
      { title: "Notifications", url: "/notifications", icon: Bell },
    ],
  },
  {
    label: "Masters",
    items: [
      { title: "Customers", url: "/customers", icon: Users },
    ],
  },
  {
    label: "Operations",
    items: [
      { title: "Purchase", url: "/purchase", icon: ShoppingCart },
      { title: "Inventory", url: "/inventory", icon: Boxes },
      { title: "Karigar Hub", url: "/karigars", icon: UserCheck },
      { title: "Billing", url: "/billing", icon: FileText },
    ],
  },
  {
    label: "Business",
    items: [
      { title: "Accounts", url: "/accounts", icon: Landmark },
      { title: "Reports", url: "/reports", icon: BarChart3 },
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
  const userRole = user?.role === "karigar" ? "Karigar" : "Owner / Admin";
  const initials = userName
    .split(" ")
    .map((n: string) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  const handleLogout = () => {
    localStorage.removeItem("aurum_user");
    toast.success("Logged out successfully");
    navigate("/login");
  };

  return (
    <Sidebar collapsible="icon" className="border-r border-sidebar-border bg-sidebar shadow-2xs">
      <SidebarHeader className="border-b border-sidebar-border px-3 py-3">
        <div className="flex items-center gap-3">
          <img src="/logo.png" className="size-10 shrink-0 object-contain rounded-lg shadow-xs border border-amber-200" alt="Ankit Jewellers Logo" />
          {!collapsed && (
            <div className="min-w-0">
              <p className="truncate font-display text-base leading-tight font-extrabold text-foreground tracking-tight">
                Ankit Jewellers
              </p>
              <p className="truncate text-[10px] text-muted-foreground font-semibold uppercase tracking-wider">{company.city} · Wholesale</p>
            </div>
          )}
        </div>
      </SidebarHeader>

      <SidebarContent className="px-2 py-3 space-y-1">
        {(user?.role === "karigar"
          ? [
              {
                label: "Artisan Work Portal",
                items: [
                  { title: "My Work Dashboard", url: "/karigars", icon: UserCheck },
                  { title: "Notifications", url: "/notifications", icon: Bell },
                ],
              },
            ]
          : groups
        ).map((group) => (
          <SidebarGroup key={group.label} className="py-1">
            <SidebarGroupLabel className="text-[10px] font-bold tracking-[0.16em] text-muted-foreground/80 uppercase px-2 mb-1">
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
                          "rounded-lg px-2.5 py-2 text-xs font-semibold transition-all duration-150",
                          isActive
                            ? "bg-amber-50 text-amber-900 border border-amber-200/80 shadow-2xs dark:bg-amber-950/40 dark:text-amber-200"
                            : "text-foreground/80 hover:bg-muted/60 hover:text-foreground"
                        )}
                      >
                        <Link to={item.url} className="flex items-center gap-2.5">
                          <item.icon className={cn("size-4 shrink-0 transition-colors", isActive ? "text-amber-600" : "text-muted-foreground")} />
                          <span>{item.title}</span>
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

      <SidebarFooter className="border-t border-sidebar-border p-3 space-y-2">
        {!collapsed ? (
          <div className="space-y-2">
            <div className="flex items-center gap-2.5 rounded-lg bg-muted/40 p-2 border border-border/50">
              <div className="grid size-8 shrink-0 place-items-center rounded-full bg-amber-100 dark:bg-amber-950 font-bold text-xs text-amber-900 dark:text-amber-300">
                {initials}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-bold text-foreground">{userName}</p>
                <p className="truncate text-[11px] text-amber-600 font-semibold">{userRole}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 dark:bg-red-950/30 dark:hover:bg-red-950/60 dark:text-red-300 border border-red-200/60 dark:border-red-900/40 text-xs font-bold transition-all shadow-2xs"
            >
              <LogOut className="size-4" />
              <span>Logout Software</span>
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={handleLogout}
            title="Logout Software"
            className="grid size-9 place-items-center rounded-lg bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-xs font-bold transition-all"
          >
            <LogOut className="size-4" />
          </button>
        )}
      </SidebarFooter>
    </Sidebar>
  );
}
