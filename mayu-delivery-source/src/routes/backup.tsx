import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Archive, CloudCheck, Download, Loader2, Share2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { collectExportPages, exportCsvFiles, exportReadme } from "@/lib/data-export";
import { downloadPdf } from "@/lib/report-download";

export const Route = createFileRoute("/backup")({
  head: () => ({ meta: [
    { title: "Backup e exportação — Mayu Delivery" },
    { name: "description", content: "Exporte estoque, fornecedores, compras e pedidos em ZIP ou CSV e consulte as opções de segurança na nuvem." },
    { property: "og:title", content: "Backup e exportação — Mayu Delivery" },
    { property: "og:description", content: "Cópias dos registros do delivery em ZIP e planilhas CSV." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: BackupPage,
});

function BackupPage() {
  const [busy, setBusy] = useState(false);
  const [prepared, setPrepared] = useState<{ zip: File; csv: File[]; counts: number[]; date: string } | null>(null);
  const [error, setError] = useState("");

  async function prepare() {
    setBusy(true);
    setPrepared(null);
    setError("");
    try {
      const [products, suppliers, price_history, orders] = await Promise.all([
        collectExportPages((start, end) => supabase.from("products").select("*").order("id").range(start, end)),
        collectExportPages((start, end) => supabase.from("suppliers").select("*").order("id").range(start, end)),
        collectExportPages((start, end) => supabase.from("price_history").select("*").order("id").range(start, end)),
        collectExportPages((start, end) => supabase.from("orders").select("*").order("id").range(start, end)),
      ]);
      const now = new Date();
      const stamp = now.toISOString().replace(/[:.]/g, "-");
      const files = exportCsvFiles({ products, suppliers, price_history, orders });
      const { default: JSZip } = await import("jszip");
      const zip = new JSZip();
      for (const [name, content] of Object.entries(files)) zip.file(name, content);
      zip.file("LEIA-ME.txt", `Exportado em ${now.toISOString()}\n\n${exportReadme}`);
      const blob = await zip.generateAsync({ type: "blob", compression: "DEFLATE" });
      setPrepared({ zip: new File([blob], `mayu-registros-${stamp}.zip`, { type: "application/zip" }), csv: Object.entries(files).map(([name, content]) => new File([content], name, { type: "text/csv;charset=utf-8" })), counts: [products.length, suppliers.length, price_history.length, orders.length], date: now.toLocaleString("pt-BR") });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível preparar a exportação. Tente novamente.");
    } finally { setBusy(false); }
  }

  async function share(file: File) {
    if (!navigator.canShare?.({ files: [file] })) { downloadPdf(file); return; }
    try { await navigator.share({ files: [file], title: "Registros — Mayu Delivery" }); }
    catch (e) { if (!(e instanceof DOMException && e.name === "AbortError")) toast.error("Não foi possível compartilhar. Use Baixar ZIP."); }
  }

  return <AppShell title="Backup e exportação">
    <section className="space-y-4 border-b pb-6">
      <div className="flex items-center gap-3"><CloudCheck className="h-6 w-6 shrink-0 text-primary" /><h2 className="text-lg">Dados na nuvem</h2></div>
      <p className="text-sm text-muted-foreground">Seus registros salvos não dependem do cache do navegador. Ao trocar de aparelho, entre com o mesmo usuário e senha.</p>
    </section>
    <section className="space-y-4 border-b py-6">
      <h2 className="text-lg">Exportar registros</h2>
      <p className="text-sm text-muted-foreground">Estoque, fornecedores, compras das notas confirmadas e pedidos. Não inclui fotos, contas, senhas ou estrutura do banco; não é uma cópia completa restaurável.</p>
      <Button onClick={prepare} disabled={busy}><span>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Archive className="h-4 w-4" />}</span>{busy ? "Preparando…" : prepared ? "Atualizar exportação" : "Preparar exportação"}</Button>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {prepared && <div className="space-y-4">
        <p role="status" className="text-sm text-muted-foreground">Preparado em {prepared.date}</p>
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">{["Produtos", "Fornecedores", "Compras", "Pedidos"].map((label, i) => <div key={label}><dt className="text-sm text-muted-foreground">{label}</dt><dd className="text-xl font-semibold">{prepared.counts[i] ?? 0}</dd></div>)}</dl>
        <div className="flex flex-wrap gap-2"><Button onClick={() => downloadPdf(prepared.zip)}><Download className="h-4 w-4" />Baixar ZIP</Button><Button variant="outline" onClick={() => share(prepared.zip)}><Share2 className="h-4 w-4" />Compartilhar</Button></div>
        <div className="grid gap-2 sm:grid-cols-2">{prepared.csv.map((file) => <Button key={file.name} variant="outline" className="justify-start" onClick={() => downloadPdf(file)}><Download className="h-4 w-4 shrink-0" />{file.name}</Button>)}</div>
        <p className="text-sm text-muted-foreground">Guarde os arquivos em local privado. Os CSV não têm importação automática no aplicativo.</p>
      </div>}
    </section>
    <section className="space-y-4 py-6">
      <div className="flex items-center gap-3"><ShieldCheck className="h-6 w-6 shrink-0 text-primary" /><h2 className="text-lg">Cópia completa e restauração</h2></div>
      <p className="text-sm text-muted-foreground">O administrador do Supabase pode consultar as cópias do banco no painel do projeto. Fotos e outros arquivos de armazenamento devem ser copiados separadamente.</p>
    </section>
  </AppShell>;
}