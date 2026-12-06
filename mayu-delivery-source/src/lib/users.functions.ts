import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const USER_DOMAIN = "mayu.local";
export function normalizeUsername(u: string) {
  return u.trim().toLowerCase().replace(/[^a-z0-9._-]/g, "");
}
export function usernameToEmail(u: string) {
  return `${normalizeUsername(u)}@${USER_DOMAIN}`;
}

function validate(input: { username: string; password: string }) {
  const username = normalizeUsername(input.username);
  if (username.length < 3) throw new Error("Usuário deve ter ao menos 3 letras ou números");
  if (input.password.length < 6) throw new Error("Senha deve ter ao menos 6 caracteres");
  return { username, password: input.password };
}

async function createAccount(username: string, password: string, role: "admin" | "user") {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.auth.admin.createUser({
    email: usernameToEmail(username),
    password,
    email_confirm: true,
  });
  if (error || !data.user) throw new Error(error?.message.includes("already") ? "Esse usuário já existe" : "Não foi possível criar o usuário");
  const id = data.user.id;
  const p = await supabaseAdmin.from("profiles").insert({ id, username });
  const r = await supabaseAdmin.from("user_roles").insert({ user_id: id, role });
  if (p.error || r.error) {
    await supabaseAdmin.auth.admin.deleteUser(id);
    throw new Error("Não foi possível criar o usuário");
  }
}

export const needsSetup = createServerFn({ method: "GET" }).handler(async () => {
  if (!process.env.MAYU_SETUP_CODE) return false;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { count, error } = await supabaseAdmin.from("user_roles").select("id", { count: "exact", head: true }).eq("role", "admin");
  if (error) throw new Error("Não foi possível verificar a configuração inicial");
  return count === 0;
});

export const createFirstAdmin = createServerFn({ method: "POST" })
  .validator((input: { username: string; password: string; setupCode: string }) => ({
    ...validate(input),
    setupCode: typeof input.setupCode === "string" ? input.setupCode : "",
  }))
  .handler(async ({ data }) => {
    const expected = process.env.MAYU_SETUP_CODE;
    if (!expected || !data.setupCode || data.setupCode.length > 128) throw new Error("Código de configuração inválido");
    const { timingSafeEqual } = await import("node:crypto");
    const encodedExpected = Buffer.from(expected);
    const encodedSubmitted = Buffer.from(data.setupCode);
    if (encodedExpected.length !== encodedSubmitted.length || !timingSafeEqual(encodedExpected, encodedSubmitted)) {
      throw new Error("Código de configuração inválido");
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { count, error } = await supabaseAdmin.from("user_roles").select("id", { count: "exact", head: true }).eq("role", "admin");
    if (error || count === null) throw new Error("Não foi possível verificar a configuração inicial");
    if (count > 0) throw new Error("O administrador já foi criado");
    await createAccount(data.username, data.password, "admin");
    return { ok: true };
  });

export const createTeamUser = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { username: string; password: string; role: "admin" | "user" }) => ({ ...validate(i), role: i.role === "admin" ? ("admin" as const) : ("user" as const) }))
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!isAdmin) throw new Error("Apenas administradores podem criar usuários");
    await createAccount(data.username, data.password, data.role);
    return { ok: true };
  });

export const deleteTeamUser = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: { id: string }) => i)
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!isAdmin) throw new Error("Apenas administradores podem remover usuários");
    if (data.id === context.userId) throw new Error("Você não pode remover a si mesmo");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.auth.admin.deleteUser(data.id);
    return { ok: true };
  });
