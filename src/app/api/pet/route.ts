import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { buildPetStatus } from "@/lib/pet";
import { getStore } from "@/lib/store";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

  const latest = await getStore().getLatestPayment();
  return NextResponse.json(buildPetStatus(latest.lastPaidAt, latest.paymentCount));
}
