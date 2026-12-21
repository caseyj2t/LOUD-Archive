import { useState } from "react";
import type { FormEvent } from "react";
import { KeyRound } from "lucide-react";
import { supabase } from "../lib/supabase";

const inputClass =
  "w-full rounded-xl border border-white/10 bg-zinc-950 px-4 py-3 text-sm text-white outline-none transition focus:border-[#A3FF12]/60 focus:ring-2 focus:ring-[#A3FF12]/15";

export default function AdminSettingsPanel() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [notice, setNotice] = useState("");

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    setErrorMessage("");
    setNotice("");

    if (newPassword.length < 12) {
      setErrorMessage("A nova senha precisa ter pelo menos 12 caracteres.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMessage("A confirmação não corresponde à nova senha.");
      return;
    }

    setBusy(true);
    try {
      const { error } = await supabase.auth.updateUser({
        current_password: currentPassword,
        password: newPassword,
      });
      if (error) throw error;

      setNotice("Senha alterada com sucesso.");
      const { error: auditError } = await supabase.rpc("record_admin_password_change");
      if (auditError) {
        setErrorMessage("A senha foi alterada, mas a ação não foi registrada na auditoria. A alteração já foi concluída; verifique a migration e a conexão com o Supabase.");
      }
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Não foi possível alterar a senha.");
    } finally {
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setBusy(false);
    }
  }

  return (
    <section className="max-w-2xl space-y-6 rounded-3xl border border-white/10 bg-white/[0.03] p-5 sm:p-6">
      <div className="flex items-center gap-3">
        <KeyRound className="h-6 w-6 text-[#A3FF12]" aria-hidden="true" />
        <div>
          <h2 className="text-xl font-black">Configurações da conta</h2>
          <p className="mt-1 text-sm text-zinc-400">Altere sua senha administrativa com confirmação da senha atual.</p>
        </div>
      </div>
      <p className="text-sm leading-6 text-zinc-400">
        A validação da senha atual é feita pelo Supabase Auth. Mantenha ativa a opção “Require current password when changing password” nas configurações de Auth do projeto.
      </p>

      <form onSubmit={changePassword} className="space-y-4">
        <label className="block space-y-2 text-sm font-semibold">
          Senha atual
          <input
            autoComplete="current-password"
            className={inputClass}
            type="password"
            required
            value={currentPassword}
            onChange={(event) => setCurrentPassword(event.target.value)}
          />
        </label>
        <label className="block space-y-2 text-sm font-semibold">
          Nova senha
          <input
            autoComplete="new-password"
            className={inputClass}
            type="password"
            minLength={12}
            required
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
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
        {errorMessage && (
          <p role="alert" className="rounded-xl border border-red-400/30 bg-red-400/10 p-3 text-sm text-red-200">
            {errorMessage}
          </p>
        )}
        {notice && (
          <p role="status" className="rounded-xl border border-[#A3FF12]/25 bg-[#A3FF12]/10 p-3 text-sm text-zinc-100">
            {notice}
          </p>
        )}
        <button
          disabled={busy}
          type="submit"
          className="rounded-full bg-[#A3FF12] px-5 py-3 text-sm font-black text-zinc-950 disabled:opacity-50"
        >
          {busy ? "Alterando..." : "Alterar senha"}
        </button>
      </form>
    </section>
  );
}
