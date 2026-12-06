import { describe, it, expect } from "vitest";
import { cleanSupplierName, findSupplier, invoiceProductUpdate, needToBuy, onlyDigits, productsFromSupplier, supplierExists } from "./data";

describe("regras de estoque", () => {
  it("quantidade a comprar = mínimo - estoque", () => {
    expect(needToBuy({ stock_qty: 2, min_qty: 10 })).toBe(8);
  });
  it("nada a comprar quando estoque acima do mínimo", () => {
    expect(needToBuy({ stock_qty: 12, min_qty: 10 })).toBe(0);
  });
  it("adiciona DDI 55 em celular brasileiro", () => {
    expect(onlyDigits("(11) 98765-4321")).toBe("5511987654321");
  });
});

describe("produtos por fornecedor", () => {
  const products = [
    { name: "Salmão", category: "Peixes", supplier_id: "porto" },
    { name: "Atum", category: "Peixes", supplier_id: "porto" },
    { name: "Arroz", category: "Mercearia", supplier_id: "porto" },
    { name: "Shoyu", category: "Oriental", supplier_id: "central" },
    { name: "Gengibre", category: "Oriental", supplier_id: null },
  ];
  it("mostra apenas os produtos vinculados ao fornecedor escolhido", () => {
    expect(productsFromSupplier(products, "central").map((p) => p.name)).toEqual(["Shoyu"]);
  });
  it("ordena por categoria e nome sem alterar o catálogo", () => {
    expect(productsFromSupplier(products, "porto").map((p) => p.name)).toEqual(["Arroz", "Atum", "Salmão"]);
    expect(products[0]?.name).toBe("Salmão");
  });
  it("retorna lista vazia para fornecedor sem produtos", () => {
    expect(productsFromSupplier(products, "novo")).toEqual([]);
  });
});

import { usernameToEmail } from "./users.functions";
describe("login por usuário", () => {
  it("converte usuário em e-mail interno", () => {
    expect(usernameToEmail(" Helio ")).toBe("helio@mayu.local");
  });
});

import { receiveStock, monthlySpend } from "./data";
describe("recebimento de pedido", () => {
  it("soma a quantidade recebida ao estoque", () => {
    expect(receiveStock([{ id: "a", stock_qty: 3 }], [{ product_id: "a", name: "Salmão", qty: 5, unit: "kg" }])).toEqual({ a: 8 });
  });
  it("ignora itens digitados sem cadastro", () => {
    expect(receiveStock([{ id: "a", stock_qty: 3 }], [{ product_id: null, name: "X", qty: 5, unit: "un" }])).toEqual({});
  });
});
describe("gasto do mês", () => {
  it("soma preço × quantidade por mês e categoria", () => {
    const r = monthlySpend(
      [{ product_id: "a", price: 10, qty: 2, invoice_date: "2026-11-03" }, { product_id: "a", price: 5, qty: 1, invoice_date: "2026-11-20" }],
      [{ id: "a", category: "Peixes" }],
    );
    expect(r["2026-11"]?.["Peixes"]).toBe(25);
  });
});

describe("vínculo automático entre produto e fornecedor", () => {
  it("preenche o fornecedor de um produto que ainda não tem um", () => {
    expect(invoiceProductUpdate({ stock_qty: 3, supplier_id: null }, 5, 12, "fornecedor-1"))
      .toEqual({ stock_qty: 8, last_price: 12, supplier_id: "fornecedor-1" });
  });
  it("mantém o primeiro fornecedor quando outra nota tem fornecedor diferente", () => {
    expect(invoiceProductUpdate({ stock_qty: 3, supplier_id: "primeiro" }, 5, 12, "segundo"))
      .toEqual({ stock_qty: 8, last_price: 12, supplier_id: "primeiro" });
  });
  it("mantém a ligação existente quando a nota não informa fornecedor", () => {
    expect(invoiceProductUpdate({ stock_qty: 3, supplier_id: "primeiro" }, 5, 12, null).supplier_id).toBe("primeiro");
  });
  it("recupera o cadastro existente para vincular o produto sem duplicar o fornecedor", () => {
    expect(findSupplier([{ id: "porto", name: "Peixaria do Porto" }], " PEIXARIA  DO PORTO ")).toEqual({ id: "porto", name: "Peixaria do Porto" });
  });
  it("não trata 'Não identificado' como fornecedor", () => {
    expect(cleanSupplierName(" Não   identificado ")).toBe("");
    expect(cleanSupplierName(" Peixaria   do Porto ")).toBe("Peixaria do Porto");
  });
});

describe("fornecedor automático da nota", () => {  it("não duplica fornecedor com diferença de maiúsculas e espaços", () => {
    expect(supplierExists([{ name: "Peixaria do Porto" }], "  PEIXARIA   DO PORTO ")).toBe(true);
  });
  it("permite cadastrar um fornecedor novo", () => {
    expect(supplierExists([{ name: "Peixaria do Porto" }], "Mercearia Central")).toBe(false);
  });
  it("não cadastra fornecedor sem nome", () => {
    expect(supplierExists([], "   ")).toBe(false);
  });
});
