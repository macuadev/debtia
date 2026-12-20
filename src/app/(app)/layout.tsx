import { AppNav } from "@/components/AppNav";
import { DebtPetHost } from "@/components/pet/DebtPetHost";
import { getSessionUser } from "@/lib/auth/session";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();

  return (
    <>
      <AppNav userName={user?.displayName} />
      <DebtPetHost>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 pb-40">{children}</main>
      </DebtPetHost>
    </>
  );
}
