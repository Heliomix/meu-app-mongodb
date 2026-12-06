import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Trash2, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/PasswordInput";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { createTeamUser, deleteTeamUser } from "@/lib/users.functions";

export const Route = createFileRoute("/conta")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Conta e usuários — Mayu Delivery" },
      { name: "description", content: "Altere sua senha e gerencie os usuários da equipe." },
      { property: "og:title", content: "Conta e usuários — Mayu Delivery" },
      { property: "og:description", content: "Altere sua senha e gerencie os usuários da equipe." },
    ],
  }),
  component: AccountPage,
});

function useTeam() {
  return useQuery({
    queryKey: ["team"],
    queryFn: async () => {
      const { data: auth } = await supabase.auth.getUser();
      const [{ data: profiles }, { data: roles }] = await Promise.all([
        supabase.from("profiles").select("*").order("username"),
        supabase.from("user_roles").select("user_id, role"),
      ]);
      const me = auth.user?.id;
      const list = (profiles ?? []).map((p) => ({ ...p, admin: (roles ?? []).some((r) => r.user_id === p.id && r.role === "admin") }));
      return { me, list, isAdmin: list.some((p) => p.id === me && p.admin) };
    },
  });
}

function AccountPage() {
  const { data } = useTeam();
  const qc = useQueryClient();
  const create = useServerFn(createTeamUser);
  const remove = useServerFn(deleteTeamUser);
  const [pw, setPw] = useState({ current: "", next: "", confirm: "" });
  const [nu, setNu] = useState({ username: "", password: "", role: "user" as "user" | "admin" });
  const me = data?.list.find((p) => p.id === data.me);

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    if (pw.next.length < 6) { toast.error("A nova senha deve ter ao menos 6 caracteres"); return; }
    if (pw.next !== pw.confirm) { toast.error("As senhas não conferem"); return; }
    const { data: u } = await supabase.auth.getUser();
    const { error: bad } = await supabase.auth.signInWithPassword({ email: u.user?.email ?? "", password: pw.current });
    if (bad) { toast.error("Senha atual incorreta"); return; }
    const { error } = await supabase.auth.updateUser({ password: pw.next });
    if (error) { toast.error("Não foi possível alterar a senha"); return; }
    toast.success("Senha alterada!");
    setPw({ current: "", next: "", confirm: "" });
  }

  async function addUser(e: React.FormEvent) {
    e.preventDefault();
    try {
      await create({ data: nu });
      toast.success(`Usuário ${nu.username} criado`);
      setNu({ username: "", password: "", role: "user" });
      qc.invalidateQueries({ queryKey: ["team"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro");
    }
  }

  return (
    <AppShell title="Conta">
      <div className="grid gap-6 md:grid-cols-2">
        <form onSubmit={changePassword} className="tech-card space-y-3 rounded-lg border bg-card p-5">
          <h2 className="text-lg">Minha senha</h2>
          {me && <p className="text-sm text-muted-foreground">Conectado como <b className="text-primary">{me.username}</b></p>}
          <div><Label>Senha atual</Label><PasswordInput autoComplete="current-password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} /></div>
          <div><Label>Nova senha</Label><PasswordInput autoComplete="new-password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} /></div>
          <div><Label>Confirmar nova senha</Label><PasswordInput autoComplete="new-password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} /></div>
          <Button className="w-full">Atualizar senha</Button>
        </form>

        {data?.isAdmin && (
          <div className="tech-card space-y-3 rounded-lg border bg-card p-5">
            <h2 className="text-lg">Usuários da equipe</h2>
            <form onSubmit={addUser} className="grid gap-2">
              <Input placeholder="Usuário" autoCapitalize="none" value={nu.username} onChange={(e) => setNu({ ...nu, username: e.target.value })} />
              <PasswordInput placeholder="Senha" autoComplete="new-password" value={nu.password} onChange={(e) => setNu({ ...nu, password: e.target.value })} />
              <select className="h-9 rounded-md border border-input bg-background px-2 text-sm" value={nu.role} onChange={(e) => setNu({ ...nu, role: e.target.value as "user" | "admin" })}>
                <option value="user">Funcionário</option>
                <option value="admin">Administrador</option>
              </select>
              <Button><UserPlus className="h-4 w-4" /> Adicionar usuário</Button>
            </form>
            <div className="divide-y divide-border">
              {data.list.map((p) => (
                <div key={p.id} className="flex items-center justify-between py-2">
                  <span>{p.username} {p.admin && <span className="ml-1 rounded bg-primary px-1.5 text-xs text-primary-foreground">admin</span>}</span>
                  {p.id !== data.me && (
                    <Button size="icon" variant="ghost" aria-label="Remover usuário" onClick={async () => {
                      if (!confirm(`Remover ${p.username}?`)) return;
                      try { await remove({ data: { id: p.id } }); qc.invalidateQueries({ queryKey: ["team"] }); } catch (err) { toast.error(err instanceof Error ? err.message : "Erro"); }
                    }}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
