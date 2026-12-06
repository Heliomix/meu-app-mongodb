import type { PriceRow, Product } from "./data";

export type WeeklyHistory = Pick<PriceRow, "id" | "product_id" | "price" | "qty" | "invoice_date" | "supplier_name">;
export type WeeklyProduct = Pick<Product, "id" | "name" | "category" | "unit">;
export type ReportKind = "week" | "month" | "custom";
const cents = (n: number) => Math.round((n + Number.EPSILON) * 100);

export function shiftDate(date: string, days: number) {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function shiftMonth(month: string, months: number) {
  const d = new Date(`${month}-01T12:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + months);
  return d.toISOString().slice(0, 7);
}

export function weekStart(date: string) {
  const day = new Date(`${date}T12:00:00Z`).getUTCDay();
  return shiftDate(date, -((day + 6) % 7));
}

export function restaurantToday() {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

export const dateLabel = (date: string) => date.split("-").reverse().join("/");
export const weekLabel = (start: string) => `${dateLabel(start)} a ${dateLabel(shiftDate(start, 6))}`;

export function periodLabel(start: string, end: string, kind: ReportKind = "custom") {
  if (kind === "month") return new Date(`${start}T12:00:00Z`).toLocaleDateString("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" });
  return `${dateLabel(start)} a ${dateLabel(end)}`;
}

export function reportTitle(kind: ReportKind) {
  return { week: "Gastos da semana", month: "Gastos do mês", custom: "Gastos do período" }[kind];
}

export function previousPeriodLabel(kind: ReportKind) {
  return { week: "Semana anterior", month: "Mês anterior", custom: "Período anterior" }[kind];
}

/** Gastos e preços entre as datas inicial e final, ambas incluídas. */
export function expenseReport(history: WeeklyHistory[], products: WeeklyProduct[], start: string, end: string, kind: ReportKind = "custom") {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || !/^\d{4}-\d{2}-\d{2}$/.test(end) || end < start) throw new Error("Período inválido");
  const next = shiftDate(end, 1);
  const duration = Math.round((new Date(`${next}T12:00:00Z`).getTime() - new Date(`${start}T12:00:00Z`).getTime()) / 86_400_000);
  const previous = shiftDate(start, -duration);
  const previousEnd = shiftDate(start, -1);
  const valid = history.filter((h) => Number.isFinite(Number(h.price)) && Number(h.price) >= 0 && Number.isFinite(Number(h.qty)) && Number(h.qty) > 0);
  const rows = valid.filter((h) => h.invoice_date >= start && h.invoice_date < next)
    .sort((a, b) => a.invoice_date.localeCompare(b.invoice_date) || a.id.localeCompare(b.id));
  const priorRows = valid.filter((h) => h.invoice_date >= previous && h.invoice_date < start);
  const catalog = new Map(products.map((p) => [p.id, p]));
  const items = rows.map((h) => ({ ...h, name: catalog.get(h.product_id)?.name ?? "Produto removido", category: catalog.get(h.product_id)?.category ?? "Geral", unit: catalog.get(h.product_id)?.unit ?? "un", total: cents(Number(h.price) * Number(h.qty)) / 100 }));
  const categories: Record<string, number> = {};
  for (const item of items) categories[item.category] = (categories[item.category] ?? 0) + cents(item.total);
  const average = (rs: WeeklyHistory[]) => {
    const quantity = rs.reduce((sum, h) => sum + Number(h.qty), 0);
    return quantity ? cents(rs.reduce((sum, h) => sum + cents(Number(h.price) * Number(h.qty)), 0) / 100 / quantity) / 100 : null;
  };
  const comparisons = [...new Set(rows.map((h) => h.product_id))].map((id) => {
    const product = catalog.get(id);
    const current = average(rows.filter((h) => h.product_id === id)) ?? 0;
    const before = average(priorRows.filter((h) => h.product_id === id));
    const difference = before == null ? null : (cents(current) - cents(before)) / 100;
    const percent = before == null || before === 0 || difference == null ? null : difference / before * 100;
    const status = difference == null ? "no-baseline" : difference > 0 ? "up" : difference < 0 ? "down" : "same";
    return { id, name: product?.name ?? "Produto removido", unit: product?.unit ?? "un", current, before, difference, percent, status };
  }).sort((a, b) => (b.percent ?? -Infinity) - (a.percent ?? -Infinity) || a.name.localeCompare(b.name, "pt-BR"));
  return { start, end, previous, previousEnd, kind, total: items.reduce((sum, item) => sum + cents(item.total), 0) / 100, previousTotal: priorRows.reduce((sum, h) => sum + cents(Number(h.price) * Number(h.qty)), 0) / 100, items, categories: Object.entries(categories).map(([name, value]) => ({ name, total: value / 100 })).sort((a, b) => b.total - a.total), comparisons };
}

export function weeklyReport(history: WeeklyHistory[], products: WeeklyProduct[], date: string) {
  const start = weekStart(date);
  return expenseReport(history, products, start, shiftDate(start, 6), "week");
}

export function monthlyReport(history: WeeklyHistory[], products: WeeklyProduct[], month: string) {
  const start = `${month}-01`;
  const end = shiftDate(`${shiftMonth(month, 1)}-01`, -1);
  return expenseReport(history, products, start, end, "month");
}

export type ExpenseReport = ReturnType<typeof expenseReport>;
export type WeeklyReport = ExpenseReport;
export type PriceComparison = ExpenseReport["comparisons"][number];
export function comparisonLabel(c: PriceComparison) {
  const labels: Record<string, string> = { up: "Subiu", down: "Caiu", same: "Sem alteração", "no-baseline": "Sem compra no período anterior" };
  return `${labels[c.status] ?? ""}${c.percent == null ? "" : ` ${Math.abs(c.percent).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`}`;
}
