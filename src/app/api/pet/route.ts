import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { buildPetStatus } from "@/lib/pet";
import { getStore } from "@/lib/store";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

  const store = getStore();
  const [latest, care] = await Promise.all([store.getLatestPayment(), store.getPetCare()]);
  return NextResponse.json(buildPetStatus(latest.lastPaidAt, latest.paymentCount, new Date(), care));
}
