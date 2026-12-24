import { createAdminClient } from "@/lib/supabase/server";
import type {
  AppDatabase,
  DashboardSummary,
  Month,
  MonthEarning,
  MonthItem,
  NotificationPrefs,
  ProjectionPlanRecord,
  PushSubscriptionRecord,
} from "@/lib/types";
import { monthLabel, recalculateMonthTotals } from "@/lib/money";
import { collectPaymentAlerts, previousYearMonth } from "@/lib/pet";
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
import { getSessionUser } from "@/lib/auth/session";

async function userId(): Promise<string> {
  const session = await getSessionUser();
  if (!session) throw new Error("No autorizado");
  return session.id;
}

function throwIfError(error: { message: string } | null, context: string) {
  if (error) throw new Error(`${context}: ${error.message}`);
}


async function refreshMonth(monthId: string, user: string) {
  const admin = createAdminClient();
  const { data: month } = await admin.from("months").select("*").eq("id", monthId).single();
  if (!month) return;
  const { data: items } = await admin.from("month_items").select("*").eq("month_id", monthId);
  const totals = recalculateMonthTotals(Number(month.salary), items || []);
  await admin.from("months").update(totals).eq("id", monthId).eq("user_id", user);
}

export const supabaseStore = {
  async getDashboard(ref?: { year: number; month: number }): Promise<DashboardSummary> {
    const uid = await userId();
    const admin = createAdminClient();
    const { year, month } = ref ?? currentYearMonth();

    const [monthRes, monthsRes] = await Promise.all([
      admin
        .from("months")
        .select("*")
        .eq("user_id", uid)
        .eq("year", year)
        .eq("month", month)
        .maybeSingle(),
      admin
        .from("months")
        .select("year, month, spent, still_to_pay")
        .eq("user_id", uid)
        .order("year")
        .order("month"),
    ]);
    throwIfError(monthRes.error, "No se pudo leer el mes");
    throwIfError(monthsRes.error, "No se pudo leer el historial");
    const m = monthRes.data;

    const itemsRes = m
      ? await admin.from("month_items").select("*").eq("month_id", m.id)
      : { data: [] as MonthItem[], error: null };
    throwIfError(itemsRes.error, "No se pudieron leer las deudas del mes");

    const list = (itemsRes.data || []) as MonthItem[];
    const earningsRes = m
      ? await admin.from("month_earnings").select("amount").eq("month_id", m.id).eq("user_id", uid)
      : { data: [] as Array<{ amount: number }>, error: null };
    throwIfError(earningsRes.error, "No se pudieron leer las ganancias del mes");
    const earnings = (earningsRes.data || []).reduce((sum, row) => sum + Math.max(0, Number(row.amount) || 0), 0);
    const cardsDebt = list
      .filter((i) => i.kind === "card")
      .reduce((s, i) => s + remainingTotalDebt(i), 0);
    const toPay = list.reduce((s, i) => s + Math.max(0, Number(i.remaining_amount)), 0);
    const paid = list.reduce((s, i) => s + Number(i.paid_amount || 0), 0);
    const upcoming = [...list]
      .filter((i) => i.due_date && Number(i.remaining_amount) > 0)
      .sort((a, b) => String(a.due_date).localeCompare(String(b.due_date)))
      .slice(0, 8);

    const history = (
      (monthsRes.data || []) as Pick<Month, "year" | "month" | "spent" | "still_to_pay">[]
    )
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
      spent: m ? Number(m.spent) : 0,
      salary: m ? Number(m.salary) : 0,
      earnings,
      net: m ? Number(m.net_total) : 0,
      month: (m as Month) || null,
      upcoming,
      items: list,
      history,
    };
  },

  async listMonths() {
    const uid = await userId();
    const admin = createAdminClient();
    const { data } = await admin
      .from("months")
      .select("*")
      .eq("user_id", uid)
      .order("year", { ascending: false })
      .order("month", { ascending: false });
    return (data || []) as Month[];
  },

  async getMonthDetail(year: number, month: number) {
    const uid = await userId();
    const admin = createAdminClient();
    const { data: m } = await admin
      .from("months")
      .select("*")
      .eq("user_id", uid)
      .eq("year", year)
      .eq("month", month)
      .maybeSingle();
    if (!m) return { month: null, items: [] as MonthItem[], earnings: [] as MonthEarning[] };
    const [{ data: items }, earningsRes] = await Promise.all([
      admin.from("month_items").select("*").eq("month_id", m.id),
      admin.from("month_earnings").select("*").eq("month_id", m.id).eq("user_id", uid).order("created_at"),
    ]);
    throwIfError(earningsRes.error, "No se pudieron leer las ganancias del mes");
    return {
      month: m as Month,
      items: (items || []) as MonthItem[],
      earnings: (earningsRes.data || []) as MonthEarning[],
    };
  },

  async getProjection(ref?: { year: number; month: number }, options?: { preview?: boolean; assumePaid?: boolean }) {
    const uid = await userId();
    const current = ref ?? currentYearMonth();
    const target = nextYearMonth(current.year, current.month);
    const [{ month: currentMonth, items: currentItems }, { month: nextMonth }] = await Promise.all([
      this.getMonthDetail(current.year, current.month),
      this.getMonthDetail(target.year, target.month),
    ]);

    const admin = createAdminClient();
    const { data: stored, error } = await admin
      .from("projection_plans")
      .select("*")
      .eq("user_id", uid)
      .eq("target_year", target.year)
      .eq("target_month", target.month)
      .maybeSingle();

    const row = error ? null : (stored as ProjectionPlanRecord | null);
    const plan: ProjectionPlan = row
      ? {
          targetYear: row.target_year,
          targetMonth: row.target_month,
          incomeSalary: row.income_salary,
          incomeExtra: Number(row.income_extra || 0),
          loans: row.loans || {},
          savingsMonthly: Number(row.savings_monthly || 0),
          spendingMonthly: row.spending_monthly == null ? null : Number(row.spending_monthly),
        }
      : emptyProjectionPlan(target.year, target.month);

    const { data: priorMonths } = await admin
      .from("months")
      .select("id, year, month")
      .eq("user_id", uid);
    const history: HistorySpend[] = [];
    for (const month of priorMonths || []) {
      if (month.year > current.year || (month.year === current.year && month.month >= current.month)) continue;
      const { data: rows } = await admin.from("month_items").select("*").eq("month_id", month.id);
      for (const item of (rows || []) as MonthItem[]) {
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
    const uid = await userId();
    const admin = createAdminClient();
    const [{ data: months }, { data: items }, { data: plans }] = await Promise.all([
      admin.from("months").select("id, year, month").eq("user_id", uid),
      admin.from("month_items").select("month_id, name, kind, debt_id, monthly_amount, paid_amount").eq("user_id", uid).eq("kind", "card"),
      admin.from("projection_plans").select("target_year, target_month, loans").eq("user_id", uid),
    ]);
    const monthById = new Map((months || []).map((month) => [month.id, month]));
    const spends: CardSpendPoint[] = [];
    for (const item of items || []) {
      const month = monthById.get(item.month_id);
      if (!month) continue;
      spends.push({
        year: month.year,
        month: month.month,
        name: item.name,
        debtKey: item.debt_id || item.name.trim().toLowerCase(),
        amount: cardSpendAmount(item.monthly_amount, item.paid_amount),
      });
    }
    const goals: CardGoalPoint[] = [];
    for (const plan of plans || []) {
      const loans = (plan.loans || {}) as Record<string, { goal?: number | null }>;
      for (const [key, loan] of Object.entries(loans)) {
        const goal = Number(loan.goal || 0);
        if (goal <= 0) continue;
        const named = (items || []).find(
          (item) => item.debt_id === key || item.name.trim().toLowerCase() === key.toLowerCase(),
        );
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
    const uid = await userId();
    const admin = createAdminClient();
    const target = nextYearMonth(year, month);
    const existing = await this.getMonthDetail(target.year, target.month);
    const source = await this.getMonthDetail(year, month);
    if (!source.items.length) return { ...existing, created: false };

    const projection = await this.getProjection({ year, month }, { preview: true, assumePaid: false });
    if (!projection.projection.items.length) return { ...existing, created: false };
    let monthRow = existing.month;
    if (!monthRow) {
      const inserted = await admin
        .from("months")
        .insert({ user_id: uid, year: target.year, month: target.month, salary: 0 })
        .select("*")
        .single();
      throwIfError(inserted.error, "No se pudo crear el mes siguiente");
      monthRow = inserted.data as Month;
    }

    const skipsRes = await admin.from("month_debt_skips").select("debt_key, name").eq("month_id", monthRow.id).eq("user_id", uid);
    throwIfError(skipsRes.error, "No se pudieron leer las deudas quitadas");
    const skips = (skipsRes.data || []) as Array<{ debt_key: string; name: string }>;
    const current = existing.items.length ? existing : await this.getMonthDetail(target.year, target.month);

    const missing = [
      ...missingCarriedItems({
        existing: current.items,
        projected: projection.projection.items,
        sources: projection.currentItems,
        skips,
        userId: uid,
        monthId: monthRow.id,
        makeId: () => crypto.randomUUID(),
      }),
      ...(projection.projection.currentMonthPaid || options?.preview || current.items.length === 0
        ? missingSettledItems({
            existing: current.items,
            projected: projection.projection.items,
            sources: projection.currentItems,
            userId: uid,
            monthId: monthRow.id,
            makeId: () => crypto.randomUUID(),
          })
        : []),
    ];
    const patches = current.items.length
      ? rollingDebtPatches(current.items, projection.currentItems, projection.history, {
          refreshAutoCuota: options?.refreshAutoCuota,
        })
      : [];

    if (missing.length) {
      const rows = missing.map((item) => {
        const { id: _id, ...rest } = item;
        return rest;
      });
      const insertedItems = await admin.from("month_items").insert(rows).select("*");
      throwIfError(insertedItems.error, "No se pudieron crear las deudas del mes siguiente");
    }
    for (const patch of patches) {
      const updated = await admin
        .from("month_items")
        .update({
          total_amount: patch.total_amount,
          monthly_amount: patch.monthly_amount,
          paid_amount: patch.paid_amount,
          remaining_amount: patch.remaining_amount,
          next_month_balance: patch.next_month_balance,
          months_remaining: patch.months_remaining,
          updated_at: new Date().toISOString(),
        })
        .eq("id", patch.id)
        .eq("user_id", uid);
      throwIfError(updated.error, "No se pudo actualizar la deuda rodante");
    }
    if (missing.length || patches.length) await refreshMonth(monthRow.id, uid);
    const detail = await this.getMonthDetail(target.year, target.month);
    return { ...detail, created: existing.items.length === 0 && detail.items.length > 0 };
  },

  async ensureMonthVisible(year: number, month: number) {
    const uid = await userId();
    const admin = createAdminClient();
    const targetIndex = year * 12 + month;
    const { data: months } = await admin.from("months").select("id, year, month").eq("user_id", uid);
    const rows = months || [];
    const ids = rows.map((row) => row.id);
    const { data: itemRows } = ids.length
      ? await admin.from("month_items").select("month_id").in("month_id", ids)
      : { data: [] as Array<{ month_id: string }> };
    const withItems = new Set((itemRows || []).map((row) => row.month_id));
    const viewed = rows.find((row) => row.year === year && row.month === month);
    const viewedHasItems = Boolean(viewed && withItems.has(viewed.id));
    const previous = month === 1 ? { year: year - 1, month: 12 } : { year, month: month - 1 };
    const previousMonth = rows.find((row) => row.year === previous.year && row.month === previous.month);
    const previousHasItems = Boolean(previousMonth && withItems.has(previousMonth.id));
    const paidRes = ids.length
      ? await admin.from("month_items").select("month_id, paid_amount").in("month_id", ids).gt("paid_amount", 0)
      : { data: [] as Array<{ month_id: string }> };
    const paidIds = new Set((paidRes.data || []).map((row) => row.month_id));
    const latestPaid = rows
      .filter((row) => row.year * 12 + row.month < targetIndex && paidIds.has(row.id))
      .sort((a, b) => a.year - b.year || a.month - b.month)
      .at(-1);

    let start = previousHasItems ? previous : null;
    const viewedHasPayments = Boolean(viewed && paidIds.has(viewed.id));
    if (latestPaid && !viewedHasPayments) start = { year: latestPaid.year, month: latestPaid.month };
    else if (!start && !viewedHasItems) {
      const earlier = rows
        .filter((row) => row.year * 12 + row.month < targetIndex && withItems.has(row.id))
        .sort((a, b) => a.year - b.year || a.month - b.month)
        .at(-1);
      if (earlier) {
        const gapFilled = rows.some((row) => {
          const index = row.year * 12 + row.month;
          return index > earlier.year * 12 + earlier.month && index < targetIndex && withItems.has(row.id);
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
    const uid = await userId();
    const admin = createAdminClient();
    const { data: month } = await admin.from("months").select("*").eq("id", monthId).eq("user_id", uid).maybeSingle();
    if (!month) return;
    const { data: items } = await admin.from("month_items").select("*").eq("month_id", monthId);
    const rows = (items || []) as MonthItem[];
    if (!rows.length) return;
    const unpaid = rows.some(
      (item) => Number(item.remaining_amount) > 0 || Number(item.paid_amount) < Number(item.monthly_amount),
    );

    let cursor = { year: month.year as number, month: month.month as number };
    for (let step = 0; step < 36; step++) {
      const next = nextYearMonth(cursor.year, cursor.month);
      const following = await this.getMonthDetail(next.year, next.month);
      if (!following.items.length) {
        if (step === 0 && !unpaid) await this.ensureNextMonth(cursor.year, cursor.month);
        return;
      }
      await this.ensureNextMonth(cursor.year, cursor.month, { preview: true, refreshAutoCuota: true });
      cursor = next;
    }
  },

  async saveProjectionPlan(plan: ProjectionPlan) {
    const uid = await userId();
    const admin = createAdminClient();
    const { error } = await admin.from("projection_plans").upsert(
      {
        user_id: uid,
        target_year: plan.targetYear,
        target_month: plan.targetMonth,
        income_salary: plan.incomeSalary,
        income_extra: plan.incomeExtra,
        loans: plan.loans,
        savings_monthly: plan.savingsMonthly ?? 0,
        spending_monthly: plan.spendingMonthly ?? null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id,target_year,target_month" },
    );
    if (error) throw new Error(error.message);
    return this.getProjection({
      year: plan.targetMonth === 1 ? plan.targetYear - 1 : plan.targetYear,
      month: plan.targetMonth === 1 ? 12 : plan.targetMonth - 1,
    });
  },

  async updateSalary(year: number, month: number, salary: number) {
    const uid = await userId();
    const admin = createAdminClient();
    const { data: existing } = await admin
      .from("months")
      .select("*")
      .eq("user_id", uid)
      .eq("year", year)
      .eq("month", month)
      .maybeSingle();

    let monthRow = existing as Month | null;
    if (!monthRow) {
      const { data } = await admin
        .from("months")
        .insert({ user_id: uid, year, month, salary })
        .select("*")
        .single();
      monthRow = data as Month;
    } else {
      await admin.from("months").update({ salary }).eq("id", monthRow.id);
      monthRow = { ...monthRow, salary };
    }
    await refreshMonth(monthRow.id, uid);
    return monthRow;
  },

  async addEarning(year: number, month: number, name: string, amount: number) {
    const uid = await userId();
    const admin = createAdminClient();
    const { data: existing } = await admin
      .from("months")
      .select("*")
      .eq("user_id", uid)
      .eq("year", year)
      .eq("month", month)
      .maybeSingle();
    let monthRow = existing as Month | null;
    if (!monthRow) {
      const inserted = await admin
        .from("months")
        .insert({ user_id: uid, year, month, salary: 0 })
        .select("*")
        .single();
      throwIfError(inserted.error, "No se pudo crear el mes");
      monthRow = inserted.data as Month;
    }
    const created = await admin
      .from("month_earnings")
      .insert({
        user_id: uid,
        month_id: monthRow.id,
        name: name.trim(),
        amount: Math.round(amount),
      })
      .select("*")
      .single();
    throwIfError(created.error, "No se pudo guardar la ganancia");
    return created.data as MonthEarning;
  },

  async deleteEarning(id: string) {
    const uid = await userId();
    const admin = createAdminClient();
    const removed = await admin.from("month_earnings").delete().eq("id", id).eq("user_id", uid).select("id");
    throwIfError(removed.error, "No se pudo borrar la ganancia");
    if (!removed.data?.length) throw new Error("Ganancia no encontrada");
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
    const uid = await userId();
    const admin = createAdminClient();
    const { data: item } = await admin.from("month_items").select("*").eq("id", itemId).single();
    if (!item) throw new Error("Item no encontrado");
    const next = { ...item, ...patch };
    next.remaining_amount = Math.max(0, Number(next.monthly_amount) - Number(next.paid_amount));
    const { data } = await admin
      .from("month_items")
      .update({
        ...patch,
        remaining_amount: next.remaining_amount,
        updated_at: new Date().toISOString(),
      })
      .eq("id", itemId)
      .eq("user_id", uid)
      .select("*")
      .single();

    if ("icon_url" in patch) {
      const iconUrl = patch.icon_url ?? null;
      const name = String((data as MonthItem)?.name || item.name);
      await admin
        .from("month_items")
        .update({ icon_url: iconUrl, updated_at: new Date().toISOString() })
        .eq("user_id", uid)
        .ilike("name", name);
      if (item.debt_id) {
        await admin.from("debts").update({ icon_url: iconUrl, updated_at: new Date().toISOString() }).eq("id", item.debt_id);
      } else {
        await admin
          .from("debts")
          .update({ icon_url: iconUrl, updated_at: new Date().toISOString() })
          .eq("user_id", uid)
          .ilike("name", name);
      }
    }

    await refreshMonth(item.month_id, uid);
    await this.rollForwardIfPaid(item.month_id);
    return data as MonthItem;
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
    const uid = await userId();
    const admin = createAdminClient();
    let { data: m } = await admin
      .from("months")
      .select("*")
      .eq("user_id", uid)
      .eq("year", input.year)
      .eq("month", input.month)
      .maybeSingle();
    if (!m) {
      const inserted = await admin
        .from("months")
        .insert({ user_id: uid, year: input.year, month: input.month, salary: 0 })
        .select("*")
        .single();
      m = inserted.data;
    }
    const paid = input.paid_amount ?? 0;
    const { data } = await admin
      .from("month_items")
      .insert({
        user_id: uid,
        month_id: m!.id,
        name: input.name,
        kind: input.kind,
        is_subscription: input.is_subscription,
        total_amount: input.total_amount,
        monthly_amount: input.monthly_amount,
        paid_amount: paid,
        remaining_amount: Math.max(0, input.monthly_amount - paid),
        next_month_balance: Math.max(0, input.total_amount - paid),
        due_date: input.due_date ?? null,
      })
      .select("*")
      .single();
    await refreshMonth(m!.id, uid);
    return data as MonthItem;
  },

  async getPetCare() {
    const uid = await userId();
    const admin = createAdminClient();
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth() + 1;
    const prev = previousYearMonth(year, month);
    const { data: prevMonth } = await admin
      .from("months")
      .select("id")
      .eq("user_id", uid)
      .eq("year", prev.year)
      .eq("month", prev.month)
      .maybeSingle();
    let carried = 0;
    if (prevMonth) {
      const { data: prevItems } = await admin.from("month_items").select("*").eq("month_id", prevMonth.id);
      const items = (prevItems || []) as MonthItem[];
      const ids = items.map((item) => item.id);
      const { count } = ids.length
        ? await admin.from("payments").select("id", { count: "exact", head: true }).in("month_item_id", ids)
        : { count: 0 };
      if (items.length > 0 && !count) {
        let { data: current } = await admin
          .from("months")
          .select("*")
          .eq("user_id", uid)
          .eq("year", year)
          .eq("month", month)
          .maybeSingle();
        if (!current) {
          const inserted = await admin
            .from("months")
            .insert({ user_id: uid, year, month, salary: 0, spent: 0, still_to_pay: 0, net_total: 0 })
            .select("*")
            .single();
          throwIfError(inserted.error, "No se pudo crear el mes");
          current = inserted.data;
        }
        const { data: currentItems } = await admin.from("month_items").select("name").eq("month_id", current.id);
        const names = new Set((currentItems || []).map((item) => String(item.name).trim().toLowerCase()));
        const copies = items
          .filter((item) => !isSettledMarker(item))
          .filter((item) => !(Number(item.remaining_amount) <= 0 && Number(item.paid_amount) > 0))
          .filter((item) => !names.has(item.name.trim().toLowerCase()))
          .map((item) => ({
            user_id: uid,
            month_id: current.id,
            debt_id: item.debt_id,
            name: item.name,
            kind: item.kind,
            is_subscription: item.is_subscription,
            total_amount: item.total_amount,
            monthly_amount: item.monthly_amount,
            paid_amount: 0,
            remaining_amount: item.monthly_amount,
            next_month_balance: item.next_month_balance,
            months_remaining: item.months_remaining,
            emission_date: item.emission_date,
            due_date: item.due_date,
            next_due_date: item.next_due_date,
            icon_url: item.icon_url,
          }));
        if (copies.length) {
          const inserted = await admin.from("month_items").insert(copies);
          throwIfError(inserted.error, "No se pudieron pasar las deudas al mes siguiente");
          carried = copies.length;
          await refreshMonth(current.id, uid);
        }
      }
    }
    const { data: current } = await admin
      .from("months")
      .select("id")
      .eq("user_id", uid)
      .eq("year", year)
      .eq("month", month)
      .maybeSingle();
    const { data: currentItems } = current
      ? await admin.from("month_items").select("id, name, paid_amount, remaining_amount, due_date").eq("month_id", current.id)
      : { data: [] as Pick<MonthItem, "id" | "name" | "paid_amount" | "remaining_amount" | "due_date">[] };
    const monthItems = currentItems || [];
    const monthIds = monthItems.map((item) => item.id);
    const { count: paymentsThisMonth } = monthIds.length
      ? await admin.from("payments").select("id", { count: "exact", head: true }).in("month_item_id", monthIds)
      : { count: 0 };
    const alerts = collectPaymentAlerts(monthItems);
    return {
      paidThisMonth: monthItems.filter((item) => Number(item.paid_amount) > 0).length,
      unpaidThisMonth: monthItems.filter((item) => Number(item.remaining_amount) > 0).length,
      paymentsThisMonth: paymentsThisMonth ?? 0,
      carried,
      dueSoon: alerts.length > 0,
      alerts,
    };
  },

  async getLatestPayment() {
    const uid = await userId();
    const admin = createAdminClient();
    const { data, count } = await admin
      .from("payments")
      .select("paid_at", { count: "exact" })
      .eq("user_id", uid)
      .order("paid_at", { ascending: false })
      .limit(1);
    return {
      lastPaidAt: data?.[0]?.paid_at ?? null,
      paymentCount: count ?? 0,
    };
  },

  async deleteHistory() {
    const uid = await userId();
    const admin = createAdminClient();
    const { count } = await admin.from("months").select("id", { count: "exact", head: true }).eq("user_id", uid);
    for (const table of ["payments", "month_earnings", "month_debt_skips", "month_items", "months", "debts"] as const) {
      const { error } = await admin.from(table).delete().eq("user_id", uid);
      if (error) throw new Error(`No se pudo borrar ${table}: ${error.message}`);
    }
    return { ok: true, months: count ?? 0 };
  },

  async deleteMonthItem(monthItemId: string) {
    const uid = await userId();
    const admin = createAdminClient();
    const { data: item } = await admin
      .from("month_items")
      .select("id, month_id, debt_id, name")
      .eq("id", monthItemId)
      .eq("user_id", uid)
      .maybeSingle();
    if (!item) throw new Error("Item no encontrado");
    const payments = await admin.from("payments").delete().eq("month_item_id", monthItemId).eq("user_id", uid);
    throwIfError(payments.error, "No se pudieron borrar los pagos");
    const removed = await admin.from("month_items").delete().eq("id", monthItemId).eq("user_id", uid);
    throwIfError(removed.error, "No se pudo eliminar la deuda");
    const skip = await admin.from("month_debt_skips").upsert({
      user_id: uid,
      month_id: item.month_id,
      debt_key: debtKey(item as MonthItem),
      name: item.name,
    });
    throwIfError(skip.error, "No se pudo recordar la deuda quitada");
    await refreshMonth(item.month_id, uid);
    return { ok: true, id: monthItemId };
  },

  async registerPayment(monthItemId: string, amount: number, note?: string) {
    const uid = await userId();
    const admin = createAdminClient();
    const { data: item } = await admin.from("month_items").select("*").eq("id", monthItemId).single();
    if (!item) throw new Error("Item no encontrado");
    const { data: payment } = await admin
      .from("payments")
      .insert({
        user_id: uid,
        month_item_id: monthItemId,
        amount,
        paid_at: new Date().toISOString().slice(0, 10),
        note: note ?? null,
      })
      .select("*")
      .single();
    const paid_amount = Number(item.paid_amount) + amount;
    const remaining_amount = Math.max(0, Number(item.monthly_amount) - paid_amount);
    const { data: updated } = await admin
      .from("month_items")
      .update({ paid_amount, remaining_amount, updated_at: new Date().toISOString() })
      .eq("id", monthItemId)
      .select("*")
      .single();
    await refreshMonth(item.month_id, uid);
    await this.rollForwardIfPaid(item.month_id);
    return { payment, item: updated as MonthItem };
  },

  async revertPayments(monthItemId: string, paidAmount = 0) {
    const uid = await userId();
    const admin = createAdminClient();
    const { data: item } = await admin.from("month_items").select("*").eq("id", monthItemId).single();
    if (!item) throw new Error("Item no encontrado");
    const target = Math.max(0, Number(paidAmount) || 0);
    await admin.from("payments").delete().eq("month_item_id", monthItemId).eq("user_id", uid);
    if (target > 0) {
      await admin.from("payments").insert({
        user_id: uid,
        month_item_id: monthItemId,
        amount: target,
        paid_at: new Date().toISOString().slice(0, 10),
        note: "Ajuste manual de pago",
      });
    }
    const remaining_amount = Math.max(0, Number(item.monthly_amount) - target);
    const { data: updated } = await admin
      .from("month_items")
      .update({
        paid_amount: target,
        remaining_amount,
        updated_at: new Date().toISOString(),
      })
      .eq("id", monthItemId)
      .eq("user_id", uid)
      .select("*")
      .single();
    await refreshMonth(item.month_id, uid);
    await this.rollForwardIfPaid(item.month_id);
    return updated as MonthItem;
  },

  async getProfile() {
    const uid = await userId();
    const admin = createAdminClient();
    const { data, error } = await admin
      .from("profiles")
      .select("id, email, display_name")
      .eq("id", uid)
      .maybeSingle();
    throwIfError(error, "No se pudo leer el perfil");
    return data ?? { id: uid, email: null, display_name: null };
  },

  async updateDisplayName(displayName: string) {
    const uid = await userId();
    const session = await getSessionUser();
    const admin = createAdminClient();
    const { data, error } = await admin
      .from("profiles")
      .upsert({
        id: uid,
        email: session?.email ?? null,
        display_name: displayName,
      })
      .select("id, email, display_name")
      .single();
    throwIfError(error, "No se pudo guardar el nombre");
    return data;
  },

  async getPrefs(): Promise<NotificationPrefs> {
    const uid = await userId();
    const admin = createAdminClient();
    const existing = await admin.from("notification_prefs").select("*").eq("user_id", uid).maybeSingle();
    throwIfError(existing.error, "No se pudieron leer las preferencias");
    if (existing.data) return existing.data as NotificationPrefs;
    const inserted = await admin
      .from("notification_prefs")
      .insert({ user_id: uid })
      .select("*")
      .single();
    throwIfError(inserted.error, "No se pudieron crear las preferencias");
    if (!inserted.data) throw new Error("No se pudieron crear las preferencias");
    return inserted.data as NotificationPrefs;
  },

  async updatePrefs(patch: Partial<NotificationPrefs>) {
    const uid = await userId();
    const admin = createAdminClient();
    const { data } = await admin
      .from("notification_prefs")
      .upsert({ user_id: uid, ...patch, updated_at: new Date().toISOString() })
      .select("*")
      .single();
    return data as NotificationPrefs;
  },

  async savePushSubscription(sub: Omit<PushSubscriptionRecord, "id" | "user_id">) {
    const uid = await userId();
    const admin = createAdminClient();
    await admin.from("push_subscriptions").upsert(
      {
        user_id: uid,
        endpoint: sub.endpoint,
        p256dh: sub.p256dh,
        auth: sub.auth,
      },
      { onConflict: "user_id,endpoint" },
    );
  },

  async listPushSubscriptions() {
    const uid = await userId();
    const admin = createAdminClient();
    const { data } = await admin.from("push_subscriptions").select("*").eq("user_id", uid);
    return (data || []) as PushSubscriptionRecord[];
  },

  async listDueReminders(daysAhead: number[]) {
    const uid = await userId();
    const admin = createAdminClient();
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const dates = daysAhead.map((d) => {
      const x = new Date(today);
      x.setDate(x.getDate() + d);
      return x.toISOString().slice(0, 10);
    });
    const { data } = await admin
      .from("month_items")
      .select("*")
      .eq("user_id", uid)
      .in("due_date", dates)
      .gt("remaining_amount", 0);
    return (data || []) as MonthItem[];
  },

  async listUnpaidWithoutPaidLoaded() {
    const uid = await userId();
    const admin = createAdminClient();
    const { year, month } = currentYearMonth();
    const { data: m } = await admin
      .from("months")
      .select("id")
      .eq("user_id", uid)
      .eq("year", year)
      .eq("month", month)
      .maybeSingle();
    if (!m) return [];
    const { data } = await admin
      .from("month_items")
      .select("*")
      .eq("month_id", m.id)
      .gt("monthly_amount", 0)
      .eq("paid_amount", 0);
    return (data || []) as MonthItem[];
  },

  async logNotification(channel: string, kind: string, payload: Record<string, unknown>) {
    const uid = await userId();
    const admin = createAdminClient();
    await admin.from("notification_log").insert({
      user_id: uid,
      channel,
      kind,
      payload,
    });
  },

  /** Borra deudas del usuario e inserta el resultado de una importación Excel. */
  async replaceFromImport(incoming: AppDatabase) {
    const uid = await userId();
    const admin = createAdminClient();

    for (const table of [
      "notification_log",
      "payments",
      "month_earnings",
      "month_items",
      "months",
      "debts",
    ] as const) {
      const { error } = await admin.from(table).delete().eq("user_id", uid);
      if (error) throw new Error(`No se pudo limpiar ${table}: ${error.message}`);
    }

    if (incoming.debts.length) {
      const { error } = await admin.from("debts").insert(
        incoming.debts.map((d) => ({ ...d, user_id: uid })),
      );
      if (error) throw new Error(`debts: ${error.message}`);
    }
    if (incoming.months.length) {
      const { error } = await admin.from("months").insert(
        incoming.months.map((m) => ({ ...m, user_id: uid })),
      );
      if (error) throw new Error(`months: ${error.message}`);
    }
    if (incoming.month_items.length) {
      const { error } = await admin.from("month_items").insert(
        incoming.month_items.map((i) => ({ ...i, user_id: uid })),
      );
      if (error) throw new Error(`month_items: ${error.message}`);
    }
    if (incoming.payments.length) {
      const { error } = await admin.from("payments").insert(
        incoming.payments.map((p) => ({ ...p, user_id: uid })),
      );
      if (error) throw new Error(`payments: ${error.message}`);
    }

    const { data: prefs } = await admin
      .from("notification_prefs")
      .select("user_id")
      .eq("user_id", uid)
      .maybeSingle();
    if (!prefs && incoming.notification_prefs?.[0]) {
      await admin.from("notification_prefs").insert({
        ...incoming.notification_prefs[0],
        user_id: uid,
      });
    }

    return {
      months: incoming.months.length,
      debts: incoming.debts.length,
      items: incoming.month_items.length,
      payments: incoming.payments.length,
    };
  },
};
