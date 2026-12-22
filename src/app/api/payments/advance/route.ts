import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { getStore } from "@/lib/store";
import { debtKey, nextYearMonth } from "@/lib/projection";
import { z } from "zod";

const schema = z.object({
  year: z.number().int(),
  month: z.number().int().min(1).max(12),
  debtKey: z.string().min(1),
  amount: z.number().positive(),
});

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.message }, { status: 400 });
  }

  const store = getStore();
  const ensured = await store.ensureNextMonth(parsed.data.year, parsed.data.month, { preview: true });
  const target = nextYearMonth(parsed.data.year, parsed.data.month);
  const item = ensured.items.find(
    (row) => debtKey(row) === parsed.data.debtKey || row.name.trim().toLowerCase() === parsed.data.debtKey.toLowerCase(),
  );
  if (!item) {
    return NextResponse.json(
      { error: `No encontré esa deuda en ${target.month}/${target.year}` },
      { status: 404 },
    );
  }
  const result = await store.registerPayment(item.id, parsed.data.amount, "Pago adelantado");
  return NextResponse.json(result);
}
