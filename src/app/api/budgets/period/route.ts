import { handle } from "@/server/lib/api-error";
import { NextResponse } from "next/server";
import { getPlan } from "@/server/db/queries/plan";
import {
  budgetHistory,
  ensureBudgetPeriod,
  ensureBudgetPeriodsAhead,
  getPeriodBudget,
  getStoredBudgetPeriod,
  setBudgetLineGoal,
  setRolloverRule,
} from "@/server/db/queries/budget-periods";
import {
  budgetMonthByKey,
  budgetMonthRange,
  budgetScheduleOf,
  budgetSchedulePeriod,
  isRolloverRule,
} from "@/lib/finance-period";
import { israelToday } from "@/server/lib/date-utils";
import { getWorkspaceIdFromRequest } from "@/server/lib/workspace-context";

export const dynamic = "force-dynamic";

/** The household month, its effective budgets and the last months. */
export const GET = handle("budgets/period", async (request: Request) => {
  const workspaceId = getWorkspaceIdFromRequest(request);
  const params = new URL(request.url).searchParams;
  const plan = getPlan(workspaceId);
  const startDay = plan.monthStartDay;
  const schedule = budgetScheduleOf(plan);
  const today = israelToday();
  const month = params.get("month");
  const months = Math.min(Math.max(Math.trunc(Number(params.get("months") ?? "6")) || 6, 1), 12);
  const ahead = Math.min(Math.max(Math.trunc(Number(params.get("ahead") ?? "0")) || 0, 0), 12);
  if (month && !/^(?:\d{4}-\d{2}|[WBS]:[\w:-]+)$/.test(month)) {
    return NextResponse.json({ error: "invalid month" }, { status: 400 });
  }
  const range = month
    ? (getStoredBudgetPeriod(workspaceId, month) ??
      (schedule.kind === "monthly" ? budgetMonthByKey(startDay, month) : null))
    : schedule.kind === "monthly"
      ? budgetMonthRange(startDay, today)
      : budgetSchedulePeriod(schedule, today);
  if (!range) return NextResponse.json({ error: "unknown period" }, { status: 404 });
  if (ahead > 0) ensureBudgetPeriodsAhead(workspaceId, schedule, today, ahead, startDay);
  const { lines, view } = getPeriodBudget(workspaceId, range, startDay, schedule);
  return NextResponse.json({
    view,
    lines,
    schedule,
    history: budgetHistory(workspaceId, startDay, today, months, schedule),
  });
});

/** Body: { categoryId, rollover } — how a category's leftover follows into the next month. */
export const PATCH = handle("budgets/period", async (request: Request) => {
  const workspaceId = getWorkspaceIdFromRequest(request);
  const body = (await request.json().catch(() => null)) as {
    categoryId?: unknown;
    rollover?: unknown;
    goalAmount?: unknown;
    goalDue?: unknown;
    period?: unknown;
  } | null;
  const categoryId = Number(body?.categoryId);
  if (!Number.isSafeInteger(categoryId) || categoryId <= 0) {
    return NextResponse.json({ error: "categoryId is required" }, { status: 400 });
  }
  if (body && ("goalAmount" in body || "goalDue" in body)) {
    const amount = body.goalAmount == null ? null : Number(body.goalAmount);
    const due = body.goalDue == null ? null : String(body.goalDue);
    if (amount != null && (!Number.isFinite(amount) || amount < 0))
      return NextResponse.json({ error: "goalAmount must be positive" }, { status: 400 });
    if (due != null && !/^\d{4}-\d{2}-\d{2}$/.test(due))
      return NextResponse.json({ error: "goalDue must be YYYY-MM-DD" }, { status: 400 });
    const plan = getPlan(workspaceId);
    const schedule = budgetScheduleOf(plan);
    const range =
      typeof body.period === "string"
        ? getStoredBudgetPeriod(workspaceId, body.period)
        : budgetSchedulePeriod(schedule, israelToday());
    if (!range) return NextResponse.json({ error: "unknown period" }, { status: 404 });
    ensureBudgetPeriod(workspaceId, range, plan.monthStartDay, schedule);
    return setBudgetLineGoal(workspaceId, range.key, categoryId, amount, due)
      ? NextResponse.json({ success: true })
      : NextResponse.json({ error: "not found" }, { status: 404 });
  }
  if (!isRolloverRule(body?.rollover)) {
    return NextResponse.json({ error: "rollover is required" }, { status: 400 });
  }
  return setRolloverRule(workspaceId, categoryId, body.rollover)
    ? NextResponse.json({ success: true })
    : NextResponse.json({ error: "not found" }, { status: 404 });
});
