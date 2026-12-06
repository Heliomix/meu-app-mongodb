import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import { generateExpensePdf, generateWeeklyPdf } from "./weekly-report-pdf";
import { expenseReport, monthlyReport, weeklyReport } from "./weekly-report";

describe("exportação do relatório semanal", () => {
  it("gera um PDF válido para os gastos calculados das notas", async () => {
    const report = weeklyReport([{ id: "1", product_id: "a", price: 13, qty: 2, invoice_date: "2026-11-24", supplier_name: "Fornecedor" }], [{ id: "a", name: "Salmão", category: "Peixes", unit: "kg" }], "2026-11-27");
    expect(report.total).toBe(26);
    const bytes = await generateWeeklyPdf(report);
    expect(new TextDecoder().decode(bytes.slice(0, 4))).toBe("%PDF");
    expect((await PDFDocument.load(bytes)).getPageCount()).toBe(1);
  });
  it("exporta semanas extensas em várias páginas sem descartar notas", async () => {
    const history = Array.from({ length: 100 }, (_, i) => ({ id: String(i), product_id: "a", price: 1, qty: 1, invoice_date: "2026-11-24", supplier_name: "Fornecedor com nome comprido" }));
    const report = weeklyReport(history, [{ id: "a", name: "Salmão", category: "Peixes", unit: "kg" }], "2026-11-27");
    expect(report.items.length).toBe(100);
    expect(report.total).toBe(100);
    const pdf = await PDFDocument.load(await generateWeeklyPdf(report));
    expect(pdf.getPageCount()).toBeGreaterThan(1);
  });
  it("identifica no PDF o mês inteiro escolhido", async () => {
    const history = [{ id: "1", product_id: "a", price: 10, qty: 2, invoice_date: "2026-11-30", supplier_name: "Fornecedor" }];
    const report = monthlyReport(history, [{ id: "a", name: "Salmão", category: "Peixes", unit: "kg" }], "2026-11");
    const pdf = await PDFDocument.load(await generateExpensePdf(report));
    expect(pdf.getTitle()).toContain("novembro de 2026");
    expect(report.total).toBe(20);
  });
  it("identifica no PDF as datas inicial e final escolhidas", async () => {
    const history = [{ id: "1", product_id: "a", price: 10, qty: 2, invoice_date: "2026-11-12", supplier_name: "Fornecedor" }];
    const report = expenseReport(history, [{ id: "a", name: "Salmão", category: "Peixes", unit: "kg" }], "2026-11-10", "2026-11-12");
    const pdf = await PDFDocument.load(await generateExpensePdf(report));
    expect(pdf.getTitle()).toContain("10/11/2026 a 12/11/2026");
  });
});