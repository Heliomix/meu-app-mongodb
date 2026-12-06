/* global self */
self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || request.mode !== "navigate") return;
  if (new URL(request.url).origin !== self.location.origin) return;

  event.respondWith(
    fetch(request).catch(
      () =>
        new Response(
          `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Mayu Delivery</title>
  <style>
    body { background: #0a0a0a; color: #fafafa; font: 1rem system-ui; margin: 2rem; }
    main { max-width: 28rem; margin: 12vh auto; }
    button { font: inherit; padding: .7rem 1rem; }
  </style>
</head>
<body>
  <main>
    <h1>Conexão indisponível</h1>
    <p>O Mayu Delivery precisa de internet para acessar os dados da equipe. Confira sua conexão e tente novamente.</p>
    <form method="get"><button type="submit">Tentar novamente</button></form>
  </main>
</body>
</html>`,
          {
            status: 503,
            headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
          },
        ),
    ),
  );
});
