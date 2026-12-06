import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Download, FileText, Loader2, Share2, TrendingDown, TrendingUp, Minus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { brl, usePriceHistory, useProducts, type PriceRow, type Product } from "@/lib/data";
import { comparisonLabel, expenseReport, monthlyReport, periodLabel, previousPeriodLabel, reportTitle, restaurantToday, shiftDate, shiftMonth, weekStart, weeklyReport, type ReportKind } from "@/lib/weekly-report";
import { downloadPdf, sharePdf } from "@/lib/report-download";

const emptyHistory: PriceRow[] = [];
const emptyProducts: Product[] = [];

export function WeeklyReportPanel({ pricesOnly = false }: { pricesOnly?: boolean }) {
  const historyQuery = usePriceHistory();
  const productsQuery = useProducts();
  const history = historyQuery.data ?? emptyHistory;
  const products = productsQuery.data ?? emptyProducts;
  const [today, setToday] = useState("");
  const [mode, setMode] = useState<ReportKind>("week");
  const [selected, setSelected] = useState("");
  const [month, setMonth] = useState("");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [generating, setGenerating] = useState(false);
  const generation = useRef(0);

  useEffect(() => {
    const tick = () => {
      const current = restaurantToday();
      setToday(current);
      setMonth((value) => value || current.slice(0, 7));
      setCustomStart((value) => value || `${current.slice(0, 7)}-01`);
      setCustomEnd((value) => value || current);
    };
    tick();
    const timer = setInterval(tick, 60_000);
    return () => clearInterval(timer);
  }, []);

  const week = selected || (today ? weekStart(today) : "");
  const invalidPeriod = mode === "custom" && !!customStart && !!customEnd && customEnd < customStart;
  const report = useMemo(() => {
    if (!today) return null;
    if (mode === "week") return week ? weeklyReport(history, products, week) : null;
    if (mode === "month") return month ? monthlyReport(history, products, month) : null;
    return customStart && customEnd && !invalidPeriod ? expenseReport(history, products, customStart, customEnd, "custom") : null;
  }, [customEnd, customStart, history, invalidPeriod, mode, month, products, today, week]);

  useEffect(() => {
    generation.current += 1;
    setFile(null);
    setGenerating(false);
    return () => { generation.current += 1; };
  }, [report]);

  async function generate() {
    if (!report) return;
    const id = ++generation.current;
    setGenerating(true);
    try {
      const { generateExpensePdf } = await import("@/lib/weekly-report-pdf");
      const bytes = await generateExpensePdf(report);
      if (id !== generation.current) return;
      setFile(new File([bytes], `mayu-gastos-${report.start}-a-${report.end}.pdf`, { type: "application/pdf" }));
      toast.success("PDF pronto!");
    } catch {
      if (id === generation.current) toast.error("Não foi possível gerar o PDF. Tente novamente.");
    } finally {
      if (id === generation.current) setGenerating(false);
    }
  }

  async function share() {
    if (!file) return;
    try {
      const result = await sharePdf(file);
      if (result === "downloaded") toast.success("PDF baixado. Anexe o arquivo à conversa no WhatsApp.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível compartilhar o PDF.");
    }
  }

  function resetPeriod() {
    if (!today) return;
    if (mode === "week") setSelected("");
    if (mode === "month") setMonth(today.slice(0, 7));
    if (mode === "custom") {
      setCustomStart(`${today.slice(0, 7)}-01`);
      setCustomEnd(today);
    }
  }

  const title = pricesOnly ? "Comparação semanal automática" : reportTitle(mode);
  const error = historyQuery.isError || productsQuery.isError;
  const loading = !invalidPeriod && (!report || historyQuery.isPending || productsQuery.isPending);
  const atCurrentPeriod = mode === "week" ? !selected : mode === "month" ? month === today.slice(0, 7) : customStart === `${today.slice(0, 7)}-01` && customEnd === today;

  return (
    <section className="mb-8 min-w-0 border-b pb-8" aria-label={title}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg">{title}</h2>
        {!pricesOnly && <Select value={mode} onValueChange={(value) => setMode(value as ReportKind)}>
          <SelectTrigger aria-label="Tipo de período" className="w-full sm:w-48"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="week">Semana</SelectItem>
            <SelectItem value="month">Mês inteiro</SelectItem>
            <SelectItem value="custom">Datas escolhidas</SelectItem>
          </SelectContent>
        </Select>}
      </div>

      {(mode === "week" || pricesOnly) && <div className="mb-5 flex flex-wrap items-end gap-2">
        <Button size="icon" variant="outline" aria-label="Semana anterior" title="Semana anterior" disabled={!week} onClick={() => setSelected(shiftDate(week, -7))}><ChevronLeft /></Button>
        <div className="min-w-0 flex-1 sm:flex-none">
          <label htmlFor={`week-${pricesOnly ? "prices" : "spend"}`} className="mb-1 block text-xs text-muted-foreground">Semana de segunda a domingo</label>
          <Input id={`week-${pricesOnly ? "prices" : "spend"}`} aria-label="Semana do relatório" type="date" value={week} onChange={(e) => { if (e.target.value) setSelected(weekStart(e.target.value)); }} />
        </div>
        <Button size="icon" variant="outline" aria-label="Próxima semana" title="Próxima semana" disabled={!week} onClick={() => setSelected(shiftDate(week, 7))}><ChevronRight /></Button>
      </div>}

      {!pricesOnly && mode === "month" && <div className="mb-5 flex flex-wrap items-end gap-2">
        <Button size="icon" variant="outline" aria-label="Mês anterior" title="Mês anterior" disabled={!month} onClick={() => setMonth(shiftMonth(month, -1))}><ChevronLeft /></Button>
        <div className="min-w-0 flex-1 sm:flex-none">
          <label htmlFor="report-month" className="mb-1 block text-xs text-muted-foreground">Mês do relatório</label>
          <Input id="report-month" aria-label="Mês do relatório" type="month" value={month} onChange={(e) => { if (e.target.value) setMonth(e.target.value); }} />
        </div>
        <Button size="icon" variant="outline" aria-label="Próximo mês" title="Próximo mês" disabled={!month} onClick={() => setMonth(shiftMonth(month, 1))}><ChevronRight /></Button>
      </div>}

      {!pricesOnly && mode === "custom" && <div className="mb-5 grid grid-cols-2 gap-2 sm:max-w-md">
        <div className="min-w-0">
          <label htmlFor="report-start" className="mb-1 block text-xs text-muted-foreground">Data inicial</label>
          <Input id="report-start" aria-label="Data inicial" type="date" value={customStart} max={customEnd || undefined} onChange={(e) => setCustomStart(e.target.value)} />
        </div>
        <div className="min-w-0">
          <label htmlFor="report-end" className="mb-1 block text-xs text-muted-foreground">Data final</label>
          <Input id="report-end" aria-label="Data final" type="date" value={customEnd} min={customStart || undefined} onChange={(e) => setCustomEnd(e.target.value)} />
        </div>
      </div>}

      <div className="mb-5 flex flex-wrap items-center gap-3">
        <Button size="sm" variant="outline" onClick={resetPeriod} disabled={atCurrentPeriod}>{mode === "week" ? "Esta semana" : mode === "month" ? "Mês atual" : "Período atual"}</Button>
        {report && <span className="text-sm capitalize text-muted-foreground">{periodLabel(report.start, report.end, report.kind)}</span>}
      </div>

      {invalidPeriod ? <p role="alert" className="text-destructive">A data final deve ser igual ou posterior à data inicial.</p> : error ? <div role="alert" className="flex flex-wrap items-center gap-3 text-destructive">Não foi possível carregar as notas.<Button variant="outline" onClick={() => { void historyQuery.refetch(); void productsQuery.refetch(); }}>Tentar novamente</Button></div> : loading ? <p className="text-muted-foreground">Carregando notas…</p> : report && <>
        {!pricesOnly && <>
          <div className="mb-5 grid gap-4 sm:grid-cols-3">
            <div><p className="text-sm text-muted-foreground">Total do período</p><p className="mt-1 text-3xl font-semibold text-primary">{brl(report.total)}</p></div>
            <div><p className="text-sm text-muted-foreground">{previousPeriodLabel(report.kind)}</p><p className="mt-1 text-xl font-semibold">{brl(report.previousTotal)}</p></div>
            <div><p className="text-sm text-muted-foreground">Itens de notas confirmadas</p><p className="mt-1 text-xl font-semibold">{report.items.length}</p></div>
          </div>
          {report.categories.length > 0 && <div className="mb-5 divide-y">{report.categories.map((c) => <div key={c.name} className="flex justify-between gap-3 py-2 text-sm"><span className="min-w-0 break-words">{c.name}</span><span className="shrink-0 font-semibold">{brl(c.total)}</span></div>)}</div>}
          <div className="mb-5 flex flex-wrap gap-2">
            {!file ? <Button onClick={() => void generate()} disabled={generating || report.items.length === 0}>{generating ? <Loader2 className="animate-spin" /> : <FileText />}{generating ? "Gerando PDF…" : "Gerar PDF do período"}</Button> : <>
              <Button onClick={() => downloadPdf(file)}><Download />Baixar PDF</Button>
              <Button variant="outline" onClick={() => void share()}><Share2 />Compartilhar PDF</Button>
            </>}
          </div>
          {report.items.length > 0 && <details className="mb-6"><summary className="cursor-pointer text-sm font-semibold">Itens das notas fiscais</summary><div className="mt-3 divide-y">{report.items.map((item) => <div key={item.id} className="flex justify-between gap-3 py-3 text-sm"><div className="min-w-0"><p className="break-words font-medium">{item.name}</p><p className="text-muted-foreground">{item.invoice_date.split("-").reverse().join("/")} · {item.supplier_name || "Sem fornecedor"}</p><p className="text-muted-foreground">{item.qty} {item.unit} × {brl(item.price)}</p></div><span className="shrink-0 font-semibold">{brl(item.total)}</span></div>)}</div></details>}
          <h3 className="mb-3 text-base">Comparação de preços com o período anterior</h3>
        </>}
        <p className="mb-4 text-xs text-muted-foreground">Preço médio por unidade, ponderado pela quantidade comprada · versus o período anterior de mesma duração</p>
        {report.comparisons.length === 0 ? <p className="border border-dashed p-6 text-center text-muted-foreground">Nenhuma nota confirmada neste período.</p> : <div className="divide-y">{report.comparisons.map((c) => {
          const Icon = c.status === "up" ? TrendingUp : c.status === "down" ? TrendingDown : Minus;
          return <div key={c.id} className="grid gap-2 py-3 sm:grid-cols-[minmax(0,1fr)_auto]">
            <div className="min-w-0"><p className="break-words font-medium">{c.name}</p><p className="text-xs text-muted-foreground">Anterior: {brl(c.before)}/{c.unit} · Atual: {brl(c.current)}/{c.unit}</p></div>
            <div className={`flex items-center gap-2 text-sm sm:justify-end ${c.status === "up" ? "text-destructive" : c.status === "down" ? "text-success" : "text-muted-foreground"}`}><Icon className="h-4 w-4 shrink-0" /><span>{comparisonLabel(c)}</span></div>
          </div>;
        })}</div>}
      </>}
    </section>
  );
}
