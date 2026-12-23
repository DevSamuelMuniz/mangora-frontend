---
version: alpha
name: Mangora
description: Gestão de varejo com controles de balcão e identidade verde e laranja.
colors:
  primary: "#c54e13"
  foreground: "#193c2d"
  background: "#f4f6f3"
  secondary: "#e9a42a"
  accent: "#147a45"
typography:
  sans:
    fontFamily: "Geist, Arial, sans-serif"
  display:
    fontFamily: "Bricolage Grotesque, Arial, sans-serif"
  mono:
    fontFamily: "Geist Mono, monospace"
rounded:
  control: "0.625rem"
  panel: "0.875rem"
  dialog: "1.25rem"
spacing:
  control-height: "2.75rem"
  panel-padding: "1rem"
components:
  application-shell:
    textColor: "{colors.foreground}"
    backgroundColor: "{colors.background}"
  status-success:
    textColor: "{colors.accent}"
  print-settings: {}
  label-preview: {}
---

# Mangora

## Overview

Product interface for retail operators. The physical reference is the shop counter:
clear prices, readable codes and fast repeatable actions. Preserve the existing
orange actions, green ink and receipt preview. Printing settings extend the current
interface without introducing a new visual identity.

Brazilian retail is evidenced by the existing BRL receipts and CPF/CNPJ fields.
The application also supports pt-PT, en-US and es-ES; new owned copy follows the
active catalogue. No Japan-specific workflow is introduced.

## Colors

Runtime ownership remains in `app/globals.css`; this document mirrors its tokens.
The application uses model B: `app/globals.css` owns runtime tokens.
`colors.primary` maps to `.mangora-app --app-mango`, foreground to `--app-ink`,
background to `--app-canvas`, secondary to `--app-gold` and accent to `--app-leaf`.
Root `--brand-*` and the public-page palette remain independently scoped.
Tailwind's existing slate/white label panels remain the neutral workspace palette.
Global scrollbars inherit the slate palette from `--scrollbar-thumb`, `--scrollbar-track`,
`--scrollbar-hover` and `--scrollbar-active` in `app/globals.css`, with system colors
in forced-colors mode. No per-panel opt-in is required.
PDV content uses `pdv-*` semantic tokens and the existing dark/green themes.

## Typography

Geist handles controls, Bricolage Grotesque handles display titles, Geist Mono
handles compact operational metadata. These map to the Next font variables in
`app/layout.tsx` and Tailwind's font adapter in `app/globals.css`.
Printed PDFs use embedded PDF core Helvetica for Portuguese, Spanish and Latin
content, with explicit point sizes independent of screen scaling. Broader Unicode
font coverage requires a future embedded font; do not claim arbitrary script support.

## Layout

The label workspace retains its max-w-7xl two-column desktop layout, stacking at
narrow widths. Controls are 44px tall; cards use 16px padding and 14px radii.
Settings use native details/summary, retaining keyboard behavior and normal document
scroll. Status regions reserve space. Native select popups are intentionally owned
by the operating system.

At PDV sale completion, print settings occupy a separate 320px column to the
right of the sale summary from the md breakpoint; on smaller screens the two
panels stack in document order. Expanding settings does not stretch the summary.

Manual printing uses the shared native PrintDialog. Document summary or label
preview occupies the left column; editable document settings use
the same 320px right column. A sticky confirmation footer stays reachable while
the dialog scrolls. Narrow screens stack the two columns. Use existing slate
panels, orange primary actions and white paper previews. Printer selection belongs to the browser print dialog.

## Elevation & Depth

Borders define workspace panels; the paper preview alone carries a small shadow.
Do not add ornamental gradients, new floating tools or dashboard metrics to printing.

## Shapes

Rounded-xl controls use 10px, rounded-2xl panels 14px, rounded-3xl and dialogs 20px.
Utility adapters under `.mangora-app` consume `--app-radius-*`; rounded-full and
physical print/label geometry retain their own shape.
Printed paper uses rectangular pages with no decorative frame.

