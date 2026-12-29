# LOUD Archive

O **LOUD Archive** é um site informativo e interativo dedicado à história, às conquistas e à estrutura competitiva da organização brasileira de e-sports LOUD.

Este projeto reúne em uma única experiência web informações sobre a origem da LOUD, marcos importantes, modalidades disputadas, elencos, comissão técnica, resultados públicos e canais oficiais. A interface foi desenvolvida como um dossiê visual moderno, com navegação responsiva e suporte a português, inglês e espanhol.

> O LOUD Archive é um projeto independente e não possui vínculo oficial, autorização ou endosso da LOUD.

## Sobre o projeto

A LOUD é uma das maiores organizações de e-sports e entretenimento da América Latina. O projeto foi criado para organizar e apresentar, de forma acessível, o legado competitivo da marca e sua atuação em diferentes jogos.

O site permite consultar:

- A história e os principais marcos da organização.
- Os títulos e resultados por modalidade.
- Os elencos atuais e integrantes de comissão técnica e staff.
- Perfis resumidos dos jogadores e profissionais.
- O panorama competitivo de modalidades como Free Fire, League of Legends, VALORANT, Brawl Stars, Rainbow Six e Fortnite.
- Links para redes sociais, canais oficiais e bases externas de resultados.
- Conteúdo em português, inglês e espanhol.

## Para que ele serve

O LOUD Archive funciona como um arquivo digital de consulta sobre a LOUD. Seu objetivo é ajudar fãs, estudantes e interessados em e-sports a compreenderem:

- Como a organização surgiu e evoluiu.
- Quais títulos foram conquistados em cada modalidade.
- Quem integra os principais elencos.
- Como diferentes categorias esportivas se desenvolveram dentro da marca.
- Quais fontes públicas podem ser consultadas para conferir os dados.

O conteúdo editorial pode ser mantido no Supabase pelo painel administrativo; os dados incluídos no código servem como conteúdo inicial e contingência quando a integração não está configurada. O projeto não é um sistema de apostas, compra de ingressos, votação ou cadastro público de usuários.

### Sincronização automática com o GitHub

Ao publicar conteúdo pelo painel, o site salva primeiro no Supabase e depois atualiza `src/data/siteContent.snapshot.json` por meio da Edge Function `sync-site-content-to-github`. A alteração gera um commit na branch `main` do repositório `caseyj2t/LOUD-Archive`; se o snapshot já estiver igual, nenhum commit repetido é criado. Esse snapshot também vira a contingência local usada pelo build do site.

Para habilitar a integração, crie um token do GitHub com permissão de leitura e escrita em **Contents** apenas no repositório `caseyj2t/LOUD-Archive` e cadastre-o como o secret `GITHUB_CONTENT_SYNC_TOKEN` nos secrets de Edge Functions do projeto Supabase. Não coloque esse token em `.env`, no navegador ou no código-fonte. Depois, implante a função com `supabase functions deploy sync-site-content-to-github --project-ref <SUPABASE_PROJECT_REF>` e mantenha a verificação JWT ativa. O conteúdo continuará sendo publicado no Supabase mesmo se a etapa do commit falhar; o painel exibirá essa falha para que possa ser corrigida.

## Funcionalidades

- Página inicial com visão geral e dados rápidos sobre a organização.
- Linha do tempo com os principais marcos de 2019 até os anos recentes.
- Navegação por modalidade com descrição, status, elenco, staff e conquistas.
- Arquivo competitivo com filtro por modalidade e ano.
- Players Hub com filtros por modalidade e categoria.
- Perfis detalhados exibidos em cartões e modais acessíveis.
- Internacionalização em português, inglês e espanhol.
- Layout responsivo para computadores, tablets e celulares.
- Menu móvel e efeitos visuais que respeitam a preferência de movimento reduzido.
- Consentimento de privacidade para medição opcional de desempenho.
- Painel administrativo em `/admin` para manter modalidades, resultados, jogadores/staff e linha do tempo, alterar a senha com confirmação da atual e consultar auditoria de acessos e publicações.
- Páginas de Política de Privacidade e Termos de Serviço.
- Links externos seguros para redes e fontes oficiais.

## Tecnologias utilizadas

### Front-end

- **React 19**: construção da interface com componentes reutilizáveis.
- **TypeScript**: tipagem estática e maior segurança no desenvolvimento.
- **Vite**: servidor de desenvolvimento e empacotamento da aplicação.
- **Tailwind CSS 4**: estilização responsiva e design da interface.
- **Lucide React**: biblioteca de ícones.
- **clsx** e **tailwind-merge**: composição e combinação de classes CSS.

### Recursos e serviços

- **Vite Single File**: geração do projeto como arquivos estáticos simplificados.
- **Supabase Auth + Postgres**: autenticação administrativa e publicação de conteúdo protegido por Row Level Security (RLS).
- **Vercel Speed Insights**: medição opcional de desempenho, ativada somente após consentimento.
- **Web Storage**: armazenamento local da preferência de idioma e consentimento.
- **Intersection Observer**: animações de entrada dos elementos durante a navegação.

### Desenvolvimento

- Node.js
- npm
- PostCSS e Autoprefixer

## Estrutura do projeto

```text
src/
├── components/
│   ├── AdminPanel.tsx
│   ├── CookieConsent.tsx
│   ├── LegalPages.tsx
│   └── PlayersHub.tsx
├── data/
│   ├── loudData.ts
│   ├── playerData.ts
│   └── siteContent.ts
├── hooks/
│   └── useSiteContent.ts
├── lib/
│   ├── contentService.ts
│   └── supabase.ts
├── App.tsx
├── i18n.ts
├── index.css
├── main.tsx
└── vite-env.d.ts
supabase/
└── migrations/
    ├── 202612210001_admin_content.sql
    ├── 202612210002_require_admin_aal2.sql
    └── 202612210003_admin_audit.sql
public/
README.md
package.json
vite.config.ts
```

- `App.tsx`: componente principal e composição das seções da página.
- `components/`: componentes específicos, como consentimento de cookies, páginas legais e Players Hub.
- `data/loudData.ts`: informações institucionais, modalidades e resultados competitivos.
- `data/playerData.ts`: dados de jogadores, coaches e staff.
- `i18n.ts`: traduções para português, inglês e espanhol.
- `index.css`: estilos globais e classes visuais do projeto.
- `vite.config.ts`: configuração do Vite, React, Tailwind CSS e saída de arquivo único.

## Privacidade e fontes

O site público não possui formulários de cadastro ou compras. O login é restrito ao painel administrativo e não há cadastro público pelo site. Google Analytics e cookies publicitários não são utilizados.

A medição opcional do Vercel Speed Insights só é carregada depois que o usuário autoriza a preferência no painel de privacidade. O idioma selecionado e o consentimento são armazenados no navegador por meio do Web Storage.

Os dados públicos apresentados no site podem ser consultados por meio dos links oficiais e externos exibidos na seção **Redes & fontes**. Marcas, nomes e imagens de terceiros pertencem aos respectivos titulares.

## Observação

Este projeto é informativo e independente. Datas, elencos, resultados e movimentações podem mudar; para confirmação oficial, consulte sempre os canais da própria LOUD e das ligas ou competições correspondentes.
