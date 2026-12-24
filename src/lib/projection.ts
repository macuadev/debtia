import { isPaidOff, isRecurringBill, isSettledMarker, nextMonthDefaultCuota, nextMonthTotalDebt, settledCongrats } from "@/lib/debt-balance";
import type { DebtKind, Month, MonthItem } from "@/lib/types";

export type LoanPlan = {
  extraInstallments: number;
  customAmount: number | null;
  goal?: number | null;
  amount?: number | null;
};

export type ProjectionPlan = {
  targetYear: number;
  targetMonth: number;
  incomeSalary: number | null;
  incomeExtra: number;
    loans: Record<string, LoanPlan>;
    savingsMonthly: number;
    spendingMonthly: number | null;
};

export type ProjectedItem = {
  sourceId: string;
  debtKey: string;
  name: string;
  kind: DebtKind;
  isSubscription: boolean;
  monthlyAmount: number;
  baseMonthlyAmount: number;
  totalAmount: number;
  remainingBalance: number;
  monthsRemaining: number | null;
  dueDate: string | null;
  extraPaidThisMonth: number;
  extraInstallments: number;
  cuotaAfterPlan: number | null;
  note: string;
};

export type MonthProjection = {
  currentYear: number;
  currentMonth: number;
  targetYear: number;
  targetMonth: number;
  currentMonthPaid: boolean;
  currentStillToPay: number;
  incomeSalary: number;
  incomeExtra: number;
  incomeTotal: number;
  toAllocate: number;
  debtsTotal: number;
  leftover: number;
  items: ProjectedItem[];
  decemberContext: boolean;
  currentMonthBalance: number;
  canShowNextMonth: boolean;
  outlook: MultiMonthOutlook;
  cashPlan: MonthCashPlan[];
};

export type MonthCashPlan = {
  year: number;
  month: number;
  income: number;
  debts: number;
  leftover: number;
  savings: number;
  spending: number;
  unallocated: number;
  shortfall: boolean;
};

export type HistorySpend = {
  year: number;
  month: number;
  debtKey: string;
  name: string;
  monthlyAmount: number;
  paidAmount: number;
};

export type OutlookMode = "fixed" | "average" | "goal";

export type OutlookDebtMonth = {
  debtKey: string;
  name: string;
  kind: DebtKind;
  amount: number;
  mode: OutlookMode;
  note: string;
};

export type OutlookMonth = {
  year: number;
  month: number;
  total: number;
  items: OutlookDebtMonth[];
};

export type MultiMonthOutlook = {
  horizon: number;
  months: OutlookMonth[];
  horizonTotal: number;
};

export const DEFAULT_OUTLOOK_MONTHS = 4;
export const OUTLOOK_HORIZONS = [3, 4, 5, 6, 12] as const;

export function normalizeHorizon(value?: number): number {
  const horizon = Math.round(Number(value) || DEFAULT_OUTLOOK_MONTHS);
  return (OUTLOOK_HORIZONS as readonly number[]).includes(horizon) ? horizon : DEFAULT_OUTLOOK_MONTHS;
}

export function nextYearMonth(year: number, month: number): { year: number; month: number } {
  return month === 12 ? { year: year + 1, month: 1 } : { year, month: month + 1 };
}

export function currentYearMonth(now = new Date()): { year: number; month: number } {
  return { year: now.getFullYear(), month: now.getMonth() + 1 };
}

export function debtKey(item: Pick<MonthItem, "id" | "debt_id" | "name">): string {
  return item.debt_id || item.name.trim().toLowerCase() || item.id;
}

export function emptyProjectionPlan(targetYear: number, targetMonth: number): ProjectionPlan {
  return {
    targetYear,
    targetMonth,
    incomeSalary: null,
    incomeExtra: 0,
    loans: {},
    savingsMonthly: 0,
    spendingMonthly: null,
  };
}

function money(value: unknown): number {
  const n = Math.round(Number(value) || 0);
  return Number.isFinite(n) ? n : 0;
}

