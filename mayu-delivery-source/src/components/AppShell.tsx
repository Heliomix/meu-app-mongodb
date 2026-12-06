import { useEffect, useState, type ReactNode } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { Boxes, ShoppingCart, Receipt, LineChart, Truck, LogOut, UserCog, History, ClipboardCheck, Wallet, LayoutGrid, Archive } from "lucide-react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { APP_NAME } from "@/lib/data";

const mainNav = [
  { to: "/", label: "Estoque", icon: Boxes },
  { to: "/pedido", label: "Pedido", icon: ShoppingCart },
  { to: "/notas", label: "Notas", icon: Receipt },
  { to: "/precos", label: "Preços", icon: LineChart },
] as const;
export const extraNav = [
  { to: "/historico", label: "Histórico", icon: History },
  { to: "/contagem", label: "Contagem", icon: ClipboardCheck },
  { to: "/gastos", label: "Gastos", icon: Wallet },
  { to: "/fornecedores", label: "Fornecedores", icon: Truck },
  { to: "/conta", label: "Conta", icon: UserCog },
  { to: "/backup", label: "Backup", icon: Archive },
] as const;
const nav = [...mainNav, ...extraNav];
const mobileNav = [...mainNav, { to: "/mais", label: "Mais", icon: LayoutGrid }] as const;

export function AppShell({ title, children }: { title: string; children: ReactNode }) {
  const navigate = useNavigate();
  const [session, setSession] = useState<Session | null | undefined>(undefined);

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (session === null) navigate({ to: "/auth" });
  }, [session, navigate]);

  if (!session) {
    return <div className="flex min-h-screen items-center justify-center text-muted-foreground">Carregando…</div>;
  }

  return (
    <div className="min-h-screen pb-20 md:pb-0 md:pl-56">
      <aside className="fixed inset-y-0 left-0 hidden w-56 flex-col border-r bg-ink p-4 text-ink-foreground md:flex">
        <div className="mb-8 flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center glow rounded-full bg-primary font-display text-lg text-primary-foreground">寿</span>
          <span className="font-display text-lg">{APP_NAME}</span>
        </div>
        <nav className="flex flex-1 flex-col gap-1">
          {nav.map((n) => (
            <Link
              key={n.to}
              to={n.to}
              className="flex items-center gap-3 rounded-md px-3 py-2 text-sm opacity-80 hover:bg-ink-foreground/10 hover:opacity-100"
              activeProps={{ className: "bg-primary text-primary-foreground glow !opacity-100 hover:bg-primary" }}
              activeOptions={{ exact: true }}
            >
              <n.icon className="h-4 w-4" /> {n.label}
            </Link>
          ))}
        </nav>
        <button onClick={() => supabase.auth.signOut()} className="flex items-center gap-2 px-3 py-2 text-sm opacity-70 hover:opacity-100">
          <LogOut className="h-4 w-4" /> Sair
        </button>
      </aside>

      <header className="flex items-center justify-between border-b bg-card/70 backdrop-blur px-4 py-3 md:px-8 md:py-5">
        <h1 className="text-xl md:text-2xl">{title}</h1>
        <button onClick={() => supabase.auth.signOut()} className="text-muted-foreground md:hidden" aria-label="Sair">
          <LogOut className="h-5 w-5" />
        </button>
      </header>
      <main className="mx-auto max-w-5xl p-4 md:p-8">{children}</main>

      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t bg-card/90 backdrop-blur md:hidden">
        {mobileNav.map((n) => (
          <Link
            key={n.to}
            to={n.to}
            className="flex flex-col items-center gap-0.5 py-2 text-[11px] text-muted-foreground"
            activeProps={{ className: "!text-primary" }}
            activeOptions={{ exact: true }}
          >
            <n.icon className="h-5 w-5" /> {n.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
