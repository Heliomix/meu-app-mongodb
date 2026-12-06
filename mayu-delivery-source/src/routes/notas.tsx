import { createFileRoute } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { Camera, ImagePlus, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useServerFn } from "@tanstack/react-start";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { InvoiceCamera } from "@/components/InvoiceCamera";
import { supabase } from "@/integrations/supabase/client";
import { brl, cleanSupplierName, findSupplier, invoiceProductUpdate, useProducts, useRefresh, type Supplier } from "@/lib/data";
import { readInvoice, type InvoiceResult } from "@/lib/invoice.functions";
import { invoiceReadError } from "@/lib/invoice-error";

export const Route = createFileRoute("/notas")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Notas fiscais — Mayu Delivery" },
      { name: "description", content: "Fotografe a nota fiscal para atualizar estoque e preços automaticamente." },
      { property: "og:title", content: "Notas fiscais — Mayu Delivery" },
      { property: "og:description", content: "Fotografe a nota fiscal para atualizar estoque e preços automaticamente." },
    ],
  }),
  component: InvoicePage,
});

type Row = { name: string; qty: string; unit: string; price: string; productId: string };

async function prepareInvoiceImage(file: File): Promise<string> {
  let bitmap: ImageBitmap | undefined;
  let objectUrl: string | undefined;
  try {
    bitmap = await globalThis.createImageBitmap?.(file).catch(() => undefined);
    let image: ImageBitmap | HTMLImageElement;
    let width: number;
    let height: number;
    if (bitmap) {
      image = bitmap;
      ({ width, height } = bitmap);
    } else {
      objectUrl = URL.createObjectURL(file);
      const photo = new Image();
      photo.src = objectUrl;
      await photo.decode();
      image = photo;
      width = photo.naturalWidth;
      height = photo.naturalHeight;
    }

    if (width < 1 || height < 1) throw new Error("Imagem sem dimensões");
    const scale = Math.min(1, 2800 / Math.max(width, height), Math.sqrt(4_000_000 / (width * height)));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const context = canvas.getContext("2d", { alpha: false });
    if (!context) throw new Error("Canvas indisponível");
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.88);
  } finally {
    bitmap?.close();
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  }
}

async function registerSupplier(name: string): Promise<{ supplier: Pick<Supplier, "id" | "name"> | null; added: boolean }> {
  const supplierName = cleanSupplierName(name);
  if (!supplierName) return { supplier: null, added: false };
  const { data: suppliers, error } = await supabase.from("suppliers").select("id, name");
  if (error) throw error;
  const existing = findSupplier(suppliers, supplierName);
  if (existing) return { supplier: existing, added: false };
  const { data: supplier, error: insertError } = await supabase.from("suppliers").insert({ name: supplierName }).select("id, name").single();
  if (insertError) throw insertError;
  return { supplier, added: true };
}

