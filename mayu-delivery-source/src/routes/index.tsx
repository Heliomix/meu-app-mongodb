import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Minus, Plus, Pencil, AlertTriangle, ListPlus, ScanBarcode } from "lucide-react";
import { BarcodeScanner } from "@/components/BarcodeScanner";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { ProductDialog } from "@/components/ProductDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { CATALOG } from "@/lib/catalog";
import { brl, needToBuy, useProducts, useRefresh, type Product } from "@/lib/data";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Estoque — Mayu Delivery" },
      { name: "description", content: "Veja quanto tem de cada insumo e quanto precisa comprar." },
      { property: "og:title", content: "Estoque — Mayu Delivery" },
      { property: "og:description", content: "Veja quanto tem de cada insumo e quanto precisa comprar." },
    ],
  }),
  component: StockPage,
});

function StockPage() {
  const { data: products = [], isLoading } = useProducts();
  const refresh = useRefresh();
  const [q, setQ] = useState("");
  const [onlyLow, setOnlyLow] = useState(false);
  const [editing, setEditing] = useState<Product | null | "new">(null);
  const [scan, setScan] = useState(false);
  const [newCode, setNewCode] = useState<string | undefined>();
  function found(code: string) {
    setScan(false);
    const p = products.find((x) => x.barcode === code);
    if (p) { setEditing(p); return; }
    toast.info("Código novo: cadastre o insumo");
    setNewCode(code); setEditing("new");
  }

  const list = products.filter(
    (p) => p.name.toLowerCase().includes(q.toLowerCase()) && (!onlyLow || needToBuy(p) > 0),
  );
  const lowCount = products.filter((p) => needToBuy(p) > 0).length;

  async function adjust(p: Product, delta: number) {
    const next = Math.max(0, Number(p.stock_qty) + delta);
    const { error } = await supabase.from("products").update({ stock_qty: next }).eq("id", p.id);
    if (error) { toast.error("Não foi possível atualizar"); return; }
    refresh();
  }

  async function importCatalog() {
    const have = new Set(products.map((p) => p.name.toLowerCase()));
    const rows = Object.entries(CATALOG).flatMap(([category, names]) =>
      names.filter((n) => !have.has(n.toLowerCase())).map((name) => ({ name, category, unit: "un" })),
    );
    if (rows.length === 0) { toast.info("Todos os produtos da lista já estão cadastrados"); return; }
    const { error } = await supabase.from("products").insert(rows);
    if (error) { toast.error("Erro ao importar"); return; }
    toast.success(`${rows.length} produtos adicionados`);
    refresh();
  }

  return (
    <AppShell title="Estoque">
      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-3">
        <Stat label="Insumos cadastrados" value={products.length} />
        <Stat label="Precisam comprar" value={lowCount} alert={lowCount > 0} />
      </div>
      <div className="mb-4 flex flex-wrap gap-2">
        <Input placeholder="Buscar insumo…" value={q} onChange={(e) => setQ(e.target.value)} className="min-w-0 flex-1" />
        <Button variant={onlyLow ? "default" : "outline"} onClick={() => setOnlyLow(!onlyLow)}>
          <AlertTriangle className="h-4 w-4" /> Comprar
        </Button>
        <Button variant="outline" size="icon" aria-label="Ler código de barras" onClick={() => setScan(true)}><ScanBarcode className="h-4 w-4" /></Button>
        <Button onClick={() => { setNewCode(undefined); setEditing("new"); }}><Plus className="h-4 w-4" /> Novo</Button>
      </div>

      {isLoading ? (
        <p className="text-muted-foreground">Carregando…</p>
      ) : list.length === 0 ? (
        <div className="rounded-lg border border-dashed p-10 text-center text-muted-foreground">
          <p className="mb-4">Nenhum insumo ainda.</p>
          <Button onClick={importCatalog}><ListPlus className="h-4 w-4" /> Importar minha lista de compras</Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-2">
          {products.length < 150 && (
            <Button variant="outline" size="sm" className="justify-self-start" onClick={importCatalog}><ListPlus className="h-4 w-4" /> Importar lista de compras</Button>
          )}
          {list.map((p) => {
            const buy = needToBuy(p);
            return (
              <div key={p.id} className={`flex flex-col gap-3 tech-card rounded-lg border bg-card p-3 sm:flex-row sm:items-center ${buy > 0 ? "border-l-4 border-l-primary" : ""}`}>
                <div className="min-w-0 flex-1">
                  <div className="flex min-w-0 flex-wrap items-center gap-2">
                    <span className="min-w-0 break-words font-medium">{p.name}</span>
                    <span className="shrink-0 whitespace-nowrap rounded bg-muted px-1.5 text-xs text-muted-foreground">{p.category}</span>
                  </div>
                  <div className="text-xs text-muted-foreground">
                    Mín. {Number(p.min_qty)} {p.unit} · {brl(p.last_price)}/{p.unit}
                    {buy > 0 && <span className="ml-2 font-semibold text-primary">Comprar {buy} {p.unit}</span>}
                  </div>
                </div>
                <div className="flex shrink-0 items-center justify-end gap-1">
                  <Button size="icon" variant="outline" onClick={() => adjust(p, -1)} aria-label="Diminuir"><Minus className="h-4 w-4" /></Button>
                  <span className="w-14 text-center text-lg font-semibold tabular-nums">{Number(p.stock_qty)}<span className="text-xs text-muted-foreground"> {p.unit}</span></span>
                  <Button size="icon" variant="outline" onClick={() => adjust(p, 1)} aria-label="Aumentar"><Plus className="h-4 w-4" /></Button>
                  <Button size="icon" variant="ghost" onClick={() => setEditing(p)} aria-label="Editar"><Pencil className="h-4 w-4" /></Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
      {editing && <ProductDialog product={editing === "new" ? null : editing} initialBarcode={newCode} onClose={() => { setEditing(null); setNewCode(undefined); }} />}
      {scan && <BarcodeScanner onClose={() => setScan(false)} onResult={found} />}
    </AppShell>
  );
}

function Stat({ label, value, alert }: { label: string; value: number; alert?: boolean }) {
  return (
    <div className={`tech-card rounded-lg p-4 ${alert ? "bg-primary text-primary-foreground glow" : "bg-card border"}`}>
      <div className="font-display text-3xl">{value}</div>
      <div className="text-xs opacity-80">{label}</div>
    </div>
  );
}
