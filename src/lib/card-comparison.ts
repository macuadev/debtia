export type CardSpendPoint = {
  year: number;
  month: number;
  name: string;
  debtKey: string;
  amount: number;
};

export type CardGoalPoint = {
  year: number;
  month: number;
  debtKey: string;
  name?: string;
  goal: number;
};

export type CardYearSummary = {
  year: number;
  total: number;
  average: number;
  monthsWithData: number;
  monthAmount: number | null;
};

export type CardComparison = {
  key: string;
  name: string;
  years: CardYearSummary[];
  previousYear: number;
  currentYear: number;
  goalYear: number;
  previousAmount: number | null;
  currentAmount: number | null;
  goal: number | null;
};

function money(value: unknown): number {
  const n = Math.round(Number(value) || 0);
  return Number.isFinite(n) ? n : 0;
}

export function cardKey(name: string): string {
  return name.trim().toLowerCase();
}

export function cardSpendAmount(monthlyAmount: unknown, paidAmount: unknown): number {
  const monthly = money(monthlyAmount);
  return monthly > 0 ? monthly : money(paidAmount);
}

function monthAmount(points: CardSpendPoint[], year: number, month: number): number | null {
  const rows = points.filter((point) => point.year === year && point.month === month);
  if (!rows.length) return null;
  return rows.reduce((sum, point) => sum + money(point.amount), 0);
}

function yearSummary(points: CardSpendPoint[], year: number, month: number): CardYearSummary {
  const byMonth = new Map<number, number>();
  for (const point of points) {
    if (point.year !== year) continue;
    byMonth.set(point.month, (byMonth.get(point.month) || 0) + money(point.amount));
  }
  const monthsWithData = byMonth.size;
  const total = [...byMonth.values()].reduce((sum, amount) => sum + amount, 0);
  return {
    year,
    total,
    average: monthsWithData ? Math.round(total / monthsWithData) : 0,
    monthsWithData,
    monthAmount: monthAmount(points, year, month),
  };
}

function goalForCard(
  goals: CardGoalPoint[],
  card: { key: string; debtKeys: Set<string> },
  year: number,
  month: number,
): number | null {
  const match = goals.find((goal) => {
    if (goal.year !== year || goal.month !== month || money(goal.goal) <= 0) return false;
    const key = goal.debtKey.trim().toLowerCase();
    const name = goal.name?.trim().toLowerCase();
    return key === card.key || name === card.key || card.debtKeys.has(goal.debtKey) || card.debtKeys.has(key);
  });
  return match ? money(match.goal) : null;
}

export function buildCardComparisons(input: {
  spends: CardSpendPoint[];
  goals: CardGoalPoint[];
  month: number;
  previousYear: number;
  currentYear: number;
  goalYear: number;
}): CardComparison[] {
  const cards = new Map<string, { name: string; debtKeys: Set<string>; points: CardSpendPoint[] }>();
  for (const point of input.spends) {
    const key = cardKey(point.name);
    if (!key) continue;
    const current = cards.get(key) ?? { name: point.name.trim(), debtKeys: new Set<string>(), points: [] };
    current.debtKeys.add(point.debtKey);
    current.debtKeys.add(point.debtKey.trim().toLowerCase());
    current.points.push(point);
    cards.set(key, current);
  }

  const years = new Set<number>([input.previousYear, input.currentYear, input.goalYear]);
  for (const point of input.spends) years.add(point.year);

  return [...cards.entries()]
    .map(([key, card]) => {
      const summaries = [...years]
        .sort((a, b) => a - b)
        .map((year) => yearSummary(card.points, year, input.month))
        .filter((summary) => summary.monthsWithData > 0 || summary.year === input.goalYear);
      return {
        key,
        name: card.name,
        years: summaries,
        previousYear: input.previousYear,
        currentYear: input.currentYear,
        goalYear: input.goalYear,
        previousAmount: monthAmount(card.points, input.previousYear, input.month),
        currentAmount: monthAmount(card.points, input.currentYear, input.month),
        goal: goalForCard(input.goals, { key, debtKeys: card.debtKeys }, input.goalYear, input.month),
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name, "es"));
}