Labels use a single measured vector drawing in LabelPreview, browser printing
and PDF export. The product name anchors the top, followed by the SKU; the barcode
and its readable digits occupy the middle, and a bold price anchors the bottom.
Fixed physical zones prevent a long name from displacing the barcode. Compact
20mm labels use a smaller type scale and one name line. Preview paper scales down
to its container on mobile; printed dimensions remain in millimetres.

## Components

`components/printing/PrintSettings.tsx` owns receipt format, test page, automatic receipt dialog and PDF-download controls. `lib/printing` owns
preferences, local transport and physical sizing. Use native labeled fields,
visible focus, busy/disabled states, inline errors and polite status regions.
Lucide icons remain the existing icon family. Loading animation communicates work;
new settings add no decorative animation. Product copy names concrete actions and
reports when the print dialog was requested.

## Do's and Don'ts

- Reuse PrintSettings across labels and receipts.
- Preserve physical millimetres and show the selected paper mode.
- Keep operational controls familiar; avoid a visual rebrand during infrastructure work.
- Do not report physical print success from a resolved spooler submission.

## Public knowledge guides

The /guias content section extends the cream/green/orange marketing identity and existing BrandLogo. Bricolage headlines, a ruled subject index and a left chapter rail prioritize reading over dashboard cards. The rail stacks above the article on narrow screens. Guides currently have only a pt-BR edition, explicitly labeled, with canonical redirects from locale-prefixed duplicates. Content is server rendered; FAQ answers remain visible without JavaScript, with native anchors and a skip link. No new application controls or tokens are introduced.

## Assinatura e pagamentos

As superfícies de cobrança são produto administrativo. Preservam o verde #173d2b,
laranja de ação e painéis brancos/slate existentes; a assinatura tem um painel
verde para o contrato atual e um painel adjacente para acesso e vencimento. Os
limites e preços vêm do catálogo regional da API, sem duplicar promessas de plano.
A página separada de cobranças é uma lista paginada com totais por moeda, filtros
e ações de 44px. Em telas estreitas, linhas e barras de ações empilham em ordem.

`components/ui/ModalDialog.tsx` usa dialog nativo no top layer, com título,
foco contido, restauração do foco, Escape, scroll interno e fechamento desabilitado
durante gravação. É o proprietário dos novos diálogos de cobrança e dos editores
administrativos migrados. Ícones Lucide continuam sem nova biblioteca visual.
Selects e datas usam controles nativos com popup e teclado do sistema operacional.
Não introduzir cores ou fontes novas para estados de pagamento.

## Exclusão de produtos

O catálogo mantém os painéis brancos/slate e as ações laranja existentes.
Excluir aparece diretamente na lista e nos cards, com ícone, texto e vermelho
semântico. A confirmação usa `components/ui/ModalDialog.tsx`, preserva o nome
do produto, bloqueia ações durante a gravação e apresenta falhas dentro do diálogo.

## Senha de operação

Configurações → Segurança contém `OperationPinSettings`, com o mesmo painel
branco/slate, ações laranja e campos de 44px. O proprietário confirma um código
de e-mail antes de criar ou trocar a senha de seis números da empresa.
`OperationPasswordProvider` mantém um único barramento para as solicitações da
API; `OperationPasswordModal` usa o `ModalDialog` compartilhado, inclusive quando
aparece sobre uma confirmação de exclusão. Senhas ficam ocultas por padrão e
podem ser reveladas explicitamente. O campo usa teclado numérico sem perder
zeros à esquerda. Mensagens próprias seguem o catálogo do idioma ativo.

## Campanhas da landing page

A LP pública mantém Manrope para leitura e Bricolage Grotesque para títulos.
O preset Black Friday usa um cupom gigante inclinado, faixas entre seções,
preços anteriores riscados e chamadas de oferta no começo e no fim da página.
As cores seguem a marca: floresta escura #101713, superfície #1a251e,
papel #fff8ea, amarelo #ffb21a e laranja #ff6b1a. O fundo escuro foi
solicitado para esta campanha; não altera o tema do aplicativo administrativo.

`app/globals.css` é o proprietário dos tokens `--lp-background`, `--lp-surface`,
`--lp-ink`, `--lp-muted`, `--lp-line` e `--lp-eyebrow`. `.landing-black-friday`
adapta esses tokens; `app/page.tsx` e `ProductWalkthrough` os consomem.
Superfícies amarelas mantêm tinta verde escura para contraste. Sem animação
decorativa nova; os controles seguem o foco visível e reduced-motion existentes.

