export const ORDER_UNITS = [
  { v: "kg", label: "Quilo" },
  { v: "un", label: "Unidade" },
  { v: "cx", label: "Caixa" },
  { v: "fd", label: "Fardo" },
];

export type DraftItem = { key: string; product_id: string | null; name: string; qty: string; unit: string; category: string };

export function productDraft(p: { id: string; name: string; unit: string; last_price: number | null; category: string }): DraftItem {
  return { key: p.id, product_id: p.id, name: p.name, qty: "0", unit: ORDER_UNITS.some((u) => u.v === p.unit) ? p.unit : "un", category: p.category };
}

export function stepQuantity(value: string, delta: number) {
  return String(Math.max(0, Math.round(((Number(value) || 0) + delta) * 1000) / 1000));
}

export function orderLines(items: DraftItem[]) {
  return items.filter((i) => i.name.trim() && Number.isFinite(Number(i.qty)) && Number(i.qty) > 0).map((i) => ({
    product_id: i.product_id, name: i.name.trim(), qty: Number(i.qty), unit: i.unit,
  }));
}