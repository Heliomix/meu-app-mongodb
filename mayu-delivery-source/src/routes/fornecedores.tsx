import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { ChevronDown, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { productsFromSupplier, useProducts, useRefresh, useSuppliers } from "@/lib/data";

export const Route = createFileRoute("/fornecedores")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Fornecedores — Mayu Delivery" },
      { name: "description", content: "Consulte fornecedores e os produtos que cada um entrega ao Mayu Delivery." },
      { property: "og:title", content: "Fornecedores — Mayu Delivery" },
      { property: "og:description", content: "Consulte fornecedores e os produtos que cada um entrega ao Mayu Delivery." },
    ],
  }),
  component: SuppliersPage,
});

function SuppliersPage() {
  const { data: suppliers = [] } = useSuppliers();
  const { data: products = [], isLoading, isError, refetch } = useProducts();
  const [expanded, setExpanded] = useState<string | null>(null);
  const refresh = useRefresh();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    const { error } = await supabase.from("suppliers").insert({ name: name.trim(), phone });
    if (error) { toast.error("Erro ao salvar"); return; }
    setName(""); setPhone(""); refresh();
  }

  return (
    <AppShell title="Fornecedores">
      <form onSubmit={add} className="mb-6 grid gap-2 tech-card rounded-lg border bg-card p-4 md:grid-cols-[1fr_1fr_auto]">
        <Input placeholder="Nome (ex: Peixaria do Porto)" value={name} onChange={(e) => setName(e.target.value)} />
        <Input placeholder="WhatsApp com DDD" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
        <Button>Adicionar</Button>
      </form>
      <div className="grid gap-2">
        {suppliers.map((s) => {
          const open = expanded === s.id;
          const items = productsFromSupplier(products, s.id);
          const categories = [...new Set(items.map((p) => p.category))];
          return (
            <div key={s.id} className="tech-card min-w-0 rounded-lg border bg-card">
              <div className="flex items-center gap-2 p-3">
                <Button variant="ghost" className="h-auto min-w-0 flex-1 justify-between gap-3 whitespace-normal px-2 py-2 text-left" aria-expanded={open} aria-controls={`supplier-products-${s.id}`} onClick={() => setExpanded(open ? null : s.id)}>
                  <span className="min-w-0">
                    <span className="block break-words font-medium">{s.name}</span>
                    <span className="block break-words text-sm font-normal text-muted-foreground">{s.phone || "sem WhatsApp"}</span>
                  </span>
                  <ChevronDown className={`h-4 w-4 shrink-0 transition-transform motion-reduce:transition-none ${open ? "rotate-180" : ""}`} />
                </Button>
                <Button size="icon" variant="ghost" className="shrink-0" aria-label={`Excluir ${s.name}`} onClick={async () => { if (confirm("Excluir fornecedor?")) { await supabase.from("suppliers").delete().eq("id", s.id); if (open) setExpanded(null); refresh(); } }}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
              {open && (
                <section id={`supplier-products-${s.id}`} aria-label={`Produtos de ${s.name}`} className="border-t px-4 py-3">
                  {isLoading ? <p className="text-sm text-muted-foreground">Carregando produtos…</p>
                    : isError ? <div className="flex flex-wrap items-center gap-2"><p className="text-sm text-destructive">Não foi possível carregar os produtos.</p><Button variant="outline" size="sm" onClick={() => refetch()}>Tentar novamente</Button></div>
                    : items.length === 0 ? <p className="text-sm text-muted-foreground">Nenhum produto vinculado a este fornecedor.</p>
                    : <>
                      <p className="mb-3 text-sm text-muted-foreground">{items.length} {items.length === 1 ? "produto" : "produtos"}</p>
                      {categories.map((category) => (
                        <div key={category} className="mb-4 last:mb-0">
                          <h3 className="mb-1 break-words text-sm font-semibold text-primary">{category}</h3>
                          <ul className="divide-y divide-border">
                            {items.filter((p) => p.category === category).map((p) => (
                              <li key={p.id} className="flex items-start justify-between gap-3 py-2 text-sm">
                                <span className="min-w-0 break-words">{p.name}</span>
                                <span className="shrink-0 text-muted-foreground">{p.unit}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </>}
                </section>
              )}
            </div>
          );
        })}
        {suppliers.length === 0 && <p className="text-muted-foreground">Nenhum fornecedor cadastrado.</p>}
      </div>
    </AppShell>
  );
}
