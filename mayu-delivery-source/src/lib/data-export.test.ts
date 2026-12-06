import { describe, expect, it } from "vitest";
import { collectExportPages, csvCell, exportCsvFiles, toCsv } from "./data-export";

describe("exportação de registros", () => {
  it("preserva acentos, separadores, aspas, linhas e valores numéricos", () => {
    expect(toCsv([{ name: 'Salmão; "fresco"\nCaixa', qty: 2.5 }], ["name", "qty"]))
      .toBe('\uFEFF"name";"qty"\r\n"Salmão; ""fresco""\nCaixa";"2.5"\r\n');
    expect(csvCell(null)).toBe('""');
    expect(csvCell(-5)).toBe('"-5"');
  });
  it("neutraliza fórmulas em textos", () => {
    for (const text of ["=1+1", "+123", "-cmd", "@SUM(A1)", "\t=1+1"]) {
      expect(csvCell(text)).toBe(`"'${text}"`);
    }
  });
  it("lê registros além da primeira página", async () => {
    const calls: number[][] = [];
    const rows = await collectExportPages(async (start, end) => {
      calls.push([start, end]);
      return { data: start === 0 ? Array.from({ length: 1000 }, (_, id) => ({ id })) : [{ id: 1000 }], error: null };
    });
    expect(rows).toHaveLength(1001);
    expect(rows[1000]).toEqual({ id: 1000 });
    expect(calls).toEqual([[0, 999], [1000, 1999]]);
  });
  it("não entrega exportação parcial quando uma página falha", async () => {
    await expect(collectExportPages(async (start) => ({ data: start === 0 ? Array(1000).fill({ id: 1 }) : null, error: start === 0 ? null : new Error("falhou") }))).rejects.toThrow();
  });
  it("produz quatro CSV mesmo sem registros e não exporta contas", () => {
    const files = exportCsvFiles({ products: [], suppliers: [], price_history: [], orders: [] });
    expect(Object.keys(files)).toEqual(["estoque.csv", "fornecedores.csv", "compras-notas.csv", "pedidos.csv"]);
    expect(files["pedidos.csv"]).toContain('"items"');
    expect(files["estoque.csv"]).not.toContain("user_id");
  });
});