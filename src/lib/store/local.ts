import { promises as fs } from "fs";
import path from "path";
import type {
  AppDatabase,
  DashboardSummary,
  Month,
  MonthItem,
  NotificationPrefs,
  Payment,
  ProjectionPlanRecord,
  PushSubscriptionRecord,
} from "@/lib/types";
import { monthLabel, recalculateMonthTotals } from "@/lib/money";
import { collectPaymentAlerts } from "@/lib/pet";
import {
  currentYearMonth,
  debtKey,
  emptyProjectionPlan,
  nextYearMonth,
  projectNextMonth,
  type HistorySpend,
  type ProjectionPlan,
} from "@/lib/projection";
import { cardSpendAmount, type CardGoalPoint, type CardSpendPoint } from "@/lib/card-comparison";
import { isSettledMarker, remainingTotalDebt } from "@/lib/debt-balance";
import { missingCarriedItems, missingSettledItems, monthItemFromProjection, rollingDebtPatches, sourceForProjection } from "@/lib/month-rollover";
import { uid } from "@/lib/id";

/** En Vercel el FS de la función es read-only; usar /tmp (efímero). */
function resolveDataDir() {
  if (process.env.VERCEL === "1" || process.env.AWS_LAMBDA_FUNCTION_NAME) {
    return path.join("/tmp", "debtia-data");
  }
  return path.join(process.cwd(), "data");
}

const DATA_DIR = resolveDataDir();
const DB_PATH = path.join(DATA_DIR, "db.json");


const LOCAL_USER_ID = "local-user";

function emptyDb(): AppDatabase {
  return {
    profiles: [{ id: LOCAL_USER_ID, email: "mauri@local", display_name: "Mauri" }],
    notification_prefs: [{
      user_id: LOCAL_USER_ID,
      email_enabled: true,
      push_enabled: true,
      remind_days: [3, 1, 0],
      weekly_unpaid_reminder: true,
    }],
    debts: [],
    months: [],
    month_items: [],
    month_earnings: [],
    month_debt_skips: [],
    payments: [],
    push_subscriptions: [],
    projection_plans: [],
    notification_log: [],
  };
}

async function ensureDb(): Promise<AppDatabase> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    const raw = await fs.readFile(DB_PATH, "utf8");
    const db = JSON.parse(raw) as AppDatabase;
    if (!Array.isArray(db.projection_plans)) db.projection_plans = [];
    if (!Array.isArray(db.month_earnings)) db.month_earnings = [];
    if (!Array.isArray(db.month_debt_skips)) db.month_debt_skips = [];
    return db;
  } catch {
    const db = emptyDb();
    await fs.writeFile(DB_PATH, JSON.stringify(db, null, 2), "utf8");
    return db;
  }
}

async function saveDb(db: AppDatabase): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(DB_PATH, JSON.stringify(db, null, 2), "utf8");
}

function getOrCreateMonth(db: AppDatabase, year: number, month: number): Month {
  let m = db.months.find((x) => x.year === year && x.month === month);
  if (!m) {
    m = {
      id: uid(),
      user_id: LOCAL_USER_ID,
      year,
      month,
      salary: 0,
      spent: 0,
      still_to_pay: 0,
      net_total: 0,
      notes: null,
    };
    db.months.push(m);
  }
  return m;
}

function refreshMonth(db: AppDatabase, monthId: string) {
  const month = db.months.find((m) => m.id === monthId);
  if (!month) return;
  const items = db.month_items.filter((i) => i.month_id === monthId);
  const totals = recalculateMonthTotals(month.salary, items);
  month.spent = totals.spent;
  month.still_to_pay = totals.still_to_pay;
  month.net_total = totals.net_total;
}

