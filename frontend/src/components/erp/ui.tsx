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
  eyebrow: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border/80 pb-5">
      <div>
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-amber-500 animate-pulse shadow-xs" />
          <p className="text-[11px] font-extrabold tracking-[0.2em] text-amber-700 dark:text-amber-400 uppercase">
            {eyebrow}
          </p>
        </div>
        <h1 className="mt-1 font-display text-2xl md:text-3xl leading-tight font-bold tracking-tight text-foreground flex items-center gap-2">
          {title}
        </h1>
        {description ? (
          <p className="mt-1 max-w-3xl text-xs md:text-sm text-muted-foreground leading-relaxed">
            {description}
          </p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2.5">{actions}</div> : null}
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
    <div className="panel relative overflow-hidden p-5 rounded-2xl border border-border/80 bg-gradient-to-br from-card via-card/95 to-amber-500/[0.02] shadow-xs backdrop-blur-xs transition-all duration-300 hover:shadow-xl hover:border-amber-500/40 hover:-translate-y-1.5 group cursor-pointer">
      <span className={cn("absolute inset-x-0 top-0 h-1 transition-all duration-300 group-hover:h-1.5", bar)} />
      <div className="flex items-start justify-between gap-2">
        <p className="text-[11px] font-extrabold tracking-[0.14em] text-muted-foreground uppercase truncate">{label}</p>
        {Icon ? (
          <div className={cn("grid size-9 place-items-center rounded-xl text-xs shrink-0 transition-transform duration-300 group-hover:scale-110", iconBg)}>
            <Icon className="size-4.5" />
          </div>
        ) : (
          <Sparkles className="size-4 text-amber-500/60" />
        )}
      </div>
      <p className="num mt-3 font-display text-2xl md:text-3xl leading-none font-black text-foreground tracking-tight group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors">
        {value}
      </p>
      <div className="mt-3.5 flex items-center gap-2 text-xs text-muted-foreground font-medium">
        {typeof delta === "number" ? (
          <span
            className={cn(
              "num inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[11px] font-extrabold shadow-2xs",
              delta >= 0
                ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-400/40"
                : "bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-400/40"
            )}
          >
            {delta >= 0 ? "↑" : "↓"} {Math.abs(delta).toFixed(1)}%
          </span>
        ) : null}
        {sub ? <span className="truncate text-[11px] text-muted-foreground/90 font-medium">{sub}</span> : null}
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
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 px-5 py-3.5 bg-muted/20">
        <div>
          <h2 className="text-sm font-bold tracking-tight text-foreground flex items-center gap-2">
            {title}
          </h2>
          {subtitle ? <p className="text-xs text-muted-foreground mt-0.5 leading-normal">{subtitle}</p> : null}
        </div>
        {action}
      </div>
      <div className="p-4 md:p-5">{children}</div>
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
