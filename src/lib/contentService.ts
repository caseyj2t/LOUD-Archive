import { supabase } from "./supabase";
import { isSiteContent, type SiteContent } from "../data/siteContent";

type ContentRow = {
  content: unknown;
};

export async function fetchPublishedContent(): Promise<SiteContent | null> {
  if (!supabase) return null;

  const { data, error } = await supabase
    .from("site_content")
    .select("content")
    .eq("id", "main")
    .eq("is_published", true)
    .maybeSingle<ContentRow>();

  if (error) throw error;
  if (!data) return null;
  if (!isSiteContent(data.content)) {
    throw new Error("O conteúdo publicado no Supabase está em um formato inválido.");
  }
  return data.content;
}

export async function fetchAdminContent(): Promise<SiteContent | null> {
  if (!supabase) throw new Error("Configure as variáveis do Supabase antes de acessar o painel.");

  const { data, error } = await supabase
    .from("site_content")
    .select("content")
    .eq("id", "main")
    .maybeSingle<ContentRow>();

  if (error) throw error;
  if (!data) return null;
  if (!isSiteContent(data.content)) {
    throw new Error("O conteúdo salvo no Supabase está em um formato inválido.");
  }
  return data.content;
}

export async function saveSiteContent(content: SiteContent): Promise<void> {
  if (!supabase) throw new Error("Configure as variáveis do Supabase antes de salvar.");

  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError) throw userError;
  if (!userData.user) throw new Error("Sua sessão expirou. Entre novamente para salvar.");

  const { error } = await supabase.from("site_content").upsert({
    id: "main",
    content,
    is_published: true,
    updated_by: userData.user.id,
    updated_at: new Date().toISOString(),
  });

  if (error) throw error;
}