Admin → LP e promoções preserva os painéis brancos, laranja de ação,
campos de 44px e rolagem natural. A prévia é um rascunho; Publicar alterações
grava na API. Select e datas são controles nativos, com popup do sistema.
As datas de campanha representam meia-noite de America/Sao_Paulo.

### Biblioteca de layouts

LP e promoções oferece quatro composições persistentes. Original conserva a
abertura com texto e painel lado a lado; Vitrine do produto centraliza a abertura
e amplia a demonstração; Editorial inverte a abertura no desktop, apresenta uma
ficha de gestão e mostra os recursos antes da demonstração; Black Friday conserva
o cupom e as faixas de campanha. As composições compartilham navegação, preços,
FAQ e Instagram. A paleta, Manrope e Bricolage continuam sendo as da marca.

`app/globals.css` mantém os adaptadores `.landing-layout-*`, o papel do Editorial
e a superfície branca da Vitrine. `LayoutThumbnail` é o proprietário das miniaturas
estruturais usadas na biblioteca e na prévia. A galeria usa quatro colunas no
desktop e duas no celular. A seleção tem contorno laranja e estado pressionado;
o selo “No ar” indica o layout publicado, independentemente do rascunho selecionado.

## Landing page V2 — vigente a partir de 25/11/2026

O briefing V2 substitui a direção comercial das seções anteriores de LP, preservadas
como histórico. Não altera a identidade das telas administrativas.

Três composições foram comparadas: dashboard como protagonista; narrativa editorial
com evidência de produto; demonstração em tela cheia. Foi escolhida a narrativa
editorial: a transformação da operação conduz a leitura e a interface real comprova
o produto. O comerciante encontra cadastro e demonstração na primeira dobra.

Paleta de marketing: laranja #F89E09, tinta #10110F, superfície escura #1A1C19,
papel #F8F8F4 e verde #29463B. Os tokens `--lp2-*` pertencem a
`app/landing-v2.css` e são escopados a `.lp2`; o aplicativo conserva seus tokens.
Bricolage Grotesque compõe títulos e Geist compõe texto e controles, usando as
variáveis Next/font existentes. Não são adicionadas fontes ou bibliotecas.

Container de 1320px; aberturas assimétricas, linhas editoriais e alternância entre
papel, branco, verde e grafite. O laranja identifica ações e a campanha, sem
preencher todas as seções. A assinatura é a comparação entre informações soltas
e uma operação conectada, seguida pela interface real. O mascote aparece uma vez,
no encerramento. Sem gradientes decorativos, efeitos contínuos ou depoimentos.

Dashboard e catálogo são capturas de componentes reais com fixtures públicas e
anônimas, regeneradas por Playwright. As legendas identificam dados demonstrativos
em português. A demonstração de seis módulos é simplificada e assim identificada;
não simula uma contratação ou uma venda real. Fontes do aplicativo que aparecem
nas capturas fazem parte da imagem, não da tipografia ativa da LP.

Os layouts salvos continuam selecionáveis: Original em duas colunas, Vitrine com
abertura centralizada, Editorial com ordem invertida no desktop. Black Friday é
uma camada comercial do V2: banner, indicação na hero, preços e encerramento.
Fora da vigência, a apresentação institucional retorna sem textos de desconto.
A biblioteca do admin conserva os rascunhos e suas regras de publicação explícita.


## Natal Mangora — campanha sazonal

O quinto layout da biblioteca, `christmas`, usa a vitrine de presentes como
referência: uma caixa vermelha com laço dourado e etiqueta de desconto na abertura.
Verde pinheiro #123e32, verde profundo #0c3027, vermelho #a52d39, dourado #f4c978
e papel #fffaf0 pertencem a `app/landing-christmas.css`, escopados a `.lp2-christmas`.
Bricolage e Geist preservam as fontes existentes. Ramos vetoriais são estáticos;
não há neve animada nem novas dependências. O aplicativo mantém sua identidade.