function isSubscription(item: MonthItem): boolean {
  return item.is_subscription || item.kind === "subscription";
}

function isLoanLike(item: MonthItem): boolean {
  return item.kind === "loan" || (item.kind === "other" && (item.months_remaining != null || money(item.total_amount) > money(item.monthly_amount)));
}

function settledThisMonth(item: MonthItem): boolean {
  return money(item.remaining_amount) <= 0 || money(item.paid_amount) >= money(item.monthly_amount);
}

export function currentMonthBalance(
  month: Month | null,
  items: MonthItem[],
): number {
  const fromItems = items.reduce((sum, item) => sum + Math.max(0, money(item.remaining_amount)), 0);
  const fromMonth = month ? Math.max(0, money(month.still_to_pay)) : 0;
  return Math.max(fromItems, fromMonth);
}

export function canShowNextMonth(month: Month | null, items: MonthItem[]): boolean {
  if (!items.length) return false;
  const unpaid = items.some(
    (item) => money(item.remaining_amount) > 0 || money(item.paid_amount) < money(item.monthly_amount),
  );
  return !unpaid && currentMonthBalance(month, items) <= 0;
}

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

export function shiftDueDate(
  dueDate: string | null | undefined,
  nextDueDate: string | null | undefined,
  targetYear: number,
  targetMonth: number,
): string | null {
  const next = String(nextDueDate || "").trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(next)) {
    const y = Number(next.slice(0, 4));
    const m = Number(next.slice(5, 7));
    if (y === targetYear && m === targetMonth) return next.slice(0, 10);
  }
  const source = String(dueDate || nextDueDate || "").trim();
  const iso = source.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!iso) return null;
  const day = Number(iso[3]);
  const lastDay = new Date(Date.UTC(targetYear, targetMonth, 0)).getUTCDate();
  return `${targetYear}-${pad(targetMonth)}-${pad(Math.min(day, lastDay))}`;
}

function balanceAfterCurrentMonth(item: MonthItem): number {
  return nextMonthTotalDebt(item);
}

function monthsLeftAfterCurrent(item: MonthItem, extraPaid: number, monthly: number): number | null {
  if (item.months_remaining == null || item.months_remaining === ("" as unknown)) return null;
  const remaining = Number(item.months_remaining);
  if (!Number.isFinite(remaining)) return null;
  let left = remaining;
  if (settledThisMonth(item)) left -= 1;
  if (extraPaid > 0 && monthly > 0) {
    left -= Math.floor(extraPaid / monthly);
  }
  return Math.max(0, left);
}

function defaultLoanCuota(
  monthly: number,
  balanceAfter: number,
  monthsLeft: number | null,
  extraPaid: number,
): number {
  if (balanceAfter <= 0) return 0;
  let cuota = monthly > 0 ? monthly : balanceAfter;
  if (extraPaid > 0 && monthsLeft && monthsLeft > 0) {
    cuota = Math.min(cuota, Math.round(balanceAfter / monthsLeft));
  }
  return Math.min(cuota, balanceAfter);
}

function projectSubscription(
  item: MonthItem,
  plan: LoanPlan | undefined,
  targetYear: number,
  targetMonth: number,
): ProjectedItem | null {
  const override = plan?.amount != null ? money(plan.amount) : null;
  const monthly = override != null && override > 0 ? override : money(item.monthly_amount);
  if (monthly <= 0) return null;
  if (money(item.paid_amount) <= 0 && money(item.remaining_amount) > 0) {
    // Sigue apareciendo: si no se pagó, el mes siguiente igual se cobra.
  }
  return {
    sourceId: item.id,
    debtKey: debtKey(item),
    name: item.name,
    kind: "subscription",
    isSubscription: true,
    monthlyAmount: monthly,
    baseMonthlyAmount: monthly,
    totalAmount: monthly,
    remainingBalance: monthly,
    monthsRemaining: null,
    dueDate: shiftDueDate(item.due_date, item.next_due_date, targetYear, targetMonth),
    extraPaidThisMonth: Math.max(0, money(item.paid_amount) - monthly),
    extraInstallments: 0,
    cuotaAfterPlan: monthly,
    note: override != null && override > 0
      ? "Monto editado para la proyección."
      : money(item.paid_amount) > 0
        ? "Se pagó este mes y se vuelve a cobrar el próximo."
        : "Suscripción recurrente del mes siguiente.",
  };
}

