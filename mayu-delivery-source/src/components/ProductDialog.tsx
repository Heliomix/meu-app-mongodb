import { useState } from "react";
import { ScanBarcode } from "lucide-react";
import { BarcodeScanner } from "@/components/BarcodeScanner";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { CATEGORIES } from "@/lib/catalog";
import { useRefresh, useSuppliers, type Product } from "@/lib/data";

export function ProductDialog({ product, onClose, initialBarcode }: { product: Product | null; onClose: () => void; initialBarcode?: string | undefined }) {
  const [scan, setScan] = useState(false);
  const refresh = useRefresh();
  const { data: suppliers = [] } = useSuppliers();
  const [f, setF] = useState({
    name: product?.name ?? "",
    category: product?.category ?? "Mercearia",
    unit: product?.unit ?? "kg",
    stock_qty: String(product?.stock_qty ?? 0),
    min_qty: String(product?.min_qty ?? 0),
    supplier_id: product?.supplier_id ?? "",
    barcode: product?.barcode ?? initialBarcode ?? "",
  });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });

  async function save() {
    if (!f.name.trim()) { toast.error("Informe o nome"); return; }
    const row = { name: f.name.trim(), category: f.category, unit: f.unit, stock_qty: Number(f.stock_qty) || 0, min_qty: Number(f.min_qty) || 0, supplier_id: f.supplier_id || null, barcode: f.barcode.trim() || null };
    const { error } = product
      ? await supabase.from("products").update(row).eq("id", product.id)
      : await supabase.from("products").insert(row);
    if (error) { toast.error("Erro ao salvar"); return; }
    refresh();
    onClose();
  }

  async function remove() {
    if (!product || !confirm("Excluir este insumo?")) return;
    await supabase.from("products").delete().eq("id", product.id);
    refresh();
    onClose();
  }

  const sel = "h-9 w-full rounded-md border border-input bg-background px-2 text-sm";
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader><DialogTitle>{product ? "Editar insumo" : "Novo insumo"}</DialogTitle></DialogHeader>
        <div className="grid gap-3">
          <div><Label>Nome</Label><Input value={f.name} onChange={set("name")} placeholder="Salmão fresco" /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label>Categoria</Label>
              <select className={sel} value={f.category} onChange={set("category")}>
                {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
              </select>
            </div>
            <div><Label>Unidade</Label>
              <select className={sel} value={f.unit} onChange={set("unit")}>
                {["kg", "g", "un", "cx", "pct", "L"].map((c) => <option key={c}>{c}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label>Tenho em estoque</Label><Input type="number" inputMode="decimal" value={f.stock_qty} onChange={set("stock_qty")} /></div>
            <div><Label>Estoque mínimo</Label><Input type="number" inputMode="decimal" value={f.min_qty} onChange={set("min_qty")} /></div>
          </div>
          <div><Label>Fornecedor</Label>
            <select className={sel} value={f.supplier_id} onChange={set("supplier_id")}>
              <option value="">—</option>
              {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
          <div><Label>Código de barras</Label>
            <div className="flex gap-2">
              <Input value={f.barcode} onChange={set("barcode")} inputMode="numeric" placeholder="Opcional" />
              <Button type="button" variant="outline" size="icon" aria-label="Ler código com a câmera" onClick={() => setScan(true)}><ScanBarcode className="h-4 w-4" /></Button>
            </div>
          </div>
        </div>
        {scan && <BarcodeScanner onClose={() => setScan(false)} onResult={(c) => { setF((x) => ({ ...x, barcode: c })); setScan(false); }} />}
        <DialogFooter className="gap-2">
          {product && <Button variant="ghost" onClick={remove}>Excluir</Button>}
          <Button onClick={save}>Salvar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
