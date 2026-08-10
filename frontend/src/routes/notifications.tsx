import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import {
  Bell,
  CheckCheck,
  Flame,
  CreditCard,
  Trash2,
  Clock,
  Hammer,
  Boxes,
  ArrowRight,
} from "lucide-react";

import { PageHeader, Panel, StatCard } from "@/components/erp/ui";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  getCustomersApi,
  getInvoicesApi,
  getLotsApi,
  getKarigarsApi,
  getJobworksApi,
  getNotificationsApi,
} from "@/lib/api";

export interface NotificationItem {
  id: string;
  category: "Rate" | "Credit" | "Stock" | "Payment" | "Security" | "System";
  title: string;
  message: string;
  time: string;
  read: boolean;
  priority: "High" | "Medium" | "Normal";
  actionText?: string;
  actionRoute?: string;
}

export function NotificationsPage() {
  const navigate = useNavigate();
  const [list, setList] = useState<NotificationItem[]>([]);
  const [activeTab, setActiveTab] = useState("all");
  const [loading, setLoading] = useState(true);

  const fetchLiveAlerts = async () => {
    setLoading(true);
    const [c, inv, lots, k, jw, dbNotifs] = await Promise.all([
      getCustomersApi(),
      getInvoicesApi(),
      getLotsApi(),
      getKarigarsApi(),
      getJobworksApi(),
      getNotificationsApi(),
    ]);

    const systemAlerts: NotificationItem[] = [];

    // 1. All Due / Outstanding Receivables Alerts
    if (c && Array.isArray(c)) {
      c.filter((cust: any) => (cust.outstanding || 0) > 0).forEach((cust: any) => {
        const dueAmt = Number(cust.outstanding || 0);
        systemAlerts.push({
          id: `due-c-${cust._id || cust.code}`,
          category: "Credit",
          title: `Customer Outstanding Due: ${cust.name}`,
          message: `${cust.name} (${cust.city || "Rajkot"}) has an unpaid outstanding balance of ₹${dueAmt.toLocaleString("en-IN")}. Contact Phone: ${cust.phone || "N/A"}.`,
          time: "Live Account Balance",
          read: false,
          priority: dueAmt > 100000 ? "High" : "Medium",
          actionText: "View Customer Profile",
          actionRoute: "/customers",
        });
      });
    }

    if (inv && Array.isArray(inv)) {
      inv.filter((i: any) => (i.balanceDue || 0) > 0).slice(0, 10).forEach((invoice: any) => {
        const bal = Number(invoice.balanceDue || 0);
        systemAlerts.push({
          id: `due-inv-${invoice._id || invoice.no || invoice.billNo}`,
          category: "Credit",
          title: `Unpaid Wholesale Bill: ${invoice.no || invoice.billNo}`,
          message: `Bill ${invoice.no || invoice.billNo} generated for ${invoice.party || invoice.partyName} has pending due balance of ₹${bal.toLocaleString("en-IN")}.`,
          time: invoice.date || "Recent Bill",
          read: false,
          priority: bal > 50000 ? "High" : "Medium",
          actionText: "Open Billing Page",
          actionRoute: "/billing",
        });
      });
    }

    // 2. Karigar Work / Jobwork & Fine Gold Balance Alerts
    if (k && Array.isArray(k)) {
      k.filter((kar: any) => (kar.fineGoldBalance || kar.fineBalance || 0) > 0).forEach((kar: any) => {
        const fineG = Number(kar.fineGoldBalance || kar.fineBalance || 0);
        systemAlerts.push({
          id: `kar-${kar._id || kar.name}`,
          category: "Payment",
          title: `Karigar Fine Gold Balance: ${kar.name}`,
          message: `Artisan ${kar.name} (${kar.craft || kar.specialty || "Jobwork"}) holds ${fineG.toFixed(3)} g fine gold balance in workshop (${kar.location || "Soni Bazar, Rajkot"}).`,
          time: "Artisan Ledger Balance",
          read: false,
          priority: fineG > 50 ? "High" : "Normal",
          actionText: "Inspect Karigar",
          actionRoute: "/karigars",
        });
      });
    }

    if (jw && Array.isArray(jw)) {
      jw.filter((j: any) => j.status === "In Progress" || j.status === "Pending").slice(0, 10).forEach((job: any) => {
        systemAlerts.push({
          id: `jw-${job._id || job.id || job.orderNo}`,
          category: "Payment",
          title: `Karigar Jobwork Status: ${job.orderNo || job.id || "Jobwork"}`,
          message: `Order for ${job.karigarName || job.artisan || "Karigar"} (${job.itemType || "Jewellery Design"}) is ${job.status} with target weight ${job.givenWeight || 0} g.`,
          time: job.issueDate || "Active Jobwork",
          read: false,
          priority: "Normal",
          actionText: "Track Jobwork Order",
          actionRoute: "/karigars",
        });
      });
    }

    // 3. Inventory Low Stock Alerts
    if (lots && Array.isArray(lots)) {
      lots.filter((lot: any) => (lot.pieces || 1) <= 2).forEach((lot: any) => {
        const pcs = lot.pieces || 1;
        const netW = lot.weight || lot.netWt || 0;
        systemAlerts.push({
          id: `stock-${lot._id || lot.lot}`,
          category: "Stock",
          title: `Vault Inventory Low Stock: Lot ${lot.lot}`,
          message: `Stock item "${lot.itemName || lot.metal}" (Lot ${lot.lot}) has low vault inventory of only ${pcs} piece(s) remaining (Net Wt: ${netW} g).`,
          time: "Vault Alert",
          read: false,
          priority: "High",
          actionText: "Refill Stock Lot",
          actionRoute: "/inventory",
        });
      });
    }

    // 4. Manual / Broadcast Notifications
    if (dbNotifs && Array.isArray(dbNotifs)) {
      dbNotifs.forEach((n: any) => {
        systemAlerts.push({
          id: n._id || `n-${Date.now()}`,
          category: "Rate",
          title: n.title || "System Announcement",
          message: n.body || n.message || "",
          time: n.createdAt ? new Date(n.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "Broadcast",
          read: false,
          priority: n.tone === "destructive" ? "High" : "Normal",
        });
      });
    }

    setList(systemAlerts);
    setLoading(false);
  };

  useEffect(() => {
    fetchLiveAlerts();
  }, []);

  const unreadCount = list.filter((n) => !n.read).length;

  const handleMarkAllRead = () => {
    setList(list.map((n) => ({ ...n, read: true })));
    toast.success("All notifications marked as read");
  };

  const handleToggleRead = (id: string) => {
    setList(list.map((n) => (n.id === id ? { ...n, read: !n.read } : n)));
  };

  const handleDelete = (id: string) => {
    setList(list.filter((n) => n.id !== id));
    toast.success("Notification removed");
  };

  const handleClearRead = () => {
    setList(list.filter((n) => !n.read));
    toast.success("Cleared read notifications");
  };

  const filteredList = list.filter((n) => {
    if (activeTab === "unread") return !n.read;
    if (activeTab === "Credit") return n.category === "Credit";
    if (activeTab === "Payment") return n.category === "Payment";
    if (activeTab === "Stock") return n.category === "Stock";
    if (activeTab === "Rate") return n.category === "Rate" || n.category === "System";
    return true;
  });

  const getCategoryBadge = (cat: NotificationItem["category"]) => {
    switch (cat) {
      case "Credit":
        return (
          <Badge variant="outline" className="bg-rose-500/10 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border-rose-500/30 gap-1 text-[11px] font-bold">
            <CreditCard className="size-3 text-rose-600" /> Customer Dues (₹)
          </Badge>
        );
      case "Payment":
        return (
          <Badge variant="outline" className="bg-purple-500/10 dark:bg-purple-950/60 text-purple-800 dark:text-purple-300 border-purple-500/30 gap-1 text-[11px] font-bold">
            <Hammer className="size-3 text-purple-600" /> Karigar Work & Fine Bal
          </Badge>
        );
      case "Stock":
        return (
          <Badge variant="outline" className="bg-blue-500/10 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 border-blue-500/30 gap-1 text-[11px] font-bold">
            <Boxes className="size-3 text-blue-600" /> Inventory Low Stock
          </Badge>
        );
      case "Rate":
      case "System":
      default:
        return (
          <Badge variant="outline" className="bg-amber-500/10 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-500/30 gap-1 text-[11px] font-bold">
            <Flame className="size-3 text-amber-600" /> System & Rates
          </Badge>
        );
    }
  };

  const duesCount = list.filter((n) => n.category === "Credit").length;
  const karigarCount = list.filter((n) => n.category === "Payment").length;
  const stockAlertCount = list.filter((n) => n.category === "Stock").length;

  return (
    <div className="mx-auto max-w-[1500px] space-y-6 pb-12">
      <PageHeader
        eyebrow="Operations & Risk Management"
        title="Notifications & Live Alerts Feed"
        description="Real-time operational alerts for unpaid customer dues, Karigar jobworks & fine gold balances, and vault low stock warnings."
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={handleMarkAllRead}
            className="gap-1 text-xs font-semibold rounded-xl"
            disabled={unreadCount === 0}
          >
            <CheckCheck className="size-3.5" /> Mark All Read
          </Button>
        }
      />

      {/* Summary StatCards */}
      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total Operational Alerts" value={String(list.length)} sub="Live ERP Feed" tone="gold" icon={Bell} />
        <StatCard label="Customer Dues Alerts" value={String(duesCount)} sub="Receivables & Unpaid Bills" tone="diamond" icon={CreditCard} />
        <StatCard label="Karigar Work Alerts" value={String(karigarCount)} sub="Artisan Fine Gold & Jobworks" tone="platinum" icon={Hammer} />
        <StatCard label="Vault Low Stock Alerts" value={String(stockAlertCount)} sub="Lots <= 2 Pcs Remaining" tone="silver" icon={Boxes} />
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
          <TabsList className="bg-muted/60 p-1.5 rounded-2xl flex flex-wrap h-auto gap-1 border border-border/60">
            <TabsTrigger value="all" className="text-xs font-bold rounded-xl px-3 py-1.5">
              All Alerts ({list.length})
            </TabsTrigger>
            <TabsTrigger value="Credit" className="text-xs font-bold rounded-xl px-3 py-1.5 text-rose-700 dark:text-rose-400">
              Customer Dues ({duesCount})
            </TabsTrigger>
            <TabsTrigger value="Payment" className="text-xs font-bold rounded-xl px-3 py-1.5 text-purple-700 dark:text-purple-400">
              Karigar Work ({karigarCount})
            </TabsTrigger>
            <TabsTrigger value="Stock" className="text-xs font-bold rounded-xl px-3 py-1.5 text-blue-700 dark:text-blue-400">
              Low Stock ({stockAlertCount})
            </TabsTrigger>
            <TabsTrigger value="unread" className="text-xs font-bold rounded-xl px-3 py-1.5 text-amber-700 dark:text-amber-400">
              Unread ({unreadCount})
            </TabsTrigger>
          </TabsList>

          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={handleClearRead}
              className="text-xs font-semibold text-muted-foreground hover:text-destructive gap-1"
            >
              <Trash2 className="size-3.5" /> Clear Read Alerts
            </Button>
          </div>
        </div>

        <TabsContent value={activeTab} className="mt-4 space-y-3">
          {loading ? (
            <Panel title="System Notifications Feed">
              <div className="p-12 text-center text-muted-foreground space-y-2">
                <Bell className="size-8 animate-bounce mx-auto text-amber-600" />
                <p className="font-bold text-xs uppercase tracking-wider">Compiling live dues, karigar & stock alerts...</p>
              </div>
            </Panel>
          ) : filteredList.length === 0 ? (
            <Panel title="System Notifications Feed">
              <div className="p-12 text-center text-muted-foreground space-y-2">
                <Bell className="size-10 mx-auto text-muted-foreground/40" />
                <p className="font-bold text-sm text-foreground">No alerts in this category</p>
                <p className="text-xs">Your ERP operational feeds are up to date.</p>
              </div>
            </Panel>
          ) : (
            filteredList.map((item) => (
              <div
                key={item.id}
                className={`group rounded-2xl border p-4.5 transition-all duration-200 ${
                  !item.read
                    ? "bg-amber-500/[0.04] border-amber-500/40 shadow-xs"
                    : "bg-card border-border/70 hover:border-border"
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="flex items-start gap-3.5">
                    <div
                      className={`grid size-9.5 shrink-0 place-items-center rounded-xl font-bold shadow-2xs ${
                        item.category === "Credit"
                          ? "bg-rose-500/10 text-rose-700 dark:text-rose-300 border border-rose-500/30"
                          : item.category === "Payment"
                          ? "bg-purple-500/10 text-purple-700 dark:text-purple-300 border border-purple-500/30"
                          : item.category === "Stock"
                          ? "bg-blue-500/10 text-blue-700 dark:text-blue-300 border border-blue-500/30"
                          : "bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/30"
                      }`}
                    >
                      {item.category === "Credit" ? (
                        <CreditCard className="size-4.5" />
                      ) : item.category === "Payment" ? (
                        <Hammer className="size-4.5" />
                      ) : item.category === "Stock" ? (
                        <Boxes className="size-4.5" />
                      ) : (
                        <Bell className="size-4.5" />
                      )}
                    </div>

                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {getCategoryBadge(item.category)}
                        <h3 className="font-extrabold text-sm text-foreground flex items-center gap-2">
                          {item.title}
                          {!item.read && (
                            <span className="size-2 rounded-full bg-amber-500 ring-2 ring-amber-200" />
                          )}
                        </h3>
                      </div>
                      <p className="text-xs text-muted-foreground leading-relaxed font-medium">
                        {item.message}
                      </p>
                      <div className="flex items-center gap-2 text-[11px] text-muted-foreground pt-1">
                        <Clock className="size-3 text-amber-600" />
                        <span className="font-semibold">{item.time}</span>
                        {item.priority === "High" && (
                          <Badge variant="outline" className="bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30 text-[10px] py-0 font-extrabold">
                            High Priority Alert
                          </Badge>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 self-end sm:self-start pt-2 sm:pt-0">
                    {item.actionText && item.actionRoute && (
                      <Button
                        size="sm"
                        className="h-8 text-xs font-bold gap-1 bg-amber-600 hover:bg-amber-700 text-white shadow-2xs rounded-xl"
                        onClick={() => navigate(item.actionRoute!)}
                      >
                        {item.actionText} <ArrowRight className="size-3.5" />
                      </Button>
                    )}

                    <Button
                      size="icon"
                      variant="ghost"
                      className="size-8 text-muted-foreground hover:text-foreground rounded-lg"
                      onClick={() => handleToggleRead(item.id)}
                      title={item.read ? "Mark as Unread" : "Mark as Read"}
                    >
                      <CheckCheck className={`size-4 ${item.read ? "text-emerald-600" : ""}`} />
                    </Button>

                    <Button
                      size="icon"
                      variant="ghost"
                      className="size-8 text-muted-foreground hover:text-destructive rounded-lg"
                      onClick={() => handleDelete(item.id)}
                      title="Delete Notification"
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </div>
              </div>
            ))
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
