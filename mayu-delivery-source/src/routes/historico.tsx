import { createFileRoute } from "@tanstack/react-router";
import { CheckCircle2, PackageCheck, Clock } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { receiveStock, useOrders, useProducts, useRefresh, useSuppliers, type OrderItem } from "@/lib/data";

export const Route = createFileRoute("/historico")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Histórico de pedidos — Mayu Delivery" },
      { name: "description", content: "Acompanhe pedidos enviados e marque como recebidos para atualizar o estoque." },
      { property: "og:title", content: "Histórico de pedidos — Mayu Delivery" },
      { property: "og:description", content: "Acompanhe pedidos enviados e marque como recebidos para atualizar o estoque." },
    ],
  }),
  component: HistoryPage,
});

function HistoryPage() {
  const { data: orders = [], isLoading } = useOrders();
  const { data: suppliers = [] } = useSuppliers();
  const { data: products = [] } = useProducts();
  const refresh = useRefresh();

  async function receive(id: string, items: OrderItem[]) {
    if (!confirm("Marcar como recebido e somar os itens no estoque?")) return;
    const next = receiveStock(products, items);
    for (const [pid, qty] of Object.entries(next)) {
      const { error } = await supabase.from("products").update({ stock_qty: qty }).eq("id", pid);
      if (error) { toast.error("Erro ao atualizar estoque"); return; }
    }
    await supabase.from("orders").update({ status: "recebido", received_at: new Date().toISOString() }).eq("id", id);
    toast.success(`Recebido! ${Object.keys(next).length} itens somados ao estoque`);
    refresh();
  }

  return (
    <AppShell title="Histórico de pedidos">
      {isLoading ? <p className="text-muted-foreground">Carregando…</p> : orders.length === 0 ? (
        <div className="rounded-lg border border-dashed p-10 text-center text-muted-foreground">Nenhum pedido ainda.</div>
      ) : (
        <div className="grid gap-3">
          {orders.map((o) => {
            const items = (o.items as OrderItem[]) ?? [];
            const got = o.status === "recebido";
            return (
              <div key={o.id} className="tech-card rounded-lg border bg-card p-4">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-medium">{suppliers.find((s) => s.id === o.supplier_id)?.name ?? "Pedido"}</div>
                    <div className="text-xs text-muted-foreground">{new Date(o.created_at).toLocaleString("pt-BR")}</div>
                  </div>
                  <span className={`flex items-center gap-1 rounded-full px-2 py-0.5 text-xs ${got ? "bg-success/20 text-success" : "bg-primary/20 text-primary"}`}>
                    {got ? <CheckCircle2 className="h-3 w-3" /> : <Clock className="h-3 w-3" />}{got ? "Recebido" : "Enviado"}
                  </span>
                </div>
                <ul className="mb-3 text-sm text-muted-foreground">
                  {items.map((i, k) => <li key={k}>• {i.qty} {i.unit} — {i.name}</li>)}
                </ul>
                {!got && <Button size="sm" onClick={() => receive(o.id, items)}><PackageCheck className="h-4 w-4" /> Marcar como recebido</Button>}
              </div>
            );
          })}
        </div>
      )}
    </AppShell>
  );
}