function projectVariable(
  item: MonthItem,
  plan: LoanPlan | undefined,
  targetYear: number,
  targetMonth: number,
): ProjectedItem | null {
  const override = plan?.amount != null ? money(plan.amount) : null;
  const monthly = override != null && override > 0 ? override : money(item.monthly_amount);
  if (monthly <= 0) return null;
  return {
    sourceId: item.id,
    debtKey: debtKey(item),
    name: item.name,
    kind: item.kind,
    isSubscription: false,
    monthlyAmount: monthly,
    baseMonthlyAmount: monthly,
    totalAmount: money(item.total_amount) || monthly,
    remainingBalance: monthly,
    monthsRemaining: null,
    dueDate: shiftDueDate(item.due_date, item.next_due_date, targetYear, targetMonth),
    extraPaidThisMonth: 0,
    extraInstallments: 0,
    cuotaAfterPlan: monthly,
    note: override != null && override > 0
      ? "Monto variable editado para la proyección."
      : "Monto variable: se puede ajustar para el mes siguiente.",
  };
}

function savingsTarget(item: MonthItem): number {
  return money(item.total_amount) || money(item.monthly_amount);
}

function projectSavings(
  item: MonthItem,
  plan: LoanPlan | undefined,
  targetYear: number,
  targetMonth: number,
): ProjectedItem | null {
  const target = savingsTarget(item);
  const override = plan?.amount != null ? money(plan.amount) : null;
  const monthly = override != null && override > 0 ? override : money(item.monthly_amount);
  if (target <= 0 || monthly <= 0) return null;
  const contribution = Math.min(monthly, target);
  return {
    sourceId: item.id,
    debtKey: debtKey(item),
    name: item.name,
    kind: "savings",
    isSubscription: false,
    monthlyAmount: contribution,
    baseMonthlyAmount: monthly,
    totalAmount: target,
    remainingBalance: Math.max(0, target - contribution),
    monthsRemaining: monthly > 0 ? Math.max(0, Math.ceil(target / monthly) - 1) : null,
    dueDate: shiftDueDate(item.due_date, item.next_due_date, targetYear, targetMonth),
    extraPaidThisMonth: 0,
    extraInstallments: 0,
    cuotaAfterPlan: Math.min(monthly, Math.max(0, target - contribution)),
    note: `Ahorro con meta de ${target.toLocaleString("es-PY")} Gs.`,
  };
}

function settledProjection(
  item: MonthItem,
  targetYear: number,
  targetMonth: number,
): ProjectedItem {
  return {
    sourceId: item.id,
    debtKey: debtKey(item),
    name: item.name,
    kind: item.kind,
    isSubscription: false,
    monthlyAmount: 0,
    baseMonthlyAmount: 0,
    totalAmount: 0,
    remainingBalance: 0,
    monthsRemaining: 0,
    dueDate: shiftDueDate(item.due_date, item.next_due_date, targetYear, targetMonth),
    extraPaidThisMonth: Math.max(0, money(item.paid_amount) - money(item.monthly_amount)),
    extraInstallments: 0,
    cuotaAfterPlan: 0,
    note: settledCongrats(item),
  };
}

