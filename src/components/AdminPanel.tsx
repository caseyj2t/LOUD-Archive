import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import type { Session } from "@supabase/supabase-js";
import { ArrowLeft, Check, ClipboardList, Cloud, KeyRound, LogOut, Plus, Search, Save, ShieldCheck, Trash2, X } from "lucide-react";
import ContentRecordEditor from "./ContentRecordEditor";
import AdminAuditPanel from "./AdminAuditPanel";
import AdminSettingsPanel from "./AdminSettingsPanel";
import {
  createDefaultContent,
  isGameData,
  isPlayer,
  isSiteContent,
  isTimelineItem,
  type ContentItem,
  type ContentSection,
  type SiteContent,
} from "../data/siteContent";
import { fetchAdminContent, saveSiteContent, syncPublishedContentToGitHub } from "../lib/contentService";
import { isSupabaseConfigured, supabase, supabaseConfigurationError } from "../lib/supabase";

const sectionLabels: Record<ContentSection, string> = {
  modalities: "Modalidades e arquivo competitivo",
  players: "Players Hub",
  timeline: "Linha do tempo",
};

const inputClass =
  "w-full rounded-xl border border-white/10 bg-zinc-950 px-4 py-3 text-sm text-white outline-none transition focus:border-[#A3FF12]/60 focus:ring-2 focus:ring-[#A3FF12]/15";
const buttonClass =
  "inline-flex items-center justify-center gap-2 rounded-full border border-white/10 px-4 py-2.5 text-sm font-bold text-white transition hover:border-[#A3FF12]/40 hover:text-[#A3FF12] disabled:cursor-not-allowed disabled:opacity-50";
type MfaStage = "none" | "enroll" | "challenge";
type AdminView = "content" | "settings" | "audit";

function entriesFor(content: SiteContent, section: ContentSection): ContentItem[] {
  switch (section) {
    case "modalities":
      return content.modalities;
    case "players":
      return content.players;
    case "timeline":
      return content.timeline;
  }
}

function itemLabel(section: ContentSection, item: ContentItem): string {
  if (section === "modalities" && isGameData(item)) return item.label || item.id;
  if (section === "players" && isPlayer(item)) return item.nickname || item.id;
  if (section === "timeline" && isTimelineItem(item)) return `${item.year} — ${item.title}`;
  return item.id;
}

function itemContext(section: ContentSection, item: ContentItem): string {
  if (section === "modalities" && isGameData(item)) return `${item.status} · ${item.currentRoster.length} no elenco`;
  if (section === "players" && isPlayer(item)) {
    const category = item.roleCategory === "player" ? "Jogador" : item.roleCategory === "coach" ? "Coach" : "Staff";
    return `${item.modality} · ${category}`;
  }
  if (section === "timeline" && isTimelineItem(item)) return `${item.year} · Linha do tempo`;
  return item.id;
}

function newEntry(section: ContentSection): ContentItem {
  const id = "";
  if (section === "modalities") {
    return {
      id,
      label: "Nova modalidade",
      description: "",
      status: "Ativa",
      currentRoster: [],
      staff: [],
      achievements: [],
      recentMoves: [],
      marketWatch: "",
      results: [],
      archiveUrl: "",
    };
  }
  if (section === "players") {
    return {
      id,
      nickname: "Novo integrante",
      realName: "",
      nationality: "",
      flag: "BR",
      role: "Jogador",
      roleCategory: "player",
      joinDate: "",
      modality: "",
      modalityId: "",
      highlight: "",
      signaturePalette: ["#A3FF12", "#0a3a05"],
    };
  }
  return { id, year: new Date().getFullYear().toString(), title: "Novo marco", description: "" };
}

