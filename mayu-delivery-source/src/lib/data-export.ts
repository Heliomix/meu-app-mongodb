import type { Tables } from "@/integrations/supabase/types";

export type ExportData = {
  products: Tables<"products">[];
  suppliers: Tables<"suppliers">[];
  price_history: Tables<"price_history">[];
  orders: Tables<"orders">[];
};

/** Preserve numbers and neutralize spreadsheet formulas from text fields. */
export function csvCell(value: unknown): string {
  let text = value == null ? "" : typeof value === "object" ? JSON.stringify(value) : String(value);
  if (typeof value === "string" && /^[\s\uFEFF]*[=+@-]/u.test(text)) text = "'" + text;
  return `"${text.replace(/"/g, '""')}"`;
}

export function toCsv<T extends object>(rows: T[], columns: readonly (keyof T)[]): string {
  return "\uFEFF" + [columns.map(String).map(csvCell).join(";"), ...rows.map((row) => columns.map((key) => csvCell(row[key])).join(";"))].join("\r\n") + "\r\n";
}

export function exportCsvFiles(data: ExportData) {
  return {
    "estoque.csv": toCsv(data.products, ["id", "name", "category", "unit", "stock_qty", "min_qty", "last_price", "supplier_id", "barcode", "created_at"]),
    "fornecedores.csv": toCsv(data.suppliers, ["id", "name", "phone", "created_at"]),
    "compras-notas.csv": toCsv(data.price_history, ["id", "product_id", "invoice_date", "supplier_name", "qty", "price", "created_at"]),
    "pedidos.csv": toCsv(data.orders, ["id", "created_at", "status", "received_at", "supplier_id", "items", "message"]),
  };
}

export async function collectExportPages<T>(read: (start: number, end: number) => PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[]> {
  const rows: T[] = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await read(offset, offset + 999);
    if (error) throw new Error("Não foi possível ler todos os registros. Tente novamente.");
    if (!data) throw new Error("A leitura não retornou dados. Tente novamente.");
    rows.push(...data);
    if (data.length < 1000) return rows;
  }
}

export const exportReadme = `Mayu Delivery — exportação de registros

Conteúdo: estoque, fornecedores, compras de notas confirmadas e pedidos.
CSV: UTF-8, separador ponto e vírgula. Os nomes das colunas correspondem aos campos dos registros. items contém os itens do pedido em JSON; price é preço unitário e qty é quantidade.
Textos que poderiam ser fórmulas de planilha recebem um apóstrofo de proteção.
Leituras são realizadas em sequência por página; alterações simultâneas podem ocorrer durante a exportação.

Esta exportação NÃO é uma cópia completa restaurável do banco: não inclui estrutura, contas, senhas, permissões ou arquivos/fotos. Não há importação automática desses CSV no aplicativo. Guarde em local privado.

Cópia completa: solicite um backup do banco ao administrador do projeto Supabase. O administrador deve guardar os arquivos de armazenamento separadamente.
`;