import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { ReactNode } from "react";

const mocks = vi.hoisted(() => ({
  read: vi.fn(),
  refresh: vi.fn(),
  supplierInsert: vi.fn(),
  productInsert: vi.fn(),
  productUpdate: vi.fn(),
  historyInsert: vi.fn(),
}));

vi.mock("@/components/AppShell", () => ({ AppShell: ({ children }: { children: ReactNode }) => <div>{children}</div> }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: () => mocks.read }));
vi.mock("@/lib/invoice.functions", () => ({ readInvoice: {} }));
vi.mock("@/lib/data", async (original) => ({
  ...await original<typeof import("@/lib/data")>(),
  useProducts: () => ({ data: [
    { id: "a", name: "Salmão", category: "Peixes", unit: "kg", stock_qty: 3, supplier_id: "primeiro" },
    { id: "b", name: "Arroz", category: "Mercearia", unit: "un", stock_qty: 1, supplier_id: null },
  ] }),
  useRefresh: () => mocks.refresh,
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => {
      if (table === "suppliers") return {
        select: vi.fn().mockResolvedValue({ data: [], error: null }),
        insert: mocks.supplierInsert,
      };
      if (table === "products") return { insert: mocks.productInsert, update: mocks.productUpdate };
      if (table === "price_history") return { insert: mocks.historyInsert };
      throw new Error(`Tabela inesperada: ${table}`);
    },
  },
}));

import { Route } from "./notas";

beforeEach(() => {
  mocks.read.mockResolvedValue({
    supplier: "Fornecedor da Nota",
    date: "2026-11-29",
    items: [
      { name: "Salmão", qty: 2, unit: "kg", unit_price: 30 },
      { name: "Arroz", qty: 4, unit: "un", unit_price: 5 },
      { name: "Atum", qty: 1, unit: "kg", unit_price: 40 },
    ],
  });
  mocks.supplierInsert.mockReturnValue({
    select: () => ({ single: vi.fn().mockResolvedValue({ data: { id: "fornecedor-1", name: "Fornecedor da Nota" }, error: null }) }),
  });
  mocks.productInsert.mockReturnValue({
    select: () => ({ single: vi.fn().mockResolvedValue({ data: { id: "novo-produto" }, error: null }) }),
  });
  mocks.productUpdate.mockReturnValue({ eq: vi.fn().mockResolvedValue({ error: null }) });
  mocks.historyInsert.mockResolvedValue({ error: null });
  vi.stubGlobal("createImageBitmap", vi.fn().mockResolvedValue({ width: 100, height: 100, close: vi.fn() }));
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(() => ({ drawImage: vi.fn(), fillRect: vi.fn() }) as unknown as CanvasRenderingContext2D);
  vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockReturnValue("data:image/png;base64,teste");
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("vincula automaticamente produtos novos e sem fornecedor, mantendo o primeiro fornecedor", async () => {
  const Component = Route.options.component;
  if (!Component) throw new Error("Tela de notas ausente");
  render(<Component />);
  fireEvent.change(screen.getByLabelText("Foto da nota fiscal"), {
    target: { files: [new File(["nota"], "nota.png", { type: "image/png" })] },
  });
  const confirm = await screen.findByRole("button", { name: "Confirmar e atualizar estoque" });
  fireEvent.click(confirm);

  await waitFor(() => expect(mocks.historyInsert).toHaveBeenCalledTimes(3));
  expect(mocks.supplierInsert).toHaveBeenCalledWith({ name: "Fornecedor da Nota" });
  expect(mocks.productUpdate).toHaveBeenNthCalledWith(1, { stock_qty: 5, last_price: 30, supplier_id: "primeiro" });
  expect(mocks.productUpdate).toHaveBeenNthCalledWith(2, { stock_qty: 5, last_price: 5, supplier_id: "fornecedor-1" });
  expect(mocks.productInsert).toHaveBeenCalledWith({ name: "Atum", unit: "kg", stock_qty: 1, last_price: 40, supplier_id: "fornecedor-1" });
  expect(mocks.historyInsert).toHaveBeenCalledWith({ product_id: "novo-produto", supplier_name: "Fornecedor da Nota", price: 40, qty: 1, invoice_date: "2026-11-29" });
});

it("preserva detalhes de notas compridas e avisa quando o OCR não encontra itens", async () => {
  const close = vi.fn();
  vi.mocked(createImageBitmap).mockResolvedValueOnce({ width: 900, height: 3600, close } as unknown as ImageBitmap);
  mocks.read.mockResolvedValueOnce({ supplier: "", date: "", items: [] });
  const Component = Route.options.component;
  if (!Component) throw new Error("Tela de notas ausente");
  render(<Component />);

  fireEvent.change(screen.getByLabelText("Foto da nota fiscal"), {
    target: { files: [new File(["nota"], "nota.jpg", { type: "image/jpeg" })] },
  });

  expect(await screen.findByRole("alert")).toHaveTextContent("A leitura não encontrou itens");
  const [canvas] = vi.mocked(HTMLCanvasElement.prototype.toDataURL).mock.instances;
  expect(canvas).toMatchObject({ width: 700, height: 2800 });
  expect(close).toHaveBeenCalledOnce();
  expect(screen.queryByRole("button", { name: "Confirmar e atualizar estoque" })).toBeNull();
});

it("encerra o carregamento sem repetir a leitura nem salvar dados quando faltam créditos", async () => {
  mocks.read.mockRejectedValueOnce(new Error("INVOICE_AI_PAYMENT"));
  const Component = Route.options.component;
  if (!Component) throw new Error("Tela de notas ausente");
  render(<Component />);
  fireEvent.change(screen.getByLabelText("Foto da nota fiscal"), {
    target: { files: [new File(["nota"], "nota.png", { type: "image/png" })] },
  });
  await waitFor(() => expect(screen.getByRole("button", { name: "Tirar foto da nota fiscal" })).toBeEnabled());
  expect(mocks.read).toHaveBeenCalledTimes(1);
  expect(mocks.supplierInsert).not.toHaveBeenCalled();
  expect(mocks.productInsert).not.toHaveBeenCalled();
  expect(mocks.productUpdate).not.toHaveBeenCalled();
  expect(mocks.historyInsert).not.toHaveBeenCalled();
});