O preset “Usar Natal” preenche 25% por 3 meses para Start, Business e Premium,
com textos editáveis e sem inventar uma data de encerramento. Free continua grátis
e Enterprise permanece sob consulta, conforme o contrato de cobrança existente.
A seleção simples do layout mantém os parâmetros comerciais; o botão do preset
aplica a oferta explicitamente. Publicar usa a API existente. Os preços exibidos
continuam dependendo da oferta confirmada pela API regional. Fora da vigência,
a LP institucional retorna, sem elementos ou descontos natalinos.

Miniaturas e prévia do admin usam os seletores `--christmas` em `app/globals.css`.
O formulário, datas nativas, foco e mensagens continuam pertencendo ao
`LandingConfigPanel`; não se introduz um segundo fluxo de contratação.

## Refinamento visual do aplicativo — 28/11/2026

Direção: balcão de varejo legível e calmo. O verde floresta continua na navegação;
o laranja identifica ações. O canvas #f4f6f3 e o papel branco substituem o banho
amarelo nos painéis administrativos. Bricolage nos títulos e Geist na interface,
alinhamento à esquerda e números tabulares preservam a identidade do Mangora.
Não são adicionadas fontes, imagens ou dependências.

Hierarquia: borda #dde5de em painéis; #819788 em campos; tinta #193c2d, texto
#425c4f e secundário #617368. Ação #c54e13 com hover #a83e0d e branco sobre a
ação. Estados destrutivos preservam vermelho. Campos inválidos têm borda vermelha,
foco visível de 2px com offset de 3px e halo suave. Menus têm foco pêssego sobre
verde. O item ativo usa uma marca interna de 3px, sem deslocar a geometria.

Elevação tem três níveis: `--app-shadow-sm` para painéis, `--app-shadow-md` para
camadas locais e `--app-shadow-lg` para diálogos. Cartões informativos não sobem
nem simulam cliques. Cabeçalho e sidebar têm limites simples, sem sombra espessa.
Sem gradientes decorativos no dashboard ou sombras de base nos botões.

Mapeamento: `.mangora-app` → tokens `--app-*` → adaptadores de utilitários de
cor/raio/sombra → componentes existentes. Sidebar, header,
MetricCard, tabelas e WorkspaceModal usam o mesmo proprietário CSS. O PDV usa
`.mangora-pdv` apenas para geometria e foco; mantém as cores por `data-theme`.
Marketing público e dimensões de impressão permanecem em seus próprios escopos.
Reduced-motion reduz transições em todo o app; forced-colors usa cores de sistema.
Native selects continuam com popup de plataforma e color-scheme claro no app.

A geometria `--app-radius-*` tem uma declaração compartilhada entre `.mangora-app`
e `.mangora-pdv`. Campos brancos têm contorno com contraste superior a 3:1;
texto secundário e branco sobre laranja superam 4,5:1. Foco em campo inválido
usa vermelho também no contorno externo.


## Vitrine pública de pedidos

A vitrine da loja é um cardápio de balcão: nome e logo da loja primeiro, fundo creme #FBF2E4, verde #193511, ação manga #F89E09, branco para produtos. Bricolage para os títulos e Manrope para leitura. Cards compactos dão prioridade ao nome, preço e opção de compra, sem reservar uma foto gigante quando não existe imagem. No desktop, o recibo lateral acompanha o catálogo; no celular, um resumo de carrinho legível e a ação principal ocupam linhas separadas, respeitando a área segura. Etapas mostram nomes também no celular. O ModalDialog compartilhado usa a variante public-order como folha móvel e diálogo centrado em telas largas.

Na agenda de encomendas, o link publicado fica num cartão branco compacto, com estado semântico, copiar/abrir e acesso à configuração recolhível. O editor adota cartões neutros e laranja apenas para salvar/copiar. A agenda permanece o conteúdo principal; nenhum gradiente laranja é usado no contêiner do editor.

Na agenda, o pedido recebido é um comprovante de cozinha: quantidade em selo legível, nome e variação sem truncamento, nota destacada por item, total de cada linha quando conhecido. O orçamento recebido por link traz o estado Aguardando aprovação; checklist fica em disclosure abaixo das ações. Totais usam painéis neutros e números tabulares.


## Operacao de restaurante

