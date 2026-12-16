# D20 Paper

Ferramentas de PDF do ecossistema D20 (estilo iLovePDF). Primeira ferramenta: **Editar PDF**.

Vite + React 19 + TypeScript + Tailwind 4. Render com `pdfjs-dist`, gravação com `pdf-lib`.
Tudo roda no navegador; só a conversão DOC/DOCX → PDF usa um serviço (Gotenberg/LibreOffice).

## Rodando

```bash
pnpm install
pnpm converter   # sobe o Gotenberg no Docker (porta 3400) — opcional, mas necessário p/ .doc
pnpm dev         # http://localhost:5180
```

## Login (Conta D20)

O site inteiro exige login: **Entrar com Conta D20** via SSO PKCE no hub (`d20verse.com`),
igual aos outros apps D20. Slug `d20-paper`, cadastrado pela migration
`d20-hub/supabase/migrations/0028_d20_paper.sql` com as redirect URIs
`http://localhost:5180/auth/d20` e `https://paper.d20verse.com/auth/d20`.
Configure `.env.local` com `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` e `VITE_D20_HUB_URL`.
Código em `src/auth/` (contexto + tela de login/bloqueio) e `src/lib/d20HubClient.ts`.

## Editar PDF

Entrada: **PDF, DOCX, DOC**. DOC/DOCX vão para `/api/convert` (proxy do Vite → Gotenberg).
Se o conversor estiver fora do ar, DOCX cai num plano B no navegador (`docx-preview` + `html2canvas`),
que gera páginas como imagem; `.doc` exige o conversor.

Ferramentas: editar texto existente, adicionar texto, desenho livre, marca-texto, corretivo,
retângulo, elipse, linha, seta, imagem. Seleção com mover/redimensionar, duplicar, ordem (frente/trás),
desfazer/refazer, zoom, miniaturas com reordenar/excluir páginas. Atalhos: V E T P H W R O L A I,
Ctrl+Z / Ctrl+Y, Ctrl+D, Del, setas (Shift = 10pt).

### Como funciona

- Os objetos ficam em pontos PDF, no espaço da página como ela aparece (escala 1 do pdf.js).
  Na exportação cada ponto passa pelo inverso de `viewport.transform`, então páginas com
  `/Rotate` e MediaBox deslocada saem certas.
- **Editar texto**: `getTextContent()` do pdf.js, juntando trechos da mesma linha. Ao clicar, a área
  original é coberta com a cor de fundo (lida dos pixels) e um texto novo entra com a mesma
  posição/tamanho/cor e fonte aproximada (Helvetica, Times ou Courier, negrito/itálico pelo nome da fonte).
- Fontes da exportação: as 14 fontes padrão do PDF (WinAnsi — acentos do português ok; caracteres
  fora disso viram `?`).

### Limitações conhecidas

- O texto original "editado" é **coberto, não removido**: continua no arquivo e pode ser selecionado/copiado.
  (Próximo passo: remover os operadores de texto do content stream — redação de verdade.)
- Fonte do texto editado é aproximada (não reaproveita a fonte embutida no PDF).
- Texto vertical/rotacionado não aparece no "Editar texto".

## Produção

`VITE_CONVERTER_URL` aponta para um endpoint que recebe multipart `files` e devolve o PDF
(ex.: Gotenberg exposto atrás de um proxy com CORS).