export const localStore = {
  userId: LOCAL_USER_ID,

  async replaceAll(db: AppDatabase) {
    await saveDb(db);
  },

  async getDashboard(ref?: { year: number; month: number }): Promise<DashboardSummary> {
    const db = await ensureDb();
    const { year, month } = ref ?? currentYearMonth();
    const m = db.months.find((x) => x.year === year && x.month === month) ?? null;
    const items = m ? db.month_items.filter((i) => i.month_id === m.id) : [];
    const earnings = m ? db.month_earnings.filter((row) => row.month_id === m.id) : [];
    const cardsDebt = items
      .filter((i) => i.kind === "card")
      .reduce((s, i) => s + remainingTotalDebt(i), 0);
    const toPay = items.reduce((s, i) => s + Math.max(0, Number(i.remaining_amount)), 0);
    const paid = items.reduce((s, i) => s + Number(i.paid_amount || 0), 0);
    const upcoming = [...items]
      .filter((i) => i.due_date && Number(i.remaining_amount) > 0)
      .sort((a, b) => String(a.due_date).localeCompare(String(b.due_date)))
      .slice(0, 8);
    const history = [...db.months]
      .sort((a, b) => a.year - b.year || a.month - b.month)
      .slice(-12)
      .map((x) => ({
        label: monthLabel(x.year, x.month),
        spent: Number(x.spent),
        still_to_pay: Number(x.still_to_pay),
      }));

    return {
      cardsDebt,
      toPay,
      paid,
      spent: m ? Number(m.spent) : items.reduce((s, i) => s + Number(i.monthly_amount), 0),
      salary: m ? Number(m.salary) : 0,
      earnings: earnings.reduce((sum, row) => sum + Math.max(0, Number(row.amount) || 0), 0),
      net: m ? Number(m.net_total) : 0,
      month: m,
      upcoming,
      items,
      history,
    };
  },

  async listMonths() {
    const db = await ensureDb();
    return [...db.months].sort((a, b) => b.year - a.year || b.month - a.month);
  },

  async getMonthDetail(year: number, month: number) {
    const db = await ensureDb();
    const m = db.months.find((x) => x.year === year && x.month === month) ?? null;
    const items = m ? db.month_items.filter((i) => i.month_id === m.id) : [];
    const earnings = m ? db.month_earnings.filter((row) => row.month_id === m.id) : [];
    return { month: m, items, earnings };
  },

  async getProjection(ref?: { year: number; month: number }, options?: { preview?: boolean; assumePaid?: boolean }) {
    const db = await ensureDb();
    const current = ref ?? currentYearMonth();
    const target = nextYearMonth(current.year, current.month);
    const currentMonth = db.months.find((x) => x.year === current.year && x.month === current.month) ?? null;
    const currentItems = currentMonth
      ? db.month_items.filter((i) => i.month_id === currentMonth.id)
      : [];
    const nextMonth = db.months.find((x) => x.year === target.year && x.month === target.month) ?? null;
    const stored = db.projection_plans.find(
      (p) => p.target_year === target.year && p.target_month === target.month,
    );
    const plan: ProjectionPlan = stored
      ? {
          targetYear: stored.target_year,
          targetMonth: stored.target_month,
          incomeSalary: stored.income_salary,
          incomeExtra: stored.income_extra,
          loans: stored.loans || {},
          savingsMonthly: Number(stored.savings_monthly || 0),
          spendingMonthly: stored.spending_monthly == null ? null : Number(stored.spending_monthly),
        }
      : emptyProjectionPlan(target.year, target.month);
    const history: HistorySpend[] = [];
    for (const month of db.months) {
      if (month.year > current.year || (month.year === current.year && month.month >= current.month)) continue;
      for (const item of db.month_items.filter((row) => row.month_id === month.id)) {
        history.push({
          year: month.year,
          month: month.month,
          debtKey: debtKey(item),
          name: item.name,
          monthlyAmount: Number(item.monthly_amount) || 0,
          paidAmount: Number(item.paid_amount) || 0,
        });
      }
    }
    return {
      currentMonth,
      currentItems,
      nextMonth,
      plan,
      history,
      projection: projectNextMonth({
        currentMonth,
        currentItems,
        nextMonth,
        plan,
        history,
        preview: options?.preview,
        assumePaid: options?.assumePaid,
      }),
    };
  },

  async getCardHistory() {
    const db = await ensureDb();
    const spends: CardSpendPoint[] = [];
    for (const month of db.months) {
      for (const item of db.month_items.filter((row) => row.month_id === month.id && row.kind === "card")) {
        spends.push({
          year: month.year,
          month: month.month,
          name: item.name,
          debtKey: debtKey(item),
          amount: cardSpendAmount(item.monthly_amount, item.paid_amount),
        });
      }
    }
    const goals: CardGoalPoint[] = [];
    for (const plan of db.projection_plans) {
      for (const [key, loan] of Object.entries(plan.loans || {})) {
        const goal = Number(loan.goal || 0);
        if (goal <= 0) continue;
        const named = db.month_items.find((item) => debtKey(item) === key || item.name.trim().toLowerCase() === key.toLowerCase());
        goals.push({
          year: plan.target_year,
          month: plan.target_month,
          debtKey: key,
          name: named?.name,
          goal,
        });
      }
    }
    return { spends, goals };
  },

  async ensureNextMonth(year: number, month: number, options?: { preview?: boolean; refreshAutoCuota?: boolean }) {
    const db = await ensureDb();
    const target = nextYearMonth(year, month);
    const existing = db.months.find((row) => row.year === target.year && row.month === target.month) ?? null;
    const existingItems = existing ? db.month_items.filter((item) => item.month_id === existing.id) : [];
    const sourceMonth = db.months.find((row) => row.year === year && row.month === month) ?? null;
    const sourceItems = sourceMonth ? db.month_items.filter((item) => item.month_id === sourceMonth.id) : [];
    if (!sourceItems.length) {
      return { month: existing, items: existingItems, created: false };
    }

    const projection = await this.getProjection({ year, month }, { preview: true, assumePaid: false });
    const skips = existing
      ? db.month_debt_skips.filter((skip) => skip.month_id === existing.id)
      : [];

    if (existingItems.length > 0) {
      const missing = [
        ...missingCarriedItems({
          existing: existingItems,
          projected: projection.projection.items,
          sources: projection.currentItems,
          skips,
          userId: LOCAL_USER_ID,
          monthId: existing!.id,
          makeId: uid,
        }),
        ...(projection.projection.currentMonthPaid || options?.preview
          ? missingSettledItems({
              existing: existingItems,
              projected: projection.projection.items,
              sources: projection.currentItems,
              userId: LOCAL_USER_ID,
              monthId: existing!.id,
              makeId: uid,
            })
          : []),
      ];
      const patches = rollingDebtPatches(existingItems, projection.currentItems, projection.history, {
        refreshAutoCuota: options?.refreshAutoCuota,
      });
      if (!missing.length && !patches.length) return { month: existing, items: existingItems, created: false };
      db.month_items.push(...missing);
      for (const patch of patches) {
        const item = db.month_items.find((row) => row.id === patch.id);
        if (!item) continue;
        item.total_amount = patch.total_amount;
        item.monthly_amount = patch.monthly_amount;
        item.paid_amount = patch.paid_amount;
        item.remaining_amount = patch.remaining_amount;
        item.next_month_balance = patch.next_month_balance;
        item.months_remaining = patch.months_remaining;
      }
      refreshMonth(db, existing!.id);
      await saveDb(db);
      return {
        month: existing,
        items: db.month_items.filter((item) => item.month_id === existing!.id),
        created: false,
      };
    }

    if (!projection.projection.items.length) {
      return { month: existing, items: existingItems, created: false };
    }

    const next = getOrCreateMonth(db, target.year, target.month);
    const carried = missingCarriedItems({
      existing: [],
      projected: projection.projection.items,
      sources: projection.currentItems,
      skips: db.month_debt_skips.filter((skip) => skip.month_id === next.id),
      userId: LOCAL_USER_ID,
      monthId: next.id,
      makeId: uid,
    });
    const settled = missingSettledItems({
      existing: carried,
      projected: projection.projection.items,
      sources: projection.currentItems,
      userId: LOCAL_USER_ID,
      monthId: next.id,
      makeId: uid,
    });
    db.month_items.push(...carried, ...settled);
    refreshMonth(db, next.id);
    await saveDb(db);
    return {
      month: next,
      items: db.month_items.filter((item) => item.month_id === next.id),
      created: true,
    };
  },

  async ensureMonthVisible(year: number, month: number) {
    const db = await ensureDb();
    const targetIndex = year * 12 + month;
    const viewed = db.months.find((row) => row.year === year && row.month === month) ?? null;
    const viewedHasItems = Boolean(viewed && db.month_items.some((item) => item.month_id === viewed.id));
    const previous = month === 1 ? { year: year - 1, month: 12 } : { year, month: month - 1 };
    const previousMonth = db.months.find((row) => row.year === previous.year && row.month === previous.month) ?? null;
    const previousHasItems = Boolean(previousMonth && db.month_items.some((item) => item.month_id === previousMonth.id));
    const paidMonths = db.months
      .filter((row) => row.year * 12 + row.month < targetIndex)
      .filter((row) => db.month_items.some((item) => item.month_id === row.id && Number(item.paid_amount) > 0))
      .sort((a, b) => a.year - b.year || a.month - b.month);
    const latestPaid = paidMonths.at(-1);

    let start = previousHasItems ? previous : null;
    const viewedHasPayments = Boolean(
      viewed && db.month_items.some((item) => item.month_id === viewed.id && Number(item.paid_amount) > 0),
    );
    if (latestPaid && !viewedHasPayments) {
      start = { year: latestPaid.year, month: latestPaid.month };
    } else if (!start && !viewedHasItems) {
      const earlier = db.months
        .filter((row) => row.year * 12 + row.month < targetIndex)
        .filter((row) => db.month_items.some((item) => item.month_id === row.id))
        .sort((a, b) => a.year - b.year || a.month - b.month)
        .at(-1);
      if (earlier) {
        const gapFilled = db.months.some((row) => {
          const index = row.year * 12 + row.month;
          return index > earlier.year * 12 + earlier.month && index < targetIndex && db.month_items.some((item) => item.month_id === row.id);
        });
        if (!gapFilled) start = { year: earlier.year, month: earlier.month };
      }
    }
    if (!start) return;

    let cursor = { year: start.year, month: start.month };
    for (let step = 0; step < 36; step++) {
      const next = nextYearMonth(cursor.year, cursor.month);
      await this.ensureNextMonth(cursor.year, cursor.month, { preview: true });
      if (next.year === year && next.month === month) return;
      cursor = next;
    }
  },

  async rollForwardIfPaid(monthId: string) {
    const db = await ensureDb();
    const month = db.months.find((row) => row.id === monthId);
    if (!month) return;
    const items = db.month_items.filter((item) => item.month_id === monthId);
    if (!items.length) return;
    const unpaid = items.some(
      (item) => Number(item.remaining_amount) > 0 || Number(item.paid_amount) < Number(item.monthly_amount),
    );

    let cursor = { year: month.year, month: month.month };
    for (let step = 0; step < 36; step++) {
      const next = nextYearMonth(cursor.year, cursor.month);
      const fresh = await ensureDb();
      const nextMonth = fresh.months.find((row) => row.year === next.year && row.month === next.month) ?? null;
      const nextHasItems = Boolean(nextMonth && fresh.month_items.some((item) => item.month_id === nextMonth.id));
      if (!nextHasItems) {
        if (step === 0 && !unpaid) await this.ensureNextMonth(cursor.year, cursor.month);
        return;
      }
      await this.ensureNextMonth(cursor.year, cursor.month, { preview: true, refreshAutoCuota: true });
      cursor = next;
    }
  },

  async saveProjectionPlan(plan: ProjectionPlan) {
    const db = await ensureDb();
    const record: ProjectionPlanRecord = {
      user_id: LOCAL_USER_ID,
      target_year: plan.targetYear,
      target_month: plan.targetMonth,
      income_salary: plan.incomeSalary,
      income_extra: plan.incomeExtra,
      loans: plan.loans,
      savings_monthly: plan.savingsMonthly ?? 0,
      spending_monthly: plan.spendingMonthly ?? null,
    };
    const idx = db.projection_plans.findIndex(
      (p) => p.target_year === plan.targetYear && p.target_month === plan.targetMonth,
    );
    if (idx >= 0) db.projection_plans[idx] = record;
    else db.projection_plans.push(record);
    await saveDb(db);
    return this.getProjection({
      year: plan.targetMonth === 1 ? plan.targetYear - 1 : plan.targetYear,
      month: plan.targetMonth === 1 ? 12 : plan.targetMonth - 1,
    });
  },

  async updateSalary(year: number, month: number, salary: number) {
    const db = await ensureDb();
    const m = getOrCreateMonth(db, year, month);
    m.salary = salary;
    refreshMonth(db, m.id);
    await saveDb(db);
    return m;
  },

  async addEarning(year: number, month: number, name: string, amount: number) {
    const db = await ensureDb();
    const m = getOrCreateMonth(db, year, month);
    const earning = {
      id: uid(),
      user_id: LOCAL_USER_ID,
      month_id: m.id,
      name: name.trim(),
      amount: Math.round(amount),
    };
    db.month_earnings.push(earning);
    await saveDb(db);
    return earning;
  },

  async deleteEarning(id: string) {
    const db = await ensureDb();
    const before = db.month_earnings.length;
    db.month_earnings = db.month_earnings.filter((row) => row.id !== id);
    if (db.month_earnings.length === before) throw new Error("Ganancia no encontrada");
    await saveDb(db);
    return { ok: true, id };
  },

  async updateMonthItem(
    itemId: string,
    patch: Partial<
      Pick<
        MonthItem,
        | "monthly_amount"
        | "paid_amount"
        | "total_amount"
        | "due_date"
        | "name"
        | "is_subscription"
        | "kind"
        | "next_month_balance"
        | "months_remaining"
        | "icon_url"
      >
    >,
  ) {
    const db = await ensureDb();
    const item = db.month_items.find((i) => i.id === itemId);
    if (!item) throw new Error("Item no encontrado");
    Object.assign(item, patch);
    item.remaining_amount = Math.max(0, Number(item.monthly_amount) - Number(item.paid_amount));
    if ("icon_url" in patch) {
      const iconUrl = patch.icon_url ?? null;
      const key = item.name.trim().toLowerCase();
      for (const row of db.month_items) {
        if (row.name.trim().toLowerCase() === key) row.icon_url = iconUrl;
      }
      for (const debt of db.debts) {
        if (debt.id === item.debt_id || debt.name.trim().toLowerCase() === key) {
          debt.icon_url = iconUrl;
        }
      }
    }
    refreshMonth(db, item.month_id);
    await saveDb(db);
    await this.rollForwardIfPaid(item.month_id);
    return item;
  },

  async addMonthItem(input: {
    year: number;
    month: number;
    name: string;
    kind: MonthItem["kind"];
    is_subscription: boolean;
    total_amount: number;
    monthly_amount: number;
    paid_amount?: number;
    due_date?: string | null;
  }) {
    const db = await ensureDb();
    const m = getOrCreateMonth(db, input.year, input.month);
    const paid = input.paid_amount ?? 0;
    const item: MonthItem = {
      id: uid(),
      user_id: LOCAL_USER_ID,
      month_id: m.id,
      debt_id: null,
      name: input.name,
      kind: input.kind,
      is_subscription: input.is_subscription,
      total_amount: input.total_amount,
      monthly_amount: input.monthly_amount,
      paid_amount: paid,
      remaining_amount: Math.max(0, input.monthly_amount - paid),
      next_month_balance: Math.max(0, input.total_amount - paid),
      months_remaining: null,
      emission_date: null,
      due_date: input.due_date ?? null,
      next_due_date: null,
      icon_url: null,
    };
    db.month_items.push(item);
    refreshMonth(db, m.id);
    await saveDb(db);
    return item;
  },

  async getPetCare() {
    const db = await ensureDb();
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth() + 1;
    const prev = month === 1 ? { year: year - 1, month: 12 } : { year, month: month - 1 };
    const prevMonth = db.months.find((item) => item.year === prev.year && item.month === prev.month);
    let carried = 0;
    if (prevMonth) {
      const prevItems = db.month_items.filter((item) => item.month_id === prevMonth.id);
      const prevIds = new Set(prevItems.map((item) => item.id));
      const prevPayments = db.payments.filter((payment) => prevIds.has(payment.month_item_id));
      if (prevItems.length > 0 && prevPayments.length === 0) {
        const current = getOrCreateMonth(db, year, month);
        const names = new Set(
          db.month_items
            .filter((item) => item.month_id === current.id)
            .map((item) => item.name.trim().toLowerCase()),
        );
        for (const item of prevItems) {
          if (isSettledMarker(item)) continue;
          if (Number(item.remaining_amount) <= 0 && Number(item.paid_amount) > 0) continue;
          const key = item.name.trim().toLowerCase();
          if (names.has(key)) continue;
          db.month_items.push({
            ...item,
            id: uid(),
            month_id: current.id,
            paid_amount: 0,
            remaining_amount: Number(item.monthly_amount),
          });
          names.add(key);
          carried += 1;
        }
        if (carried) refreshMonth(db, current.id);
        await saveDb(db);
      }
    }
    const current = db.months.find((item) => item.year === year && item.month === month);
    const items = current ? db.month_items.filter((item) => item.month_id === current.id) : [];
    const ids = new Set(items.map((item) => item.id));
    const alerts = collectPaymentAlerts(items);
    return {
      paidThisMonth: items.filter((item) => Number(item.paid_amount) > 0).length,
      unpaidThisMonth: items.filter((item) => Number(item.remaining_amount) > 0).length,
      paymentsThisMonth: db.payments.filter((payment) => ids.has(payment.month_item_id)).length,
      carried,
      dueSoon: alerts.length > 0,
      alerts,
    };
  },

  async getLatestPayment() {
    const db = await ensureDb();
    const dates = db.payments
      .map((payment) => payment.paid_at)
      .filter(Boolean)
      .sort();
    return {
      lastPaidAt: dates.at(-1) ?? null,
      paymentCount: db.payments.length,
    };
  },

  async registerPayment(monthItemId: string, amount: number, note?: string) {
    const db = await ensureDb();
    const item = db.month_items.find((i) => i.id === monthItemId);
    if (!item) throw new Error("Item no encontrado");
    const payment: Payment = {
      id: uid(),
      user_id: LOCAL_USER_ID,
      month_item_id: monthItemId,
      amount,
      paid_at: new Date().toISOString().slice(0, 10),
      note: note ?? null,
    };
    db.payments.push(payment);
    item.paid_amount = Number(item.paid_amount) + amount;
    item.remaining_amount = Math.max(0, Number(item.monthly_amount) - Number(item.paid_amount));
    refreshMonth(db, item.month_id);
    await saveDb(db);
    await this.rollForwardIfPaid(item.month_id);
    return { payment, item };
  },

  async deleteHistory() {
    const db = await ensureDb();
    const months = db.months.length;
    db.payments = [];
    db.month_earnings = [];
    db.month_debt_skips = [];
    db.month_items = [];
    db.months = [];
    db.debts = [];
    await saveDb(db);
    return { ok: true, months };
  },

  async deleteMonthItem(monthItemId: string) {
    const db = await ensureDb();
    const item = db.month_items.find((entry) => entry.id === monthItemId);
    if (!item) throw new Error("Item no encontrado");
    db.payments = db.payments.filter((payment) => payment.month_item_id !== monthItemId);
    db.month_items = db.month_items.filter((entry) => entry.id !== monthItemId);
    db.month_debt_skips = db.month_debt_skips.filter(
      (skip) => !(skip.month_id === item.month_id && skip.debt_key === debtKey(item)),
    );
    db.month_debt_skips.push({
      user_id: LOCAL_USER_ID,
      month_id: item.month_id,
      debt_key: debtKey(item),
      name: item.name,
    });
    refreshMonth(db, item.month_id);
    await saveDb(db);
    return { ok: true, id: monthItemId };
  },

  async revertPayments(monthItemId: string, paidAmount = 0) {
    const db = await ensureDb();
    const item = db.month_items.find((i) => i.id === monthItemId);
    if (!item) throw new Error("Item no encontrado");
    const target = Math.max(0, Number(paidAmount) || 0);
    db.payments = db.payments.filter((p) => p.month_item_id !== monthItemId);
    if (target > 0) {
      db.payments.push({
        id: uid(),
        user_id: LOCAL_USER_ID,
        month_item_id: monthItemId,
        amount: target,
        paid_at: new Date().toISOString().slice(0, 10),
        note: "Ajuste manual de pago",
      });
    }
    item.paid_amount = target;
    item.remaining_amount = Math.max(0, Number(item.monthly_amount) - target);
    refreshMonth(db, item.month_id);
    await saveDb(db);
    await this.rollForwardIfPaid(item.month_id);
    return item;
  },

  async getProfile() {
    const db = await ensureDb();
    return db.profiles[0] ?? { id: LOCAL_USER_ID, email: "mauri@local", display_name: null };
  },

  async updateDisplayName(displayName: string) {
    const db = await ensureDb();
    const profile = db.profiles[0] ?? {
      id: LOCAL_USER_ID,
      email: "mauri@local",
      display_name: null,
    };
    profile.display_name = displayName;
    db.profiles[0] = profile;
    await saveDb(db);
    return profile;
  },

  async getPrefs(): Promise<NotificationPrefs> {
    const db = await ensureDb();
    return db.notification_prefs[0];
  },

  async updatePrefs(patch: Partial<NotificationPrefs>) {
    const db = await ensureDb();
    Object.assign(db.notification_prefs[0], patch);
    await saveDb(db);
    return db.notification_prefs[0];
  },

  async savePushSubscription(sub: Omit<PushSubscriptionRecord, "id" | "user_id">) {
    const db = await ensureDb();
    const existing = db.push_subscriptions.find((s) => s.endpoint === sub.endpoint);
    if (existing) {
      existing.p256dh = sub.p256dh;
      existing.auth = sub.auth;
    } else {
      db.push_subscriptions.push({
        id: uid(),
        user_id: LOCAL_USER_ID,
        ...sub,
      });
    }
    await saveDb(db);
  },

  async listPushSubscriptions() {
    const db = await ensureDb();
    return db.push_subscriptions;
  },

  async listDueReminders(daysAhead: number[]) {
    const db = await ensureDb();
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const targets = new Set(
      daysAhead.map((d) => {
        const x = new Date(today);
        x.setDate(x.getDate() + d);
        return x.toISOString().slice(0, 10);
      }),
    );
    return db.month_items.filter(
      (i) => i.due_date && targets.has(i.due_date) && Number(i.remaining_amount) > 0,
    );
  },

  async listUnpaidWithoutPaidLoaded() {
    const db = await ensureDb();
    const { year, month } = currentYearMonth();
    const m = db.months.find((x) => x.year === year && x.month === month);
    if (!m) return [];
    return db.month_items.filter(
      (i) => i.month_id === m.id && Number(i.monthly_amount) > 0 && Number(i.paid_amount) === 0,
    );
  },

  async logNotification(channel: string, kind: string, payload: Record<string, unknown>) {
    const db = await ensureDb();
    db.notification_log.push({
      id: uid(),
      user_id: LOCAL_USER_ID,
      channel,
      kind,
      payload,
      sent_at: new Date().toISOString(),
    });
    await saveDb(db);
  },

  async readRaw() {
    return ensureDb();
  },

  /** Reemplaza deudas/meses/pagos con el resultado de una importación Excel. */
  async replaceFromImport(incoming: AppDatabase) {
    const current = await ensureDb();
    const next: AppDatabase = {
      ...current,
      debts: incoming.debts.map((d) => ({ ...d, user_id: LOCAL_USER_ID })),
      months: incoming.months.map((m) => ({ ...m, user_id: LOCAL_USER_ID })),
      month_items: incoming.month_items.map((i) => ({ ...i, user_id: LOCAL_USER_ID })),
      month_earnings: [],
      month_debt_skips: [],
      payments: incoming.payments.map((p) => ({ ...p, user_id: LOCAL_USER_ID })),
    };
    if (incoming.notification_prefs?.[0] && !current.notification_prefs[0]) {
      next.notification_prefs = [
        { ...incoming.notification_prefs[0], user_id: LOCAL_USER_ID },
      ];
    }
    await saveDb(next);
    return {
      months: next.months.length,
      debts: next.debts.length,
      items: next.month_items.length,
      payments: next.payments.length,
    };
  },
};
