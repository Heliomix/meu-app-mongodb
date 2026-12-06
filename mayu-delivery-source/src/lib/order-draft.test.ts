import { describe, expect, it } from "vitest";
import { ORDER_UNITS, orderLines, productDraft, stepQuantity } from "./order-draft";

const product = { id: "a", name: "Salmão", unit: "kg", last_price: 42, category: "Peixes" };
describe("novo pedido", () => {
  it("inclui todos os cadastrados sem comprar automaticamente", () => {
    const rows = [product, { ...product, id: "b", name: "Arroz" }].map(productDraft);
    expect(rows.map((r) => r.product_id)).toEqual(["a", "b"]);
    expect(orderLines(rows)).toEqual([]);
  });
  it("aumenta e diminui quantidade sem ficar negativa", () => {
    expect(stepQuantity("2.5", 1)).toBe("3.5");
    expect(stepQuantity("2.5", -1)).toBe("1.5");
    expect(stepQuantity("0", -1)).toBe("0");
  });
  it("aceita quantidade digitada sem incluir preço", () => {
    expect(orderLines([{ ...productDraft(product), qty: "2.5" }])).toEqual([{ product_id: "a", name: "Salmão", qty: 2.5, unit: "kg" }]);
  });
  it("permite unidade, caixa, fardo e quilo", () => {
    expect(ORDER_UNITS.map((u) => u.v)).toEqual(["kg", "un", "cx", "fd"]);
    for (const unit of ["un", "cx", "fd", "kg"]) expect(orderLines([{ ...productDraft(product), qty: "1", unit }])[0]?.unit).toBe(unit);
  });
});