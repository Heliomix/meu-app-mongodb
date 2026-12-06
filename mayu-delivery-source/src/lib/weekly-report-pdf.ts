import { PDFDocument, StandardFonts } from "pdf-lib";
import { brl, APP_NAME } from "./data";
import { comparisonLabel, dateLabel, periodLabel, previousPeriodLabel, reportTitle, type ExpenseReport } from "./weekly-report";

export async function generateExpensePdf(report: ExpenseReport): Promise<Uint8Array<ArrayBuffer>> {
  const pdf = await PDFDocument.create();
  const currentPeriod = periodLabel(report.start, report.end, report.kind);
  const previousPeriod = periodLabel(report.previous, report.previousEnd, report.kind);
  pdf.setTitle(`${reportTitle(report.kind)} — ${APP_NAME} — ${currentPeriod}`);
  pdf.setAuthor(APP_NAME);
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const safe = (text: string) => [...text].map((char) => {
    try { font.encodeText(char); return char; } catch { return "?"; }
  }).join("");
  let page = pdf.addPage([595.28, 841.89]);
  let y = 790;
  const newPage = () => {
    page = pdf.addPage([595.28, 841.89]);
    y = 790;
    page.drawText(APP_NAME, { x: 40, y, size: 13, font: bold });
    y -= 20;
    page.drawText(safe(`${reportTitle(report.kind)} | ${currentPeriod}`), { x: 40, y, size: 9, font });
    y -= 28;
  };
  const line = (text: string, size = 10, strong = false) => {
    if (y < 65) newPage();
    page.drawText(safe(text), { x: 40, y, size, font: strong ? bold : font });
    y -= size + 10;
  };
  const wrap = (text: string, width: number) => {
    const lines: string[] = [];
    let current = "";
    for (const word of safe(text).split(/\s+/)) {
      const candidate = current ? `${current} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, 9) <= width) { current = candidate; continue; }
      if (current) { lines.push(current); current = ""; }
      for (const char of word) {
        if (font.widthOfTextAtSize(current + char, 9) > width && current) { lines.push(current); current = ""; }
        current += char;
      }
    }
    if (current) lines.push(current.trim());
    return lines.length ? lines : [""];
  };
  const table = (headers: string[], widths: number[], rows: string[][]) => {
    const drawRow = (cells: string[], strong = false) => {
      const blocks = cells.map((cell, i) => wrap(cell, (widths[i] ?? 80) - 10));
      const height = Math.max(...blocks.map((b) => b.length)) * 12 + 10;
      let x = 40;
      blocks.forEach((block, i) => {
        block.forEach((text, j) => page.drawText(text, { x, y: y - j * 12, size: 9, font: strong ? bold : font }));
        x += widths[i] ?? 80;
      });
      y -= height;
    };
    if (y < 110) newPage();
    drawRow(headers, true);
    for (const cells of rows) {
      const height = Math.max(...cells.map((cell, i) => wrap(cell, (widths[i] ?? 80) - 10).length)) * 12 + 10;
      if (y - height < 60) { newPage(); drawRow(headers, true); }
      drawRow(cells);
    }
    y -= 12;
  };
  line(APP_NAME, 22, true);
  line(reportTitle(report.kind), 16, true);
  line(currentPeriod);
  line(`Total: ${brl(report.total)}`, 18, true);
  line(`${previousPeriodLabel(report.kind)} (${previousPeriod}): ${brl(report.previousTotal)}`);
  line(`${report.items.length} itens de notas confirmadas | Quantidade x preço unitário`);
  y -= 8;
  line("Gastos por categoria", 13, true);
  table(["Categoria", "Total"], [390, 125], report.categories.map((c) => [c.name, brl(c.total)]));
  line("Itens das notas fiscais", 13, true);
  table(["Data / fornecedor", "Produto", "Qtd.", "Preço unit.", "Total"], [115, 165, 65, 85, 85], report.items.map((i) => [dateLabel(i.invoice_date) + " / " + (i.supplier_name || "Não informado"), i.name, `${i.qty} ${i.unit}`, brl(i.price), brl(i.total)]));
  line("Comparação de preços com o período anterior", 13, true);
  line("Preço médio por unidade, ponderado pelas quantidades compradas.", 9);
  table(["Produto / unidade", "Período anterior", "Período escolhido", "Variação"], [170, 105, 100, 140], report.comparisons.map((c) => [`${c.name} / ${c.unit}`, brl(c.before), brl(c.current), comparisonLabel(c)]));
  line("Sem compra anterior: não há base para comparar o preço desse produto.", 9);
  const pages = pdf.getPages();
  pages.forEach((p, i) => p.drawText(safe(`${APP_NAME} | Página ${i + 1} de ${pages.length}`), { x: 40, y: 30, size: 8, font }));
  return new Uint8Array(await pdf.save());
}

export const generateWeeklyPdf = generateExpensePdf;
