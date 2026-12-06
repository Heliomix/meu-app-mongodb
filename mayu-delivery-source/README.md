# Mayu Delivery

Gestão de estoque, pedidos, notas fiscais e relatórios para a equipe do restaurante. O app usa React e TanStack Start, Supabase para login e dados e Google Gemini para extrair itens das fotos de notas.

## Desenvolvimento

Use Node.js 24 e Bun 1.4.5. Copie `.env.example` para `.env.local` e preencha os valores do seu ambiente. Use credenciais de teste para desenvolvimento.

```sh
bun install --frozen-lockfile
bun run dev
bun run test
bun run build
```

## Banco novo e primeiro acesso

Aplique em ordem os arquivos SQL numerados de `drizzle/migrations/` em um projeto Supabase novo. Desative o cadastro público no painel de autenticação. As contas da equipe são criadas pelo administrador dentro do Mayu.

Crie no Worker o segredo `MAYU_SETUP_CODE` com um valor aleatório de uso inicial. Na tela de login, escolha seu usuário e sua senha e preencha o código de configuração. Depois de confirmar o acesso do administrador, remova o segredo do Worker.

## Publicação e atualizações

No repositório `Heliomix/meu-app-mongodb`, o workflow `.github/workflows/mayu-cloudflare.yml` testa, compila e publica esta pasta no Cloudflare Workers quando ela muda na branch `master`.

Configure no GitHub as variáveis `CLOUDFLARE_ACCOUNT_ID`, `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY`, além do segredo `CLOUDFLARE_API_TOKEN` com acesso ao Worker. O Worker gerado se chama `mayu-delivery`.

No Cloudflare, configure as variáveis de execução `SUPABASE_URL` e `SUPABASE_PUBLISHABLE_KEY` e os segredos `SUPABASE_SERVICE_ROLE_KEY` e `GEMINI_API_KEY`. As variáveis do Supabase no GitHub e no Worker devem indicar o mesmo projeto. A chave administrativa e a chave do Gemini ficam somente no ambiente do servidor.

Se os dados estiverem no Lovable Cloud, exporte e migre o banco e as contas para o Supabase da equipe antes de trocar o endereço de produção. Confirme login, permissões, estoque, histórico e leitura de uma nota em um ambiente de teste. A leitura automática envia ao Gemini a imagem da nota escolhida pela equipe.

## Instalação no celular

Abra o novo endereço HTTPS no Chrome do Android ou no Safari do iPhone e use **Adicionar à tela inicial**. As atualizações web aparecem no mesmo endereço após a publicação. O APK antigo usa o endereço anterior. Gere um APK com o novo endereço definitivo para distribuir a versão Android quando o Worker estiver publicado.
