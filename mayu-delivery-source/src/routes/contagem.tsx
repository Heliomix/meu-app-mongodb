import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Minus, Plus, Save } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { useProducts, useRefresh } from "@/lib/data";

export const Route = createFileRoute("/contagem")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Contagem rápida — Mayu Delivery" },
      { name: "description", content: "Conte o estoque item por item com botões de mais e menos." },
      { property: "og:title", content: "Contagem rápida — Mayu Delivery" },
      { property: "og:description", content: "Conte o estoque item por item com botões de mais e menos." },
    ],
  }),
  component: CountPage,
});

function CountPage() {
  const { data: products = [] } = useProducts();
  const refresh = useRefresh();
  const [cat, setCat] = useState("");
  const [counts, setCounts] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const cats = [...new Set(products.map((p) => p.category))];
  const list = products.filter((p) => !cat || p.category === cat);
  const val = (id: string, base: number) => counts[id] ?? String(base);
  const changed = Object.entries(counts).filter(([id, v]) => Number(v) !== Number(products.find((p) => p.id === id)?.stock_qty));

  async function save() {
    if (saving || changed.length === 0) return;
    setSaving(true);
    try {
      for (const [id, v] of changed) {
        const { error } = await supabase.from("products").update({ stock_qty: Math.max(0, Number(v) || 0) }).eq("id", id);
        if (error) throw error;
      }
      toast.success(`${changed.length} itens atualizados`);
      setCounts({});
      await refresh();
    } catch {
      toast.error("Não foi possível salvar toda a contagem. Confira os valores e tente novamente.");
      await refresh();
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppShell title="Contagem rápida">
      <select className="mb-4 h-10 w-full rounded-md border border-input bg-card px-3" value={cat} onChange={(e) => setCat(e.target.value)}>
        <option value="">Todas as categorias</option>
        {cats.map((c) => <option key={c}>{c}</option>)}
      </select>
      <div className="grid grid-cols-1 gap-2">
        {list.map((p) => {
          const v = val(p.id, Number(p.stock_qty));
          const step = (d: number) => setCounts({ ...counts, [p.id]: String(Math.max(0, (Number(v) || 0) + d)) });
          return (
            <div key={p.id} className={`flex items-center gap-2 rounded-lg border bg-card p-2 ${counts[p.id] != null ? "border-primary" : ""}`}>
              <div className="min-w-0 flex-1"><div className="truncate font-medium">{p.name}</div><div className="text-xs text-muted-foreground">{p.unit}</div></div>
              <Button size="icon" variant="outline" className="h-11 w-11 shrink-0" aria-label="Menos" onClick={() => step(-1)}><Minus className="h-5 w-5" /></Button>
              <Input className="h-11 w-16 min-w-0 shrink-0 text-center text-lg" type="number" inputMode="decimal" value={v} onChange={(e) => setCounts({ ...counts, [p.id]: e.target.value })} aria-label={`Quantidade de ${p.name}`} />
              <Button size="icon" variant="outline" className="h-11 w-11 shrink-0" aria-label="Mais" onClick={() => step(1)}><Plus className="h-5 w-5" /></Button>
            </div>
          );
        })}
      </div>
      <div className="mt-4 border-t pt-4">
        <Button size="lg" className="w-full" disabled={saving || changed.length === 0} onClick={save}><Save className="h-5 w-5" /> {saving ? "Salvando…" : `Salvar contagem (${changed.length})`}</Button>
      </div>
    </AppShell>
  );
}
