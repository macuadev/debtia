/**
 * Importa Excel → data/db.json
 * Uso: npx tsx scripts/import-excel.ts
 * Opcional: EXCEL_PATH=... USER_ID=...
 */
import { promises as fs } from "fs";
import path from "path";
import { parseExcelBuffer } from "../src/lib/excel-import";

const EXCEL_PATH =
  process.env.EXCEL_PATH ||
  path.join(process.env.USERPROFILE || process.env.HOME || "", "Documents", "Deudas Mauri.xlsx");
const OUT_PATH = path.join(process.cwd(), "data", "db.json");
const USER_ID = process.env.USER_ID || "local-user";

async function main() {
  console.log("Leyendo", EXCEL_PATH);
  const buf = await fs.readFile(EXCEL_PATH);
  const result = parseExcelBuffer(buf, {
    userId: USER_ID,
    email: "mauri@local",
    displayName: "Mauri",
  });

  for (const m of result.db.months) {
    const count = result.db.month_items.filter((i) => i.month_id === m.id).length;
    console.log(`✓ ${m.notes}: ${count} deudas, salario ${m.salary}`);
  }

  await fs.mkdir(path.dirname(OUT_PATH), { recursive: true });
  await fs.writeFile(OUT_PATH, JSON.stringify(result.db, null, 2), "utf8");
  console.log(`\nGuardado ${OUT_PATH}`);
  console.log(
    `Meses: ${result.months}, items: ${result.items}, deudas: ${result.debts}, pagos: ${result.payments}`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
