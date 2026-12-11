# Glam Decor

Landing page e painel administrativo do estúdio Glam Decor.

## Stack

| Parte | Tecnologia |
| --- | --- |
| `admin/` | React 18 + TypeScript + Vite, React Router, ícones Lucide. Estilos do design system em `src/styles/` (`tokens.css` é gerado a partir dos tokens do design system) |
| `landing/` | Vite + JavaScript, three.js para o símbolo 3D do hero. Lê tudo da API pública e usa os mesmos tokens do design system (`admin/src/styles/tokens.css`) |
| `server/` | Node 24 + Express, base de dados SQLite (`node:sqlite`, embutido no Node), `multer` para uploads, `sharp` para gerar os recortes |
| Dados | `server/data/glamdecour.db` e `server/data/uploads/{lg,3x2,4x5,thumb}/` (cada foto é convertida para WebP em 4 tamanhos) |

## Correr em desenvolvimento

```bash
npm install
npm run dev
```

- Landing: http://localhost:5175/
- Painel: http://localhost:5173/admin/
- API: http://localhost:4000/api

O primeiro utilizador é criado a partir de `server/.env` (`ADMIN_EMAIL`, `ADMIN_PASSWORD`) quando a base de dados está vazia. Mude a palavra-passe em **Definições** depois de entrar.

## O que o painel faz

- **Início** — números do portfólio e das cotações, aviso de fotos sem legenda.
- **Conteúdo da página** — destaque (com imagem de fundo), sobre, serviços, testemunhos, contactos.
- **Portfólio** — projetos com estado Rascunho / Publicado / Arquivado, upload de várias fotos com progresso, rejeição de fotos abaixo de 1600px, legenda e texto alternativo obrigatórios para publicar, capa e ordem.
- **Cotações** — referência automática `GD-AAAA-0001`, produtos do catálogo ou à mão, desconto em MT ou %, com IVA ou isento, estados Rascunho → Enviada → Aceite/Rejeitada, expiração automática, nova versão, PDF com dados para pagamento. Ao guardar, um botão envia a cotação pelo WhatsApp (no telemóvel partilha o PDF; no computador descarrega-o e abre a conversa).
- **Clientes** — nome, telefone/WhatsApp, morada, notas.

## Landing page

O conteúdo vem do painel: textos, foto de Sobre e passos de **Como trabalhamos** em **Conteúdo da página**, projetos com estado **Publicado** no **Portfólio**, e o **Catálogo** com os produtos ativos (sem preços; a categoria "Serviços" fica de fora). As secções Como trabalhamos, Portfólio, Catálogo e Testemunhos só aparecem quando têm conteúdo. Os botões "Pedir cotação", o botão flutuante e o "Pedir preço" de cada produto abrem o WhatsApp; sem WhatsApp usam o email e, depois, o telefone (preencha em **Contactos**).

No telemóvel e em aparelhos modestos o símbolo 3D corre numa versão leve; com poupança de dados ativa não há 3D. As etiquetas Open Graph (`landing/public/og.jpg`) e os dados estruturados levam o domínio do pedido: o servidor substitui `__SITE_URL__` no `index.html` (respeita `X-Forwarded-Proto`/`X-Forwarded-Host` atrás de um proxy).

## API pública (para a landing)

- `GET /api/public/content` — textos da landing
- `GET /api/public/projects` — só projetos publicados, com URLs das fotos
- `GET /api/public/products` — produtos ativos para o catálogo (sem preços)

## Produção

```bash
npm run build      # compila o painel (admin/dist) e a landing (landing/dist)
npm start          # o servidor entrega a landing em /, o painel em /admin, a API e /uploads
```

Precisa de um servidor com Node 24 (VPS) e de guardar a pasta `server/data/` em backup. Defina `NODE_ENV=production` e um `JWT_SECRET` próprio.

## Nota sobre o Windows

O Smart App Control bloqueia o binário nativo do Rollup, por isso `package.json` força `@rollup/wasm-node`. Não remova o `overrides`.

## Publicar em alojamento partilhado (HostyDomain / "Setup Node.js App")

1. No computador: `npm run pack -- --with-data` (primeira vez, leva a base de dados e as fotos) ou `npm run pack` (atualizações, só código). Cria `deploy/glamdecour.zip`, sem `.env` nem `node_modules`.
2. No painel, ative o SSL (Let's Encrypt) do domínio: em produção o cookie de sessão só funciona em HTTPS.
3. Gerenciador de arquivos: envie o ZIP para a pasta pessoal (fora de `public_html`) e extraia-o → `~/glamdecour/`. Apague o `index.html` de exemplo que estiver em `public_html`.
4. Setup Node.js App → Criar aplicação: Node **24**, modo **Production**, raiz `glamdecour/server`, URL o domínio (raiz), ficheiro de arranque **`app.cjs`**. Variável de ambiente `JWT_SECRET` com uma chave longa (`node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`). Não defina `PORT`.
5. Criar → **Run NPM Install** → **Restart**.

Atualizações automáticas: cada push para o `main` corre o workflow **Publicar** (`.github/workflows/publicar.yml`), que compila e envia por FTPS só o que mudou e reinicia a aplicação (`server/tmp/restart.txt`). Precisa dos segredos `FTP_SERVER`, `FTP_USERNAME` e `FTP_PASSWORD` no GitHub. Se mudarem as dependências do servidor, clique depois em **Run NPM Install** e **Restart** no painel.

Atualizações manuais: `npm run pack`, envie e extraia por cima (a pasta `server/data` não vem no ZIP e fica intacta) e faça Restart da aplicação. Faça cópias de segurança de `~/glamdecour/server/data` (base de dados e fotos).

