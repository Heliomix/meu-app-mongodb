import { expect, it } from "vitest";
import { INVOICE_AI_PAYMENT, invoiceReadError } from "./invoice-error";

it("distingue o bloqueio de pagamento de uma falha de reconhecimento", () => {
  expect(invoiceReadError(new Error(INVOICE_AI_PAYMENT)).kind).toBe("payment");
  expect(invoiceReadError(new Error("AI Gateway rejected the request for payment reasons. Ask the workspace owner to review credits and pending generations.")).kind).toBe("payment");
  expect(invoiceReadError(new Error("Imagem ilegível")).kind).toBe("read");
});

it("identifica sessão expirada sem tratá-la como foto ilegível", () => {
  expect(invoiceReadError(new Error("Unauthorized: Invalid token")).kind).toBe("session");
});