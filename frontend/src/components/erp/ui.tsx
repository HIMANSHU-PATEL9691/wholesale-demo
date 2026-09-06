import type { ReactNode, ComponentType } from "react";
import { Check, ChevronRight, Sparkles } from "lucide-react";

import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 pb-3">
      <div>
        {eyebrow ? (
          <div className="flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-500 shadow-xs" />
            <p className="text-[10px] font-black tracking-widest text-amber-700 dark:text-amber-400 uppercase">
              {eyebrow}
            </p>
          </div>
        ) : null}
        <h1 className="font-sans text-xl md:text-2xl font-extrabold tracking-tight text-foreground flex items-center gap-2">
          {title}
        </h1>
        {description ? (
          <p className="mt-0.5 text-xs text-muted-foreground">
            {description}
          </p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}

export function StatCard({
  label,
  value,
  sub,
  delta,
  tone = "default",
  icon: Icon,
}: {
  label: string;
  value: string;
  sub?: string;
  delta?: number;
  tone?: "default" | "gold" | "silver" | "diamond" | "platinum";
  icon?: ComponentType<{ className?: string }>;
}) {
  const bar = {
    default: "bg-primary/40",
    gold: "bg-gradient-to-r from-amber-400 via-amber-500 to-amber-600",
    silver: "bg-slate-400 dark:bg-slate-500",
    diamond: "bg-gradient-to-r from-emerald-400 via-teal-500 to-cyan-500",
    platinum: "bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500",
  }[tone];

  const iconBg = {
    default: "bg-primary/10 text-primary border border-primary/20",
    gold: "bg-amber-500/10 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300 border border-amber-500/30 shadow-xs",
    silver: "bg-slate-500/10 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-400/30 shadow-xs",
    diamond: "bg-emerald-500/10 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 shadow-xs",
    platinum: "bg-purple-500/10 dark:bg-purple-950/70 text-purple-700 dark:text-purple-300 border border-purple-500/30 shadow-xs",
  }[tone];

  return (
    <div className="panel relative overflow-hidden p-3.5 md:p-4 rounded-xl border border-border/80 bg-gradient-to-br from-card via-card/95 to-amber-500/[0.02] shadow-xs backdrop-blur-xs transition-all duration-200 hover:shadow-md hover:border-amber-500/40 group cursor-pointer">
      <span className={cn("absolute inset-x-0 top-0 h-1 transition-all duration-300 group-hover:h-1.5", bar)} />
      <div className="flex items-center justify-between gap-1.5">
        <p className="text-[10px] font-black tracking-wider text-muted-foreground uppercase truncate">{label}</p>
        {Icon ? (
          <div className={cn("grid size-7.5 place-items-center rounded-lg text-xs shrink-0 transition-transform duration-200 group-hover:scale-105", iconBg)}>
            <Icon className="size-3.5" />
          </div>
        ) : (
          <Sparkles className="size-3.5 text-amber-500/60" />
        )}
      </div>
      <p className="num mt-2 text-xl md:text-2xl leading-none font-black text-slate-900 dark:text-slate-50 tracking-tight group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors">
        {value}
      </p>
      <div className="mt-2 flex items-center gap-1.5 text-[11px] text-muted-foreground font-medium">
        {typeof delta === "number" ? (
          <span
            className={cn(
              "num inline-flex items-center gap-0.5 px-1 py-0.5 rounded text-[10px] font-extrabold shadow-2xs",
              delta >= 0
                ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-400/40"
                : "bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-400/40"
            )}
          >
            {delta >= 0 ? "↑" : "↓"} {Math.abs(delta).toFixed(1)}%
          </span>
        ) : null}
        {sub ? <span className="truncate text-[10px] text-muted-foreground/90 font-medium">{sub}</span> : null}
      </div>
    </div>
  );
}

export function Panel({
  title,
  subtitle,
  action,
  children,
  className,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("panel bg-card border border-border/80 shadow-xs rounded-xl overflow-hidden transition-all duration-200 hover:border-border/90", className)}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 px-4 py-2.5 bg-muted/20">
        <div>
          <h2 className="text-xs md:text-sm font-bold tracking-tight text-foreground flex items-center gap-1.5">
            {title}
          </h2>
          {subtitle ? <p className="text-[11px] text-muted-foreground mt-0.5 leading-normal">{subtitle}</p> : null}
        </div>
        {action}
      </div>
      <div className="p-3 md:p-4">{children}</div>
    </section>
  );
}