function projectInstallment(
  item: MonthItem,
  plan: LoanPlan | undefined,
  targetYear: number,
  targetMonth: number,
): ProjectedItem | null {
  const monthly = money(item.monthly_amount);
  const paid = money(item.paid_amount);
  const extraPaid = Math.max(0, paid - monthly);
  const balanceAfter = balanceAfterCurrentMonth(item);
  const monthsLeft = monthsLeftAfterCurrent(item, extraPaid, monthly);

  if (isPaidOff(item) || (balanceAfter <= 0 && settledThisMonth(item) && (monthsLeft == null || monthsLeft <= 0))) {
    return settledProjection(item, targetYear, targetMonth);
  }
  if (balanceAfter <= 0 && (monthsLeft == null || monthsLeft <= 0) && item.kind !== "card") {
    return settledThisMonth(item) ? settledProjection(item, targetYear, targetMonth) : null;
  }
  if (item.kind === "card" && balanceAfter <= 0 && money(item.next_month_balance) <= 0 && paid >= money(item.total_amount) && money(item.total_amount) > 0) {
    return settledProjection(item, targetYear, targetMonth);
  }
  if (monthsLeft === 0 && balanceAfter <= 0) {
    return settledThisMonth(item) ? settledProjection(item, targetYear, targetMonth) : null;
  }

  const rolledCuota = nextMonthDefaultCuota(item);
  const baseCuota = rolledCuota > 0
    ? Math.min(rolledCuota, balanceAfter || rolledCuota)
    : item.kind === "card"
      ? Math.min(monthly || balanceAfter, balanceAfter || monthly)
      : defaultLoanCuota(monthly, balanceAfter || monthly, monthsLeft, extraPaid);

  if (baseCuota <= 0 && balanceAfter <= 0) return null;

  const extraInstallments = Math.max(0, Math.round(plan?.extraInstallments || 0));
  const customAmount = plan?.customAmount != null ? money(plan.customAmount) : null;
  const remainingCap = balanceAfter > 0 ? balanceAfter : baseCuota;
  let planned = customAmount != null && customAmount > 0
    ? customAmount
    : baseCuota * (1 + extraInstallments);
  planned = Math.min(Math.max(0, planned), remainingCap || planned);

  const remainingAfterPlan = Math.max(0, (balanceAfter || remainingCap) - planned);
  const monthsAfter = monthsLeft == null
    ? null
    : Math.max(0, monthsLeft - Math.max(1, extraInstallments + (customAmount != null && baseCuota > 0 ? Math.max(0, Math.ceil(planned / baseCuota) - 1) : 0)));
  const ongoingCuota = extraPaid > 0 || extraInstallments > 0 || (customAmount != null && customAmount !== baseCuota)
    ? baseCuota
    : monthly;
  const cuotaAfterPlan = remainingAfterPlan <= 0
    ? 0
    : Math.min(ongoingCuota || remainingAfterPlan, remainingAfterPlan);

  let note = paid > 0
    ? "La cuota del mes siguiente arranca con lo pagado este mes y se puede editar."
    : "Cuota del mes siguiente, como si el mes ya hubiera empezado.";
  if (extraPaid > 0) {
    note = `La deuda baja por lo pagado este mes. La cuota del mes siguiente arranca en ${paid.toLocaleString("es-PY")} Gs y se puede editar.`;
  }
  if (extraInstallments > 0 || (customAmount != null && customAmount > baseCuota)) {
    note = "El pago extra planificado sube lo que hay que destinar el mes siguiente y acorta o abarata las cuotas posteriores.";
  }
  if (item.kind === "card") {
    note = extraPaid > 0
      ? "El pago extra de este mes reduce el saldo de la tarjeta para el mes siguiente."
      : "Saldo de tarjeta proyectado después de pagar este mes.";
  }

  return {
    sourceId: item.id,
    debtKey: debtKey(item),
    name: item.name,
    kind: item.kind,
    isSubscription: false,
    monthlyAmount: planned,
    baseMonthlyAmount: baseCuota,
    totalAmount: balanceAfter || planned,
    remainingBalance: remainingAfterPlan,
    monthsRemaining: monthsAfter,
    dueDate: shiftDueDate(item.due_date, item.next_due_date, targetYear, targetMonth),
    extraPaidThisMonth: extraPaid,
    extraInstallments,
    cuotaAfterPlan,
    note,
  };
}

