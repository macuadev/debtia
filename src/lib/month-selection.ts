export const VIEW_MONTH_COOKIE = "debtia_view_month";

export type YearMonth = { year: number; month: number };

export function previousYearMonth(year: number, month: number): YearMonth {
  return month === 1 ? { year: year - 1, month: 12 } : { year, month: month - 1 };
}

export function parseYearMonth(yearValue: unknown, monthValue: unknown): YearMonth | null {
  const year = Number(yearValue);
  const month = Number(monthValue);
  if (!Number.isInteger(year) || !Number.isInteger(month)) return null;
  if (year < 2000 || year > 2100 || month < 1 || month > 12) return null;
  return { year, month };
}

export function parseViewMonthCookie(value: string | undefined | null): YearMonth | null {
  if (!value) return null;
  const [year, month] = value.split("-");
  return parseYearMonth(year, month);
}

export function formatViewMonth(value: YearMonth): string {
  return `${value.year}-${String(value.month).padStart(2, "0")}`;
}

export function monthChoices(fromYear = 2023, toYear = new Date().getFullYear() + 1): YearMonth[] {
  const start = Math.min(fromYear, toYear);
  const end = Math.max(fromYear, toYear);
  const choices: YearMonth[] = [];
  for (let year = start; year <= end; year++) {
    for (let month = 1; month <= 12; month++) choices.push({ year, month });
  }
  return choices;
}
