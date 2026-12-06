import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { ReactNode } from "react";

const { insert } = vi.hoisted(() => ({ insert: vi.fn().mockResolvedValue({ error: null }) }));
vi.mock("@/components/AppShell", () => ({ AppShell: ({ children }: { children: ReactNode }) => <div>{children}</div> }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: () => ({ insert }) } }));
vi.mock("@/lib/data", async (original) => ({
  ...await original<typeof import("@/lib/data")>(),
  useProducts: () => ({ data: [
    { id: "a", name: "Salmão", category: "Peixes", unit: "kg", last_price: 40, stock_qty: 0, min_qty: 0 },
    { id: "b", name: "Arroz", category: "Mercearia", unit: "un", last_price: null, stock_qty: 0, min_qty: 0 },
  ], isPending: false, isError: false }),
  useSuppliers: () => ({ data: [{ id: "s", name: "Fornecedor", phone: "11987654321" }] }),
}));
import { Route } from "./pedido";

afterEach(() => { cleanup(); vi.restoreAllMocks(); insert.mockClear(); });

it("salva sem fornecedor e sem preço, com quantidade e fardo", async () => {
  const Component = Route.options.component;
  if (!Component) throw new Error("Tela de pedido ausente");
  const open = vi.spyOn(window, "open").mockReturnValue(null);
  render(<Component />);
  fireEvent.click(screen.getByRole("button", { name: "Novo pedido" }));
  expect(screen.getAllByTestId("order-item")).toHaveLength(2);
  fireEvent.click(screen.getByRole("button", { name: "Aumentar Salmão" }));
  expect(screen.getByLabelText("Quantidade de Salmão")).toHaveValue(1);
  fireEvent.click(screen.getByRole("button", { name: "Diminuir Salmão" }));
  expect(screen.getByLabelText("Quantidade de Salmão")).toHaveValue(0);
  fireEvent.change(screen.getByLabelText("Quantidade de Salmão"), { target: { value: "2.5" } });
  const row = screen.getByText("Salmão").closest('[data-testid="order-item"]');
  if (!row) throw new Error("Produto ausente");
  fireEvent.click(within(row as HTMLElement).getByRole("button", { name: "Fardo" }));
  fireEvent.click(screen.getByRole("button", { name: "Enviar pelo WhatsApp (1)" }));
  await waitFor(() => expect(insert).toHaveBeenCalledTimes(1));
  expect(insert.mock.calls[0]?.[0]?.items).toEqual([{ product_id: "a", name: "Salmão", qty: 2.5, unit: "fd" }]);
  expect(insert.mock.calls[0]?.[0]?.supplier_id).toBeNull();
  const url = new URL(String(open.mock.calls[0]?.[0]));
  expect(url.searchParams.has("phone")).toBe(false);
  expect(url.searchParams.get("text")).toContain("2.5 fd - Salmão");
  expect(url.searchParams.get("text")).not.toContain("R$");
});