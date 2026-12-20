import { ExcelImportButton } from "@/components/ExcelImportButton";
import { PetSettings } from "@/components/pet/PetSettings";
import { PrefsForm } from "@/components/PrefsForm";
import { PushEnable } from "@/components/PushEnable";
import { getStore, storageMode } from "@/lib/store";

export default async function AjustesPage() {
  const mode = storageMode();
  let prefs;
  try {
    prefs = await getStore().getPrefs();
  } catch (err) {
    console.error("[ajustes] getPrefs", err);
    prefs = {
      user_id: "unknown",
      email_enabled: true,
      push_enabled: true,
      remind_days: [3, 1, 0],
      weekly_unpaid_reminder: true,
    };
  }

  return (
    <div className="space-y-6">
      <section>
        <h1 className="font-[family-name:var(--font-display)] text-4xl">Ajustes</h1>
        <p className="mt-2 text-[var(--muted)]">
          Notificaciones, PWA y estado del almacenamiento ({mode}).
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="font-[family-name:var(--font-display)] text-xl">Importar Excel</h2>
        <ExcelImportButton />
      </section>

      <section className="space-y-3">
        <h2 className="font-[family-name:var(--font-display)] text-xl">Preferencias</h2>
        <PrefsForm prefs={prefs} />
      </section>

      <section className="space-y-3">
        <h2 className="font-[family-name:var(--font-display)] text-xl">Mascota</h2>
        <PetSettings />
      </section>

      <section className="space-y-3">
        <h2 className="font-[family-name:var(--font-display)] text-xl">Push / PWA</h2>
        <p className="text-sm text-[var(--muted)]">
          En el celular: abrí el sitio en Chrome/Safari → Instalar app / Agregar a inicio.
          Después activá push acá.
        </p>
        <PushEnable />
      </section>
    </div>
  );
}
