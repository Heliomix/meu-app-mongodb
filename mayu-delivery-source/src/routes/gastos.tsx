import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AppShell } from "@/components/AppShell";
import { WeeklyReportPanel } from "@/components/WeeklyReportPanel";
import { brl, monthlySpend, usePriceHistory, useProducts } from "@/lib/data";

export const Route = createFileRoute("/gastos")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Relatórios de gastos — Mayu Delivery" },
      { name: "description", content: "Gere PDFs de gastos por semana, mês ou datas escolhidas e compartilhe pelo WhatsApp." },
      { property: "og:title", content: "Relatórios de gastos — Mayu Delivery" },
      { property: "og:description", content: "Gere PDFs de gastos por semana, mês ou datas escolhidas e compartilhe pelo WhatsApp." },
    ],
  }),
  component: SpendPage,
});

const label = (m: string) => new Date(m + "-15").toLocaleDateString("pt-BR", { month: "short", year: "2-digit" });

function SpendPage() {
  const { data: history = [] } = usePriceHistory();
  const { data: products = [] } = useProducts();
  const data = monthlySpend(history, products);
  const months = Object.keys(data).sort();
  const [sel, setSel] = useState("");
  const cur = sel || months[months.length - 1] || "";
  const chart = months.map((m) => ({ m: label(m), key: m, total: Object.values(data[m] ?? {}).reduce((a, b) => a + b, 0) }));
  const cats = Object.entries(data[cur] ?? {}).sort((a, b) => b[1] - a[1]);
  const total = cats.reduce((a, [, v]) => a + v, 0);

  if (months.length === 0) return <AppShell title="Gastos"><WeeklyReportPanel /><div className="rounded-lg border border-dashed p-10 text-center text-muted-foreground">Leia notas fiscais para ver seus gastos mensais.</div></AppShell>;

  return (
    <AppShell title="Gastos">
      <WeeklyReportPanel />
      <h2 className="mb-4 text-lg">Gastos do mês</h2>
      <div className="tech-card mb-4 rounded-lg border bg-card p-4">
        <div className="h-56">
          <ResponsiveContainer>
            <BarChart data={chart} onClick={(e) => { const k = (e?.activePayload?.[0]?.payload as { key?: string } | undefined)?.key; if (k) setSel(k); }}>
              <CartesianGrid stroke="var(--border)" vertical={false} />
              <XAxis dataKey="m" stroke="var(--muted-foreground)" fontSize={12} />
              <YAxis stroke="var(--muted-foreground)" fontSize={12} width={50} />
              <Tooltip formatter={(v: number) => brl(v)} contentStyle={{ background: "var(--card)", border: "1px solid var(--border)" }} />
              <Bar dataKey="total" fill="var(--primary)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <p className="text-xs text-muted-foreground">Toque numa barra para ver o mês.</p>
      </div>
      <div className="tech-card rounded-lg border bg-card p-4">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="text-lg capitalize">{new Date(cur + "-15").toLocaleDateString("pt-BR", { month: "long", year: "numeric" })}</h2>
          <span className="text-xl font-semibold text-primary">{brl(total)}</span>
        </div>
        {cats.map(([c, v]) => (
          <div key={c} className="py-2">
            <div className="flex justify-between text-sm"><span>{c}</span><span>{brl(v)}</span></div>
            <div className="mt-1 h-2 rounded bg-muted"><div className="h-2 rounded bg-primary" style={{ width: `${(v / total) * 100}%` }} /></div>
          </div>
        ))}
      </div>
    </AppShell>
  );
}
