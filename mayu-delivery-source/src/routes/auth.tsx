import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/PasswordInput";
import { Label } from "@/components/ui/label";
import { APP_NAME } from "@/lib/data";
import { createFirstAdmin, needsSetup, usernameToEmail } from "@/lib/users.functions";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: `Entrar — ${APP_NAME}` },
      { name: "description", content: "Acesse o controle de estoque e pedidos do Mayu Delivery." },
      { property: "og:title", content: `Entrar — ${APP_NAME}` },
      { property: "og:description", content: "Acesse o controle de estoque e pedidos do Mayu Delivery." },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const checkSetup = useServerFn(needsSetup);
  const firstAdmin = useServerFn(createFirstAdmin);
  const [setup, setSetup] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [setupCode, setSetupCode] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => { checkSetup().then(setSetup).catch(() => {}); }, [checkSetup]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      if (setup) await firstAdmin({ data: { username, password, setupCode } });
      const { error } = await supabase.auth.signInWithPassword({ email: usernameToEmail(username), password });
      if (error) { toast.error("Usuário ou senha incorretos"); return; }
      navigate({ to: "/" });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <form onSubmit={submit} className="tech-card w-full max-w-sm space-y-4 rounded-xl border bg-card p-8">
        <div className="text-center">
          <span className="glow mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-primary font-display text-2xl text-primary-foreground">寿</span>
          <h1 className="text-2xl">{APP_NAME}</h1>
          <p className="text-sm text-muted-foreground">{setup ? "Crie o usuário administrador" : "Estoque e pedidos de insumos"}</p>
        </div>
        <div className="space-y-1">
          <Label htmlFor="user">Usuário</Label>
          <Input id="user" autoComplete="username" autoCapitalize="none" required value={username} onChange={(e) => setUsername(e.target.value)} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="pw">Senha</Label>
          <PasswordInput id="pw" autoComplete={setup ? "new-password" : "current-password"} required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        {setup && (
          <div className="space-y-1">
            <Label htmlFor="setup-code">Código de configuração</Label>
            <PasswordInput id="setup-code" autoComplete="off" required value={setupCode} onChange={(e) => setSetupCode(e.target.value)} />
          </div>
        )}
        <Button className="w-full" disabled={loading}>{setup ? "Criar administrador" : "Entrar"}</Button>
        {!setup && <p className="text-center text-xs text-muted-foreground">Esqueceu a senha? Peça ao administrador.</p>}
      </form>
    </div>
  );
}
