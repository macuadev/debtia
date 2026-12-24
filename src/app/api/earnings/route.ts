import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { getStore } from "@/lib/store";
import { z } from "zod";

const createSchema = z.object({
  year: z.number().int(),
  month: z.number().int().min(1).max(12),
  name: z.string().trim().min(1),
  amount: z.number().positive(),
});

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const parsed = createSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Revisá el concepto y el monto" }, { status: 400 });
  }
  try {
    const earning = await getStore().addEarning(
      parsed.data.year,
      parsed.data.month,
      parsed.data.name,
      parsed.data.amount,
    );
    return NextResponse.json(earning);
  } catch (err) {
    const message = err instanceof Error ? err.message : "No se pudo guardar la ganancia";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const body = (await request.json()) as { id?: unknown };
  if (typeof body.id !== "string" || !body.id) {
    return NextResponse.json({ error: "Falta la ganancia" }, { status: 400 });
  }
  try {
    return NextResponse.json(await getStore().deleteEarning(body.id));
  } catch (err) {
    const message = err instanceof Error ? err.message : "No se pudo borrar la ganancia";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
