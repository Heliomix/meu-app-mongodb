import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell, extraNav } from "@/components/AppShell";

export const Route = createFileRoute("/mais")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Mais opções — Mayu Delivery" },
      { name: "description", content: "Histórico, contagem, gastos, fornecedores e conta." },
      { property: "og:title", content: "Mais opções — Mayu Delivery" },
      { property: "og:description", content: "Histórico, contagem, gastos, fornecedores e conta." },
    ],
  }),
  component: () => (
    <AppShell title="Mais">
      <div className="grid grid-cols-2 gap-3">
        {extraNav.map((n) => (
          <Link key={n.to} to={n.to} className="tech-card flex flex-col items-center gap-2 rounded-xl border bg-card p-6 text-center">
            <n.icon className="h-8 w-8 text-primary" /> {n.label}
          </Link>
        ))}
      </div>
    </AppShell>
  ),
});
