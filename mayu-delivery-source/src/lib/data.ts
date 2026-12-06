import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

export type Product = Tables<"products">;
export type Supplier = Tables<"suppliers">;
export type PriceRow = Tables<"price_history">;

export const APP_NAME = "Mayu Delivery";

export function needToBuy(p: Pick<Product, "stock_qty" | "min_qty">) {
  return Math.max(0, Number(p.min_qty) - Number(p.stock_qty));
}

export function brl(v: number | null | undefined) {
  if (v == null) return "—";
  return Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function onlyDigits(phone: string) {
  const d = phone.replace(/\D/g, "");
  return d.length === 10 || d.length === 11 ? "55" + d : d;
}

/** Normaliza o nome e descarta respostas genéricas que não identificam um fornecedor. */
export function cleanSupplierName(name: string) {
  const cleaned = name.trim().replace(/\s+/g, " ");
  const key = cleaned.toLocaleLowerCase("pt-BR").normalize("NFD").replace(/\p{Diacritic}/gu, "");
  return ["", "nao identificado", "nao informado", "desconhecido", "n/a"].includes(key) ? "" : cleaned;
}

/** Encontra o mesmo fornecedor mesmo com diferenças de maiúsculas e espaços. */
export function findSupplier<T extends Pick<Supplier, "name">>(suppliers: T[], name: string) {
  const normalizedName = cleanSupplierName(name).toLocaleLowerCase("pt-BR");
  if (!normalizedName) return undefined;
  return suppliers.find((supplier) => cleanSupplierName(supplier.name).toLocaleLowerCase("pt-BR") === normalizedName);
}

export function supplierExists(suppliers: Pick<Supplier, "name">[], name: string) {
  return findSupplier(suppliers, name) !== undefined;
}

export function buildOrderMessage(store: string, supplier: string, items: { name: string; qty: number; unit: string; price?: number }[]) {
  const lines = items.map((i) => `• ${i.qty} ${i.unit} - ${i.name}${i.price == null ? "" : ` — ${brl(i.price)} / ${i.unit}`}`);
  return `${supplier ? `Olá ${supplier}!` : "Olá!"} Pedido do ${store}:\n\n${lines.join("\n")}\n\nObrigado!`;
}

export function useProducts() {
  return useQuery({
    queryKey: ["products"],
    queryFn: async () => {
      const { data, error } = await supabase.from("products").select("*").order("name");
      if (error) throw error;
      return data;
    },
  });
}

export function useSuppliers() {
  return useQuery({
    queryKey: ["suppliers"],
    queryFn: async () => {
      const { data, error } = await supabase.from("suppliers").select("*").order("name");
      if (error) throw error;
      return data;
    },
  });
}

export function usePriceHistory() {
  return useQuery({
    queryKey: ["price_history"],
    refetchInterval: 60_000,
    queryFn: async () => {
      const history: PriceRow[] = [];
      for (let offset = 0; ; offset += 1000) {
        const { data, error } = await supabase.from("price_history").select("*").order("invoice_date", { ascending: false }).order("id").range(offset, offset + 999);
        if (error) throw error;
        history.push(...data);
        if (data.length < 1000) return history;
      }
    },
  });
}

export function useRefresh() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries();
}

export type Order = Tables<"orders">;
export type OrderItem = { product_id: string | null; name: string; qty: number; unit: string; price?: number };

/** Atualiza a compra e preenche o fornecedor apenas quando o produto ainda não tem um. */
export function invoiceProductUpdate(product: Pick<Product, "stock_qty" | "supplier_id">, qty: number, price: number, supplierId: string | null) {
  return {
    stock_qty: Number(product.stock_qty) + qty,
    last_price: price,
    supplier_id: product.supplier_id ?? supplierId,
  };
}

/** Novo estoque de cada produto ao marcar o pedido como recebido. */
export function receiveStock(products: Pick<Product, "id" | "stock_qty">[], items: OrderItem[]) {
  const out: Record<string, number> = {};
  for (const i of items) {
    if (!i.product_id) continue;
    const p = products.find((x) => x.id === i.product_id);
    if (!p) continue;
    out[p.id] = (out[p.id] ?? Number(p.stock_qty)) + Number(i.qty);
  }
  return out;
}

/** Gasto por mês (AAAA-MM) e categoria a partir das notas: preço × quantidade. */
export function monthlySpend(history: Pick<PriceRow, "product_id" | "price" | "qty" | "invoice_date">[], products: Pick<Product, "id" | "category">[]) {
  const out: Record<string, Record<string, number>> = {};
  for (const h of history) {
    const m = h.invoice_date.slice(0, 7);
    const cat = products.find((p) => p.id === h.product_id)?.category ?? "Geral";
    out[m] ??= {};
    out[m][cat] = (out[m][cat] ?? 0) + Number(h.price) * Number(h.qty);
  }
  return out;
}

/** Insumos vinculados a um fornecedor, organizados por categoria e nome. */
export function productsFromSupplier<T extends Pick<Product, "name" | "category" | "supplier_id">>(products: T[], supplierId: string) {
  return products
    .filter((p) => p.supplier_id === supplierId)
    .sort((a, b) => a.category.localeCompare(b.category, "pt-BR") || a.name.localeCompare(b.name, "pt-BR"));
}

export function useOrders() {
  return useQuery({
    queryKey: ["orders"],
    queryFn: async () => {
      const { data, error } = await supabase.from("orders").select("*").order("created_at", { ascending: false }).limit(100);
      if (error) throw error;
      return data;
    },
  });
}
