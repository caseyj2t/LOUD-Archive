import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { supabase } from "../lib/supabase";

const inputClass =
  "w-full rounded-xl border border-white/10 bg-zinc-950 px-4 py-3 text-sm text-white outline-none transition focus:border-[#A3FF12]/60 focus:ring-2 focus:ring-[#A3FF12]/15";

export default function ResetPasswordPage() {
  const [checkingLink, setCheckingLink] = useState(true);
  const [canResetPassword, setCanResetPassword] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [complete, setComplete] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    document.title = "Redefinir senha | LOUD Archive";
    if (!supabase) {
      setErrorMessage("A conexão com o Supabase não está configurada.");
      setCheckingLink(false);
      return;
    }

    const callbackParams = new URLSearchParams(
      `${window.location.search.slice(1)}&${window.location.hash.slice(1)}`
    );
    const callbackError = callbackParams.get("error_description");
    if (callbackError) {
      setErrorMessage("Este link é inválido ou expirou. Solicite uma nova redefinição de senha.");
      setCheckingLink(false);
    }

    let active = true;
    const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" && session && active) {
        setCanResetPassword(true);
        setErrorMessage("");
        setCheckingLink(false);
      }
    });

    supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) {
        setErrorMessage(error.message);
      } else if (data.session) {
        setCanResetPassword(true);
        setErrorMessage("");
      } else if (!callbackError) {
        setErrorMessage("Link inválido ou expirado. Solicite uma nova redefinição de senha.");
      }
      setCheckingLink(false);
    });

    return () => {
      active = false;
      authListener.subscription.unsubscribe();
    };
  }, []);

  async function updatePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    if (password.length < 12) {
      setErrorMessage("Use uma senha com pelo menos 12 caracteres.");
      return;
    }
    if (password !== confirmPassword) {
      setErrorMessage("As senhas não coincidem.");
      return;
    }

    setBusy(true);
    setErrorMessage("");
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      setComplete(true);
      setPassword("");
      setConfirmPassword("");
    } catch (error) {
      console.error("Falha ao atualizar a senha administrativa.", error);
      setErrorMessage(error instanceof Error ? error.message : "Não foi possível atualizar a senha.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-zinc-950 px-4 py-10 text-white">
      <section className="w-full max-w-md space-y-6 rounded-3xl border border-white/10 bg-white/[0.03] p-6 sm:p-8">
        <a href="/admin" className="inline-flex items-center gap-2 text-sm font-bold text-zinc-400 transition hover:text-[#A3FF12]">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Voltar ao painel
        </a>

        <div>
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-[#A3FF12]/30 bg-[#A3FF12]/10">
            <ShieldCheck className="h-6 w-6 text-[#A3FF12]" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-black uppercase tracking-tight">Redefinir senha</h1>
          <p className="mt-2 text-sm leading-6 text-zinc-400">
            Escolha uma nova senha para sua conta administrativa.
          </p>
        </div>

        {checkingLink ? (
          <p role="status" className="text-sm text-zinc-300">Validando o link de redefinição...</p>
        ) : complete ? (
          <div className="space-y-4">
            <p role="status" className="rounded-xl border border-[#A3FF12]/25 bg-[#A3FF12]/10 p-4 text-sm leading-6 text-zinc-100">
              Senha atualizada. Você já pode acessar o painel com a nova senha.
            </p>
            <a href="/admin" className="block w-full rounded-full bg-[#A3FF12] px-5 py-3 text-center text-sm font-black text-zinc-950">
              Ir para o painel
            </a>
          </div>
        ) : canResetPassword ? (
          <form onSubmit={updatePassword} className="space-y-4">
            <label className="block space-y-2 text-sm font-semibold">
              Nova senha
              <input
                autoComplete="new-password"
                className={inputClass}
                type="password"
                minLength={12}
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </label>
            <label className="block space-y-2 text-sm font-semibold">
              Confirmar nova senha
              <input
                autoComplete="new-password"
                className={inputClass}
                type="password"
                minLength={12}
                required
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
              />
            </label>
            {errorMessage && <p role="alert" className="rounded-xl border border-red-400/30 bg-red-400/10 p-3 text-sm text-red-200">{errorMessage}</p>}
            <button disabled={busy} type="submit" className="w-full rounded-full bg-[#A3FF12] px-5 py-3 text-sm font-black text-zinc-950 disabled:opacity-50">
              {busy ? "Salvando..." : "Salvar nova senha"}
            </button>
          </form>
        ) : (
          <div className="space-y-4">
            {errorMessage && <p role="alert" className="rounded-xl border border-amber-400/30 bg-amber-400/10 p-4 text-sm leading-6 text-amber-100">{errorMessage}</p>}
            <a href="/admin" className="block w-full rounded-full bg-[#A3FF12] px-5 py-3 text-center text-sm font-black text-zinc-950">
              Solicitar outro link
            </a>
          </div>
        )}
      </section>
    </main>
  );
}
