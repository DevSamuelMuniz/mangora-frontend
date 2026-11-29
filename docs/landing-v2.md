# Mangora — redesign da LP V2

## Diagnóstico e fontes

Auditoria de README.md, ARCHITECTURE.md, DESIGN.md, UX-CONTRACT.md, app/page.tsx,
app/layout.tsx, proxy.ts, i18n, lib/plans.ts, lib/brand.ts, lib/seo.ts, analytics,
componentes de marketing, componentes reais do dashboard, catálogo, módulos de
marketing/pricing/subscriptions do backend e rotas públicas.

Stack preservada: Next 16.3.4, React 19.2.4, TypeScript, Tailwind 4 e Lucide 1.24.0
fixado no lockfile. Nenhuma dependência de produção foi adicionada. As skills locais
frontend-design e frontend-design-premium orientaram planejamento, execução e QA.
A tentativa de consultar o site público e a referência GitHub pelo navegador de
pesquisa falhou; o diagnóstico usa os arquivos reais do projeto e execução local.

Problemas encontrados: página comercial concentrada numa campanha; hero ilustrativa;
menu sem navegação mobile completa; demonstração de três módulos; recursos muito
homogêneos; logo baixada em resolução excessiva; apresentação incompleta de Enterprise;
falta de separação entre campanha vigente e presença permanente da marca.

Preservado: marca, rotas públicas, login, cadastro, catálogo, preços regionais,
contratos, teste de sete dias, Free após teste, Enterprise comercial, Instagram,
WhatsApp, internacionalização, SEO, analytics e biblioteca de layouts. Reconstruído:
página, composição, navegação, demonstração, apresentação dos planos, FAQ e confiança.

## Direção e implementação

A narrativa editorial foi escolhida entre três direções (dashboard protagonista,
narrativa editorial, demonstração em tela cheia). A decisão e tokens estão no DESIGN.

Entradas: app/page.tsx e app/landing-v2.css. Componentes: LandingHeader, ProductDemo,
LandingPricing, LandingSections e LandingFooter em components/marketing/v2. Conteúdo
localizado em lib/marketing/landing-content.ts; tradução do catálogo sem duplicar
preços/limites em lib/marketing/plan-presentation.ts. Reutilizados BrandLogo,
MascotPose, MarketSelector, RegionalPlanPrice, I18nProvider e a infraestrutura GA4.

As capturas public/marketing/dashboard.jpg e products.jpg usam os componentes reais
MetricCard, SalesChart, RecentSales, LowStock e ProductCatalog, com dados de exemplo.
Reprodução: Playwright, capture.spec.ts nos harnesses billing-browser/products-browser.
Não são capturas de uma conta real nem evidência de clientes ou resultados reais.
A demonstração não grava dados, não cobra e não oferece funcionalidades fora dos
módulos existentes. Não foram usadas fotografias sem autorização ou imagens de IA.

## Comercial e campanha

A API permanece a autoridade de vigência e valores. Adicionados nome, banner,
condições complementares e elegibilidade; os ciclos e valores dos snapshots de
assinatura não foram alterados. A migração 20261125140000_landing_campaign_presentation
é aditiva e preserva a oferta atual: 50% por três meses, nos três planos pagos online.
Sem término configurado, não é criado prazo artificial. Free segue grátis.

As condições complementares não substituem os termos obrigatórios da oferta.
Preços pagos indisponíveis não são inventados; a UI orienta conferir na contratação.
Rótulos de catálogo com BRL fixo foram removidos da apresentação regional, substituídos
pela regra geral de cobrança por loja. Os valores vêm de /pricing.

## Validação e limites

Execução local com build de produção e backend de testes isolado. Nenhum cadastro,
pagamento, acesso de cliente, deploy ou configuração de produção foi executado.
A navegação para login/cadastro e seus formulários foi verificada; o envio real de
cadastro e pagamentos permanece dependente de homologação dos serviços.

Resultados e medições finais devem ser lidos junto aos relatórios em test-results.
O Lighthouse é uma medição sintética local com API simulada; não comprova LCP/INP
ou desempenho de produção. INP de usuários reais não foi medido.

Pendências anteriores fora do escopo: falha de paridade es-ES/customers em i18n.test,
mock ausente do App Router em regional-provider.test e lint de useConnectivity.ts.
A auditoria premium geral também aponta formulários antigos de autenticação. Essas
pendências não foram ocultadas nem corrigidas alterando fluxos internos alheios à LP.

Para publicar: aplicar a migração no backend com npm run db:deploy e publicar os
serviços na ordem adequada. Nenhum deploy de produção é feito automaticamente.
