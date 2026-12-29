import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const repository = "caseyj2t/LOUD-Archive";
const branch = "main";
const contentPath = "src/data/siteContent.snapshot.json";

type GitHubFile = { sha: string; content: string };

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function encodeBase64(value: string): string {
  const bytes = new TextEncoder().encode(value);
  let binary = "";
  for (let index = 0; index < bytes.length; index += 1) {
    binary += String.fromCharCode(bytes[index]);
  }
  return btoa(binary);
}

function decodeBase64(value: string): string {
  const binary = atob(value.replace(/\s/g, ""));
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

async function githubRequest(url: string, token: string, init?: RequestInit): Promise<Response> {
  return fetch(url, {
    ...init,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "X-GitHub-Api-Version": "2022-11-28",
      "Content-Type": "application/json",
      ...init?.headers,
    },
  });
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return jsonResponse({ error: "Método não permitido." }, 405);

  const authorization = request.headers.get("Authorization");
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const githubToken = Deno.env.get("GITHUB_CONTENT_SYNC_TOKEN");
  if (!authorization || !supabaseUrl || !supabaseAnonKey) {
    return jsonResponse({ error: "Sessão administrativa inválida." }, 401);
  }
  if (!githubToken) return jsonResponse({ error: "A integração com GitHub ainda não foi configurada no Supabase." }, 503);

  try {
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authorization } },
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (userError || !userData.user) return jsonResponse({ error: "Sessão administrativa inválida." }, 401);

    const { data: isAdmin, error: adminError } = await supabase.rpc("is_site_admin");
    if (adminError || !isAdmin) return jsonResponse({ error: "Esta conta não tem permissão administrativa." }, 403);

    const { data: row, error: contentError } = await supabase
      .from("site_content")
      .select("content")
      .eq("id", "main")
      .eq("is_published", true)
      .single();
    if (contentError || !row?.content || typeof row.content !== "object") {
      return jsonResponse({ error: "Não foi possível ler o conteúdo publicado no Supabase." }, 500);
    }

    const serializedContent = `${JSON.stringify(row.content, null, 2)}\n`;
    const apiBase = `https://api.github.com/repos/${repository}/contents/${contentPath}`;
    const getUrl = `${apiBase}?ref=${encodeURIComponent(branch)}`;
    const existingResponse = await githubRequest(getUrl, githubToken);
    let existingFile: GitHubFile | null = null;

    if (existingResponse.ok) {
      existingFile = await existingResponse.json() as GitHubFile;
      if (decodeBase64(existingFile.content) === serializedContent) {
        return jsonResponse({ committed: false });
      }
    } else if (existingResponse.status !== 404) {
      const details = await existingResponse.text();
      console.error("GitHub GET failed", existingResponse.status, details);
      return jsonResponse({ error: `O GitHub recusou a leitura do snapshot (HTTP ${existingResponse.status}). Confira o acesso do token ao repositório.` }, 502);
    }

    const updateResponse = await githubRequest(apiBase, githubToken, {
      method: "PUT",
      body: JSON.stringify({
        message: "chore(content): sync published site content",
        content: encodeBase64(serializedContent),
        branch,
        ...(existingFile ? { sha: existingFile.sha } : {}),
      }),
    });

    if (!updateResponse.ok) {
      const details = await updateResponse.text();
      console.error("GitHub PUT failed", updateResponse.status, details);
      return jsonResponse({ error: `O GitHub não criou o commit (HTTP ${updateResponse.status}). Confira as permissões e se a branch main permite gravação.` }, 502);
    }

    const result = await updateResponse.json();
    return jsonResponse({ committed: true, commitUrl: result.commit?.html_url });
  } catch (error) {
    console.error("Content to GitHub sync failed", error);
    return jsonResponse({ error: "Falha ao sincronizar o conteúdo com o GitHub." }, 500);
  }
});