function InvoicePage() {
  const read = useServerFn(readInvoice);
  const { data: products = [] } = useProducts();
  const refresh = useRefresh();
  const [loading, setLoading] = useState(false);
  const [readError, setReadError] = useState("");
  const [preview, setPreview] = useState<string | null>(null);
  const [meta, setMeta] = useState({ supplier: "", date: new Date().toISOString().slice(0, 10) });
  const [rows, setRows] = useState<Row[]>([]);
  const [cameraOpen, setCameraOpen] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  async function onFile(file?: File) {
    if (!file) return;
    setLoading(true);
    setReadError("");
    let photoPrepared = false;
    try {
      const image = await prepareInvoiceImage(file);
      photoPrepared = true;
      setPreview(image);
      const r: InvoiceResult = await read({ data: { image } });
      if (r.items.length === 0) throw new Error("INVOICE_NO_ITEMS");
      setMeta({ supplier: r.supplier, date: /^\d{4}-\d{2}-\d{2}$/.test(r.date) ? r.date : meta.date });
      setRows(r.items.map((i) => {
        const match = products.find((p) => p.name.toLowerCase().includes(i.name.toLowerCase().split(" ")[0] ?? "") || i.name.toLowerCase().includes(p.name.toLowerCase()));
        return { name: i.name, qty: String(i.qty), unit: match?.unit ?? i.unit, price: String(i.unit_price), productId: match?.id ?? "new" };
      }));
    } catch (error) {
      setReadError(
        photoPrepared
          ? invoiceReadError(error).message
          : "Não foi possível abrir essa foto. Tire outra foto ou selecione uma imagem JPG ou PNG.",
      );
    } finally {
      setLoading(false);
    }
  }

  const upd = (i: number, k: keyof Row, v: string) => setRows(rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)));

  async function confirm() {
    let supplier: Pick<Supplier, "id" | "name"> | null = null;
    let supplierAdded = false;
    try {
      const registered = await registerSupplier(meta.supplier);
      supplier = registered.supplier;
      supplierAdded = registered.added;
    } catch {
      toast.error("Não consegui cadastrar o fornecedor. Nenhum item foi atualizado; tente confirmar novamente.");
      return;
    }
    for (const r of rows) {
      if (r.productId === "skip") continue;
      const qty = Number(r.qty) || 0, price = Number(r.price) || 0;
      let id = r.productId;
      if (id === "new") {
        const { data, error } = await supabase.from("products").insert({ name: r.name, unit: r.unit, stock_qty: qty, last_price: price, supplier_id: supplier?.id ?? null }).select("id").single();
        if (error || !data) { toast.error(`Erro em ${r.name}`); continue; }
        id = data.id;
      } else {
        const p = products.find((x) => x.id === id);
        if (!p) { toast.error(`Insumo não encontrado: ${r.name}`); continue; }
        const { error } = await supabase.from("products").update(invoiceProductUpdate(p, qty, price, supplier?.id ?? null)).eq("id", id);
        if (error) { toast.error(`Erro em ${r.name}`); continue; }
      }
      await supabase.from("price_history").insert({ product_id: id, supplier_name: supplier?.name ?? cleanSupplierName(meta.supplier), price, qty, invoice_date: meta.date });
    }
    toast.success(supplierAdded ? "Fornecedor cadastrado e produtos sem fornecedor vinculados!" : "Estoque, preços e fornecedores dos produtos atualizados!");
    setRows([]); setPreview(null); refresh();
  }

  return (
    <AppShell title="Notas fiscais">
      <div className="flex flex-col items-center gap-3 border-2 border-dashed border-primary/40 bg-card p-8 text-center">
        <Button size="lg" className="h-auto max-w-full whitespace-normal" disabled={loading} onClick={() => setCameraOpen(true)}>
          {loading ? <Loader2 className="h-5 w-5 shrink-0 animate-spin" /> : <Camera className="h-5 w-5 shrink-0" />}
          {loading ? "Lendo a nota…" : "Tirar foto da nota fiscal"}
        </Button>
        <Button variant="outline" disabled={loading} onClick={() => fileInput.current?.click()}><ImagePlus className="h-4 w-4" /> Escolher foto da nota</Button>
        <input ref={fileInput} aria-label="Foto da nota fiscal" type="file" accept="image/*" className="hidden" disabled={loading} onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; void onFile(file); }} />
      </div>
      {readError && <p role="alert" className="mt-4 border-l-2 border-destructive pl-3 text-sm text-destructive">{readError}</p>}
      {cameraOpen && <InvoiceCamera onClose={() => setCameraOpen(false)} onCapture={(file) => { setCameraOpen(false); void onFile(file); }} onChooseFile={() => { setCameraOpen(false); fileInput.current?.click(); }} />}

      {rows.length > 0 && (
        <div className="mt-6 grid gap-4 md:grid-cols-[200px_1fr]">
          {preview && <img src={preview} alt="Nota fiscal" className="w-full rounded-lg border" />}
          <div>
            <div className="mb-3 grid grid-cols-2 gap-2">
              <Input value={meta.supplier} onChange={(e) => setMeta({ ...meta, supplier: e.target.value })} placeholder="Fornecedor" />
              <Input type="date" value={meta.date} onChange={(e) => setMeta({ ...meta, date: e.target.value })} />
            </div>
            <p className="mb-2 text-sm text-muted-foreground">Confira os itens. O fornecedor será cadastrado e ligado automaticamente aos produtos que ainda não têm um; o primeiro fornecedor será mantido.</p>
            <div className="grid gap-2">
              {rows.map((r, i) => (
                <div key={i} className="tech-card rounded-lg border bg-card p-3">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="font-medium">{r.name}</span>
                    <span className="text-sm text-muted-foreground">{brl((Number(r.qty) || 0) * (Number(r.price) || 0))}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-[minmax(0,1fr)_70px_90px]">
                    <select className="col-span-2 h-9 min-w-0 rounded-md border border-input bg-background px-2 text-sm sm:col-span-1" value={r.productId} onChange={(e) => upd(i, "productId", e.target.value)}>
                      <option value="new">+ Criar novo insumo</option>
                      <option value="skip">Ignorar item</option>
                      {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                    </select>
                    <Input type="number" inputMode="decimal" value={r.qty} onChange={(e) => upd(i, "qty", e.target.value)} aria-label="Quantidade" />
                    <Input type="number" inputMode="decimal" value={r.price} onChange={(e) => upd(i, "price", e.target.value)} aria-label="Preço unitário" />
                  </div>
                </div>
              ))}
            </div>
            <Button className="mt-4 w-full" size="lg" onClick={confirm}>Confirmar e atualizar estoque</Button>
          </div>
        </div>
      )}
    </AppShell>
  );
}
