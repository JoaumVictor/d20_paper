# D20 Paper

Ferramentas de PDF do ecossistema D20 (estilo iLovePDF).

Vite + React 19 + TypeScript + Tailwind 4. Render com `pdfjs-dist`, gravação com `pdf-lib`,
senha/otimização com `qpdf` (WASM), Word com `docx`, ZIP com `fflate`.
Tudo roda no navegador; só a conversão DOC/DOCX → PDF usa um serviço (Gotenberg/LibreOffice).

## Ferramentas

| Rota | O quê | Como |
|---|---|---|
| `/editar-pdf` | Editar texto existente, texto, formas, desenho, imagem, marca-texto | pdf.js + pdf-lib (`src/editor`) |
| `/assinar-pdf` | Assinatura desenhada, digitada ou por foto (últimas 4 salvas no navegador) | editor em modo `sign` |
| `/juntar-pdf` | Vários PDFs → um, na ordem arrastada | `buildPdf` |
| `/dividir-pdf` | Por intervalos, a cada N páginas, ou extrair páginas (ZIP) | `buildPdf` |
| `/organizar-pdf` | Reordenar, girar, duplicar, excluir, inserir em branco, vários arquivos | `buildPdf` |
| `/girar-pdf` | Girar páginas (soma ao `/Rotate` existente) | `buildPdf` |
| `/comprimir-pdf` | Recomprime imagens (JPEG/Flate RGB-Gray) + qpdf (object streams, flate 9) | `lib/compress.ts` |
| `/pdf-para-word` | Texto em parágrafos com fonte/tamanho/negrito/alinhamento; scans viram imagem | `lib/pdfToDocx.ts` |
| `/word-para-pdf` | DOC/DOCX → PDF | Gotenberg (fallback DOCX no navegador) |
| `/pdf-para-jpg` | Páginas → JPG/PNG (96–300 dpi) | pdf.js |
| `/jpg-para-pdf` | Imagens → PDF (A4/Carta/tamanho da imagem, margens, EXIF aplicado) | `imagesToPdf` |
| `/marca-dagua` | Texto ou imagem, 9 posições ou mosaico, rotação, transparência, prévia ao vivo | `watermark` |
| `/numerar-paginas` | 6 posições, formatos com `{n}`/`{total}`, intervalo, prévia ao vivo | `numberPages` |
| `/proteger-pdf` | Senha AES-256 + permissões (imprimir/copiar/editar) | qpdf |
| `/desbloquear-pdf` | Remove senha (com a senha) ou só restrições (sem senha) | qpdf |

Posições (marca d'água, números) são calculadas na página **como ela aparece**, respeitando `/Rotate`.
PDFs que abrem sem senha mas têm restrições são descriptografados automaticamente em todas as ferramentas;
PDFs com senha de abertura pedem o Desbloquear PDF antes.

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

Publicado em **https://paper.d20verse.com** (Cloudflare Workers, só arquivos estáticos, conta pessoal).

```bash
pnpm run deploy  # build (usa o .env.local) + wrangler deploy
```

As variáveis `VITE_*` entram no bundle no build: o `.env.local` precisa existir na máquina que faz o deploy.

`VITE_CONVERTER_URL` aponta para um endpoint que recebe multipart `files` e devolve o PDF
(ex.: Gotenberg exposto atrás de um proxy com CORS).
