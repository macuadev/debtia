import { cookies } from "next/headers";
import { currentYearMonth, nextYearMonth } from "@/lib/projection";
import { parseViewMonthCookie, parseYearMonth, type YearMonth } from "@/lib/month-selection";

export async function readSelectedMonth(
  searchParams: Promise<{ y?: string; m?: string }> | { y?: string; m?: string },
): Promise<YearMonth | null> {
  const params = await searchParams;
  const fromQuery = parseYearMonth(params.y, params.m);
  if (fromQuery) return fromQuery;
  const jar = await cookies();
  return parseViewMonthCookie(jar.get("debtia_view_month")?.value);
}

export function debtsMonth(selected: YearMonth | null): YearMonth {
  return selected ?? currentYearMonth();
}

export function projectionTarget(selected: YearMonth | null): YearMonth {
  if (selected) return selected;
  const current = currentYearMonth();
  return nextYearMonth(current.year, current.month);
}
