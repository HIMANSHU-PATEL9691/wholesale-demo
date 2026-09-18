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
  Plus,
  Search,
  Filter,
  Megaphone,
  TrendingUp,
  Sparkles,
} from "lucide-react";

import { PageHeader, Panel, StatCard } from "@/components/erp/ui";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
  getCustomersApi,
  getInvoicesApi,
  getLotsApi,
  getKarigarsApi,
  getJobworksApi,
  getNotificationsApi,
  getMetalRatesApi,
  createNotificationApi,
  deleteNotificationApi,
} from "@/lib/api";
import { inr } from "@/lib/erp-data";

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
  isDbNotification?: boolean;
}

export function NotificationsPage() {
  const navigate = useNavigate();
  const [list, setList] = useState<NotificationItem[]>([]);
  const [metalRates, setMetalRates] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [loading, setLoading] = useState(true);

  // New Announcement Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newMessage, setNewMessage] = useState("");
  const [newCategory, setNewCategory] = useState<NotificationItem["category"]>("System");
  const [newPriority, setNewPriority] = useState<NotificationItem["priority"]>("Normal");

  useEffect(() => {
    const handleCustomOpen = (e: any) => {
      if (e.detail === "new_announcement" || e.detail === "new_notification") {
        setIsModalOpen(true);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Enter" || e.key === "Insert") {
        const activeModal = document.querySelector('[role="dialog"]');
        if (!activeModal) {
          if (e.target && (e.target as HTMLElement).tagName === "TEXTAREA") return;
          e.preventDefault();
          setIsModalOpen(true);
        }
      }
    };
    window.addEventListener("open-app-form", handleCustomOpen);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("open-app-form", handleCustomOpen);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const fetchLiveAlerts = async () => {
    setLoading(true);
    try {
      const [c, inv, lots, k, jw, dbNotifs, mRates] = await Promise.all([
        getCustomersApi(),
        getInvoicesApi(),
        getLotsApi(),
        getKarigarsApi(),
        getJobworksApi(),
        getNotificationsApi(),
        getMetalRatesApi(),
      ]);

      if (mRates && Array.isArray(mRates)) setMetalRates(mRates);

      const systemAlerts: NotificationItem[] = [];

      // 1. CUSTOMER OUTSTANDING DUES ALERTS
      if (c && Array.isArray(c)) {
        c.filter((cust: any) => (cust.outstanding || 0) > 0).forEach((cust: any) => {
          const dueAmt = Number(cust.outstanding || 0);
          systemAlerts.push({
            id: `due-c-${cust._id || cust.code}`,
            category: "Credit",
            title: `Customer Outstanding Due: ${cust.name}`,
            message: `${cust.name}${cust.city ? ` (${cust.city})` : ""} has an unpaid outstanding balance of ₹${dueAmt.toLocaleString("en-IN")}. Contact: ${cust.phone || "N/A"}.`,
            time: "Live Account Balance",
            read: false,
            priority: dueAmt > 100000 ? "High" : "Medium",
            actionText: "View Customer Profile",
            actionRoute: "/customers",
          });
        });
      }

      if (inv && Array.isArray(inv)) {
        inv.filter((i: any) => (i.balanceDue || 0) > 0).slice(0, 15).forEach((invoice: any) => {
          const bal = Number(invoice.balanceDue || 0);
          systemAlerts.push({
            id: `due-inv-${invoice._id || invoice.no || invoice.billNo}`,
            category: "Credit",
            title: `Unpaid Invoice Due: Bill #${invoice.no || invoice.billNo}`,
            message: `Invoice #${invoice.no || invoice.billNo} for ${invoice.party || invoice.partyName || "Buyer"} has pending balance of ₹${bal.toLocaleString("en-IN")}.`,
            time: invoice.date || "Recent Bill",
            read: false,
            priority: bal > 50000 ? "High" : "Medium",
            actionText: "Open Billing POS",
            actionRoute: "/billing",
          });
        });
      }

      // 2. KARIGAR WORK STATUS & FINE GOLD BALANCE ALERTS
      if (k && Array.isArray(k)) {
        k.filter((kar: any) => (kar.fineGoldBalance || kar.fineBalance || 0) > 0).forEach((kar: any) => {
          const fineG = Number(kar.fineGoldBalance || kar.fineBalance || 0);
          systemAlerts.push({
            id: `kar-${kar._id || kar.name}`,
            category: "Payment",
            title: `Karigar Work Status: ${kar.name}`,
            message: `Artisan ${kar.name} (${kar.craft || kar.specialty || "Goldsmith"}) currently holds ${fineG.toFixed(3)} g fine gold in workshop.`,
            time: "Artisan Ledger Balance",
            read: false,
            priority: fineG > 50 ? "High" : "Normal",
            actionText: "Inspect Karigar Ledger",
            actionRoute: "/karigars",
          });
        });
      }

      if (jw && Array.isArray(jw)) {
        jw.filter((j: any) => j.status === "In Progress" || j.status === "Pending" || j.status === "Assigned").slice(0, 15).forEach((job: any) => {
          systemAlerts.push({
            id: `jw-${job._id || job.id || job.orderNo}`,
            category: "Payment",
            title: `Karigar Work Status: Job #${job.orderNo || job.id || "Jobwork"}`,
            message: `Order for ${job.karigarName || job.artisan || "Karigar"} (${job.itemType || "Jewellery"}) is ${job.status} with target weight ${job.givenWeight || 0} g.`,
            time: job.issueDate || "Active Jobwork",
            read: false,
            priority: job.status === "Delayed" ? "High" : "Normal",
            actionText: "Track Jobwork Order",
            actionRoute: "/karigars",
          });
        });
      }

      // 3. LOW STOCK INVENTORY ALERTS
      if (lots && Array.isArray(lots)) {
        lots.filter((lot: any) => (lot.pieces || 1) <= 5 || (lot.weight || lot.netWt || 0) <= 20).forEach((lot: any) => {
          const pcs = lot.pieces || 1;
          const netW = lot.weight || lot.netWt || 0;
          systemAlerts.push({
            id: `stock-${lot._id || lot.lot}`,
            category: "Stock",
            title: `Low Stock Alert: Lot ${lot.lot}`,
            message: `Inventory lot "${lot.itemName || lot.metal}" (Lot ${lot.lot}) has low stock of only ${pcs} piece(s) remaining (Net Wt: ${netW} g).`,
            time: "Vault Stock Alert",
            read: false,
            priority: pcs <= 2 ? "High" : "Medium",
            actionText: "Refill Stock Lot",
            actionRoute: "/inventory",
          });
        });
      }

      // 4. Custom Broadcast Announcements
      if (dbNotifs && Array.isArray(dbNotifs)) {
        dbNotifs.forEach((n: any) => {
          systemAlerts.push({
            id: n._id || `n-${Date.now()}`,
            category: n.category || "System",
            title: n.title || "Announcement",
            message: n.body || n.message || "",
            time: n.createdAt ? new Date(n.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "Broadcast",
            read: false,
            priority: n.priority || "Normal",
            isDbNotification: true,
          });
        });
      }

      setList(systemAlerts);
    } catch (err) {
      console.error("[Notifications Fetch Error]", err);
    } finally {
      setLoading(false);
    }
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

  const handleDelete = async (id: string, isDbNotif?: boolean) => {
    if (isDbNotif) {
      await deleteNotificationApi(id);
    }
    setList(list.filter((n) => n.id !== id));
    toast.success("Notification removed");
  };

  const handleClearRead = () => {
    setList(list.filter((n) => !n.read));
    toast.success("Cleared read notifications");
  };

  const handleCreateAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newMessage.trim()) {
      toast.error("Please enter both title and message");
      return;
    }

    const payload = {
      title: newTitle.trim(),
      message: newMessage.trim(),
      category: newCategory,
      priority: newPriority,
      tone: newPriority === "High" ? "destructive" : "default",
    };

    const res = await createNotificationApi(payload);
    const created = res || {
      id: `n-${Date.now()}`,
      ...payload,
      time: "Just now",
      read: false,
    };

    setList([created, ...list]);
    toast.success("System announcement broadcasted successfully!");
    setNewTitle("");
    setNewMessage("");
    setIsModalOpen(false);
  };

  const filteredList = list.filter((n) => {
    const matchesTab =
      activeTab === "all" ||
      (activeTab === "unread" && !n.read) ||
      (activeTab === "Credit" && n.category === "Credit") ||
      (activeTab === "Payment" && n.category === "Payment") ||
      (activeTab === "Stock" && n.category === "Stock") ||
      (activeTab === "Rate" && (n.category === "Rate" || n.category === "System"));

    const matchesSearch =
      !searchQuery.trim() ||
      n.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      n.message.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesPriority =
      priorityFilter === "all" ||
      (priorityFilter === "high" && n.priority === "High") ||
      (priorityFilter === "normal" && n.priority !== "High");

    return matchesTab && matchesSearch && matchesPriority;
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
    <div className="mx-auto max-w-[1600px] space-y-6">
      <PageHeader
        title="Notifications & System Alerts"
        actions={
          <div className="flex items-center gap-2">
            <Button
              onClick={() => setIsModalOpen(true)}
              size="sm"
              className="gap-1.5 font-bold bg-amber-600 hover:bg-amber-700 text-white shadow-xs rounded-xl text-xs"
            >
              <Megaphone className="size-3.5" /> Broadcast Announcement
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleMarkAllRead}
              className="gap-1 text-xs font-semibold rounded-xl"
              disabled={unreadCount === 0}
            >
              <CheckCheck className="size-3.5" /> Mark All Read
            </Button>
          </div>
        }
      />

      {/* Bullion Market Live Rates Banner */}
      {metalRates.length > 0 && (
        <div className="rounded-2xl border border-amber-500/30 bg-gradient-to-r from-amber-500/10 via-amber-600/5 to-background p-4 flex flex-wrap items-center justify-between gap-4 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="size-8.5 rounded-xl bg-amber-600 text-white flex items-center justify-center font-bold shadow-xs">
              <TrendingUp className="size-4.5" />
            </div>
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                Live Bullion Market Rates (Rajkot Spot)
              </p>
              <p className="text-[11px] text-muted-foreground font-medium">Auto-updated market rates for wholesale settlement</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs font-bold">
            {metalRates.map((mr: any) => (
              <div key={mr.metal || mr._id} className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-card border border-border">
                <span className="text-muted-foreground">{mr.metal}:</span>
                <span className="text-amber-700 dark:text-amber-300">{inr(mr.rate || 0)} /g</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Summary StatCards */}
      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total Operational Alerts" value={String(list.length)} sub="Live ERP Feed" tone="gold" icon={Bell} />
        <StatCard label="Customer Dues Alerts" value={String(duesCount)} sub="Receivables & Unpaid Bills" tone="diamond" icon={CreditCard} />
        <StatCard label="Karigar Work Alerts" value={String(karigarCount)} sub="Artisan Fine Gold & Jobworks" tone="platinum" icon={Hammer} />
        <StatCard label="Vault Low Stock Alerts" value={String(stockAlertCount)} sub="Lots <= 2 Pcs Remaining" tone="silver" icon={Boxes} />
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full space-y-4">
        {/* Search & Filters Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-card p-3 rounded-2xl border border-border">
          <div className="relative w-full sm:w-72">
            <Search className="size-4 absolute left-3 top-2.5 text-muted-foreground" />
            <Input
              placeholder="Search alerts by name, bill, or keyword..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 h-9 text-xs bg-background rounded-xl font-medium"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Select value={priorityFilter} onValueChange={setPriorityFilter}>
              <SelectTrigger className="h-9 w-40 text-xs bg-background font-semibold rounded-xl">
                <SelectValue placeholder="Priority Filter" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Priorities</SelectItem>
                <SelectItem value="high">High Priority Only</SelectItem>
                <SelectItem value="normal">Normal Priority</SelectItem>
              </SelectContent>
            </Select>

            <Button
              variant="ghost"
              size="sm"
              onClick={handleClearRead}
              className="h-9 text-xs font-semibold text-muted-foreground hover:text-destructive gap-1 rounded-xl"
            >
              <Trash2 className="size-3.5" /> Clear Read
            </Button>
          </div>
        </div>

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
                <p className="font-bold text-sm text-foreground">No alerts match your filter criteria</p>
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
                      onClick={() => handleDelete(item.id, item.isDbNotification)}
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

      {/* Modal: Create System Announcement */}
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="sm:max-w-md border-amber-300 shadow-2xl">
          <form onSubmit={handleCreateAnnouncement}>
            <DialogHeader className="border-b border-border pb-3">
              <DialogTitle className="flex items-center gap-2 text-base font-bold text-amber-900 dark:text-amber-300">
                <div className="flex size-7 items-center justify-center rounded-md bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300">
                  <Megaphone className="size-4" />
                </div>
                Broadcast ERP System Announcement
              </DialogTitle>
              <DialogDescription className="text-xs">
                Publish a custom system notification to alert all staff and managers.
              </DialogDescription>
            </DialogHeader>

            <div className="grid gap-3.5 py-3 text-xs">
              <div className="grid gap-1">
                <Label className="font-semibold text-foreground">Announcement Title *</Label>
                <Input
                  placeholder="e.g. Vault Stock Maintenance Scheduled"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="bg-background font-medium"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="grid gap-1">
                  <Label className="font-semibold text-foreground">Category</Label>
                  <Select value={newCategory} onValueChange={(val: any) => setNewCategory(val)}>
                    <SelectTrigger className="bg-background">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="System">System & Ops</SelectItem>
                      <SelectItem value="Rate">Gold & Silver Rates</SelectItem>
                      <SelectItem value="Credit">Credit / Dues</SelectItem>
                      <SelectItem value="Stock">Stock & Vault</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="grid gap-1">
                  <Label className="font-semibold text-foreground">Priority Level</Label>
                  <Select value={newPriority} onValueChange={(val: any) => setNewPriority(val)}>
                    <SelectTrigger className="bg-background">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Normal">Normal Priority</SelectItem>
                      <SelectItem value="High">High Priority</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid gap-1">
                <Label className="font-semibold text-foreground">Notification Message / Details *</Label>
                <Input
                  placeholder="Enter detailed notification body text..."
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  className="bg-background font-medium"
                  required
                />
              </div>
            </div>

            <DialogFooter className="border-t border-border pt-3">
              <Button type="button" variant="outline" size="sm" onClick={() => setIsModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" className="gap-1.5 font-semibold bg-amber-600 hover:bg-amber-700 text-white shadow-xs">
                <Sparkles className="size-4" /> Publish Notification
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

