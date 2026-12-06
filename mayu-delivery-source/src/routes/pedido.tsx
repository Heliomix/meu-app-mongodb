import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { MessageCircle, Plus, Minus, Trash2, ClipboardList, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { APP_NAME, buildOrderMessage, needToBuy, useProducts } from "@/lib/data";
import { ORDER_UNITS as UNITS, orderLines, productDraft, stepQuantity, type DraftItem as Item } from "@/lib/order-draft";

export const Route = createFileRoute("/pedido")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Fazer pedido — Mayu Delivery" },
      { name: "description", content: "Monte o pedido item por item e envie pelo WhatsApp." },
      { property: "og:title", content: "Fazer pedido — Mayu Delivery" },
      { property: "og:description", content: "Monte o pedido item por item e envie pelo WhatsApp." },
    ],
  }),
  component: OrderPage,
});

let seq = 0;

function OrderPage() {
  const { data: products = [], isPending, isError } = useProducts();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Item[]>([]);
  const [pick, setPick] = useState("");
  const [sending, setSending] = useState(false);

  function newOrder() {
    setItems(products.map(productDraft)); setOpen(true);
  }

  function addItem(productId: string) {
    if (!productId) return;
    if (productId === "__free") {
      setItems([...items, { key: `free-${++seq}`, product_id: null, name: "", qty: "1", unit: "un", category: "Outros" }]);
    } else {
      const p = products.find((x) => x.id === productId);
      if (!p) return;
      if (items.some((i) => i.product_id === p.id)) { toast.info(`${p.name} já está no pedido`); return; }
      setItems([...items, productDraft(p)]);
    }
    setPick("");
  }

  function addMissing() {
    const missing = products.filter((p) => needToBuy(p) > 0);
    if (missing.length === 0) { toast.info("Nenhum item em falta no estoque"); return; }
    setItems((current) => {
      const next = current.map((i) => {
        const p = missing.find((p) => p.id === i.product_id);
        return p && !(Number(i.qty) > 0) ? { ...i, qty: String(needToBuy(p)) } : i;
      });
      return [...next, ...missing.filter((p) => !next.some((i) => i.product_id === p.id)).map((p) => ({ ...productDraft(p), qty: String(needToBuy(p)) }))];
    });
  }

  const upd = (key: string, patch: Partial<Item>) => setItems((current) => current.map((i) => (i.key === key ? { ...i, ...patch } : i)));
  const valid = orderLines(items);

  async function send() {
    if (sending) return;
    if (valid.length === 0) { toast.error("Adicione itens ao pedido"); return; }
    const list = valid;
    const message = buildOrderMessage(APP_NAME, "", list);
    setSending(true);
    window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(message)}`, "_blank", "noopener,noreferrer");
    try {
      const { error } = await supabase.from("orders").insert({ supplier_id: null, items: list, message });
      if (error) throw error;
      toast.success("Pedido salvo. Confirme o envio no WhatsApp.");
      setOpen(false); setItems([]);
    } catch {
      toast.error("Não foi possível salvar no histórico. Confira o WhatsApp antes de tentar novamente.");
    } finally {
      setSending(false);
    }
  }

  if (!open) {
    return (
      <AppShell title="Fazer pedido">
        <div className="tech-card flex flex-col items-center gap-4 rounded-xl border-2 border-dashed border-primary/40 bg-card p-10 text-center">
          <ClipboardList className="h-12 w-12 text-primary" />
          <p className="text-muted-foreground">Monte o pedido item por item e envie pelo WhatsApp.</p>
          {isError && <p className="text-destructive">Não foi possível carregar os itens cadastrados.</p>}
          <Button size="lg" disabled={isPending || isError} onClick={newOrder}><Plus className="h-5 w-5" /> {isPending ? "Carregando itens…" : "Novo pedido"}</Button>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell title="Novo pedido">
      <div className="mb-3 flex flex-wrap gap-2">
        <select className="h-10 min-w-0 flex-1 rounded-md border border-input bg-card px-3" value={pick} onChange={(e) => addItem(e.target.value)}>
          <option value="">+ Adicionar item…</option>
          <option value="__free">✏️ Digitar item novo</option>
          {[...new Set(products.map((p) => p.category))].map((c) => (
            <optgroup key={c} label={c}>
              {products.filter((p) => p.category === c && !items.some((i) => i.product_id === p.id)).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </optgroup>
          ))}
        </select>
        <Button variant="outline" onClick={addMissing}><Sparkles className="h-4 w-4" /> Itens em falta</Button>
      </div>

      <div className="mb-3 flex flex-wrap justify-between gap-2 text-sm"><span>{items.length} itens cadastrados · {valid.length} selecionados</span></div>
      <div className="grid gap-2 sm:grid-cols-2">
        {items.map((i, idx) => (
          <div key={i.key} className={`min-w-0 rounded-lg border bg-card p-3 ${Number(i.qty) > 0 ? "border-primary/60" : ""}`} data-testid="order-item">
            <div className="mb-2 flex items-center gap-2">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-xs text-primary-foreground">{idx + 1}</span>
              {i.product_id ? (
                <div className="min-w-0 flex-1"><span className="block break-words font-medium">{i.name}</span><span className="text-xs text-muted-foreground">{i.category}</span></div>
              ) : (
                <Input className="flex-1" placeholder="Nome do item" value={i.name} autoFocus onChange={(e) => upd(i.key, { name: e.target.value })} />
              )}
              <Button size="icon" variant="ghost" aria-label={`Apagar ${i.name || "item"}`} onClick={() => setItems(items.filter((x) => x.key !== i.key))}>
                <Trash2 className="h-4 w-4 text-destructive" />
              </Button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2"><label htmlFor={`qty-${i.key}`} className="mb-1 block text-xs text-muted-foreground">Quantidade</label><div className="flex items-center gap-1">
                <Button size="icon" variant="outline" className="shrink-0" aria-label={`Diminuir ${i.name || "item"}`} disabled={!(Number(i.qty) > 0)} onClick={() => upd(i.key, { qty: stepQuantity(i.qty, -1) })}><Minus className="h-4 w-4" /></Button>
                <Input id={`qty-${i.key}`} className="min-w-0 px-1 text-center" type="number" inputMode="decimal" min="0" step="any" value={i.qty} onChange={(e) => upd(i.key, { qty: e.target.value })} aria-label={`Quantidade de ${i.name || "item"}`} />
                <Button size="icon" variant="outline" className="shrink-0" aria-label={`Aumentar ${i.name || "item"}`} onClick={() => upd(i.key, { qty: stepQuantity(i.qty, 1) })}><Plus className="h-4 w-4" /></Button>
              </div></div>
              <div className="col-span-2 grid grid-cols-4 gap-1 rounded-md bg-muted p-1">
                {UNITS.map((u) => (
                  <Button
                    key={u.v}
                    type="button"
                    variant={i.unit === u.v ? "default" : "ghost"}
                    aria-pressed={i.unit === u.v}
                    onClick={() => upd(i.key, { unit: u.v })}
                    className="h-9 min-w-0 px-1 text-xs sm:text-sm"
                  >
                    {u.label}
                  </Button>
                ))}
              </div>
            </div>
          </div>
        ))}
        {items.length === 0 && <p className="py-6 text-center text-muted-foreground">Nenhum item ainda. Use "Adicionar item".</p>}
      </div>

      <div className="mt-6 flex flex-col gap-2 border-t pt-4 sm:flex-row">
        <Button variant="outline" size="lg" disabled={sending} onClick={() => setOpen(false)}>Cancelar</Button>
        <Button variant="whatsapp" size="lg" className="min-w-0 flex-1" disabled={sending} onClick={send}>
          <MessageCircle className="h-5 w-5" /> {sending ? "Salvando…" : `Enviar pelo WhatsApp (${valid.length})`}
        </Button>
      </div>
    </AppShell>
  );
}
