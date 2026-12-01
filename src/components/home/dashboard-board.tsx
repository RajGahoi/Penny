"use client";

import { israelToday, monthDate, utcDay } from "@/lib/dates";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { loadPreference, storePreference } from "@/lib/preference-sync";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import {
  Area,
  AreaChart,
  Bar,
  ComposedChart,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowUpLeft,
  ArrowUp,
  ArrowDown,
  Check,
  FileUp,
  Flame,
  Landmark,
  Plus,
  RefreshCw,
  Repeat,
  SlidersHorizontal,
  TriangleAlert,
  WalletCards,
} from "lucide-react";
import { CategoryIcon } from "@/components/ui/category-icon";
import { Button } from "@/components/ui/button";
import { MerchantMark } from "@/components/transactions/merchant-mark";
import { merchantMark } from "@/lib/merchant-mark";
import { MoneyBoard } from "./money-board";
import {
  hiddenHomeTiles,
  homeTileOrder,
  homeTileWidth,
  type HomeBoardPrefs,
  type HomeTileId,
  type HomeTileWidth,
} from "@/lib/home-board";
import { getAssets, getBalanceForecast, getFi, getInsights, getOwners, getPlan } from "@/lib/api";
import { creditUtilization, parseLimits } from "@/lib/credit-utilization";
import { useHousehold } from "@/hooks/use-household";
import { SHARED } from "@/lib/tags";
import { fiNumber, yearsToTarget } from "@/lib/fi";
import { shekels } from "@/lib/money";
import { motionReduced } from "@/lib/a11y-prefs";
import { Sparkline } from "@/components/ui/sparkline";
import { translateCategoryName } from "@/lib/i18n-data";
import { accountLabel } from "@/lib/i18n-data";
import { CardError, CardSkeleton } from "./card-shell";
import { MonthNav, monthKey } from "@/components/ui/month-nav";
import { useMoneyOnTable } from "@/components/transactions/money-on-table-card";
import type { HomePayload } from "@/lib/types";

const PALETTE = [
  "#ef4444",
  "#f97316",
  "#22c55e",
  "#3b82f6",
  "#a855f7",
  "#eab308",
  "#14b8a6",
  "#ec4899",
];
const CADENCE_DAYS = { weekly: 7, monthly: 30, yearly: 365 } as const;
const PER_MONTH = { weekly: 52 / 12, monthly: 1, yearly: 1 / 12 } as const;

