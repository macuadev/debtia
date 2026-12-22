import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { getStore } from "@/lib/store";
import { classifyDebt } from "@/lib/money";
import { z } from "zod";

const patchSchema = z.object({
  id: z.string(),
  monthly_amount: z.number().optional(),
  paid_amount: z.number().optional(),
  total_amount: z.number().optional(),
  due_date: z.string().nullable().optional(),
  name: z.string().optional(),
  is_subscription: z.boolean().optional(),
  kind: z.enum(["card", "subscription", "loan", "other", "savings"]).optional(),
  next_month_balance: z.number().optional(),
  months_remaining: z.number().nullable().optional(),
  icon_url: z.string().nullable().optional(),
});

const createSchema = z.object({
  year: z.number(),
  month: z.number(),
  name: z.string().min(1),
  monthly_amount: z.number(),
  total_amount: z.number().optional(),
  paid_amount: z.number().optional(),
  due_date: z.string().nullable().optional(),
  is_subscription: z.boolean().optional(),
  kind: z.enum(["card", "subscription", "loan", "other", "savings"]).optional(),
});

export async function DELETE(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const body = (await request.json()) as { id?: unknown };
  if (typeof body.id !== "string" || !body.id) {
    return NextResponse.json({ error: "Falta la deuda" }, { status: 400 });
  }
  try {
    return NextResponse.json(await getStore().deleteMonthItem(body.id));
  } catch (err) {
    const message = err instanceof Error ? err.message : "No se pudo eliminar";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function PATCH(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const parsed = patchSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.message }, { status: 400 });
  }
  const { id, ...patch } = parsed.data;
  const item = await getStore().updateMonthItem(id, patch);
  return NextResponse.json(item);
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const parsed = createSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.message }, { status: 400 });
  }
  const d = parsed.data;
  const kind = d.kind ?? classifyDebt(d.name, d.is_subscription ?? false);
  const is_subscription = kind === "subscription";
  const item = await getStore().addMonthItem({
    year: d.year,
    month: d.month,
    name: d.name,
    kind,
    is_subscription,
    total_amount: d.total_amount ?? d.monthly_amount,
    monthly_amount: d.monthly_amount,
    paid_amount: d.paid_amount ?? 0,
    due_date: d.due_date ?? null,
  });
  return NextResponse.json(item);
}