function isRevolvingCard(item: MonthItem): boolean {
  return item.kind === "card" && item.months_remaining == null;
}

function addMonths(year: number, month: number, offset: number): { year: number; month: number } {
  const index = year * 12 + (month - 1) + offset;
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

function recentAverage(
  item: MonthItem,
  history: HistorySpend[],
  fallback: number,
): number {
  const key = debtKey(item);
  const name = item.name.trim().toLowerCase();
  const amounts = history
    .filter((row) => row.debtKey === key || row.name.trim().toLowerCase() === name)
    .sort((a, b) => a.year - b.year || a.month - b.month)
    .slice(-3)
    .map((row) => money(row.monthlyAmount) || money(row.paidAmount))
    .filter((amount) => amount > 0);
  if (!amounts.length) return fallback;
  return Math.round(amounts.reduce((sum, amount) => sum + amount, 0) / amounts.length);
}

export function buildMultiMonthOutlook(input: {
  currentItems: MonthItem[];
  projected: ProjectedItem[];
  history: HistorySpend[];
  targetYear: number;
  targetMonth: number;
  horizon?: number;
}): MultiMonthOutlook {
  const horizon = normalizeHorizon(input.horizon);
  const byKey = new Map(input.currentItems.map((item) => [debtKey(item), item]));
  const state = new Map<string, { remaining: number; cuota: number; monthsLeft: number | null; mode: OutlookMode; name: string; kind: DebtKind }>();

  for (const projected of input.projected) {
    const source = byKey.get(projected.debtKey);
    const revolving = source ? isRevolvingCard(source) : false;
    const variable = projected.kind === "other" && (source?.months_remaining == null);
    const savings = projected.kind === "savings";
    const goal = projected.kind === "card" && projected.note.startsWith("Meta de gasto");
    const recurring = projected.isSubscription || projected.kind === "subscription" || revolving || variable || goal;
    const average = source ? recentAverage(source, input.history, projected.baseMonthlyAmount || projected.monthlyAmount) : projected.monthlyAmount;
    state.set(projected.debtKey, {
      remaining: savings
        ? projected.totalAmount
        : recurring
          ? Number.POSITIVE_INFINITY
          : projected.remainingBalance + projected.monthlyAmount,
      cuota: revolving && !goal ? average : projected.monthlyAmount,
      monthsLeft: recurring || projected.monthsRemaining == null ? null : projected.monthsRemaining + 1,
      mode: goal ? "goal" : revolving ? "average" : "fixed",
      name: projected.name,
      kind: projected.kind,
    });
  }

  const months: OutlookMonth[] = [];
  for (let offset = 0; offset < horizon; offset++) {
    const when = addMonths(input.targetYear, input.targetMonth, offset);
    const items: OutlookDebtMonth[] = [];
    for (const [key, row] of state) {
      if (row.mode === "fixed") {
        if (row.monthsLeft != null && row.monthsLeft <= 0) continue;
        if (row.remaining <= 0) continue;
      }
      if (row.cuota <= 0 && row.remaining <= 0) continue;
      const amount = row.mode === "average" || row.mode === "goal"
        ? row.cuota
        : Math.min(row.cuota, Number.isFinite(row.remaining) ? row.remaining : row.cuota);
      if (amount <= 0) continue;
      items.push({
        debtKey: key,
        name: row.name,
        kind: row.kind,
        amount,
        mode: row.mode,
        note: row.mode === "average"
          ? "Aproximado: promedio de los últimos meses, porque la tarjeta no tiene cuota fija."
          : row.mode === "goal"
            ? "Meta de gasto configurada para esta tarjeta."
            : "Cuota fija del cronograma conocido.",
      });
      if (row.mode === "fixed") {
        row.remaining = Math.max(0, row.remaining - amount);
        if (row.monthsLeft != null) row.monthsLeft -= 1;
        if (row.remaining > 0) {
          const projected = input.projected.find((item) => item.debtKey === key);
          const follow = projected?.cuotaAfterPlan || projected?.baseMonthlyAmount || row.cuota;
          row.cuota = Math.min(follow, row.remaining);
        }
      }
    }
    months.push({
      year: when.year,
      month: when.month,
      total: items.reduce((sum, item) => sum + item.amount, 0),
      items,
    });
  }

  return {
    horizon,
    months,
    horizonTotal: months.reduce((sum, month) => sum + month.total, 0),
  };
}

export function buildCashPlan(
  outlook: MultiMonthOutlook,
  income: number,
  savingsMonthly: number,
  spendingMonthly: number | null,
): MonthCashPlan[] {
  return outlook.months.map((entry) => {
    const leftover = income - entry.total;
    const savings = Math.max(0, Math.round(savingsMonthly) || 0);
    const spending = spendingMonthly == null
      ? Math.max(0, leftover - savings)
      : Math.max(0, Math.round(spendingMonthly) || 0);
    const unallocated = leftover - savings - spending;
    return {
      year: entry.year,
      month: entry.month,
      income,
      debts: entry.total,
      leftover,
      savings,
      spending,
      unallocated,
      shortfall: leftover < 0 || unallocated < 0,
    };
  });
}

export function projectNextMonth(input: {
  currentMonth: Month | null;
  currentItems: MonthItem[];
  nextMonth: Month | null;
  plan: ProjectionPlan;
  history?: HistorySpend[];
  horizon?: number;
  now?: Date;
  preview?: boolean;
  assumePaid?: boolean;
}): MonthProjection {
  const now = input.now ?? new Date();
  const current = input.currentMonth
    ? { year: input.currentMonth.year, month: input.currentMonth.month }
    : currentYearMonth(now);
  const target = nextYearMonth(current.year, current.month);
  const sourceItems = input.currentItems;
  const assumePaid = input.assumePaid ?? Boolean(input.preview);
  const items = assumePaid
    ? sourceItems.map((item) => {
        const monthly = money(item.monthly_amount);
        const paid = Math.max(money(item.paid_amount), monthly);
        return {
          ...item,
          paid_amount: paid,
          remaining_amount: Math.max(0, monthly - paid),
        };
      })
    : sourceItems;
  const currentStillToPay = sourceItems.reduce((sum, item) => sum + Math.max(0, money(item.remaining_amount)), 0);
  const balance = currentMonthBalance(input.currentMonth, sourceItems);
  const ready = input.preview ? items.length > 0 : canShowNextMonth(input.currentMonth, sourceItems);
  const currentMonthPaid = canShowNextMonth(input.currentMonth, sourceItems);

  const projected: ProjectedItem[] = [];
  if (ready) for (const item of items) {
    if (isSettledMarker(item)) continue;
    const itemPlan = input.plan.loans[debtKey(item)];
    if (isSubscription(item)) {
      const row = projectSubscription(item, itemPlan, target.year, target.month);
      if (row) projected.push(row);
      continue;
    }
    if (item.kind === "savings") {
      const row = projectSavings(item, itemPlan, target.year, target.month);
      if (row) projected.push(row);
      continue;
    }
    if (item.kind === "other" && item.months_remaining == null) {
      if (isPaidOff(item)) {
        projected.push(settledProjection(item, target.year, target.month));
        continue;
      }
      if (!isRecurringBill(item)) {
        const row = projectInstallment(item, itemPlan, target.year, target.month);
        if (row) projected.push(row);
        continue;
      }
      const row = projectVariable(item, itemPlan, target.year, target.month);
      if (row) projected.push(row);
      continue;
    }
    if (item.kind === "card" || isLoanLike(item) || item.kind === "other" || item.kind === "loan") {
      const row = projectInstallment(item, itemPlan, target.year, target.month);
      if (row) projected.push(row);
    }
  }

  if (ready) {
    for (const row of projected) {
      const source = items.find((item) => debtKey(item) === row.debtKey);
      if (!source || !isRevolvingCard(source)) continue;
      if (row.monthlyAmount <= 0 && row.totalAmount <= 0) continue;
      const average = recentAverage(source, input.history ?? [], row.monthlyAmount);
      const goal = input.plan.loans[row.debtKey]?.goal;
      if (goal != null && money(goal) > 0) {
        const planned = money(goal);
        row.monthlyAmount = planned;
        row.baseMonthlyAmount = planned;
        row.cuotaAfterPlan = planned;
        row.note = "Meta de gasto configurada para esta tarjeta.";
      } else if (row.monthlyAmount <= 0) {
        row.monthlyAmount = average;
        row.baseMonthlyAmount = average;
        row.cuotaAfterPlan = average;
        row.note = "Aproximado: promedio de gasto reciente, porque esta tarjeta no tiene cuota fija.";
      }
      if (row.totalAmount > 0) {
        row.monthlyAmount = Math.min(row.monthlyAmount, row.totalAmount);
        row.baseMonthlyAmount = row.monthlyAmount;
        row.remainingBalance = Math.max(0, row.totalAmount - row.monthlyAmount);
        row.cuotaAfterPlan = row.remainingBalance <= 0 ? 0 : Math.min(row.monthlyAmount, row.remainingBalance);
      }
    }
  }

  if (ready) {
    for (const row of projected) {
      if (row.kind !== "card" || row.note.startsWith("Meta de gasto")) continue;
      const source = items.find((item) => debtKey(item) === row.debtKey);
      if (!source || isRevolvingCard(source)) continue;
      const goal = input.plan.loans[row.debtKey]?.goal;
      if (goal == null || money(goal) <= 0) continue;
      const planned = row.totalAmount > 0 ? Math.min(money(goal), row.totalAmount) : money(goal);
      row.monthlyAmount = planned;
      row.baseMonthlyAmount = planned;
      row.cuotaAfterPlan = planned;
      row.note = "Meta de gasto configurada para esta tarjeta.";
      if (row.totalAmount > 0) {
        row.remainingBalance = Math.max(0, row.totalAmount - row.monthlyAmount);
        row.cuotaAfterPlan = row.remainingBalance <= 0 ? 0 : Math.min(row.monthlyAmount, row.remainingBalance);
      }
    }
  }

  projected.sort((a, b) => String(a.dueDate || "9999").localeCompare(String(b.dueDate || "9999")) || a.name.localeCompare(b.name));

  const defaultSalary = input.plan.incomeSalary != null
    ? money(input.plan.incomeSalary)
    : money(input.nextMonth?.salary) || money(input.currentMonth?.salary);
  const incomeExtra = money(input.plan.incomeExtra);
  const incomeSalary = defaultSalary;
  const incomeTotal = incomeSalary + incomeExtra;
  const toAllocate = projected.reduce((sum, item) => sum + money(item.monthlyAmount), 0);
  const debtsTotal = projected.reduce((sum, item) => sum + money(item.totalAmount), 0);

  const outlook = ready
    ? buildMultiMonthOutlook({
        currentItems: items,
        projected,
        history: input.history ?? [],
        targetYear: target.year,
        targetMonth: target.month,
        horizon: input.horizon,
      })
    : { horizon: DEFAULT_OUTLOOK_MONTHS, months: [], horizonTotal: 0 };

  return {
    currentYear: current.year,
    currentMonth: current.month,
    targetYear: target.year,
    targetMonth: target.month,
    currentMonthPaid,
    currentStillToPay,
    incomeSalary,
    incomeExtra,
    incomeTotal,
    toAllocate,
    debtsTotal,
    leftover: incomeTotal - toAllocate,
    items: projected,
    decemberContext: current.month === 12,
    currentMonthBalance: balance,
    canShowNextMonth: currentMonthPaid,
    outlook,
    cashPlan: ready
      ? buildCashPlan(
          outlook,
          incomeTotal,
          input.plan.savingsMonthly ?? 0,
          input.plan.spendingMonthly ?? null,
        )
      : [],
  };
}
