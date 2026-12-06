import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { TrendingDown, TrendingUp } from "lucide-react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AppShell } from "@/components/AppShell";
import { WeeklyReportPanel } from "@/components/WeeklyReportPanel";
import { brl, usePriceHistory, useProducts } from "@/lib/data";

export const Route = createFileRoute("/precos")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Comparar preços — Mayu Delivery" },
      { name: "description", content: "Compare automaticamente os preços dos produtos toda semana com base nas notas fiscais." },
      { property: "og:title", content: "Comparar preços — Mayu Delivery" },
      { property: "og:description", content: "Compare automaticamente os preços dos produtos toda semana com base nas notas fiscais." },
    ],
  }),
  component: PricesPage,
});

function PricesPage() {
  const { data: products = [] } = useProducts();
  const { data: history = [] } = usePriceHistory();
  const [sel, setSel] = useState("");
  const withHistory = products.filter((p) => history.some((h) => h.product_id === p.id));
  const rows = history.filter((h) => h.product_id === sel);
  const bySupplier = Object.entries(
    rows.reduce<Record<string, number>>((acc, r) => {
      const k = r.supplier_name || "Sem fornecedor";
      acc[k] = Math.min(acc[k] ?? Infinity, Number(r.price));
      return acc;
    }, {}),
  ).sort((a, b) => a[1] - b[1]);
  const unit = products.find((p) => p.id === sel)?.unit ?? "";

  return (
    <AppShell title="Comparar preços">
      <WeeklyReportPanel pricesOnly />
      {withHistory.length === 0 ? (
        <div className="rounded-lg border border-dashed p-10 text-center text-muted-foreground">Leia notas fiscais para começar a comparar preços.</div>
      ) : (
        <>
          <div className="mb-6 grid gap-2">
            {withHistory.map((p) => {
              const hs = history.filter((h) => h.product_id === p.id);
              const last = Number(hs[0]?.price ?? 0), prev = hs[1] ? Number(hs[1].price) : null;
              const diff = prev ? ((last - prev) / prev) * 100 : null;
              return (
                <button key={p.id} onClick={() => setSel(p.id)} className={`flex items-center justify-between tech-card rounded-lg border bg-card p-3 text-left ${sel === p.id ? "ring-2 ring-primary" : ""}`}>
                  <div><div className="font-medium">{p.name}</div><div className="text-xs text-muted-foreground">{hs.length} compras · menor {brl(Math.min(...hs.map((h) => Number(h.price))))}</div></div>
                  <div className="text-right">
                    <div className="font-semibold">{brl(last)}<span className="text-xs text-muted-foreground">/{p.unit}</span></div>
                    {diff != null && (
                      <div className={`flex items-center justify-end gap-1 text-xs ${diff > 0 ? "text-destructive" : "text-success"}`}>
                        {diff > 0 ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}{diff.toFixed(1)}%
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
          {sel && (
            <div className="grid gap-4 md:grid-cols-2">
              <div className="tech-card rounded-lg border bg-card p-4 md:col-span-2">
                <h2 className="mb-3 text-lg">Evolução do preço</h2>
                <div className="h-56">
                  <ResponsiveContainer>
                    <LineChart data={[...rows].reverse().map((r) => ({ d: new Date(r.invoice_date + "T12:00").toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }), preco: Number(r.price), f: r.supplier_name }))}>
                      <CartesianGrid stroke="var(--border)" vertical={false} />
                      <XAxis dataKey="d" stroke="var(--muted-foreground)" fontSize={12} />
                      <YAxis stroke="var(--muted-foreground)" fontSize={12} width={50} domain={["auto", "auto"]} />
                      <Tooltip formatter={(v: number) => brl(v)} contentStyle={{ background: "var(--card)", border: "1px solid var(--border)" }} />
                      <Line type="monotone" dataKey="preco" name="Preço" stroke="var(--primary)" strokeWidth={3} dot={{ r: 4, fill: "var(--primary)" }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
              <div className="tech-card rounded-lg border bg-card p-4">
                <h2 className="mb-3 text-lg">Melhor preço por fornecedor</h2>
                {bySupplier.map(([s, v], i) => (
                  <div key={s} className="flex justify-between border-b py-2 last:border-0">
                    <span>{i === 0 && "🏆 "}{s}</span><span className="font-semibold">{brl(v)}/{unit}</span>
                  </div>
                ))}
              </div>
              <div className="tech-card rounded-lg border bg-card p-4">
                <h2 className="mb-3 text-lg">Histórico</h2>
                {rows.map((r) => (
                  <div key={r.id} className="flex justify-between border-b py-2 text-sm last:border-0">
                    <span>{new Date(r.invoice_date + "T12:00").toLocaleDateString("pt-BR")} · {r.supplier_name || "—"}</span>
                    <span>{Number(r.qty)} {unit} × {brl(Number(r.price))}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </AppShell>
  );
}