/** A dashboard tile: title row with an open link, body below. */
function Tile({
  title,
  href,
  children,
  className = "",
}: {
  title: string;
  href?: string;
  children: React.ReactNode;
  className?: string;
}) {
  const t = useTranslations("board");
  return (
    <section
      aria-label={title}
      className={`flex min-w-0 flex-col rounded-[26px] border border-border bg-card p-5 sm:p-6 ${className}`}
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-[17px] font-semibold">{title}</h2>
        {href && (
          <Link
            href={href}
            aria-label={t("open", { title })}
            className="tap-target grid size-9 place-items-center rounded-full text-muted-foreground hover:bg-hover hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
          >
            <ArrowUpLeft className="size-4 ltr:-scale-x-100" aria-hidden />
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}

function Delta({ value, suffix }: { value: number; suffix: string }) {
  const up = value >= 0;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-medium ${up ? "bg-status-on-track/15 text-status-on-track" : "bg-expense/15 text-expense"}`}
    >
      <bdi>
        {up ? "+" : "−"}
        {Math.abs(value).toFixed(1)}%
      </bdi>
      <span className="sr-only">{suffix}</span>
    </span>
  );
}

function useCategoryName() {
  const tCat = useTranslations("categoriesSeeded");
  return (name: string) => translateCategoryName(name, tCat);
}

function useMoney() {
  const locale = useLocale();
  return (n: number) => shekels(Math.round(n), locale);
}

/** One round action under the balance: an icon in a glass circle with its name below. */
function HeroAction({
  label,
  icon,
  href,
  onClick,
  primary,
  badge,
  pressed,
}: {
  label: string;
  icon: React.ReactNode;
  href?: string;
  onClick?: () => void;
  primary?: boolean;
  badge?: number;
  pressed?: boolean;
}) {
  const body = (
    <>
      <span className={`hero-circle ${primary ? "is-primary" : ""}`}>
        {icon}
        {badge ? (
          <span className="hero-badge" dir="ltr">
            {badge}
          </span>
        ) : null}
      </span>
      <span className="text-[13px] font-medium">{label}</span>
    </>
  );
  const cls =
    "press group grid w-16 justify-items-center gap-2 rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring";
  return href ? (
    <Link href={href} className={cls}>
      {body}
    </Link>
  ) : (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={pressed}
      aria-controls="board-customize"
      className={cls}
    >
      {body}
    </button>
  );
}

/**
 * The top of Home: whose money and which month, the balance today, the lowest point ahead, the things people do
 * here, and the forecast as one line. Pip sits in the corner and carries what needs attention.
 */
function HomeHero({
  showBalance,
  owner,
  onOwnerChange,
  month,
  onMonthChange,
  monthLabel,
  editing,
  onEdit,
  review,
}: {
  showBalance: boolean;
  owner: string;
  onOwnerChange?: (owner: string) => void;
  month: string;
  onMonthChange?: (month: string) => void;
  monthLabel: string;
  editing: boolean;
  onEdit: () => void;
  review: number;
}) {
  const t = useTranslations("board");
  const tData = useTranslations("dataState");
  const tOwner = useTranslations("ownerFilter");
  const tShell = useTranslations("shell");
  const tTop = useTranslations("topBar");
  const router = useRouter();
  const money = useMoney();
  const locale = useLocale();
  const { household } = useHousehold();
  const q = useQuery({
    queryKey: ["balance-forecast"],
    queryFn: getBalanceForecast,
    enabled: showBalance,
  });
  const points = useMemo(() => q.data?.forecast?.points ?? [], [q.data]);
  const first = points[0]?.balance ?? 0;
  const low = q.data?.forecast?.low;
  // The line is a glance, not a ledger: one point a week (plus today, the lowest day and the last day) drawn as a
  // curve. Every point shown is a real day's balance; the day-by-day steps live on the "What's ahead" screen.
  const line = useMemo(
    () =>
      points.filter(
        (p, i) => i === 0 || i === points.length - 1 || i % 7 === 0 || p.date === low?.date,
      ),
    [points, low?.date],
  );
  // Room above and below the line, so it never touches the edge of the pane.
  const pad = useMemo(() => {
    const values = points.map((p) => p.balance);
    return values.length ? (Math.max(...values) - Math.min(...values)) * 0.18 || 1 : 1;
  }, [points]);
  // One tick per month, on the first sampled day of that month.
  const monthTicks = useMemo(
    () =>
      line
        .filter((p, i) => i > 0 && p.date.slice(0, 7) !== line[i - 1].date.slice(0, 7))
        .map((p) => p.date),
    [line],
  );
  const day = (d: string) =>
    new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" }).format(new Date(d));
  return (
    <section aria-label={t("balance")} className="home-hero md:col-span-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          {onOwnerChange && household.members.length >= 2 && (
            <label className="hero-pill">
              <span className="sr-only">{tOwner("filter")}</span>
              <select
                value={owner}
                onChange={(e) => onOwnerChange(e.target.value)}
                className="max-w-36 border-0! bg-transparent! py-0 text-sm font-medium focus-visible:outline-2 focus-visible:outline-ring"
              >
                <option value="">{tOwner("everyone")}</option>
                {household.members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
                <option value="shared">{tOwner("shared")}</option>
              </select>
            </label>
          )}
          {/* Month arrows: the month's figures (budget, cash flow, structure, watchlist) follow; balance, goals and FIRE stay today's. */}
          {onMonthChange ? (
            <MonthNav
              value={month || monthKey(new Date())}
              onChange={(m) => onMonthChange(m === monthKey(new Date()) ? "" : m)}
            />
          ) : (
            <span className="hero-pill px-3.5 text-sm font-medium">{monthLabel}</span>
          )}
        </div>
      </div>

      {showBalance &&
        (q.isError ? (
          // A failed load says so and offers another try; "no bank yet" here would send people to connect one again.
          <div className="py-10">
            <p className="text-sm font-medium" role="alert">
              {tData("error")}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">{tData("errorHint")}</p>
            <button
              type="button"
              onClick={() => void q.refetch()}
              className="hero-pill mx-auto mt-4 px-4 text-sm font-medium"
            >
              {tData("retry")}
            </button>
          </div>
        ) : q.isLoading ? (
          <div className="mx-auto mt-8 mb-6 h-28 w-64 animate-pulse rounded-3xl bg-pane-clear" />
        ) : points.length === 0 ? (
          <p className="py-12 text-sm text-muted-foreground">{t("noBalance")}</p>
        ) : (
          <>
            <p className="mt-6 text-[15px] font-medium text-muted-foreground">
              {t("balance")} · {t("today")}
            </p>
            <p
              className="mt-1 text-[3.5rem] leading-none font-semibold tracking-tight tabular-nums sm:text-7xl"
              data-money
              data-figure
            >
              <bdi>{money(first)}</bdi>
            </p>
            {low && (
              <p
                className={`hero-pill mx-auto mt-4 w-fit px-3.5 text-sm font-medium ${low.balance < 0 ? "text-expense" : ""}`}
                data-money
              >
                {low.balance < 0 && <TriangleAlert className="size-4 shrink-0" aria-hidden />}
                <span>{t("heroLow", { amount: money(low.balance), date: day(low.date) })}</span>
              </p>
            )}
          </>
        ))}

      <div className="mt-7 flex justify-center gap-3 sm:gap-6">
        {/* Add opens the same choices as the + in the top bar: a transaction, a file, a bank, an account. */}
        <DropdownMenu>
          <DropdownMenuTrigger className="press group grid w-16 justify-items-center gap-2 rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring">
            <span className="hero-circle is-primary">
              <Plus className="size-[22px]" strokeWidth={2.4} aria-hidden />
            </span>
            <span className="text-[13px] font-medium">{t("heroAdd")}</span>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="center" className="min-w-56 bg-popover">
            <DropdownMenuItem onClick={() => router.push("/transactions?add=1")}>
              <Plus className="size-4" aria-hidden />
              {tShell("addTransaction")}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => router.push("/settings/data")}>
              <FileUp className="size-4" aria-hidden />
              {tTop("importFile")}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => router.push("/settings/bank")}>
              <Landmark className="size-4" aria-hidden />
              {tTop("connectBank")}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => router.push("/investments")}>
              <WalletCards className="size-4" aria-hidden />
              {tTop("addAccount")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <HeroAction
          label={t("heroReview")}
          href="/transactions?review=1"
          badge={review}
          icon={<Check className="size-5" strokeWidth={2.2} aria-hidden />}
        />
        <HeroAction
          label={t("heroSync")}
          href="/settings/bank?sync=1"
          icon={<RefreshCw className="size-5" strokeWidth={2.2} aria-hidden />}
        />
        <HeroAction
          label={t("customize")}
          onClick={onEdit}
          pressed={editing}
          icon={<SlidersHorizontal className="size-5" strokeWidth={2.2} aria-hidden />}
        />
      </div>

      {showBalance && points.length > 1 && (
        <Link
          href="/overview?tab=ahead"
          aria-label={t("open", { title: t("balance") })}
          className="hero-chart"
        >
          {/* The forecast as one line. A dotted rule marks today's balance, so "above or below where I am now" reads
              at a glance; months run along the bottom; where it ends is said in words above the line. */}
          <p className="flex items-baseline justify-between gap-3 px-5 pt-4 text-[13px] text-muted-foreground">
            <span>{t("heroAhead")}</span>
            <span data-money>
              {t("heroEnd", {
                amount: money(points.at(-1)!.balance),
                date: day(points.at(-1)!.date),
              })}
            </span>
          </p>
          <div
            className="h-40 sm:h-48"
            dir="ltr"
            role="img"
            aria-label={t("balanceChart", {
              from: money(first),
              to: money(points.at(-1)!.balance),
            })}
          >
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={line} margin={{ top: 12, right: 0, bottom: 4, left: 0 }}>
                <defs>
                  <linearGradient id="bal" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--accent-color)" stopOpacity={0.34} />
                    <stop offset="70%" stopColor="var(--accent-color)" stopOpacity={0.04} />
                    <stop offset="100%" stopColor="var(--accent-color)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis
                  dataKey="date"
                  ticks={monthTicks}
                  tickFormatter={(d: string) =>
                    new Intl.DateTimeFormat(locale, { month: "short" }).format(new Date(d))
                  }
                  tick={{ fontSize: 12, fill: "var(--muted-foreground)" }}
                  axisLine={false}
                  tickLine={false}
                  height={26}
                  padding={{ left: 20, right: 20 }}
                />
                <YAxis hide domain={[(min: number) => min - pad, (max: number) => max + pad]} />
                <ReferenceLine
                  y={first}
                  stroke="var(--muted-foreground)"
                  strokeOpacity={0.45}
                  strokeDasharray="2 6"
                  strokeLinecap="round"
                />
                <Tooltip
                  formatter={(v) => money(Number(v))}
                  labelFormatter={(l) => day(String(l))}
                  cursor={{ stroke: "var(--muted-foreground)", strokeOpacity: 0.35 }}
                  contentStyle={{
                    background: "var(--popover)",
                    border: "1px solid var(--border)",
                    borderRadius: 14,
                    color: "var(--foreground)",
                    boxShadow: "0 12px 30px -16px rgb(0 0 0 / 50%)",
                  }}
                />
                <Area
                  isAnimationActive={false}
                  type="monotone"
                  dataKey="balance"
                  name={t("balance")}
                  stroke="var(--accent-color)"
                  strokeWidth={2.5}
                  strokeLinecap="round"
                  fill="url(#bal)"
                  dot={false}
                  activeDot={{
                    r: 5,
                    strokeWidth: 3,
                    stroke: "var(--surface)",
                    fill: "var(--accent-color)",
                  }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Link>
      )}
    </section>
  );
}

function LatestTransactions({ data }: { data: HomePayload }) {
  const cat = useCategoryName();
  const t = useTranslations("board");
  const locale = useLocale();
  const rows = (data.recentTransactions ?? []).slice(0, 6);
  const fmt = (n: number, cur: string | null) =>
    new Intl.NumberFormat(locale, {
      style: "currency",
      currency: cur || "ILS",
      maximumFractionDigits: 2,
    }).format(n);
  return (
    <Tile title={t("latest")} href="/transactions">
      {rows.length === 0 ? (
        <p className="py-10 text-center text-sm text-muted-foreground">{t("noTransactions")}</p>
      ) : (
        <ul className="-mx-2 flex flex-col">
          {rows.map((r) => (
            <li key={r.id}>
              <Link
                href={`/transactions?search=${encodeURIComponent(r.description)}&month=${r.date.slice(0, 7)}`}
                className="flex min-h-14 items-center gap-3.5 rounded-2xl px-2 py-2 hover:bg-hover focus-visible:outline-2 focus-visible:outline-ring"
              >
                {/* A known merchant shows its real logo (bundled, never fetched); anything else its category's icon. */}
                {merchantMark(r.description).logo ? (
                  <MerchantMark name={r.description} size={44} />
                ) : (
                  <CategoryIcon
                    icon={r.categoryIcon}
                    color={r.categoryColor ?? "var(--muted-foreground)"}
                    size="lg"
                  />
                )}
                <span className="min-w-0 flex-1">
                  <span className="flex min-w-0 items-center gap-1.5">
                    <span className="truncate text-[15px] font-medium" title={r.description}>
                      {r.description}
                    </span>
                  </span>
                  <span className="block truncate text-[13px] text-muted-foreground">
                    {r.categoryName ? cat(r.categoryName) : t("uncategorized")}
                    {" · "}
                    {new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" }).format(
                      new Date(r.date),
                    )}
                  </span>
                </span>
                {/* Spending is plain; only money coming in takes a colour (and its plus sign). */}
                <bdi
                  data-money
                  className={`text-[15px] font-medium tabular-nums ${r.kind === "income" ? "text-status-on-track" : ""}`}
                >
                  {r.kind === "income" ? "+" : ""}
                  {fmt(
                    r.kind === "expense" ? -Math.abs(r.chargedAmount) : r.chargedAmount,
                    r.chargedCurrency,
                  )}
                </bdi>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Tile>
  );
}

function CashFlow({ data }: { data: HomePayload }) {
  const locale = useLocale();
  const t = useTranslations("board");
  const money = useMoney();
  const flow = data.cashFlow;
  const trend = data.historicalTrend ?? [];
  if (!flow) return <CardError label={t("cashFlow")} />;
  const saved = flow.income > 0 ? Math.round((flow.net / flow.income) * 100) : null;
  // Spending so far against the same days of last month, not against all of last month.
  const delta = data.thisMonth?.deltaVsLastMonth ?? null;
  return (
    <Tile title={t("cashFlow")} href="/overview?tab=period">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p
            className={`text-[1.75rem] leading-tight font-semibold tracking-tight tabular-nums ${flow.net >= 0 ? "text-status-on-track" : "text-expense"}`}
            data-money
          >
            <bdi>
              {flow.net >= 0 ? "+" : ""}
              {money(flow.net)}
            </bdi>
          </p>
          <p className="text-[13px] text-muted-foreground">{t("thisMonth")}</p>
        </div>
        {delta != null ? <Delta value={-delta} suffix={t("vsPrevious")} /> : null}
      </div>
      <dl className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-muted-foreground">
        {[
          [t("income"), money(flow.income)],
          [t("expenses"), money(flow.expenses)],
          [t("saved"), saved === null ? "—" : `${saved}%`],
        ].map(([k, v]) => (
          <div key={k} className="flex items-baseline gap-1.5">
            <dt>{k}</dt>
            <dd className="font-medium text-foreground tabular-nums">
              <bdi data-money>{v}</bdi>
            </dd>
          </div>
        ))}
      </dl>
      {trend.length > 1 && (
        <>
          <p className="mt-5 text-[13px] text-muted-foreground">{t("previousMonths")}</p>
          <div className="mt-1 h-28" dir="ltr" role="img" aria-label={t("spendTrend")}>
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={trend.slice(-6).map((m) => ({
                  ...m,
                  label: new Intl.DateTimeFormat(locale, { month: "short" }).format(
                    new Date(`${m.month.slice(0, 7)}-01T12:00:00`),
                  ),
                }))}
                margin={{ top: 4, right: 4, bottom: 0, left: 4 }}
              >
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(v) => money(Number(v))}
                  contentStyle={{
                    background: "var(--popover)",
                    border: "1px solid var(--border)",
                    borderRadius: 10,
                    color: "var(--foreground)",
                  }}
                  cursor={{ fill: "var(--hover)" }}
                />
                <Bar
                  isAnimationActive={!motionReduced()}
                  dataKey="total"
                  name={t("expenses")}
                  radius={[7, 7, 7, 7]}
                  maxBarSize={14}
                  fill="var(--accent-color)"
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </>
      )}
    </Tile>
  );
}

function ExpensesStructure({ data }: { data: HomePayload }) {
  const cat = useCategoryName();
  const t = useTranslations("board");
  const money = useMoney();
  const rows = (data.categorySnapshot ?? [])
    .filter((c) => c.spent > 0)
    .sort((a, b) => b.spent - a.spent);
  const total = rows.reduce((s, c) => s + c.spent, 0);
  return (
    <Tile title={t("structure")} href="/budget">
      {rows.length === 0 ? (
        <p className="py-10 text-center text-sm text-muted-foreground">{t("noSpend")}</p>
      ) : (
        <>
          <div className="relative mx-auto h-48 w-48">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={rows.map((c, i) => ({
                    ...c,
                    name: cat(c.name),
                    fill: c.color || PALETTE[i % PALETTE.length],
                  }))}
                  dataKey="spent"
                  nameKey="name"
                  innerRadius="66%"
                  outerRadius="100%"
                  paddingAngle={2}
                  stroke="none"
                  isAnimationActive={false}
                />
                <Tooltip
                  formatter={(v) => money(Number(v))}
                  contentStyle={{
                    background: "var(--popover)",
                    border: "1px solid var(--border)",
                    borderRadius: 10,
                    color: "var(--foreground)",
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 grid place-content-center text-center">
              <span className="text-xs text-muted-foreground">{t("total")}</span>
              <bdi data-money className="text-lg font-semibold tabular-nums">
                {money(total)}
              </bdi>
            </div>
          </div>
          <ul className="mt-4 grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
            {rows.slice(0, 6).map((c, i) => (
              <li key={c.categoryId} className="flex min-w-0 items-center gap-1.5">
                <span
                  className="size-2 shrink-0 rounded-full"
                  style={{ background: c.color || PALETTE[i % PALETTE.length] }}
                  aria-hidden
                />
                <span className="truncate" title={cat(c.name)}>
                  {cat(c.name)}
                </span>
                <span className="ms-auto tabular-nums text-muted-foreground">
                  {Math.round((c.spent / total) * 100)}%
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </Tile>
  );
}

function FireProgress() {
  const t = useTranslations("board");
  const money = useMoney();
  const q = useQuery({ queryKey: ["fi"], queryFn: getFi });
  if (q.isError) return <CardError label={t("fire")} />;
  if (!q.data) return <CardSkeleton label={t("fire")} height={240} />;
  const { netWorth, monthlyIncome, monthlyExpenses } = q.data;
  const target = fiNumber(monthlyExpenses * 12, 0.04);
  const pct = target > 0 ? Math.max(0, Math.min(100, (netWorth / target) * 100)) : 0;
  const years =
    target > 0 ? yearsToTarget(netWorth, monthlyIncome - monthlyExpenses, 0.04, target) : null;
  const r = 52,
    c = 2 * Math.PI * r;
  return (
    <Tile title={t("fire")} href="/fi">
      {monthlyExpenses <= 0 ? (
        <p className="py-10 text-center text-sm text-muted-foreground">{t("noFire")}</p>
      ) : (
        <div className="flex flex-1 flex-wrap items-center gap-5">
          <div className="relative size-32 shrink-0">
            <svg viewBox="0 0 120 120" className="size-full -rotate-90" aria-hidden>
              <circle cx="60" cy="60" r={r} fill="none" stroke="var(--muted)" strokeWidth="10" />
              <circle
                cx="60"
                cy="60"
                r={r}
                fill="none"
                stroke="var(--chart-1)"
                strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray={`${(pct / 100) * c} ${c}`}
              />
            </svg>
            <div className="absolute inset-0 grid place-content-center text-center">
              <bdi className="text-2xl font-semibold tabular-nums">{pct.toFixed(1)}%</bdi>
              <span className="text-[11px] uppercase text-muted-foreground">{t("toFire")}</span>
            </div>
          </div>
          <dl className="min-w-40 flex-1 space-y-2 text-sm">
            <div>
              <dt className="flex items-center gap-1 text-[11px] uppercase text-primary">
                <Flame className="size-3" aria-hidden />
                {t("timeToFire")}
              </dt>
              <dd className="font-semibold">
                {years === null ? t("notOnTrack") : t("years", { n: Math.ceil(years) })}
              </dd>
            </div>
            <div className="flex justify-between gap-2 border-t border-border pt-2">
              <dt className="text-muted-foreground">{t("netWorth")}</dt>
              <dd data-money>
                <bdi>{money(netWorth)}</bdi>
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-muted-foreground">{t("fireNumber")}</dt>
              <dd data-money>
                <bdi>{money(target)}</bdi>
              </dd>
            </div>
          </dl>
        </div>
      )}
    </Tile>
  );
}

function CategoriesWatchlist({ data }: { data: HomePayload }) {
  const cat = useCategoryName();
  const t = useTranslations("board");
  const money = useMoney();
  const rows = (data.categories ?? []).slice(0, 6);
  return (
    <Tile title={t("watchlist")} href="/budget" className="@container lg:col-span-2">
      {rows.length === 0 ? (
        <p className="py-10 text-center text-sm text-muted-foreground">{t("noSpend")}</p>
      ) : (
        <ul className="-mx-2 grid gap-x-6 @2xl:grid-cols-2">
          {rows.map((c) => (
            <li key={c.categoryId}>
              <Link
                href={`/transactions?category=${c.categoryId}`}
                className="flex min-h-11 items-center gap-3 rounded-lg px-2 hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring"
              >
                <span
                  className="size-3 shrink-0 rounded-full"
                  style={{ background: c.color }}
                  aria-hidden
                />
                <span className="min-w-0 flex-1 truncate text-sm" title={cat(c.name)}>
                  {cat(c.name)}
                </span>
                <Sparkline
                  values={c.trend}
                  color={c.color}
                  label={t("trendOf", { name: cat(c.name) })}
                  className="h-6 w-16"
                />
                <bdi
                  data-money
                  className="w-24 text-end text-sm font-semibold tabular-nums text-expense"
                >
                  {money(-c.spent)}
                </bdi>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Tile>
  );
}

function RecurringPayments() {
  const t = useTranslations("board");
  const money = useMoney();
  const locale = useLocale();
  const q = useQuery({ queryKey: ["insights"], queryFn: getInsights });
  const today = israelToday();
  const items = useMemo(
    () =>
      (q.data?.series ?? [])
        .filter((s) => s.status === "suggested")
        .map((s) => {
          const next = new Date(s.lastDate);
          while (utcDay(next) < today) next.setDate(next.getDate() + CADENCE_DAYS[s.cadence]);
          return { ...s, next: utcDay(next) };
        })
        .sort((a, b) => a.next.localeCompare(b.next)),
    [q.data, today],
  );
  if (q.isError) return <CardError label={t("recurring")} />;
  if (!q.data) return <CardSkeleton label={t("recurring")} height={240} />;
  const monthly = items.reduce((s, x) => s + x.expectedAmount * PER_MONTH[x.cadence], 0);
  return (
    <Tile title={t("recurring")} href="/recurring">
      {items.length === 0 ? (
        <p className="py-10 text-center text-sm text-muted-foreground">{t("noRecurring")}</p>
      ) : (
        <>
          <p className="text-2xl font-semibold tabular-nums" data-money>
            <bdi>{money(monthly)}</bdi>
          </p>
          <p className="text-xs text-muted-foreground">
            {t("activePerMonth", { n: items.length })}
          </p>
          <p className="mt-4 text-[11px] uppercase text-muted-foreground">{t("upcoming")}</p>
          <ul className="mt-1">
            {items.slice(0, 5).map((s) => (
              <li
                key={`${s.merchant}|${s.account}|${s.cadence}`}
                className="flex min-h-10 items-center gap-3 text-sm"
              >
                <Repeat className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                {/* The date sits under the name, so a narrow tile keeps the name whole. */}
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium" title={s.merchant}>
                    {s.merchant}
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    {new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" }).format(
                      new Date(s.next),
                    )}
                  </span>
                </span>
                <bdi data-money className="w-20 text-end font-semibold tabular-nums">
                  {money(s.expectedAmount)}
                </bdi>
              </li>
            ))}
          </ul>
        </>
      )}
    </Tile>
  );
}

/** Who spent what this month, per household member; each opens that member's transactions. */
function WhoSpent() {
  const t = useTranslations("board");
  const tTags = useTranslations("tags");
  const money = useMoney();
  const { household } = useHousehold();
  const month = israelToday().slice(0, 7);
  const from = `${month}-01`;
  const to = monthDate(Number(month.slice(0, 4)), Number(month.slice(5)), 31);
  const q = useQuery({ queryKey: ["owners", from, to], queryFn: () => getOwners(from, to) });
  if (q.isError) return <CardError label={t("whoSpent")} />;
  if (!q.data) return <CardSkeleton label={t("whoSpent")} height={200} />;
  const rows = [
    ...household.members.map((m) => ({ id: m.id, name: m.name })),
    { id: SHARED, name: tTags("shared") },
  ]
    .map((r) => ({ ...r, spent: q.data.summary.byOwner[r.id] ?? 0 }))
    .filter((r) => r.spent > 0);
  const max = Math.max(1, ...rows.map((r) => r.spent));
  return (
    <Tile title={t("whoSpent")} href="/transactions">
      {rows.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">{t("noSpend")}</p>
      ) : (
        <ul className="space-y-3">
          {rows.map((r) => (
            <li key={r.id}>
              <Link
                href={`/transactions?owner=${encodeURIComponent(r.id)}`}
                className="block rounded-lg p-1 hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring"
              >
                <span className="mb-1 flex justify-between gap-2 text-sm">
                  <span className="font-medium">{r.name}</span>
                  <bdi className="font-semibold tabular-nums" data-money>
                    {money(r.spent)}
                  </bdi>
                </span>
                <span className="block h-2 overflow-hidden rounded-full bg-muted" aria-hidden>
                  <span
                    className="block h-full rounded-full bg-[var(--chart-1)]"
                    style={{ width: `${(r.spent / max) * 100}%` }}
                  />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {q.data.summary.settlements.length > 0 && (
        <p className="mt-3 text-xs text-muted-foreground">
          {q.data.summary.settlements
            .map((x) =>
              tTags("settlement", {
                from:
                  x.from === SHARED
                    ? tTags("shared")
                    : (household.members.find((m) => m.id === x.from)?.name ?? ""),
                to:
                  x.to === SHARED
                    ? tTags("shared")
                    : (household.members.find((m) => m.id === x.to)?.name ?? ""),
                amount: money(x.amount),
              }),
            )
            .join(" · ")}
        </p>
      )}
    </Tile>
  );
}

/** Credit utilization: card balances against limits the person enters once (banks don't send them). */
function CreditUtilization() {
  const t = useTranslations("board");
  const tBanks = useTranslations("banks");
  const money = useMoney();
  const qc = useQueryClient();
  const assets = useQuery({ queryKey: ["assets"], queryFn: getAssets });
  const pref = useQuery({
    queryKey: ["preference", "card-limits"],
    queryFn: () => loadPreference("card-limits"),
  });
  const [editing, setEditing] = useState<string | null>(null);
  const tCommon = useTranslations("common");
  if (assets.isError) return <CardError label={t("credit")} />;
  if (!assets.data || !pref.isFetched) return <CardSkeleton label={t("credit")} height={200} />;
  const cards = assets.data.assets
    .filter((a) => a.isLiability && a.type === "credit")
    .map((a) => ({ name: a.name, label: accountLabel(a, tBanks), owed: a.valueIls ?? 0 }));
  const limits = parseLimits(pref.data);
  const u = creditUtilization(cards, limits);
  const save = (name: string, value: number) => {
    const next = { ...limits, [name]: value };
    if (!(value > 0)) delete next[name];
    qc.setQueryData(["preference", "card-limits"], next);
    void storePreference("card-limits", next).catch(() => toast.error(t("saveFailed")));
    setEditing(null);
  };
  const tone = (used: number) =>
    used > 0.7 ? "bg-expense" : used > 0.3 ? "bg-[var(--status-heads-up)]" : "bg-status-on-track";
  return (
    <Tile title={t("credit")} href="/accounts">
      {cards.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">{t("noCards")}</p>
      ) : (
        <>
          {u.used != null && (
            <>
              <p className="flex items-baseline gap-2">
                <bdi className="text-2xl font-semibold tabular-nums">
                  {Math.round(u.used * 100)}%
                </bdi>
                <span className="text-xs text-muted-foreground">{t("utilized")}</span>
                <bdi className="ms-auto text-xs text-muted-foreground tabular-nums" data-money>
                  {money(u.owed)} / {money(u.limit)}
                </bdi>
              </p>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted" aria-hidden>
                <div
                  className={`h-full rounded-full ${tone(u.used)}`}
                  style={{ width: `${Math.min(100, u.used * 100)}%` }}
                />
              </div>
            </>
          )}
          <ul className="mt-3 space-y-2.5">
            {u.rows.map((r) => (
              <li key={r.name} className="text-sm">
                <div className="flex items-center gap-2">
                  <span className="min-w-0 flex-1 truncate font-medium" title={r.label}>
                    {r.label}
                  </span>
                  {editing === r.name ? (
                    <form
                      className="flex items-center gap-1"
                      onKeyDown={(e) => {
                        if (e.key === "Escape") setEditing(null);
                      }}
                      onSubmit={(e) => {
                        e.preventDefault();
                        save(r.name, Number(new FormData(e.currentTarget).get("limit")));
                      }}
                    >
                      <input
                        name="limit"
                        type="number"
                        inputMode="decimal"
                        min="0"
                        step="100"
                        defaultValue={r.limit ?? ""}
                        aria-label={t("limitFor", { name: r.label })}
                        className="h-11 w-24 rounded-md border border-border bg-background px-2 text-sm tabular-nums focus-visible:outline-2 focus-visible:outline-ring"
                      />
                      <button
                        type="submit"
                        className="h-11 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground focus-visible:outline-2 focus-visible:outline-ring"
                      >
                        {t("saveLimit")}
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditing(null)}
                        className="h-11 rounded-md px-2 text-xs text-muted-foreground hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring"
                      >
                        {tCommon("cancel")}
                      </button>
                    </form>
                  ) : r.limit ? (
                    <button
                      type="button"
                      onClick={() => setEditing(r.name)}
                      aria-label={t("editLimit", { name: r.label })}
                      className="rounded-md px-1 text-xs tabular-nums text-muted-foreground hover:underline focus-visible:outline-2 focus-visible:outline-ring"
                    >
                      <bdi>
                        {money(r.owed)} / {money(r.limit)}
                      </bdi>{" "}
                      · <bdi>{Math.round((r.used ?? 0) * 100)}%</bdi>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setEditing(r.name)}
                      className="rounded-md px-1.5 py-0.5 text-xs font-medium text-primary hover:bg-primary/10 focus-visible:outline-2 focus-visible:outline-ring"
                    >
                      {t("setLimit")}
                    </button>
                  )}
                </div>
                {r.used != null && (
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
                    <div
                      className={`h-full rounded-full ${tone(r.used)}`}
                      style={{ width: `${Math.min(100, r.used * 100)}%` }}
                    />
                  </div>
                )}
              </li>
            ))}
          </ul>
          {u.missing > 0 && <p className="mt-3 text-xs text-muted-foreground">{t("limitsHint")}</p>}
        </>
      )}
    </Tile>
  );
}

/** The yearly total the savings checks found, and the biggest two, linking to the full list. */
function MoneyOnTableTile() {
  const t = useTranslations("moneyOnTable");
  const locale = useLocale();
  const table = useMoneyOnTable();
  if (table === "error") return <CardError label={t("title")} />;
  if (table === "loading") return <CardSkeleton label={t("title")} height={200} />;
  return (
    <Tile title={t("title")} href="/optimizations">
      <p className="text-3xl font-semibold tabular-nums">
        {shekels(table.total, locale)}
        <span className="ms-2 text-sm font-normal text-muted-foreground">{t("perYear")}</span>
      </p>
      {table.saved > 0 && (
        <p className="mt-1 text-sm text-status-on-track">
          {t("saved", { amount: shekels(table.saved, locale) })}
        </p>
      )}
      {table.items.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">{t("empty")}</p>
      ) : (
        <ul className="mt-3 space-y-2 text-sm">
          {table.items.slice(0, 3).map((i) => (
            <li key={i.key} className="flex items-baseline justify-between gap-3">
              <span className="min-w-0 truncate">
                {t(`${i.kind}.title`, { name: i.name ?? "" })}
              </span>
              <span className="shrink-0 tabular-nums font-medium">
                {i.yearly == null ? t("unknown") : shekels(i.yearly, locale)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Tile>
  );
}

/** This month's spending against the budget, with the month's pace marked on the bar. */
function BudgetTile({ data }: { data: HomePayload }) {
  const t = useTranslations("board");
  const locale = useLocale();
  const m = data.thisMonth;
  if (!m) return null;
  const used = m.budget > 0 ? m.spent / m.budget : null;
  const over = used != null && used > 1;
  return (
    <Tile title={t("budgetTile")} href="/budget">
      {used != null ? (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
          {/* How much of the budget is gone, as one proportion; the sentence beside it says the same in words. */}
          <div className="relative size-24 shrink-0" aria-hidden>
            <svg viewBox="0 0 100 100" className="size-full -rotate-90">
              <circle cx="50" cy="50" r="42" fill="none" stroke="var(--hover)" strokeWidth="10" />
              <circle
                cx="50"
                cy="50"
                r="42"
                fill="none"
                stroke={over ? "var(--expense)" : "var(--accent-color)"}
                strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray={`${Math.min(1, used) * 263.9} 263.9`}
              />
            </svg>
            <span className="absolute inset-0 grid place-items-center text-xl font-semibold tabular-nums">
              {Math.round(used * 100)}%
            </span>
          </div>
          <div className="min-w-0">
            <p
              className="text-[1.75rem] leading-tight font-semibold tracking-tight tabular-nums"
              data-money
              data-figure
            >
              <bdi>{shekels(Math.round(m.spent), locale)}</bdi>
            </p>
            <p className="text-[13px] text-muted-foreground" data-money>
              {t("ofBudget", { amount: shekels(Math.round(m.budget), locale) })}
            </p>
            <p className={`mt-1.5 text-[13px] ${over ? "text-expense" : "text-muted-foreground"}`}>
              {over
                ? t("budgetOver", { amount: shekels(Math.round(m.spent - m.budget), locale) })
                : t("budgetPace", {
                    used: Math.round(used * 100),
                    month: Math.round(m.timeElapsedPercent),
                  })}
            </p>
          </div>
        </div>
      ) : (
        <>
          <p
            className="text-[1.75rem] leading-tight font-semibold tracking-tight tabular-nums"
            data-money
            data-figure
          >
            <bdi>{shekels(Math.round(m.spent), locale)}</bdi>
          </p>
          <p className="mt-2 text-sm text-muted-foreground">{t("noBudget")}</p>
        </>
      )}
    </Tile>
  );
}

/** What waits for a look: uncategorized, unsure and flagged transactions, each a link to the review list. */
function AttentionTile({ data }: { data: HomePayload }) {
  const t = useTranslations("board");
  const th = useTranslations("home");
  const a = data.needsAttention;
  if (!a) return null;
  const rows = [
    { label: th("needsAttentionUncategorized"), n: a.uncategorized },
    { label: th("needsAttentionLowConfidence"), n: a.lowConfidence },
    { label: th("needsAttentionFlagged"), n: a.flagged },
  ];
  const total = a.uncategorized + a.lowConfidence + a.flagged;
  return (
    <Tile title={th("needsAttention")} href="/transactions?review=1">
      {total === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">{t("allReviewed")}</p>
      ) : (
        <ul className="divide-y divide-border">
          {rows.map((r) => (
            <li key={r.label}>
              <Link
                href="/transactions?review=1"
                className="flex min-h-11 items-center gap-3 text-sm hover:text-primary focus-visible:outline-2 focus-visible:outline-ring"
              >
                <span className="flex-1">{r.label}</span>
                <span
                  className={`min-w-7 rounded-full px-2 py-0.5 text-center text-xs font-semibold tabular-nums ${r.n ? "bg-primary/12 text-primary" : "bg-muted text-muted-foreground"}`}
                >
                  {r.n}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Tile>
  );
}

/** Savings goals, closest to done first, each with its bar. */
function GoalsTile() {
  const t = useTranslations("board");
  const locale = useLocale();
  const { data } = useQuery({ queryKey: ["plan"], queryFn: getPlan });
  if (!data) return <CardSkeleton label={t("goals")} height={200} />;
  const goals = [...data.goals]
    .sort((a, b) => b.savedAmount / b.targetAmount - a.savedAmount / a.targetAmount)
    .slice(0, 4);
  return (
    <Tile title={t("goals")} href="/journey">
      {goals.length === 0 ? (
        <Link
          href="/journey"
          className="block py-6 text-center text-sm text-primary hover:underline"
        >
          {t("noGoals")}
        </Link>
      ) : (
        <ul className="space-y-3">
          {goals.map((g) => {
            const p = Math.min(1, g.savedAmount / g.targetAmount);
            return (
              <li key={g.id}>
                <div className="flex items-baseline gap-2 text-sm">
                  <span className="min-w-0 flex-1 truncate font-medium" title={g.name}>
                    {g.name}
                  </span>
                  <span className="text-xs tabular-nums text-muted-foreground">
                    {Math.round(p * 100)}%
                  </span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
                  <div
                    className={`h-full rounded-full ${p >= 1 ? "bg-status-on-track" : "bg-primary"}`}
                    style={{ width: `${p * 100}%` }}
                  />
                </div>
                <p className="mt-1 text-xs tabular-nums text-muted-foreground" data-money>
                  {shekels(Math.round(g.savedAmount), locale)} /{" "}
                  {shekels(Math.round(g.targetAmount), locale)}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </Tile>
  );
}

type TileId = HomeTileId;

/** The home dashboard: one grid of tiles. "Customize" hides or shows tiles, saved per profile. */
export function DashboardBoard({
  data,
  isLoading,
  isError,
  owner = "",
  onOwnerChange,
  month: shownMonth = "",
  onMonthChange,
}: {
  data: HomePayload | undefined;
  isLoading: boolean;
  isError: boolean;
  owner?: string;
  onOwnerChange?: (owner: string) => void;
  month?: string;
  onMonthChange?: (month: string) => void;
}) {
  const tMot = useTranslations("moneyOnTable");
  const t = useTranslations("board");
  const qc = useQueryClient();
  const month = new Intl.DateTimeFormat(useLocale(), {
    month: "long",
    year: "numeric",
    timeZone: "Asia/Jerusalem",
  }).format(new Date());
  const [editing, setEditing] = useState(false);
  const { household } = useHousehold();
  const pref = useQuery({
    queryKey: ["preference", "home-board"],
    queryFn: () => loadPreference("home-board"),
  });
  const prefs = (pref.data ?? {}) as HomeBoardPrefs;
  const hidden = hiddenHomeTiles(prefs);
  const order = homeTileOrder(prefs);
  const savePrefs = (patch: Partial<HomeBoardPrefs>) => {
    const next = { ...prefs, ...patch };
    qc.setQueryData(["preference", "home-board"], next);
    void storePreference("home-board", next).catch(() => toast.error(t("saveFailed")));
  };
  const toggle = (id: TileId, show: boolean) => {
    savePrefs({ hidden: show ? hidden.filter((x) => x !== id) : [...hidden, id] });
  };
  const moveTile = (id: TileId, delta: -1 | 1) => {
    const index = order.indexOf(id);
    const nextIndex = index + delta;
    if (index < 0 || nextIndex < 0 || nextIndex >= order.length) return;
    const next = [...order];
    [next[index], next[nextIndex]] = [next[nextIndex], next[index]];
    savePrefs({ order: next });
  };
  const setTileWidth = (id: TileId, width: HomeTileWidth) => {
    savePrefs({
      width: { ...((prefs.width as Record<string, unknown> | undefined) ?? {}), [id]: width },
    });
  };
  const widthClass = (width: HomeTileWidth) =>
    width === "full"
      ? "col-span-full"
      : width === "wide"
        ? "col-span-1 md:col-span-2"
        : "col-span-1";
  const homeTile = (render: (d: HomePayload) => React.ReactNode, label: string) =>
    isError ? (
      <CardError label={label} />
    ) : isLoading || !data ? (
      <CardSkeleton label={label} height={240} />
    ) : (
      render(data)
    );
  const tiles: Record<TileId, { label: string; node: React.ReactNode }> = {
    // Drawn by the hero at the top of the board; listed here so it can still be hidden from "Customize".
    balance: { label: t("balance"), node: null },
    map: { label: t("mapTile"), node: <MoneyBoard /> },
    savings: { label: tMot("title"), node: <MoneyOnTableTile /> },
    budget: {
      label: t("budgetTile"),
      node: homeTile((d) => <BudgetTile data={d} />, t("budgetTile")),
    },
    latest: {
      label: t("latest"),
      node: homeTile((d) => <LatestTransactions data={d} />, t("latest")),
    },
    cashFlow: { label: t("cashFlow"), node: homeTile((d) => <CashFlow data={d} />, t("cashFlow")) },
    structure: {
      label: t("structure"),
      node: homeTile((d) => <ExpensesStructure data={d} />, t("structure")),
    },
    fire: { label: t("fire"), node: <FireProgress /> },
    watchlist: {
      label: t("watchlist"),
      node: homeTile((d) => <CategoriesWatchlist data={d} />, t("watchlist")),
    },
    recurring: { label: t("recurring"), node: <RecurringPayments /> },
    attention: {
      label: t("attention"),
      node: homeTile((d) => <AttentionTile data={d} />, t("attention")),
    },
    goals: { label: t("goals"), node: <GoalsTile /> },
    credit: { label: t("credit"), node: <CreditUtilization /> },
    members: { label: t("whoSpent"), node: <WhoSpent /> },
  };
  return (
    <div className="space-y-4">
      {editing && (
        <fieldset id="board-customize" className="rounded-2xl border border-border bg-card p-4">
          <legend className="px-1 text-sm font-semibold">{t("customizeTitle")}</legend>
          <div className="mt-1 space-y-2">
            {order
              .filter((id) => id !== "members" || household.members.length >= 2)
              .map((id, index) => (
                <div key={id} className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex min-h-10 min-w-40 flex-1 cursor-pointer items-center gap-2 rounded-lg border border-border px-3 text-sm has-checked:border-primary has-checked:bg-primary/10 has-focus-visible:outline-2 has-focus-visible:outline-ring">
                    <input
                      type="checkbox"
                      className="size-4 accent-[var(--primary)]"
                      checked={!hidden.includes(id)}
                      onChange={(e) => toggle(id, e.target.checked)}
                    />
                    {tiles[id].label}
                  </label>
                  <Button
                    variant="outline"
                    size="icon"
                    aria-label={t("moveUp")}
                    disabled={index === 0}
                    onClick={() => moveTile(id, -1)}
                  >
                    <ArrowUp className="size-4" aria-hidden />
                  </Button>
                  <Button
                    variant="outline"
                    size="icon"
                    aria-label={t("moveDown")}
                    disabled={index === order.length - 1}
                    onClick={() => moveTile(id, 1)}
                  >
                    <ArrowDown className="size-4" aria-hidden />
                  </Button>
                  <select
                    aria-label={t("width")}
                    className="min-h-10 rounded-lg border border-border bg-card px-2 text-sm"
                    value={homeTileWidth(prefs, id)}
                    onChange={(event) => setTileWidth(id, event.target.value as HomeTileWidth)}
                  >
                    <option value="normal">{t("widthNormal")}</option>
                    <option value="wide">{t("widthWide")}</option>
                    <option value="full">{t("widthFull")}</option>
                  </select>
                </div>
              ))}
          </div>
        </fieldset>
      )}
      {/* Dense packing: a wide tile never leaves a hole beside it. */}
      <div className="grid grid-flow-row-dense gap-4 md:grid-cols-2 lg:grid-cols-3">
        <HomeHero
          showBalance={!hidden.includes("balance")}
          owner={owner}
          onOwnerChange={onOwnerChange}
          month={shownMonth}
          onMonthChange={onMonthChange}
          monthLabel={month}
          editing={editing}
          onEdit={() => setEditing(!editing)}
          review={data?.needsAttention?.flagged ?? 0}
        />
        {order
          .filter(
            (id) =>
              id !== "balance" &&
              !hidden.includes(id) &&
              (id !== "members" || household.members.length >= 2),
          )
          .map((id) => (
            <div key={id} className={widthClass(homeTileWidth(prefs, id))}>
              {tiles[id].node}
            </div>
          ))}
      </div>
    </div>
  );
}
