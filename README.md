# Glam Decor

Painel administrativo (e, mais tarde, a landing page) do estúdio Glam Decor.

## Stack

| Parte | Tecnologia |
| --- | --- |
| `admin/` | React 18 + TypeScript + Vite, React Router, ícones Lucide. Estilos do design system em `src/styles/` (`tokens.css` é gerado a partir dos tokens do design system) |
| `server/` | Node 24 + Express, base de dados SQLite (`node:sqlite`, embutido no Node), `multer` para uploads, `sharp` para gerar os recortes |
| Dados | `server/data/glamdecour.db` e `server/data/uploads/{lg,3x2,4x5,thumb}/` (cada foto é convertida para WebP em 4 tamanhos) |

## Correr em desenvolvimento

```bash
npm install
npm run dev
```

- Painel: http://localhost:5173/admin/
- API: http://localhost:4000/api

O primeiro utilizador é criado a partir de `server/.env` (`ADMIN_EMAIL`, `ADMIN_PASSWORD`) quando a base de dados está vazia. Mude a palavra-passe em **Definições** depois de entrar.

## O que o painel faz

- **Início** — números do portfólio e das cotações, aviso de fotos sem legenda.
- **Conteúdo da página** — destaque (com imagem de fundo), sobre, serviços, testemunhos, contactos.
- **Portfólio** — projetos com estado Rascunho / Publicado / Arquivado, upload de várias fotos com progresso, rejeição de fotos abaixo de 1600px, legenda e texto alternativo obrigatórios para publicar, capa e ordem.
- **Cotações** — referência automática `GD-AAAA-0001`, linhas, desconto, IVA guardado com a cotação, estados Rascunho → Enviada → Aceite/Rejeitada, expiração automática, nova versão, impressão/PDF.
- **Clientes** — nome, contactos, morada, NUIT.

## API pública (para a landing)

- `GET /api/public/content` — textos da landing
- `GET /api/public/projects` — só projetos publicados, com URLs das fotos

## Produção

```bash
npm run build      # compila o painel para admin/dist
npm start          # o servidor entrega a API, /uploads e o painel em /admin
```

Precisa de um servidor com Node 24 (VPS) e de guardar a pasta `server/data/` em backup. Defina `NODE_ENV=production` e um `JWT_SECRET` próprio.

## Nota sobre o Windows

O Smart App Control bloqueia o binário nativo do Rollup, por isso `package.json` força `@rollup/wasm-node`. Não remova o `overrides`.