export default function AdminPanel() {
  const [session, setSession] = useState<Session | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [recoveryMode, setRecoveryMode] = useState(false);
  const [recoverySent, setRecoverySent] = useState(false);
  const [mfaStage, setMfaStage] = useState<MfaStage>("none");
  const [mfaFactorId, setMfaFactorId] = useState("");
  const [mfaQrCode, setMfaQrCode] = useState("");
  const [mfaSecret, setMfaSecret] = useState("");
  const [mfaCode, setMfaCode] = useState("");
  const [content, setContent] = useState<SiteContent>(createDefaultContent);
  const [hasRemoteContent, setHasRemoteContent] = useState(false);
  const [adminView, setAdminView] = useState<AdminView>("content");
  const [section, setSection] = useState<ContentSection>("modalities");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draftItem, setDraftItem] = useState<ContentItem | null>(null);
  const [draftHasUnappliedChanges, setDraftHasUnappliedChanges] = useState(false);
  const [hasUnpublishedChanges, setHasUnpublishedChanges] = useState(false);
  const [recordSearch, setRecordSearch] = useState("");
  const [mobileEditorOpen, setMobileEditorOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const initialSessionHandled = useRef(false);

  const loadSession = useCallback(async (nextSession: Session | null) => {
    setSession(nextSession);
    setIsAdmin(false);
    if (!nextSession || !supabase) {
      setMfaStage("none");
      setMfaFactorId("");
      setMfaQrCode("");
      setMfaSecret("");
      setMfaCode("");
      setCheckingSession(false);
      return;
    }

    setCheckingSession(true);
    try {
      const { data: assurance, error: assuranceError } =
        await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (assuranceError) throw assuranceError;

      if (assurance.currentLevel !== "aal2") {
        const { data: factors, error: factorsError } = await supabase.auth.mfa.listFactors();
        if (factorsError) throw factorsError;

        const verifiedTotp = factors.totp[0];
        if (verifiedTotp) {
          setMfaStage("challenge");
          setMfaFactorId(verifiedTotp.id);
          setMfaQrCode("");
          setMfaSecret("");
          setMfaCode("");
          setErrorMessage("");
          return;
        }

        const pendingTotpFactors = factors.all.filter(
          (factor) => factor.factor_type === "totp" && factor.status === "unverified"
        );
        for (const factor of pendingTotpFactors) {
          const { error } = await supabase.auth.mfa.unenroll({ factorId: factor.id });
          if (error) throw error;
        }

        const { data: enrollment, error: enrollmentError } = await supabase.auth.mfa.enroll({
          factorType: "totp",
          friendlyName: "LOUD Archive Admin",
        });
        if (enrollmentError) throw enrollmentError;

        setMfaStage("enroll");
        setMfaFactorId(enrollment.id);
        setMfaQrCode(enrollment.totp.qr_code);
        setMfaSecret(enrollment.totp.secret);
        setMfaCode("");
        setErrorMessage("");
        return;
      }

      setMfaStage("none");
      setMfaFactorId("");
      setMfaQrCode("");
      setMfaSecret("");
      const { data, error } = await supabase.rpc("is_site_admin");
      if (error) throw error;
      if (!data) {
        await supabase.auth.signOut();
        setErrorMessage("Esta conta não tem permissão administrativa.");
        return;
      }

      const { error: auditError } = await supabase.rpc("record_admin_login");
      if (auditError) throw auditError;

      const remoteContent = await fetchAdminContent();
      setIsAdmin(true);
      setContent(remoteContent ?? createDefaultContent());
      setHasRemoteContent(Boolean(remoteContent));
      setHasUnpublishedChanges(false);
      setErrorMessage("");
      setNotice(
        remoteContent
          ? "Conteúdo remoto carregado."
          : "Conteúdo ainda não inicializado no banco. Salve para publicar a cópia inicial."
      );
    } catch (error) {
      console.error("Falha ao validar acesso administrativo ou carregar o conteúdo.", error);
      setMfaStage("none");
      setErrorMessage(error instanceof Error ? error.message : "Não foi possível validar seu acesso.");
    } finally {
      setCheckingSession(false);
    }
  }, []);

  useEffect(() => {
    if (!supabase) {
      setCheckingSession(false);
      return;
    }

    let active = true;
    const { data: authListener } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!active) return;
      if (event === "INITIAL_SESSION") {
        if (initialSessionHandled.current) return;
        initialSessionHandled.current = true;
        window.setTimeout(() => void loadSession(nextSession), 0);
      } else if (event === "SIGNED_OUT") {
        void loadSession(nextSession);
      } else {
        setSession(nextSession);
      }
    });

    return () => {
      active = false;
      authListener.subscription.unsubscribe();
    };
  }, [loadSession]);

  const entries = useMemo(() => entriesFor(content, section), [content, section]);
  const visibleEntries = useMemo(() => {
    const query = recordSearch.trim().toLocaleLowerCase("pt-BR");
    if (!query) return entries;
    return entries.filter((item) =>
      `${itemLabel(section, item)} ${item.id} ${itemContext(section, item)}`
        .toLocaleLowerCase("pt-BR")
        .includes(query)
    );
  }, [entries, recordSearch, section]);

  useEffect(() => {
    setSelectedId(null);
    setDraftItem(null);
    setDraftHasUnappliedChanges(false);
    setRecordSearch("");
    setMobileEditorOpen(false);
  }, [section]);

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    setBusy(true);
    setErrorMessage("");
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      await loadSession(data.session);
      setPassword("");
    } catch (error) {
      console.error("Falha no login administrativo.", error);
      setErrorMessage(error instanceof Error ? error.message : "Não foi possível entrar.");
    } finally {
      setBusy(false);
    }
  }

  async function verifyMfa(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !mfaFactorId) return;
    setBusy(true);
    setErrorMessage("");
    try {
      const { error } = await supabase.auth.mfa.challengeAndVerify({
        factorId: mfaFactorId,
        code: mfaCode,
      });
      if (error) throw error;

      setMfaCode("");
      const { data, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) throw sessionError;
      if (!data.session) throw new Error("A sessão MFA não foi criada. Entre novamente.");
      await loadSession(data.session);
    } catch (error) {
      console.error("Falha na verificação MFA.", error);
      setErrorMessage(error instanceof Error ? error.message : "Não foi possível verificar o código.");
    } finally {
      setBusy(false);
    }
  }

  async function sendPasswordRecovery(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    setBusy(true);
    setErrorMessage("");
    setRecoverySent(false);
    try {
      const redirectTo = new URL("/admin/reset-password", window.location.origin).toString();
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });
      if (error) throw error;
      setRecoverySent(true);
    } catch (error) {
      console.error("Falha ao solicitar redefinição de senha.", error);
      setErrorMessage(error instanceof Error ? error.message : "Não foi possível solicitar o link.");
    } finally {
      setBusy(false);
    }
  }

  function chooseEntry(item: ContentItem) {
    if (draftHasUnappliedChanges && !window.confirm("Descartar as alterações não aplicadas deste registro?")) return;
    setSelectedId(item.id);
    setDraftItem(item);
    setDraftHasUnappliedChanges(false);
    setNotice("");
    setErrorMessage("");
    setMobileEditorOpen(true);
  }

  function startNewEntry() {
    if (draftHasUnappliedChanges && !window.confirm("Descartar as alterações não aplicadas deste registro?")) return;
    const item = newEntry(section);
    setSelectedId(null);
    setDraftItem(item);
    setDraftHasUnappliedChanges(true);
    setNotice("");
    setErrorMessage("");
    setMobileEditorOpen(true);
  }

  function updateSection(item: ContentItem, previousId: string | null) {
    const upsert = <T extends { id: string }>(items: T[], nextItem: T) => {
      const existingIndex = items.findIndex((current) => current.id === previousId);
      if (existingIndex < 0) return [...items, nextItem];
      return items.map((current, index) => (index === existingIndex ? nextItem : current));
    };

    if (section === "modalities" && isGameData(item)) {
      setContent((current) => ({ ...current, modalities: upsert(current.modalities, item) }));
    } else if (section === "players" && isPlayer(item)) {
      setContent((current) => ({ ...current, players: upsert(current.players, item) }));
    } else if (section === "timeline" && isTimelineItem(item)) {
      setContent((current) => ({ ...current, timeline: upsert(current.timeline, item) }));
    }
  }

  function saveEntry() {
    try {
      if (!draftItem) return;
      const valid =
        section === "modalities"
          ? isGameData(draftItem)
          : section === "players"
          ? isPlayer(draftItem)
          : isTimelineItem(draftItem);

      if (!valid) {
        throw new Error("Revise os campos obrigatórios desta seção.");
      }

      const item = draftItem;
      if (!item.id.trim()) throw new Error("O campo id não pode ficar vazio.");
      if (entries.some((entry) => entry.id === item.id && entry.id !== selectedId)) {
        throw new Error(`Já existe um registro com o id "${item.id}".`);
      }

      updateSection(item, selectedId);
      setSelectedId(item.id);
      setDraftItem(item);
      setDraftHasUnappliedChanges(false);
      setHasUnpublishedChanges(true);
      setNotice("Alteração preparada. Clique em “Publicar alterações” para salvar no site.");
      setErrorMessage("");
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Revise os dados informados.");
    }
  }

  function deleteEntry() {
    if (!selectedId || !window.confirm("Remover este conteúdo do site?")) return;
    if (section === "modalities") {
      setContent((current) => ({
        ...current,
        modalities: current.modalities.filter((item) => item.id !== selectedId),
      }));
    } else if (section === "players") {
      setContent((current) => ({
        ...current,
        players: current.players.filter((item) => item.id !== selectedId),
      }));
    } else {
      setContent((current) => ({
        ...current,
        timeline: current.timeline.filter((item) => item.id !== selectedId),
      }));
    }
    setSelectedId(null);
    setDraftItem(null);
    setDraftHasUnappliedChanges(false);
    setHasUnpublishedChanges(true);
    setMobileEditorOpen(false);
    setNotice("Remoção preparada. Clique em “Publicar alterações” para aplicar no site.");
    setErrorMessage("");
  }

  function discardDraft() {
    const existingItem = selectedId ? entries.find((item) => item.id === selectedId) : null;
    setDraftItem(existingItem ?? null);
    setDraftHasUnappliedChanges(false);
    setErrorMessage("");
  }

  function navigateToView(nextView: AdminView) {
    if (draftHasUnappliedChanges && !window.confirm("Descartar as alterações não aplicadas deste registro?")) return;
    if (draftHasUnappliedChanges) {
      setSelectedId(null);
      setDraftItem(null);
      setDraftHasUnappliedChanges(false);
    }
    setAdminView(nextView);
  }

  function navigateToSection(nextSection: ContentSection) {
    if (draftHasUnappliedChanges && !window.confirm("Descartar as alterações não aplicadas deste registro?")) return;
    if (draftHasUnappliedChanges) {
      setSelectedId(null);
      setDraftItem(null);
      setDraftHasUnappliedChanges(false);
    }
    setAdminView("content");
    setSection(nextSection);
  }

  async function publishChanges() {
    setBusy(true);
    setErrorMessage("");
    try {
      if (!isSiteContent(content)) throw new Error("O conteúdo possui dados inválidos.");
      await saveSiteContent(content);
      setHasRemoteContent(true);
      try {
        const sync = await syncPublishedContentToGitHub();
        setHasUnpublishedChanges(false);
        setNotice(sync.committed ? "Conteúdo publicado e commit criado no GitHub." : "Conteúdo publicado. O snapshot no GitHub já estava atualizado.");
      } catch (syncError) {
        const reason = syncError instanceof Error ? syncError.message : "Falha desconhecida na sincronização.";
        throw new Error(`Conteúdo publicado no site, mas não foi possível criar o commit automático: ${reason}`);
      }
    } catch (error) {
      console.error("Falha ao publicar conteúdo administrativo.", error);
      setErrorMessage(error instanceof Error ? error.message : "Não foi possível publicar as alterações.");
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) {
      setErrorMessage(error.message);
      return;
    }
    setIsAdmin(false);
    setSession(null);
    setMfaStage("none");
    setMfaFactorId("");
    setMfaQrCode("");
    setMfaSecret("");
    setMfaCode("");
    setNotice("");
  }

  return (
    <main className="min-h-screen bg-zinc-950 px-4 py-8 text-white sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <header className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-6">
          <div>
            <a href="/" className="inline-flex items-center gap-2 text-sm font-bold text-zinc-400 hover:text-[#A3FF12]">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Voltar ao site
            </a>
            <h1 className="mt-4 text-3xl font-black uppercase tracking-tight">Painel administrativo</h1>
            <p className="mt-2 text-sm text-zinc-400">Gerencie modalidades, arquivo competitivo, Players Hub e linha do tempo.</p>
          </div>
          {isAdmin && (
            <button type="button" className={buttonClass} onClick={() => void signOut()}>
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Sair
            </button>
          )}
        </header>

        {!isSupabaseConfigured ? (
          <section className="max-w-2xl rounded-3xl border border-amber-400/30 bg-amber-400/10 p-6">
            <h2 className="text-xl font-black">Configure o Supabase</h2>
            <p className="mt-3 text-sm leading-7 text-zinc-200">
              {supabaseConfigurationError || "Defina VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY nas variáveis de ambiente do projeto e reinicie a aplicação."} A chave anon/public é adequada ao navegador quando as políticas RLS da migração estiverem ativas; nunca use a service-role key no frontend.
            </p>
          </section>
        ) : checkingSession ? (
          <p role="status" className="text-zinc-300">Verificando sessão e permissões...</p>
        ) : mfaStage !== "none" ? (
          <form onSubmit={verifyMfa} className="mx-auto max-w-xl space-y-5 rounded-3xl border border-white/10 bg-white/[0.03] p-6">
            <div className="flex items-center gap-3">
              <ShieldCheck className="h-6 w-6 text-[#A3FF12]" aria-hidden="true" />
              <h2 className="text-xl font-black">
                {mfaStage === "enroll" ? "Ative a verificação em duas etapas" : "Verificação em duas etapas"}
              </h2>
            </div>
            {mfaStage === "enroll" ? (
              <div className="space-y-4">
                <p className="text-sm leading-6 text-zinc-300">
                  Escaneie o QR code com um aplicativo autenticador. Depois, informe o código de 6 dígitos para concluir a ativação.
                </p>
                <img
                  src={mfaQrCode}
                  alt="QR code para configurar o autenticador"
                  className="mx-auto h-52 w-52 rounded-xl bg-white p-3"
                />
                <details className="rounded-xl border border-white/10 p-4">
                  <summary className="cursor-pointer text-sm font-semibold text-zinc-300">Não consegue escanear?</summary>
                  <p className="mt-3 text-xs text-zinc-400">Insira esta chave manualmente no aplicativo autenticador:</p>
                  <code className="mt-2 block break-all rounded-lg bg-zinc-950 p-3 text-sm text-[#A3FF12]">{mfaSecret}</code>
                </details>
              </div>
            ) : (
              <p className="text-sm leading-6 text-zinc-300">
                Informe o código atual de 6 dígitos do seu aplicativo autenticador para liberar o painel.
              </p>
            )}
            <label className="block space-y-2 text-sm font-semibold">
              Código do autenticador
              <input
                autoComplete="one-time-code"
                autoFocus
                className={inputClass}
                type="text"
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
                minLength={6}
                required
                value={mfaCode}
                onChange={(event) => setMfaCode(event.currentTarget.value.replace(/\D/g, "").slice(0, 6))}
              />
            </label>
            {errorMessage && <p role="alert" className="rounded-xl border border-red-400/30 bg-red-400/10 p-3 text-sm text-red-200">{errorMessage}</p>}
            <button disabled={busy || mfaCode.length !== 6} type="submit" className="w-full rounded-full bg-[#A3FF12] px-5 py-3 text-sm font-black text-zinc-950 disabled:opacity-50">
              {busy ? "Verificando..." : mfaStage === "enroll" ? "Ativar e continuar" : "Verificar código"}
            </button>
            <p className="text-xs leading-5 text-zinc-500">
              Se perder acesso ao autenticador, um administrador do projeto Supabase precisará ajudar a recuperar a conta.
            </p>
          </form>
        ) : !isAdmin ? (
          recoveryMode ? (
            <form onSubmit={sendPasswordRecovery} className="mx-auto max-w-md space-y-5 rounded-3xl border border-white/10 bg-white/[0.03] p-6">
              <div>
                <h2 className="text-xl font-black">Redefinir senha</h2>
                <p className="mt-2 text-sm leading-6 text-zinc-400">
                  Informe o e-mail da conta. Se ela existir, enviaremos um link para criar uma nova senha.
                </p>
              </div>
              <label className="block space-y-2 text-sm font-semibold">
                E-mail
                <input autoComplete="email" className={inputClass} type="email" required value={email} onChange={(event) => setEmail(event.target.value)} />
              </label>
              {errorMessage && <p role="alert" className="rounded-xl border border-red-400/30 bg-red-400/10 p-3 text-sm text-red-200">{errorMessage}</p>}
              {recoverySent && (
                <p role="status" className="rounded-xl border border-[#A3FF12]/25 bg-[#A3FF12]/10 p-3 text-sm text-zinc-100">
                  Se houver uma conta com esse e-mail, o link de redefinição foi enviado. Verifique também o spam.
                </p>
              )}
              <button disabled={busy} type="submit" className="w-full rounded-full bg-[#A3FF12] px-5 py-3 text-sm font-black text-zinc-950 disabled:opacity-50">
                {busy ? "Enviando..." : "Enviar link de redefinição"}
              </button>
              <button
                type="button"
                className="w-full text-sm font-semibold text-zinc-400 hover:text-white"
                onClick={() => {
                  setRecoveryMode(false);
                  setRecoverySent(false);
                  setErrorMessage("");
                }}
              >
                Voltar ao login
              </button>
            </form>
          ) : (
            <form onSubmit={signIn} className="mx-auto max-w-md space-y-5 rounded-3xl border border-white/10 bg-white/[0.03] p-6">
              <div className="flex items-center gap-3">
                <ShieldCheck className="h-6 w-6 text-[#A3FF12]" aria-hidden="true" />
                <h2 className="text-xl font-black">Acesso restrito</h2>
              </div>
              <p className="text-sm leading-6 text-zinc-400">Entre com uma conta cadastrada como administradora no Supabase.</p>
              <label className="block space-y-2 text-sm font-semibold">
                E-mail
                <input autoComplete="username" className={inputClass} type="email" required value={email} onChange={(event) => setEmail(event.target.value)} />
              </label>
              <label className="block space-y-2 text-sm font-semibold">
                Senha
                <input autoComplete="current-password" className={inputClass} type="password" required value={password} onChange={(event) => setPassword(event.target.value)} />
              </label>
              {errorMessage && <p role="alert" className="rounded-xl border border-red-400/30 bg-red-400/10 p-3 text-sm text-red-200">{errorMessage}</p>}
              <button disabled={busy} type="submit" className="w-full rounded-full bg-[#A3FF12] px-5 py-3 text-sm font-black text-zinc-950 disabled:opacity-50">
                {busy ? "Entrando..." : "Entrar"}
              </button>
              <button
                type="button"
                className="w-full text-sm font-semibold text-zinc-400 hover:text-[#A3FF12]"
                onClick={() => {
                  setRecoveryMode(true);
                  setPassword("");
                  setErrorMessage("");
                }}
              >
                Esqueci minha senha
              </button>
            </form>
          )
        ) : (
          <div className="space-y-6">
            <section className="sticky top-2 z-30 flex flex-col justify-between gap-4 rounded-3xl border border-white/10 bg-zinc-950/95 p-4 shadow-2xl shadow-black/30 backdrop-blur-xl sm:flex-row sm:items-center sm:p-5">
              <div>
                <p className="text-sm font-bold text-[#A3FF12]">Sessão administrativa</p>
                <p className="mt-1 text-sm text-zinc-300">{session?.user.email}</p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <span className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-bold ${hasRemoteContent ? "border-emerald-400/25 bg-emerald-400/10 text-emerald-200" : "border-amber-400/25 bg-amber-400/10 text-amber-100"}`}>
                    <Cloud className="h-3.5 w-3.5" aria-hidden="true" />
                    {hasRemoteContent ? "Supabase conectado" : "Conteúdo inicial"}
                  </span>
                  <span className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-bold ${draftHasUnappliedChanges ? "border-amber-400/25 bg-amber-400/10 text-amber-100" : hasUnpublishedChanges ? "border-[#A3FF12]/25 bg-[#A3FF12]/10 text-[#A3FF12]" : "border-white/10 bg-white/[0.04] text-zinc-300"}`}>
                    {draftHasUnappliedChanges ? "Rascunho sem aplicar" : hasUnpublishedChanges ? "Alterações pendentes" : hasRemoteContent ? <><Check className="h-3.5 w-3.5" aria-hidden="true" /> Publicado</> : "Aguardando publicação"}
                  </span>
                </div>
              </div>
              {adminView === "content" && (
                <button type="button" onClick={() => void publishChanges()} disabled={busy || draftHasUnappliedChanges || (!hasUnpublishedChanges && hasRemoteContent)} className="inline-flex items-center justify-center gap-2 rounded-full bg-[#A3FF12] px-5 py-3 text-sm font-black text-zinc-950 transition hover:bg-[#b4ff40] disabled:cursor-not-allowed disabled:opacity-50">
                  <Save className="h-4 w-4" aria-hidden="true" />
                  {busy ? "Publicando e sincronizando..." : hasRemoteContent && !hasUnpublishedChanges ? "Tudo publicado" : "Publicar alterações"}
                </button>
              )}
            </section>

            <div className="grid gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
              <aside className="space-y-2 rounded-3xl border border-white/10 bg-white/[0.03] p-4">
                <h2 className="px-3 py-2 text-xs font-black uppercase tracking-[0.2em] text-zinc-500">Conteúdo</h2>
                {(Object.keys(sectionLabels) as ContentSection[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => navigateToSection(key)}
                    aria-pressed={adminView === "content" && section === key}
                    className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-3 text-left text-sm font-bold transition ${adminView === "content" && section === key ? "bg-[#A3FF12]/10 text-[#A3FF12]" : "text-zinc-300 hover:bg-white/5"}`}
                  >
                    <span>{sectionLabels[key]}</span>
                    <span className="rounded-full bg-white/[0.06] px-2 py-0.5 text-[10px] font-black text-zinc-500">{entriesFor(content, key).length}</span>
                  </button>
                ))}
                {adminView === "content" && (
                  <p className="px-3 pt-4 text-xs leading-5 text-zinc-500">
                    As conquistas, movimentações e resultados do arquivo competitivo ficam dentro do registro de cada modalidade.
                  </p>
                )}
                <h2 className="px-3 pt-5 text-xs font-black uppercase tracking-[0.2em] text-zinc-500">Administração</h2>
                <button
                  type="button"
                  onClick={() => navigateToView("settings")}
                  aria-pressed={adminView === "settings"}
                  className={`flex w-full items-center gap-2 rounded-xl px-3 py-3 text-left text-sm font-bold transition ${adminView === "settings" ? "bg-[#A3FF12]/10 text-[#A3FF12]" : "text-zinc-300 hover:bg-white/5"}`}
                >
                  <KeyRound className="h-4 w-4" aria-hidden="true" />
                  Configurações
                </button>
                <button
                  type="button"
                  onClick={() => navigateToView("audit")}
                  aria-pressed={adminView === "audit"}
                  className={`flex w-full items-center gap-2 rounded-xl px-3 py-3 text-left text-sm font-bold transition ${adminView === "audit" ? "bg-[#A3FF12]/10 text-[#A3FF12]" : "text-zinc-300 hover:bg-white/5"}`}
                >
                  <ClipboardList className="h-4 w-4" aria-hidden="true" />
                  Auditoria
                </button>
              </aside>

              {adminView === "settings" ? (
                <AdminSettingsPanel />
              ) : adminView === "audit" ? (
                <AdminAuditPanel />
              ) : (
              <section className="min-w-0 rounded-3xl border border-white/10 bg-white/[0.03] p-4 sm:p-6">
                {errorMessage && <p role="alert" className="mb-4 rounded-xl border border-red-400/30 bg-red-400/10 p-4 text-sm text-red-200">{errorMessage}</p>}
                {notice && <p role="status" className="mb-4 rounded-xl border border-white/10 bg-white/[0.03] p-4 text-sm text-zinc-200">{notice}</p>}
                <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-xl font-black">{sectionLabels[section]}</h2>
                    <p className="mt-1 text-sm text-zinc-400">{entries.length} registros</p>
                  </div>
                  <button type="button" className={buttonClass} onClick={startNewEntry}>
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    Adicionar
                  </button>
                </div>

                <div className="grid gap-5 xl:grid-cols-[300px_minmax(0,1fr)]">
                  <div className={`${mobileEditorOpen ? "hidden" : ""} space-y-3 xl:block`}>
                    <label className="relative block">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" aria-hidden="true" />
                      <input
                        type="search"
                        value={recordSearch}
                        onChange={(event) => setRecordSearch(event.currentTarget.value)}
                        placeholder="Buscar nome, modalidade ou ID"
                        aria-label="Buscar registros"
                        className="w-full rounded-xl border border-white/10 bg-zinc-950/70 py-3 pl-10 pr-10 text-sm text-white outline-none transition placeholder:text-zinc-600 focus:border-[#A3FF12]/50 focus:ring-2 focus:ring-[#A3FF12]/10"
                      />
                      {recordSearch && (
                        <button type="button" onClick={() => setRecordSearch("")} aria-label="Limpar busca" className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-zinc-500 hover:bg-white/5 hover:text-white">
                          <X className="h-4 w-4" aria-hidden="true" />
                        </button>
                      )}
                    </label>
                    <div className="flex items-center justify-between px-1 text-xs text-zinc-500">
                      <span>{visibleEntries.length} de {entries.length} registros</span>
                      {recordSearch && <span>Busca ativa</span>}
                    </div>
                    {draftHasUnappliedChanges && (
                      <div className="rounded-xl border border-amber-400/25 bg-amber-400/[0.07] p-3">
                        <p className="text-xs font-semibold text-amber-100">Há um rascunho sem aplicar.</p>
                        <button type="button" onClick={() => setMobileEditorOpen(true)} className="mt-2 text-xs font-bold text-[#A3FF12] hover:text-white">Continuar edição</button>
                      </div>
                    )}
                    <div className="max-h-[65vh] space-y-1.5 overflow-y-auto rounded-2xl border border-white/10 bg-zinc-950/60 p-2 xl:max-h-[calc(100vh-22rem)]">
                      {entries.length === 0 ? (
                        <p className="p-3 text-sm text-zinc-500">Nenhum registro cadastrado.</p>
                      ) : visibleEntries.length === 0 ? (
                        <p className="p-3 text-sm leading-6 text-zinc-500">Nenhum registro corresponde a “{recordSearch}”. Tente outro nome, modalidade ou ID.</p>
                      ) : visibleEntries.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => chooseEntry(item)}
                          aria-pressed={selectedId === item.id}
                          className={`w-full rounded-xl border px-3 py-3 text-left transition ${selectedId === item.id ? "border-[#A3FF12]/25 bg-[#A3FF12]/10 text-[#A3FF12]" : "border-transparent text-zinc-300 hover:border-white/5 hover:bg-white/[0.04]"}`}
                        >
                          <span className="block truncate text-sm font-bold">{itemLabel(section, item)}</span>
                          <span className="mt-1 block truncate text-xs text-zinc-500">{itemContext(section, item)}</span>
                          <span className="mt-1 block truncate font-mono text-[10px] text-zinc-600">{item.id}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className={`${mobileEditorOpen ? "" : "hidden"} min-w-0 space-y-4 xl:block`}>
                    <button type="button" onClick={() => setMobileEditorOpen(false)} className="inline-flex items-center gap-2 rounded-full border border-white/10 px-3 py-2 text-xs font-bold text-zinc-300 hover:border-[#A3FF12]/40 hover:text-[#A3FF12] xl:hidden">
                      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                      Voltar à lista
                    </button>
                    {draftItem ? (
                      <>
                        {draftHasUnappliedChanges && (
                          <p role="status" className="rounded-xl border border-amber-400/30 bg-amber-400/10 p-3 text-sm text-amber-100">
                            Aplique ou descarte as alterações deste registro antes de publicar.
                          </p>
                        )}
                        <ContentRecordEditor
                          section={section}
                          item={draftItem}
                          modalities={content.modalities}
                          allowIdEdit={!selectedId}
                          onChange={(item) => {
                            setDraftItem(item);
                            setDraftHasUnappliedChanges(true);
                            setErrorMessage("");
                          }}
                        />
                        <div className="flex flex-wrap gap-3">
                          <button type="button" className={buttonClass} onClick={saveEntry}>
                            <Check className="h-4 w-4" aria-hidden="true" />
                            Aplicar edição
                          </button>
                          {draftHasUnappliedChanges && (
                            <button type="button" className={buttonClass} onClick={discardDraft}>Descartar alterações</button>
                          )}
                        </div>
                        {selectedId && (
                          <details className="group rounded-2xl border border-red-400/15 bg-red-400/[0.03] p-4">
                            <summary className="cursor-pointer text-xs font-bold uppercase tracking-[0.16em] text-zinc-400 transition hover:text-red-200">Ações de risco</summary>
                            <p className="mt-3 text-xs leading-5 text-zinc-500">A remoção fica pendente até publicar as alterações no site.</p>
                            <button type="button" className="mt-3 inline-flex items-center gap-2 rounded-full border border-red-400/30 px-4 py-2 text-xs font-bold text-red-200 transition hover:bg-red-400/10" onClick={deleteEntry}>
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                              Remover registro
                            </button>
                          </details>
                        )}
                      </>
                    ) : (
                      <div className="flex min-h-64 items-center justify-center rounded-2xl border border-dashed border-white/10 p-6 text-center text-sm text-zinc-500">
                        Selecione um registro ou adicione um novo para editar.
                      </div>
                    )}
                  </div>
                </div>
              </section>
              )}
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
