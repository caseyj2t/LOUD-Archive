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

## Configuração do painel administrativo

O painel usa Supabase Auth e Postgres; a autorização de escrita é verificada no banco por RLS, não apenas pelo React.

1. Crie um projeto Supabase e execute a migration `202612210001_admin_content.sql`. Se ela já foi aplicada, não é necessário executá-la novamente.
2. No Supabase, habilite o fator **Authenticator App / TOTP** em **Authentication → Multi-Factor Authentication**, habilite **Require current password when changing password** nas configurações de Auth e desative o cadastro público. Crie as contas administrativas individualmente em **Authentication → Users** e use senhas fortes.
3. Conceda acesso somente às contas autorizadas, executando no SQL Editor (substitua pelo UUID copiado da conta):

   ```sql
   insert into public.admin_users (user_id)
   values ('UUID-DO-USUARIO');
   ```

4. Configure `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` no ambiente local e no provedor de hospedagem. O valor anon/public ou publishable pode ser usado no navegador graças às políticas RLS; nunca configure a `service_role` key no frontend.
5. Em **Authentication → URL Configuration → Redirect URLs**, permita `http://localhost:5173/admin/reset-password`, `http://127.0.0.1:5173/admin/reset-password` e `https://SEU-DOMINIO/admin/reset-password`.
6. Antes de liberar o painel atualizado, execute `202612210002_require_admin_aal2.sql` e `202612210003_admin_audit.sql`, nessa ordem. A primeira exige `aal2` nas políticas; a segunda cria a auditoria protegida por RLS.
7. Publique/reinicie o site e acesse `/admin`. No primeiro login, configure um autenticador TOTP pelo QR code e confirme o código de 6 dígitos; nos próximos logins, informe o código do autenticador. Em **Administração → Configurações**, altere a senha informando a senha atual e uma nova senha de pelo menos 12 caracteres. A área **Auditoria** registra logins bem-sucedidos, mudanças de senha e publicações, incluindo o responsável e os dados de conteúdo antes/depois. Use **Esqueci minha senha** para solicitar um link; ele abre `/admin/reset-password`. No primeiro acesso, os dados estáticos atuais são carregados como base; clique em **Publicar alterações** para inicializar o conteúdo no Supabase.

Guarde acesso administrativo ao projeto Supabase para recuperação caso o autenticador seja perdido. Não remova nem recrie a conta para recuperar o fator: a autorização em `admin_users` está vinculada ao UUID.

O painel oferece formulários organizados por tipo de conteúdo, com listas e resultados competitivos editáveis individualmente. As alterações só ficam públicas depois de publicadas. Contas sem entrada em `admin_users` não podem alterar conteúdo nem ler linhas não publicadas, mesmo que consigam criar uma conta no Auth.

## Privacidade e fontes

O site público não possui formulários de cadastro ou compras. O login é restrito ao painel administrativo e não há cadastro público pelo site. Google Analytics e cookies publicitários não são utilizados.

A medição opcional do Vercel Speed Insights só é carregada depois que o usuário autoriza a preferência no painel de privacidade. O idioma selecionado e o consentimento são armazenados no navegador por meio do Web Storage.

Os dados públicos apresentados no site podem ser consultados por meio dos links oficiais e externos exibidos na seção **Redes & fontes**. Marcas, nomes e imagens de terceiros pertencem aos respectivos titulares.

## Observação

Este projeto é informativo e independente. Datas, elencos, resultados e movimentações podem mudar; para confirmação oficial, consulte sempre os canais da própria LOUD e das ligas ou competições correspondentes.
