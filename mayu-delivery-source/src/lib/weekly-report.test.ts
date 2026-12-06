import { describe, expect, it } from "vitest";
import { expenseReport, monthlyReport, weekStart, weeklyReport, type WeeklyHistory } from "./weekly-report";

const products = [{ id: "a", name: "Salmão", category: "Peixes", unit: "kg" }, { id: "b", name: "Arroz", category: "Mercearia", unit: "kg" }];
const row = (id: string, product_id: string, invoice_date: string, price: number, qty: number): WeeklyHistory => ({ id, product_id, invoice_date, price, qty, supplier_name: "Loja" });

describe("relatório semanal das notas", () => {
  it("agrupa segunda até domingo, inclusive em mudança de ano", () => {
    expect(weekStart("2027-01-03")).toBe("2026-12-28");
    const r = weeklyReport([row("1", "a", "2026-11-22", 10, 1), row("2", "a", "2026-11-23", 10, 2), row("3", "b", "2026-11-29", 5, 3), row("4", "a", "2026-11-30", 100, 1)], products, "2026-11-27");
    expect(r.items.map((i) => i.id)).toEqual(["2", "3"]);
    expect(r.total).toBe(35);
  });
  it("calcula gastos por preço vezes quantidade e categoria, sem contar pedidos", () => {
    const r = weeklyReport([row("1", "a", "2026-11-24", 12.5, 2), row("2", "a", "2026-11-25", 10, 3), row("3", "b", "2026-11-25", 4, 2)], products, "2026-11-27");
    expect(r.total).toBe(63);
    expect(r.categories).toEqual([{ name: "Peixes", total: 55 }, { name: "Mercearia", total: 8 }]);
  });
  it("compara automaticamente a média ponderada do produto com a semana anterior", () => {
    const r = weeklyReport([row("1", "a", "2026-11-17", 10, 2), row("2", "a", "2026-11-24", 10, 1), row("3", "a", "2026-11-25", 14, 3)], products, "2026-11-27");
    expect(r.comparisons[0]).toMatchObject({ before: 10, current: 13, difference: 3, percent: 30, status: "up" });
  });
  it("distingue queda, preço estável e ausência de comparação", () => {
    const r = weeklyReport([row("1", "a", "2026-11-17", 10, 1), row("2", "a", "2026-11-24", 8, 1), row("3", "b", "2026-11-24", 5, 1)], products, "2026-11-27");
    expect(r.comparisons.find((c) => c.id === "a")).toMatchObject({ status: "down", percent: -20 });
    expect(r.comparisons.find((c) => c.id === "b")).toMatchObject({ status: "no-baseline", before: null, percent: null });
    expect(weeklyReport([row("1", "a", "2026-11-17", 8, 1), row("2", "a", "2026-11-24", 8, 2)], products, "2026-11-27").comparisons[0]?.status).toBe("same");
  });
  it("não inventa percentual quando o preço anterior era zero", () => {
    expect(weeklyReport([row("1", "a", "2026-11-17", 0, 1), row("2", "a", "2026-11-24", 8, 2)], products, "2026-11-27").comparisons[0]).toMatchObject({ status: "up", difference: 8, percent: null });
  });
  it("sem notas não inventa gastos e arredonda valores monetários", () => {
    expect(weeklyReport([], products, "2026-11-27").total).toBe(0);
    expect(weeklyReport([row("1", "a", "2026-11-24", 0.1, 3), row("2", "a", "2026-11-25", 0.2, 1)], products, "2026-11-27").total).toBe(0.5);
  });
  it("inclui o mês inteiro, do primeiro ao último dia, e compara com o mês anterior", () => {
    const r = monthlyReport([row("0", "b", "2026-10-15", 4, 3), row("1", "a", "2026-11-01", 10, 1), row("2", "a", "2026-11-30", 5, 2), row("3", "a", "2026-12-01", 100, 1)], products, "2026-11");
    expect(r.start).toBe("2026-11-01");
    expect(r.end).toBe("2026-11-30");
    expect(r.total).toBe(20);
    expect(r.previousTotal).toBe(12);
  });
  it("inclui as duas datas escolhidas e usa um período anterior de mesma duração", () => {
    const r = expenseReport([row("0", "a", "2026-11-09", 4, 1), row("1", "a", "2026-11-10", 10, 1), row("2", "a", "2026-11-12", 5, 3), row("3", "a", "2026-11-13", 100, 1)], products, "2026-11-10", "2026-11-12");
    expect(r.items.map((i) => i.id)).toEqual(["1", "2"]);
    expect(r.total).toBe(25);
    expect(r.previous).toBe("2026-11-07");
    expect(r.previousEnd).toBe("2026-11-09");
    expect(r.previousTotal).toBe(4);
  });
});