O menu do segmento restaurante agrupa a operacao em Pedidos (pedidos,
mesas, encomendas), Cozinha (fila de preparo independente) e Vendas e caixa
(historico, caixa, PDV). DashboardShell apresenta uma barra de navegacao
horizontal, com links nativos de 44px e destaque do destino atual. Em telas
estreitas os links quebram em linhas, sem recortar textos nem rolar a pagina
horizontalmente. Novo pedido permanece como acao laranja na lateral e como
atalho no cabecalho movel. O terminal preserva sua superficie propria; retorna
para Vendas e caixa. O modo simples e os demais segmentos conservam os
modulos e autorizacoes que ja tinham.

Kanban de pedidos: colunas de etapas com cartoes de leitura rapida, quantidade,
cliente, modalidade, itens, valores e origem. O verde e o laranja da aplicacao
permanecem nos estados e acoes; nao criar outra paleta nem uma segunda fila
de cozinha. Arrastar tem alternativa explicita para toque e teclado. As
colunas rolam dentro da regiao do quadro quando nao couberem na tela.

O arraste aceita qualquer etapa posterior: o cartao aparece no destino de
imediato com indicador de salvamento, enquanto cada transicao real e executada
em ordem. Outros cartoes e novos avancos do mesmo cartao nao aguardam o
refetch ou a impressao. Ao aceitar, a comanda configurada entra na fila de
impressao; erros parciais retornam a ultima etapa confirmada. Entrega com
recebimento e conclusao via PDV continuam exigindo as acoes financeiras
existentes; nunca simular pagamento.

O quadro abre por padrao com todas as etapas e o historico disponivel.
Entregues/concluidos ficam compactos, codigo apenas, mais recentes primeiro.
O cartao inteiro abre o detalhe de leitura: produtos e quantidades em primeiro
plano, variacoes/observacoes, cliente, entrega e resumo financeiro separados.
O botao de avancar permanece independente do clique de detalhes.

Acompanhamento publico: barra horizontal de cinco estados com icones e
indicador de etapa atual, consulta automatica a cada 15s enquanto a pagina
esta ativa e pedido nao terminal, preservando ultima leitura em falha transitoria.
Mapa estatico abre rota apenas por acao do cliente, usando endereco da loja
explicitamente publicado e destino local opt-in da sessao ou informado na tela.
Nao publicar endereco privado do cliente no endpoint de acompanhamento nem
solicitar GPS; sem dados suficientes, mostrar estado honesto e busca da loja.


## Orçamento de confeitaria e catálogo por unidade
A configuração do link público de cada unidade possui lista de elegibilidade
autoritativa da API (null = todos os itens elegíveis, [] = nenhum, UUIDs = só
selecionados) e editor de perguntas condicionais por categoria/produto/evento.
Seleções mantêm dados anteriores em falha; mudança exige salvar. O roteiro de
bolo usa o mesmo cartão creme, tinta verde e etapas do pedido já existente,
com data, convidados, modelo descrito ou referência HTTPS, bolo/doces, entrega
ou retirada, contato e revisão. Respostas recebem rótulos e erros explícitos.
A regra de orçamento não decorre de um valor simbólico: a seleção configura
atendimento humano e oculta preços em todas as telas públicas enquanto QUOTE.
A agenda destaca perguntas, requer valor real por linha e confirmação da
disponibilidade antes do aceite; orçamento não pula os passos via Kanban.

## Transição entre lojas

A transição de escopo usa StoreTransitionScreen com BrandLogo e MascotPose (guide). Fundo creme #fff8ea, destaque manga e texto verde, título Bricolage e indicador indeterminado. Nome da loja de destino vem da seleção; troca externa sem nome usa texto genérico. Layout central responsivo, com movimento opcional; sem atrasar navegação ou exibir dados anteriores.

## Roteiro configurável do link público

O catálogo vem antes das perguntas. O fluxo preserva as cores da vitrine e só mostra etapas do modelo detalhado de confeitaria quando o item selecionado o utiliza. O editor do lojista seleciona os produtos no modelo, define data e modalidades e configura campos por produto/categoria/evento, inclusive dependências de respostas anteriores. Barra de salvamento fixa quando aberta ou com alterações pendentes.
