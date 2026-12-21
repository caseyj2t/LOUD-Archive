import { useEffect, useState } from "react";
import { createDefaultContent, type SiteContent } from "../data/siteContent";
import { fetchPublishedContent } from "../lib/contentService";
import { isSupabaseConfigured, supabaseConfigurationError } from "../lib/supabase";

export function useSiteContent() {
  const [content, setContent] = useState<SiteContent>(() => {
    const localContent = createDefaultContent();
    // Once Supabase is configured, bundled player data is only a fallback for
    // a standalone local build. It must not reintroduce removed profiles when
    // the public content request is missing or fails.
    return isSupabaseConfigured ? { ...localContent, players: [] } : localContent;
  });
  const [loadWarning, setLoadWarning] = useState(
    supabaseConfigurationError
      ? `${supabaseConfigurationError} Exibindo a versão local deste site.`
      : ""
  );

  useEffect(() => {
    if (!isSupabaseConfigured) return;

    let active = true;
    fetchPublishedContent()
      .then((published) => {
        if (!active) return;
        if (published) {
          setContent(published);
          setLoadWarning("");
          return;
        }

        setLoadWarning("Ainda nao ha conteudo publicado no Supabase.");
      })
      .catch((error: unknown) => {
        if (!active) return;
        console.error("Não foi possível carregar o conteúdo publicado.", error);
        setLoadWarning("Não foi possível carregar os dados publicados; exibindo a versão local deste site.");
      });

    return () => {
      active = false;
    };
  }, []);

  return { content, loadWarning };
}