const statusTone: Record<string, string> = {
  Active: "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border-emerald-300/80 font-bold",
  Approved: "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border-emerald-300/80 font-bold",
  Paid: "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border-emerald-300/80 font-bold",
  Available: "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border-emerald-300/80 font-bold",
  "In Stock": "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border-emerald-300/80 font-bold",
  Won: "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border-emerald-300/80 font-bold",
  Received: "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border-emerald-300/80 font-bold",
  Completed: "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border-emerald-300/80 font-bold",

  Pending: "bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border-amber-300/80 font-bold",
  "Partially Paid": "bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border-amber-300/80 font-bold",
  Reserved: "bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border-amber-300/80 font-bold",
  QC: "bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border-amber-300/80 font-bold",
  Invited: "bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border-amber-300/80 font-bold",
  Setup: "bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border-amber-300/80 font-bold",
  "In Progress": "bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border-amber-300/80 font-bold",
  Draft: "bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border-amber-300/80 font-bold",

  Unpaid: "bg-rose-50 dark:bg-rose-950/50 text-rose-800 dark:text-rose-300 border-rose-300/80 font-bold",
  Blocked: "bg-rose-50 dark:bg-rose-950/50 text-rose-800 dark:text-rose-300 border-rose-300/80 font-bold",
  Suspended: "bg-rose-50 dark:bg-rose-950/50 text-rose-800 dark:text-rose-300 border-rose-300/80 font-bold",
  Cancelled: "bg-rose-50 dark:bg-rose-950/50 text-rose-800 dark:text-rose-300 border-rose-300/80 font-bold",
  Overdue: "bg-rose-50 dark:bg-rose-950/50 text-rose-800 dark:text-rose-300 border-rose-300/80 font-bold",
  High: "bg-rose-50 dark:bg-rose-950/50 text-rose-800 dark:text-rose-300 border-rose-300/80 font-bold",

  Primary: "bg-blue-50 dark:bg-blue-950/50 text-blue-800 dark:text-blue-300 border-blue-300/80 font-bold",
  Standard: "bg-blue-50 dark:bg-blue-950/50 text-blue-800 dark:text-blue-300 border-blue-300/80 font-bold",
  VIP: "bg-purple-50 dark:bg-purple-950/50 text-purple-800 dark:text-purple-300 border-purple-300/80 font-bold",
};

export function StatusPill({ status }: { status: string }) {
  return (
    <Badge
      variant="outline"
      className={cn(
        "rounded-full px-2.5 py-0.5 text-[11px] border shadow-2xs whitespace-nowrap",
        statusTone[status] ?? "bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 font-semibold"
      )}
    >
      {status}
    </Badge>
  );
}

export function JamaNamiBadge({ type, value, unit = "g" }: { type: "jama" | "nami"; value: number | string; unit?: string }) {
  const isJama = type === "jama";
  return (
    <span
      className={cn(
        "num inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold border shadow-2xs whitespace-nowrap",
        isJama ? "jama-badge" : "nami-badge"
      )}
    >
      <span className="text-[10px] font-extrabold uppercase">{isJama ? "JAMA (CR)" : "NAMI (DR)"}</span>
      <span>{typeof value === "number" ? (unit === "₹" ? `₹${value.toLocaleString("en-IN")}` : `${value.toFixed(2)} ${unit}`) : value}</span>
    </span>
  );
}

export function PurityBadge({ purity }: { purity: string | number }) {
  const pStr = String(purity);
  const color = pStr.includes("24") || pStr.includes("99")
    ? "bg-amber-500 text-white border-amber-600"
    : pStr.includes("22") || pStr.includes("916")
    ? "bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950 dark:text-amber-300"
    : pStr.includes("18") || pStr.includes("750")
    ? "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-400"
    : "bg-slate-100 text-slate-800 border-slate-300 dark:bg-slate-800 dark:text-slate-200";

  return (
    <span className={cn("inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-extrabold border shadow-2xs font-mono", color)}>
      ✨ {purity}
    </span>
  );
}

export function HUIDBadge({ code }: { code?: string }) {
  if (!code) return <span className="text-[10px] text-muted-foreground italic">No HUID</span>;
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 px-1.5 py-0.5 text-[10px] font-mono font-extrabold shadow-2xs">
      🛡️ BIS HUID: {code}
    </span>
  );
}

export function StageFlow({ stages, current }: { stages: string[]; current: number }) {
  return (
    <ol className="flex flex-wrap items-center gap-1.5">
      {stages.map((stage, i) => (
        <li key={stage} className="flex items-center gap-1.5">
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-full border px-3 py-1 text-[11px] whitespace-nowrap transition-colors",
              i < current && "border-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 font-bold",
              i === current && "border-amber-500 bg-amber-600 text-white font-extrabold shadow-2xs",
              i > current && "border-border/80 bg-muted/30 text-muted-foreground font-medium"
            )}
          >
            {i < current ? <Check className="size-3 stroke-[2.5]" /> : null}
            {stage}
          </span>
          {i < stages.length - 1 ? <ChevronRight className="size-3.5 text-muted-foreground/60 shrink-0" /> : null}
        </li>
      ))}
    </ol>
  );
}

