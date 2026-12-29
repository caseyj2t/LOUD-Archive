import { useCallback, useEffect, useState } from "react";
import { RefreshCw, ScrollText } from "lucide-react";
import { isSiteContent, type ContentSection, type SiteContent } from "../data/siteContent";
import { supabase } from "../lib/supabase";

type AuditEntry = {
  id: number;
  actor_user_id: string | null;
  actor_email: string | null;
  event_type: string;
  record_id: string | null;
  before_content: unknown;
  after_content: unknown;
  before_published: boolean | null;
  after_published: boolean | null;
  created_at: string;
};

type JsonRecord = Record<string, unknown>;
type ContentChange = {
  section: ContentSection;
  kind: "added" | "removed" | "updated";
  id: string;
  label: string;
  before?: JsonRecord;
  after?: JsonRecord;
};

const sectionLabels: Record<ContentSection, string> = {
  modalities: "Modalidades",
  players: "Players Hub",
  timeline: "Linha do tempo",
};

const eventLabels: Record<string, string> = {
  admin_login: "Login administrativo (MFA aprovado)",
  password_changed: "Senha alterada",
  content_published: "Conteúdo publicado",
  content_unpublished: "Conteúdo despublicado",
};

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function recordsById(content: unknown, section: ContentSection): Map<string, JsonRecord> {
  if (!isRecord(content) || !Array.isArray(content[section])) return new Map();
  const records = new Map<string, JsonRecord>();
  for (const value of content[section]) {
    if (isRecord(value) && typeof value.id === "string") records.set(value.id, value);
  }
  return records;
}

function recordLabel(section: ContentSection, id: string, value: JsonRecord): string {
  if (section === "modalities" && typeof value.label === "string") return value.label;
  if (section === "players" && typeof value.nickname === "string") return value.nickname;
  if (section === "timeline" && typeof value.title === "string") {
    const year = typeof value.year === "string" ? `${value.year} — ` : "";
    return `${year}${value.title}`;
  }
  return id;
}

function contentChanges(entry: AuditEntry): ContentChange[] {
  const sections: ContentSection[] = ["modalities", "players", "timeline"];
  const changes: ContentChange[] = [];

  for (const section of sections) {
    const beforeRecords = recordsById(entry.before_content, section);
    const afterRecords = recordsById(entry.after_content, section);
    const ids = new Set([...beforeRecords.keys(), ...afterRecords.keys()]);

    for (const id of ids) {
      const before = beforeRecords.get(id);
      const after = afterRecords.get(id);
      if (before && after && JSON.stringify(before) === JSON.stringify(after)) continue;

      const kind = !before ? "added" : !after ? "removed" : "updated";
      const labelRecord = after ?? before;
      if (!labelRecord) continue;

      changes.push({
        section,
        kind,
        id,
        label: recordLabel(section, id, labelRecord),
        before,
        after,
      });
    }
  }

  return changes;
}

export default function AdminAuditPanel({ onRestore }: { onRestore: (content: SiteContent, createdAt: string) => void }) {
  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  const loadAudit = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    setErrorMessage("");
    try {
      const { data, error } = await supabase
        .from("admin_audit_log")
        .select("id, actor_user_id, actor_email, event_type, record_id, before_content, after_content, before_published, after_published, created_at")
        .order("created_at", { ascending: false })
        .limit(25);
      if (error) throw error;
      setEntries(data ?? []);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Não foi possível carregar a auditoria.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAudit();
  }, [loadAudit]);

  return (
    <section className="space-y-5 rounded-3xl border border-white/10 bg-white/[0.03] p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <ScrollText className="h-6 w-6 text-[#A3FF12]" aria-hidden="true" />
          <div>
            <h2 className="text-xl font-black">Auditoria administrativa</h2>
            <p className="mt-1 text-sm text-zinc-400">Últimos 25 logins bem-sucedidos, mudanças de senha e publicações.</p>
          </div>
        </div>
        <button type="button" onClick={() => void loadAudit()} disabled={loading} className="inline-flex items-center gap-2 rounded-full border border-white/10 px-4 py-2 text-sm font-bold text-white disabled:opacity-50">
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
          Atualizar
        </button>
      </div>

      {errorMessage && (
        <p role="alert" className="rounded-xl border border-red-400/30 bg-red-400/10 p-3 text-sm text-red-200">
          {errorMessage}
        </p>
      )}
      {loading ? (
        <p role="status" className="text-sm text-zinc-400">Carregando auditoria...</p>
      ) : entries.length === 0 ? (
        <p className="rounded-xl border border-white/10 p-4 text-sm text-zinc-400">Ainda não há eventos registrados.</p>
      ) : (
        <ol className="space-y-3">
          {entries.map((entry) => {
            const changes = contentChanges(entry);
            return (
              <li key={entry.id} className="rounded-2xl border border-white/10 bg-zinc-950/60 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-bold text-white">{eventLabels[entry.event_type] ?? entry.event_type}</p>
                    <p className="mt-1 text-sm text-zinc-400">
                      {entry.actor_email ?? entry.actor_user_id ?? "Conta removida"} · {new Date(entry.created_at).toLocaleString()}
                    </p>
                  </div>
                  {entry.record_id && <span className="rounded-full border border-white/10 px-3 py-1 text-xs text-zinc-400">Registro: {entry.record_id}</span>}
                </div>
                {entry.event_type.startsWith("content_") && isSiteContent(entry.after_content) && (
                  <button
                    type="button"
                    onClick={() => onRestore(entry.after_content, entry.created_at)}
                    className="mt-3 inline-flex items-center gap-2 rounded-full border border-[#A3FF12]/25 px-3 py-2 text-xs font-bold text-[#A3FF12] transition hover:bg-[#A3FF12]/10"
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    Restaurar esta versão
                  </button>
                )}
                {entry.event_type.startsWith("content_") && (
                  <details className="mt-4 border-t border-white/10 pt-3">
                    <summary className="cursor-pointer text-sm font-semibold text-[#A3FF12]">
                      Ver alterações ({changes.length})
                    </summary>
                    {changes.length === 0 ? (
                      <p className="mt-3 text-sm text-zinc-400">Sem mudanças nos registros de conteúdo.</p>
                    ) : (
                      <ul className="mt-3 space-y-3">
                        {changes.map((change) => (
                          <li key={`${change.section}:${change.id}`} className="rounded-xl border border-white/10 p-3">
                            <p className="text-sm font-bold">
                              {sectionLabels[change.section]} · {change.label} · {change.kind === "added" ? "adicionado" : change.kind === "removed" ? "removido" : "alterado"}
                            </p>
                            <div className="mt-3 grid gap-3 md:grid-cols-2">
                              {change.before && (
                                <div>
                                  <p className="mb-1 text-xs font-bold uppercase text-zinc-500">Antes</p>
                                  <pre className="max-h-64 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-black/40 p-3 text-xs text-zinc-300">{JSON.stringify(change.before, null, 2)}</pre>
                                </div>
                              )}
                              {change.after && (
                                <div>
                                  <p className="mb-1 text-xs font-bold uppercase text-zinc-500">Depois</p>
                                  <pre className="max-h-64 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-black/40 p-3 text-xs text-zinc-300">{JSON.stringify(change.after, null, 2)}</pre>
                                </div>
                              )}
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                    {entry.before_published !== entry.after_published && (
                      <p className="mt-3 text-xs text-zinc-400">
                        Publicação: {entry.before_published ? "publicado" : "não publicado"} → {entry.after_published ? "publicado" : "não publicado"}
                      </p>
                    )}
                  </details>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
