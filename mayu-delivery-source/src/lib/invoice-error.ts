export const INVOICE_AI_PAYMENT = "INVOICE_AI_PAYMENT";

export function invoiceReadError(error: unknown) {
  const message = error instanceof Error ? error.message : "";
  if (message.includes(INVOICE_AI_PAYMENT) || message.includes("AI Gateway rejected the request for payment reasons")) {
    return { kind: "payment", message: "A leitura automática está sem créditos de IA. Peça ao administrador para verificar a cobrança do serviço de leitura." } as const;
  }
  if (message.includes("INVOICE_OCR_UNCONFIGURED")) {
    return { kind: "read", message: "A leitura automática precisa ser configurada pelo administrador." } as const;
  }
  if (message.includes("INVOICE_OCR_QUOTA") || message.includes("INVOICE_OCR_UNAVAILABLE")) {
    return { kind: "read", message: "O serviço de leitura de notas está indisponível. Tente novamente mais tarde." } as const;
  }
  if (message.includes("INVOICE_NO_ITEMS")) {
    return { kind: "read", message: "A leitura não encontrou itens. Fotografe a nota de perto, com os nomes, quantidades e preços legíveis." } as const;
  }
  if (message.includes("Unauthorized")) {
    return { kind: "session", message: "Sua sessão expirou. Entre novamente no app para ler a nota." } as const;
  }
  return { kind: "read", message: "Não consegui ler a nota. Confira sua conexão e tente uma foto nítida da nota inteira." } as const;
}